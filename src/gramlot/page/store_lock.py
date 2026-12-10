"""One FIFO gate for a store's synchronous workers and asynchronous tasks."""

import asyncio
from collections import deque
from concurrent.futures import Future
from functools import wraps
from threading import Lock, current_thread, local


class StoreLock:
    """Re-enter from the same execution, including a delegated synchronous worker.

    A task is distinct from its parent even when they share the same thread
    and context variables. No thread is occupied waiting on behalf of a task.
    """

    def __init__(self):
        self._guard = Lock()
        self._worker = local()
        self._owner = None
        self._depth = 0
        self._waiting = deque()
        self._cleanup = None

    def _execution(self):
        try:
            task = asyncio.current_task()
        except RuntimeError:  # no event loop in a synchronous worker
            task = None
        return task or getattr(self._worker, "owner", current_thread())

    def _request(self, owner):
        with self._guard:
            if self._owner is None or self._owner is owner:
                self._owner = owner
                self._depth += 1
                return None
            ticket = Future()
            self._waiting.append((owner, ticket))
            return ticket

    def _release(self, owner):
        with self._guard:
            if self._owner is not owner:
                raise RuntimeError("Store lock is not held by this execution")
            self._depth -= 1
            if self._depth:
                return
            cleanup, self._cleanup = self._cleanup, None
            if self._waiting:
                self._owner, ticket = self._waiting.popleft()
                self._depth = 1
            else:
                self._owner = ticket = None
        try:
            if cleanup is not None:
                cleanup()
        finally:
            if ticket is not None:
                ticket.set_result(None)

    def when_idle(self, cleanup):
        """Close a detached store after its current owner finishes."""
        with self._guard:
            if self._owner is not None:
                self._cleanup = cleanup
                return
        cleanup()

    def delegate(self, function):
        """Carry the lock into one worker call, never into unrelated child tasks."""
        owner = self._execution()
        if self._owner is not owner:
            raise RuntimeError("Store lock must be held before delegating")

        @wraps(function)
        def run(*args, **kwargs):
            previous = getattr(self._worker, "owner", None)
            self._worker.owner = owner
            try:
                return function(*args, **kwargs)
            finally:
                if previous is None:
                    del self._worker.owner
                else:
                    self._worker.owner = previous
        return run

    def __enter__(self):
        owner = self._execution()
        ticket = self._request(owner)
        if ticket is not None:
            try:
                if isinstance(owner, asyncio.Task) and not hasattr(self._worker, "owner"):
                    raise RuntimeError("Use async with for contended store access on the event loop")
                ticket.result()
            except BaseException:
                self._withdraw(owner, ticket)
                raise
        return self

    def __exit__(self, *exc):
        self._release(self._execution())

    def _withdraw(self, owner, ticket):
        with self._guard:
            if self._owner is not owner:
                self._waiting.remove((owner, ticket))
                return
        # Ownership was handed over while cancellation was being delivered.
        self._release(owner)

    async def __aenter__(self):
        owner = self._execution()
        ticket = self._request(owner)
        if ticket is not None:
            try:
                await asyncio.shield(asyncio.wrap_future(ticket))
            except BaseException:
                self._withdraw(owner, ticket)
                raise
        return self

    async def __aexit__(self, *exc):
        self._release(self._execution())
