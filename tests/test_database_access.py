"""Host-provided database access without a core backend dependency."""
import unittest
from genro_tytx import from_tytx, to_tytx
from gramlot import Page, PageStore, endpoint
from gramlot.server import GramlotServer
from rpc_answer import decode_answer


class DatabaseAccessTests(unittest.IsolatedAsyncioTestCase):
    async def test_page_store_and_rpc_receive_the_host_service(self):
        class HostDatabases:
            db = "default"
            async_db = "async default"
            def get_db(self, name):
                if name == 'missing':
                    raise LookupError(name)
                return name or 'default'
            def get_async_db(self, name):
                return ['async', self.get_db(name)]
        class HostedPage(Page):
            @endpoint
            def read(self, name=None):
                return self.db if name is None else self.get_db(name)
            @endpoint
            async def read_async(self):
                return self.get_async_db('named')
        class Store(PageStore):
            def main(self, root):
                self.data.set_item('initial', self.get_db('store'))
        class Server(GramlotServer):
            def resolve_page(self, path):
                return HostedPage
            def resolve_resources(self, path, cls):
                return {"css": [], "js": []}
            def resolve_page_store(self, cls):
                return Store
        server = Server()
        application = HostDatabases()
        server.application = application
        self.addCleanup(server.close_all)
        page_id = (await server.open_page('/', owner='owner')).page_id
        store = server.page_store(page_id, owner='owner')
        self.assertEqual(store.data.get_item('initial'), 'store')
        self.assertEqual(store.get_async_db('store'), ['async', 'store'])
        for method, params, expected in [('read', {}, 'default'), ('read', {'name':'named'}, 'named'),
                                         ('read_async', {}, ['async','named'])]:
            result = decode_answer(await server.call(to_tytx(dict(id='r', pageId=page_id,
                contentType='data', name=method, params=params)), owner='owner'))
            self.assertEqual(result['value'], expected)
        with self.assertRaises(LookupError):
            store.get_db('missing')

    def test_an_unbound_host_fails_explicitly(self):
        for cls in (Page, PageStore):
            for method in ('db', 'async_db'):
                with self.subTest(cls=cls, method=method):
                    service = getattr(cls(), method)
                    self.assertFalse(any(flag for group in service.capabilities.values() for flag in group.values()))
                    with self.assertRaisesRegex(RuntimeError, "unsupported"):
                        service.pkey("people")
                    with self.assertRaisesRegex(RuntimeError, "unsupported"):
                        getattr(cls(), "get_" + method)("other")
            with self.assertRaisesRegex(RuntimeError, "unsupported"):
                cls().storage.node("root:sample")
