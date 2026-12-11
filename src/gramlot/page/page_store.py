"""A page's server-side Bag and declarative, synchronous reactive recipe.

Transport and database access belong to integrations and application methods.
This experimental executor accepts setters, named controllers and named formulas.
``on_startup`` is the page's asynchronous task on the server event loop; it writes
Data through ``run_sync``, the adapter's path for synchronous store code.
"""
from collections import deque
from inspect import iscoroutinefunction
import re
from functools import wraps
from uuid import uuid4

from genro_bag import Bag
from genro_toolbox import get_uuid
from genro_tytx import from_tytx, to_tytx
from .builder import GramlotBuilder
from .databases import _PageDatabases
from .store_lock import StoreLock

_PATH = re.compile(r"^[^.?#\[\]!:]+(?:\.[^.?#\[\]!:]+)*$")


def store_path(path, *, relative=False):
    """Check a literal label path; empty is the root only in change messages."""
    if not isinstance(path, str) or not (relative and path == "" or _PATH.fullmatch(path)):
        raise ValueError("A store path must contain dot-separated literal labels")
    return path


def _intersects(left, right):
    return not left or not right or left == right or left.startswith(right + ".") or right.startswith(left + ".")


def _apply(data, path, message, binder_id):
    evt = message["evt"]
    if message.get("fired"):
        raise ValueError("Fired events are outside the first PageStore PoC")
    if evt == "del":
        data.pop_node(path, _reason=binder_id)
    elif evt in ("ins", "upd_value", "upd_attrs", "upd"):
        if not isinstance(message["attr"], dict):
            raise ValueError("Change attributes must be a mapping")
        # Attribute-only events must not replace the current value with a stale copy.
        if evt == "upd_attrs":
            node = data.get_node(path)
            if node is None:
                raise ValueError("Attribute target does not exist")
            node.set_attr(message["attr"], trigger=binder_id, _updattr=False,
                          _remove_null_attributes=False)
        else:
            data.set_item(path, message["value"], _attributes=message["attr"],
                          node_position=message.get("index"), _reason=binder_id,
                          _remove_null_attributes=False)
    else:
        raise ValueError("Unsupported datachange event")


def _deltas(node, pathlist, evt, reason=None, **kwargs):
    # Bag deletion events use None for the subscribed Bag's own root.
    pathlist = [] if pathlist is None else pathlist
    nodes = node if isinstance(node, list) else [node]
    for item in nodes:
        path = ".".join([*pathlist, item.label] if evt in ("ins", "del") else pathlist)
        # Freeze the value now: later controller writes must not change an earlier message.
        frozen = from_tytx(to_tytx(dict(value=item.value, attr=dict(item.attr))))
        yield path, evt, reason, frozen, kwargs.get("ind")


def _locked(method):
    @wraps(method)
    def protected(self, *args, **kwargs):
        with self.lock:
            return method(self, *args, **kwargs)
    return protected


class _StoreAccess:
    """Temporary two-way binding. Only the requested branch crosses the TYTX boundary."""

    def __init__(self, store, path):
        self.store = store
        self.path = "" if path is None else store_path(path)
        self.identifier = "access_" + get_uuid()
        # Bag.replace emits its one atomic update on the parent node.
        self._holder = Bag()
        self._replacing = False

    def _receive(self, wire):
        message = from_tytx(wire)
        path = message["path"]
        if path:
            _apply(self.bag, path, message, self.identifier)
            return
        value = message["value"]
        if message.get("evt") == "del" or not message.get("exists", True):
            value = Bag()
        if not isinstance(value, Bag):
            raise TypeError("Store access requires a Bag branch")
        if message["op"] == "snapshot":
            self.bag = value
            self._holder.set_item("branch", value, _attributes=message["attr"])
        elif message["evt"] != "upd_attrs":
            self._replacing = True
            try:
                self.bag.replace(value)
            finally:
                self._replacing = False

    def _send(self, node, pathlist, evt, reason=None, **kwargs):
        if reason == self.identifier or reason == "autocreate":
            return
        if self._replacing and node is self.bag.parent_node:
            return
        for path, event, _, frozen, index in _deltas(node, pathlist[1:], evt, reason, **kwargs):
            self.store.change(self.identifier, dict(path=path, evt=event, index=index, **frozen))

    def _open(self):
        try:
            self.store._subscribe(self.identifier, self.path, self._receive)
            self._holder.subscribe(self.identifier, any=self._send)
            return self.bag
        except BaseException:
            self.store.unsubscribe(self.identifier)
            raise

    def __enter__(self):
        self.store.lock.__enter__()
        try:
            return self._open()
        except BaseException:
            self.store.lock.__exit__(None, None, None)
            raise

    async def __aenter__(self):
        await self.store.lock.__aenter__()
        try:
            return self._open()
        except BaseException:
            await self.store.lock.__aexit__(None, None, None)
            raise

    def __exit__(self, *exc):
        try:
            self._holder.unsubscribe(self.identifier, any=True)
            self.store.unsubscribe(self.identifier)
        finally:
            self.store.lock.__exit__(*exc)

    async def __aexit__(self, *exc):
        self.__exit__(*exc)


class PageStore(_PageDatabases):
    """One live Bag per page ID. Subclasses declare their recipe in main(root)."""

    def __init__(self):
        self.builder = GramlotBuilder()
        self.data = self.builder.data
        self._subscribers = {}
        self._bound_paths = {}
        self._path_clients = set()
        self._shared_store_registry = None
        self.lock = StoreLock()
        self._changes = deque()
        self._dispatching = False
        self._root_origin = None
        self._closed = False
        self._started = False
        self._publish_to_page = None
        self._source_builder = None
        self._invoke_store = None
        self._startup_task = None
        self._application = None
        self._request_identity = None

    @property
    def request_identity(self):
        """Trusted host identity of the WebSocket that serves this store, or None.

        The adapter gives it when it connects the page channel. It is None before the
        connection and after the transport loss."""
        return self._request_identity

    @property
    def application(self):
        """The object that gives the pages the API of the application, as ``Page.application``, or None."""
        return None if self._application is None else self._application()

    def access(self, path=None):
        """Hold this store while a local Bag mirrors the selected branch."""
        return _StoreAccess(self, path)

    def source_builder(self):
        """A new builder with the page's collections, loaded by the server, for Source replies."""
        if self._source_builder is None:
            raise RuntimeError("source_builder requires a PageStore opened by GramlotServer")
        return self._source_builder()

    def shared_store(self, key, factory):
        """Resolve an application-authorized, server-owned store; keys never come from a binder."""
        if self._shared_store_registry is None:
            raise RuntimeError("shared_store requires a PageStore opened by GramlotServer")
        return self._shared_store_registry(key, factory)

    def bind_path(self, path, target, target_path, *, authorize, writable=False):
        """Bind a local branch to another store. The application supplies a live access check.

        Server code writes the target store. Client writes are denied unless explicitly enabled.
        The target survives closing this page; each page owns only its subscription.
        """
        self._require_open()
        store_path(path)
        store_path(target_path)
        if target is self or not isinstance(target, PageStore) or not callable(authorize):
            raise ValueError("A binding requires another PageStore and an authorization callable")
        if not authorize():
            raise PermissionError("Shared path access denied")
        if any(_intersects(path, existing) for existing in self._bound_paths):
            raise ValueError("Shared paths must not overlap")
        pending, seen = [target], set()
        while pending:
            item = pending.pop()
            if item is self:
                raise ValueError("Shared path cycles are not supported")
            if id(item) in seen:
                continue
            seen.add(id(item))
            pending.extend(record[0] for record in item._bound_paths.values())
        identifier = "bound_" + uuid4().hex
        record = (target, target_path, identifier, authorize, writable)
        self._bound_paths[path] = record
        target._path_clients.add((self, path))

        def receive(wire):
            if self._closed or self._bound_paths.get(path) is not record:
                return
            try:
                allowed = bool(authorize())
            except Exception:
                allowed = False
            if not allowed:
                self.unbind_path(path)
                return
            message = from_tytx(wire)
            local = path + "." + message["path"] if message["path"] else path
            if message["op"] == "snapshot" and not message["exists"] or message.get("evt") == "del":
                self.data.pop_node(local)
            elif message.get("evt") == "upd_attrs":
                self.data.get_node(local).set_attr(message["attr"], _updattr=False,
                                                  _remove_null_attributes=False)
            else:
                self.data.set_item(local, message["value"], _attributes=message["attr"],
                                   node_position=message.get("index"), _remove_null_attributes=False)
        try:
            with target.lock:
                target.subscribe(identifier, target_path, receive)
        except Exception:
            self.unbind_path(path)
            raise
        return identifier

    def is_path_bound(self, path):
        return path in self._bound_paths

    def unbind_path(self, path):
        record = self._bound_paths.pop(path, None)
        if record is not None:
            record[0]._path_clients.discard((self, path))
            record[0].unsubscribe(record[2])
            self.data.pop_node(path)

    def unbind_paths(self):
        """Detach every shared view, for example when a page changes principal."""
        for path in list(self._bound_paths):
            self.unbind_path(path)

    def _shared_change(self, path, message):
        for local, (target, remote, identifier, authorize, writable) in list(self._bound_paths.items()):
            if not _intersects(path, local):
                continue
            if not authorize():
                self.unbind_path(local)
                raise PermissionError("Shared path access denied")
            if not writable or path != local and not path.startswith(local + "."):
                raise PermissionError("Shared path is read-only or an ancestor replacement was attempted")
            relative = path[len(local):].lstrip(".")
            with target.lock:
                target.change(identifier, {**message, "path":relative})
                # The target omits the originating subscriber. Refresh this page's mirror too.
                receive = target._subscribers[identifier][1]
                receive(to_tytx(target._snapshot(identifier, remote)))
            return True
        return False

    def main(self, root):
        """Declare server dataSetter, dataController and dataFormula nodes."""

    def start(self):
        """Build once and automatically activate the builder's server recipe."""
        self._require_open()
        if self._started:
            raise RuntimeError("PageStore is already started")
        if iscoroutinefunction(self.main):
            raise TypeError("The PageStore PoC requires a synchronous main")
        self._started = True
        try:
            self.main(self.builder.source)
            # Queue the original delta before controllers can emit derived changes.
            self.data.subscribe("page-store", any=self._on_change)
            self.data.parent.subscribe("page-store-root", any=self._on_root)
            self.builder._start_reactivity(self)
        except BaseException:
            self.close()
            raise

    async def on_startup(self):
        """Run on the server event loop once the recipe is active; ``close`` cancels it.

        The base implementation does nothing. Data written here goes through
        ``run_sync``, so it never runs concurrently with controllers and binder changes.
        """

    async def run_sync(self, function, *args, **kwargs):
        """Run a synchronous function on the adapter's path for controllers and binder
        changes, under its lock; its Data changes reach subscribers like a controller's."""
        self._require_open()
        if self._invoke_store is None:
            raise RuntimeError("PageStore is not attached to a server")

        def run():
            self._require_open()
            return function(*args, **kwargs)
        async with self.lock:
            return await self._invoke_store(self.lock.delegate(run))

    @_locked
    def subscribe(self, binder_id, path, send):
        """Register and synchronously enqueue a snapshot before any later changes."""
        self._require_open()
        self._subscribe(binder_id, store_path(path), send)

    def _subscribe(self, binder_id, path, send):
        self._require_open()
        for local, record in list(self._bound_paths.items()):
            if _intersects(path, local) and not record[3]():
                self.unbind_path(local)
        if binder_id in self._subscribers:
            raise ValueError("Binder is already registered")
        self._subscribers[binder_id] = (path, send)
        try:
            send(to_tytx(self._snapshot(binder_id, path)))
        except BaseException:
            self._subscribers.pop(binder_id, None)
            raise

    @_locked
    def publish(self, topic, payload=None, *, metadata=None, page_id=None):
        """Publish locally, or to a same-owner browser page when page_id is given."""
        self._require_open()
        if page_id is not None:
            if metadata is not None:
                raise ValueError("Browser publication does not accept server subscription metadata")
            if self._publish_to_page is None:
                raise RuntimeError("PageStore is not attached to a server")
            return self._publish_to_page(topic, {} if payload is None else payload, page_id)
        if self.builder._binding_runtime is None:
            raise RuntimeError("PageStore recipe is not active")
        self.builder._binding_runtime.publish(topic, {} if payload is None else payload, metadata=metadata)

    @_locked
    def unsubscribe(self, binder_id):
        self._subscribers.pop(binder_id, None)

    def _snapshot(self, binder_id, path):
        if not path:
            return dict(op="snapshot", binderId=binder_id, path="", value=self.data, attr={}, exists=True)
        node = self.data.get_node(path)
        return dict(op="snapshot", binderId=binder_id, path="",
                    value=node.value if node else None, attr=dict(node.attr) if node else {},
                    exists=node is not None)

    @_locked
    def change(self, binder_id, message):
        """Apply a change only within the registered server branch."""
        self._require_open()
        base, _ = self._subscribers[binder_id]
        relative = store_path(message["path"], relative=True)
        path = base + "." + relative if relative and base else relative or base
        if self._shared_change(path, message):
            return
        if path:
            _apply(self.data, path, message, binder_id)
        else:
            self._root_origin = binder_id
            try:
                self.data.replace(message["value"])
            finally:
                self._root_origin = None

    def _on_root(self, node, evt, **kwargs):
        if node is self.data.parent_node:
            self._on_change(node, [], evt, self._root_origin)

    def _on_change(self, node, pathlist, evt, reason=None, **kwargs):
        if reason == "autocreate":
            return
        self._changes.extend(_deltas(node, pathlist, evt, reason, **kwargs))
        if self._dispatching:
            return
        self._dispatching = True
        try:
            while self._changes:
                path, evt, origin, frozen, index = self._changes.popleft()
                for binder_id, (base, send) in list(self._subscribers.items()):
                    if binder_id == origin or not _intersects(path, base):
                        continue
                    if not base or path == base or path.startswith(base + "."):
                        message = dict(op="change", binderId=binder_id,
                                       path=path[len(base) + 1:] if base else path,
                                       evt=evt, origin=origin if origin in self._subscribers else None,
                                       index=index, **frozen)
                    else:
                        if evt == "upd_attrs":
                            continue
                        # Derive the branch change from this event's frozen value,
                        # not from a later state produced by another controller write.
                        value = frozen["value"]
                        relative = base[len(path) + 1:] if path else base
                        child = value.get_node(relative) if evt != "del" and isinstance(value, Bag) else None
                        message = dict(op="change", binderId=binder_id, path="",
                                       evt="upd_value" if child is not None else "del",
                                       value=child.value if child is not None else None,
                                       attr=dict(child.attr) if child is not None else {},
                                       origin=origin if origin in self._subscribers else None,
                                       index=None)
                    send(to_tytx(message))
        finally:
            self._dispatching = False

    def _require_open(self):
        if self._closed:
            raise RuntimeError("PageStore is closed")

    def close(self):
        if self._closed:
            return
        self._closed = True
        self.lock.when_idle(self._dispose)

    def _dispose(self):
        for page, path in list(self._path_clients):
            page.unbind_path(path)
        self.unbind_paths()
        task = self._startup_task
        if task is not None and not task.done():
            # close may run in an adapter's worker thread: the task belongs to the server loop.
            task.get_loop().call_soon_threadsafe(task.cancel)
        self._publish_to_page = None
        self._source_builder = None
        self._invoke_store = None
        self.builder._stop_reactivity()
        self.data.unsubscribe("page-store", any=True)
        self.data.parent.unsubscribe("page-store-root", any=True)
        self._subscribers.clear()
        self._changes.clear()

