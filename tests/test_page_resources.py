"""Minimal GramlotServer contract, minimal GramlotFileServer and bootstrap resources (S06).

The JavaScript counterpart is ``js/tests/page-resources.test.js``, which also runs
the Python/JS cross test of the descriptors.
"""
import json
import os
from pathlib import Path
import re
import sys
import pickle
import typing
import tempfile
import unittest
from unittest import mock

from genro_tytx import to_tytx
from collection_styles import collection_styles
from gramlot import Page
from gramlot.server import (GramlotFileServer, GramlotServer, page_module_name, ServerCapacity, InvalidResourceName, PageNotFound,
                            parse_requires)
from gramlot.server.resources import load_order
from rpc_answer import decode_answer


async def main_envelope(server, page_id, owner=None):
    """The decoded RPC answer of ``main``: its ``value`` is the Source."""
    return decode_answer(await server.call(to_tytx({"id": "r1", "pageId": page_id, "contentType": "source",
                                                 "name": "main", "params": {}}), owner=owner))

PAGE = ('from gramlot import Page as Base\n'
        'class Page(Base):\n'
        '    css = {css!r}\n'
        '    css_requires = {css_requires!r}\n'
        '    js_requires = {js_requires!r}\n'
        '    def main(self, root): root.div("ok")\n')


def page(css=(), css_requires="", js_requires=""):
    return PAGE.format(css=tuple(css), css_requires=css_requires, js_requires=js_requires)


def write(root, relative, text=""):
    filename = Path(root, relative)
    filename.parent.mkdir(parents=True, exist_ok=True)
    filename.write_text(text)
    return filename


def bootstrap_arguments(html):
    """The argument the server writes into ``new PageBootstrap(…)`` (S07)."""
    match = re.search(r'import \{PageBootstrap\} from "[^"]*";await new PageBootstrap\((.*)\)\.run\(\);</script>',
                      html, re.S)
    return json.loads(match.group(1))


def links(html):
    """The CSS URLs PageBootstrap writes as links in the live page; the server HTML has none (D9)."""
    assert "<link" not in html
    return bootstrap_arguments(html)["resources"]["css"]


URL_FORMS = ("/themes/x.css", "//cdn.example.org/a.css", "https://cdn.example.org/lib.css",
             "./local.css", "theme.css")


class TestPage(Page):
    pass


class MemoryServer(GramlotServer):
    """A GramlotServer with its own resources, as a GramlotServer with a resource system provides them."""

    def __init__(self, resources, **options):
        super().__init__(**options)
        self._resources = resources

    def resolve_page(self, path):
        return TestPage

    def resolve_resources(self, path, cls):
        return self._resources


class ParseRequiresTests(unittest.TestCase):
    def test_names_spaces_empty_tokens_and_duplicates(self):
        self.assertEqual(parse_requires(""), ())
        self.assertEqual(parse_requires(" , ,"), ())
        self.assertEqual(parse_requires(" business ,gui,, business,\tgui_2 "), ("business", "gui", "gui_2"))
        self.assertEqual(parse_requires("frameplugin_menu/frameplugin_menu,a-b"),
                         ("frameplugin_menu/frameplugin_menu", "a-b"))
        self.assertEqual(parse_requires(" theme　, gui\u0085, x "), ("theme", "gui", "x"))

    def test_invalid_names_raise_invalid_resource_name(self):
        self.assertTrue(issubclass(InvalidResourceName, ValueError))
        for text in ("..", ".", "a/../b", "/a", "a/", "a//b", "a b", "à", "a\\b", "﻿theme"):
            with self.subTest(text=text), self.assertRaisesRegex(InvalidResourceName, "Invalid resource name"):
                parse_requires(text)
        for text in ("a.css", "lib/theme.min"):
            with self.subTest(text=text), self.assertRaisesRegex(InvalidResourceName, "names have no extension"):
                parse_requires(text)
        with self.assertRaisesRegex(InvalidResourceName, "name:media"):
            parse_requires("print:media")
        for value in (None, ("a",), ["a"]):
            with self.subTest(value=value), self.assertRaisesRegex(InvalidResourceName, "comma-separated string"):
                parse_requires(value)


class LoadOrderTests(unittest.TestCase):
    def test_repeated_url_loads_once_in_its_last_position(self):
        self.assertEqual(load_order({"css": ["/a.css", "/b.css", "/a.css"],
                                     "js": [{"url": "/x.js", "group": None}, {"url": "/y.js", "group": None},
                                            {"url": "/x.js", "group": None}]}),
                         {"css": ["/b.css", "/a.css"],
                          "js": [{"url": "/y.js", "group": None}, {"url": "/x.js", "group": None}]})

    def test_same_js_url_with_two_groups_is_an_error(self):
        for groups in (("calcoli", "utils"), ("calcoli", None), (None, "utils")):
            with self.subTest(groups=groups), self.assertRaisesRegex(InvalidResourceName, "two groups"):
                load_order({"css": [], "js": [{"url": "/js/comune.js", "group": group} for group in groups]})


class FileHostPageTests(unittest.IsolatedAsyncioTestCase):
    async def test_file_page_wins_over_folder_page(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "orders/orders.py", page())
            server = GramlotFileServer(root)
            real = Path(root).resolve()
            self.assertEqual(server.locate_page("/orders"), real / "orders/orders.py")
            write(root, "orders.py", page())
            self.assertEqual(server.locate_page("/orders"), real / "orders.py")
            self.assertEqual((await main_envelope(server, (await server.open_page("/orders")).page_id))["value"].nodes[0].value, "ok")
            self.assertEqual(server.locate_page("/orders/orders"), real / "orders/orders.py")

    async def test_segments_aux_suffix_and_other_language(self):
        with tempfile.TemporaryDirectory() as root:
            for name in ("01_hello-world", "_private", "index", "foo_aux", "sub/foo_aux"):
                write(root, f"{name}.py", page())
            write(root, "only_js.js")
            server = GramlotFileServer(root)
            for path in ("/01_hello-world", "/_private", "/", "/index"):
                with self.subTest(path=path):
                    self.assertEqual((await main_envelope(server, (await server.open_page(path)).page_id))["value"].nodes[0].value, "ok")
            for path in ("/foo_aux", "/sub/foo_aux", "/only_js", "/a.b", "/à", "/a b", "/../index", "/a//b",
                         "/index.py", "/missing", "/%2e%2e/index"):
                with self.subTest(path=path), self.assertRaises(PageNotFound):
                    await server.open_page(path)
            with self.assertRaises(PageNotFound):
                await GramlotFileServer(Path(root, "absent")).open_page("/")

    async def test_paths_leaving_the_pages_folder_are_rejected(self):
        with tempfile.TemporaryDirectory() as outside, tempfile.TemporaryDirectory() as root:
            write(outside, "evil.py", page())
            write(outside, "evil.css")
            write(root, "index.py", page())
            os.symlink(Path(outside, "evil.py"), Path(root, "escape.py"))
            server = GramlotFileServer(root)
            with self.assertRaises(PageNotFound):
                await server.open_page("/escape")
            os.symlink(Path(outside, "evil.css"), Path(root, "index.css"))
            with self.assertRaisesRegex(ValueError, "leaves the pages folder"):
                await server.open_page("/")
            self.assertEqual(server._pages, {})
            write(root, "inner.css")
            os.remove(Path(root, "index.css"))
            os.symlink(Path(root, "inner.css"), Path(root, "index.css"))
            self.assertEqual(server.resolve_resources("/", server.resolve_page("/"))["css"], ["/index.css"])


class FileHostReloadTests(unittest.TestCase):
    def test_concurrent_first_open_shares_one_page_and_store(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier, Event

        start = Barrier(2, timeout=5)
        executing = Event()
        duplicate = Event()

        def during_import():
            if executing.is_set():
                duplicate.set()
            else:
                executing.set()
                # Give the second thread a chance to enter the same import.
                duplicate.wait(timeout=0.25)

        with tempfile.TemporaryDirectory() as root:
            write(root, 'index.py', """from gramlot import Page as BasePage
from gramlot.page.page_store import PageStore as BaseStore
from concurrent_page_probe import during_import
during_import()
class Page(BasePage): pass
class PageStore(BaseStore): pass
""")
            server = GramlotFileServer(root, reload=False)

            def resolve():
                start.wait()
                return server.resolve_page('/')

            try:
                probe = mock.Mock(during_import=during_import)
                with mock.patch.dict(sys.modules, concurrent_page_probe=probe):
                    with ThreadPoolExecutor(max_workers=2) as pool:
                        futures = [pool.submit(resolve) for _ in range(2)]
                        first, second = [future.result(timeout=5) for future in futures]
                    self.assertFalse(duplicate.is_set())
                    self.assertIs(first, second)
                    self.assertIs(server.resolve_page_store(first), sys.modules[first.__module__].PageStore)
            finally:
                server.close_all()

    def test_page_modules_support_dataclasses_type_hints_and_pickle_and_shutdown_cleanup(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, 'index.py', '''from __future__ import annotations
from dataclasses import dataclass
from gramlot import Page as BasePage
@dataclass
class Record:
    value: str
class Page(BasePage):
    record: Record
''')
            server = GramlotFileServer(root, reload=False)
            try:
                cls = server.resolve_page('/')
                module = sys.modules[cls.__module__]
                self.assertIs(typing.get_type_hints(cls)['record'], module.Record)
                record = module.Record('example')
                self.assertEqual(pickle.loads(pickle.dumps(record)), record)
                self.assertIs(server.resolve_page('/'), cls)
            finally:
                server.close_all()
            self.assertNotIn(cls.__module__, sys.modules)

    def test_reload_replaces_one_registered_module_and_restores_it_on_failure(self):
        with tempfile.TemporaryDirectory() as root:
            server = GramlotFileServer(root, reload=True)
            try:
                self.titled(root, 'old')
                old = server.resolve_page('/')
                name = old.__module__
                self.titled(root, 'new')
                new = server.resolve_page('/')
                self.assertEqual(new.__module__, name)
                self.assertIs(sys.modules[name].Page, new)
                self.assertIsNot(new, old)
                self.assertEqual(new.title, 'new')
                write(root, 'index.py', 'raise RuntimeError("broken page")')
                with self.assertRaisesRegex(RuntimeError, 'broken page'):
                    server.resolve_page('/')
                self.assertIs(sys.modules[name].Page, new)
            finally:
                server.close_all()
            self.assertNotIn(name, sys.modules)

    def test_two_servers_sharing_a_folder_keep_their_own_stores(self):
        for reload in (False, True):
            for first in (0, 1):
                with self.subTest(reload=reload, first=first), tempfile.TemporaryDirectory() as root:
                    write(root, 'index.py', 'class Page: pass\nclass PageStore: pass')
                    sites = [GramlotFileServer(root, reload=reload) for _ in range(2)]
                    try:
                        pages = [site.resolve_page('/') for site in sites]
                        name = pages[0].__module__
                        stores = [site.resolve_page_store(page) for site, page in zip(sites, pages)]
                        self.assertIsNot(stores[0], stores[1])
                        self.assertIs(sys.modules[name].PageStore, stores[1])
                        if reload:
                            write(root, 'index.py', 'raise RuntimeError("broken page")')
                            with self.assertRaises(RuntimeError):
                                sites[0].resolve_page('/')
                            self.assertIs(sys.modules[name].Page, pages[1])
                        sites[first].close_all()
                        other = 1 - first
                        self.assertIs(sys.modules[name].Page, pages[other])
                        self.assertIs(sites[other].resolve_page_store(pages[other]), stores[other])
                    finally:
                        for site in sites:
                            site.close_all()
                    self.assertNotIn(name, sys.modules)

    def test_store_belongs_to_the_route_even_if_its_base_is_another_page(self):
        with tempfile.TemporaryDirectory() as root:
            server = GramlotFileServer(root, reload=False)
            try:
                write(root, 'first.py', 'from gramlot import Page as Base\nclass Page(Base): pass\nclass PageStore: pass')
                first = server.resolve_page('/first')
                write(root, 'second.py', f'from {first.__module__} import Page as Base\n'
                      'class Page(Base): pass\nclass PageStore: pass')
                second = server.resolve_page('/second')
                cls = server._environment_page(second)
                self.assertIs(server.resolve_page_store(cls), sys.modules[second.__module__].PageStore)
            finally:
                server.close_all()

    def test_two_servers_on_two_folders_register_two_page_modules(self):
        # The module name is page_module_name of the real path: two folders with index.py give two names (#290).
        with tempfile.TemporaryDirectory() as first, tempfile.TemporaryDirectory() as second:
            servers = []
            try:
                for root, title in ((first, "first"), (second, "second")):
                    self.titled(root, title)
                    servers.append(GramlotFileServer(root))
                pages = [server.resolve_page('/') for server in servers]
                names = [page.__module__ for page in pages]
                self.assertNotEqual(names[0], names[1])
                self.assertEqual(names, [page_module_name(Path(root) / "index.py") for root in (first, second)])
                self.assertEqual([sys.modules[name].Page.title for name in names], ["first", "second"])
            finally:
                for server in servers:
                    server.close_all()

    def test_failed_first_import_leaves_no_registered_module(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, 'index.py', 'raise RuntimeError("broken page")')
            server = GramlotFileServer(root)
            before = set(sys.modules)
            with self.assertRaisesRegex(RuntimeError, 'broken page'):
                server.resolve_page('/')
            self.assertFalse({name for name in set(sys.modules) - before if name.startswith('gramlot_page_')})
            self.assertEqual(server._modules, {})

    def titled(self, root, title):
        write(root, "index.py", page() + f"    title = {title!r}\n")

    def test_without_reload_the_module_runs_once_per_path_with_reload_again(self):
        with tempfile.TemporaryDirectory() as root:
            self.titled(root, "old")
            cached, reloading = GramlotFileServer(root, reload=False), GramlotFileServer(root, reload=True)
            for server in (cached, reloading):
                self.assertEqual(server.resolve_page("/").title, "old")
            self.titled(root, "new")
            self.assertEqual(cached.resolve_page("/").title, "old")
            self.assertEqual(reloading.resolve_page("/").title, "new")

    def test_without_reload_a_symlinked_page_runs_once_by_its_real_path(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "index.py", page())
            os.symlink(Path(root, "index.py"), Path(root, "alias.py"))
            server = GramlotFileServer(root, reload=False)
            self.assertIs(server.resolve_page("/alias"), server.resolve_page("/"))

    def test_reload_none_follows_gramlot_dev(self):
        with tempfile.TemporaryDirectory() as root:
            for value, expected in ((None, False), ("YES", True), ("DEBUG", True)):
                with mock.patch.dict(os.environ):
                    os.environ.pop("GRAMLOT_DEV", None)
                    if value is not None:
                        os.environ["GRAMLOT_DEV"] = value
                    self.assertIs(GramlotFileServer(root).reload, expected)
                    self.assertIs(GramlotFileServer(root, reload=not expected).reload, not expected)


class FileHostResourceTests(unittest.IsolatedAsyncioTestCase):
    async def test_bootstrap_versions_each_module_by_content(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "index.py", page(js_requires="shared"))
            shared = write(root, "shared.js", "A")
            auto = write(root, "index.js", "B")
            server = GramlotFileServer(root)

            async def urls():
                opened = await server.open_page("/index", prefix="/app")
                return [item["url"] for item in bootstrap_arguments(opened.html)["resources"]["js"]]

            initial = await urls()
            self.assertEqual(initial, ["/app/shared.js?v=559aead08264d579", "/app/index.js?v=df7e70e5021544f4"])
            shared.write_text("A")
            self.assertEqual(await urls(), initial)
            shared.write_text("B")
            self.assertEqual(await urls(), ["/app/shared.js?v=df7e70e5021544f4", initial[1]])
            auto.write_text("A")
            self.assertEqual((await urls())[1], "/app/index.js?v=559aead08264d579")

    def test_page_css_then_companions_beside_the_file_page_and_in_the_folder(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "area/invoices.py", page(css=["/themes/base.css"]))
            write(root, "area/invoices.css")
            write(root, "area/invoices.js")
            write(root, "area/invoices.md")
            write(root, "orders/orders.py", page(css=["/themes/base.css", "orders.css"]))
            write(root, "orders/orders.css")
            write(root, "orders/orders.js")
            write(root, "plain.py", page(css=["/themes/base.css"]))
            server = GramlotFileServer(root)
            resolve = lambda path: server.resolve_resources(path, server.resolve_page(path))
            self.assertEqual(resolve("area/invoices"), {
                "css": ["/themes/base.css", "/area/invoices.css"],
                "js": [{"url": "/area/invoices.js", "group": None}]})
            self.assertEqual(resolve("orders"), {
                "css": ["/themes/base.css", "orders.css", "/orders/orders.css"],
                "js": [{"url": "/orders/orders.js", "group": None}]})
            self.assertEqual(resolve("plain"), {"css": ["/themes/base.css"], "js": []})

    async def test_the_page_class_names_its_automatic_javascript_file(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "single.py", page())
            write(root, "single.js", "export class Logic {}\n")
            write(root, "single_aux.js", "export class Logic {}\n")
            write(root, "nested/nested.py", page())
            write(root, "nested/nested.js", "export class Logic {}\n")
            # A page that has its JavaScript version beside it: foo.js is that version, foo_aux.js is loaded.
            write(root, "lesson.py", page() + '    js_auto_requires = "{page}_aux"\n')
            write(root, "lesson.js", "export class Page {}\n")
            write(root, "lesson_aux.js", "export class Logic {}\n")
            write(root, "bare.py", page() + '    js_auto_requires = "{page}_aux"\n')
            write(root, "bare.js", "export class Page {}\n")
            write(root, "none.py", page() + '    js_auto_requires = ""\n')
            write(root, "none.js")
            write(root, "two.py", page() + '    js_auto_requires = "{page},{page}_aux"\n')
            server = GramlotFileServer(root)

            def resolve(path):
                return server.resolve_resources(path, server.resolve_page(path))
            self.assertEqual(resolve("single"), {"css": [], "js": [{"url": "/single.js", "group": None}]})
            self.assertEqual(resolve("nested"), {"css": [], "js": [{"url": "/nested/nested.js", "group": None}]})
            self.assertEqual(resolve("lesson"), {"css": [], "js": [{"url": "/lesson_aux.js", "group": None}]})
            self.assertEqual(resolve("bare"), {"css": [], "js": []})
            self.assertEqual(resolve("none"), {"css": [], "js": []})
            with self.assertRaisesRegex(InvalidResourceName, "^Page.js_auto_requires names one file$"):
                await server.open_page("/two")
            self.assertEqual(server._pages, {})
            opened = await server.open_page("/single", prefix="/app")
            self.assertEqual(bootstrap_arguments(opened.html)["resources"]["js"], [{"url": "/app/single.js?v=3970b1893a7b2123", "group": None}])

    async def test_requires_are_files_beside_the_class_that_declares_them(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "themed.py", page(css_requires="tema, sub/extra", js_requires="calcoli"))
            write(root, "themed.css")
            write(root, "themed.js")
            write(root, "tema.css")
            write(root, "sub/extra.css")
            write(root, "calcoli.js")
            write(root, "missing.py", page(js_requires="calcoli, assente"))
            write(root, "invalid.py", page(css_requires="../tema"))
            write(root, "blank.py", page(css_requires=" , ", js_requires=""))
            server = GramlotFileServer(root)
            # The requires first, then the automatic files of the page.
            self.assertEqual(server.resolve_resources("themed", server.resolve_page("themed")), {
                "css": ["/tema.css", "/sub/extra.css", "/themed.css"],
                "js": [{"url": "/calcoli.js", "group": "calcoli"}, {"url": "/themed.js", "group": None}]})
            with self.assertRaisesRegex(InvalidResourceName, r'^Page\.js_requires: no file "assente\.js" beside the module '):
                await server.open_page("/missing")
            with self.assertRaisesRegex(InvalidResourceName, "Invalid resource name"):
                await server.open_page("/invalid")
            self.assertEqual(server._pages, {})
            self.assertEqual((await main_envelope(server, (await server.open_page("/blank")).page_id))["value"].nodes[0].value, "ok")

    async def test_requires_of_a_base_class_outside_the_pages_folder(self):
        with tempfile.TemporaryDirectory() as root, tempfile.TemporaryDirectory() as package:
            write(package, "trial_base_pages/__init__.py",
                  'from gramlot import Page\n'
                  'class BasePage(Page):\n'
                  '    css_requires = "base_style"\n'
                  '    js_requires = "base_tools"\n'
                  'class MiddlePage(BasePage):\n'
                  '    js_requires = "middle_tools"\n')
            for name in ("base_style.css", "base_tools.js", "middle_tools.js", "private.js", "private.css"):
                write(package, f"trial_base_pages/{name}", "/* file */")
            write(root, "child.py",
                  'from trial_base_pages import MiddlePage\n'
                  'class Page(MiddlePage):\n'
                  '    js_requires = "own_tools"\n'
                  '    def main(self, root): root.div("ok")\n')
            write(root, "own_tools.js")
            write(root, "child.js")
            sys.path.insert(0, package)
            try:
                server = GramlotFileServer(root)
                prefix = "/gramlot/requires/trial_base_pages"
                # From the base class to the page class; the automatic file of the page is last.
                self.assertEqual(server.resolve_resources("child", server.resolve_page("child")), {
                    "css": [f"{prefix}/base_style.css"],
                    "js": [{"url": f"{prefix}/base_tools.js", "group": "base_tools"},
                           {"url": f"{prefix}/middle_tools.js", "group": "middle_tools"},
                           {"url": "/own_tools.js", "group": "own_tools"},
                           {"url": "/child.js", "group": None}]})
                real = Path(package).resolve() / "trial_base_pages"
                self.assertEqual(server.companion_file(f"{prefix}/base_tools.js"), real / "base_tools.js")
                self.assertEqual(server.companion_file(f"{prefix}/base_style.css"), real / "base_style.css")
                # Only a declared name is served: no other file beside the module, no other module.
                for path in (f"{prefix}/private.js", f"{prefix}/private.css", f"{prefix}/base_tools.css",
                             f"{prefix}/__init__.py", f"{prefix}/../trial_base_pages/base_tools.js",
                             "/gramlot/requires/os/path.js", "/gramlot/requires/not_loaded/base_tools.js",
                             "/gramlot/requires/trial_base_pages", "/gramlot/requires/"):
                    with self.subTest(path=path):
                        self.assertIsNone(server.companion_file(path))
                opened = await server.open_page("/child", prefix="/app")
                self.assertEqual(bootstrap_arguments(opened.html)["resources"]["js"][0],
                                 {"url": f"/app{prefix}/base_tools.js?v=8070cda3c6e3af76", "group": "base_tools"})
            finally:
                sys.path.remove(package)
                sys.modules.pop("trial_base_pages", None)

    async def test_repeated_url_loads_once_in_its_last_position(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "index.py", page(css=["/index.css", "/themes/a.css", "/themes/b.css", "/themes/a.css"]))
            write(root, "index.css")
            opened = await GramlotFileServer(root).open_page("/")
            # The base theme of the server comes first.
            self.assertEqual(links(opened.html), ["/themes/gramlot-base/theme.css", *collection_styles(), "/themes/b.css", "/themes/a.css",
                                                  "/index.css"])


class BootstrapTests(unittest.IsolatedAsyncioTestCase):
    async def test_mount_prefix_is_added_once_to_root_relative_urls(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "index.py", page(css=URL_FORMS))
            write(root, "index.css")
            server = GramlotFileServer(root)
            mounted = await server.open_page("/", prefix="/py")
            self.assertEqual(links(mounted.html), ["/py/themes/gramlot-base/theme.css", *collection_styles("/py"), "/py/themes/x.css", *URL_FORMS[1:],
                                                   "/py/index.css"])
            self.assertIn('import {PageBootstrap} from "/py/assets/gramlot.js"', mounted.html)
            for key, url in (("rpcUrl", "/gramlot/rpc"), ("closeUrl", "/gramlot/close")):
                self.assertIn(f'"{key}":"/py{url}"', mounted.html)
            self.assertNotIn("/py/py", mounted.html)
            plain = await server.open_page("/")
            self.assertEqual(links(plain.html), ["/themes/gramlot-base/theme.css", *collection_styles(), *URL_FORMS, "/index.css"])
            self.assertIn('import {PageBootstrap} from "/assets/gramlot.js"', plain.html)
            with self.assertRaisesRegex(TypeError, "Mount prefix must be a string"):
                await server.open_page("/", prefix=None)

    async def test_mount_prefix_on_js_urls_only_when_root_relative(self):
        # C02 and D8 (S07): the JS modules reach PageBootstrap with the prefix rule of the CSS links.
        js = [{"url": "/a.js", "group": "a"}, {"url": "b.js", "group": "b"}, {"url": "./c.js", "group": None},
              {"url": "https://cdn.example.org/d.js", "group": "d"}, {"url": "//cdn.example.org/e.js", "group": "e"}]
        server = MemoryServer({"css": [], "js": js})
        mounted = bootstrap_arguments((await server.open_page("/", prefix="/py")).html)
        self.assertEqual(mounted["resources"]["js"], [{**js[0], "url": "/py/a.js"}, *js[1:]])
        self.assertEqual(bootstrap_arguments((await server.open_page("/")).html)["resources"]["js"], js)
        self.assertEqual(sorted(mounted), ["config", "resources"])
        self.assertEqual(list(mounted["config"]), ["pageId", "rpcUrl", "closeUrl", "rootId", "capabilities", "nameSyntax"])

    async def test_nonce_is_new_at_each_opening_and_distinct_from_the_page_id(self):
        with tempfile.TemporaryDirectory() as root:
            write(root, "index.py", page())
            server = GramlotFileServer(root)
            first, second = [await server.open_page("/") for _ in range(2)]
            self.assertNotEqual(first.nonce, second.nonce)
            self.assertNotEqual(first.nonce, first.page_id)
            self.assertRegex(first.nonce, r"^[A-Za-z0-9_-]{22}$")
            self.assertIn(f'<script type="module" nonce="{first.nonce}">', first.html)
            self.assertNotIn(second.nonce, first.html)

    async def test_import_map_points_the_page_module_import_to_the_runtime(self):
        server = MemoryServer({"css": [], "js": []}, runtime_url="/static/gramlot.js")
        for prefix, runtime in (("", "/static/gramlot.js"), ("/app", "/app/static/gramlot.js")):
            with self.subTest(prefix=prefix):
                opened = await server.open_page("/", prefix=prefix)
                match = re.search(r'<script type="importmap" nonce="([^"]+)">(.*?)</script>', opened.html)
                self.assertEqual(match[1], opened.nonce)
                imports = json.loads(match[2])["imports"]
                for key in ("page", "components", ""):
                    self.assertEqual(imports["@gramlot/gramlot" + ("/" + key if key else "")], runtime)
                self.assertEqual(imports["@gramlot/gramlot/markdown"], prefix + "/static/gramlot-markdown.js")
                # The optional inspector that gramlot.dev.openInspector loads.
                self.assertEqual(imports["@gramlot/gramlot/tools/inspector"], prefix + "/static/gramlot-tools-inspector.js")
                for collection in server.collections:
                    self.assertIn("@gramlot/collections/" + collection.name, imports)
                self.assertLess(opened.html.index('type="importmap"'), opened.html.index('type="module"'))

    async def test_js_url_with_two_groups_fails_before_registration(self):
        server = MemoryServer({"css": [], "js": [{"url": "/js/comune.js", "group": "calcoli"},
                                              {"url": "/js/comune.js", "group": "utils"}]})
        with self.assertRaisesRegex(InvalidResourceName, "two groups"):
            await server.open_page("/")
        self.assertEqual(server._pages, {})

    async def test_neutral_host_requires_the_contract(self):
        with self.assertRaises(PageNotFound):
            await GramlotServer().open_page("/")
        with self.assertRaises(PageNotFound):
            GramlotServer().resolve_resources("/", Page)

        class PagesOnly(GramlotServer):
            def resolve_page(self, path):
                return TestPage

        with self.assertRaises(PageNotFound):
            await PagesOnly().open_page("/")

    async def test_capacity_expiry_and_owner_are_unchanged(self):
        server = MemoryServer({"css": [], "js": []}, max_pages=1)
        opened = await server.open_page("/", owner="one")
        with self.assertRaises(ServerCapacity):
            await server.open_page("/", owner="one")
        self.assertEqual((await main_envelope(server, opened.page_id, owner="two"))["error"]["code"], "page_expired")
        server._pages[opened.page_id] = (0, *server._pages[opened.page_id][1:])
        self.assertEqual((await main_envelope(server, opened.page_id, owner="one"))["error"]["code"], "page_expired")


class OnePlaceTests(unittest.TestCase):
    def test_segment_rule_is_defined_once(self):
        """Phase 18 (Fable M3): the name-segment rule lives in resources.py only, public as in JS."""
        from gramlot.server import gramlot_file_server, resources
        root = Path(__file__).resolve().parents[1] / "src" / "gramlot"
        sources = [path.read_text() for path in root.rglob("*.py")]
        self.assertEqual(sum(text.count('re.compile(r"[A-Za-z0-9_-]+")') for text in sources), 1)
        self.assertEqual(sum(text.count('"http://www.w3.org/1999/xhtml"') for text in sources), 1)
        self.assertEqual(sum(text.count('"http://www.w3.org/2000/svg"') for text in sources), 1)
        self.assertIs(gramlot_file_server.SEGMENT, resources.SEGMENT)


if __name__ == "__main__":
    unittest.main()
