"""Neutral server foundation: no HTTP framework, event loop or ASGI dependency."""

from urllib.parse import quote
from ..collection import collection_graph, declared_collections, page_collections, standard_collections

import asyncio
import contextvars
import functools
import inspect
import logging
import json
import re
import math
import secrets
import time
import traceback
import weakref
from threading import RLock
from ._collection_schema import CollectionSchema, declarations
from dataclasses import dataclass
from genro_bag import Bag, decode_resolver
from genro_builders.builder._grammar_load import _declarations
from genro_toolbox import SignatureError, get_uuid
from genro_tytx import from_tytx_iter
from genro_tytx import from_tytx, to_tytx

from ..page.source import _localize_data, _RenderedText, _SOURCE_MARKER
from ..documents import is_block_value, write_answer
from ..page.databases import supports_page
from ..page.base import MARKERS, Page, resolve_declared
from ..page.builder import GramlotBuilder, _intl_parameters
from ..page.page_store import PageStore
from ..page.name_syntax import NAME_SYNTAX
from .assets import gramlot_dev
from .files import LIBRARIES, THEMES, file_below
from .page_loading import LOADING_THEME_SCRIPT, PAGE_LOADING_STYLE, THEME_BACKGROUND_STYLES
from .resources import SEGMENT, InvalidResourceName, load_order
from .upload import _UploadRegistry, _invoke
from .terminal import TerminalSession

logger = logging.getLogger(__name__)

def _strip_prepared_schema(schema):
    """Remove from a prepared schema the declaration data that the builder does not read."""
    for bag in (schema, schema["_abstracts"]):
        for node in bag:
            node.attr.pop("documentation", None)
            # Compiled validations omit the translation role of structural parameters.
            if not _intl_parameters(node.attr):
                node.attr.pop("attributes", None)
            meta = node.attr.get("_meta")
            component = (meta or {}).get("gramlot_component")
            if component and "examples" in component:
                node.attr["_meta"] = {**meta, "gramlot_component": {
                    name: value for name, value in component.items() if name != "examples"}}


class PageExpired(LookupError):
    pass


class PageNotFound(LookupError):
    pass


class SourceNotFound(LookupError):
    pass


class EndpointNotFound(LookupError):
    pass


class NotAuthenticated(PermissionError):
    pass


class NotAuthorized(PermissionError):
    pass


class InvalidRequest(ValueError):
    pass


class ServerCapacity(RuntimeError):
    pass


# The single place the outcome codes are spelled; any other exception is application_error.
OUTCOME_CODES = {PageExpired: "page_expired", SourceNotFound: "not_found", EndpointNotFound: "not_found",
                 NotAuthenticated: "not_authenticated", NotAuthorized: "not_authorized"}


@dataclass(frozen=True)
class Bootstrap:
    page_id: str
    html: str
    nonce: str


def _prefixed(prefix, url):
    """Add the mount prefix once to a root-relative URL (``/…``, not ``//…``);
    relative and absolute URLs stay as written."""
    return prefix + url if url.startswith("/") and not url.startswith("//") else url


def _script_json(value):
    """Compact JSON for a module script, the same text as ``JSON.stringify``
    (non-ASCII characters written as they are); ``<`` escaped so the text cannot
    close the script."""
    return json.dumps(value, separators=(",", ":"), ensure_ascii=False).replace("<", "\\u003c")


def _theme_name(value):
    """Whether ``value`` names a theme: one segment of letters, digits, ``_`` or ``-`` (a folder of ``themes/``)."""
    return isinstance(value, str) and SEGMENT.fullmatch(value) is not None


def _parse_request(text):
    """Decode and check the request envelope ``{id, pageId, contentType, name, params}``."""
    try:
        request = from_tytx(text)
    except Exception as error:
        raise InvalidRequest("Request is not TYTX text") from error
    if not isinstance(request, dict):
        raise InvalidRequest("Request must be a mapping")
    for field in ("id", "pageId", "contentType", "name"):
        if not isinstance(request.get(field), str):
            raise InvalidRequest(f"Request {field} must be a string")
    if request["contentType"] not in ("source", "data", "upload", "resolver"):
        raise InvalidRequest("Request contentType must be source, data, upload or resolver")
    if not isinstance(request.get("params"), dict):
        raise InvalidRequest("Request params must be a mapping")
    return request


def _grammar_lines(path):
    """Compile a JSONL grammar one declaration at a time; yield ``(abstracts, elements)`` per line.

    The first line holds the document header; every other line holds one abstract or one element.
    Only one line and its compiled declaration are in memory at a time.
    """
    with path.open(encoding="utf-8") as lines:
        records = from_tytx_iter(json.loads(line) for line in lines)
        header = next(records)
        for record in records:
            section = "abstracts" if "abstract" in record else "elements"
            document = {**header, "abstracts": {}, "elements": {}}
            document[section][record.get("abstract") or record["element"]] = record["declaration"]
            try:
                yield _declarations(document)
            except ValueError as exc:
                raise ValueError(f"{path}: {exc}") from None


# A live server owns its compiled declarations. The process index must not
# retain old installations or custom collections after the last server exits.
_collection_index = weakref.WeakValueDictionary()
_collection_lock = RLock()


class GramlotServer:
    """Subclass at the server boundary to connect routing, assets and identity.

    The core never searches files: override ``resolve_page`` and
    ``resolve_resources`` in concrete integrations; ``GramlotFileServer`` implements them
    on one pages folder. The default page registry is bounded, expiring and
    process-local. A concrete adapter must associate requests with their owner;
    page IDs are not login.

    ``css_theme`` is the base theme of every page, the name of a folder of the core themes
    (``/themes/<name>/theme.css``), or ``False`` for no base theme; a page replaces it with
    ``Page.css_theme``. The methods shared by every adapter, whatever its transport, are
    ``decode_body`` (the request body), ``call`` (the request envelope), ``close`` (the close
    message), ``open_page``, ``close_all`` and ``theme_file`` (the file of a ``/themes/`` URL).

    A page expires ``page_ttl`` seconds after its last use: opening it and the end of every call that
    names it for its owner move the expiry to now plus ``page_ttl``. A page with a call in progress
    does not expire (GC-230 §010).

    ``library_source`` says where the pages take the third-party libraries of the components:
    ``"cdn"`` (jsDelivr, at the exact version of the manifest) or ``"local"`` (the copies served with the
    collections). With ``"cdn"`` the import map of the bootstrap carries the integrity of each CDN module and
    ``content_security_policy`` adds the CDN origin to the policy (GC-325 §160).
    """

    @property
    def markdown_url(self):
        return self.runtime_url[:self.runtime_url.rfind("/") + 1] + "gramlot-markdown.js"

    @property
    def inspector_url(self):
        """The URL of the optional inspector, beside the runtime: ``gramlot.dev.openInspector`` loads it."""
        return self.runtime_url[:self.runtime_url.rfind("/") + 1] + "gramlot-tools-inspector.js"

    # The host of an authoring package opts in to localization of Source responses.
    sourceLanguage = None
    localizer = None

    def __init__(self, *, runtime_url="/assets/gramlot.js",
                 rpc_url="/gramlot/rpc", close_url="/gramlot/close",
                 root_id="gramlot-root",
                 page_ttl=1800, max_pages=1000, collections=(), css_theme="gramlot-base",
                 websocket_url=None, library_source="cdn", site_icons=None):
        if library_source not in ("cdn", "local"):
            raise ValueError(f"The library source must be 'cdn' or 'local', not {library_source!r}")
        if css_theme is not False and not _theme_name(css_theme):
            raise ValueError(f"The base theme must be a theme name or False, not {css_theme!r}")
        try:
            ttl = float(page_ttl) if type(page_ttl) in (int, float) else float("nan")
        except OverflowError:
            ttl = float("nan")
        if (ttl <= 0 or not math.isfinite(time.monotonic() + ttl)
                or type(max_pages) is not int or max_pages < 1):
            raise ValueError("Page TTL must be finite and positive; capacity must be a positive integer")
        self.runtime_url, self.rpc_url = runtime_url, rpc_url
        self.close_url, self.root_id = close_url, root_id
        self.page_ttl, self.max_pages = ttl, max_pages
        self._pages = {}
        self._page_calls = {}
        self._page_stores = {}
        self._shared_stores = {}
        self._shared_stores_lock = RLock()
        self._page_registry_lock = RLock()
        self.application = None
        self._page_channels = {}
        self._terminals = {}
        self.websocket_url = websocket_url
        self._uploads = None
        self.keep_pages_on_disconnect = False
        self.collections = collection_graph((*standard_collections(), *collections))
        self._environment_pages = {}
        self._collection_schemas = {}
        self._page_schemas = {}
        self._schema_lock = RLock()
        self.css_theme = css_theme
        self.site_icons = site_icons
        self._site_icon_settings = None
        self.library_source = library_source
        self.libraries = json.loads(LIBRARIES.read_text(encoding="utf-8"))

    @property
    def application(self):
        """The object that gives the pages the API of the application (``storage``), or ``None``.

        The adapter sets it. The server keeps a weak reference to it: the server does not keep its
        application alive."""
        return None if self._application is None else self._application()

    @application.setter
    def application(self, value):
        self._application = None if value is None else weakref.ref(value)

    @property
    def library_origins(self):
        """The origins the pages load third-party libraries from: the CDN origin with ``"cdn"``, else none."""
        if self.library_source == "local":
            return ()
        return tuple(dict.fromkeys("/".join(entry["url"].split("/")[:3])
                                   for entry in self.libraries.values() if entry["url"] is not None))

    def content_security_policy(self, policy, nonce):
        """The ``Content-Security-Policy`` header of one page: ``policy`` with ``{nonce}`` replaced by the nonce
        of its bootstrap and the library origins added to the directive that governs scripts (``script-src``,
        else ``default-src``) and to the one that governs connections (``connect-src``, else ``default-src``);
        a policy without such a directive leaves that kind unrestricted (GC-101 §140)."""
        directives = [part.split() for part in policy.replace("{nonce}", nonce).split(";") if part.strip()]
        names = [directive[0] for directive in directives]
        for kind in ("script-src", "connect-src"):
            name = kind if kind in names else "default-src" if "default-src" in names else None
            if name is None:
                continue
            directive = directives[names.index(name)]
            directive.extend(origin for origin in self.library_origins if origin not in directive)
        return "; ".join(" ".join(directive) for directive in directives)

    def supports_page(self, cls):
        """Whether the host satisfies all requirements of this page class."""
        return supports_page(self, cls)

    def resolve_page(self, path):
        """Return the ``Page`` class of ``path``, or raise ``PageNotFound``."""
        raise PageNotFound(f"Page not found: {path}")

    def iter_page_classes(self):
        """Enumerate trusted classes for process startup; providers must implement this."""
        raise NotImplementedError('The host must enumerate its trusted page classes')

    def collection_url(self, collection, path):
        """Map a registered package resource to a root-relative host URL."""
        return (f"/gramlot/collections/{quote(collection.name, safe='')}/{collection.build_id[7:]}/"
                + '/'.join(quote(part, safe='') for part in path.split('/')))

    def page_collections(self, cls):
        return collection_graph((*self.collections, *page_collections(cls)))

    def library_modules(self, collections, prefix=""):
        """The URL of the local copy of each third-party library the collections ship (GC-325 §160).

        A collection ships the module of a library it loads on first use as ``assets/libraries/<name>.js``;
        ``loadLibrary`` imports it as ``@gramlot/libraries/<name>`` through the import map. The first
        collection of the graph that ships a library provides it.
        """
        modules = {}
        for collection in collections:
            for path in collection.files:
                match = re.fullmatch(r"assets/libraries/([A-Za-z]\w*)\.js", path)
                if match:
                    modules.setdefault(match[1], _prefixed(prefix, self.collection_url(collection, path)))
        return modules

    def _environment_page(self, cls):
        """Bind the environment's collections without mutating the imported Page class."""
        if not self.collections:
            return cls
        if cls not in self._environment_pages:
            self._environment_pages[cls] = type(cls.__name__, (cls,), {
                "__module__": cls.__module__, "gramlots": self.page_collections(cls),
            })
        return self._environment_pages[cls]

    def _collection_schema(self, collection):
        """Share only complete, immutable declarations for the same package and build."""
        with _collection_lock:
            found = _collection_index.get(collection)
            if found is None:
                schema = Bag()
                schema.set_item("_abstracts", Bag())
                for abstracts, elements in _grammar_lines(collection.resource(collection.grammar)):
                    for tag, attrs in abstracts.items():
                        schema["_abstracts"].set_item(tag, None, **attrs)
                    for tag, attrs in elements.items():
                        schema.set_item(tag, None, **attrs)
                _strip_prepared_schema(schema)
                found = CollectionSchema.compile(schema)
                _collection_index[collection] = found
            self._collection_schemas[collection] = found
            return found

    def _page_schema(self, builder_class, collections):
        with self._schema_lock:
            return self._prepare_page_schema(builder_class, collections)

    def _prepare_page_schema(self, builder_class, collections):
        """The schema and tag names of a page: the class grammar and the grammar of each collection.

        A name is declared once. One exception: a collection replaces an element of the class whose HTML
        element stays reachable as ``html_<name>`` (``dialog`` and ``html_dialog``). The nodes share the compiled attributes of their source schema.
        """
        key = (builder_class, collections)
        found = self._page_schemas.get(key)
        if found is None:
            schema = Bag()
            schema.set_item("_abstracts", Bag())
            owners = {}
            sources = [(builder_class.__name__, declarations(builder_class._class_schema))]
            sources += [(c.name, self._collection_schema(c).sections) for c in collections]
            for owner, sections in sources:
                for section, target in zip(sections, (schema["_abstracts"], schema), strict=True):
                    for label, attributes in section:
                        prefix = "_abstracts." if target is not schema else ""
                        previous = owners.get(prefix + label)
                        if previous is not None and (previous != builder_class.__name__ or prefix
                                                     or f"html_{label}" not in builder_class._class_schema):
                            raise ValueError(f"{owner}: '{label}' is already declared by {previous}")
                        owners[prefix + label] = owner
                        target.set_item(label, None, **attributes)
            _strip_prepared_schema(schema)
            names = {}
            for node in schema:
                if node.label.startswith("_"):
                    continue
                folded = node.label.lower()
                if folded in names:
                    raise ValueError(f"Duplicate (case-insensitive) tag: {names[folded]!r} and {node.label!r}")
                names[folded] = node.label
            found = (schema, names)
            self._page_schemas[key] = found
        return found

    def _page_builder(self, builder_class, collections, *args, **kwargs):
        """A builder of ``builder_class`` that reads the page schema of ``collections`` without a copy."""
        builder = builder_class(*args, **kwargs)
        if collections:
            builder._schema, builder._schema_tag_names = self._page_schema(builder_class, collections)
            builder._base_schema = builder._schema
        return builder

    def _store_source_builder(self, cls):
        """A builder for Source built by a PageStore, with the collections of its page as for @source."""
        return self._page_builder(cls.source_builder, self.page_collections(cls), name_syntax=self.name_syntax)

    def resolve_page_store(self, page_class):
        """The PageStore class of this page; a plain server provides an empty store."""
        return PageStore

    def shared_store(self, key, factory):
        """Get a process-local shared store. Applications authorize room membership before use."""
        if not isinstance(key, tuple) or not key or any(not isinstance(x, str) or not x for x in key):
            raise ValueError("Shared store keys must be nonempty tuples of nonempty strings")
        with self._shared_stores_lock:
            if key not in self._shared_stores:
                if len(self._shared_stores) >= self.max_pages:
                    raise ServerCapacity("Shared store registry capacity reached")
                store = factory()
                if not isinstance(store, PageStore):
                    raise TypeError("Shared stores must subclass PageStore")
                store.start()
                self._shared_stores[key] = store
            return self._shared_stores[key]

    def close_shared_store(self, key):
        with self._shared_stores_lock:
            store = self._shared_stores.pop(key, None)
            if store is not None:
                store.close()

    def store_for_call(self, source_page_id, page_id=None, *, owner):
        """Resolve the target inside the authenticated request's ownership boundary.

        HTTP-only pages with no recipe create an empty store on first access.
        No owner means there is no authority to open *another* page's store.
        """
        target = source_page_id if page_id is None else page_id
        if not isinstance(target, str) or owner is None and target != source_page_id:
            raise PageExpired("Unknown, expired or unowned page")
        with self._page_registry_lock:
            record = self._pages.get(target)
            if record is None or record[2] != owner or self._page_expired(target, record, time.monotonic()):
                raise PageExpired("Unknown, expired or unowned page")
            self._pages[target] = (self._expiry(), *record[1:])
            store = self._page_stores.get(target)
            if store is None:
                store = self.create_page_store(PageStore, page_id=target, owner=owner)
                store._invoke_store = self._invoke_store
                store.start()
                self._page_stores[target] = store
            return store

    def page_store(self, page_id, *, owner):
        """Get and renew a live store only for the registered page's owner."""
        self._prune()
        record = self._pages.get(page_id)
        if record is None or owner is None or record[2] != owner:
            raise PageExpired("Unknown, expired or unowned page")
        self._pages[page_id] = (self._expiry(), *record[1:])
        return self._page_stores[page_id]

    def open_chat_attachment(self, page_id, ref, *, owner):
        """The committed chat attachment ``ref`` of the page ``page_id``, only for the page owner.

        Return ``(stream, media_type)``, or None when the page has no ChatPageStore. The
        attachments of the store decide which files they open.
        """
        from ..page.chat import ChatPageStore
        store = self.page_store(page_id, owner=owner)
        return store.attachments.open_image(ref) if isinstance(store, ChatPageStore) else None

    def connect_page_channel(self, page_id, send, *, owner, identity=None):
        """Register an adapter's outbound channel until the page closes.

        ``identity`` is the trusted identity of the channel's socket. The store gives it as
        ``request_identity`` until the channel disconnects."""
        store = self.page_store(page_id, owner=owner)
        if not callable(send):
            raise TypeError("Page channel requires a send callback")
        if page_id in self._page_channels:
            raise ValueError("Page already has a channel")
        self._page_channels[page_id] = send
        store._request_identity = identity

    async def open_terminal(self, page_id, session, *, send, owner, identity=None, host=None, client=None):
        """Open the terminal session ``session`` of the page's store and run its ``@terminal`` method.

        ``send`` is the adapter's async callable for output frames; ``host`` is the ``Host`` header of
        the socket request and ``client`` the address of its peer. The returned ``TerminalSession`` takes the browser frames with ``receive``;
        it closes when the method returns, when the page closes, or when the adapter calls
        ``close_terminal``. The method runs in an empty context: the context variables of the caller
        do not reach it. A page has one open session per name: opening the name again closes the
        open one first.
        """
        store = self.page_store(page_id, owner=owner)
        declared = resolve_declared(store, session, "__gramlot_terminal__") if self.name_syntax.matches(session) else None
        if declared is None:
            raise EndpointNotFound(f"Unknown terminal session: {session}")
        instance, method = declared
        if not inspect.iscoroutinefunction(method):
            raise TypeError(f"Terminal session {session} must be an async method")
        refused = self._auth_outcome(getattr(method, "__gramlot_terminal__")["auth"], owner, identity)
        if refused is not None:
            raise {OUTCOME_CODES[cls]: cls for cls in (NotAuthenticated, NotAuthorized)}[refused](
                f"Access refused: {session}")
        key = (page_id, session)
        if key in self._terminals:
            self.close_terminal(self._terminals[key][0])
        terminal = TerminalSession(send, host=host, client=client)
        # The method outlives the request that opens it: it runs in a context of its own, so context
        # variables of the adapter's operation (a held lock, the current request) do not reach it.
        task = asyncio.get_running_loop().create_task(
            self._run_terminal(key, method.__get__(instance, type(instance)), terminal), context=contextvars.Context())
        self._terminals[key] = (terminal, task)
        return terminal

    async def _run_terminal(self, key, function, terminal):
        try:
            await function(terminal)
        except asyncio.CancelledError:
            raise
        except Exception:
            logging.getLogger(__name__).exception("Terminal session %s failed", key[1])
        finally:
            terminal.close()
            if self._terminals.get(key, (None,))[0] is terminal:
                del self._terminals[key]

    def close_terminal(self, terminal):
        """Close ``terminal``, a session ``open_terminal`` returned, and cancel its method. A session
        already closed is left as it is: its name may belong to a newer session of the page. It may be
        called from another thread (``close_page`` from a worker): the close, the cancellation and
        the removal of the name then run on the session's loop, the only thread that changes the
        open sessions."""
        terminal._on_loop(functools.partial(self._close_terminal, terminal))

    def _close_terminal(self, terminal):
        for key, record in list(self._terminals.items()):
            if record[0] is terminal:
                del self._terminals[key]
                record[1].cancel()
        terminal.close()

    def _close_terminals(self, page_id=None):
        for key, record in list(self._terminals.items()):
            if page_id is None or key[0] == page_id:
                self.close_terminal(record[0])

    def publish_to_page(self, topic, payload, *, source_page_id, page_id, owner):
        """Enqueue an event for a connected browser page of the source's owner."""
        if not isinstance(page_id, str) or not page_id:
            raise InvalidRequest("Publication page_id must be a nonempty string")
        if not isinstance(topic, str) or not topic:
            raise InvalidRequest("Publication topic must be a nonempty string")
        if not isinstance(payload, dict) or any(not isinstance(key, str) for key in payload):
            raise InvalidRequest("Publication payload must contain named data")
        self.page_store(source_page_id, owner=owner)
        self.page_store(page_id, owner=owner)
        send = self._page_channels.get(page_id)
        if send is None:
            raise PageExpired("Page has no connected channel")
        send(to_tytx(dict(op="publish", pageId=page_id, topic=topic, payload=payload,
                         metadata={"pageId": source_page_id})))

    def prepare_publish(self, text, *, owner):
        """Validate publication; return the acceptance, an RPC answer (GC-230 §020), and the deferred
        subscriber dispatch."""
        try:
            message = from_tytx(text)
        except Exception as error:
            raise InvalidRequest("Publication is not TYTX text") from error
        if not isinstance(message, dict) or message.get("op") != "publish":
            raise InvalidRequest("Expected a publication envelope")
        if not isinstance(message.get("id"), str) or not message["id"]:
            raise InvalidRequest("Publication id must be a nonempty string")
        response = {"id": message["id"], "contentType": "data"}
        dispatch = None
        try:
            if set(message) - {"op", "id", "pageId", "targetPageId", "topic", "payload"}:
                raise InvalidRequest("Unknown publication fields")
            for field in ("pageId", "topic"):
                if not isinstance(message.get(field), str) or not message[field]:
                    raise InvalidRequest(f"Publication {field} must be a nonempty string")
            target = message.get("targetPageId", message["pageId"])
            if not isinstance(target, str) or not target:
                raise InvalidRequest("Publication targetPageId must be a nonempty string")
            payload = message.get("payload")
            if not isinstance(payload, dict) or any(not isinstance(key, str) for key in payload):
                raise InvalidRequest("Publication payload must contain named data")
            # Neither a destination ID nor client-supplied data replaces the sender's owner.
            self.page_store(message["pageId"], owner=owner)
            destination = self.page_store(target, owner=owner)
            metadata = {"pageId": message["pageId"]}
            dispatch = functools.partial(destination.publish, message["topic"], payload, metadata=metadata)
            dispatch.store = destination
            response["value"] = "ok"
        except Exception as error:
            response["error"] = {
                "code": "invalid_request" if isinstance(error, InvalidRequest)
                else OUTCOME_CODES.get(type(error), "application_error"),
                "name": type(error).__name__, "message": str(error)}
            if gramlot_dev() == "DEBUG":
                response["error"]["details"] = traceback.format_exc()
        return write_answer(response, []), dispatch

    def _bootstrap_js(self, entries):
        """Keep application-defined module URLs intact on non-file servers."""
        return entries

    def resolve_resources(self, path, cls):
        """Return ``{"css": [url], "js": [{"url": url, "group": str | None}]}``, in load
        order and without mount prefix, or raise ``PageNotFound``."""
        raise PageNotFound(f"Page resources not found: {path}")

    @property
    def capabilities(self):
        """The capabilities announced in the bootstrap; none in the base server."""
        capabilities = ["upload"] if self._uploads is not None else []
        if self.keep_pages_on_disconnect and self.websocket_url is not None:
            capabilities.append("pageStoreReconnect")
        return capabilities

    @property
    def name_syntax(self):
        """The ``NameSyntax`` of the method names a request may carry, announced in the bootstrap
        (``nameSyntax``) and given to the builders of the pages. The core resolves dotted paths from
        the page (``NAME_SYNTAX``); a subclass may narrow it, and a subclass with another syntax
        resolves its names itself."""
        return NAME_SYNTAX

    @property
    def server_adapter(self):
        """The URL of the module whose default export is the ``ServerAdapter`` class of the browser
        (GC-230 §010), or ``None`` for the HTTP ``ServerAdapter`` of the core runtime. The module
        imports the core from ``@gramlot/gramlot/page``, which the import map points at the runtime."""
        return None

    def evaluate_auth(self, rule, *, owner, identity):
        """Return ``None`` when a target with ``rule`` may run for ``owner`` with ``identity`` (the
        identity the adapter passed with the call, ``None`` when it passed none), else
        ``"not_authenticated"`` or ``"not_authorized"``. The base server knows no identity: any rule
        is closed."""
        return None if rule is None else "not_authenticated"

    def _auth_outcome(self, rule, owner, identity):
        """``evaluate_auth`` with its result checked: a value other than ``None``,
        ``"not_authenticated"`` and ``"not_authorized"`` is a ``TypeError``."""
        refused = self.evaluate_auth(rule, owner=owner, identity=identity)
        if refused not in (None, "not_authenticated", "not_authorized"):
            raise TypeError("evaluate_auth must return None, 'not_authenticated' or 'not_authorized'")
        return refused

    def _expiry(self):
        """The expiry of a page used now: ``page_ttl`` seconds from now."""
        return time.monotonic() + self.page_ttl

    def _page_expired(self, page_id, record, now):
        """True when the page of ``record`` has expired at ``now``: its expiry is past and no call
        of the page is in progress (GC-230 §010)."""
        return record[0] <= now and page_id not in self._page_calls

    def _prune(self):
        now = time.monotonic()
        for page_id, record in list(self._pages.items()):
            if self._page_expired(page_id, record, now):
                self.close_page(page_id, owner=record[2])

    async def page_manifest(self, *, prefix=""):
        """Return the root app manifest without creating a page session."""
        cls = self.resolve_page("/")
        if not self.supports_page(cls) or cls.installable is not True:
            raise PageNotFound("The root page is not installable")
        result = cls().manifest(base_url=prefix + "/")
        if inspect.isawaitable(result):
            result = await result
        if not isinstance(result, dict):
            raise TypeError("Page.manifest must return a JSON object")
        try:
            json.dumps(result, allow_nan=False)
        except (TypeError, ValueError) as error:
            raise TypeError("Page.manifest must return a JSON object") from error
        return result

    def theme_css(self, cls):
        """The CSS URL of the theme of the page class ``cls``, in a list, or an empty list:
        ``Page.css_theme`` when it is a theme name, no theme when it is ``False``, the base
        theme of the server (``css_theme``) when it is ``None``. Another value raises
        ``InvalidResourceName``."""
        theme = self.css_theme if cls.css_theme is None else cls.css_theme
        if theme is False:
            return []
        if not _theme_name(theme):
            raise InvalidResourceName(f"Page.css_theme must be None, False or a theme name, not {theme!r}")
        return [f"/themes/{theme}/theme.css"]

    def page_background_style(self, cls):
        """The CSS of the theme mode and the theme background of the starting HTML of the page class ``cls``
        (issue #126), or ``None`` when the page has no theme or its theme declares no background. The text is
        static for each theme: a host with a strict ``style-src`` adds its hash, with the hash of
        ``PAGE_LOADING_STYLE``."""
        theme = self.css_theme if cls.css_theme is None else cls.css_theme
        return None if theme is False else THEME_BACKGROUND_STYLES.get(theme)

    def theme_file(self, path):
        """The file of the URL path ``path`` (``/themes/<path>``, mount prefix removed,
        percent-decoded) when its real path is a file inside the requested packaged folder
        (themes or authoring), else ``None`` (GC-230 §145). The adapter adds the HTTP
        part (methods, media types, headers)."""
        if not path.startswith("/themes/"):
            return None
        if path.startswith("/themes/authoring/"):
            return file_below(THEMES.parent / "authoring", path.removeprefix("/themes/authoring/"))
        return file_below(THEMES, path.removeprefix("/themes/"))

    def register_page(self, cls, *, owner, path):
        """Allocate the page ID shared by the bootstrap, RPC and store channel."""
        page_id = get_uuid()
        # The secret signs the resolvers of the answers of this page (GC-230 §015); it dies with the page.
        self._pages[page_id] = (self._expiry(), cls, owner, path, secrets.token_urlsafe(32))
        return page_id

    def page_for_call(self, cls, *, page_id, owner, identity):
        """Supply the Page after the server has checked the record and its owner."""
        page = cls()
        page.application = self.application
        page.page_id = page_id
        page._request_identity = identity
        page._site_icon_settings = self._site_icon_settings
        page._can_save_site_icons = lambda: self._site_icon_settings is not None and self._auth_outcome("admin", owner, identity) is None
        page._page_store_access = functools.partial(self.store_for_call, page_id, owner=owner)
        return page

    def create_page_store(self, store_class, *, page_id, owner):
        """Create the page's store before the server wires it and starts its recipe."""
        return store_class()

    def disconnect_page_channel(self, page_id, *, owner):
        """Release the transport subscription while keeping the logical page open."""
        record = self._pages.get(page_id)
        if record is not None and record[2] == owner:
            self._page_channels.pop(page_id, None)
            store = self._page_stores.get(page_id)
            if store is not None:
                store._request_identity = None

    async def open_page(self, path, *, owner=None, prefix=""):
        """Register the page and return its bootstrap. ``prefix`` is the mount prefix
        chosen by the adapter, added once to the root-relative bootstrap URLs. As on a
        static host, ``<path>/index.html`` opens the page ``<path>/`` and ``/index.html``
        the index. The CSS of the page is its theme (``theme_css``), then the CSS of
        ``resolve_resources``, each URL once in its last position."""
        if not isinstance(prefix, str):
            raise TypeError("Mount prefix must be a string")
        if path.endswith("/index.html"):
            path = path.removesuffix("index.html")
        cls = self.resolve_page(path)
        if not isinstance(cls, type) or not issubclass(cls, Page) or cls is Page:
            raise TypeError("Page modules must expose a subclass of gramlot.Page")
        cls = self._environment_page(cls)
        if not self.supports_page(cls):
            raise PageNotFound(f"Page not found: {path}")
        selected = self.page_collections(cls)
        resolved = self.resolve_resources(path, cls)
        collection_css = [self.collection_url(c, path) for c in selected for path in c.css]
        resources = load_order({**resolved, "css": [*self.theme_css(cls), *collection_css, *resolved["css"]]})
        resources["js"] = self._bootstrap_js(resources["js"])
        collection_records = [{"name": c.name, "url": _prefixed(prefix, self.collection_url(c, c.module)),
                               "buildId": c.build_id} for c in selected]
        declared = {c.name for c in declared_collections()}
        libraries = self.library_modules(selected, prefix)
        self._prune()
        if len(self._pages) >= self.max_pages:
            raise ServerCapacity("Page registry capacity reached")
        page_id = self.register_page(cls, owner=owner, path=path)
        try:
            store_class = self.resolve_page_store(cls)
            if self.websocket_url is not None or store_class is not PageStore:
                if not isinstance(store_class, type) or not issubclass(store_class, PageStore):
                    raise TypeError("PageStore must subclass gramlot.PageStore")
                store = self.create_page_store(store_class, page_id=page_id, owner=owner)
                store._shared_store_registry = self.shared_store
                store._application = lambda: self.application
                from ..page.chat import ChatPageStore
                if isinstance(store, ChatPageStore):
                    store._loop = asyncio.get_running_loop()
                    store.attachments.url = f"{prefix}/gramlot/attachment/{page_id}/"
                store._source_builder = lambda: self._store_source_builder(cls)
                self._page_stores[page_id] = store
                store._publish_to_page = lambda topic, payload, target: self.publish_to_page(
                    topic, payload, source_page_id=page_id, page_id=target, owner=owner)
                store._invoke_store = self._invoke_store
                await self._invoke(store.start)
                if type(store).on_startup is not PageStore.on_startup:
                    # The task outlives this request: it starts from an empty context.
                    store._startup_task = asyncio.get_running_loop().create_task(
                        self._run_on_startup(store, page_id, owner), context=contextvars.Context())
            nonce = secrets.token_urlsafe(16)
            # The CSS links and the JS modules reach the page through PageBootstrap (§4.12, D9);
            # the compact JSON gives the same text as the JavaScript server.
            bootstrap = _script_json({
                "config": {"pageId": page_id, "rpcUrl": _prefixed(prefix, self.rpc_url),
                           "closeUrl": _prefixed(prefix, self.close_url), "rootId": self.root_id,
                           "capabilities": self.capabilities, "nameSyntax": self.name_syntax.to_dict(),
                           **({"websocketUrl": _prefixed(prefix, self.websocket_url)}
                              if self.websocket_url is not None else {}),
                           **({"uploadUrl": _prefixed(prefix, "/gramlot/upload")} if self._uploads is not None else {}),
                           **(self._site_icon_settings.bootstrap(self.site_icons) if self._site_icon_settings else
                              {"siteIcons": self.site_icons} if self.site_icons is not None else {}),
                           **({"sourceLanguage": self.sourceLanguage} if self.localizer is not None else {}),
                           **({"locale": cls.locale} if cls.locale is not None else {}),
                           **({"timeZone": cls.time_zone} if cls.time_zone is not None else {})},
                "resources": {"collections": collection_records,
                              "css": [_prefixed(prefix, url) for url in resources["css"]],
                              "js": [{"url": _prefixed(prefix, entry["url"]), "group": entry["group"]}
                                     for entry in resources["js"]],
                              **({"serverAdapter": _prefixed(prefix, self.server_adapter)}
                                 if self.server_adapter is not None else {})}})
            runtime = _script_json(_prefixed(prefix, self.runtime_url))
            document = GramlotBuilder()
            # The page is held from the first frame (issue #126): the marker, the style of the hold and the theme
            # mode and background; PageBootstrap releases the hold.
            root = document.source.html(**{"data-gramlot-library-source": self.library_source,
                                           "data-gramlot-theme-root": _prefixed(prefix, "/themes/"),
                                           "data-gramlot-loading": "hidden"})
            head = root.head()
            head.meta(charset="utf-8")
            head.meta(name="viewport", content="width=device-width,initial-scale=1")
            head.style(PAGE_LOADING_STYLE)
            background_style = self.page_background_style(cls)
            if background_style is not None:
                group = getattr(cls, "theme_group", None)
                attributes = {} if group is None else {"data-theme-group": group}
                head.script(LOADING_THEME_SCRIPT, nonce=nonce, **attributes)
                head.style(background_style)
            head.title(cls.title)
            if path.strip("/") in ("", "index") and cls.installable is True:
                head.link(rel="manifest", href=prefix + "/app.webmanifest")
            # A page module served for its Logic imports the core from the runtime already loaded.
            head.script(_script_json({"imports": {"@gramlot/gramlot/page": _prefixed(prefix, self.runtime_url),
                                                "@gramlot/gramlot": _prefixed(prefix, self.runtime_url),
                                                "@gramlot/gramlot/components": _prefixed(prefix, self.runtime_url),
                                                "@gramlot/gramlot/markdown": _prefixed(prefix, self.markdown_url),
                                                "@gramlot/gramlot/tools/inspector": _prefixed(prefix, self.inspector_url),
                                                **{"@gramlot/collections/" + quote(item["name"], safe="-_.!~*'()"):
                                                   item["url"] for item in collection_records},
                                                # A page module imports a declared core collection for gramlots.
                                                **{"@gramlot/gramlot/collections/" + item["name"]: item["url"]
                                                   for item in collection_records if item["name"] in declared},
                                                # loadLibrary imports the local copy of a library from its collection.
                                                **{"@gramlot/libraries/" + name: url for name, url in libraries.items()}},
                                    **({"integrity": {entry["url"]: entry["integrity"] for entry in self.libraries.values()
                                                      if entry["url"] is not None and entry["format"] != "style"}}
                                       if self.library_source == "cdn" else {})}),
                        type="importmap", nonce=nonce)
            body = root.body()
            body.div(id=self.root_id)
            body.script(f'import {{PageBootstrap}} from {runtime};'
                        f'await new PageBootstrap({bootstrap}).run();', type="module", nonce=nonce)
            markup = document.render(doctype=True)
        except BaseException:
            self.close_page(page_id, owner=owner)
            raise
        return Bootstrap(page_id, markup, nonce)

    def decode_body(self, data):
        """The text of a request body, ``data`` as bytes: UTF-8, a leading byte order mark removed
        (GC-230 §120). Bytes that are not UTF-8 raise ``InvalidRequest``."""
        try:
            return data.decode("utf-8-sig")
        except UnicodeDecodeError as error:
            raise InvalidRequest("Request body is not UTF-8") from error

    async def call(self, text, *, owner=None, identity=None):
        """Answer the request envelope ``text`` (TYTX) with the RPC answer, a JSONL document
        (GC-230 §020): the envelope line, then the Bag blocks of the value. Raises only
        ``InvalidRequest``; every other failure is an outcome in the answer, a value that TYTX
        cannot serialise included. ``identity`` is the identity of this call (for example the
        avatar of a login), supplied by the host to the fresh Page and ``evaluate_auth``; the
        server keeps nothing of it between calls."""
        request = _parse_request(text)
        response = {"id": request["id"], "contentType": request["contentType"]}
        try:
            value = await self._run(request, owner, identity, response)
            blocks = [value] if is_block_value(value) else []
            if not blocks:
                response["value"] = value
            return self._encode_response(response, blocks, request["pageId"])
        except Exception as error:
            response.pop("value", None)
            response.pop("icons", None)
            response.pop("metaformats", None)
            response["error"] = {"code": OUTCOME_CODES.get(type(error), "application_error"),
                                 "name": type(error).__name__, "message": str(error)}
            if gramlot_dev() == "DEBUG":
                response["error"]["details"] = traceback.format_exc()
        return write_answer(response, [])

    def _encode_response(self, response, blocks, page_id):
        """The RPC answer of ``response`` and ``blocks``, every resolver in it signed with the secret of the
        page (GC-230 §015). A page closed during the call has no secret: its resolvers stay unsigned, and the
        ``resolver`` request refuses them."""
        record = self._pages.get(page_id)
        return write_answer(response, blocks, None if record is None else record[4])

    async def _run_resolver(self, page, secret, name, params):
        """Run the server resolver of a ``resolver`` request and return its value: ``params`` carries the
        ``payload`` the page received and the read-time ``kwargs``. The payload must carry a valid signature
        of this page; any other payload answers ``not_authorized`` (GC-230 §015)."""
        if name != "load":
            raise EndpointNotFound(f"Unknown resolver request: {name}")
        try:
            resolver = decode_resolver(params.get("payload"), secret)
        except (SignatureError, ValueError) as error:
            raise NotAuthorized("Invalid resolver token") from error
        if resolver is None:
            raise NotAuthorized("Invalid resolver token")
        return await self._invoke(resolver, **(params.get("kwargs") or {}))

    async def _invoke(self, function, *args, **kwargs):
        """Execute page/store code; adapters may supply their native worker policy."""
        result = function(*args, **kwargs)
        return await result if inspect.isawaitable(result) else result

    async def _invoke_store(self, function, *args, **kwargs):
        """Execute synchronous store code started from the server loop (``PageStore.run_sync``);
        adapters supply the path and lock they use for controllers and binder changes."""
        return await self._invoke(function, *args, **kwargs)

    async def _run_on_startup(self, store, page_id, owner):
        """Run ``store.on_startup``; on failure log it, tell the page's channel and close the page."""
        try:
            await store.on_startup()
        except Exception:
            if store._closed:
                # The page closed while the task ran: the error is an effect of that close.
                return
            logger.exception("PageStore on_startup failed; closing page %s", page_id)
            # The task is ending: the close below must not cancel it while it waits for the close.
            store._startup_task = None
            # close_page removes the channel: keep its send callback for the message below.
            send = self._page_channels.get(page_id)
            try:
                await self._invoke_store(self.close_page, page_id, owner=owner)
            finally:
                # Send "closed" after the close: a later message of the client finds no page.
                if send is not None:
                    send(to_tytx(dict(op="closed", pageId=page_id)))

    def _wrapped_main(self, page, selection, params):
        """Compose from the inside out. Resolve every name before running page code."""
        if not isinstance(selection, str) or not re.fullmatch(r"[a-z][a-z0-9]*(,[a-z][a-z0-9]*)*", selection):
            raise SourceNotFound("Invalid wrapper selection")
        build = functools.partial(page.main, **params)
        for name in reversed(selection.split(",")):
            method = inspect.getattr_static(type(page), f"wrapper_{name}", None)
            if not inspect.isfunction(method) or any(hasattr(method, key) for key in MARKERS):
                raise SourceNotFound(f"Unknown wrapper: {name}")
            wrapper = method.__get__(page, type(page))
            build = self._wrap_source(wrapper, build)
        return build

    @staticmethod
    def _wrap_source(wrapper, build):
        if inspect.iscoroutinefunction(wrapper):
            # The adapter owns one invocation for the entire chain.
            async def proceed(pane):
                result = build(pane)
                return await result if inspect.isawaitable(result) else result

            async def wrapped(root):
                return await wrapper(root, proceed)
        else:
            def wrapped(root):
                return wrapper(root, build)
        return wrapped

    async def _run(self, request, owner, identity, response):
        """Run a checked request on a page of its owner that has not expired: the value of the response.
        While the call is in progress the page does not expire. The end of the call renews the page,
        whatever the outcome of the method; any other call renews nothing (GC-230 §010)."""
        self._prune()
        page_id = request["pageId"]
        record = self._pages.get(page_id)
        if record is None or record[2] != owner:
            raise PageExpired("Unknown, expired or unowned page")
        with self._page_registry_lock:
            self._page_calls[page_id] = self._page_calls.get(page_id, 0) + 1
        try:
            return await self._run_call(record, request, owner, identity, response)
        finally:
            with self._page_registry_lock:
                calls = self._page_calls.pop(page_id) - 1
                if calls:
                    self._page_calls[page_id] = calls
                current = self._pages.get(page_id)
                if current is not None:
                    self._pages[page_id] = (self._expiry(), *current[1:])

    async def _run_call(self, record, request, owner, identity, response):
        """Run the fragment or endpoint of the request on the page of ``record``. ``name`` is
        ``main`` with optional middleware, a method of the page or a path ``a.b.c.method`` read from the page
        (``resolve_declared``) that ``name_syntax`` matches; an explicit method rule takes precedence
        over the root page's ``pageAuthTags()`` default."""
        page = self.page_for_call(record[1], page_id=request["pageId"], owner=owner, identity=identity)
        name, params = request["name"], request["params"]
        if request["contentType"] == "upload":
            return await self._upload_control(page, request["pageId"], owner, identity, name, params)
        if request["contentType"] == "resolver":
            return await self._run_resolver(page, record[4], name, params)
        source = request["contentType"] == "source"
        if source and name == "main":
            function, rule = page.main, None
        else:
            marker = "__gramlot_source__" if source else "__gramlot_endpoint__"
            declared = resolve_declared(page, name, marker) if self.name_syntax.matches(name) else None
            if declared is None:
                raise SourceNotFound(f"Unknown Source method: {name}") if source else EndpointNotFound(
                    f"Unknown endpoint: {name}")
            instance, method = declared
            function = method.__get__(instance, type(instance))
            rule = getattr(method, marker)["auth"]
        if rule is None:
            rule = page.pageAuthTags()
        refused = self._auth_outcome(rule, owner, identity)
        if refused is not None:
            raise {OUTCOME_CODES[cls]: cls for cls in (NotAuthenticated, NotAuthorized)}[refused](
                f"Access refused: {name}")
        translate = None
        if self.localizer is not None:
            language = request.get("language", self.sourceLanguage)
            if not isinstance(language, str) or not re.fullmatch(r"[a-z]{2,3}", language):
                raise InvalidRequest("Invalid Source language")
            page.language = language
            lookup = self.localizer(language)
            if not source:
                def render(marked, values):
                    if not _SOURCE_MARKER.search(marked) or marked.startswith(("^", "=")):
                        raise ValueError("An RPC template requires a qualified literal")
                    if not isinstance(values, dict):
                        raise TypeError("RPC template values must be a mapping")
                    return _RenderedText(lookup(marked, values))

                page.localizer = render
            cache = {}

            def translate(marked):
                if marked not in cache:
                    cache[marked] = lookup(marked)
                return cache[marked]
        if not source:
            return _localize_data(await self._invoke(function, **params), translate)
        inherited = params.pop("_inheritedAttributes", None)
        if name == "main" and "wrapper" in params:
            selection = params.pop("wrapper")
            function = self._wrapped_main(page, selection, params)
            params = {}
        builder = self._page_builder(
            page.source_builder, self.page_collections(type(page)), name, page=page,
            auth=lambda element_rule: self._auth_outcome(element_rule, owner, identity),
            name_syntax=self.name_syntax,
            **({"sourceLanguage": self.sourceLanguage} if self.localizer is not None else {}))
        # remote with sendInheritedAttributes: the _root_ node above the fragment carries them, so every
        # node of the fragment inherits them, as the root_wrapper of legacy makeRoot.
        if inherited is not None:
            builder.source.parent_node.set_attr(inherited, trigger=False)
        result = await self._invoke(function, builder.root, **params)
        if result is not None:
            raise TypeError("Source methods must build into root and return None")
        if page.__dict__.get("_icons"):
            response["icons"] = dict(page._icons)
        if page.__dict__.get("_metaformats"):
            response["metaformats"] = dict(page._metaformats)
        return builder.wire_source(translate)

    def _upload_operation(self, page, name, owner, identity):
        from ..page.chat import ChatPageStore
        store = self._page_stores.get(page.page_id)
        if isinstance(store, ChatPageStore):
            page.chat_files = store.attachments
        declared = resolve_declared(page, name, "__gramlot_upload__")
        if declared is None:
            raise EndpointNotFound(f"Unknown upload operation: {name}")
        instance, method = declared
        rule = getattr(method, "__gramlot_upload__")["auth"]
        refused = self._auth_outcome(rule, owner, identity)
        if refused is not None:
            raise {OUTCOME_CODES[cls]: cls for cls in (NotAuthenticated, NotAuthorized)}[refused](
                f"Access refused: {name}")
        return method.__get__(instance, type(instance)), rule

    async def _upload_control(self, page, page_id, owner, identity, name, params):
        if self._uploads is None:
            raise EndpointNotFound("Upload is unavailable")
        await self._uploads.expire()
        self._prune()
        page_record = self._pages.get(page_id)
        if page_record is None or page_record[2] != owner:
            raise PageExpired("Unknown, expired or unowned page")
        if name == "prepare":
            if set(params) != {"operation", "metadata"}:
                raise ValueError("Invalid upload preparation")
            operation, metadata = params["operation"], params["metadata"]
            if (not isinstance(operation, str) or not isinstance(metadata, dict)
                    or set(metadata) != {"name", "size", "mediaType", "fields", "context"}
                    or not isinstance(metadata["name"], str)
                    or not isinstance(metadata["mediaType"], str)
                    or not isinstance(metadata["fields"], dict)
                    or not isinstance(metadata["context"], dict)
                    or type(metadata["size"]) is not int or metadata["size"] < 0):
                raise ValueError("Invalid upload metadata")
            method, rule = self._upload_operation(page, operation, owner, identity)
            target = await _invoke(method, metadata)
            try:
                self._prune()
                current = self._pages.get(page_id)
                if current is None or current[2] != owner:
                    raise PageExpired("Unknown, expired or unowned page")
                self._upload_operation(page, operation, owner, identity)
                grant = await self._uploads.prepare(page_id=page_id, owner=owner,
                    operation=operation, rule=rule, target=target, size=metadata["size"])
            except BaseException:
                from .upload import UploadTarget
                if isinstance(target, UploadTarget):
                    await _invoke(target.abort)
                raise
            self._prune()
            current = self._pages.get(page_id)
            if current is None or current[2] != owner:
                await self._uploads.close_page(page_id, owner)
                raise PageExpired("Unknown, expired or unowned page")
            return grant
        if name not in ("status", "cancel") or set(params) != {"transferId"}:
            raise ValueError("Invalid upload control operation")
        record = self._uploads.record(params["transferId"], page_id, owner)
        self._upload_operation(page, record["operation"], owner, identity)
        return await (record["transfer"].checkpoint() if name == "status" else
                      self._uploads.cancel(params["transferId"], page_id, owner))

    def _upload_admit(self, *, page_id, owner, identity, transfer_id, token):
        self._prune()
        page_record = self._pages.get(page_id)
        if self._uploads is None or page_record is None or page_record[2] != owner:
            raise PageExpired("Unknown, expired or unowned page")
        page = page_record[1]()
        page.page_id = page_id
        page._request_identity = identity
        page._page_store_access = functools.partial(self.store_for_call, page_id, owner=owner)
        record = self._uploads.record(transfer_id, page_id, owner)
        self._upload_operation(page, record["operation"], owner, identity)
        transfer = self._uploads.admit(transfer_id, page_id, owner, token)
        self._pages[page_id] = (self._expiry(), *page_record[1:])
        return transfer

    def close(self, text, *, owner=None):
        """Close the page named by the close message ``text``, ``{"pageId": str}`` as JSON, when
        ``owner`` owns it (GC-230 §125); an unknown or unowned page is left as it is. A text that is
        not JSON, or whose ``pageId`` is not a string, raises ``InvalidRequest``."""
        self.close_page(self.close_page_id(text), owner=owner)

    @staticmethod
    def close_page_id(text):
        """Read the page identifier once for the host's close operation."""
        try:
            message = json.loads(text)
        except ValueError as error:
            raise InvalidRequest("Close message is not JSON") from error
        if not isinstance(message, dict) or not isinstance(message.get("pageId"), str):
            raise InvalidRequest("Close message pageId must be a string")
        return message["pageId"]

    def close_page(self, page_id, *, owner=None):
        with self._page_registry_lock:
            record = self._pages.get(page_id)
            if record is None or record[2] != owner:
                return
            del self._pages[page_id]
            store = self._page_stores.pop(page_id, None)
        self._close_terminals(page_id)
        self._page_channels.pop(page_id, None)
        if store is not None:
            store.close()

    def close_all(self):
        """Forget every registered page; adapters call it on shutdown."""
        with self._page_registry_lock:
            self._pages = {}
            stores, self._page_stores = self._page_stores, {}
        self._close_terminals()
        self._page_channels.clear()
        for store in stores.values():
            store.close()
        for key in list(self._shared_stores):
            self.close_shared_store(key)
