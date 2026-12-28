"""Base page contract and explicitly exposed Source methods and endpoints."""

import re
import json
from importlib.resources import files
from inspect import isfunction

from .builder import GramlotBuilder, form_slot, grid_slot
from .databases import _PageServices
from .name_syntax import NAME_SYNTAX

# The metaformats of Gramlot, as STANDARD_METAFORMATS in js/src/boolean-format.js (#221).
STANDARD_METAFORMATS = {
    "semaphore": "{icon:'circle', icon_color:'var(--gramlot-success)'};"
                 "{icon:'circle', icon_color:'var(--gramlot-error)'};{icon:'circle', icon_color:'grey'}",
    "tick": "{icon:'confirm'};",
}

MARKERS = {"__gramlot_source__": "@source", "__gramlot_endpoint__": "@endpoint", "__gramlot_upload__": "@upload",
           "__gramlot_terminal__": "@terminal"}
# The name of a declared method, one segment of NAME_SYNTAX, as in JS page-base.js: an ASCII letter, then
# ASCII letters, digits and ``_``.
DECLARED_NAME = re.compile(r"^[A-Za-z][A-Za-z0-9_]*$")


def _mark(function, marker, auth):
    def mark(function):
        if not isfunction(function):
            raise TypeError(f"{MARKERS[marker]} can decorate only an instance method")
        if function.__name__ == "main":
            raise TypeError(f"{MARKERS[marker]} cannot declare main")
        setattr(function, marker, {"auth": auth})
        return function
    return mark if function is None else mark(function)


def source(function=None, *, auth=None):
    """Mark an instance method as an explicitly exposed Source method: ``@source`` or
    ``@source(auth="rule")``.

    A declared fragment is requested from code with ``gramlot.src.remoteSource`` (GC-230 §035);
    the ``remote`` attribute requests it declaratively (GC-095 §105).
    """
    return _mark(function, "__gramlot_source__", auth)


def endpoint(function=None, *, auth=None):
    """Mark an instance method as an endpoint called with ``contentType: 'data'``:
    ``@endpoint`` or ``@endpoint(auth="rule")``."""
    return _mark(function, "__gramlot_endpoint__", auth)


def upload(function=None, *, auth=None):
    """Mark an application operation for upload preparation."""
    return _mark(function, "__gramlot_upload__", auth)


def terminal(function=None, *, auth=None):
    """Mark an async PageStore method as a terminal session: ``@terminal`` or ``@terminal(auth="rule")``.

    The ``terminal`` component names it with ``session``. The method receives a ``TerminalSession`` and
    runs until the session ends; the session closes when the method returns or the page closes.
    """
    return _mark(function, "__gramlot_terminal__", auth)


def terminal_methods(page_class):
    return _declared(page_class, "__gramlot_terminal__")


class Page(_PageServices):
    def __init_subclass__(cls, **kwargs):
        """Refuse a marked method that uses the name of an attribute of a base class: the method
        would replace the attribute (as JS ``page-base.js`` ``declare``). A marked method of a base
        class can be replaced by a marked method."""
        super().__init_subclass__(**kwargs)
        for name, value in vars(cls).items():
            if not isfunction(value):
                continue
            marks = [MARKERS[key] for key in MARKERS if getattr(value, key, None) is not None]
            if not marks:
                continue
            for owner in cls.__mro__[1:]:
                if name not in vars(owner):
                    continue
                inherited = vars(owner)[name]
                if not (isfunction(inherited) and any(getattr(inherited, key, None) is not None for key in MARKERS)):
                    raise TypeError(f"{marks[0]} {name} uses the name of an attribute of {owner.__name__}")
                break

    def addIcon(self, name, asset):
        """Register a page-local icon name for an image asset."""
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", name):
            raise ValueError(f"Invalid icon name: {name}")
        standard = json.loads(files("gramlot.page").joinpath("base_icon_names.json").read_text())
        icons = self.__dict__.setdefault("_icons", {})
        if name in standard or name in icons:
            raise ValueError(f"Duplicate icon: {name}")
        if not isinstance(asset, str) or not asset or asset != asset.strip() or not (
            re.match(r"^(?:https?:|data:image/|blob:)", asset, re.I) or
            (not re.match(r"^[a-z][a-z0-9+.-]*:", asset, re.I) and re.search(r"[/.]", asset))):
            raise ValueError(f"Invalid icon asset: {asset}")
        icons[name] = asset

    @endpoint
    def canSaveSiteIcons(self):
        return self._can_save_site_icons()

    @endpoint(auth="admin")
    def saveSiteIcons(self, selection):
        if self._site_icon_settings is None:
            raise RuntimeError("Site icon settings are disabled")
        self._site_icon_settings.save_selection(selection)

    @endpoint(auth="admin")
    def saveThemeIconPreset(self, theme, preset):
        if self._site_icon_settings is None:
            raise RuntimeError("Site icon settings are disabled")
        self._site_icon_settings.save_preset(theme, preset)

    def addMetaformat(self, name, format):
        """Register a page-local boolean metaformat, read as ``#name`` in a format (#221)."""
        if not isinstance(name, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", name):
            raise ValueError(f"Invalid metaformat name: {name}")
        if not isinstance(format, str):
            raise ValueError(f"Metaformat {name} must be a format string")
        metaformats = self.__dict__.setdefault("_metaformats", {})
        if name in STANDARD_METAFORMATS or name in metaformats:
            raise ValueError(f"Duplicate metaformat: {name}")
        metaformats[name] = format

    gramlots = ()
    title = "Gramlot"
    language: str | None = None
    locale: str | None = None
    time_zone: str | None = None
    installable = False
    app_icon = None

    # Requirements accumulate along the inheritance chain before registration.
    requires = {}

    # The application that serves the page. The server sets it before it calls a method of the page.
    application = None

    _page_store_access = None

    def page_store(self, page_id=None, path=None):
        """Open a temporary, exclusive Bag binding on this or another owned page."""
        if self._page_store_access is None:
            raise RuntimeError("Page store access requires a registered page")
        return self._page_store_access(page_id).access(path)

    def pageAuthTags(self) -> str | None:
        """Default server rule for main and Source/endpoint methods without an explicit rule."""
        return None

    @property
    def request_identity(self):
        """Trusted host identity for this Page invocation, or None."""
        return self._request_identity

    def manifest(self, *, base_url="./"):
        """Describe the root app. app_icon is a 512px square PNG below the app root.

        Overrides receive the deployed base URL, including its final slash.
        This method is exposed by the manifest GET resource, not by data RPC.
        """
        if not isinstance(self.app_icon, str) or not self.app_icon:
            raise ValueError("An installable Page needs app_icon")
        return {"id": base_url, "name": self.title, "short_name": self.title,
                "start_url": base_url, "scope": base_url, "display": "standalone",
                "icons": [{"src": base_url + self.app_icon.lstrip("/"),
                           "sizes": "512x512", "type": "image/png"}]}

    css = ()
    # The theme of the page: None takes the base theme of the server (GramlotServer css_theme), a theme name
    # replaces it, False loads no theme. ``css`` is the CSS added after the theme.
    css_theme = None
    # Files that the server puts in the bootstrap, comma-separated names without extension. The file of a
    # name is beside the Python file of the class that declares it: ``<name>.css``, ``<name>.js``.
    css_requires = ""
    js_requires = ""
    # The JavaScript file that a page loads without a declaration, when the file exists beside the page
    # file. ``{page}`` is the name of the page file without its extension; ``""`` loads no such file.
    js_auto_requires = "{page}"
    source_builder = GramlotBuilder

    def slot_searchOn(self, bar, **options):
        grid_slot(bar, "searchOn", **options)

    def slot_picker(self, bar, **options):
        grid_slot(bar, "picker", **options)

    def slot_addrow(self, bar, **options):
        grid_slot(bar, "addrow", **options)

    def slot_duprow(self, bar, **options):
        grid_slot(bar, "duprow", **options)

    def slot_delrow(self, bar, **options):
        grid_slot(bar, "delrow", **options)

    def slot_export(self, bar, **options):
        grid_slot(bar, "export", **options)

    def slot_printRows(self, bar, **options):
        grid_slot(bar, "printRows", **options)

    def slot_advancedTools(self, bar, **options):
        grid_slot(bar, "advancedTools", **options)

    def slot_configuratorPalette(self, bar, **options):
        grid_slot(bar, "configuratorPalette", **options)

    def slot_configurable(self, bar, **options):
        grid_slot(bar, "configurable", **options)

    def slot_saveChangedRows(self, bar, **options):
        grid_slot(bar, "saveChangedRows", **options)

    def slot_gridsemaphore(self, bar, **options):
        grid_slot(bar, "gridsemaphore", **options)

    def slot_chart(self, bar, **options):
        grid_slot(bar, "chart", **options)

    def slot_navigation(self, bar):
        form_slot(bar, "navigation")

    def slot_first(self, bar):
        form_slot(bar, "first")

    def slot_prev(self, bar):
        form_slot(bar, "prev")

    def slot_next(self, bar):
        form_slot(bar, "next")

    def slot_last(self, bar):
        form_slot(bar, "last")

    def slot_dismiss(self, bar):
        form_slot(bar, "dismiss")

    def slot_formcommands(self, bar):
        form_slot(bar, "formcommands")

    def slot_delete(self, bar):
        form_slot(bar, "delete")

    def slot_add(self, bar):
        form_slot(bar, "add")

    def slot_revert(self, bar):
        form_slot(bar, "revert")

    def slot_discard(self, bar):
        form_slot(bar, "discard")

    def slot_save(self, bar):
        form_slot(bar, "save")

    def slot_locker(self, bar):
        form_slot(bar, "locker")

    def slot_semaphore(self, bar):
        form_slot(bar, "semaphore")

    def slot_stackButtons(self, bar, *, stackNode=None, **options):
        if stackNode is not None:
            options["stack"] = stackNode
        return bar.menuline(group=True).stackButtons(**options)

    def slot_parentStackButtons(self, bar, **options):
        stack = bar.parent_node
        while stack is not None and stack.node_tag != "stackContainer":
            stack = stack.parent_node
        if stack is None:
            raise ValueError("parentStackButtons requires an ancestor stackContainer")
        return bar.menuline(group=True).stackButtons(stack=stack, **options)

    def slot_languageSelector(self, bar, **options):
        """Standard language menu, inherited by every page."""
        return bar.languageSelector(**options)

    def main(self, root):
        """Populate a Source; implementations may be synchronous or async."""
        raise NotImplementedError


def _declared(page_class, marker):
    methods, shadowed = {}, set()
    for owner in page_class.__mro__:
        for name, value in vars(owner).items():
            if name in shadowed:
                continue
            shadowed.add(name)
            # A marked value that is not an instance method, or whose name is not
            # DECLARED_NAME, is not declared: requesting it is not found, as in JS.
            if not DECLARED_NAME.fullmatch(name) or not isfunction(value):
                continue
            marks = [key for key in MARKERS if getattr(value, key, None) is not None]
            if len(marks) > 1:
                raise TypeError(f"{name} is declared both as Source method and endpoint" if set(marks) == {"__gramlot_source__", "__gramlot_endpoint__"} else f"{name} has conflicting declarations")
            if marks == [marker]:
                methods[name] = value
    return methods


def source_methods(page_class):
    return _declared(page_class, "__gramlot_source__")


def endpoint_methods(page_class):
    return _declared(page_class, "__gramlot_endpoint__")


def upload_methods(page_class):
    return _declared(page_class, "__gramlot_upload__")


def resolve_declared(page, name, marker):
    """The method a request names, ``(instance, function)``, or ``None``; ``function`` runs bound to ``instance``.

    ``name`` is a method of ``page`` or a path ``a.b.c.method`` (``NAME_SYNTAX``) read from ``page``:
    every segment is a public attribute (a property getter runs), and the last one is a method declared
    with ``marker`` (``"__gramlot_source__"`` or ``"__gramlot_endpoint__"``) on the class of the object
    before it. The objects on the path are ordinary objects: ``@source`` and ``@endpoint`` need no base
    class (the JavaScript classes extend ``Exposed``). Any other name gives ``None``.
    """
    if not NAME_SYNTAX.matches(name):
        return None
    *path, method_name = name.split(".")
    instance = page
    for segment in path:
        try:
            instance = getattr(instance, segment)
        except AttributeError:
            return None
    function = _declared(type(instance), marker).get(method_name)
    return None if function is None else (instance, function)
