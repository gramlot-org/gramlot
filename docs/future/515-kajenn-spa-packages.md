# 515 · Applications and packages in Kajenn SPA

Document ID: **GC-515**. Design decisions, 2026-12-15. Implementation and release
scheduling remain open. [Compact edition](../../docs_llm/future/515-kajenn-spa-packages.md).

A gallery can have its own pages and resources while sharing a Gramlot
application with the other galleries. For example, an application mounted at
`/foo` can serve its own home page at `/foo/` and a product page from the
`egg` package at `/foo/egg/product`. Both pages belong to the same application.

<a id="gc-515-005"></a>

## 005 · Who owns the pages

**GC-515-005**. A Kajenn server mounts one or more independent applications.
Each may run in its own process. For the 0.6.1 concurrency investigation,
assume one Gramlot application. This assumption does not schedule a gallery
migration or constrain other Kajenn applications.

Each Gramlot application owns one `GramlotFileServer`, its module cache, its
open pages and their PageStores. All its packages use that instance. Existing
rules for ownership and communication between pages still apply. Packages
introduce no access rights. Pages in different applications cannot see or
contact one another through this design. Coordinating independent applications
would require a dedicated application such as Kajenn Orchestra, outside 0.6.1.

The application can look up an open page by `pageId` and check its owner.
In the current adapter, the browser connects to the application's WebSocket URL,
for example `/foo/gramlot/store?pageId=xxxx`. Kajenn selects the application
by mount before Gramlot checks the ID. Routing by ID alone across a Kajenn
server remains an open question.

<a id="gc-515-010"></a>

## 010 · One server configuration and one entry point per application

**GC-515-010**. The server's `config.py` defines the site and mounts applications.
Each Gramlot application has its own `main.py` with class `Application`.
The application explicitly declares each package by name and path. A package
can live outside the application directory. Directory contents alone do not
register packages.

The application itself acts as an unnamed package at its mount. A named
package belongs to Kajenn SPA and can exist without Gramlot pages. Its
`main.py` defines class `Package`. Only `main.py` is required in either root.
This example shows one possible layout.

```text
config.py
applications/
    foo/
        main.py
        pages/index.py
        resources/
        model/preferences.py
    bar/
        main.py
        model/settings.py
packages/
    egg/
        main.py
        model/product.py
        resources/
        pages/product.py
```

Here `foo` declares `egg` with the path to `packages/egg`. The directory names
`applications` and `packages` are illustrative.

| Optional directory | Responsibility | Example in the design |
| --- | --- | --- |
| `pages/` | Gramlot serves pages relative to the application mount. | `foo/pages/index.py` serves `/foo/`. The declared name `egg` adds the segment in `/foo/egg/product`. |
| `resources/` | Kajenn supplies resources belonging to the application or package. | Both `foo` and `egg` can supply resources. |
| `model/` | Asqueel loads table definitions. | `foo` owns preferences and `egg` owns products. |

The unnamed package has no additional URL segment. Its database identity is
a separate question. The exact declarations in application `main.py`, resource
lookup order and handling of conflicting page paths remain open.

<a id="gc-515-015"></a>

## 015 · Choosing a schema for tables

**GC-515-015**. Each package that supplies tables declares their SQL schema
in its own `main.py`. This includes the application when it supplies tables.
Two packages may share a schema. The following choices illustrate the owner's
example for company `acme`.

| Owner | SQL schema | Effect |
| --- | --- | --- |
| Application `foo` | `acme_foo` | Application tables live here. |
| Application `bar` | `acme_bar` | Its tables live in a separate schema. |
| Package `egg` in `foo` | `acme_foo` or `acme_foo_egg` | Share the application's schema or use a dedicated one. |

**Proposal under discussion.** A template could combine the company name
with a schema name. For example, a company value of `acme` and a schema
component of `foo_egg` could produce `acme_foo_egg`. The source of the company
value, template syntax and expansion rules remain undecided. So do the logical
name for application tables and the table prefix policy for shared schemas.
No reserved name or new configuration API has been approved.

<a id="gc-515-020"></a>

## 020 · What the candidate does today

**GC-515-020**. The 0.6.1 candidate mounts separate gallery applications in
`gramlot-examples` (`src/gramlot_examples/site.py`, revision `2bb39a2`).
The existing `kajennspa.Application.add_pages()` in `gramlot-py-server`
creates a dispatcher with its own file server for each branch. The SPA
registry is shared. Reusing that method unchanged would still create several
file servers. Asqueel already reads `main.py` and `model/` for database packages.

[Issue #318](https://github.com/gramlot-org/gramlot/issues/318) covers two
instances loading the same files in one Python process. The concurrent first
open concerns two requests to one instance. Neither case decides how to
migrate galleries or whether to remove the existing module registry.

**Decision record.** Owner discussion of 2026-12-15, Codex thread
`01a27895-7516-7ac1-971d-ad774893c026`. The owner confirmed one file server
with multiple packages, optional directories, explicit name and path, and the
package URL prefix. The same discussion established the server and application
entry points, the unnamed root package and the `foo`, `bar`, `egg` schema
choices. This record leaves the core independent of Kajenn and Asqueel.
