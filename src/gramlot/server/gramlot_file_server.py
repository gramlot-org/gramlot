"""Minimal reference GramlotServer on one pages folder.

The JavaScript counterpart is ``js/src/server/gramlot-file-server.js``. Python page
files are trusted application code, never uploaded content. With ``reload``
each opening executes the module again; without it the module runs once per
real path.
"""
import hashlib
import importlib.util
import sys
from pathlib import Path
from threading import RLock
from urllib.parse import quote, unquote


from .assets import gramlot_dev
from .files import file_below
from .gramlot_server import GramlotServer, PageNotFound
from .resources import SEGMENT, InvalidResourceName, parse_requires

# The URL suffixes of the files below the pages folder that reach the browser (GC-230 §145).
COMPANION_SUFFIXES = (".css", ".js")
# The URL folder of the files of the requires whose class is outside the pages folder.
REQUIRES_URL = "/gramlot/requires"


# Multiple sites can load the same file. Its resolver name is shared across
# languages, but each site's module owns its own Page and PageStore classes.
_page_modules = {}


def page_module_name(path):
    """The module name of the page file ``path``, as the JS ``pageModuleName``: ``gramlot_page_`` and the
    first 16 hex characters of the SHA-256 of the real absolute path without its extension (UTF-8,
    ``/`` separators). The Python and JavaScript files of one page give the same name, so the
    ``resolver_module`` of their resolvers is the same; two pages folders give two names."""
    stem = Path(path).resolve().with_suffix("").as_posix()
    return "gramlot_page_" + hashlib.sha256(stem.encode("utf-8")).hexdigest()[:16]


class GramlotFileServer(GramlotServer):
    """Resolve pages, their same-name companions and their requires below one pages folder.

    Page path ``foo``: the file page ``foo.py`` first, then the folder page
    ``foo/foo.py``; the file wins when both exist. Beside the page file:
    ``foo.css`` (CSS), ``foo.md`` (README) and the automatic JavaScript file of the
    page, which ``Page.js_auto_requires`` names: ``foo.js`` for ``Page``. A page class
    with ``js_auto_requires = "{page}_aux"`` takes ``foo_aux.js`` and leaves ``foo.js``
    to the JavaScript version of the same page. The ``_aux`` suffix is reserved.

    ``css_requires`` and ``js_requires`` declare files. The file of a name is beside
    the Python file of the class that declares it. The files of the base classes load
    first; the automatic files of the page load last. A name with no file raises
    ``InvalidResourceName``. There are no resource levels.

    A JavaScript file is free code: it runs when the page starts and it can add its
    methods with ``gramlot.addProxy``. A ``Logic`` export, when the file has one, fills
    the logic group of its name (group null for the automatic file).

    ``reload=None`` takes the value from ``GRAMLOT_DEV`` (true for ``YES`` and
    ``DEBUG``, false when unset); an explicit boolean wins.

    ``companion_file`` is the file an adapter serves at the ``.css`` and ``.js`` URLs of GC-230 §145
    (``theme_file``, the file of the ``/themes/`` URLs, is the one of ``GramlotServer``); the adapter
    adds the HTTP part (methods, media types, headers).
    """

    def __init__(self, pages_dir, reload=None, site_icon_directory=None, **options):
        super().__init__(**options)
        if site_icon_directory is not None:
            from .site_icon_settings import SiteIconSettings
            self._site_icon_settings = SiteIconSettings(site_icon_directory)
        self._pages_dir = Path(pages_dir)
        self.reload = gramlot_dev() is not None if reload is None else reload
        self._modules = {}
        self._module_lock = RLock()

    @property
    def pages_dir(self):
        return self._pages_dir

    def locate_page(self, path):
        """Map ``a/b`` to ``a/b.py``, else ``a/b/b.py``, below the real pages folder."""
        parts = path.strip("/").split("/") if path.strip("/") else ["index"]
        if any(not SEGMENT.fullmatch(part) for part in parts) or parts[-1].endswith("_aux"):
            raise PageNotFound("Invalid page path")
        root = self.pages_dir.resolve()
        name = f"{parts[-1]}.py"
        for candidate in (root.joinpath(*parts[:-1], name), root.joinpath(*parts, name)):
            real = candidate.resolve()
            if real.is_relative_to(root) and real.is_file():
                return candidate
        raise PageNotFound("Page not found")

    def resolve_page(self, path):
        filename = self.locate_page(path)
        real = filename.resolve()
        if not self.reload:
            cached = self._modules.get(real)
            if cached is not None:
                return getattr(cached, "Page", None)
        # Recheck under the instance lock so concurrent first opens publish
        # one module and keep the same Page and PageStore classes.
        with self._module_lock:
            previous = self._modules.get(real)
            module = previous
            if self.reload or module is None:
                name = previous.__name__ if previous is not None else page_module_name(real)
                spec = importlib.util.spec_from_file_location(name, filename)
                module = importlib.util.module_from_spec(spec)
                # Compiled from the source, never from __pycache__: a .pyc is trusted on the source's size and
                # whole-second mtime, so an edit of the same size within one second would run the old code.
                registered = sys.modules.get(name)
                sys.modules[name] = module
                try:
                    exec(compile(spec.loader.get_source(spec.name), str(filename), "exec"), module.__dict__)
                except BaseException:
                    if registered is None:
                        del sys.modules[name]
                    else:
                        sys.modules[name] = registered
                    raise
                active = _page_modules.setdefault(name, [])
                if previous is not None:
                    active.remove(previous)
                active.append(module)
                self._modules[real] = module
        return getattr(module, "Page", None)

    def iter_page_classes(self):
        """Import route-eligible candidates deterministically and classify Page exports."""
        from ..page import Page
        root = self.pages_dir.resolve()
        seen_files, seen_classes = set(), set()
        for filename in sorted(root.rglob('*.py'), key=lambda p: p.relative_to(root).as_posix()):
            logical = filename.relative_to(root).with_suffix('').as_posix()
            try:
                resolved = self.locate_page(logical).resolve()
            except PageNotFound:
                continue
            if resolved in seen_files:
                continue
            seen_files.add(resolved)
            try:
                cls = self.resolve_page(logical)
            except Exception as error:
                raise ValueError(f'Page catalogue import failed: {filename}: {error}') from error
            module = self._modules[resolved]
            if 'Page' not in vars(module) or cls is Page:
                continue
            if not isinstance(cls, type) or not issubclass(cls, Page):
                raise ValueError(f'Invalid Page export: {filename}')
            if cls not in seen_classes:
                seen_classes.add(cls)
                yield cls

    def resolve_page_store(self, page_class):
        """Read the separate PageStore declaration from the page's own module."""
        from ..page.page_store import PageStore
        # The environment subclass precedes the route class, which in turn
        # can inherit from a different route. Follow class order, not file order.
        module = next(module for cls in page_class.__mro__
                      for module in self._modules.values() if vars(module).get("Page") is cls)
        return vars(module).get("PageStore", PageStore)

    def close_all(self):
        """Release pages and their registered modules when the adapter shuts down."""
        super().close_all()
        for module in self._modules.values():
            name = module.__name__
            active = _page_modules[name]
            active.remove(module)
            if not active:
                del _page_modules[name]
            if sys.modules.get(name) is module:
                if active:
                    sys.modules[name] = active[-1]
                else:
                    del sys.modules[name]
        self._modules.clear()

    def resolve_resources(self, path, cls):
        """``Page.css`` URLs as written, then the requires of the classes of the page from the base class
        to the page class, then the automatic files of the page: ``foo.css`` and the file of
        ``Page.js_auto_requires``."""
        page_file = self.locate_page(path)
        css, js = list(cls.css), []
        for owner in reversed(cls.__mro__):
            for name in parse_requires(vars(owner).get("css_requires", "")):
                css.append(self.require_url(owner, name, ".css", "css_requires"))
            for name in parse_requires(vars(owner).get("js_requires", "")):
                js.append({"url": self.require_url(owner, name, ".js", "js_requires"), "group": name})
        companion_css = page_file.with_name(f"{page_file.stem}.css")
        if companion_css.is_file():
            css.append(self.url(companion_css))
        if not isinstance(cls.js_auto_requires, str):
            raise InvalidResourceName("Page.js_auto_requires must be a string")
        automatic = parse_requires(cls.js_auto_requires.replace("{page}", page_file.stem))
        if len(automatic) > 1:
            raise InvalidResourceName("Page.js_auto_requires names one file")
        for name in automatic:
            companion_js = page_file.with_name(f"{name}.js")
            if companion_js.is_file():
                js.append({"url": self.url(companion_js), "group": None})
        return {"css": css, "js": js}

    def _bootstrap_js(self, entries):
        # Version only the URLs sent to the browser. Resource lookup and load order
        # use canonical paths, including for automatic page companions.
        result = []
        for entry in entries:
            url = entry["url"]
            if url.startswith("/") and not url.startswith("//") and "?" not in url and "#" not in url:
                filename = self.companion_file(unquote(url))
                if filename is not None:
                    version = hashlib.sha256(filename.read_bytes()).hexdigest()[:16]
                    entry = {**entry, "url": f"{url}?v={version}"}
            result.append(entry)
        return result

    def require_folder(self, module_name):
        """The folder of the Python file of the loaded module ``module_name``, or ``None``."""
        filename = getattr(sys.modules.get(module_name), "__file__", None)
        return None if filename is None else Path(filename).parent

    def require_url(self, owner, name, suffix, field):
        """The URL of the file ``<name><suffix>`` beside the Python file of the class ``owner``, which
        declares ``name`` in ``field``. A file below the pages folder has its URL there. Any other file
        has the URL ``/gramlot/requires/<module of owner>/<name><suffix>``."""
        folder = self.require_folder(owner.__module__)
        filename = None if folder is None else folder.joinpath(*f"{name}{suffix}".split("/"))
        if filename is None or not filename.is_file():
            raise InvalidResourceName(f"{owner.__name__}.{field}: no file \"{name}{suffix}\" "
                                      f"beside the module {owner.__module__}")
        if filename.resolve().is_relative_to(self.pages_dir.resolve()):
            return self.url(filename.resolve())
        return f"{REQUIRES_URL}/{quote(owner.__module__, safe='')}/" + "/".join(
            quote(part, safe="") for part in f"{name}{suffix}".split("/"))

    def require_file(self, path):
        """The file of the URL path ``/gramlot/requires/<module>/<name>.css`` or ``.js`` (mount prefix
        removed, percent-decoded), or ``None``. The module is loaded and one of its page classes declares
        ``name`` in ``css_requires`` or ``js_requires``: no other file beside a Python module is served."""
        from ..page import Page
        module_name, _, resource = path.removeprefix(REQUIRES_URL + "/").partition("/")
        name, dot, extension = resource.rpartition(".")
        field = {"css": "css_requires", "js": "js_requires"}.get(extension)
        module = sys.modules.get(module_name)
        if module is None or field is None or not dot:
            return None
        for value in vars(module).values():
            if (isinstance(value, type) and issubclass(value, Page) and value.__module__ == module_name
                    and name in parse_requires(vars(value).get(field, ""))):
                filename = self.require_folder(module_name).joinpath(*resource.split("/"))
                return filename.resolve() if filename.is_file() else None
        return None

    def companion_file(self, path):
        """The file of the URL path ``path`` (mount prefix removed, percent-decoded) when it ends in
        ``.css`` or ``.js`` and it is the file of a require (``require_file``) or its real path is a file
        below the pages folder: page modules, companions (``foo.css``, ``foo_aux.js``) and ``Page.css``
        files placed there; else ``None``. Any other file of the folder is never served (GC-230 §145)."""
        if not path.endswith(COMPANION_SUFFIXES):
            return None
        if path.startswith(REQUIRES_URL + "/"):
            return self.require_file(path)
        return file_below(self.pages_dir, path)

    def url(self, filename):
        """Return the root-relative URL of a file below the pages folder, one encoded
        segment per folder; a file whose real path leaves the folder raises ``ValueError``."""
        root = self.pages_dir.resolve()
        relative = Path(filename).relative_to(root)
        if not Path(filename).resolve().is_relative_to(root):
            raise ValueError(f"Resource leaves the pages folder: {relative.as_posix()}")
        return "/" + "/".join(quote(part, safe="") for part in relative.parts)
