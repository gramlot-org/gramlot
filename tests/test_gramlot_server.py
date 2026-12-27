"""The 0.2.14 envelope of ``GramlotServer.call``; the JavaScript counterpart is ``js/tests/gramlot-server.test.js``."""
import asyncio
import datetime
import json
import os
import re
import tempfile
from pathlib import Path
import unittest
from unittest import mock

from genro_bag import Bag, decode_resolver, encode_resolver
from genro_bag.resolvers import DirectoryResolver
from genro_builders.builder import SourceBag
from genro_tytx import from_tytx, to_tytx
from gramlot import Page, endpoint, source
from gramlot.page.base import endpoint_methods, source_methods
from gramlot.server import NAME_SYNTAX, GramlotFileServer, GramlotServer, InvalidRequest
from gramlot.documents import read_answer
from rpc_answer import decode_answer

PAGES = Path(__file__).parent / "fixtures/pages"


def call(server, page_id, content_type, name, params=None, owner=None, identity=None):
    """The decoded RPC answer of one ``call`` (``decode_answer``)."""
    text = to_tytx({"id": "r1", "pageId": page_id, "contentType": content_type, "name": name,
                    "params": params or {}})
    return decode_answer(asyncio.run(server.call(text, owner=owner, identity=identity)))


def open_page(server, owner=None):
    return asyncio.run(server.open_page("/", owner=owner)).page_id


def memory_server(page_class):
    """A GramlotServer that serves ``page_class`` with no resources."""
    class MemoryServer(GramlotServer):
        def resolve_page(self, path):
            return page_class

        def resolve_resources(self, path, cls):
            return {"css": [], "js": []}

    return MemoryServer()


def server_and_page(server):
    return server, open_page(server)


class ElementAuthPage(Page):
    def main(self, root):
        root.p("public")
        root.div(auth="admin").span("nested")


class NumberAuthPage(Page):
    def main(self, root):
        root.p("number", auth=3)


class CallTests(unittest.TestCase):
    def test_bootstrap_config_carries_rpc_url_close_url_and_capabilities(self):
        opened = asyncio.run(GramlotFileServer(PAGES).open_page("/"))
        self.assertRegex(opened.page_id, r"^Z[0-9A-Za-z]{21}$")
        self.assertIn(f'"config":{{"pageId":"{opened.page_id}","rpcUrl":"/gramlot/rpc",'
                      '"closeUrl":"/gramlot/close","rootId":"gramlot-root","capabilities":[],'
                      f'"nameSyntax":{json.dumps(NAME_SYNTAX.to_dict(), separators=(",", ":"))}}}', opened.html)
        self.assertIn('name="viewport" content="width=device-width,initial-scale=1"', opened.html)
        self.assertNotIn("mainUrl", opened.html)
        self.assertNotIn("sourceUrl", opened.html)

    def test_starting_html_holds_the_page_with_the_theme_mode_and_background(self):
        # Issue #126: the same text as js/tests/gramlot-server.test.js, byte for byte.
        from gramlot.server.page_loading import PAGE_LOADING_STYLE
        opened = asyncio.run(GramlotFileServer(PAGES).open_page("/"))
        self.assertIn('<html data-gramlot-library-source="cdn" data-gramlot-theme-root="/themes/" '
                      'data-gramlot-loading="hidden"><head><meta charset="utf-8"/>'
                      '<meta name="viewport" content="width=device-width,initial-scale=1"/>'
                      f'<style>{PAGE_LOADING_STYLE}</style>'
                      '<style>:root[data-gramlot-loading]{color-scheme:light dark;background:#ffffff;}'
                      '@media (prefers-color-scheme:dark){:root[data-gramlot-loading]{background:#141414;}}</style>'
                      '<title>', opened.html)
        for theme in (False, "gramlot-index"):
            page_class = type("ThemePage", (Page,), {"css_theme": theme, "main": lambda self, root: None})
            html = asyncio.run(memory_server(page_class).open_page("/")).html
            self.assertIn(f'<style>{PAGE_LOADING_STYLE}</style><title>', html)
            self.assertNotIn("color-scheme", html)

    def test_root_builder_holds_the_current_page_at_every_level(self):
        builds = []

        class Owner(Page):
            def main(self, root):
                nested = root.div().div()
                circle = root.svg().circle()
                builds.append((self, root.root_builder.page, nested.root_builder.page,
                               circle.root_builder.page, circle.builder))

            @source
            def fragment(self, root):
                self.main(root)

        server = memory_server(Owner)
        page_id = open_page(server)
        for name in ("main", "fragment"):
            response = call(server, page_id, "source", name)
            self.assertNotIn("error", response)
            page, root_page, nested_page, svg_page, dialect = builds[-1]
            self.assertIs(root_page, page)
            self.assertIs(nested_page, page)
            self.assertIs(svg_page, page)
            self.assertNotIsInstance(dialect, Page.source_builder)
        self.assertIsNot(builds[0][0], builds[1][0])
        self.assertIsNone(Page.source_builder().page)

    def test_page_menu_slots_expand_before_transport(self):
        class Base(Page):
            def slot_actions(self, bar):
                bar.menuline(caption="Actions").menu(slots="item", item_value="nested")

        class Owner(Base):
            def main(self, root):
                self.label = "main"
                root.menu(presentation="bar", slots="actions, 10, *, |, item", item_value="01",
                          item_suffix="!").menuline("last")

            @source
            def fragment(self, root):
                self.label = "remote"
                root.div().menu(slots="item", item_value="02")

            def slot_item(self, bar, value, suffix=""):
                bar.menuline(f"{self.label}:{value}{suffix}")

        server = memory_server(Owner)
        page_id = open_page(server)
        menu = call(server, page_id, "source", "main")["value"].nodes[0]
        self.assertEqual([name for name in ("slots", "item_value", "item_suffix") if name in menu.attr], [])
        actions, gap, flex, divider, item, last = menu.value.nodes
        self.assertEqual(actions.value.nodes[0].value.nodes[0].attr["command"], "main:nested")
        self.assertEqual((gap.node_tag, gap.attr["size"]), ("spacer", 10))
        self.assertEqual((flex.node_tag, flex.attr["flex"]), ("spacer", 1))
        self.assertEqual((divider.node_tag, divider.value), ("menuline", "-"))
        self.assertEqual((item.attr["command"], last.attr["command"]), ("main:01!", "last"))
        div = call(server, page_id, "source", "fragment")["value"].nodes[0]
        self.assertEqual(div.value.nodes[0].value.nodes[0].attr["command"], "remote:02")

    def test_main_and_fragments_build_their_source(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server)
        text = asyncio.run(server.call(to_tytx({"id": "r1", "pageId": page_id, "contentType": "source",
                                                "name": "main", "params": {}})))
        lines = text.splitlines()
        # The envelope line declares one block: the Source, a GramlotBuilderBag block (GC-230 §020).
        self.assertEqual(json.loads(lines[0]), {"__envelope": {"id": "r1", "contentType": "source", "__blocks": 1}})
        self.assertEqual(json.loads(lines[1]), {"__cls": "GramlotBuilderBag"})
        self.assertEqual(json.loads(lines[-1]), {"__totalrows": len(lines) - 3})
        envelope, (main,) = read_answer(text)
        self.assertEqual(envelope, {"id": "r1", "contentType": "source"})
        self.assertIsInstance(main, SourceBag)
        self.assertEqual(main.nodes[0].attr["_text"], "homer")
        for params, expected in (({}, "check"), ({"text": "other"}, "other")):
            self.assertEqual(call(server, page_id, "source", "check_fragment", params)["value"].nodes[0].value, expected)

    def test_unknown_names_are_not_found_for_both_content_types(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server)
        for content_type, name, error_name in (("source", "nope", "SourceNotFound"), ("source", "check_endpoint", "SourceNotFound"),
                                               ("data", "nope", "EndpointNotFound"), ("data", "main", "EndpointNotFound"),
                                               ("data", "check_fragment", "EndpointNotFound")):
            with self.subTest(content_type=content_type, name=name):
                error = call(server, page_id, content_type, name)["error"]
                self.assertEqual((error["code"], error["name"]), ("not_found", error_name))
        self.assertEqual(call(server, page_id, "data", "nope")["error"],
                         {"code": "not_found", "name": "EndpointNotFound", "message": "Unknown endpoint: nope"})

    def test_endpoints_return_typed_values_and_page_expired_covers_owner_and_close(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server, owner="one")
        # The date crosses the envelope typed (::D) and comes back as the same typed value.
        for value in (3, "x", datetime.date(2020, 1, 1)):
            with self.subTest(value=value):
                response = call(server, page_id, "data", "check_endpoint", {"value": value}, owner="one")
                self.assertEqual(response, {"id": "r1", "contentType": "data", "value": value})
                self.assertIs(type(response["value"]), type(value))
        self.assertEqual(call(server, page_id, "data", "check_endpoint", {"value": 3}, owner="two")["error"]["code"],
                         "page_expired")
        server.close_page(page_id, owner="one")
        self.assertEqual(call(server, page_id, "data", "check_endpoint", {"value": 3}, owner="one")["error"]["code"],
                         "page_expired")

    def test_auth_is_closed_by_default_and_evaluate_auth_decides(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server)
        self.assertEqual(call(server, page_id, "data", "check_endpoint_auth")["error"],
                         {"code": "not_authenticated", "name": "NotAuthenticated", "message": "Access refused: check_endpoint_auth"})
        self.assertEqual(call(server, page_id, "data", "check_endpoint", {"value": 1})["value"], 1)
        for outcome in (None, "not_authorized"):
            rules = []

            class Custom(GramlotFileServer):
                def evaluate_auth(self, rule, *, owner, identity):
                    rules.append((rule, owner, identity))
                    return outcome

            custom = Custom(PAGES)
            response = call(custom, open_page(custom, owner="one"), "data", "check_endpoint_auth", owner="one",
                            identity="avatar")
            with self.subTest(outcome=outcome):
                if outcome is None:
                    self.assertEqual(response["value"], "allowed")
                else:
                    self.assertEqual(response["error"]["code"], "not_authorized")
                self.assertEqual(rules, [("admin", "one", "avatar")])
                # A call without identity passes None: the server keeps nothing of an earlier call.
                call(custom, open_page(custom, owner="one"), "data", "check_endpoint_auth", owner="one")
                self.assertEqual(rules[-1], ("admin", "one", None))

    def test_page_auth_tags_default_and_explicit_rules_on_direct_calls(self):
        executed = []

        class Warehouse:
            @endpoint
            def stock(self):
                executed.append("stock")
                return 12

            @source(auth="RETTIFICA")
            def reasons(self, root):
                executed.append("reasons")
                root.p("Inventory count")

        class MyPage(Page):
            warehouse = Warehouse()

            def pageAuthTags(self):
                return "WAREHOUSE"

            def main(self, root):
                executed.append("main")
                root.p("Warehouse")

            @source
            def inventory(self, root):
                executed.append("inventory")
                root.p("Stock")

            @endpoint(auth="RETTIFICA")
            def adjustments(self):
                executed.append("adjustments")
                return ["count"]

        server = memory_server(MyPage)
        def evaluate(rule, *, owner, identity):
            if rule is None or rule == identity:
                return None
            return "not_authenticated" if identity is None else "not_authorized"

        with mock.patch.object(server, "evaluate_auth", side_effect=evaluate):
            page_id = open_page(server)
            for kind, method, rule in [
                ("data", "warehouse.stock", "WAREHOUSE"),
                ("source", "warehouse.reasons", "RETTIFICA"),
                ("data", "adjustments", "RETTIFICA"),
                ("source", "inventory", "WAREHOUSE"),
                ("source", "main", "WAREHOUSE"),
            ]:
                other = "WAREHOUSE" if rule == "RETTIFICA" else "RETTIFICA"
                with self.subTest(method=method):
                    executed.clear()
                    for identity, expected in [(None, "not_authenticated"), (other, "not_authorized")]:
                        result = call(server, page_id, kind, method, identity=identity)
                        self.assertEqual(result["error"]["code"], expected)
                    self.assertEqual(executed, [])
                    self.assertIn("value", call(server, page_id, kind, method, identity=rule))
                    self.assertEqual(executed, [method.split(".")[-1]])

    def test_evaluate_auth_outside_its_three_outcomes_is_application_error(self):
        class Unsure(GramlotFileServer):
            def evaluate_auth(self, rule, *, owner, identity):
                return "maybe"

        server = Unsure(PAGES)
        self.assertEqual(call(server, open_page(server), "data", "check_endpoint_auth")["error"],
                         {"code": "application_error", "name": "TypeError",
                          "message": "evaluate_auth must return None, 'not_authenticated' or 'not_authorized'"})

    def test_an_element_whose_auth_rule_is_refused_never_reaches_the_client(self):
        main = call(*server_and_page(memory_server(ElementAuthPage)), "source", "main")["value"]
        self.assertEqual([(node.node_tag, node.value) for node in main], [("p", "public")])
        server = GramlotFileServer(PAGES)
        fragment = call(server, open_page(server), "source", "check_fragment_auth")["value"]
        self.assertEqual([(node.node_tag, node.value) for node in fragment], [("span", "check-public")])

    def test_an_evaluator_that_allows_keeps_every_element(self):
        rules = []

        class Allowing(GramlotServer):
            def resolve_page(self, path):
                return ElementAuthPage

            def resolve_resources(self, path, cls):
                return {"css": [], "js": []}

            def evaluate_auth(self, rule, *, owner, identity):
                rules.append((rule, owner))
                return None

        server = Allowing()
        main = call(server, open_page(server, owner="one"), "source", "main", owner="one")["value"]
        self.assertEqual([node.node_tag for node in main], ["p", "div"])
        self.assertNotIn("auth", main.nodes[1].attr)
        self.assertEqual(main.nodes[1].value.nodes[0].value, "nested")
        self.assertEqual(rules, [(None, "one"), ("admin", "one")])

    def test_a_non_string_auth_attribute_is_application_error(self):
        self.assertEqual(call(*server_and_page(memory_server(NumberAuthPage)), "source", "main")["error"],
                         {"code": "application_error", "name": "TypeError",
                          "message": "p 'p_0': 'auth' must be a string rule, not int"})

    def test_a_value_tytx_cannot_serialise_is_application_error(self):
        class SetPage(Page):
            def main(self, root):
                pass

            @endpoint
            def numbers(self):
                return {1, 2}

        server = memory_server(SetPage)
        error = call(server, open_page(server), "data", "numbers")["error"]
        self.assertEqual((error["code"], error["name"]), ("application_error", "TypeError"))

    def test_a_failing_method_is_application_error_with_details_only_under_debug(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server)
        with mock.patch.dict(os.environ):
            os.environ.pop("GRAMLOT_DEV", None)
            self.assertEqual(call(server, page_id, "data", "check_endpoint_raise")["error"],
                             {"code": "application_error", "name": "ValueError", "message": "check"})
            os.environ["GRAMLOT_DEV"] = "DEBUG"
            error = call(server, page_id, "data", "check_endpoint_raise")["error"]
        self.assertEqual(error["code"], "application_error")
        self.assertIn("check", error["details"])

    def test_invalid_request_is_the_only_exception(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server)
        valid = {"id": "r1", "pageId": page_id, "contentType": "data", "name": "check_endpoint", "params": {"value": 1}}
        changes = ({"id": None}, {"pageId": 1}, {"contentType": "other"}, {"name": None},
                   {"params": None}, {"params": [1]}, {"params": "x"})
        texts = ["not json", "[1, 2]", '"x"', "null", '{"value":"a::N"}', to_tytx({k: v for k, v in valid.items() if k != "params"}),
                 *(to_tytx({**valid, **change}) for change in changes)]
        for text in texts:
            with self.subTest(text=text), self.assertRaises(InvalidRequest):
                asyncio.run(server.call(text))


TOKEN = re.compile(r"::RSLV:([A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+)")


def raw_call(server, page_id, content_type, name, params=None, owner=None):
    """The RPC answer of one ``call`` as text: signed resolvers are opaque to a Python reader."""
    text = to_tytx({"id": "r1", "pageId": page_id, "contentType": content_type, "name": name,
                    "params": params or {}})
    return asyncio.run(server.call(text, owner=owner))


def value_rows(text):
    """The rows of the one Bag block of an RPC answer, read as JSON."""
    lines = text.splitlines()
    assert json.loads(lines[0])["__envelope"]["__blocks"] == 1
    return [json.loads(line) for line in lines[2:-1]]


class ResolverTests(unittest.TestCase):
    """A server resolver in an answer is signed for its page and runs with the ``resolver`` request (GC-230 §015)."""

    def test_directory_resolver_loads_nested_levels(self):
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "docs", "inner").mkdir(parents=True)
            Path(folder, "docs", "inner", "note.txt").write_text("x")

            class FolderPage(Page):
                def main(self, root):
                    pass

                @endpoint
                def folder(self):
                    tree = Bag()
                    tree["root"] = DirectoryResolver(folder)
                    return tree

            server = memory_server(FolderPage)
            page_id = open_page(server)
            secret = server._pages[page_id][4]
            text = raw_call(server, page_id, "data", "folder")
            (token,) = TOKEN.findall(text)
            self.assertEqual(type(decode_resolver("::RSLV:" + token, secret)), DirectoryResolver)
            # Each level answers its children with new tokens of the same page.
            for label in ("docs", "inner"):
                text = raw_call(server, page_id, "resolver", "load", {"payload": "::RSLV:" + token})
                labels = [row[1] for row in value_rows(text)]
                self.assertIn(label, labels)
                tokens = TOKEN.findall(text)
                self.assertEqual(len(tokens), 1)
                token = tokens[0]
            text = raw_call(server, page_id, "resolver", "load", {"payload": "::RSLV:" + token})
            self.assertEqual([row[1] for row in value_rows(text)], ["note_txt"])

    def test_changed_unsigned_and_foreign_tokens_are_refused(self):
        server = GramlotFileServer(PAGES)
        page_id, other_id = open_page(server), open_page(server)
        (token,) = TOKEN.findall(raw_call(server, page_id, "data", "check_resolver"))
        loaded = raw_call(server, page_id, "resolver", "load", {"payload": "::RSLV:" + token})
        self.assertIn([[], "depth", None, 1, {}], value_rows(loaded))
        unsigned = encode_resolver(decode_resolver("::RSLV:" + token, server._pages[page_id][4]))
        for name, payload in (("changed", "::RSLV:" + ("B" if token[0] == "A" else "A") + token[1:]), ("unsigned", unsigned),
                              ("not a token", "x"), ("missing", None)):
            with self.subTest(name=name):
                response = call(server, page_id, "resolver", "load", {"payload": payload})
                self.assertEqual(response["error"]["code"], "not_authorized")
        foreign = call(server, other_id, "resolver", "load", {"payload": "::RSLV:" + token})
        self.assertEqual(foreign["error"]["code"], "not_authorized")
        self.assertEqual(call(server, page_id, "resolver", "other", {"payload": "::RSLV:" + token})["error"]["code"],
                         "not_found")

    def test_read_time_kwargs_reach_the_resolver(self):
        server = GramlotFileServer(PAGES)
        page_id = open_page(server)
        (token,) = TOKEN.findall(raw_call(server, page_id, "data", "check_resolver"))
        text = raw_call(server, page_id, "resolver", "load", {"payload": "::RSLV:" + token, "kwargs": {"depth": 5}})
        self.assertIn([[], "depth", None, 5, {}], value_rows(text))


class DeclarationTests(unittest.TestCase):
    def test_main_cannot_be_declared(self):
        def main(self, root):
            pass

        for decorator, label in ((source, "@source"), (endpoint, "@endpoint"),
                                 (source(auth="x"), "@source"), (endpoint(auth="x"), "@endpoint")):
            with self.subTest(label=label), self.assertRaisesRegex(TypeError, f"^{label} cannot declare main$"):
                decorator(main)

    def test_a_marked_method_cannot_use_the_name_of_a_page_attribute(self):
        for decorator, label, name in ((endpoint, "@endpoint", "title"), (source, "@source", "storage"),
                                       (endpoint, "@endpoint", "manifest"), (endpoint, "@endpoint", "db")):
            function = decorator(lambda self: None)
            with self.subTest(label=label, name=name), self.assertRaisesRegex(
                    TypeError, f"^{label} {name} uses the name of an attribute of "):
                type("Colliding", (Page,), {name: function})

    def test_a_marked_method_can_replace_a_marked_method(self):
        class Base(Page):
            @endpoint
            def rows(self):
                return 1

        class Derived(Base):
            @endpoint
            def rows(self):
                return 2

        self.assertEqual(endpoint_methods(Derived)["rows"](Derived()), 2)

    def test_a_name_is_a_source_method_or_an_endpoint_not_both(self):
        class Both(Page):
            @source
            @endpoint
            def both(self):
                pass

        for lookup in (source_methods, endpoint_methods):
            with self.subTest(lookup=lookup.__name__), self.assertRaisesRegex(
                    TypeError, "^both is declared both as Source method and endpoint$"):
                lookup(Both)

    def test_markers_carry_the_auth_rule(self):
        class Marked(Page):
            @source
            def plain(self, root):
                pass

            @endpoint(auth="admin")
            def guarded(self):
                pass

        self.assertEqual(source_methods(Marked)["plain"].__gramlot_source__, {"auth": None})
        self.assertEqual(endpoint_methods(Marked)["guarded"].__gramlot_endpoint__, {"auth": "admin"})

    def test_a_name_outside_ascii_letters_and_word_characters_is_not_declared(self):
        class Accented(Page):
            def main(self, root):
                pass

            @endpoint
            def caffè(self):
                return "x"

        self.assertEqual(endpoint_methods(Accented), endpoint_methods(Page))
        server = memory_server(Accented)
        self.assertEqual(call(server, open_page(server), "data", "caffè")["error"]["code"], "not_found")


if __name__ == "__main__":
    unittest.main()


def test_standard_components_without_page_or_site_collection_declarations():
    class StandardPage(Page):
        def main(self, root):
            root.textbox(value="Ada")
            root.audioAnalyser(running=False)

    server = memory_server(StandardPage)
    page_id = open_page(server)
    result = call(server, page_id, "source", "main")
    assert "error" not in result
    assert len(result["value"].nodes) == 2
    assert "gramlots" not in StandardPage.__dict__
    assert "selection_trial" not in {c.name for c in server.collections}


def test_typst_is_declared_by_the_page_not_standard():
    from gramlot.collections.typst import mygramlot as typst

    class TypstPage(Page):
        gramlots = [typst]

        def main(self, root):
            root.typstPreview(value="^source")

    class DerivedPage(TypstPage):
        pass

    server = memory_server(TypstPage)
    assert "typst" not in {c.name for c in server.collections}
    assert typst in server.page_collections(DerivedPage)
    opened = asyncio.run(server.open_page("/"))
    # The page module imports the descriptor for gramlots; in the browser the specifier names the collection module.
    import json, re
    imports = json.loads(re.search(r'<script type="importmap"[^>]*>(.*?)</script>', opened.html, re.S)[1])["imports"]
    assert imports["@gramlot/gramlot/collections/typst"] == imports["@gramlot/collections/typst"]
    assert "@gramlot/gramlot/collections/inputs" not in imports
    result = call(server, opened.page_id, "source", "main")
    assert "error" not in result
    assert result["value"].nodes[0].node_tag == "typstPreview"


def test_qr_is_standard_and_linear_barcodes_require_the_page_declaration():
    import json
    import re
    from gramlot.collections.barcodes import mygramlot as barcodes

    class Qr(Page):
        def main(self, root):
            root.qrCode(value="^.url", size=200)

    class Both(Qr):
        gramlots = [barcodes]

        def main(self, root):
            super().main(root)
            root.barCode(value="^.number", format="EAN13")

    for page, expected in [(Qr, ["qrCode"]), (Both, ["qrCode", "barCode"])]:
        server = memory_server(page)
        opened = asyncio.run(server.open_page("/"))
        imports = json.loads(re.search(r'<script type="importmap"[^>]*>(.*?)</script>', opened.html, re.S)[1])["imports"]
        assert "@gramlot/libraries/leanQr" in imports
        assert ("@gramlot/libraries/jsBarcode" in imports) == (page is Both)
        assert ("@gramlot/collections/barcodes" in imports) == (page is Both)
        result = call(server, opened.page_id, "source", "main")
        assert [node.node_tag for node in result["value"].nodes] == expected


def test_source_rpc_localizes_button_and_prepared_grid_signatures():
    from gramlot import GramlotBuilder

    class TranslatedBuilder(GramlotBuilder):
        _decorated_elements = False

        def __init__(self, *args, **kwargs):
            super().__init__(*args, sourceLanguage='en', **kwargs)

        def wire_source(self, localizer=None):
            return super().wire_source({'Save::[en]': 'Salva', 'Price::[en]': 'Prezzo',
                                        'Cost::[en]': 'Costo', 'Unit::[en]': 'Unità'}.get)

    class TestPage(Page):
        source_builder = TranslatedBuilder

        def main(self, root):
            root.button('Save', aria_label='Save')
            group = root.grid(storepath='rows', rowMode='values').struct().colgroup('cost', name='Cost')
            group.column('price', name='Price', title='Unit')

    button, grid = call(*server_and_page(memory_server(TestPage)), 'source', 'main')['value'].nodes
    assert button.value == button.attr['aria_label'] == 'Salva'
    group = grid.value.nodes[0].value.nodes[0]
    assert group.attr['name'] == 'Costo'
    column = group.value.nodes[0]
    assert [column.attr[key] for key in ('field', 'name', 'title')] == ['price', 'Prezzo', 'Unità']


def test_ide_source_includes_workspace_and_filesystem_on_first_use():
    from gramlot.page import IdePage

    server = memory_server(IdePage)
    result = call(server, open_page(server), "source", "main")
    source = to_tytx(result["value"])
    assert "ideOpenWorkspace" in source
    assert "fileSystemMount" in source
    assert "ideClosed" in source


def test_language_selector_inherited_slot_and_source_language_per_request():
    class Owner(Page):
        def main(self, root):
            root.menu(presentation="bar", slots="languageSelector", languageSelector_languages="it,ar")
            root.button("Save")

    server = memory_server(Owner)
    server.sourceLanguage = "en"
    server.localizer = lambda lang: lambda marked: {"it": "Salva", "ar": "حفظ"}[lang] if marked == "Save::[en]" else None
    page_id = open_page(server)
    for code, label in (("it", "Salva"), ("ar", "حفظ")):
        message = to_tytx({"id": "language", "pageId": page_id, "contentType": "source",
                           "name": "main", "params": {}, "language": code})
        bar, button = decode_answer(asyncio.run(server.call(message)))["value"].nodes
        line, = bar.value.nodes
        assert line.attr["icon"] == "globe"
        choices, = line.value.nodes
        assert [node.attr["caption"] for node in choices.value.nodes if node.node_tag == "menuline"] == ["Italiano", "العربية"]
        assert button.value == label


def test_localized_data_and_rpc_are_request_scoped():
    data = Bag()
    data.set_item("e01", "Save::[en]", key="frame|/page", trail=["Save::[en]", "Save"])
    original = data.to_tytx()

    class Owner(Page):
        def main(self, root):
            root.dataSetter(".index", data)

        @endpoint
        def rows(self):
            return data

        @endpoint
        def items(self):
            return {"Save::[en]": ["Save::[en]", "Save", "^.name", 3, None]}

    server = memory_server(Owner)
    server.sourceLanguage = "en"
    seen = []
    def lookup(lang):
        def translate(key):
            seen.append((lang, key))
            return {"it": "Salva", "zh": "保存"}[lang]
        return translate
    server.localizer = lookup
    page_id = open_page(server)
    for lang, label in (("zh", "保存"), ("it", "Salva")):
        for name in ("main", "rows", "items"):
            seen.clear()
            request = to_tytx(dict(id="1", pageId=page_id, name=name, params={}, language=lang,
                                   contentType="source" if name == "main" else "data"))
            result = decode_answer(asyncio.run(server.call(request)))["value"]
            if name == "items":
                assert result == {"Save::[en]": [label, "Save", "^.name", 3, None]}
            else:
                bag = result.nodes[0].attr["value"] if name == "main" else result
                row, = bag.nodes
                assert (row.label, row.value) == ("e01", label)
                assert row.attr == {"key": "frame|/page", "trail": [label, "Save"]}
            assert seen == [(lang, "Save::[en]")]
            assert data.to_tytx() == original


def test_identity_change_during_localized_call():
    async def exercise():
        pending, ready = asyncio.Event(), asyncio.Event()

        class Owner(Page):
            @endpoint(auth="editor")
            async def rows(self):
                ready.set()
                if self.language == "it":
                    await pending.wait()
                return {"errors": "Save::[en]", "name": "Save", "count": 2}

        server = memory_server(Owner)
        seen = []

        def evaluate(rule, *, owner, identity):
            if rule == identity:
                return None
            return "not_authenticated" if identity is None else "not_authorized"

        def lookup(language):
            def translate(key):
                seen.append((language, key))
                return {"it": "Salva", "zh": "保存"}[language]
            return translate

        server.evaluate_auth = evaluate
        server.sourceLanguage = "en"
        server.localizer = lookup
        page_id = (await server.open_page("/", owner="one")).page_id

        async def request(request_id, identity, language):
            text = to_tytx(dict(id=request_id, pageId=page_id, language=language,
                                contentType="data", name="rows", params={}))
            return decode_answer(await server.call(text, identity=identity, owner="one"))

        first = asyncio.create_task(request("1", "editor", "it"))
        await ready.wait()
        assert (await request("2", "reader", "zh"))["error"]["code"] == "not_authorized"
        assert (await request("3", None, "zh"))["error"]["code"] == "not_authenticated"
        assert seen == []
        pending.set()
        assert (await first)["value"] == {"errors": "Salva", "name": "Save", "count": 2}
        assert (await request("4", "editor", "zh"))["value"] == {"errors": "保存", "name": "Save", "count": 2}
        assert seen == [("it", "Save::[en]"), ("zh", "Save::[en]")]

    asyncio.run(asyncio.wait_for(exercise(), timeout=5))


def test_localized_rpc_templates_are_rendered_once():
    template = "{name} saved {#} file::[en/save]"

    class Owner(Page):
        @endpoint
        def save(self, name, count):
            return {"code": "saved", "count": count, "messages": [
                self.localizer(template, {"name": name, "count": n}) for n in (1, count)
            ], "ordinary": "Save::[en]"}

        @endpoint
        def items(self):
            bag = Bag()
            bag.set_item("row", self.localizer(template, {"name": "Save::[en]", "count": 2}))
            return bag

        @endpoint
        def invalid(self):
            return self.localizer("unmarked", {})

    server = memory_server(Owner)
    server.sourceLanguage = "en"

    def lookup(language):
        def render(key, values=None):
            if values is None:
                assert key == "Save::[en]"
                return "保存"
            assert key == template
            return f"{values['count']} 个文件，操作人：{values['name']}"
        return render

    server.localizer = lookup
    page_id = open_page(server)
    name = "{#} {name} Save::[en]"
    result = call(server, page_id, "data", "save", {"name": name, "count": 2})["value"]
    assert result == {"code": "saved", "count": 2, "ordinary": "保存",
                      "messages": [f"{n} 个文件，操作人：{name}" for n in (1, 2)]}
    assert call(server, page_id, "data", "items")["value"].get_item("row") == "2 个文件，操作人：Save::[en]"
    assert call(server, page_id, "data", "invalid")["error"]["code"] == "application_error"
