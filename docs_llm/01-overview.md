# Gramlot — overview

[Constitution](00-constitution.md). [Expanded version](../docs/01-overview.md).

> **Scope.** Current authoring concepts and the agreed wider architecture.
> The README states the release; components, recipes and database directions
> below are not a claim that those APIs are available.

## 1. Purpose

- **1.1** Declarative application interfaces: Python authoring, JavaScript browser runtime.
- **1.2** Core independent of server and database; adapters connect external services.

## 2. Source and Data

- **2.1** Source describes structure/behavior; Data Bags hold state; DOM renders UI.
- **2.2** Bindings connect declarations to Data; controllers react to changes/events;
  resolvers provide data. Not every Source node creates DOM.
- **2.3** Bound input: Python declares a Data path; runtime manages rendering,
  user edits and external updates through the binding contract.
  *0.2.0:* `root.input(value='^.name')`; `live=False` (default) writes on `change`,
  `live=True` on `input` ([GC-095 §070](public/097-data-binding.md#gc-095-070)).

## 3. Building blocks

- **3.1** Components expose controls; controllers execute behavior; recipes compose
  Source; services/handlers share behavior; mixins add class capabilities.
- **3.2** Bases, mixins and collaborators compose classes with explicit requirements,
  lifecycle, cleanup and instance isolation. Python/browser/server mixins are distinct.
- **3.3** Input example: editing + lifecycle + label/field state; shared validation
  service. Contracts identify Data-write and subscription-cleanup ownership.

## 4. Authoring

- **4.1** Applications use Python declarations and Gramlot Source, Data, bindings,
  controllers, resolvers and components. Small local JS expressions can complement them.
- **4.2** Reusable browser behavior belongs in framework services/components.
  Application-local DOM/event/request/state bypasses are excluded; native browser
  operations belong inside framework implementation.
- **4.3** *0.2.0:* named logic (`class Logic` files, called by name) is primary;
  inline code is allowed, discouraged, browser page runtime only
  ([GC-095 §060](public/097-data-binding.md#gc-095-060)).

The provisional example runner had a bounded owner-approved exception (constitution
11.44): its local JavaScript attached behavior through ordinary HTML IDs and used
existing Source/Bag/lifecycle APIs. The runner left the core with amendment 11.56;
the general example pages and their gallery live in `gramlot-examples`. Small
interactive examples owned by a core guide live beside that guide (owner,
2026-11-10). Future web
components require separate approval.

## 5. Adapters

- **5.1** Server adapters handle host integration; DB adapters handle backend/model
  services. These choices are independent.
- **5.2** Gramlot defines the server contract; the guides of `gramlot-py-server`
  (one per framework) and `gramlot-js-server` document host-specific behavior.
- **5.3** DB areas: `common` contracts/behavior; `fake` controlled contract checks;
  `genropy` and `sqlalchemy` implementations. SQLite is a SQLAlchemy backend.
- **5.4** Capabilities: required minimum / common optional / implementation-specific.
  The Asqueel selector resolves model relation paths in `auxColumns`.
- **5.5** Selector delegates through server integration to shared DB policy and
  backend access. Standard dbSelect: prefix then containment, both case modes;
  detailed contracts specify parameters/results.


## 6. Integration repositories

Integration repos provide environment-specific adapters and instructions to install,
configure and try Gramlot:

- `gramlot-py-server` (PyPI `gramlot-py-server`) serves Python pages with five
  adapters, one extra each: `uvicorn` (any ASGI server), `django`, `flask`,
  `fastapi` and `kajenn` (Kajenn, formerly Genro ASGI, on PyPI as `kajenn`);
- `gramlot-js-server` serves JavaScript pages: `@gramlot/gramlot-js-server`
  (Node.js and Bun), `@gramlot/gramlot-serverless` (browser/Worker standalone,
  without a server) and `@gramlot/create` (new projects).
- The local candidate also includes `gramlot-rust-server`. Its `run-gallery`
  launcher builds Rust pages with Cargo and serves them with the shared browser
  runtime and styles. The three local Docker gallery images and their PostgreSQL
  fixture are documented in `gramlot-examples/deploy/galleries/local/README.md`.

The general example pages and their gallery are in `gramlot-examples`; bounded
interactive documentation examples stay with their guides. Each environment
serves them with its gallery command. The earlier repositories `gramlot-uvicorn`,
`gramlot-django`, `gramlot-fastapi`, `gramlot-flask`, `gramlot-kajenn` (formerly
`gramlot-genro-asgi`), `gramlot-serverless` (the old repository; the current package `@gramlot/gramlot-serverless`
lives in `gramlot-js-server`) and `gramlot-minimal` (retired on
2026-09-28) are archived. Core owns shared runtime contracts; an integration
depends on the core, never the reverse. Each integration repository states the
core release it verifies. See constitution section 7 for the approved ownership.

[GC-140 · Agreed integrations and examples](internal/140-integrations-and-examples.md)
records how the integration environments were reorganized up to 0.2.0. It does not
define further PoC transfers.

For learning, start with [Try Gramlot](public/025-try.md#gc-025-015).
`dataRpc` is documented in [Calling the server](public/098-server-calls.md#gc-095-100),
`remote` and `dataRemote` in [Remote content and lazy Data](public/099-remote-content.md#gc-095-105). The endpoint-backed
resolver does not imply a record framework, database adapter or general widget API.
