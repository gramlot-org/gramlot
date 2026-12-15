# 515 · Applications and packages in Kajenn SPA

Document ID: **GC-515**. [Full record](../../docs/future/515-kajenn-spa-packages.md).
Owner decisions, 2026-12-15, Codex thread
`01a27895-7516-7ac1-971d-ad774893c026`. Target design only. Implementation
and release scheduling are open. Keep core independent of Kajenn and Asqueel.

<a id="gc-515-005"></a>

## 005 · Ownership

**GC-515-005**. Kajenn mounts independent applications, optionally in separate
processes. Assume one Gramlot application for the 0.6.1 concurrency case.
Represent galleries as packages within one application in the target design.
One `GramlotFileServer` per Gramlot application owns its module cache, open
pages and PageStores across packages. Preserve page access and communication
rules. No cross-application visibility or messaging. Orchestration through a
dedicated application such as Kajenn Orchestra is outside 0.6.1.

Today the WebSocket mount selects the application, then Gramlot checks
`pageId` and owner. Server-wide routing by ID alone is undecided.

<a id="gc-515-010"></a>

## 010 · Composition and paths

**GC-515-010**. One server `config.py` defines the site and mounts applications.
Each Gramlot application has `main.py` with `Application` and declares packages
by name and path, including external paths. No automatic discovery. Kajenn SPA
owns package composition. Each package has `main.py` with `Package`. Only
`main.py` is mandatory at each root.

The application acts as an unnamed package. Both roots allow optional
`model/` (Asqueel tables), `resources/` (Kajenn) and `pages/` (Gramlot).
For mount `/foo`, application `pages/index.py` maps to `/foo/`. Package `egg`
adds its declared name, so its `pages/product.py` maps to `/foo/egg/product`.
Exact application declarations, resource precedence and route conflicts are open.

<a id="gc-515-015"></a>

## 015 · SQL schema

**GC-515-015**. Each root with tables declares its schema in its own `main.py`.
Example choices are `acme_foo` for application `foo`, `acme_bar` for `bar`,
and either `acme_foo` or `acme_foo_egg` for package `egg` in `foo`.

A company and schema name template is a proposal. Company configuration scope,
syntax, expansion, logical application table namespace and table prefix policy
remain open. No reserved name or configuration API is approved.

<a id="gc-515-020"></a>

## 020 · Implementation boundary

**GC-515-020**. Candidate `gramlot-examples` at `2bb39a2` mounts separate
gallery applications in `src/gramlot_examples/site.py`. The current Python
adapter's `kajennspa.Application.add_pages()` shares an SPA registry but builds
a file server per branch. Asqueel loads `main.py` and `model/` for database
packages. [#318](https://github.com/gramlot-org/gramlot/issues/318) concerns
two instances loading the same files in one process. Concurrent first opens
on one instance are distinct. Gallery migration and module registry removal
are undecided.
