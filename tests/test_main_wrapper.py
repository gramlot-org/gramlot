"""Optional middleware for the main Source request."""
import asyncio
import json

from genro_tytx import from_tytx, to_tytx
from gramlot import Page, endpoint
from gramlot.server import GramlotServer
from rpc_answer import decode_answer


class Base(Page):
    def wrapper_frame(self, root, next):
        root.h1("before")
        next(root.section(id="content"))
        root.footer("after")

    def wrapper_outer(self, root, next):
        return next(root.div(id="outer"))

    def wrapper_stop(self, root, next):
        root.p("stopped")

    async def wrapper_wait(self, root, next):
        await next(root)
        root.footer("done")

    @endpoint(auth="admin")
    def wrapper_private(self, root, next):
        raise AssertionError("must not invoke endpoints")

    @property
    def wrapper_trap(self):
        raise AssertionError("must not read properties")


class Lesson(Base):
    def main(self, root, text="lesson"):
        root.p(text)


def request(page_class=Lesson, name="main", **params):
    class Server(GramlotServer):
        def resolve_page(self, path):
            return page_class

        def resolve_resources(self, path, cls):
            return {"css": [], "js": []}

    async def run():
        server = Server()
        opened = await server.open_page("/")
        answer = decode_answer(await server.call(to_tytx(
            {"id": "r1", "pageId": opened.page_id, "contentType": "source", "name": name, "params": params})))
        return answer
    return asyncio.run(run())


def main_source(page_class=Lesson, **params):
    answer = request(page_class, **params)
    assert "error" not in answer, answer

    def rows(bag, depth=0):
        for node in bag.nodes:
            inner = hasattr(node.value, "nodes")
            yield depth, node.label.rsplit("_", 1)[0], None if inner else node.value
            if inner:
                yield from rows(node.value, depth + 1)
    return list(rows(answer["value"]))


def test_wrappers_are_opt_in_and_forward_main_parameters():
    assert main_source() == [(0, "p", "lesson")]
    assert main_source(wrapper="frame", text="inner") == [
        (0, "h1", "before"), (0, "section", None), (1, "p", "inner"), (0, "footer", "after")]


def test_order_container_and_short_circuit():
    assert main_source(wrapper="outer,frame") == [
        (0, "div", None), (1, "h1", "before"), (1, "section", None), (2, "p", "lesson"), (1, "footer", "after")]
    assert main_source(wrapper="frame,outer") == [
        (0, "h1", "before"), (0, "section", None), (1, "div", None), (2, "p", "lesson"), (0, "footer", "after")]
    assert main_source(wrapper="stop,frame") == [(0, "p", "stopped")]


def test_async_continuation():
    class AsyncLesson(Base):
        async def main(self, root):
            await asyncio.sleep(0)
            root.p("async")

    assert main_source(wrapper="wait") == [(0, "p", "lesson"), (0, "footer", "done")]
    assert main_source(AsyncLesson, wrapper="outer,wait") == [
        (0, "div", None), (1, "p", "async"), (1, "footer", "done")]


def test_only_named_methods_are_selectable_and_not_remote_sources():
    assert request(name="wrapper_frame")["error"]["code"] == "not_found"
    for selection in ("stop,missing", "trap", "private", "main", "", "frame,", "outer.frame", " frame", None, ["frame"]):
        assert request(wrapper=selection)["error"]["code"] == "not_found", selection
