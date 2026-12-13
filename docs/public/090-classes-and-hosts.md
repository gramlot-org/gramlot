# Classes, repository and server adapters

Document ID: **GC-090**.

<a id="gc-090-005"></a>

## 005 · How to use this reference

This is the user-facing map of the Gramlot core: its folders, its classes, the
server boundary and the packages. The core is published on PyPI (`gramlot`) and on
npm (`@gramlot/gramlot`); the adapters are tested in their own
repositories. Adapter authors find the protocol a server exposes in
[Server protocol](101-server-protocol.md). Richer examples in gramlot-poc use an
experimental runtime and do not establish features in this core.

Before choosing a server, separate the application from its execution environment.
A page declares Source in `main(root)`; the browser runtime renders that Source and
runs bindings and controllers against Data. Installing the core gives you these
libraries and the neutral server contracts. To open pages over HTTP, install the
integration for your host as well.

| Your application | Core library | Execution package | Where page methods run |
| --- | --- | --- | --- |
| Python pages in a Python web application | `gramlot` | `gramlot-py-server`, with the extra for Uvicorn/ASGI, Django, Flask, FastAPI or Kajenn | Python server |
| JavaScript pages served by Node.js or Bun | `@gramlot/gramlot` | `@gramlot/gramlot-js-server` | Node.js or Bun server |
| JavaScript pages distributed as static files | `@gramlot/gramlot` | `@gramlot/gramlot-serverless` | Browser Web Worker |

The browser interface uses the JavaScript runtime in all three cases. A Python
server does not run JavaScript page modules, and serverless export takes JavaScript
pages. The serverless package belongs to the `gramlot-js-server` repository; it
bundles a local Worker host rather than requiring a running Node.js HTTP server
(section 025). Database access and host services remain application and host
responsibilities.

For a first Python project, use Python 3.11 or later in a virtual environment.
The integration provides a project generator:

```sh
python -m pip install "gramlot-py-server[uvicorn]"
gramlot uvicorn new hello
cd hello
uvicorn app:application
```

Open `http://127.0.0.1:8000/`. The generated `pages/index.py` authors the page;
`app.py` passes the pages folder to
`gramlot_py_server.uvicorn.create_application`. Replace that integration with the
module for your existing framework when embedding pages in an application.

For JavaScript hosting with Node.js, use Node.js 22 or later. Install `@gramlot/gramlot` and
`@gramlot/gramlot-js-server`, author `pages/index.js` as a `Page` subclass
([Writing pages](095-writing-pages.md)), and start the host from `serve.mjs`:

```javascript
import {fileURLToPath} from 'node:url';
import {startServer} from '@gramlot/gramlot-js-server/node';

const app = await startServer({
    pages: fileURLToPath(new URL('./pages/', import.meta.url)),
    port: 8080,
});
console.log(app.url);
```

Run `node serve.mjs` and open the printed URL. For Bun, import `startServer` from
`@gramlot/gramlot-js-server/bun` and run `bun serve.mjs`. For static distribution,
use Node.js 22 or later, install `@gramlot/gramlot-serverless` alongside the core and run
`npx gramlot-serverless build page.js -o hello.html`; a pages folder uses
`npx gramlot-serverless build pages -o dist`. Read section 025 for the Worker
lifecycle and static export constraints before choosing that environment.

The integration repositories maintain the complete setup and framework tutorials:
[Python server documentation](https://gramlot-py-server.readthedocs.io/en/latest/)
and [JavaScript server documentation](https://gramlot-js-server.readthedocs.io/en/latest/).
Continue below for the core classes, the shared server boundary and package entry
points; application authoring starts in [Writing pages](095-writing-pages.md).

<a id="gc-090-010"></a>

## 010 · A small repository

```text
src/gramlot/          Python page authoring and neutral server contracts
  page/              Page, IndexPage, GramlotBuilder and Source authoring
  server/            GramlotServer, GramlotFileServer, resources, conformance check
  renderer/          Static HTML and SVG renderers
  db/                Reserved for database contracts
  collections/       Exported builder_grammar collections
  resources/         Generated browser bundles, themes and branding files
js/src/              Browser runtime and JavaScript authoring
  server/            JS server contracts, filesystem page loading, conformance check
  builder/           Gramlot authoring dialect, GramlotBuilderBag and its node
  binding/           Data routing, formulas, controllers, named logic, inline code
  components/        Input components, command buttons and containers
  handlers/          The proxies src, rpc, dom, utl and dev of a Gramlot instance
  renderer/          Source events and DOM lifetime
  view/              HTML and SVG element handling
  bootstrap.js       PageBootstrap
  http-transport.js  The envelope over HTTP
  server-adapter.js  The HTTP ServerAdapter
js/tools/            Built inspector modules
themes/              The core themes
tools/               Source of the inspector tool
tests/, js/tests/    Contract tests and small server fixtures
docs/public/         This user manual
docs/internal/       Contributor operations and working decisions
docs_llm/            Concise mirrors
ports/               Bounded transfer and review records
```

These are existing folders, not a proposed component inventory. Generic Bag and
builder implementations live in their own libraries. `build/` contains generated
assets and documentation; it is not an application source directory. The example
pages and their gallery are the separate package `gramlot-examples`.

<a id="gc-090-015"></a>

## 015 · Classes you work with

JavaScript pages must extend `Page` in hosted and standalone execution.
`Page.css` is a list of stylesheet URLs, in Python and JavaScript, for every server.
Standalone loads them before starting the Page and releases its stylesheet links on
disposal. Pages also declare `css_requires` and `js_requires` as comma-separated
strings of names. `GramlotFileServer` and the current adapters load the file of
each name from beside the class that declares it. Resource levels come with
genro-kajenn, part of Genro, the framework
that succeeds GenroPy (built on Kajenn, Gramlot and Asqueel) (section 030).

Rendering requires `SourceBag` and `SourceBagNode`, associated with their builder.
Their methods are part of the contract. Plain Bags are valid for Data, not Source;
`attr.tag` is not an alternative to `nodeTag`. Invalid Source is rejected, not converted.

| Class or API | Responsibility | Where you use it |
| --- | --- | --- |
| Python `Page` | Declares metadata, `main(root)`, exposed Source methods and endpoints | Subclass for an application page |
| Python `GramlotServer` | Resolves page files, allocates page IDs, returns bootstrap HTML and answers every envelope with `call` | Used or specialized by a server adapter |
| `GramlotBuilder` in Python/JS | Authors the Gramlot dialect over Python `BuilderBase` / JS `HtmlBuilder` with loaded collections | Page roots are backed by it |
| JS `Gramlot` | Holds lifecycle and Data; its proxies `src` (`SourceHandler`: the Source and every change of it), `rpc` (`RpcHandler`: the exchange with the server), `dom` (`DomHandler`: the DOM and its correspondence with the Source), `utl` (`UtilitiesHandler`: page utilities), `dev` (`DevHandler`: development tools) hold the themed members | Browser runtime bootstrap |
| JS `GramlotHtmlRenderer`, `GramlotSvgRenderer` | Extend Builder `HtmlRenderer` and `SvgRenderer`, inheriting their attribute and style adaptation; render to strings. `GramlotRenderer` extends `GramlotHtmlRenderer` and keeps the live DOM and application references | Framework runtime |
| Python `GramlotHtmlRenderer`, `GramlotSvgRenderer` | Render a Gramlot Source to static HTML/SVG with the same attribute and style rules as JS; the text of a number node differs ([static rendering](095-writing-pages.md#gc-095-125)) | Static pages, pre-rendering |
| JS `HttpTransport` | Sends the envelope to `rpcUrl` and the close message to `closeUrl`; `dispose` releases nothing; `supportsCallSync` is true and `callSync` sends a synchronous `XMLHttpRequest` | Runtime transport of `gramlot.rpc` |
| JS `ServerAdapter` | The server-dependent behaviour of a page, `gramlot.serverAdapter`: `createTransport({rpcUrl, closeUrl, document})` returns the transport of `gramlot.rpc`. The core class realises HTTP; a server names a subclass module in the bootstrap (`resources.serverAdapter`). Not a proxy: the core consults it | Chosen by the server, read by the core |
| `NameSyntax` in Python/JS | The syntax of a method name a server declares (`GramlotServer.name_syntax`/`nameSyntax`): a portable genro-builders regex, `{kind: "regex", pattern, flags}`, matched whole by `matches(name)`; the core default is `NAME_SYNTAX` | Declared by a server subclass; checked by the builders and the browser |
| JS `GramlotServer`, `Page`, `GramlotFileServer` | Same execution role; language-specific contracts below | Node/Bun adapter implementations |

`SourceBag`, typed serialization and generic grammar/rendering belong to dependency
libraries. Page code builds Source; it does not construct DOM. Bindings and
controllers are described in [Data binding and controllers](097-data-binding.md);
`dataRemote` provides lazy endpoint-backed values
([Remote content and lazy Data](099-remote-content.md)). Other resolver families
are not provided.

`gramlot.dom` holds `getBaseSourceNode(domNode)` and `getDomNode(sourceNode)`, and
each instance owns its named logic groups in `app.logic`
([named logic](097-data-binding.md#gc-095-060)). In the browser, Source is built from
`GramlotBuilderBag` and `GramlotBuilderBagNode`, which extend `SourceBag` and
`SourceBagNode`. They provide `PUT`, `FIRE`, `FIRE_AFTER`, `watch`, `unwatch`,
`fireNode` and the variable datapath; Builder and Bag are not modified. Python has two classes of the same
names in `src/gramlot/page/source.py`, for authoring and the wire (`__cls`); they
carry no runtime methods. The other binding classes are internal to the runtime.

<a id="gc-090-017"></a>

## 017 · Python and JavaScript server boundaries

`GramlotServer` and `GramlotFileServer`, in Python and JavaScript, provide the
same functionality, not an identical member-by-member API. Both create a fresh
Page, and a builder for a fragment, for each call; module loading is a
separate lifecycle.

| Aspect | Python `GramlotServer` / `GramlotFileServer` | JavaScript `GramlotServer` / `GramlotFileServer` |
| --- | --- | --- |
| Named parameters | Passed as keyword arguments: `details(root, name=...)`, `total(price=...)` | Passed as one object: `details(root, {name})`, `total({price})` |
| Omitted parameters | Empty dictionary | Empty object |
| `params` not an object (`null` included) | `InvalidRequest` from `call` | `InvalidRequest` from `call` |
| Exposed Source method | `@source` decorator | `registerSource('details')` on the `Page` subclass |
| Endpoint | `@endpoint`, `@endpoint(auth=...)` | `registerEndpoint('total', {auth})` on the `Page` subclass |
| Object reached by a method path (`orders.total`, [method name](099-remote-content.md#gc-095-105)) | Any object; `@source`/`@endpoint` on its methods | An instance of a class that extends `Exposed`, with `registerSource`/`registerEndpoint` |
| Unknown endpoint | `EndpointNotFound` | `EndpointNotFound` |
| Unknown or unexposed Source method | `SourceNotFound` | `SourceNotFound` |
| The base `Page` class as a page | Rejected | Rejected |
| Empty the page registry | `close_all()` | `closeAll()` |
| Request body to text (UTF-8, a leading byte order mark removed) | `decode_body(data)`; other bytes raise `InvalidRequest` | `decodeBody(data)`; other bytes throw `InvalidRequest` |
| Close message `{"pageId"}` | `close(text, *, owner=None)`; a text that is not that object raises `InvalidRequest` | `close(text, {owner})`; same rule |
| Identity of one call | `call(text, *, owner=None, identity=None)`; read by `evaluate_auth(rule, *, owner, identity)` | `call(text, {owner, identity})`; read by `evaluateAuth(rule, {owner, identity})` |
| Name syntax | `name_syntax` property, `NAME_SYNTAX` by default; given to the page builder | `nameSyntax` getter, `NAME_SYNTAX` by default; given to the page builder |
| Server adapter module of the browser | `server_adapter` property, `None` by default | `serverAdapter` getter, `null` by default |
| Base theme | `css_theme="gramlot-base"`; `False` for none; another value `ValueError` | `{cssTheme: 'gramlot-base'}`; `false` for none; another value `TypeError` |
| Theme of a page | `Page.css_theme`: `None` (the base theme), a theme name, `False`; another value `InvalidResourceName` | `static css_theme`: `null`, a theme name, `false`; same rule |
| `<path>/index.html` | `open_page` opens `<path>/` | `openPage`/`registerPage` open `<path>/` |
| File of a `/themes/` URL ([Server protocol §145](101-server-protocol.md#gc-101-145)) | `GramlotServer.theme_file(path)`: a path or `None` | `themeFile(path)`: a path or `null` (themes of the npm package); Node.js and Bun, not in a Worker |
| File of a `.css` or `.js` URL below the pages folder ([Server protocol §145](101-server-protocol.md#gc-101-145)) | `GramlotFileServer.companion_file(path)`: a path or `None` | `companionFile(path)`: a path or `null` |
| `page_ttl`/`pageTtl` not finite and positive, `max_pages`/`maxPages` not a positive integer | `ValueError` | `TypeError` |
| Root manifest that is not a JSON object (NaN, infinity, a value JSON cannot write, a cycle) | `TypeError` from `page_manifest()` | `TypeError` from `pageManifest()` |
| Page registration by `open_page`/`openPage` | Before the bootstrap is written; removed if writing it fails | Before the bootstrap is written; removed if writing it fails |
| Page module loading without reload | Executes the module once per real path, then caches it | Imports the module once per real path, then uses the ESM import cache |
| Page module loading with reload | Executes the module again at each opening | Imports the module again when its modification time changes |

`GramlotFileServer(pages_dir, reload=None)`/`new GramlotFileServer(pagesDir,
{reload: null})` takes the reload choice from `GRAMLOT_DEV` when `reload` is
`None`/`null`: reload for `YES` and `DEBUG`, no reload when the variable is unset.
An explicit boolean wins. Adapters call `close_all()`/`closeAll()` on shutdown.
The JavaScript error classes set `name` to their class name. `registerPage` exists
in JavaScript only: the serverless Worker uses it.

Valid named parameters produce the same Source result in the bounded comparison.
The error classes and the `params` rule are the same in both languages; the parameter form and the module loading are language conventions,
not a promise of cross-language interchangeability. Module caching does not reuse Page instances
between Source requests. Custom page resolution belongs to the server integration;
the filesystem comparison above does not describe the bundled Worker loader of
`@gramlot/gramlot-serverless`.


<a id="gc-090-020"></a>

## 020 · What a server adapter connects

The Python adapter calls `await server.open_page(path, owner=owner)` and returns
its `.html`; `open_page` maps `<path>/index.html` to `<path>/`. It routes `POST` of
`rpc_url` (`/gramlot/rpc`) to `await server.call(server.decode_body(body),
owner=owner, identity=identity)` and answers 200 with the returned text, or 400 when
`decode_body` or `call` raises `InvalidRequest`. It routes `POST` of `close_url`
(`/gramlot/close`) to `server.close(server.decode_body(body), owner=owner)`. It serves
the JS bundle at `runtime_url`, the files of `theme_file` and `companion_file`, and
gives each browser its own owner
([Server protocol §135](101-server-protocol.md#gc-101-135)). The core holds every
rule shared by the adapters; the adapter adds only HTTP: routes, methods, status
codes, headers, cookies and media types.

`call(text, *, owner=None, identity=None)`/`call(text, {owner, identity})` takes the request
envelope `{id, pageId, contentType, name, params}` as TYTX text and returns the
answer as a JSONL document: the envelope line, then one `.tytxl` block for each
Bag of the answer. `contentType` `source` builds a fragment (`main`
is the whole page), `data` runs an endpoint. Every failure other than
`InvalidRequest` is an outcome inside the response, with `code` `not_found`,
`page_expired`, `not_authenticated`, `not_authorized` or `application_error`;
status codes are for transport failures only. `PageExpired` covers expired,
unknown or unowned page IDs. `capabilities` lists the optional features the server
offers and reaches the browser in the bootstrap; the base server offers none.
`evaluate_auth(rule, *, owner, identity)`/`evaluateAuth(rule, {owner, identity})`
decides the `auth` rule of a fragment or endpoint: it returns null to allow, or
`not_authenticated`/`not_authorized`. `identity` is the identity the adapter passed
with that call (the avatar of a login, for example); the server keeps nothing of it
between calls. The base server knows no identity and answers `not_authenticated` to
any rule; a server with an identity system overrides it and announces the `auth`
capability.

JavaScript follows the same division: the shared Node/Bun adapter translates HTTP
requests into `server.openPage`, `server.decodeBody`, `server.call` and `server.close`, takes the
owner of each request from its `ownerForRequest(request)` option, and maps errors to HTTP
responses. The neutral JS `GramlotServer` has no `fetch` or request callback. `GramlotWorkerServer` invokes
the same page methods through messages, without HTTP handling. Every adapter
calls `close_all()`/`closeAll()` on shutdown.

The neutral `GramlotServer` does not start an HTTP server and does not search the application's
files; it finds only the files of the core themes (`theme_file`/`themeFile`). Its registry
is process-local, bounded and expiring; page IDs are not login credentials. A
concrete server implements two methods: `resolve_page(path)`/`resolvePage(path)`
returns the `Page` class, and `resolve_resources(path, cls)`/`resolveResources(path,
PageClass)` returns `{css: [url], js: [{url, group}]}` in load order, without mount
prefix. The neutral `GramlotServer` raises `PageNotFound` for both. Each module exports a
`Page` subclass. Each call uses a fresh page, and a fresh builder for a fragment;
instance fields are not persistent session state.

`GramlotFileServer(pages_dir)`/`new GramlotFileServer(pagesDir)` is the reference
implementation, in Python and JavaScript. It takes the pages folder and an optional
`reload` (section 017).
It maps `/` to `index.py`/`index.js`. For `a/b` it takes the file page `a/b.py`
first, then the folder page `a/b/b.py`; when both exist the file wins (section 030).

`open_page(path, *, owner=None, prefix="")`/`openPage(path, {owner, prefix})`
returns `Bootstrap(page_id, html, nonce)`/`{pageId, html, nonce}`. The adapter
chooses the mount prefix. The `GramlotServer` adds it once, only to root-relative URLs
(`/…`, not `//…`): stylesheet URLs, JavaScript module URLs, runtime, rpc and
close. Relative and absolute URLs stay as written. The nonce is new at each
opening and distinct from the page ID; the bootstrap script carries it.

The returned HTML holds one module script:
`import {PageBootstrap} from <runtime>; await new PageBootstrap({config, resources}).run();`.
`config` is `{pageId, rpcUrl, closeUrl, rootId, capabilities, nameSyntax}`;
`resources` is `{css: [url], js: [{url, group}]}`, with `collections` and
`serverAdapter` when the server has them. The Python and JavaScript `GramlotServer`
classes write the same compact JSON. The HTML has no `<link>`: `PageBootstrap` writes the
stylesheet links in the browser (section 030).

The JS `GramlotServer` provides `openPage`, `decodeBody`, `call`, `close`, `closePage` and `closeAll`; HTTP
`Request`/`Response` translation belongs to the adapter. `GramlotFileServer` resolves JS page
modules and their same-name files. Reusable Node and Bun bridges live in
`@gramlot/gramlot-js-server/node` and `@gramlot/gramlot-js-server/bun`. The Python adapters live in `gramlot-py-server`:
generic ASGI (Uvicorn or any ASGI server), Django, Flask, FastAPI and Kajenn are
distinct modules of one package. Each adapter repository states the versions it
verifies. The browser protocol every adapter exposes (URLs, payloads, status codes)
is stated in [Server protocol](101-server-protocol.md); any adapter can run the
conformance check `check_protocol(base_url, page_path)` (Python, `gramlot.server`)
or `checkProtocol(baseUrl, pagePath)` (JS, `@gramlot/gramlot/server`) against itself.

The five adapters of `gramlot-py-server` and the packages of `gramlot-js-server`
implement the protocol. Each adapter passes the mount prefix to `open_page` and
serves the companions (section 030). The server adapters send the Content Security
Policy header they are configured with (section 035); the standalone export writes
a hash policy (section 025).

A page with a transport closes its server page when it is disposed: the transport
sends the close message (`close`) and is released (`dispose`). Over HTTP explicit
disposal and non-persisted `pagehide` both send one JSON `sendBeacon` request.
The obsolete `beacon` selector is removed from `close(pageId)` and `dispose()`.
The browser's acceptance into its queue is not a server acknowledgement; refused
or undelivered beacons leave cleanup to the server TTL, without a fetch fallback.
Missing `sendBeacon`, a non-text/empty close URL and native URL TypeErrors are
reported rather than hidden as delivery failures. The transport is released even
if close reports a configuration error. A page retained in the browser's back/forward cache stays
registered. The adapter supplies the owner of the request, and `GramlotServer`
deletes only a page owned by it; a page that no call has used for `page_ttl`
seconds expires, which removes a page whose close message never arrives. The Worker
standalone host has a separate local lifecycle.

Next: [Writing pages](095-writing-pages.md).


The generic `genro-builders-js` owns authoring and static HTML/SVG rendering.
Gramlot owns its live renderer.
`gramlot.src.startSource(wire)` can mount an already-authored typed Source through the
same renderer; it does not execute a Page. Standalone Page execution uses the Worker
host described below, not a build-time compiler.

Servers obtain browser code from packaged assets (`runtime_asset()` in `gramlot.server`
in Python; `runtimeAsset()` from `@gramlot/gramlot/server`
in JS, from npm or the repository's `js/`). See the
installation contexts below; adapters serve the assets of their installed package.
The build writes two runtime files, `gramlot.js` (readable) and `gramlot.min.js`
(minified). The runtime URL, `/assets/gramlot.js` by default, serves `gramlot.js`
when `GRAMLOT_DEV=DEBUG` and `gramlot.min.js` otherwise: `runtime_asset()`/`runtimeAsset()`
returns the file to serve. `runtimeAsset()` returns a `file:` URL from npm, read
with `fs.readFile`.

`GRAMLOT_DEV` is read the same way in Python (`gramlot_dev()`) and JavaScript
(`gramlotDev()`): unset means deploy; `YES` means development, with pages read
again (section 017); `DEBUG` means development with the readable runtime. Any
other value raises `ValueError` in Python and `TypeError` in JavaScript.

`PageNotFound`, `SourceNotFound`, `PageExpired` and `ServerCapacity`, in Python and JS, distinguish
framework failures from unexpected application exceptions. The dependencies are
installed from the registries that each package declares (PyPI, npm).


<a id="gc-090-022"></a>

## 022 · Published package name

The core is published as `@gramlot/gramlot` on npm (`npm install @gramlot/gramlot`).
JSR publication is suspended; existing JSR versions remain historical distributions.
Application imports use the npm package name:

```javascript
import {Page as BasePage} from '@gramlot/gramlot/page';
```

The core test fixtures (`js/tests/fixtures`) import the same name, a package
self-reference inside `js/`.

`@gramlot/gramlot-serverless`, in the `gramlot-js-server` repository, owns the
standalone startup and the Worker integration (section 025). Use matching versions
of the core and of the serverless package.


<a id="gc-090-023"></a>

## 023 · Theme and logo files in the packages

The npm and PyPI packages carry the same theme and logo files:

- the `themes/` folder: the complete theme `gramlot-base`, the overlays
  `gramlot-compact`, `mimi` and `joanna`, and `gramlot-index`, the theme of the
  index page, each with its `theme.css`;
- of `assets/branding/`, `gramlot-logo.svg`, `gramlot-logo-dark.svg`,
  `gramlot-mark.png`, `gramlot-mark-dark.png`, `app-icon.png` and the 24 SVG
  variants in `svg/`.

| Registry | Path of the theme | Path of a logo |
| --- | --- | --- |
| npm `@gramlot/gramlot` | `@gramlot/gramlot/themes/gramlot-base/theme.css` | `@gramlot/gramlot/assets/branding/svg/gramlot-logo-primary.svg` |
| PyPI `gramlot` | `gramlot/resources/themes/gramlot-base/theme.css` | `gramlot/resources/assets/branding/svg/gramlot-logo-primary.svg` |

The npm package exports `./themes/*` and `./assets/branding/*`, so the files
resolve by name:

```javascript
const theme = import.meta.resolve('@gramlot/gramlot/themes/gramlot-base/theme.css');
```

The wheel reads them as package resources:

```python
from importlib.resources import files

theme = files("gramlot") / "resources" / "themes" / "gramlot-base" / "theme.css"
```

The sources stay at the repository root (`themes/`, `assets/branding/`);
`js/scripts/build-runtime.mjs` copies them into the npm package and the wheel.
The rest of the identity kit is not packaged.


<a id="gc-090-024"></a>

## 024 · Entry points of the JavaScript package

`@gramlot/gramlot` has these entry points on npm, including `./themes/*` and
`./assets/branding/*` for the packaged files (section 023).

| Entry point | What it is for | Public surface |
| --- | --- | --- |
| `@gramlot/gramlot` | The browser runtime and JavaScript authoring as ES modules | `Gramlot` and its proxies (`SourceHandler`, `RpcHandler`, `DomHandler`, `UtilitiesHandler`, base `Handler`), `PageBootstrap`, `Page`, `Exposed`, `GramlotBuilder`, `GramlotRenderer`, `GramlotHtmlRenderer`, `GramlotSvgRenderer`, `Bag`, `BagNode`, `createDecimal`, `References`, `HttpTransport`, `ServerAdapter`, `RpcError`, `InOut`, `IndexPage`, `IndexLogic`, `mountIndexPage`, `parseDateExpression`, `objectExtract` |
| `@gramlot/gramlot/page` | Page modules, on the server and in the browser | `Page`, `Exposed`, `IndexPage`, `IndexLogic`, `mountIndexPage`, `ServerAdapter`, and the typed literals `Bag`, `BagNode` and `createDecimal`; the bootstrap import map points this name at the runtime already loaded, which exports the same names |
| `@gramlot/gramlot/server` | Servers and adapters; not part of the browser runtime | `GramlotServer`, `GramlotFileServer`, `GramlotBuilder`, `Page`, `Exposed`, the error classes (section 020), `gramlotDev`, `runtimeAsset`, `checkProtocol`, `InvalidResourceName`, `parseRequires`, `NAME_SYNTAX`, `NameSyntax` |
| `@gramlot/gramlot/gramlot-server` | `GramlotServer` without file access, for a server that runs in the browser, such as the serverless Worker (section 025) | `GramlotServer` and its error classes |
| `@gramlot/gramlot/runtime` | The bundled browser runtime, the file a server serves at its runtime URL (section 020) | One ES module with the exports of `@gramlot/gramlot` |
| `@gramlot/gramlot/components` | Authoring of components ([Components](105-components.md#gc-105-025)) | `defineComponent`, `defineCollection`, `ComponentCollection`, `NativeControl`, `ChoiceGroup`, `Labelbox`, `FieldState` |
| `@gramlot/gramlot/components/inputs`, `@gramlot/gramlot/components/layout` | The `inputs` and `layout` collections ([Components](105-components.md#gc-105-035)) | The collection as default export; `toDocument()` gives its grammar |
| `@gramlot/gramlot/index-page-runtime` | The browser behavior of `IndexPage` alone ([Writing pages](095-writing-pages.md#gc-095-110)) | `IndexLogic` (export it as the `Logic` of the automatic JavaScript file of the index page); `mountIndexPage(renderer, root, onSelection, prepareEntry, options)`, which returns `{dispose()}` (`options.state` is the Data path of the index state); `THEME_READY` and `THEME_SET`, the types of the theme messages between the index and its iframes; `THEMES` (`light`, `dark`) and `APPEARANCES` (`base`, `compact`, `mimi`, `joanna`) |
| `@gramlot/gramlot/tools/inspector` | The optional inspector of a live page: a palette with the Data and Source trees, styles, a property editor and path breakpoints | Importing it defines the custom element `gramlot-tools-inspector` (class `GramlotToolsInspector`); also `InspectorConnection` and `attachInspectorAgent` |
| `@gramlot/gramlot/tools/inspector-agent` | The page side of an inspector connection, without the runtime or the palette | `attachInspectorAgent(gramlot, port)`, which returns `{dispose()}` |

**Typed literals.** A page module is imported by the server, which runs its `main`. The
browser imports it too when the page class names it in `js_auto_requires`
(section 030). In the browser the import map resolves only
`@gramlot/gramlot/page`, so that name exports what a module needs to author typed
values: `Bag` and `BagNode`, and `createDecimal` for an exact Decimal. A date or a
time is a `Date`, which needs no import. The server entry point of the same name and
the runtime export the same names, so one page module loads in both. A Python page
imports `decimal.Decimal`, `datetime` and `genro_bag.Bag` from their packages
([Data binding](097-data-binding.md#gc-095-045)).

Press **Ctrl+Shift+D** or **Ctrl+Shift+I** to open the focused page's Inspector, including
from a field or the Visual Editor canvas. Both shortcuts use Control on macOS too.

`gramlot.dev.openInspector()` opens the inspector on the page that calls it. The
command imports `@gramlot/gramlot/tools/inspector` at the first call: the runtime
bundle does not contain the inspector. The command adds one `gramlot-tools-inspector`
element to the page, sets its `gramlot` and returns the element. The Python server
serves the built file at `inspector_url`, a sibling of the runtime URL, and names it
in the import map of the page.

```python
root.button("Inspector", action="gramlot.dev.openInspector()")
```

To place the element yourself, map `@gramlot/gramlot` to the runtime URL the page
already uses (the inspector module imports it), then:

```html
<gramlot-tools-inspector id="inspector"></gramlot-tools-inspector>
```

```javascript
import '@gramlot/gramlot/tools/inspector';
document.getElementById('inspector').gramlot = window.gramlot;
```

- `gramlot` takes a live `Gramlot` instance or `null`; another value is a
  `TypeError`. The inspector never discovers a page on its own.
- For a page in another window or frame, `attachInspectorAgent(gramlot, port)` runs
  in that page on one end of a `MessageChannel`; `new InspectorConnection(port)`
  runs beside the inspector on the other end. `targets` takes
  `{id, title, connection}` records with unique ids, and `selectedTarget` chooses
  one of them.
- The `embedded` attribute, set before the element connects, shows the inspector as
  a panel without the palette controls. The `docked` attribute makes a floating
  inspector fill the height of its parent. Closing the palette removes the element
  and emits `close`.
- Breakpoint conditions are compiled in the inspected page, under its Content
  Security Policy.


<a id="gc-090-025"></a>

## 025 · JavaScript standalone host

A dedicated browser Worker hosts one JavaScript Page. `GramlotWorkerServer` inherits
`GramlotServer` and reuses its page registration, `main`, explicitly marked Source
methods, typed serialization, fresh instance per call, expiry and error rules. There
is no separate standalone Page compiler. Python pages execute on Python servers only.

Pages shared by Node, Bun and standalone import the browser-safe Page entry:

```javascript
import {Page as BasePage} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    main(root) { root.section(null, {id: 'details'}).p('Hello'); }
}
```

`@source` / `registerSource(...)` declare Source fragments and `@endpoint` /
`registerEndpoint(...)` declare endpoints
([Calling the server](098-server-calls.md#gc-095-100)). The `remote` attribute mounts
a fragment declaratively as the content of an element
([Remote content and lazy Data](099-remote-content.md#gc-095-105)); from code a
fragment is requested with `gramlot.src.remoteSource(target, method, params)`.

The Worker entry belongs to the `@gramlot/gramlot-serverless` host configuration and
uses the browser-safe `@gramlot/gramlot/gramlot-server` entry of the core:

```javascript
import {GramlotWorkerServer} from '@gramlot/gramlot-serverless/gramlot-worker-server';
import {Page} from './page.js';
new GramlotWorkerServer(Page);
```

Bundle this entry and its imports into a classic Worker script. The browser runtime
starts it with `await mount({workerUrl})` from the standalone entry of
`@gramlot/gramlot-serverless` (`@gramlot/gramlot-serverless/standalone`).
The document must already contain `gramlot-root`, or pass an explicit `element`.
`mount` opens the Page, prepares Gramlot roots/subscriptions, then requests `main`.
For an exported directory, `mount({workerUrl, assetRoot})` accepts an absolute
file/HTTP/HTTPS directory URL ending in `/`. With this option, declared CSS URLs
must be root-relative paths and are resolved inside that export directory.
The exporter supplies the directory URL; it does not rewrite `Page.css`.
The returned Gramlot instance uses its ordinary live Source APIs.
`app.dispose()` terminates its dedicated Worker and rejects outstanding requests.
An optional mount `signal` cancels startup. A cancelled remote request drops its
reply; it does not interrupt JavaScript already executing inside the host.

Scope: one Page per Worker, HTML Source, live Source, declared `Page.css`, no
database. Data binding runs in the window; the Worker builds the Source. Node-only
imports cannot run in the Worker. `Page.css` stays on every server path;
`css_requires` and `js_requires` need a `GramlotServer` with a resource system
(section 030). The `GramlotWorkerServer` counts as server side: it compiles no code,
and it never executes the page logic.

**Export shape.** The `@gramlot/gramlot-serverless` export is one HTML file:

- the Worker script holds the Page and the `GramlotWorkerServer`; it has no inline
  compiler (`binding/inline.js` is not in its bundle);
- the page logic (the file that `Page.js_auto_requires` names: a JavaScript page
  `foo.js` loads `foo_aux.js`, amendment 11.129) is a separate bundle that runs in the window only, reached through
  a blob URL that replaces its URL, with the order of the resources kept;
- the Content Security Policy is a hash profile: `script-src` holds the sha256 of
  the final script bytes, `'unsafe-eval'` and `blob:`, without `'unsafe-inline'`;
  the export uses the hash where the HTTP servers use a nonce. A copy of the file
  with one added byte is blocked. `'unsafe-eval'` lets the window compile the
  inline code of the Source it receives from the Worker, so the file runs named
  logic and inline code (section 035). `connect-src` is `*`: connections stay open
  until a page can declare its own policy. This is the only profile of the export.

**Standalone integration.** `@gramlot/gramlot-serverless`, in `gramlot-js-server`,
supplies the Node/npm exporter of the browser standalone profile. It bundles the Page
without executing it and generates the complete HTML through HtmlBuilder; it also
exports a static directory with several documents, each with its own Worker. Assets
must be included by the exporter and served at their declared paths. The exported
gallery directory opens through `file://`: relative classic scripts start Blob
Workers, and an explicit export root resolves local stylesheets. The repository of
the integration documents its commands, installation and runtime requirements; keep
first-party dependencies updated without pins.

Generic Python ASGI hosting, with Uvicorn or any ASGI server, is the `uvicorn`
adapter of `gramlot-py-server`; Kajenn is its `kajenn` adapter.


<a id="gc-090-030"></a>

## 030 · Page resources and file layout

**Stylesheets.** `Page.css` is a list of URLs, written as in `<link href>`, and
stays in the core for every server. A root-relative URL (`/themes/base.css`)
receives the mount prefix once; a relative URL (`theme.css`) and an absolute URL
(`https://…`, `//…`) stay as written.

**Theme.** Every page loads a theme before its `Page.css`: the base
theme of the server (`GramlotServer(css_theme="gramlot-base")`, JS
`new GramlotServer({cssTheme: 'gramlot-base'})`; `False`/`false` for none), unless
the page replaces it with `css_theme` (a theme name) or loads none with
`css_theme = False` (JS `static css_theme = false`). The URL is
`/themes/<name>/theme.css`. `Page.css` holds the additional CSS: an overlay such as
`/themes/gramlot-compact/theme.css`, application stylesheets. A page that still
lists the base theme in `Page.css` loads it once.

**Page files.** `GramlotFileServer` serves one pages folder. For the page path `orders` it
takes the file page `orders.py` (`orders.js` for a JavaScript page) first, then the
folder page `orders/orders.py`. When both exist the file wins, without error.
Path segments contain letters, digits, `_` and `-`. A path whose real location
leaves the pages folder is rejected. Files with the page's name, beside the file
page or in its folder:

- `orders.css`: the page stylesheet;
- the automatic JavaScript file of the page: `orders.js` beside `orders.py`,
  `orders_aux.js` beside the JavaScript page `orders.js`;
- `orders.md`: the README.

**Automatic JavaScript file.** The class of a page names the JavaScript file that
the page loads in the browser without a declaration: `js_auto_requires`
(JavaScript `static js_auto_requires`). `{page}` in its value is the name of the
page file without its extension. The file loads when it exists beside the page
file. An empty value loads no file. A value with two names raises
`InvalidResourceName`, before the page is registered.

- Python `Page`: `"{page}"`. The page `orders.py` loads `orders.js`.
- JavaScript `Page`: `"{page}_aux"`. The page `orders.js` loads `orders_aux.js`.
  The page file `orders.js` is the page on the server: the bootstrap does not
  name it.
- A Python page class with `js_auto_requires = "{page}_aux"` loads
  `orders_aux.js`. `orders.js` beside it is then the JavaScript version of the
  same page: the two pages share `orders_aux.js`.

The file is JavaScript code that runs when the page starts. Its `Logic` export,
when it has one, is the page logic, group null. `Logic` is written only when the
page has logic methods: a file without it has none, and a `func="..."` that names
a method reports the missing method. No server reads inside the file.

The `_aux` suffix is reserved: `orders_aux.js` is never a page, and no page is
called `*_aux`.

**Load order.** The theme of the page, the `Page.css` URLs as written, then
`orders.css` and the automatic JavaScript file. The same URL repeated loads once, in its last position. The same
JavaScript URL declared with two different groups is an error.

**Resource fields.** Python pages declare `css_requires = ""` and
`js_requires = ""`; JavaScript pages declare `static css_requires = ''` and
`static js_requires = ''`. A name is a file without its extension: `<name>.css`
for `css_requires`, `<name>.js` for `js_requires`. `GramlotFileServer` loads the
files in the bootstrap:

- The file of a name is beside the file of the class that declares it. A base
  class outside the pages folder keeps its files beside itself.
- A Python class needs no more. For a JavaScript page class the server knows the
  file: it writes `module_url` on the class that it loads. A JavaScript class in
  another file says its file in one line: `static module_url = import.meta.url;`.
  Without the line the name raises `InvalidResourceName`.
- The files of the base classes load first, then the files of the page class,
  then the automatic files of the page.
- A JavaScript file of `js_requires` is code that runs when the page starts. Its
  `Logic` export, when it has one, fills the logic group of its name.
- A name with no file raises `InvalidResourceName`, before the page is registered.
- A file below the pages folder has its URL there. Any other file has the URL
  `/gramlot/requires/<module>/<name>`: `<module>` is the name of the Python module
  of the class, or the name of the JavaScript class. Two JavaScript classes with
  the same name in two files raise `InvalidResourceName`. The server answers only
  the names that a class declares.

There are no resource levels (package, site, custom): they come with genro-kajenn,
part of Genro, the framework that succeeds GenroPy (built on Kajenn, Gramlot and
Asqueel). The core
parses both fields with the same rules in both languages:

- an empty or missing field declares no resource;
- `,` separates names; spaces around a name are ignored;
- empty tokens and duplicates are ignored; a duplicate keeps its first position;
- `/` separates subfolders, for example `frameplugin_menu/frameplugin_menu`. Each
  segment is non-empty and matches `^[A-Za-z0-9_-]+$`. `.`, `..`, a leading or
  trailing `/` and extensions are rejected;
- `:` is an error: `name:media` is not supported.

**Companion visibility.** The page logic module is served to the browser, so it is
public. Server-only logic, such as queries, keys and data access, belongs in
separate modules that the page logic does not import.

**Companion rule of the adapters.** An adapter serves the companions with
`GramlotFileServer.companion_file(path)`/`companionFile(path)`: GET and HEAD answer only `.css` and `.js` files whose real
path is inside the pages folder, so a page module and its relative imports reach
the browser. Any other file answers 404 and any other method
405. `Page.css` URLs that point outside the pages folder stay application assets and
are not served by this rule.

**Import map.** Before the bootstrap script, the bootstrap HTML carries
`<script type="importmap">`, with the bootstrap nonce, that maps
`@gramlot/gramlot/page` to the runtime URL with the mount prefix. The runtime exports
`Page`, so a page module that the browser imports loads the runtime
already in the page: one runtime instance. It also exports the typed literals of
section 024, so a page module that imports them loads in the browser. A strict CSP
needs no new source: the import map carries the nonce.

**Bootstrap.** The bootstrap script (section 020) runs `PageBootstrap` in the
browser:

0. when the server names a server adapter module (`resources.serverAdapter`), it
   imports it and creates the adapter; otherwise it uses the HTTP `ServerAdapter`;
1. it writes the CSS links in load order;
2. it imports all JavaScript modules, relative URLs resolved against the document;
3. it checks every `Logic` class (an explicit constructor, an accessor, a symbol
   key, a class that extends another, the group names `page` and `constructor`
   are errors) before creating anything;
4. it creates the `Gramlot` instance with the server adapter and the `nameSyntax` of
   the config, registers each module's `Logic` class in the received order and
   sets `window.gramlot`;
5. it starts the page.

If an import or a `Logic` check fails, the error names the resource, the CSS links
stay, the server page is closed and nothing is mounted. If the page closes before
the start, no `Gramlot` instance is created and the close beacon is sent. The
bootstrap module script carries a nonce generated separately from the page ID; the
adapter puts it in the CSP header. The standalone export uses a hash (section 025).

**Page hold.** The page stays hidden while it starts, so it does not show piece by
piece. The starting HTML of the server already holds the page in its first frame. It
sets the marker `data-gramlot-loading="hidden"` on the document element and has the
style of the hold: the body is transparent and does not receive the pointer. The body
keeps its layout, so a frame that waits for a visible box loads during the hold. The
HTML also gives the theme mode (`color-scheme: light dark`) and the background of the
page theme for the light and the dark mode of the system. So the first frame has the
theme colour, also in an iframe, and never the white default of the browser. A mode
that the user forces against the system can change the colour once, when the page shows.
A page that starts without this HTML gets the marker and the style from `PageBootstrap`,
before step 0. After 300 ms a turning ring shows in the middle of the window. The CSS
gives this delay (`animation-delay`), so the ring can show before the JavaScript arrives
and a fast page never shows it. After the same delay `PageBootstrap` sets the marker to
`waiting`. After step 5
the page shows when its calls in flight (`gramlot.rpc.remoteRequests`) stay empty for
100 ms. The calls that the results of other calls start are part of the wait. A call
that does not end (a slow call, long polling) holds the page for 2 s at most. Then the
marker becomes `revealing`, the body fades in for 400 ms, and the marker and the style
are removed. A failed start, a page disposed during the hold and a page closed before
the start show at once, with no fade. `run()` resolves with the started page before the
page shows. The 400 ms fade-in and the 100 ms delay come from legacy GenroPy
(`genro.dostart`).

The module `bootstrap.js` exports the CSS of the hold as `pageLoadingStyle`. The server
gives the CSS of the theme mode and background of a page with `page_background_style(cls)`
(JavaScript `pageBackgroundStyle(PageClass)`). Each text is constant for a theme. A
server whose policy refuses inline style elements adds the hashes of the two texts.
If the policy blocks them, the page shows without the hold.

<a id="gc-090-035"></a>

## 035 · Content Security Policy profiles

The application chooses the Content Security Policy; Gramlot defines two profiles
and never sets the header itself. The adapter writes it with the nonce of the
opening, through a `{nonce}` placeholder in its configuration:
`content_security_policy` in the adapters of `gramlot-py-server`, `contentSecurityPolicy` in
`gramlot-js-server`. The header is sent on HTML responses only.

| Profile | `script-src` | Pages that run |
| --- | --- | --- |
| Strict | `'nonce-{nonce}'`, plus `object-src 'none'; base-uri 'none'` | Named logic only: methods of the companion and of `js_requires` resources, no inline code |
| Permissive | as the strict profile, plus `'unsafe-eval'` | Named logic and inline code (`formula`, `script`, `==`, `action`, `connect_on<event>`, `_if`/`_else`) |

Under the strict profile an inline declaration fails with an `EvalError`:
`<tag> '<label>' '<attribute>': inline code blocked by the Content Security Policy
of the page (no 'unsafe-eval'); move the code to named logic (a method of the page's
class Logic) or serve the page with the permissive CSP profile, which allows
'unsafe-eval'`. For inline code in the node value, `'<attribute>'` is written
`node value`: `<tag> '<label>' node value: inline code blocked …`. The browser error
stays as `cause`. Nothing is written to the Data.
The page that hits it reports the violation as any `script-src eval` violation.

**Third-party libraries of the components.** A component that uses a third-party
library (ECharts, uPlot, Plotly, Vega, CodeMirror, Jodit, ProseMirror, the Excel export,
Typst) loads it the first time it needs it. The server option `library_source`
(JavaScript `librarySource`) says where from: `cdn` (default) takes ECharts and uPlot
from jsDelivr at the exact version Gramlot was tested with; `local` takes the copies
served with the collections. The other libraries always come from the local copies.
The bootstrap writes the choice on `<html data-gramlot-library-source>`; with `cdn` the
import map carries the integrity of each CDN file, so the browser refuses a changed
file. With `cdn` the policy must allow `https://cdn.jsdelivr.net` for scripts and
connections. `GramlotServer.content_security_policy(policy, nonce)` (JavaScript
`contentSecurityPolicy`) returns the header of one page: `{nonce}` replaced and the
CDN origin added to `script-src` and `connect-src` (or `default-src`). Choose `local`
for a site without internet access or with a policy that names no CDN. The
standalone export always uses the local copies.

**Inline code runs only as received with the Source.** `gramlot.src.prepareSource`
activates the inline code of the Source the page receives: `main` from the server,
a remote Source, or a `GramlotBuilderBag` given to `startSource`. Each
`GramlotBuilderBagNode` keeps the text of its code attributes (`formula` of a
`dataFormula`, `script` of a `dataController`, `_if`/`_else` of both, `action` of a
`button`, every `connect_on<event>`, every `==` attribute and a `==` node value), and
the compiler runs only that text. A text written later is never run: a code
attribute changed by page code, a node inserted in the live Source, a
`GramlotBuilderBag` that arrived inside Data or an RPC answer. The error is
`<tag> '<label>' '<attribute>': inline code runs only as received with the Source
(main or a remote Source); a text written later is not run: use named logic`.
Activation is in `prepareSource` and not in the TYTX decoding, because a
`GramlotBuilderBag` can arrive inside a Data Bag. A Data Bag is never compiled,
whatever the names of its attributes. A code attribute that holds a `^` or `=`
pointer is an error when the Source is received, before any effect:
`<tag> '<label>': '<attribute>' is inline code and cannot be the pointer
'<pointer>'; inline code is never read from Data`. Python runs no inline code: a
Python Source carries its code attributes as plain strings, and the page
activates them when it receives the Source.

**Attributes the browser runs.** The renderers, Python and JavaScript, refuse two
kinds of attribute that the browser would run outside the compiler, written in the
Source or resolved from Data:

- a name with the form of a native event handler, `on` followed by at least one
  character (`onclick`, `html_onload`): `<tag> '<label>': '<attribute>' has the
  form of a native event handler, run by the browser outside Gramlot; write
  connect_<attribute> for an event, or rename the attribute`. The rule covers every
  such name, not a list of events. An attribute named `on` is accepted;
- a `javascript:` URL in `href`, `src`, `formaction` or `xlink:href`, read as the URL
  parser reads it (tabs and newlines removed, leading spaces and controls trimmed):
  `<tag> '<label>': '<attribute>' holds a javascript: URL, run by the browser as
  code; write connect_onclick or the action of a button instead`.

**An `iframe` `srcdoc` from Data.** The renderers, Python and JavaScript, add
`sandbox=""` to an `iframe` whose `srcdoc` comes from Data: the browser shows its
HTML and runs nothing of it. The declaration decides, not the value: a `^`/`=`
pointer, a `==` expression, an explicit pointer template, or a node value that is a pointer, whose datum can carry `srcdoc`
in its `_wdg`. The iframe has its `sandbox` while `srcdoc` is still null, so a Data
change writes only `srcdoc`. A literal `srcdoc` gets no `sandbox`. A `sandbox`
declared in the Source, with any value, is kept as declared and turns the rule off
(`sandbox='allow-scripts'` runs the scripts of the HTML); removing it brings the
empty `sandbox` back. With the `html_` prefix, `html_srcdoc` gets `html_sandbox`.
The live renderer writes `sandbox` before every other attribute of an element: the
browser reads `sandbox` when `src` or `srcdoc` starts a navigation, so a change of
both, or of a literal `srcdoc` into a pointer, navigates with the new `sandbox`.

One bootstrap module script carries the nonce and imports the runtime, so a script
without the nonce is blocked. The standalone export has its own hash profile
(section 025).
