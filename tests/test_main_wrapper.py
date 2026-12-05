"""``main_wrapper``: a base class acts around the ``main`` of its subclasses."""
import asyncio
import json

from genro_tytx import from_tytx, to_tytx
from gramlot import Page
from gramlot.server import GramlotServer


class Plain(Page):
    def main(self, root):
        root.p("plain")


class Base(Page):
    def main_wrapper(self, root):
        root.h1("before")
        self.main(root.section(id="content"))
        root.footer("after")


class Lesson(Base):
    def main(self, root):
        root.p("lesson")


class Outer(Base):
    def main_wrapper(self, root):
        super().main_wrapper(root.div(id="outer"))


class Nested(Outer):
    def main(self, root):
        root.p("nested")


def main_source(page_class):
    """The Source that the server gives for ``main`` of ``page_class``."""
    class Server(GramlotServer):
        def resolve_page(self, path):
            return page_class

        def resolve_resources(self, path, cls):
            return {"css": [], "js": []}

    async def run():
        server = Server()
        opened = await server.open_page("/")
        answer = json.loads(await server.call(to_tytx(
            {"id": "r1", "pageId": opened.page_id, "contentType": "source", "name": "main", "params": {}})))
        assert "error" not in answer, answer
        return from_tytx(answer["value"])

    def rows(bag, depth=0):
        for node in bag.nodes:
            inner = hasattr(node.value, "nodes")
            yield depth, node.label.rsplit("_", 1)[0], None if inner else node.value
            if inner:
                yield from rows(node.value, depth + 1)
    return list(rows(asyncio.run(run())))


def test_a_page_with_no_main_wrapper_gets_its_main():
    assert Plain.main_wrapper is None
    assert main_source(Plain) == [(0, "p", "plain")]


def test_the_server_calls_main_wrapper_and_main_wrapper_calls_main():
    assert main_source(Lesson) == [(0, "h1", "before"), (0, "section", None), (1, "p", "lesson"), (0, "footer", "after")]


def test_a_base_class_above_another_calls_super():
    assert main_source(Nested) == [(0, "div", None), (1, "h1", "before"), (1, "section", None), (2, "p", "nested"),
                                   (1, "footer", "after")]


def test_main_wrapper_is_not_a_source_method_of_the_browser():
    class Server(GramlotServer):
        def resolve_page(self, path):
            return Lesson

        def resolve_resources(self, path, cls):
            return {"css": [], "js": []}

    async def run():
        server = Server()
        opened = await server.open_page("/")
        return json.loads(await server.call(to_tytx(
            {"id": "r1", "pageId": opened.page_id, "contentType": "source", "name": "main_wrapper", "params": {}})))
    assert asyncio.run(run())["error"]["code"] == "not_found"
