"""The page reaches the application that serves it: ``application`` and ``storage``."""
import gc
import json
import unittest

from genro_tytx import to_tytx
from gramlot import Page, endpoint
from gramlot.server import GramlotServer
from rpc_answer import decode_answer


class Storage:
    def node(self, path):
        return f"node of {path}"


class Application:
    storage = Storage()


class StoragePage(Page):
    def main(self, root):
        root.div("ok")

    @endpoint
    def read(self, path, **kwargs):
        return self.storage.node(path)

    @endpoint
    def same_application(self, **kwargs):
        return self.application is APPLICATION


APPLICATION = Application()


class MemoryServer(GramlotServer):
    def resolve_page(self, path):
        return StoragePage

    def resolve_resources(self, path, cls):
        return {"css": [], "js": []}


async def call(server, page_id, name, **params):
    return decode_answer(await server.call(to_tytx({"id": "r1", "pageId": page_id, "contentType": "data",
                                                 "name": name, "params": params})))


class PageApplicationTests(unittest.IsolatedAsyncioTestCase):
    async def test_the_server_gives_its_application_to_the_page(self):
        server = MemoryServer()
        server.application = APPLICATION
        opened = await server.open_page("/")
        self.assertEqual((await call(server, opened.page_id, "same_application"))["value"], True)
        self.assertEqual((await call(server, opened.page_id, "read", path="lessons:a.txt"))["value"],
                         "node of lessons:a.txt")

    async def test_the_server_does_not_keep_its_application_alive(self):
        server = MemoryServer()
        application = Application()
        server.application = application
        self.assertIs(server.application, application)
        del application
        gc.collect()
        self.assertIsNone(server.application)
        server.application = None
        self.assertIsNone(server.application)

    async def test_storage_without_an_application_is_an_error(self):
        server = MemoryServer()
        opened = await server.open_page("/")
        response = await call(server, opened.page_id, "read", path="lessons:a.txt")
        self.assertEqual(response["error"]["name"], "RuntimeError")
        self.assertEqual(response["error"]["message"], "This page host does not provide an application")

    def test_a_page_outside_a_server_has_no_application(self):
        self.assertIsNone(StoragePage().application)
