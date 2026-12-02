"""PageStore.on_startup: the page's task on the server loop, run_sync and its lifetime."""
import asyncio
import tempfile
import unittest
from pathlib import Path

from genro_tytx import from_tytx
from gramlot import PageStore
from gramlot.server import GramlotFileServer, PageExpired

PAGE = """from gramlot import Page as BasePage, PageStore as BasePageStore
import asyncio, threading, time
class Page(BasePage):
    def main(self, root): root.h1('Store')
"""


class PoolServer(GramlotFileServer):
    """Run store code as an adapter does: on a thread pool, one function at a time."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.store_lock = asyncio.Lock()

    async def _invoke_store(self, function, *args, **kwargs):
        async with self.store_lock:
            return await asyncio.to_thread(function, *args, **kwargs)


class OnStartupTests(unittest.IsolatedAsyncioTestCase):
    async def open(self, store_source, server_class=GramlotFileServer, **options):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        Path(directory.name, "index.py").write_text(PAGE + store_source)
        server = server_class(directory.name, **options)
        self.addCleanup(server.close_all)
        opened = await server.open_page("/", owner="owner")
        return server, opened.page_id, server.page_store(opened.page_id, owner="owner")

    async def test_runs_on_the_loop_after_the_recipe_is_active(self):
        server, _, store = await self.open("""
class PageStore(BasePageStore):
    def main(self, root):
        root.dataSetter('quantity', 2)
        root.dataFormula('total', func='calculate', quantity='^quantity', _onStart=True)
    def calculate(self, quantity): return quantity * 10
    async def on_startup(self):
        self.seen = (self.builder._binding_runtime is not None, self.data.get_item('total'))
        await self.run_sync(self.data.set_item, 'quantity', 5)
""")
        await store._startup_task
        self.assertEqual(store.seen, (True, 20))
        self.assertEqual(store.data.get_item("total"), 50)

    async def test_a_store_without_on_startup_has_no_task(self):
        _, _, store = await self.open("""
class PageStore(BasePageStore):
    def main(self, root): root.dataSetter('quantity', 2)
""")
        self.assertIsNone(store._startup_task)

    async def test_run_sync_writes_are_serialized_with_controllers_and_binder_changes(self):
        server, _, store = await self.open("""
class PageStore(BasePageStore):
    def main(self, root):
        self.guard, self.inside, self.peak = threading.Lock(), {}, 0
        root.dataSetter('work', {'counter': 0, 'request': ''})
        root.dataController(func='derive', counter='^work.counter')
        root.dataController(func='answer', request='^work.request')
    def busy(self, path, value):
        # Count threads inside store code; a controller nested in a write is the same thread.
        thread = threading.get_ident()
        with self.guard:
            self.inside[thread] = self.inside.get(thread, 0) + 1
            self.peak = max(self.peak, len(self.inside))
        time.sleep(0.002)
        self.data.set_item(path, value)
        with self.guard:
            self.inside[thread] -= 1
            if not self.inside[thread]:
                del self.inside[thread]
    def derive(self, node, counter): self.busy('work.double', counter * 2)
    def answer(self, node, request): self.busy('work.reply', request.upper())
    async def on_startup(self):
        for value in range(1, 21):
            await self.run_sync(self.busy, 'work.counter', value)
            await asyncio.sleep(0)
""", PoolServer, websocket_url="/gramlot/store")
        received = {"a": [], "b": []}
        # Subscribed before the first await: the task has not run yet.
        for binder in received:
            store.subscribe(binder, "work", lambda wire, binder=binder: received[binder].append(from_tytx(wire)))
        for index in range(20):
            await server._invoke_store(store.change, "a", dict(
                path="request", evt="upd_value", value=f"r{index}", attr={}))
            await asyncio.sleep(0)
        await store._startup_task
        self.assertEqual(store.peak, 1)
        self.assertEqual((store.data.get_item("work.counter"), store.data.get_item("work.double")), (20, 40))
        changes = [(m["path"], m["value"]) for m in received["b"] if m["op"] == "change"]
        self.assertEqual(len(changes), 80)
        # Each write is followed by its controller's write: nothing interleaves.
        for (path, value), following in zip(changes[::2], changes[1::2]):
            if path == "counter":
                self.assertEqual(following, ("double", value * 2))
            else:
                self.assertEqual(following, ("reply", value.upper()))
        self.assertEqual({path for path, _ in changes[::2]}, {"counter", "request"})

    async def test_close_cancels_the_task_and_its_finally_runs(self):
        server, page_id, store = await self.open("""
class PageStore(BasePageStore):
    def main(self, root):
        self.started, self.finished = asyncio.Event(), False
    async def on_startup(self):
        try:
            self.started.set()
            await asyncio.Event().wait()
        finally:
            self.finished = True
""")
        await store.started.wait()
        # Adapters close pages from their worker threads.
        await asyncio.to_thread(server.close_page, page_id, owner="owner")
        await asyncio.gather(store._startup_task, return_exceptions=True)
        self.assertTrue(store._startup_task.cancelled())
        self.assertTrue(store.finished)
        with self.assertRaisesRegex(RuntimeError, "closed"):
            await store.run_sync(print)

    async def test_failure_is_logged_and_closes_the_page_and_its_channel(self):
        server, page_id, store = await self.open("""
class PageStore(BasePageStore):
    def main(self, root): root.dataSetter('status', '')
    async def on_startup(self):
        await self.run_sync(self.data.set_item, 'status', 'loading')
        raise ValueError('feed unavailable')
""", PoolServer, websocket_url="/gramlot/store")
        wires = []
        server.connect_page_channel(page_id, wires.append, owner="owner")
        task = store._startup_task
        with self.assertLogs("gramlot.server.gramlot_server", "ERROR") as logs:
            await task
        self.assertIn("feed unavailable", "\n".join(logs.output))
        self.assertEqual([from_tytx(wire) for wire in wires], [{"op": "closed", "pageId": page_id}])
        self.assertTrue(store._closed)
        with self.assertRaises(PageExpired):
            server.page_store(page_id, owner="owner")

    async def test_the_page_is_closed_before_the_channel_gets_closed(self):
        server, page_id, store = await self.open("""
class PageStore(BasePageStore):
    def main(self, root): root.dataSetter('status', '')
    async def on_startup(self):
        raise ValueError('feed unavailable')
""", PoolServer, websocket_url="/gramlot/store")
        states = []

        def send(wire):
            try:
                server.page_store(page_id, owner="owner")
                states.append("open")
            except PageExpired:
                states.append("expired")

        server.connect_page_channel(page_id, send, owner="owner")
        with self.assertLogs("gramlot.server.gramlot_server", "ERROR"):
            await store._startup_task
        self.assertEqual(states, ["expired"])
        self.assertTrue(store._closed)

    async def test_run_sync_requires_a_server(self):
        store = PageStore()
        store.start()
        self.addCleanup(store.close)
        with self.assertRaisesRegex(RuntimeError, "not attached"):
            await store.run_sync(print)


if __name__ == "__main__":
    unittest.main()
