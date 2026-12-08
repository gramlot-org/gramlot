"""Scoped PageStore access through the same Bag protocol as ordinary binders."""
import asyncio
import unittest

from genro_bag import Bag
from genro_tytx import from_tytx
from gramlot import Page, PageStore
from gramlot.server import GramlotServer, PageExpired


class AreaStore(PageStore):
    def main(self, root):
        root.dataSetter("shape", Bag(dict(base=1, height=2)))
        root.dataController(func="calculate", base="^shape.base")

    def calculate(self, node, base):
        self.data.set_item("shape.area", base * self.data.get_item("shape.height"))


class StoreAccessTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.store = AreaStore()
        self.store.start()
        self.addCleanup(self.store.close)

    def test_scoped_binding_both_directions_in_order_and_cleanup(self):
        events = []
        self.store.subscribe("observer", "shape", lambda wire: events.append(from_tytx(wire)))
        with self.store.access("shape") as shape:
            self.assertIsInstance(shape, Bag)
            self.assertIsNot(shape, self.store.data.get_item("shape"))
            shape.set_item("base", 3)
            self.assertEqual(shape.get_item("area"), 6)
            self.assertEqual([(m["path"], m["value"]) for m in events[1:]], [("base", 3), ("area", 6)])
            with self.store.access() as all_data:
                all_data.set_item("shape.extra.x", 4)
                self.assertEqual(shape.get_item("extra.x"), 4)
                shape.get_node("extra.x").set_attr(dict(unit="m"))
                self.assertEqual(all_data.get_node("shape.extra.x").attr, {"unit": "m"})
                shape.pop_node("extra.x")
                self.assertIsNone(all_data.get_node("shape.extra.x"))
        shape.set_item("base", 10)
        self.assertEqual(self.store.data.get_item("shape.base"), 3)
        self.store.data.set_item("shape.height", 5)
        self.assertEqual(shape.get_item("height"), 2)

    def test_branch_root_replacement_is_atomic_and_has_no_echo(self):
        with self.store.access("nested.branch") as branch, self.store.access() as root:
            self.assertIsNone(root.get_node("nested"))
            seen = []
            self.store.subscribe("observer", "nested.branch", lambda wire: seen.append(from_tytx(wire)))
            branch.replace(Bag(dict(x=5)))
            self.assertEqual(root.get_item("nested.branch.x"), 5)
            replacement = Bag()
            replacement.set_item("nested.branch.x", 9)
            root.replace(replacement)
            self.assertEqual(branch.get_item("x"), 9)
            root.pop_node("nested")
            self.assertIsNone(branch.get_node("x"))
            self.assertEqual(len(seen), 4)

    async def test_sibling_tasks_and_worker_share_one_lock_across_paths(self):
        entered = []
        started = asyncio.Event()

        async def write(path):
            started.set()
            async with self.store.access(path) as bag:
                entered.append(path)
                bag.set_item("done", True)

        async with self.store.access("shape") as shape:
            first = asyncio.create_task(write("one"))
            await started.wait()
            started.clear()
            second = asyncio.create_task(write("two"))
            await started.wait()
            self.assertEqual(entered, [])
            with self.store.access("shape") as nested:
                nested.set_item("base", 8)
            self.assertEqual(shape.get_item("area"), 16)
            await asyncio.to_thread(self.store.lock.delegate(self.store.subscribe), "ws", "shape", lambda _: None)
            await asyncio.to_thread(self.store.lock.delegate(self.store.change), "ws",
                                    dict(path="base", evt="upd_value", value=7, attr={}))
            self.assertEqual(shape.get_item("area"), 14)
        await asyncio.gather(first, second)
        self.assertEqual(entered, ["one", "two"])

    async def test_cancellation_of_waiter_and_owner_and_exception_cleanup(self):
        ready = asyncio.Event()

        async def hold():
            async with self.store.access("shape") as bag:
                bag.set_item("base", 7)
                ready.set()
                await asyncio.Future()

        owner = asyncio.create_task(hold())
        await ready.wait()
        waiter = asyncio.create_task(hold())
        await asyncio.sleep(0)
        for task in (waiter, owner):
            task.cancel()
            with self.assertRaises(asyncio.CancelledError):
                await task
        with self.assertRaises(TypeError):
            async with self.store.access("shape.base"):
                self.fail("A scalar is not a Bag")
        with self.assertRaisesRegex(ValueError, "boom"):
            with self.store.access("shape") as bag:
                self.assertEqual(bag.get_item("area"), 14)
                bag.set_item("base", 9)
                raise ValueError("boom")
        self.assertFalse(self.store._subscribers)
        async with self.store.access("shape") as current:
            self.assertEqual(current.get_item("area"), 18)

    async def test_lazy_http_only_store_is_shared_only_between_owned_pages(self):
        class Plain(Page):
            def main(self, root):
                pass

        class Server(GramlotServer):
            def resolve_page(self, path):
                return Plain

            def resolve_resources(self, path, cls):
                return {"css": [], "js": []}

        server = Server()
        self.addCleanup(server.close_all)
        pages = []
        for owner in ("a", "a", "b", None, None):
            page_id = (await server.open_page("/", owner=owner)).page_id
            pages.append(server.page_for_call(Plain, page_id=page_id, owner=owner, identity=None))
        a, b, foreign, anonymous, other = pages
        async with a.page_store(b.page_id, path="counter") as counter:
            counter.set_item("n", 42)
        with b.page_store() as root:
            self.assertEqual(root.get_item("counter.n"), 42)
        with anonymous.page_store() as root:
            root.set_item("local", True)
        for caller, target in ((a, foreign), (anonymous, other)):
            with self.assertRaises(PageExpired):
                caller.page_store(target.page_id)
