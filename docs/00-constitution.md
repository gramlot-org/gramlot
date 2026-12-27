# Gramlot product constitution

[Concise version](../docs_llm/00-constitution.md).

> **Naming (2026-10-02):** in the dated text of this document, "native" as the label of a release, profile, milestone, adapter, module, API or pages names the scope of the 0.1.0 milestone (no web components, no recipes). That label has no technical meaning; current documents do not use it ([GC-005 §030](005-documentation-policy.md#gc-005-030)). "native" for browser controls, DOM events, HTML attributes, DOM operations, Bag events or platform APIs keeps its technical meaning. Dated text is not rewritten.

> **Current JavaScript distribution (2026-10-22):** npm only; JSR publication is suspended. Earlier JSR decisions are historical for core distribution; see the [owner amendment](#gc-000-jsr-suspension).

## 1. Authority and amendments

This constitution contains agreed product principles. Proposals, examples, PoC
behavior and open questions are not constitutional merely because they are recorded.
Later explicit owner decisions supersede earlier statements.

Every decision requires explicit owner confirmation before implementation or
recording it as approved. Agent proposals and interpretations remain proposals;
silence, existing code and successful tests are not confirmation. Record the
concrete decision, its scope and the owner's confirming words or a retrievable
reference. An agent-authored record is not independent evidence of owner approval.
Ask one decision question at a time and wait for the answer; address the owner's
questions before proceeding. An explicit owner instruction establishes that
decision without requiring a redundant confirmation. See amendment 11.43.

Every request and port is checked against these principles. On conflict, identify
the affected principle before implementing the conflicting part. Resolve the conflict
by adapting the work or through an explicit owner amendment. An amendment records its
date, changed principle and superseded decision in this document and its concise
mirror. Port preparers, reviewers and LLMs cannot amend architecture independently.

## 2. Product identity and boundaries

Gramlot is an independent framework for declarative application interfaces. Python
is the primary application-authoring language; a JavaScript runtime implements
browser behavior. The intended license is Apache 2.0.

The Gramlot core is independent of server and database technology. Server adapters
connect pages and services to hosts. Database adapters implement shared database
contracts. Hosting and database selection are independent choices.

No formal semantics for the term **Live Object Tree** have been approved. The name
does not authorize an inferred object model, lifecycle or protocol.

## 3. Application authoring

Anything presented as a Gramlot application, example, demo or PoC uses Gramlot
Source, Data Bags, bindings, controllers, resolvers and shared components for its
interface, state, interactions and requests.

Application code does not bypass the framework with direct DOM construction or
manipulation, manual DOM event wiring, input scraping, ad hoc fetch calls or parallel
UI/state machinery. Native browser operations belong inside reusable framework
internals and components. When a capability is missing, record the gap and stop
the affected work pending explicit owner confirmation; an application assignment
does not authorize framework implementation. Amendment 11.44 provided a bounded
exception for the provisional example runner, using ordinary HTML IDs; the runner
left the core with amendment 11.56.

Application examples show Python first. Small local JavaScript expressions may be
used where appropriate; large JavaScript strings or support files must not hide the
application from Python authors.

## 4. Source, Data and behavior

Source describes interface structure and declared behavior. Data Bags hold state.
Bindings connect declarations to Data; controllers react to changes and events;
resolvers provide data through explicit contracts. Not every Source node creates DOM.

Useful behavior must define ownership of Data writes, lifecycle, cleanup and failure
handling. Reusable classes composed from bases, mixins and collaborators state their
requirements, conflicts and instance-isolation rules. Python-authoring, browser and
server mixins are separate mechanisms.

These principles do not approve a final class hierarchy or mixin composition API.

## 5. Legacy and PoC evidence

GenroPy legacy is the nearly ideal behavioral reference because it contains a broad,
proven feature set. Preserve useful mental models, familiar authoring and behavior
where possible. Do not reproduce Dojo constraints or complicated implementation
mechanisms merely because they existed. Record intentional incompatibilities.

The living `gramlot-poc` repository contains history, pages, tests, inventory and new
experiments. Its code and successful tests are evidence, not automatic product
contracts. The inventory distinguishes observed, proposed, agreed and verified
behavior; an inventory entry is not an implementation commitment.

Gramlot grows through small, reviewed ports. Each accepted increment has a bounded
contract, assigned responsibilities, implementation, meaningful verification,
documented omissions and destination review.

The owner explicitly authorized making `gramlot-org/gramlot-poc` public on
2026-09-17, superseding the temporary privacy decision of 2026-09-16. The
repository is public. This specific authorization does not authorize visibility
changes for other repositories or imply product acceptance of PoC evidence.

## 6. Components, recipes and composition

A component exposes a control through parameters, values, events and lifecycle. A
controller reacts to Data and events. A recipe composes ordinary Source nodes. A
service or handler provides shared behavior behind a contract. A mixin adds a
reusable capability to a class.

These responsibility categories guide review. Concrete bases, mixins, collaborators,
method precedence and initialization/cleanup order are approved incrementally rather
than inferred from prototypes.

A derived component inherits its parent’s technical CSS and can override it.
Shared themes supply common visual choices. See [§11.144](#gc-000-amendment-11-144).

## 7. Integration repositories

**Integration repositories** (short: **integration repos**) own the adapters and
instructions needed to install, configure and try Gramlot in specific execution
environments. Gramlot core owns shared contracts and remains independent of server
and database technology; an integration may depend on core, never the reverse.

| Repository | Integration environment |
| --- | --- |
| `gramlot-py-server` | Python pages: one PyPI package, `gramlot-py-server`, with five adapters as extras: `uvicorn` (Uvicorn or any ASGI server), `django`, `flask`, `fastapi` and `kajenn` (Kajenn, the new product name for Genro ASGI) |
| `gramlot-js-server` | JavaScript pages: `@gramlot/gramlot-js-server` (Node.js and Bun), `@gramlot/gramlot-serverless` (JavaScript in a browser Worker without a server, standalone; amendments 11.50 and 11.52) and `@gramlot/create` (new projects) |

`gramlot-examples` holds the general example pages, their READMEs and the gallery;
bounded interactive documentation examples stay with their guides (owner, 2026-11-10). Each
integration serves them with its gallery command (amendment 11.56). Standalone remains
the browser/Worker profile name. Core retains shared Host/Page execution and
rendering. Kajenn is published on PyPI as `kajenn`; the `kajenn` adapter depends only
on Kajenn besides the core.

The repositories `gramlot-fastapi`, `gramlot-flask`, `gramlot-django`,
`gramlot-kajenn` (formerly `gramlot-genro-asgi`), `gramlot-uvicorn`,
`gramlot-serverless` and `gramlot-minimal` (formerly `gramlot-standalone`, retired on
2026-09-28) are archived (amendment 11.57). Amendments 11.19, 11.46, 11.48, 11.50 and
11.52 record their history.

Category membership does not establish release compatibility. Published 0.1.0
archives retain their original names and contents. No compatibility wrappers,
deployment or new core feature contract are implied.

## 8. Database adapters

Database work is divided into:

- `common`: shared contracts and behavior;
- `fake`: controlled contract verification without a real database;
- `genropy`: GenroPy-specific implementation and capabilities;
- `sqlalchemy`: SQLAlchemy-specific implementation and capabilities.

SQLite is a backend usable through SQLAlchemy, not a separate adapter category.
Capabilities are classified as required minimum, common optional or
implementation-specific. Supporting the common contract does not imply supporting
extensions. Advanced GenroPy capabilities retain their boundary; `auxColumns` is
GenroPy-specific.

The agreed standard dbSelect direction is prefix search followed by containment,
with case-sensitive and case-insensitive modes. Exact fallback and result contracts
must be stated by the accepted component/adapter port. `dataRecord`, `dataSelection`
and the general capability protocol remain unapproved until their contracts land.

## 9. Documentation and claims

Product documentation describes accepted Gramlot behavior rather than the migration
journey. Pair `docs/<path>` with `docs_llm/<path>` and update them together. Concise
documents use fewer words while retaining decisions, constraints, status and open
questions in human-readable sections.

Use numbered sections and points for stable references. Use Mermaid when a diagram
clarifies architecture or application flow; use text for folder trees. Maintained
technical documentation and code are in English.

Across Gramlot repositories, maintained guides use three-digit filename prefixes,
initially spaced by five (`005`, `010`, `015`). Expanded and concise views share
paths, ordering prefixes, logical document IDs and section block IDs. Each
repository uses a distinct namespace; IDs remain repository-wide across folders.
Level-two sections have explicit stable HTML anchors shared by both views.
Insert into numbering gaps without renumbering or reusing existing IDs. Reordering
or moving content preserves IDs and anchors and requires link updates; IDs do not
redirect old URLs. Mirror any folder structure between the two documentation trees.
Entry points, configuration, requirements, assets and historical standalone exports
are exempt from guide numbering. Record legacy coverage gaps explicitly and add
missing mirrors when guides are substantially revised. See the
[documentation policy](005-documentation-policy.md) for namespaces and migration status.

All Gramlot documentation sites share the classic Read the Docs theme illustrated
by Genro Bag: blue header, dark sidebar and light content with default theme
typography. Use `sphinx_rtd_theme` for Sphinx or the `readthedocs` port for MkDocs.
Preserve each project's logo and accurate status notices. This applies to current
and future documentation sites; application UI themes remain a separate concern.

Do not claim an API, implementation, compatibility level, release or verification
before the corresponding artifact and meaningful tests exist in its owning repository.

## 10. Development and acceptance

Across Gramlot, `main` is the consolidated, public reference line for code,
documentation, configuration and other maintained artifacts. `develop` carries new
work until it is verified and accepted, then that work is consolidated into `main`.
Public documentation uses `main` by default; a development preview may follow
`develop` separately. This is a general project rule, not a Read the Docs exception,
and does not itself authorize package publication, releases or deployment.

A port advances
only after its contract, code, tests and paired documentation agree. Relevant server
or database adapters may advance alongside a core increment; acceptance does not
require every host/backend combination in the first slice.

Framework gaps exposed by real Gramlot applications are valuable evidence. They are
resolved in the appropriate reusable layer and are never hidden by application-local
workarounds.

## 11. Amendment record

- **11.1 — 2026-09-16:** Initial clean-repository constitution, consolidated from
  approved owner decisions. No prior product-constitution document is superseded.
- **11.2 — 2026-09-16:** Owner clarified the branch policy in section 10 for all
  Gramlot artifacts: `main` is the consolidated public reference; `develop` holds
  new work until verified and accepted. This supersedes the shorter section 10
  statement, "`main` is the consolidated line; `develop` carries new development."
  Separate publication, release and deployment authorization remains required.
- **11.3 — 2026-09-16:** Owner extended Django's documentation ordering and stable
  reference directive to Gramlot generally. Section 9's generic numbered-reference
  instruction is refined by three-digit guide ordering, repository namespaces,
  shared document/block IDs, explicit anchors and preservation across moves.
  Existing pairing and claim-accuracy requirements remain in force.
- **11.4 — 2026-09-16:** Owner selected the Genro Bag classic Read the Docs
  appearance for all Gramlot documentation. Section 9 now mandates that shared
  theme, superseding the earlier per-repository Material/Furo selections.


- **11.5 — 2026-09-16:** Owner keeps the PoC private until further instruction.
  Section 5 records this visibility constraint; section 10's public-reference
  wording does not grant permission to expose private repositories. No product
  architecture or port acceptance rule is superseded.

- **11.6 — 2026-09-16:** The owner explicitly authorizes JavaScript-first page
  authoring for the local/private `gramlot-nodejs` PoC, hosted with native
  `node:http` and without database integration. For this bounded experiment only,
  this supersedes sections 2–3's Python-first requirement. Source, Data Bags,
  bindings, controllers, resolvers, shared components and host independence remain
  mandatory. The exception does not change the primary language of other Gramlot
  applications or authorize publication, deployment or core port acceptance.

- **11.7 — 2026-09-16:** Owner requires every demo to expose a Show source button
  and the shared Inspector launcher in a bottom corner, with polished, engaging
  visual presentation. This adds a demo presentation requirement to section 3;
  it does not supersede Gramlot-only authoring or change documentation-site themes.
  Existing demos outside gramlot-nodejs have not yet been audited for compliance.

- **11.8 — 2026-09-17:** Owner explicitly authorizes public visibility for
  `gramlot-org/gramlot-poc`. Section 5 supersedes the temporary privacy constraint
  recorded in amendment 11.5. Architecture, port acceptance and authorization
  requirements for other publications remain unchanged.

- **11.9 — 2026-09-17:** Owner authorizes public repositories and source pushes
  for `gramlot-standalone`, `gramlot-flask` and `gramlot-nodejs` in gramlot-org.
  This supersedes the local/private restriction for the Node.js PoC in amendment
  11.6; its bounded authoring exception remains unchanged. No package release
  or application deployment is authorized by this source-publication decision.


## 12. First-party dependency updates

Owner decision, 2026-09-19: never pin or cap dependencies owned by the Genro/Gramlot
team. Do not freeze them through exact versions, bounded version ranges, Git tags,
commit hashes or lockfiles. Follow the upstream default/development branch for Git
dependencies and unconstrained published versions for package dependencies.
Setup/update must refresh them; installed environments do not update themselves.
Detect regressions with tests and fix/report them rather than silently restoring
an old pin. Third-party dependency policy is unchanged.

Amendment 11.10 — 2026-09-19: adds this first-party dependency rule; supersedes
first-party pins introduced during PORT-0001 preparation. No earlier constitutional
rule is superseded. Test records may retain exact revisions as historical evidence.


<a id="gc-000-130"></a>

## 13. One agreed primary path

Owner decision, 2026-09-20: implement only the agreed primary path. An agent must
not independently add compatibility layers, parallel input representations, aliases,
coercion/normalization fallbacks or permissive dispatch for unsupported inputs.
Use the declared classes and their methods directly. Reject inputs outside the
contract at the relevant boundary; do not silently adapt them to make them work.
This does not forbid expressly agreed adapters, dialects or extension points.

For Gramlot rendering, Source is a `SourceBag` containing `SourceBagNode` objects.
Their additional methods are required. Ordinary Bags remain valid Data containers,
but are not an alternative Source representation. Reading `attr.tag` as a fallback
for `node.nodeTag`, accepting any object with `getNodes`, or converting a plain Bag
into Source to hide a caller defect is outside this contract.

A missing capability belongs to its owning library. Fix it there when the agreed
contract is clear. Otherwise report the gap and ask the owner before implementing
an alternative; unaffected agreed work can continue. Tests passing, existing code,
PoC behavior and imagined future consumers do not authorize an extra path.

Every new class, stored state or execution path must have an agreed responsibility
and a concrete consumer. Review the actual diff against those decisions before
acceptance, including delegated work. Unrequested compatibility is a design defect,
not an optional cleanup. Tests for a corrected boundary must establish both the
supported behavior and rejection of unsupported representations; tests alone do
not establish architectural necessity.

Only an explicit owner decision may authorize an exception or relax this rule.
Record its scope and amendment here before implementation; agents cannot grant
exceptions to themselves or their delegates. This is a maintained project contract,
not a claim that instructions technically prevent every possible agent mistake.

Amendment 11.11 — 2026-09-20: adds §13 at the owner's direction. It reinforces
§4 and §10 and supersedes earlier preservation of ordinary-Bag Source compatibility
and the open SourceBag-versus-Bag choice in GC-093/GC-094. It does not authorize
new compatibility elsewhere. Recipes and their related defects remain deferred.


Current reading order (2026-09-22): §13 is the primary-path rule; §14 includes approved Gramlot adapter work while Builder/Bag remain read-only for this workstream. Amendments 11.14 and 11.16 assign ordered Collection composition and bounded Python authoring; 11.18 supersedes 11.17 for JavaScript `sourceTarget`. Dated Builder corrections below were bounded exceptions, not general permission. The active release plan is [GC-110](internal/110-0-1-0-readiness.md#gc-110-020), with current status in [GC-070](internal/070-work-status.md).

<a id="gc-000-140"></a>

## 14. Current repository work boundary

**Current naming clarification — 2026-09-24:** In the dated decisions below,
`gramlot-nodejs` is now `gramlot-js-server` (11.32), and `gramlot-standalone` is now
`gramlot-minimal` (11.19); `gramlot-minimal` was then retired (11.48 item 5) and its
heirs are `gramlot-uvicorn` and `gramlot-serverless`; `gramlot-serverless` is now
`@gramlot/gramlot-serverless` in `gramlot-js-server` (11.50, 11.52). `gramlot-genro-asgi` is now
`gramlot-kajenn` (repository renamed 2026-09-26). Since 11.57 the integration
repositories are `gramlot-py-server` and `gramlot-js-server`; `gramlot-uvicorn`,
`gramlot-kajenn`, `gramlot-serverless` and the other adapter repositories are
archived. Historical names preserve the original decision scope and do not identify
additional repos.

Owner decision, 2026-09-21: subsequent work is restricted to Gramlot. Builder JS
and Bag JS are dependencies to inspect read-only, not repositories to modify
from this workstream. Do not edit their installed source copies either. Report
missing capabilities or defects to their owning projects; do not compensate with
Gramlot compatibility paths or duplicated implementations. Only an explicit owner
instruction can reopen direct changes to these dependencies.

Owner clarification, 2026-09-22: for agreed Gramlot work, "Gramlot" includes its
connected adapter repositories. The native HTML lifecycle work may update
`gramlot-nodejs`, `gramlot-fastapi`, `gramlot-flask` and `gramlot-genro-asgi` in
their owning layers. Builder JS and Bag JS remain read-only dependencies under
this work boundary.

Amendment 11.15 — 2026-09-22: clarifies the scope of section 14 and supersedes
its interpretation as restricting all work to the central `gramlot` repository.
It does not reopen direct Builder JS or Bag JS edits or permit consumer workarounds.

Amendment 11.16 — 2026-09-22: the owner directs that the Python authoring fix for
0.1.0 be implemented in Gramlot's `GramlotBuilder`, not generic Builder Python.
For this bounded dialect, Gramlot owns loading its packaged `builder_grammar` 1.1
HTML collection and additional collections, registering the existing `SourceBag`
for typed transport, and preserving mixed text and atomic child insertion. This
supersedes section 13's generic-library ownership rule and the prior GC-092
assignment only for these Python authoring responsibilities. It does not authorize
alternate Source representations, dependency source edits or publication.
**Superseded in part by 11.48 item 8:** Gramlot no longer registers a `SourceBag`
suffix of its own; the builder declares the Source class (`GramlotBuilderBag`), a Bag
of any class travels as `::X` and `__cls` names it. The `SOURCE` suffix is gone.

Amendment 11.17 — 2026-09-22: the owner extends the same 0.1.0 ownership choice
to Gramlot's JavaScript builder. Gramlot owns the mapping from its fluent authoring
handles to their Source targets, including handles created by native sub-builders.
Gramlot must not require the generic Builder's `sourceTarget` export for this task.
This narrowly extends amendment 11.16; generic Builder source remains read-only and
its BuilderBase, SourceBag, grammars and render traversal remain dependencies.

Amendment 11.18 — 2026-09-22: the owner requires Gramlot JavaScript and fresh
installers to consume the latest maintained generic Builder JS implementation.
This supersedes amendment 11.17's local handle mapping: Gramlot uses the generic
`sourceTarget` export and does not maintain a duplicate. The maintained generic
source must be made available to installers before 0.1.0 can pass a clean install.
This decision alone does not authorize package publication or a release.

Amendment 11.12 — 2026-09-21: supersedes earlier authorization to modify Builder JS
and Bag JS directly during consolidation. This narrows execution scope without
changing their architectural responsibilities or the no-workaround rule in §13.


Amendment 11.13 — 2026-09-21: the owner reopens Builder JS solely to remove
functionality outside the Python-port contract and verify remaining implementation
against Python and explicitly accepted adaptations. Keep version 0.1.1 unchanged.
This bounded exception supersedes section 14 only for that correction; Bag JS
remains read-only. No publication or general dependency-development authorization
is implied.


Amendment 11.14 — 2026-09-21: the owner authorizes changes to both Python and
JavaScript Builder JSON loading for ordered Collection composition. Additional
collections contain only additions and changes. Omitted/null fields preserve
previous definitions; matching declarations merge, named attributes/child rules
are added or updated. No removal marker or replacement marker is introduced.
Collection owns the JSON document, composition and export in both languages;
removal methods and HTML documentation generation are deferred. This supersedes
the earlier full-declaration replacement proposal and reopens section 14 solely
for this shared implementation. No version bump, Bag changes or publication.


### Local version refresh authorization — 2026-09-21

Owner authorizes patch bumps to Builder Python 0.23.3 and Builder JS 0.1.2 and
local installation in Gramlot. This supersedes only the unchanged-version
constraints of the preceding Builder cleanup and Collection amendments. It does
not authorize publication, unrelated Builder changes or Bag changes.


### Event-driven rendering decision — 2026-09-21

Owner explicitly removes speculative DOM construction and whole-Source validation
on each mutation. Gramlot consumes native Bag events and updates the affected
node/subtree. Incoming main/remote Source is validated at reception. No Source
projection, prepared-DOM token cache, renderer pre-write veto or Source rollback
is part of this contract. This supersedes the provisional pre-write DOM guarantee
recorded in earlier review documents; it adds no binding or Bag/Builder changes.


### Explicit branch freeze/unfreeze — 2026-09-21

Owner approves synchronous FIFO rendering normally and explicit branch-local
freeze/unfreeze. While frozen, Source continues changing and rendering events for
the branch are discarded, not deferred for replay. Unfreeze releases the branch
and all descendants and renders its current Source once; a still-frozen ancestor
keeps rendering suspended until its own unfreeze. There is no automatic timer,
transaction, rollback or Data binding. This settles the overlap question in GC-070.
Implementation belongs to Gramlot's live renderer, not generic Bag or Builder.


Binding extension confirmed 2026-09-25: freeze suspends structural Source rebuilding,
not Data reactivity. Formulas/controllers and Data-driven binding updates to already
built elements remain active; discarded nodes are cleaned up immediately even while
frozen. Owner confirmation: "ok" after the legacy code trace and the explicit
recommendation to freeze structural rebuilding while retaining controllers and
bindings on existing elements. This extends the previously unassigned Data-binding
behavior; it preserves the existing Source FIFO, frozen-event discard and nested
unfreeze rules. It supersedes only an unapproved independent proposal to suspend all visual
updates, not an earlier owner decision. This is an approved 0.2.0 contract, not a
claim that binding has been implemented.


### Standalone execution language and host direction — 2026-09-21

Owner chooses Python pages on Python servers only. JavaScript pages can execute
on Node, Bun or a browser-local standalone host using the same Page/main/remote
Source contracts. This supersedes Python-to-static-standalone compilation as the
target architecture; the existing implementation has not yet been migrated.
A Worker is a candidate for that local host, authorized for feasibility evaluation.
IndexedDB persistence is exploratory; no database adapter or universal file://
compatibility is approved or implied.


### Worker standalone implementation approved — 2026-09-21

Owner approves implementing the dedicated Worker as the standalone JS host, with
database work excluded. This supersedes the feasibility-only scope above. Reuse
Host/Page/main/remote Source execution; replace build-time Python/JS page compilation.
Python pages require a Python server. Single-HTML packaging remains unresolved where
it requires a missing generic Builder capability; this does not authorize dependency
changes, handwritten production HTML generation or a compatibility fallback.


### Attribute templates and explicit raw HTML — 2026-09-21

Owner explicitly authorizes changes and patch bumps in both Builder Python and JS,
overriding section14 for this scope. Explicit later owner authorization is an
override, not a reason to ask for repeated approval. `${name}` substitution applies
only to attributes; a preceding backslash escapes the token and is removed. Node
values retain template text verbatim (pointer/resolver resolution is unchanged).
In static HTML rendering, a terminal `::HTML` marks raw markup and is stripped;
it does not enable template evaluation. Update Gramlot's local dependencies after
bumping both libraries; no publication is authorized.


### Standalone packaging command — 2026-09-21

Owner approves one Node/npm exporter replacing the Python packaging command.
No Python-to-Node compatibility bridge is retained. Standalone owns bundling and
HTML packaging using HtmlBuilder; core owns Worker hosting and Page execution.
This supersedes the provisional Python compiler-provider/complete-v1 packaging
path, without authorizing database, multipage or recipe implementations.


### Source subclass ownership correction approved — 2026-09-21

Owner explicitly authorizes applying the verified Python-inspired ownership
correction to Builder JS. This reopens §14 solely to initialize SourceBagNode
ownership through upstream Bag's existing nodeClass construction and remove
Builder's dependency on the local Bag._createNode hook. Bag remains unchanged.
No compatibility fallback, unrelated tag API, version bump or publication is
authorized. This supersedes the inspection-only boundary for this correction.


### Live element-type replacement — 2026-09-21

Owner approves deletion followed by insertion when changing an element's type
in this step. In-place tag-only mutation is outside the current live contract,
matching the absence of tag-only notification in Python and upstream JS Bag.
This supersedes tests relying on the local extended BagNode.setValue tag argument;
it does not authorize changing Bag or introducing a Source tag-mutation API.


### Builder validator-test cleanup approved — 2026-09-21

Owner authorizes the reviewed Builder JS cleanup: remove tests/parts requiring
the unapproved local Bag mutation-validator API, preserve insertion ownership and
subscriber-error checks, and assess pre-insertion ownership restoration against
actual upstream failures. This extends the bounded §14 exception to that cleanup;
Bag remains unchanged. No new validation API, bump or publication is authorized.


### JavaScript Host / HTTP boundary approved — 2026-09-21

Owner approves separating HTTP request parsing, endpoint routing, request identity
extraction and response mapping from neutral JS Host execution. The Node/Bun
adapter shares that HTTP implementation; Host retains page registration, bootstrap,
main/source execution and owner checks. Worker uses the same neutral methods.
This supersedes Host.fetch/ownerForRequest ownership; no compatibility forwarding
method or new class is required. No page-close protocol or grammar policy change.


### Amendment 11.19 — Integration repositories — 2026-09-24

**Superseded in part by 11.57:** the integration repositories are `gramlot-py-server` and
`gramlot-js-server`; the six repositories of this amendment are archived.

**Superseded in part by 11.48:** `gramlot-minimal` is retired; its ASGI/Uvicorn part
belongs to `gramlot-uvicorn` and its standalone part to `gramlot-serverless`.

Owner defines the six integration repositories in section 7, accepts the names
`gramlot-minimal` and `gramlot-kajenn`, and authorizes their reorganization with Sol
agents. This supersedes section 7's earlier three-repository server-only list and
the standalone repository's browser-only scope: minimal also owns generic Python
ASGI/Uvicorn integration, transferred from the Kajenn repository. Core host
independence, the Worker runtime boundary and section 13 remain unchanged.


### Amendment 11.20 — Django native integration — 2026-09-24

Owner explicitly adds alignment, correction and publication of `gramlot-django`
to the integration-repository work. This authorizes its native HTML/Host/Page
integration and GitHub source/archive delivery, superseding the earlier decision
to leave Django entirely outside this implementation phase. It does not expand
the immutable core 0.1.0 release evidence, approve migration of PoC ORM/features,
authorize registry publication or application deployment, or change core ownership.


### Amendment 11.21 — Integration publication deferred — 2026-09-24

Owner clarifies that GitHub publication of the integration repositories is
premature and must follow additional reviewed transfer and cleanup steps from
`gramlot-poc`. This supersedes the publication authorization in 11.20 and any
inferred permission to publish the current minimal/Kajenn reorganization. Continue
agreed implementation, documentation and verification locally only. Do not push,
rename GitHub repositories, create tags/releases or publish packages until the
owner explicitly reopens publication. The already published core 0.1.0 release
remains unchanged. This does not authorize bulk ports of unapproved PoC behavior.


### Amendment 11.22 — Core examples, runner and shared theme — 2026-09-24

**Superseded in part by 11.56:** the example pages, their READMEs and the gallery (heir of the runner) live in `gramlot-examples`; the core keeps theme and logo.

Owner authorizes a local, usable HTML/SVG teaching suite in core: twelve paired
Python/JavaScript pages under `examples/html_svg`, each with its own README,
progressing from Hello World to methods and loops. Python remains the first
explanation; equivalent JavaScript is explicitly part of this suite. This supersedes
GC-140's earlier Hello-World-only example scope and its blanket allocation of all
example pages to the separate integration example repository. The existing
`gramlot-examples` integration smoke application remains separate and unchanged.

**Layout note (2026-09-30):** since S06 each example is a file page (`NN_name.py`,
`NN_name.js`, `NN_name.md`, with a same-name `NN_name.css` and logic companion
`NN_name_aux.js` where needed) and `Page.css` stays (Q10); the original layout was one
folder per example. Amendment 11.48 adds the families `examples/binding` and
`examples/controllers`.

The owner separates examples from their runner: code viewing and Inspector access
are runner responsibilities, superseding amendment 11.7's interpretation as controls
inside every example. The initial runner lives in `examples/00-runner`, with an
example list, native HTML/CSS language panels containing iframes, and an initial
HTML element catalogue. This does not approve a new Gramlot tab component or
application-local DOM events, fetches or parallel state. Missing Inspector APIs
remain explicit gaps, not permission to import the PoC or invent an Inspector.

The shared application theme lives outside examples in `themes/gramlot-base`, uses
the approved Gramlot palette, modern CSS and semantic tokens, and documents the
model for future themes. Runner and examples consume the same theme. HTML/SVG
construction, native browser controls and static local data are the bounded scope;
bindings, controllers, databases and PoC transfers remain excluded. Host adapters
remain in their owning integration repositories; development launch composition
belongs to the runner, never to the core runtime. All work stays local; no new
publication, release, dependency-source edits or deployment is authorized.


### Amendment 11.23 — Runner example tabs and integration-owned language — 2026-09-24

The owner rejects the language-tab interpretation in 11.22 and directs a compact
list of titles on the left, with one opened/active example tab on the right. Each
tab contains a description and explanation above its iframe. Selecting another
example keeps previously opened tabs; selecting an existing tab reactivates it.
The serving integration determines Python or JavaScript, with no language selector.
The subsequent instruction is to implement this correction.

This supersedes 11.22's language-panel design and, solely for the requested
open/reactivate behavior, its exclusion of a shared HTML tab implementation.
The implementation belongs to Gramlot's reusable browser layer: HTML Source
declares the buttons/panels/frames, a bounded tab component owns its active/open
state in a Bag and updates Source attributes, and renderer cleanup owns listeners.
Runner pages contain no application-local DOM handlers or fetch. This is not
a generic binding/controller API, a new grammar dialect, a component registry,
closeable/reorderable tabs or an Inspector. Existing runtime/dependency/publication
boundaries remain unchanged; no PoC code is involved.


### Amendment 11.24 — Runner introduction, split preview and source — 2026-09-24

The owner requests an initial introduction tab containing only a brief explanation
of the runner and its use, without an iframe. All example titles remain in the
left navigation. Example panels keep their explanation above a horizontally split
area: preview iframe on the left and the integration-selected source code on the
right. The divider is adjustable. Syntax highlighting uses `hljs.highlightAuto`;
the owner explicitly withdrew the accidental `th_symbo` reference.

This supersedes the automatic catalogue opening in 11.22–11.23. A bounded shared
HTML splitter and code-highlighting view belong to the reusable browser runtime;
Source declares their content, the splitter keeps its position in a Bag, and the
renderer owns their lifecycle. Runner pages read their own example source on the
host and declare it as text; they do not add browser requests or event handlers.
This does not authorize an Inspector, general component registry, dependency-source
edits or publication.


### Amendment 11.25 — Remove catalogue from runner — 2026-09-24

The owner explicitly rejects the HTML catalogue as confusing. Remove it from the
runner navigation and host routes. The runner exposes only its introduction and
the twelve numbered examples. This supersedes 11.24's catalogue list entry; the
old specimen files remain historical material, not a served example.


### Amendment 11.26 — Compact runner and rendered README — 2026-09-24

The owner requests compact typography and spacing, each README rendered above
the preview/code panes, removal of redundant source/README links, and an opt-in
keyboard-navigation checkbox at the bottom of the sidebar. Shared tab behavior
owns the checkbox state in a Bag and Source attributes; keyboard navigation and
its sidebar focus decoration are initially disabled. A reusable Markdown view
renders host-provided README text, with sanitization, under renderer lifecycle
ownership. This bounded view is not application-local DOM construction. Theme
colors must follow the existing approved brand and application palette.


### Amendment 11.27 — Runner theme selector and logo — 2026-09-24

The owner adds the Gramlot logo above the example list and a light/dark selector
at its bottom. Shared theme behavior owns the selection in a Bag, projects it
to Source and applies the theme to the runner document and its same-origin example
iframes, including frames opened later. This is bounded presentation behavior
with renderer-owned listener cleanup; no application event wiring or persistence.


### Amendment 11.28 — Example categories and preview proportion — 2026-09-24

The owner requests a 65% preview / 35% source default and slightly smaller code
type. The sidebar groups the current examples below an HTML / SVG category.
Selecting the category opens its folder README as a Markdown-only tab, without
an iframe. Shared tab behavior explicitly supports category panels. Future
binding categories will use the same structure; no binding examples are added
in this increment.


### Amendment 11.29 — Static-directory runner export — 2026-09-24

The owner requests the complete examples runner standalone and explicitly selects
a static directory rather than a single offline HTML file. This authorizes a
bounded multi-page static export in the Minimal integration: a runner document,
one document/Worker per JavaScript example, and local theme/source/README/logo
assets. It supersedes the earlier exclusion of multi-page packaging only for
this directory profile. A plain HTTP file server is sufficient; no application
server, Node/Bun execution at runtime, database or file:// guarantee is implied.

Core keeps Worker/Page/main ownership and loads declared Page.css stylesheets
in standalone documents. Minimal owns bundling and HTML generation via HtmlBuilder.
Runner UI is shared by hosted and standalone configuration, with README/source
text supplied before bundling rather than filesystem access inside the Worker.
Do not strip Page.css, simulate Node APIs in the browser, precompute Page Source
or modify Builder/Bag dependencies. Connected Minimal adapter edits are within
this request; all publication restrictions remain in force.


### Amendment 11.30 — Direct local-file standalone directory — 2026-09-24

The owner corrects 11.29: selecting a directory did not mean accepting a server
requirement. The standalone export must open directly from its local index.html.
This supersedes the static-HTTP-only restriction. Minimal packages classic
bootstrap scripts containing bundled Worker text and starts Blob Workers, using
relative asset/page URLs rather than fetching Worker source or using file Workers.
Core standalone accepts an explicit export asset root for declared CSS resolution;
Page.css remains unchanged. Runner host configuration supplies its logo and frame
URLs without a second UI implementation.

File documents may have opaque origins. Shared core theme synchronization uses
a bounded parent/owned-frame postMessage protocol with sender-window checks and
light/dark values, for hosted and local-file execution alike. No application
event wiring, disabled browser security, dependency-source edits or protocol
fallback is authorized. Verify direct file URLs in the tested browsers and report
the actual evidence without claiming universal browser compatibility.


### Amendment 11.31 — Shared teaching sources and downstream integrations — 2026-09-24

**Superseded in part by 11.56:** the example pages, their READMEs and the gallery (heir of the runner) live in `gramlot-examples`; the core keeps theme and logo.

The owner confirms Gramlot as the single source of framework documentation,
teaching pages, example READMEs, runner, logo and theme. Integration repositories
consume this material through their Gramlot dependency and own only their
environment-specific adapters, configuration, launch instructions and commands.
Do not maintain copied teaching suites downstream. Generated package/export
assets are permitted outputs, not independent sources. Update the dependency
and restart or regenerate exports to receive upstream changes; no automatic
refresh of installed environments is implied. This refines section 7 and
supersedes any interpretation that teaching examples should be independently
maintained per integration. Uniform packaging/launch implementation remains
pending; documentation of this decision does not authorize publication or
claim rollout completion. Historical fixtures remain separate evidence.


### Amendment 11.32 — JavaScript server integration name — 2026-09-24

Owner renames gramlot-nodejs to gramlot-js-server to describe both Node.js and
Bun. The repository, development package and current consumer imports use the
new name; native and bun entry-point responsibilities are unchanged. This
supersedes the name in section 7 and earlier development integration records.
Historical published archives remain unchanged. No compatibility alias, source
push, package release or deployment is authorized by this rename.


### Amendment 11.33 — JSR ecosystem migration authorized — 2026-09-24

The owner explicitly authorizes publishing TYTX to JSR and then migrating the
remaining Genro JavaScript packages in dependency order to remove GitHub package
dependencies. This supersedes section 14's read-only restriction for Bag/Builder
only for JSR packaging, necessary compatibility corrections, verification and
consumer dependency updates. First-party dependencies remain unpinned. This is
not approval for unrelated architecture changes, source pushes or application
deployments. Validate actual JSR artifacts before migrating downstream consumers.


### Amendment 11.34 — JSR minimum versions — 2026-09-24

Owner approves an exception to section 12 for JSR dependencies: declare a tested
minimum version without an upper bound when the registry rejects unconstrained
wildcards. TYTX starts at >=0.15.1, excluding the defective 0.15.0 artifact.
Exact pins, upper caps and first-party lockfiles remain prohibited. Owner also
approves Node.js 22 as the minimum supported Node runtime for the JSR packages,
alongside Bun and modern browsers.


### Amendment 11.35 — Compatible JSR dependency ranges — 2026-09-24

Owner approves compatible caret ranges for dependencies distributed through JSR,
e.g. ^0.15.1 for TYTX. This supersedes section 12 and amendment 11.34's prohibition
of upper bounds only for these dependencies: the publisher rejects minimum-only
native specifiers. When a new dependency series falls outside the range, update
the range, run the consumer tests and publish a new consumer version. Exact pins
and first-party lockfiles remain prohibited. Other dependency policy is unchanged.


### Amendment 11.36 — Genro JSR cooldown exemption — 2026-09-24

Owner approves a persistent minimumDependencyAge policy with age P1D and
exclusions jsr:@genro/* and npm:@jsr/genro__* for present and future Genro JSR
packages. External dependencies retain the 24-hour cooldown. The npm pattern
is JSR's compatibility distribution, not authorization to publish on npmjs.com.
Publish only to JSR in this migration. Published-artifact verification remains
required before downstream adoption. This supersedes the pending authorization
and waiting requirement in GC-070-150/155; no global protection disablement.


### Amendment 11.37 — Standalone example download ownership — 2026-09-24

**Superseded in part by 11.56:** the example pages, their READMEs and the gallery (heir of the runner) live in `gramlot-examples`; the core keeps theme and logo.

**Superseded in part by 11.48:** `gramlot-minimal` is retired; the exporter and the
generated distribution belong to its heir `gramlot-serverless`.

The owner confirms that the ready-to-use standalone example ZIP belongs in
GitHub releases of gramlot-minimal, not core Gramlot releases. Gramlot remains
the sole maintained source of example pages, runner, READMEs, logo and theme.
Minimal owns the exporter and generated distribution, identifying the Gramlot
version used. Core documentation links to the Minimal download. This clarifies
section 7 and amendment 11.31; generated archives are not a separately maintained
example suite. The download is not yet published.


### Amendment 11.38 — Bounded live card removal example — 2026-09-24

The owner requests an × button on example cards to remove them using the browser
Builder/Source APIs, following the discussion of JavaScript-only actions. This
approves a short native onclick expression in both Python and JavaScript versions
of example 10. The action uses the existing browser Gramlot instance and labelled
Source path, calling SourceBag.popNode; only the renderer removes DOM nodes.
This narrowly supersedes section 3 and amendment 11.22's exclusion of application
DOM events for this demonstration. It does not authorize a general event/controller
API, Data binding, direct DOM manipulation, application listeners, timers, server
synchronization or a script-loading framework. No script import is needed for
this single expression. Hosted and standalone browser behavior must be verified.


### Amendment 11.39 — Richer live Source example with animation — 2026-09-24

Owner extends the live Source trial with a richer page and explicitly requests a
small setInterval animation. Example 13 uses paired Python/JavaScript declarations,
short native onclick actions for list creation/deletion/clear and text/SVG changes,
and a script that updates a circle's Source cx attribute every 50 ms. Browser
Builder.wrapSource creates elements; Source Bag/node APIs perform mutations.
The script registers clearInterval with renderer.onDispose on the animation
section; removing the section or disposing its page clears the timer. A microtask
lets the initial Source mount finish before registering cleanup. This extends
11.38's bounded exception to this example, including its script and timer. No
Data binding, general controller API, direct DOM updates, server synchronization
or relaxed standalone CSP is authorized. Hosted profiles are the verified target;
standalone inline-script restrictions remain a documented gap.


### Amendment 11.40 — Remove directory-export CSP — 2026-09-24

Owner explicitly requests removing the CSP introduced by the directory exporter:
the examples execute our own JavaScript. Minimal's generated directory documents
therefore omit that CSP meta tag. This supersedes the CSP-preservation wording in
11.39 and the pending CSP limitations in GC-070-210/215. Browser security settings
are unchanged. Standalone exposes its existing global Gramlot instance before
starting main, matching hosted bootstrap so inserted page scripts can access it.
Verify trusted inline actions, animation and cleanup from local files offline.


### Amendment 11.41 — Binding implementation requested — 2026-09-24

Following the legacy/PoC investigation, the owner requests a detailed plan and
Sol agents implementing the necessary binding work for 0.2.0. This opens core
implementation beyond the HTML/SVG-only scope of the 0.1.0 examples. SourceNode
context, relative/symbolic pointers, Data operations, dataFormula, dataController
and delayed execution belong together in this effort. GC-165 records execution
packages and gates. Preserve the existing public syntax decisions and owning-library
boundaries; unresolved transport, namespace and vocabulary differences are not
authorization to introduce alternate representations or aliases. Section 14's
Bag/Builder write restriction remains pending a specific binding scope extension.
No package publication, release or deployment is authorized by this instruction.


### Amendment 11.42 — Specialization versus upstream defects — 2026-09-24

Owner clarifies that Gramlot uses the Python and JavaScript Builder base classes
and is free to specialize them for its framework semantics. Differences from
GenroPy are not by themselves upstream defects or prerequisites for modifying
Builder/Bag. Implement Gramlot-specific behavior in its subclasses using the
existing public dependency APIs; this is the primary integration path, not a
compatibility workaround. Genuine dependency defects require a minimal executable
test and an issue in the owning repository. This clarifies sections 13–14 and
supersedes the blanket upstream-change gate in the initial GC-165 plan. Direct
dependency-source changes remain unauthorized for binding.


### Amendment 11.43 — Explicit confirmation of every decision — 2026-09-24

Owner instruction in the current review: "ogni decisione deve essere esplicitamente
confermata" (every decision must be explicitly confirmed). This strengthens section
1 and supersedes any interpretation that allows agents to turn proposals or
implementation choices into approved decisions without explicit owner confirmation.
Record the confirmed scope and its owner evidence; unresolved attribution remains
pending rather than being treated as approval merely because it appears here.
This rule does not retroactively approve or reject all earlier recorded decisions.

The owner's preceding clarification states that an assignment to create examples
authorizes work only on examples. If the frozen 0.1.0 framework cannot support a
requested example, report the missing capability and stop the affected work;
the request does not authorize framework changes or reopen the frozen release.
This clarifies sections 3 and 13: identifying a missing capability does not itself
authorize implementing it. In particular, do not infer approval for core components
from a request for runner behavior. Attribution of earlier runner/core decisions
requires review against explicit owner confirmation, not agent-written amendments
alone. No runtime change, release or publication is authorized by this rule.

### Amendment 11.44 — Remove runner-specific behavior from core — 2026-09-24

**Superseded in part by 11.56:** the example pages, their READMEs and the gallery (heir of the runner) live in `gramlot-examples`; the core keeps theme and logo.

Owner explicitly directs removal of the core changes introduced for the current
runner, retaining their implementation inside the provisional runner where possible.
The runner will simplify when web components become available; this does not
approve a web-component API or authorize implementing those future components now.
Owner confirmation is the current task message following the reopening provenance
check (GC-070-260): remove those changes and keep the implementation in the runner.

Supersedes the core placement of runner tabs, splitter, highlighting, Markdown,
keyboard navigation and theme synchronization in amendments 11.23–11.28 and the
core placement of the frame-theme bridge in 11.30. Preserve historical records as
evidence, not approval for continued core ownership. The bounded exception to
section 3 permits these existing provisional browser behaviors, listeners and
sanitized text views in `examples/00-runner`, including runner-owned launch wrappers
for its frames. Keep HTML authoring in Gramlot Source and retain Bag state, Source
updates and existing lifecycle APIs. The owner additionally confirms using ordinary HTML `id` attributes to connect
runner behavior or embedded events. Use those IDs instead of introducing special
framework markers. This is not a general application-authoring exception or a new
marker/component contract in the framework.

If a behavior cannot be retained there with existing capabilities, report the gap
and stop that affected change rather than adding framework support. Preserve the
separately requested binding work and unrelated source changes. No dependency-source
edit, package publication or deployment is authorized. Future general components
require their own explicitly confirmed design.


### Amendment 11.45 — Standalone startup belongs in Minimal — 2026-09-24

**Superseded in part by 11.46:** Worker integration also moves to Minimal; the
proposal to export WorkerTransport from core was not approved.
**Superseded in part by 11.48:** `gramlot-minimal` is retired; standalone startup
belongs to its heir `gramlot-serverless`.

Owner corrects the proposed destination of standalone integration support:
“più che nel runner, nel gramlot minimal” (current task, 2026-09-24).
The approved destination for stylesheet loading, export asset-root resolution and
making the app available during standalone startup is `gramlot-minimal`, rather
than the example runner or Gramlot core. This authorizes bounded connected adapter
work in Minimal under section 14 and refines amendment 11.44. It supersedes the
core placement of these additions in amendments 11.29, 11.30 and 11.40.

Core retains Source, rendering, Host/Page execution and Worker communication;
Minimal orchestrates standalone startup using core capabilities, without copying
or replacing the runtime. Runner UI behavior remains in the example runner.
The current core does not export WorkerTransport. Exposing that existing class
is a proposal requiring separate owner confirmation, not an approval implied by
this ownership decision. Implementation of this relocation remains pending that
contract decision. No publication, deployment or dependency-source edit is approved.


### Amendment 11.46 — Standalone Worker integration belongs in Minimal — 2026-09-24

**Superseded in part by 11.48:** `gramlot-minimal` is retired; Worker messaging,
WorkerHost and standalone mount belong to its heir `gramlot-serverless`.

Owner resolves the proposal left open by 11.45: “quindi a tutti gli effetti è il
server dello standalone e nello standalone deve stare”, followed by the explicit
instruction to perform the work (current task, 2026-09-24). Inspection finds no
operational consumer of WorkerTransport other than standalone mount. Hypothetical
future reuse does not justify retaining it in core.

Move WorkerTransport, its WorkerHost counterpart and standalone mount into
gramlot-minimal. Minimal owns Worker messaging, request correlation, termination,
startup and CSS/export asset handling. Shared Host/Page execution, Source, Data and
rendering stay in core. The neutral Host is exposed through a browser-safe `/host`
entry so Minimal consumes the existing execution class without Node filesystem
imports. No replacement runtime or duplicated page execution is introduced.

This supersedes section 7, the 2026-09-21 standalone packaging ownership, and
amendments 11.29, 11.30, 11.40 and 11.45 where inconsistent. The proposal to expose
WorkerTransport from core is withdrawn. Remove the development core standalone
and Worker-specific entries; Minimal provides its own `/standalone` and
`/worker-host` entries. Published 0.1.0 artifacts are unchanged. The new development
integration requires the matching development core; no compatibility alias is
introduced. This is bounded connected Minimal work, not a general framework
reopening. Runner-local UI ownership from 11.44 remains unchanged.


### Amendment 11.47 — HTML/SVG binding 0.2.0 contract — 2026-09-25

**Superseded in part by 11.48:** items 2, 5, 7, 8, 9, 10 and 11 as listed there;
**superseded in part by 11.49:** item 1; **clarified by 11.64:** item 2's
recursive Bag population; the text below stays as history.

Owner confirms the unified plan's section 2 decisions and section 3 proposals
“per ora” (for now), and explicitly authorizes S00 transcription through the S00 brief, kept outside the
repository, and the owner's instruction to execute S00.
The retrievable evidence and source hashes are recorded in
[GC-210 §005](internal/210-binding-contract.md#gc-210-005).
[GC-210 §§010–015](internal/210-binding-contract.md#gc-210-010) are the paired
per-decision register: owner/date, concrete scope, superseded proposal, phase and
required test. This amendment incorporates those tables as the 0.2.0 contract;
it does not claim runtime implementation or acceptance of the S00 transcription.

1. Data: one stable outer root with main containing the document Bag, shared by
   Gramlot and Builder; authored paths omit main. Gramlot owns one subscription
   and routing. Source carries initial values, without a second Data envelope.
2. Canonical declarations: `dataSetter(destination_path, value=None, **attr)`,
   `dataFormula(result_path, formula=None, func=None, **params)`,
   `dataController(script=None, func=None, **params)`. Named func and inline
   formula/script are mutually exclusive. No legacy dispatch or data alias;
   data remains HTML5. This supersedes `.data(path, value)`, setter destination
   and formula destination. Destination/result paths reject ?attr. `_path`
   fields contain bare paths; strip an authored pointer prefix with one warning.
   Variable datapath follows its Data value and rebinds the branch, through
   `GramlotBuilderBagNode.absDatapath` (item 10).
   Authoring dictionaries/plain objects use Bag(value); lists stay lists and JSON
   strings stay strings. These are bounded confirmed conversions, not general fallbacks.
3. A2 installs every setter of the initial/inserted branch before DOM in document
   order, superseding per-level installation. R1: non-null writes; existing null
   declaration keeps value and applies attributes; missing null creates a node.
   This supersedes null-overwrite and legacy attribute loss, not runtime setData.
   Defaults follow setters; only null/missing are empty. attr_* follows the legacy
   rule: after the node's own defaults, only on the existing Data node of the
   control's value/src (correcting the earlier P15 clause). No duplicate warning.
4. Boolean checkbox/radio use value pointers, radio also group; this supersedes
   checked='^x'. visible=false sets visibility hidden; hidden stays native; live
   defaults false. Freeze suspends structural rebuilding only; existing Data
   reactions continue, semantic removal cleanup is immediate, rebuild/thaw never
   reinstall. Keep the earlier separately recorded freeze decision unchanged.
5. Named logic is primary; inline compilation only in the page runtime, never
   Python/JS Host, WorkerHost or DevTools. This is a bounded §13 exception.
   Both forms use Source-node methods; no Gramlot operations layer. SET, GET,
   setRelativeData and getRelativeData are Builder's; silent PUT, router-marked
   FIRE and FIRE_AFTER come from GramlotBuilderBagNode (item 10).
   Legacy macros become a deprecated regex compatibility preprocessor with one
   warning, superseding macro-only inline writes. FIRE_AFTER defaults to 10 ms
   with explicit delay; its timer is tracked on the NodeBinding and cancelled at close.
6. Nested button controller is ordinary reactive logic plus click (B7), with
   button-prefixed counter/modifiers. One click mechanism; connect_onclick follows.
   R3 remains provisional: implicit type=button only for Gramlot-enabled buttons,
   explicit type preserved, stopPropagation, no preventDefault; plain buttons
   native. S12 must report form/keyboard/parent/native-listener effects to owner.
7. Both Page languages use css_requires/js_requires. All hierarchical JS levels
   register generic-to-specific, last wins; CSS cascades; public same-name companion
   last. Supersedes Page.css, camelCase and legacy first-JS-only selection. Parsing
   trims comma-separated names, ignores empty/duplicate entries, allows valid slash
   segments and rejects colon/traversal/extensions. File or same-name-folder pages
   are explicitly allowed (§13 exception), both together error; supersedes folder-only.
   Logic groups are per instance/resource, this.page accesses page, no static holder
   or page mixin. Nonce differs from page_id; standalone hashes final bytes.
8. Source/DOM lookup uses getBaseSourceNode/getDomNode on GramlotHtmlRenderer and Gramlot;
   no added object properties. NodeBinding owns semantic lifetime separately from
   DOM, in a BindingRuntime Map keyed by the actual node (P17, see item 10). FIFO semantics precede freeze filtering;
   complete builds before queued mutations, ignore changes to currently building
   nodes. Anti-echo suppresses only redundant origin value, never other attributes
   or providers. remoteSource follows semantic lifetime, latest request wins.
9. All remaining P1–P25 rules, exclusions and exact startup/routing/provider/resource
   sequences are as registered in GC-210. Explicit errors cover unsupported
   server/shared/remote Data, subscriptions, PUBLISH and ask declarations, not
   same-named keys in user Data. Q2 cycles, Q3 CSP profiles, Q4 connected writes
   and Q5 native conversions remain open at their phases; no new decision implied.
10. Owner rule, 2026-09-25: no upstream fixes for Gramlot; missing Builder/Bag
    behavior goes into GramlotBuilderBag/GramlotBuilderBagNode. The earlier planned
    genro-builders/genro-bag fixes are withdrawn. `js/src/builder/source.js` (S01)
    holds `GramlotBuilderBag extends SourceBag`, whose nodeClass returns
    `GramlotBuilderBagNode extends SourceBagNode`, with silent PUT, FIRE marked for
    the router, FIRE_AFTER with a NodeBinding-tracked timer and absDatapath with
    variable datapath and symbolic ?attr. S01 proves every browser path produces
    these classes, without prototype mutation or Builder/Bag changes. Owner rule,
    2026-09-26 (symmetry): Python has empty counterparts, `GramlotBuilderBagNode(
    SourceBagNode)` and `GramlotBuilderBag(SourceBag)` with `_node_class`, to be used by
    the Python GramlotBuilder for the Source; runtime methods stay in JS. This supersedes
    "Python needs no counterpart". S04 and S08 wait for no external release. S01 measures the
    Bag.fromTytx null-attribute loss; any solution needs owner approval and goes into
    these classes. This supersedes the P17 wording "no SourceBagNode subclass".
11. Owner rule, 2026-09-25: Gramlot reuses Builder by inheritance and never
    re-implements it. The live renderer becomes `GramlotHtmlRenderer extends
    HtmlRenderer` (renamed from `GramlotRenderer extends RendererBase`) with its DOM
    renderedItem, and `GramlotSvgRenderer extends SvgRenderer` serves SvgBuilder
    nodes. Builder's inherited adaptAttrs brings the legacy style shortcuts into 0.2.0;
    Gramlot adds `_meta` removal, null style drop, data_/aria_/xmlns_ names and the
    legacy noConvertStyle attributes. HtmlElement keeps DOM application only. Phase
    S03bis, before S04. This supersedes the P6 exclusion of color/font_size/_class
    shortcuts. Owner rule, 2026-09-26: asymmetries between Python and JS are errors.
    The Python GramlotBuilder may render static HTML/SVG through Python
    GramlotHtmlRenderer/GramlotSvgRenderer with the same naming rule, delivered in
    S03bis; authoring stays inert. A render option adds `<!doctype html>` and `<html>`
    when missing. This supersedes "Python describes Source without rendering it".

This supersedes obsolete authoring/ownership/initialization gates in GC-155–175 and
PORT-0005; preserve their dated evidence and legacy assertions. GC-210 replaces
GC-165 for 0.2.0 execution. Each later phase still needs owner authorization.
S00 is documentation/baseline work only. No runtime, dependency-source edit,
connected-repository migration, push, publication or deployment is authorized here.


### Amendment 11.48 — 0.2.0 scope, minimal Host contract and plan revisions 7–10 — 2026-09-28

**Superseded in part by 11.57:** the resource host of items 1 and 4 is genro-kajenn, part of
Genro, not `gramlot-kajenn`; the heirs of item 5 are archived (`gramlot-py-server` and
`@gramlot/gramlot-serverless` hold their adapters).

Owner decisions of 2026-09-26 and 2026-09-28, recorded in the owner-decision register
kept outside this repository (`analisi-claude/binding-legacy-analisi.md`), and
transcribed in the unified plan, revisions 7–10. Owner instruction R03 (2026-09-28):
the new decisions enter the authoritative documents before S06, in a documents-only
phase S00bis. The retrievable evidence and source hashes are recorded in
[GC-210 §005](internal/210-binding-contract.md#gc-210-005); the per-decision register
is [GC-210 §§010–018](internal/210-binding-contract.md#gc-210-010). "Register" below
names the section of the owner-decision register. This amendment records decisions;
it claims no runtime implementation and no owner acceptance of this transcription.

1. Scope. Register: "Perimetro della 0.2.0 (owner, 2026-09-28) — DECISIONE DI
   RIFERIMENTO" and "Perimetro: Gramlot libreria JS, adapter minimi", 2026-09-28.
   Gramlot is primarily a JavaScript library; server and database adapters are
   optional. 0.2.0 contains only what holds for every adapter. The Gramlot folder with
   `pages`/`resources`, `_resources` levels, `resource_dirs`, `/<page>/_rsrc/<name>`,
   `resolve_rsrc`, `ResourceNotFound`, the reserved names `config`/`packages`,
   application packages, `mainpackage` and config belong to gramlot-kajenn after
   0.2.0. The S06 register entries of 2026-09-26 remain theory for gramlot-kajenn.
   Supersedes, for the core, the hierarchical resource levels of 11.47 item 7.
2. Minimal Host contract. Register: same sections; S06 names, 2026-09-26. Python and
   JavaScript Host: `resolve_page`/`resolvePage` returns the Page class;
   `resolve_resources`/`resolveResources` returns ready URLs
   `{css: [url], js: [{url, group}]}`, in load order, without mount prefix. The core
   never searches files. Server method names follow each language's convention; the
   page vocabulary (`css_requires`, `js_requires`) is identical. Every page opening
   takes an optional mount prefix (default `""`), whose source the adapter chooses.
   The prefix is added once, only to root-relative URLs (`/…`, not `//…`): CSS links,
   JS module URLs, runtime, main, source and close; relative and absolute URLs stay as
   written, as in HTML (Q12.1, D8). The nonce is separate from page_id and new at each
   opening; standalone hashes final bytes. A repeated URL loads once, in its last
   position. The same JS URL with two different groups is an error in the core, before
   any import, in Python and JavaScript (C03).
3. Minimal FileHost. Register: perimeter section, 2026-09-28; S06 companion entries,
   2026-09-26. `FileHost(pages_dir)`/`new FileHost(pagesDir)` takes one argument, the
   pages folder. For page path `foo` the file page `foo.py`/`foo.js` is tried first,
   then the folder `foo/foo.*`; if both exist the file wins, without error. Same-name
   files beside the file page or in the folder: `foo.css` (CSS), `foo_aux.js`
   (auxiliary JS module exporting `Logic`, group null), `foo.md` (README). The `_aux`
   suffix is reserved: a `*_aux.js` file is never a page and no page is named `*_aux`.
   Page path segments use letters, digits, `_` and `-`. A symlink is rejected only when
   its real path leaves the pages folder. No resource levels. Load order: `Page.css` URLs
   as written, then the companions. Supersedes 11.47 item 7 "both together error", the
   companion `foo.js`, the revision 6 §13 exception for one file exporting both Page and
   Logic, and the Gramlot-folder argument of FileHost (S06 decision C, 2026-09-26).
4. `Page.css` and requires. Register: "Revisione 8 del piano — decisioni sui rilievi
   di Astra", Q10, 2026-09-28. `Page.css` is DOM syntax, a list of URLs as in
   `<link href>`, and stays in the core for every adapter. `css_requires` and
   `js_requires` remain Page attributes in Python and JavaScript (P23), one
   comma-separated string (P13), interpreted by a Host with a resource system
   (gramlot-kajenn). The core offers the common parser `parse_requires`/`parseRequires`,
   with one explicit Unicode White_Space set (U+FEFF excluded) in both languages, and
   `InvalidResourceName`. The minimal FileHost raises an error for any name in
   `css_requires`/`js_requires`. Supersedes, for the core, "Supersedes Page.css" of
   11.47 item 7 and the 2026-09-25 rule that css_requires replaces Page.css; both still
   hold for gramlot-kajenn.
5. `gramlot-minimal` retired. Register: "gramlot-minimal da dividere", 2026-09-26, and
   "gramlot-minimal morto", 2026-09-28. `gramlot-minimal` is dead. Its heirs are
   `gramlot-serverless` (browser/Worker standalone) and `gramlot-uvicorn` (ASGI
   adapter served by Uvicorn). The core dependency was removed in `61f2c9b`.
   `gramlot-kajenn` depends only on Kajenn besides the core. Supersedes the
   `gramlot-minimal` destination of 11.45 and 11.46: standalone startup, Worker
   messaging, WorkerHost and standalone mount belong to `gramlot-serverless`.
6. Data declarations. Register: "S01 chiusa con debito", 2026-09-28, and revision 8
   section (R17, Q7). `data` is forbidden (P19): any `data(...)` call raises an error
   naming `dataSetter` and `html_data`; the HTML5 `<data>` element is written
   `html_data(...)`, in Python and JavaScript. `dataSetter` is literal: `value` and
   attributes are written as authored, without pointer resolution, `==` expression or
   template; a computed value uses `dataFormula`. A null attribute in a `dataSetter`
   counts as omitted (R17). A relative variable datapath `datapath='^.foo'` reads
   `.foo` in the context of the node's parent, and the value read acts as if written
   in place of the pointer; an absolute or symbolic value acts as an absolute or
   symbolic datapath. An empty variable datapath gives a null path (Q7): reads
   (projection, GET, provider arguments) give null; no registration on the null path;
   defaults and setters are skipped; writes (SET, PUT, FIRE, user input) raise
   "write on a null path" with node and attribute. The check lives in
   `getRelativeData`/`setRelativeData` and `PUT` of `GramlotBuilderBagNode`.
   The Gramlot renderers, live and static, Python and JavaScript, set data-elements
   aside before `runtime_values`/`runtimeValues`, so a literal `dataSetter` such as
   `value='^.literal'` renders without resolution or error (R08, plan revision 10).
   Supersedes "data remains HTML5" of 11.47 item 2 and the P19 condition.
7. Template `${name}`. Register: "S01 chiusa con debito" and revision 8 section, Q6,
   2026-09-28. On visual elements, identical in Python and JavaScript: `${name}` is the
   attribute `name` of the same node after pointer resolution; it is computed at
   rendering and follows Data changes; the parameter does not reach the DOM; `\${`
   stays text; a missing name raises "Unknown template parameter 'name'". Attributes
   only, never the node value; not on data-elements; `${…}` in dataFormula and
   dataController scripts is JavaScript and passes unchanged. genro-builders 0.26.0
   aligns Python with genro-builders-js.
8. Source class and wire. Register: "Prova 11 — classe delle Bag nel wire" (2026-09-26)
   and "Prova 11 — chiusura" (2026-09-28). The builder declares the Source class, as
   legacy `domSrcFactory`: `_source_class`/`static _sourceClass = GramlotBuilderBag`;
   the Source declares the node class. The TYTX suffix stays the type (`::X`). `__cls`
   names the class on a branch row only when it differs from the parent, and on a root
   payload; only the payload decides the root class; an unknown name is an error;
   `__cls` is reserved; names are the real class names. The `SOURCE` suffix is gone.
   Python `GramlotBuilderBagNode` redefines `pointer_type`, as JavaScript
   `pointerType`, so a value starting with `==` is not a pointer (Q13); it is not a
   runtime method.
9. Writes. Register: revision 8 section, Q8, Q9, R13, 2026-09-28; plan revision 9, D4.
   FIRE always fires, also with an equal value: `GramlotBuilderBagNode.FIRE` resets
   the value silently, then writes with fired; `FIRE(path, null)` becomes
   `FIRE(path, true)`; the reset is guaranteed in finally (P12, R10). No FIRE mark:
   the Data event carries `fired`, as legacy, and the router reads `event.fired`.
   This needs genro-bag 0.27.0, genro-bag-js 0.10.0 and genro-builders-js 0.3.1,
   published on 2026-09-28; the declared constraints rise in S08. Silent PUT means
   Gramlot does not react; autocreate `ins` events of missing branches reach the
   router, which discards them, without suppression (R13). Supersedes the
   router-marked FIRE of 11.47 items 5 and 10, the unchanged inherited GET/SET of item
   10, and "S04 and S08 wait for no external release" of item 10.
10. Routing. Register: revision 8 section, R06 and R15, 2026-09-28. `#<node_id>` is
    translated in `absDatapath` through a `node_id → node` map on the Gramlot
    instance; a registration uses the path translated when it is made. One delivery
    per registration: two attributes of one node hit by one event give two calls, as
    legacy.
11. Attribute evaluation, `==` and `mask`. Register: revision 8 section, Q11.2, `mask`,
    and the `==` template-chain decision, 2026-09-28. Order: `pointerType` excludes
    `==`; Builder `runtimeValues` resolves `^`/`=` and templates; Gramlot computes `==`
    with the other resolved attributes, excluding other `==`; `mask`; projection. An
    argument of `==` is the `runtimeValues` result of that attribute; an attribute
    consumed by a template, absent from that result, is the pointer resolved from the
    Source. A `==` using a consumed attribute that is itself a template raises an error
    naming both attributes; a template using an `==` attribute raises an error. `mask`
    applies to the node text only, as legacy `gnrlang.js:1130-1139` (`%s` replaced; no
    mask on an empty formatted value), in the live and static renderers, Python and
    JavaScript. `_if`/`_else` are inline only, as legacy; with `func=` they do not
    exist (Q11.1). Supersedes the `mask` exclusion of GC-210 §030.
12. Renderer chain. Register: "Render a stringa in JS", 2026-09-28.
    `GramlotHtmlRenderer extends HtmlRenderer` renders strings, same name as the Python
    class, new file `gramlot-html-renderer.js`; `GramlotRenderer extends
    GramlotHtmlRenderer` is the live DOM renderer and keeps its name and file.
    `getBaseSourceNode`/`getDomNode` live on `GramlotRenderer` and `Gramlot`.
    Supersedes 11.47 item 8 (lookup on `GramlotHtmlRenderer`) and the rename of item 11.
13. Native controls. Register: revision 8 section, C04.1, C04.2 and Q5, 2026-09-28.
    An attribute change the element cannot apply rebuilds the element, with the
    NodeBinding kept (`type`, `multiple`, `group`); `live` changes only the write
    timing. A `true` written by code on a radio of a group writes `false` on the other
    buttons of the group, with the same code as the click. The Q5 conversion matrix of
    GC-210 §060 is confirmed.
14. Open questions closed. Register: revision 8 section, 2026-09-28. Q2: provider
    cycles as legacy, no limit, loops stop on equal values; reviewed after 0.2.0. Q3:
    the application chooses and sends the CSP through the adapter; Gramlot adds nonce
    and hash; strict profile (nonce, no `'unsafe-eval'`, named logic only) and
    permissive profile (`'unsafe-eval'`, inline active); inline under the strict
    profile raises a clear error with node and attribute. Q4: all seven adapters are in
    0.2.0 (`gramlot-uvicorn`, `gramlot-serverless`, `gramlot-js-server`,
    `gramlot-django`, `gramlot-fastapi`, `gramlot-flask`, `gramlot-kajenn` with the
    minimal contract only), authorized per delivery: each repository is worked in its
    own chat with its own brief, and the owner authorizes it there when that delivery
    starts; no repository is authorized by this amendment. R02: S06 has a linked
    delivery in `gramlot-uvicorn` and closes only after it. Q12.2: `PageBootstrap.run`
    checks the Logic rules after the imports and before `new Gramlot(config)`. D9: from
    S07 the CSS links are emitted by `PageBootstrap`.
15. General rule. Register: revision 8 section, 2026-09-28: when in doubt, follow the
    legacy behavior, because it is field-tested.

Explicit supersessions, with the superseded text kept as history: 11.47 item 2 (data
remains HTML5) by item 6; item 5 (router-marked FIRE) by item 9; item 7 (hierarchical
JS levels, Page.css replaced, companion, both page forms together an error) by items
1–4; item 8 by item 12; item 9 (Q2–Q5 open) by items 13–14; item 10 (FIRE marked for
the router, inherited GET/SET unchanged, no external release, empty Python classes)
by items 6, 8 and 9; item 11 (renderer rename) by item 12; 11.45 and 11.46, for the
assignment of standalone and Worker integration to `gramlot-minimal`, by item 5.
Decision checklist transcribed: R02, R03, R06, R13, R15, R17, C03, C04.1, C04.2,
Q2–Q13, `mask`, renderer chain, "when in doubt, follow legacy". Each later phase
still needs its own owner authorization. No runtime, dependency-source edit,
connected-repository migration, push, publication or deployment is authorized here.


### Amendment 11.49 — Builder owns the outer Data root — 2026-09-29

Owner decision of 2026-09-29 (unified plan, revision 11; genro-builders#37 decision
comment, genro-builders-js#11), released in genro-builders 0.27.0 and
genro-builders-js 0.4.0. The per-decision register is
[GC-210 §010](internal/210-binding-contract.md#gc-210-010). This amendment records a
decision; it claims no runtime implementation and no owner acceptance.

1. Data root. Builder owns the outer Data root: the private wrapper `_dataroot`
   holds the content node `_root_`, whose value is the document Data Bag, in the same
   shape as the Source (`_sourceroot` → `_root_`). `gramlot.data === builder.data`
   (the content Bag). Authored paths never contain `_root_`. Builder makes no Data
   subscription and never replaces the content; sub-builders share the content and
   the wrapper.
2. Subscription. Gramlot owns one Data subscription, on Builder's wrapper, and the
   routing. `BindingRuntime.attach()` only subscribes: it creates no root and no
   `main` node. `BindingRuntime.root` reads the wrapper through the public getter
   `builder.data.parent`. The line `this.data.setItem('main', new Bag())` of
   `Gramlot` is removed. The router strips the first path segment `_root_`.

Explicit supersession, with the superseded text kept as history: 11.47 item 1 (one
stable outer root with `main`, built by Gramlot) by items 1–2.


### Amendment 11.50 — The standalone exporter joins gramlot-js-server — 2026-10-01

Owner decisions of 2026-10-01, to reduce the number of downstream repositories:
"va bene js server in effetti il worker è uj server"; on the names, "accetto il tuo
suggerimento" (two packages, `server` and `browser`, without the `native` prefix).

1. Repository. `gramlot-serverless` joins `gramlot-js-server` with its history
   (`git subtree`) and is archived after the merge on `main`.
2. Packages. `gramlot-js-server` is an npm workspace with two packages:
   `@gramlot/gramlot-js-server` in `server/` (Node.js and Bun host adapter, entry
   points `/node` and `/bun`, function `startServer`) and `@gramlot/gramlot-browser`
   in `browser/` (single-HTML and static-directory exporter, standalone Worker
   integration and startup, command `gramlot-browser`).
3. Ownership. What 11.46 and 11.48 item 5 assign to `gramlot-serverless` belongs to
   `@gramlot/gramlot-browser`, unchanged in scope.
4. Names. The `native` prefix of the 0.1.0 profile leaves the JavaScript server
   adapter (`/native`, `startNativeServer`). `@gramlot/serverless`,
   `gramlot-serverless` and `/native` are not compatibility aliases.

The §7 table and the §14 naming clarification are updated; dated decisions keep
their original names as history.

### Amendment 11.51 — The native label is removed — 2026-10-02

Owner decision of 2026-10-02: the label "native HTML" "è completamente fuorviante".

1. Meaning. As the name of the 0.1.0 profile, "native" recorded only that the first
   milestone (GC-088, 2026-09-19) planned no web components and no recipes. It has no
   technical meaning.
2. Rule. "native" names no release, profile, milestone, adapter, module, API or pages.
   It keeps the technical meanings listed in
   [GC-005 §030](005-documentation-policy.md#gc-005-030).
3. Renames. `docs/internal/088-native-html-plan.md` → `088-0-1-0-plan.md`,
   `089-native-html-handoff.md` → `089-0-1-0-handoff.md`,
   `110-native-html-readiness.md` → `110-0-1-0-readiness.md`,
   `ports/PORT-0001-native-html/` → `ports/PORT-0001-0-1-0/`,
   `ports/PORT-0004-native-html-delivery/` → `ports/PORT-0004-0-1-0-delivery/`, with
   their mirrors; document IDs and anchors are unchanged. `js/tests/native-html.test.js`
   → `source-contract.test.js`, `tests/test_native_html.py` → `test_source_host.py`,
   `scripts/verify_native_html_browser.mjs` → `verify_page_browser.mjs`.
4. History. Dated decisions and records keep their text and carry a naming note.
   Published artifacts keep their names (`gramlot-native-0.1.0.zip`,
   `gramlot-native-html-0.2.0.tgz`).
5. Other repositories. The Python adapter names leave with gramlot-py-server; the
   example pages change with their move to gramlot-examples.

### Amendment 11.52 — The standalone exporter becomes @gramlot/gramlot-serverless; theme and logo in every package — 2026-10-02

Owner decisions of 2026-10-02: on the name, "gramlot-serverless forse è il piu
semplice" ("browser" reads as the package for the interface, while every Gramlot page
uses the browser; what sets the package apart is that nothing runs on a server); on
the timing, "forse di anticiparlo così chiudiamo tutta la parte js"; the core 0.2.2
carries the theme and the logo files in the npm and PyPI packages, as JSR does.

1. Name. The exporter of 11.50 item 2 is `@gramlot/gramlot-serverless`, in
   `serverless/` of `gramlot-js-server`, command `gramlot-serverless`, from
   gramlot-js-server 0.2.2. Scope unchanged (11.50 item 3). The name of 11.50 is not a
   compatibility alias; it was removed from npm.
2. Packages. The npm, PyPI and JSR packages of the core carry the same theme and logo
   files: `themes/` and, of `assets/branding/`, the four stable entry points and
   `svg/` (paths in [GC-090 §023](public/090-classes-and-hosts.md#gc-090-023)). The
   sources stay at the repository root; the rest of the identity kit is not packaged.
3. History. Dated decisions and records keep the name of 11.50.

The §7 table, the §7 heirs paragraph and the §14 naming clarification are updated.

### Amendment 11.53 — Inline code is activated by the received Source; the single file allows 'unsafe-eval' — 2026-10-03

Owner decisions of 2026-10-03: inline code stays and is available everywhere, also in
the file without a server: "credo sia necessario accettare unsafe e fare il possibile
per prevenire"; the code is activated in one place only, the decoding of the Source, in
the Gramlot Source classes, with no new wire type; connections of the single file stay
open until the CSP grammar arrives.

1. Activation. Inline code runs only as received with the Source: `main`, a remote
   Source, or a `GramlotBuilderBag` given to `startSource`. `Gramlot.prepareSource`
   activates it in `GramlotBuilderBag`/`GramlotBuilderBagNode`; Builder, Bag and TYTX
   are not modified. A code text written later in the Source, or arrived through Data
   or RPC, is an error naming node and attribute, never run. A code attribute holding
   a `^`/`=` pointer is an error at reception. This narrows item 5 of 11.48 (inline
   compilation only in the page runtime): the runtime compiles only activated text.
2. Browser-run attributes. The Python and JavaScript renderers refuse attributes with
   the form of a native event handler (`on` followed by at least one character) and
   `javascript:` URLs in `href`, `src`, `formaction` and `xlink:href`, written or
   resolved from Data. `connect_on<event>` is the event mechanism.
3. Single file. The CSP of the `@gramlot/gramlot-serverless` file is
   `script-src '<sha256>' 'unsafe-eval' blob:` without `'unsafe-inline'`, and
   `connect-src *`, from gramlot-js-server 0.2.3. This supersedes, for the export, the
   statement of 11.48 item 14 (Q3) that only the permissive server profile runs inline
   code. The server profiles of Q3 are unchanged.
4. Python. Python compiles no inline code and has no activation: a Python Source
   carries its code attributes as plain strings, activated by the page on reception.
   The asymmetry has a technical reason: Python does not run JavaScript.

Rules: [GC-090 §035](public/090-classes-and-hosts.md#gc-090-035),
[GC-095 §065](public/097-data-binding.md#gc-095-065). Record: GC-070 §660.

### Amendment 11.54 — An iframe srcdoc from Data is sandboxed — 2026-10-03

Owner decision of 2026-10-03 ("ok"): an `iframe` whose `srcdoc` comes from Data gets
`sandbox=""`; the author's `sandbox` is kept; a literal `srcdoc` gets none. Rejected: a
`srcdoc` accepted only as a literal, which removes the HTML preview, and sanitizing with
DOMPurify, a runtime dependency with rules to maintain. This extends item 2 of 11.53
(browser-run attributes): a `srcdoc` is a whole document whose scripts the browser
runs, and the `on*`/`javascript:` refusal does not reach them.

1. Rule. The Python and JavaScript renderers add `sandbox=""` to an `iframe` whose
   `srcdoc` is declared as a `^`/`=` pointer, a `==` expression or a `${…}` template
   reading a pointer, or whose node value is a pointer, since Builder applies the
   `_wdg` of that datum over a literal `srcdoc`. The declaration decides, not the
   value, so the iframe has its `sandbox` before `srcdoc` has one.
2. Author. A `sandbox` declared in the Source, with any value, is kept as declared and
   turns the rule off; a literal `srcdoc` gets no `sandbox`.
3. Order. The live element writes `sandbox` before every other attribute, because the
   browser reads `sandbox` when `src` or `srcdoc` starts a navigation.
4. Examples 10 and 13. Amendments 11.38 and 11.39 approved a native `onclick` in
   examples 10 (card removal) and 13 (live Source playground); since 11.53 the
   renderers refuse it. Both examples, Python and JavaScript, pass to
   `connect_onclick` with the same text and the same behavior through Gramlot. The
   core CI runs their browser checks (`verify_live_cards.mjs`,
   `verify_live_playground.mjs`) on the runner.

Rules: [GC-090 §035](public/090-classes-and-hosts.md#gc-090-035),
[GC-095 §065](public/097-data-binding.md#gc-095-065). Record: GC-070 §665.

### Amendment 11.55 — One page module with Page and Logic; gramlot.inout — 2026-10-03

**Superseded in part by 11.86:** `Logic` is optional; a logic module without it has no
logic methods, and the browser no longer rejects it (item 1).

Owner decisions of 2026-10-03, in the coordinating chat and in the execution of brief 1:
a JavaScript page is one module that exports `Page` and `Logic` ("io farei lo skeleton con
2 classi nella new"); beside a Python page the logic module is `foo.js`, not `foo_aux.js`
("non index_aux.js ma solo index.js in python perché non c'è ambiguità"); `foo_aux.js`
stays admitted; the core import is resolved in the browser by an import map ("ok" to the
phase A proposal); both logic modules together are an error ("ok"); the data functions
live in `gramlot.inout` ("sendMail", "post troppo generico, sendHttp", reload "solo
interno"), part of the browser runtime for Python and JavaScript pages alike (owner
correction of 2026-10-03). Rejected: a bundle built by the server for each page module,
which needs esbuild (Node) in a Python host and sends a second copy of the core to the
browser.

1. Page logic of `FileHost`. JavaScript: the `Logic` export of the page module `foo.js`
   is the page logic (group null), else `foo_aux.js`; a module that exports `Logic` with
   `foo_aux.js` beside it raises an `Error`. Python: `foo.js` beside `foo.py` is the
   logic module, whose `Logic` export is the logic and whose `Page` export (the
   JavaScript version of the same page) stays unused; else `foo_aux.js`; both raise
   `ValueError`. Python cannot read the exports of `foo.js`, so beside a Python page it
   exports `Logic`: the browser rejects a module without it, naming the file. The page
   module reaches the browser, so its imports resolve there too; a `Page` with
   server-only imports keeps its logic in `foo_aux.js`. The `_aux` suffix stays
   reserved.
2. Import map. The bootstrap HTML of both hosts carries, before the bootstrap script,
   `<script type="importmap">` with the bootstrap nonce, mapping
   `@gramlot/gramlot/page` to the runtime URL with the mount prefix. The runtime exports
   `Page` and `source`. Bootstrap and page module import the same URL: one runtime
   instance in the page.
3. Adapters. GET and HEAD serve `.css` and `.js` files whose real path is inside the
   pages folder (until now `.css` and `_aux.js`), so a page module and its relative
   imports reach the browser.
4. `gramlot.inout`. Each `Gramlot` instance carries `inout`, part of the browser runtime
   and available to Python and JavaScript pages, from inline code or from `Logic`. Every
   function takes the Data path of a Bag branch; a missing path or a value that is not
   a Bag raises an Error naming the path. `sendMail(path, email)` prepares a `mailto:`
   email, subject the page title, one `path: value` line per leaf, refused over 2000
   characters; `sendHttp(path, url)` POSTs the branch as a JSON object; `save(path,
   name)` writes TYTX and `restore(path)` reads a file chosen by the user back with exact
   types; `download(path, name, 'json' | 'xml')` exports `Bag.toJson` or `Bag.toXml`
   inside one root element named after the last segment of the path. No upload of
   external JSON or XML.
5. Examples. The core `examples/` pass to the module form: every `NN_name.js` exports
   `Page` and `Logic`, the four `NN_name_aux.js` are removed, and the Python pages take
   `Logic` from `NN_name.js`.

Explicit supersession, with the superseded text kept as history: 11.48 item 3 (the
companion `foo_aux.js` as the only page logic of `FileHost`) and the layout note of 11.22
(`NN_name_aux.js` where needed).

Rules: [GC-090 §030](public/090-classes-and-hosts.md#gc-090-030),
[GC-095 §060](public/097-data-binding.md#gc-095-060),
[GC-095 §095](public/095-writing-pages.md#gc-095-095). Record: GC-070 §670.

### Amendment 11.56 — The examples and their runner leave the core — 2026-10-04

**Superseded in part:** documentation-owned interactive examples are permitted beside their guides by the owner decision of 2026-11-10 below.

Owner decisions: "tutti gli esempi vanno messi nel repo esempi e collegati opportunamente"
(2026-10-02); the gallery model of 2026-10-02: examples without a runner, a gallery command
per environment, gramlot-examples published on PyPI and npm ("si mi garba"). On 2026-10-04
the owner approved, phase by phase ("vai"), the removal plan of the core: the workflow is
renamed `Core tests`; the `file:` branch of the live checks is removed; the four Worker
checks of `verify_worker_host_browser.mjs` move to `verify_export_browser.mjs` of
`@gramlot/gramlot-serverless` instead of opening an issue.

1. Placement. The example pages (`html_svg`, `binding`, `controllers`), their READMEs, the
   gallery page and its catalogue live in `gramlot-examples`. Each environment serves them
   with its own gallery command (gramlot-py-server, gramlot-js-server,
   `@gramlot/gramlot-serverless`). The core keeps the `gramlot-base` theme and the logo,
   shipped in its packages (11.52).
2. Dependencies run one way: core ← gramlot-examples ← environments. The core does not
   depend on gramlot-examples or on any adapter, not even in CI or for tests.
3. Core tests. The core tests itself on its own fixtures. The end-to-end story of GC-210
   §065 runs on `js/tests/fixtures/qualification/09_end_to_end`. The browser checks of
   examples 10 and 13 run on `js/tests/fixtures/live/` through the Python and JavaScript
   FileHost of the core (`scripts/fixture_hosts.mjs`).
4. Packages. From the next release the JSR package of the core no longer includes
   `examples/html_svg/**`. Releases up to 0.2.5 remain as published.

Explicit supersession, with the superseded text kept as history: 11.22 (placement under
`examples/` and the runner in `examples/00-runner`); 11.31 and 11.37 (Gramlot as the sole
maintained source of example pages, runner and READMEs; Gramlot remains the source of
framework documentation, logo and theme); 11.44 (provisional runner in
`examples/00-runner` and its bounded exception, section 3); 11.54 item 4 (checks "on the
runner"); 11.55 item 5 (core `examples/` converted to the module form; the conversion
now applies to gramlot-examples).

Rules: [GC-025 §020](public/025-try.md#gc-025-020),
[GC-090 §010](public/090-classes-and-hosts.md#gc-090-010). Record: GC-070 §680.

### Amendment 11.57 — Current integration repositories; release version in the README; historical banners; resource host — 2026-10-05

Owner decisions of 2026-10-05 for the documentation coherence pass, approved in the
coordinating chat with the goal "l'insieme Gramlot deve essere pulito, coerente e senza
doc che possano creare confusione".

1. Integration repositories. §7 names the current integration repositories:
   `gramlot-py-server` (Python pages: one PyPI package, five adapters as the extras
   `uvicorn`, `django`, `flask`, `fastapi` and `kajenn`) and `gramlot-js-server`
   (JavaScript pages: `@gramlot/gramlot-js-server`, `@gramlot/gramlot-serverless`,
   `@gramlot/create`). `gramlot-examples` holds the example pages and the gallery
   (11.56). `gramlot-fastapi`, `gramlot-flask`, `gramlot-django`, `gramlot-kajenn`,
   `gramlot-uvicorn`, `gramlot-serverless` and `gramlot-minimal` are archived. Kajenn,
   formerly Genro ASGI, is published on PyPI as `kajenn`; its adapter is the `kajenn`
   extra of `gramlot-py-server`.
2. Release version. Each repository writes its current release version in one place:
   the README and its badge. Guides do not state the current patch release.
3. Historical documents. A document that records a past state keeps its dated text and
   opens with a banner: "Historical record (<dates>): describes <what>; not the current
   state. Current: <pointer>." Only broken links inside it are fixed.
4. Resource host. `css_requires` and `js_requires` need a Host with a resource system.
   `FileHost` and the current adapters have none and raise an error for any name. The
   resource system comes with genro-kajenn, part of Genro, the framework that succeeds
   GenroPy, built on Kajenn, Gramlot and Asqueel. genro-kajenn replaces
   `gramlot-kajenn` as the named resource host.

Explicit supersession, with the superseded text kept as history: the §7 table and its
paragraphs as last updated by 11.52 (quoted below); 11.19 (the six integration
repositories) and 11.48 item 5 (`gramlot-uvicorn` and `gramlot-serverless` as current
heirs of `gramlot-minimal`), for the current repository names; 11.48 items 1 and 4, for
the name of the resource host (`gramlot-kajenn`). The §14 naming clarification is
updated; dated decisions keep their original names.

Superseded §7 text, as updated by 11.52:

> | Repository | Integration environment |
> | --- | --- |
> | `gramlot-fastapi` | FastAPI |
> | `gramlot-flask` | Flask |
> | `gramlot-kajenn` | Kajenn, the new product name for Genro ASGI |
> | `gramlot-uvicorn` | Python with Uvicorn through the generic ASGI adapter |
> | `gramlot-js-server` | Node.js and Bun (`@gramlot/gramlot-js-server`); JavaScript in a browser Worker without a server, standalone (`@gramlot/gramlot-serverless`, amendments 11.50 and 11.52) |
> | `gramlot-django` | Django |
>
> `gramlot-minimal` replaced the repository name `gramlot-standalone` (amendment 11.19)
> and was retired on 2026-09-26/28 (amendment 11.48 item 5). Its heirs are
> `gramlot-uvicorn`, which owns the generic Python ASGI adapter, and
> `gramlot-serverless`, which owns the single-HTML exporter, standalone Worker
> integration and startup (amendment 11.46, as reassigned by 11.48); since
> 2026-10-01 it is a package in `gramlot-js-server` (amendment 11.50), named
> `@gramlot/gramlot-serverless` since 2026-10-02 (amendment 11.52). Standalone
> remains the browser/Worker profile name. Core retains shared Host/Page execution and
> rendering. `gramlot-kajenn` (formerly `gramlot-genro-asgi`) owns
> Kajenn-specific integration and depends only on Kajenn besides the core (amendment
> 11.48 item 5). The Kajenn adapter is not migrated yet: its `pyproject.toml` still
> declares the retired repository; the migration is deferred to after 0.2.0. The
> GitHub repository, local checkout and configured origin were renamed to
> `gramlot-kajenn` on 2026-09-26.
> The upstream Python distribution/import remains `genro-asgi`/`genro_asgi` until
> its owning project actually renames it. Do not invent an upstream package alias.
>
> Category membership does not establish release compatibility. The owner has
> authorized bounded Django alignment with the Host contract; its acceptance requires its own tests. Published 0.1.0 archives retain their original names and contents;
> new development uses the reorganized package ownership. No compatibility wrappers,
> registry releases, deployment or new core feature contract are implied.

Rules: [GC-005 §005](005-documentation-policy.md#gc-005-005),
[GC-090 §030](public/090-classes-and-hosts.md#gc-090-030). Record: GC-070 §690.

### Amendment 11.58 — The client/server contract of 0.2.14: one envelope, two gramlot-content-types, endpoints, `auth` closed by default — 2026-10-09

Owner decisions D1-D5 of 2026-10-09 for 0.2.14, taken in the coordinating chat:
Gramlot is a JS rendering library plus the rules a server MUST or MAY satisfy; the
contract is one and logical, realised separately per kind of server.

1. Contract. GC-230 states the contract (Part A) and its realisations over HTTP
   (Part B), inside a Worker (Part C) and over WebSocket (Part D). Every call is one
   envelope `{id, pageId, contentType, name, params}` answered by
   `{id, contentType, value}` or `{id, contentType, error: {code, name, message}}`.
   The gramlot-content-type `source` carries a fragment (`main` is the whole page);
   `data` carries the value of an endpoint. Outcomes travel inside the envelope;
   status codes are for transport failures only.
2. Server. `GramlotServer.call` (Python and JS) answers every envelope and raises only
   `InvalidRequest`. Over HTTP every envelope goes to `POST /gramlot/rpc`, which
   replaces `/gramlot/main` and `/gramlot/source`; the close message stays on
   `/gramlot/close`. The bootstrap config is `{pageId, rpcUrl, closeUrl, rootId,
   capabilities}`. `MAX_REQUEST_BYTES` and the mandatory 413 of 0.2.12 are removed.
3. Endpoints. A page declares an endpoint with `@endpoint` (Python) or
   `Page.registerEndpoint(name)` (JS), optionally with an `auth` rule. The base
   `evaluate_auth`/`evaluateAuth` knows no identity and refuses every rule with
   `not_authenticated` (closed by default); a server with an identity system
   overrides it and announces the `auth` capability.
4. Client. `gramlot.rpc.call(contentType, name, params, {signal})` sends the envelope
   through `HttpTransport` (formerly `MainTransport`) or an injected transport;
   `main` and the remote fragments go through it.
5. `dataRpc`. The data-element `dataRpc(method, result_path, timeout)` enters the
   binding grammar in Python and JS and leaves the exclusion list; `dataRemote` and
   the attribute `remote` stay excluded. The latest call of a node wins; the inline
   callbacks are `_onCalling`, `_onResult` and `_onError`; a `dataRpc` nested in a
   `button` is a click mechanism.
6. Deferred. The element-side `auth` (an element whose rule is unsatisfied is dropped
   by `GramlotBuilderBag` when the fragment is serialised) is
   gramlot-org/gramlot#34, after 0.2.14. The named form of the `dataRpc` callbacks
   waits for a written naming convention (GC-225).

Amendment of 11.53 item 1, by addition only: a `GramlotBuilderBag` inside a `data`
value is a value and activates nothing (GC-230 §015). The rest of 11.53 is unchanged.

Rules: [GC-095 §100](public/098-server-calls.md#gc-095-100),
[GC-090 §020](public/090-classes-and-hosts.md#gc-090-020). Contract: GC-230,
`docs/internal/230-server-protocol.md`.

### Amendment 11.59 — `remote` and `dataRemote` realised in 0.2.16 — 2026-10-12

Amendment of 11.58 item 5: the sentence "`dataRemote` and the attribute `remote` stay
excluded" is superseded. In 0.2.16 both enter the grammar in Python and JS and leave
the exclusion lists. The attribute `remote`, written by the node method
`remote(name, …)`, makes the content of an element the fragment of a `@source`
method, requested at the element's start and on every change of a `^` parameter.
The data-element `dataRemote(destination_path, method, cacheTime, …)` installs at a
Data path a resolver that calls an endpoint when the path is read. The client/server
contract of 11.58 is unchanged. Out of 0.2.16: `lazy` loading by visibility,
`_waitingMessage`, the `tbody` merge, `_resolved`, `_fired` and the legacy alias
`data(path, remote=…)`.

Rules: [GC-095 §105](public/099-remote-content.md#gc-095-105).

### Amendment 11.60 — Fixed method name for declarative `remote` — 2026-10-13

Owner confirmation: "il metodo per il momento NON puo essere variabile: non lo ea nel legacy e se un domani lo volessimo ammettere sar5a per una decisione esplicita".
Scope: the fragment method named by declarative `remote`, including the
`remote(name, ...)` authoring helper. The method name is a fixed literal identifier;
it cannot be supplied or varied by a Data pointer. Parameters may remain bound:
`^` parameters trigger calls; `=` parameters are read when a call is triggered.
The owner identifies the fixed method as the legacy contract. A future variable
method requires a separate explicit owner decision; it is not a pending feature
or an authoring capability to add implicitly.

This clarifies 11.59 and supersedes GC-095 §105's earlier description of reactive
fragment names, GC-070's proposed name-change exercise and its classification as
blocked by a missing helper capability. Rejection of pointer-valued names by the
helper is correct. Existing runtime behavior/tests permitting reactive fragment
names are implementation nonconformities, not evidence of an approved contract.
The old Q1 about clearing a reactive remote name is outside the current contract;
no clearing/cancellation semantics are newly approved. Other APIs and the open Q2
about live Source declaration edits are outside this clarification.

Rules: [GC-095 §105](public/099-remote-content.md#gc-095-105).
Decision and remaining implementation work: GC-070 §755.

### Amendment 11.61 — A dedicated optional inspector Web Component — 2026-10-14

Owner decisions in the coordinating chat: "la mia idea era di metterlo nel repo di
gramlot come tool", clarified by "un conto è devtool un conto è un webcomponent
particolare"; the owner confirmed the distinction with "esatto" and proposed the
name "gramlot-tools-inspector". Implementation was authorized with "si metterei un
agente a parte a realizzare questo mentre noi procediamo sul nostro lavoro"; the
owner subsequently requested a dedicated worktree.

1. Scope. A specific optional Web Component, `gramlot-tools-inspector`, lives as
   a tool in this repository and opens an in-page floating palette to inspect
   Gramlot Data and Source across browsers, including the Safari use case.
2. Separation. The Chrome DevTools extension stays in its separate repository.
   This component neither transfers that extension nor imports its PoC runtime.
   The core has no dependency on or automatic activation of this tool.
3. Boundary. The palette uses current Gramlot Source, Data and named logic.
   This approval covers this particular browser tool, not a general component
   framework, widget grammar, component registry, or the future component series.
   No dependency-source edits, publication, release or deployment are authorized.
4. Verification. Cross-browser usability is an objective; claims name the engines
   actually tested. Playwright WebKit does not establish branded Safari support.

Bounded supersession: the Inspector exclusion in 11.22–11.24 and the separate-
approval requirement for future web components associated with 11.44/11.56 are
satisfied for this specific tool only. The extension's ownership is unchanged.
Implementation and remaining qualification are recorded in GC-070 §780;
[GC-195](internal/195-tools-inspector.md#gc-195-005) describes the tool.


Owner integration authorization, 2026-10-14: "si procedi con la revisione e
integrazione del componente e metti l'icona nel footer per aprire l'inspector
sull'esempio selezionato". This authorizes the optional tool artifact in the core
npm package, the gallery footer launcher, and explicit targeting of the selected
example. The runtime entry point does not import the tool. The gallery frame
bundle binds the tool's core import to the public constructors of its already
running Gramlot instance; it must not bundle a second core. Parent/frame messages
carry only open/close state, validate their source, and work for hosted and static
galleries. No keyboard shortcut or editing capability is introduced.

Owner scope correction, 2026-10-14: after reporting "nell inspectorb manca la
parte di editing sotto", the owner added "anche i breakpoint" to the proposal
for a Data/Source editor below the tree. This supersedes the initial read-only
and no-breakpoint limits for this specific tool. The component may edit the
selected node's scalar value and attributes through public Bag APIs and configure
path breakpoints (debugger/console, optional expression condition) as in DevTools.
The editor and breakpoint controls remain Source/Data/named Logic. Conditional
expressions are explicitly authored debug code subject to the inspected page's
CSP; errors must be shown rather than bypassing that policy. Pause/resume and
stepping remain browser debugger functions. No general component framework,
dependency-source edits or changes to the Chrome extension are authorized.


### Amendment 11.62 — Provisional inspector components — 2026-10-14

Owner: "si facciamo pane.webcomponent(code='gramlot-poc-tree'). pianifica come
usarlo per i componenti provvisori dell'inspector mantenendo l'aspetto dei devtools",
followed by "ok" to the five-step plan. The plan starts with the generic declaration
and one tree, to be validated before composing the full inspector. Owner then
confirmed "ok" to the clarified first-step connection: inspector JavaScript assigns
the actual Bag to the tree's `storeBag`; selection is received through Gramlot's
existing `connect_on...` event mechanism. Python can declare the component.

1. Introduce `webcomponent(code=...)` in Gramlot's Python and JS vocabulary. `code`
   is a required literal custom-element tag; its module is explicitly loaded.
   It does not automatically load or select a provisional implementation.
2. Confine the temporary `gramlot-poc-*` components to `tools/poc/`. Transfer only
   the inspector's needed tree, tabs, split containers and palette, with provenance,
   contracts and omissions recorded under PORT-0006-inspector-components.
3. Preserve the DevTools interface and interactions, including the properties grid
   and breakpoints. The previous custom palette appearance was rejected by the owner.
4. The first slice passes a Bag by JavaScript property; generic declarative Bag
   properties and selection writeback are not introduced. Current Gramlot Source,
   Data and named Logic compose the tool. PoC Application, renderer and registry
   are not imported; no second Bag or Gramlot runtime is bundled.
5. Replace provisional components progressively under their verified contracts.
   The first tree must be reviewed before completing the full inspector composition.

This supersedes 11.61's exclusion of a generic component declaration and bounded
PoC component transfers, only within this scope. Dependency-source edits, the
Chrome extension, publication and deployment remain outside this authorization.

Owner first-slice review, 2026-10-14: after the first tree/declaration qualification
and the proposed next step (layout/splitter, Properties grid, editing and
breakpoints), the owner answered "ok". This satisfies 11.62(5)'s first-tree gate
and authorizes full composition within the already stated boundary. It does not
constitute advance visual acceptance of the completed inspector.


Owner frame-selection extension, 2026-10-14: "deve funzionare esattamente come il
dev tools" and explicit confirmation "Sì, palette unica e collegamento completo"
to a single palette in the gallery shell with read/edit/breakpoint communication
to each example. This supersedes 11.61’s open/close-only gallery message boundary
for this tool. Explicitly registered gallery frames may receive a dedicated
MessagePort; only those channels carry inspection snapshots and validated commands.
The shell itself is also an explicit target, including on Introduction. The tool
uses current Bags and Source/named Logic for its UI; no extension privilege, PoC
runtime, arbitrary frame discovery, dependency-source edit or package publication
is authorized. Breakpoint execution and condition compilation stay in the selected
page, preserving its CSP and synchronous writer stack. The red breakpoint action
belongs on the left and is shown only on hover/keyboard focus, never pinned by
selection or an active breakpoint.


Owner breakpoint-indicator correction, 2026-10-14: "il pallino deve essere un
cerchietto grigio con l'hover ma se lo setto deve diventare rosso se non è
cindiziuonato e giallo se è condizionato e non essere con hover". This supersedes
the hover-only active-breakpoint appearance above: inactive actions are grey
outlined circles on hover/keyboard focus; active breakpoints stay visible, red
without a condition and yellow with a condition. Position remains on the left.


Owner palette correction, 2026-10-14: "palette collassabile e titolo centarto
nella floating e dimensione font sopra (ad esempio tab) proporxioanta". This
supersedes the provisional palette's no-collapse scope: the dedicated tool may
collapse to its title bar and restore its contents and size. Center the title
and use compact, proportionate header/tab typography. No persistence or general
layout framework is added.


Owner header alignment correction, 2026-10-14: "metti collapse e chiudi a destra
e titolo a sinistra" supersedes the preceding centered-title/left-toggle layout.
The title is left-aligned; collapse and close are adjacent on the right.


### Amendment 11.63 — Installable root and reusable index page — 2026-10-14

Owner confirms the default overridable Page manifest method, explicitly enabled
through page properties: "mi piace molto e lo metterei solo in radice"; then
"puoi provvedere a tutto ?" authorizes implementation with the reusable index.
This replaces the proposed manifest-file URL property, which was not implemented.
The root opts in with `installable` and supplies `title` and `app_icon` (JS
`appIcon`). A default `manifest` method returns the standard JSON; it may be
overridden. HTTP integrations expose it by GET at the application root; directory
exports materialize the same result as a file. No RPC envelope, offline cache,
service worker, publication or deployment is authorized. Non-root pages do not
expose their own manifest. Python, Node and serverless galleries are consumers.

The reusable Page subclass owns a fixed logo position, navigation, resizable
sidebar, iframe tabs and a customizable footer. Owner confirms: "Sì, schede con
iframe come nella galleria"; reopening a navigation item selects its existing tab.
The application chooses its logo, contents and footer. An app icon may derive from
the logo, but a separate icon remains possible. This bounded extraction supersedes
11.44/11.56's gallery-only placement for these reusable responsibilities; gallery
catalogues, Markdown and source viewers remain in gramlot-examples. Core tests
use independent fixtures. This does not approve a general widget/mixin framework.

The proposed `_gramlot` system Data branch, fire-driven services and system mixins
are deferred design work, at the owner's explicit request; they are not introduced
by this change. The legacy window-title investigation is evidence, not an approved
port of automatic frame-title synchronization.


### Amendment 11.64 — Recursive Bag population in authoring — 2026-10-14

Owner clarification: "se inizializzi una bag da un json è perche vuoi creare una
bag dello stesso contenuto logico. per questo il default e recursive".
Implementation scope confirmed: "ok procedi ad aggiornare documentazione e test
per il comportamento ricorsivo".

This supersedes 11.47 item 2 and GC-210 P25 only where they say that lists nested
inside an authoring dictionary/plain object, and dictionaries within those lists,
remain native containers. Gramlot delegates dictionary/plain-object conversion to
`Bag(value)` with its default recursive population. Nested dictionaries and lists
become Bags; sequence order and scalar leaf values are preserved. Empty nested
containers become empty Bags. No Gramlot converter or opt-out from recursion is
introduced.

A list supplied directly as a `dataSetter` value is still a literal list: this
amendment does not widen the existing dictionary/plain-object conversion trigger.
A JSON string supplied directly is still a string; it is not implicitly parsed.
The change aligns documentation and tests with Bag's recursive contract. It does
not authorize dependency-source changes or claim cross-language qualification
while the separate Builders JS/Bag dependency alignment remains unresolved.


### Amendment 11.65 — Bounded Builders JS dependency correction — 2026-10-14

Owner authorization: "ok procedi, ti autorizzo a correggere la dipendenza in
Builders JS e poi aggiorna Gramlot e verifica i test". This is a bounded exception
to the dependency-edit boundary: correct Builders JS's Bag requirement for the
current Bag, align dependency installation metadata and verification, then refresh
Gramlot and run the relevant suites. No Bag source changes, dependency runtime
workarounds, package publication or deployment are authorized. The general
dependency-source restriction remains in force outside this correction.


Owner release authorization, 2026-10-14: "ok fai bump versione, commit e push di
Builders JS e pubblica la versione corretta" authorizes the patch release of the
11.65 dependency correction, including commit/push and npm/JSR publication. This
supersedes 11.65's no-publication scope for Builders JS only; it does not authorize
a Gramlot release or deployment.


Owner JSR-only exception, 2026-10-14: "Sì, eccezione solo per JSR", in response
to the explicit proposal to use Bag `^0.11.0` and TYTX `^0.16.2` because JSR
rejects both `>=` and `*`. This supersedes the no-upper-cap rule only for JSR
import specifiers needed by this dependency alignment. npm retains minimum-only
requirements; no version lockfile or cap is introduced there. Builders JS 0.5.2
completes the previously authorized patch release, without rewriting v0.5.1.


### Amendment 11.66 — Defer additional remote-method enforcement — 2026-10-14

Owner clarification: "inoltre non è strettamente necessario proteggersi. basta
anche solo dirlo per oa che non è anmesso", followed by "inoltre potremmo pi
decidere che inece accettamo" and "allora lascia stare questo punto e prcedi
col resto". The current authoring contract remains a literal `remote` method
with reactive parameters. Existing helper checks stay in place; additional
runtime/received-Source enforcement and CustomTypes integration are deferred.
The proposed common-attribute extension to Builders is not approved and is
withdrawn from this work. No dependency extension or replacement validator is
required to finish the remaining responsibility review.

This supersedes the immediate enforcement requirement associated with 11.60 and
GC-070 §760, not the documented literal-method contract. Incidental runtime
acceptance of dynamic names is not a supported API; a future decision may allow
it. Live Source declaration mutation semantics (Q2) remain undecided and unchanged.
No new trigger, cancellation or rollback behavior is approved.


### Amendment 11.67 — Optional DevTools download in core documentation — 2026-10-15

Owner confirmation: "ok per collegamento e istruzioni", followed by the request
for a practical page for readers in a hurry to try and understand Gramlot.
The core README and public manual may link to the Chrome extension's releases
and explain ZIP extraction, unpacked installation, file-URL permission and reload.
The extension remains owned, built and released by `gramlot-devtools`; no extension
code, ZIP copy, runtime dependency or automatic installation enters core.

This narrowly supersedes the former external-tool rule forbidding any mention
or documentation of the extension in Gramlot (also recorded in the DevTools
repository instructions). Amendment 11.61's separation of the Chrome extension
and the optional in-page inspector remains in force. The practical entry page
points to `gramlot-py-server` and `gramlot-js-server` for their installation and
CLI instructions; the chronological teaching route remains separate and unchanged.


### Amendment 11.68 — Subscriptions access point approved — 2026-10-15

**Superseded access-point placement:** see 11.70; payload decisions remain in force.

Owner asked whether publish/subscribe would use an object on Gramlot and answered
"si" to: "Ti convince `gramlot.subscriptions` come nome e punto di accesso?".
The dedicated instance-owned access point is named `gramlot.subscriptions`.
This is a bounded exception to GC-225 §015's three-letter proxy naming rule for
this access point only; the other proxy conventions remain in force.

This approves the name and access point, not the illustrative method signatures,
payload format, declaration syntax, delivery semantics or release scope. Page-local,
interframe and cross-user coverage still require explicit decisions. This record
adds no runtime implementation or general application bridge; existing inspector
bridge approval remains tool-specific. No earlier runtime exclusion is lifted by
this naming decision. Record the name in both GC-225 views before implementation.


Owner follow-up on 2026-10-15: "sei tu che sai come funzionava. quindi se ti sembra
corretto procedi pure", answering the single-object `publish(topic, payload)`
proposal. Under that explicit delegation, retain one object of named message data;
there is no variadic positional-message form. This settles that base publication
shape only, not routing options, declaration syntax or provider merge behavior.
The next owner instruction requests documentation of the complete syntax even
though only part will be implemented initially. Complete-syntax proposals remain
separate from accepted implementation scope and available runtime behavior.


### Amendment 11.69 — Object references belong to the subscription port — 2026-10-15

Owner: "questo meccanismo era molto utile e va ripristrinato e lo metterei nel
perimetro della subxscribe", referring to the investigated legacy Python-to-browser
references, including explicit Source/widget/DOM/form references and automatic
conversion of a directly supplied Python Source object.

Restore that useful authoring capability within the publish/subscribe workstream,
including references among the declared arguments of subscription-triggered
controllers. The plan must include it in the initial local-controller slice for
existing Source/DOM targets, with corresponding JavaScript authoring behavior.
Component/widget and framework-form targets belong to the complete design and
must be connected to their own approved object/lifecycle contracts as available;
this does not authorize creating a general widget/form framework in this port.

Existing Gramlot `GramlotBuilder.reference`, `$gramlotRef` descriptors and renderer
`References` / `gramlot.dom.reference` already implement Source/DOM identity,
transport and explicit resolution. Reuse the existing primary representation and
lifecycle rather than introducing a parallel registry or expression protocol.
Automatic author-argument conversion/resolution is the missing integration to
qualify. Detailed public helper names and resolution timing/error semantics must
be finalized before implementation; the existing mounted-reference contract is
not silently changed.

This supersedes the earlier deferred/no-approved-port status of the object-reference
objective in GM-025, not the historical evidence or existing runtime contract.
It does not approve arbitrary `==` expression evaluation, Dojo imports, automatic
payload-string evaluation or transporting live objects across pages/users. A
serializable descriptor is not by itself a cross-page identity or authorization.


### Amendment 11.70 — Public publish command, internal subscriptions — 2026-10-15

Owner correction: "poi ho detto che preferisco che il comando sia gramlot publish e poi lui usi subscriptions o addirittura _sunscriptrios per ditre che è privato".

The public publication command is `gramlot.publish(topic, payload)`. It delegates
to the instance-owned subscription service; callers do not need to access that
service. This supersedes 11.68's public `gramlot.subscriptions` access point and
the proposal excluding a primary `gramlot.publish` method. It is the primary
command, not an alias for a second public publication API. The accepted single
object payload and 11.69's reference scope remain unchanged.

The owner also suggested `_subscriptions` to mark the service private. Its exact
internal spelling is not a public contract; record the final implementation name
before introducing it. Public subscribe/unsubscribe placement and signatures
remain proposals. This correction does not implement messaging or accept the
pending routing, delivery or release-scope decisions.


Owner follow-up (2026-10-15): "anche subscribe e unsubscribe li metterei direttamente su gramlot, con _subscriptions privato. poi vediamo come fare il publish verso un nodo specifico".
The public methods are `gramlot.publish`, `gramlot.subscribe` and
`gramlot.unsubscribe`; all delegate to the private instance-owned `_subscriptions`
service. This confirms the exact private property spelling and supersedes the
pending placement/name statements above. Subscription signatures, return handles
and lifecycle details remain proposed. Publication to a specific node is explicitly
left for the next design discussion; existing node-routing examples are proposals,
not accepted syntax. No runtime implementation is introduced by this decision.


### Amendment 11.71 — Actions, controllers and ask share the messaging design — 2026-10-15

Owner: "fa sempre parte del giro controller aioni ecc. tieni anche conto della
opzione ask e della sintassi button().dataController(....).ask()".

Prepare button `action`, the `ask` option and chained
`button().dataController(...).ask()` within the controller/action/messaging design,
including authored object references and subscription-triggered execution. Do not
exclude ask from that design as an unrelated feature. The chain is a requested
authoring form to specify, not a claim of an existing Gramlot or legacy helper.

Define confirmation, parameter collection, cancellation, argument precedence,
trigger eligibility, delay and disposal together with the existing provider
pipeline. Preserve the single button execution mechanism; this does not approve
running a child controller and a separate action on the same click. Dialog/input
presentation must respect approved component boundaries. Detailed ask signatures,
UI dependencies and implementation slice remain to be settled. This design scope
does not yet lift the existing runtime rejection of unsupported ask declarations.


### Amendment 11.72 — Legacy-shaped messaging port authorized — 2026-10-15

Owner: "ok aggiorna il piano mantenendo il più possibile la sintassi legacy e poi
procedi con l'implementazione", following explicit examples of
`gramlot.publish('refresh', data)`,
`gramlot.publish({topic: 'refresh', parent: true}, data)` and
`gramlot.publish({topic: 'refresh', iframe: 'detail'}, data)`, and the confirmation
that local publication precedes forwarding as in legacy. An authored iframe
reference is an extension of the existing `iframe` selector. This supersedes the
third-argument/options/targets publication proposal and its no-local-echo rule.

Proceed with the bounded port in GM-030: references, page/node subscriptions and
provider integration, parent/child communication, actions and ask, qualification
and teaching. Use legacy `subscribe_<topic>`, `selfsubscribe_<topic>`, `action`,
`ask`/`_ask` as the baseline, instead of inventing an alternate authoring language.
The proposed fluent `.ask()` has not been selected. Keep the accepted single
object payload and the direct Gramlot methods/private service of 11.70.

This lifts earlier subscription/ask exclusions only as each bounded capability
is implemented and tested. Existing single button mechanism, CSP and lifecycle
contracts remain in force. Record exact supported variants and unsupported ones;
form/widget frameworks, cross-user/server delivery and unrelated windows are not
approved by this instruction. Interframe transport across isolated/file frames
requires a concrete connection and async behavior decision, not reuse of the
inspector bridge by inference. No dependency patch or package publication.


11.72 transport follow-up: owner "le chiamate interfreame le farei solo con post".
All parent/child calls use browser postMessage, including same-origin pages. Local
publication remains synchronous and first; forwarding is asynchronous. Implement
an explicit direct-frame connection with instance identity, source/origin checks
and readiness/disposal, including opaque file/srcdoc frames; no direct calls into
another page's Gramlot instance. This is separate from the inspector protocol.


11.72 ask follow-up: owner explicitly accepted "Sì, dialog e campi nativi" to a
Gramlot Source/Data dialog using native controls for confirmation and base fields,
retaining ask/_ask, title, fields, name and lbl. Unsupported legacy widgets error.
This authorizes that bounded internal UI, not a general component collection.


### Amendment 11.73 — Inspector CSS variable trial — 2026-10-15

Owner request: "si ma anche solo un modo di editare le variabili css", followed
by "proviamo" after the proposal of a third Styles tab, grouped --gramlot-*
variables, colour controls, value fields, live preview and individual/all reset.
This authorizes that bounded trial in the optional inspector, including its
existing explicit page connections. General CSS editing, individual-element
styling, theme switching, downloads and persistence are deferred. The earlier
endpoint discussion does not authorize implementing a persistence service.

Extends 11.61–11.62 only for this tool's document-root variable editor. UI remains
Source/Data/named Logic; browser CSS operations belong to tool internals. Core
runtime, dependency sources, integrations, publication and deployment are unchanged.
Implementation/verification and owner visual acceptance remain distinct.

Owner layout clarification (same trial, 2026-10-15): "metti in colonna 1 il nome
var in 2 il valore in 3 il picker". Each variable occupies one compact row with
aligned name, value and colour-picker columns; this supersedes the initial
stacked presentation and the proposed multi-column wrapping of variable rows.

Owner follow-up (2026-10-15): "metti il reset dopo il picker, così le prime tre
colonne sono proprio nome, valore e picker". Reset occupies a fourth column
after the picker, including rows without a colour picker.

Owner download approval (2026-10-15): "ok" to the proposal "esporterei le sole
variabili modificate in un file theme-overrides.css, pronto da aggiungere dopo
il CSS del tema" and "Partiamo dal download CSS?". This supersedes the download
deferral in 11.73 only. Export the selected target's applied overrides through
the optional inspector, with no persistence endpoint or theme selection.

### Amendment 11.74 — Shared inspector in DevTools — 2026-10-15

Owner: "sì facciamo un unico inspector condiviso anche nei devtools", confirming
the proposal of one shared inspector with a DevTools-specific page connection.
This authorizes bounded connected work in gramlot-devtools and the optional
Gramlot inspector: shared Data/Source/Styles UI, editing, breakpoints and CSS
download, an embedded panel presentation, and shared page-side inspection
behavior behind the existing Chrome frame routing. DevTools imports Gramlot;
Gramlot never depends on, imports or distributes the extension. Supersedes the
separate inspector implementation described in 11.61/11.67; no application
runtime discovery hook, upstream dependency edit, release or deployment.


### Amendment 11.75 — Plain HTML button and delayed Gramlot clicks — 2026-10-15

Owner: "si procedi con html_button plain e button con i comportamenti Gramlot,
aggiungi anche _delay come nel legacy e gli esempi che mancano".

`html_button` is a distinct Source element rendered as native HTML `button`,
without ButtonBinding, implicit type, click counters or action/ask/fire dispatch.
Explicit `connect_on` events and ordinary Source/Data attributes remain available.
`button` retains the single Gramlot mechanism and R3 semantics of 11.47.
Its positive `_delay` in milliseconds restarts on each click and executes once
with the last event and the number of clicks in that burst. The burst count resets
after delivery; action/fire use `_counter`, nested providers keep `button_counter`.
No delay retains the existing immediate lifetime counter. Pending clicks belong
to the node and are cancelled on removal, disposal or DOM detachment.
This extends the bounded button contract, not the component hierarchy; it does
not port the legacy's separate 200 ms disabled guard for immediate clicks.
Complete Python-first and equivalent JS examples for plain/Gramlot buttons,
delay, action with ask, conditional ask and Source/DOM references, preserving
release progression. No dependency edits, release or publication are authorized.


### Amendment 11.76 — JS-owned component definitions and Python metadata — 2026-10-15

Owner confirmed "si" to the specific proposal: "descrizione e implementazione
nello stesso modulo JavaScript, JSON generato per i Builders e nessuna definizione
Python duplicata". Component implementations and their public descriptions have
one JavaScript source of truth. Collection preparation exports portable Builder
metadata; Python consumes the shipped JSON to declare Source, without executing
browser code or requiring Node on the Python server. There is no manually maintained
Python counterpart for each component. Generated editor support, if later provided,
is derived from the same description.

This resolves the description-ownership direction left open by GC-040 and GC-205 D2.
It does not approve the illustrative names `description`, `createImplementation`,
`Control`, `text_box` or `gramlot-text-box`, a metadata schema, base-class hierarchy,
collection-selection API, packaging/loading protocol, or an implementation port.
Those remain decisions for the component design. No dependency change, version,
publication or deployment is authorized by this confirmation.


Owner clarification, 2026-10-15: "direi che ogni applicazione deve dicgiatare le
cllezini che usa : per ora direi di non p'reoccuparcene in qualche modo faremo".
Collection requirements belong to the application. This supersedes the proposed
page-level selection direction, which was not approved. The owner explicitly defers
the declaration syntax and concrete selection/loading mechanism; do not make that
design a prerequisite for discussing the individual component contract. No automatic
loading policy, application API or implementation is established by this clarification.


### Amendment 11.77 — Modern web platform and documented legacy differences — 2026-10-16

Owner: "gramlot deve essere invece molto modero" and "massimizzare l'uso delle
miogliori feature di js css e html mantenendo quando possibile retrocompatibilita
o documentando per il team softwell le discrepanze e motivandole".

Use modern JavaScript, CSS and HTML capabilities when they provide a suitable,
verified implementation of the agreed behavior. Legacy remains the behavioral and
authoring reference, not a requirement to preserve its browser-era limitations,
Dojo mechanisms or hand-built substitutes for available platform features.
Preserve useful authoring and observable semantics where feasible. For proposed
incompatibilities, document the old behavior, new behavior, rationale, affected
applications and migration guidance for the Softwell team before adoption.

This clarifies constitution §5 and the component design direction. It does not
approve a specific browser feature, compatibility baseline, API change or port.
Evaluate semantics, accessibility, browser support and tests per feature; modern
syntax alone is not evidence of a better implementation. Source/Data ownership,
explicit owner decisions and the single agreed path remain in force. This is not
blanket permission for aliases, compatibility layers, fallbacks or polyfills.


Owner clarification, 2026-10-16: "darei la priorita alla validazione gramlot che
semmai guida in automatico quella nativa laddove sia usabile". Gramlot validation
owns the rules; native browser constraints may be configured automatically from
those rules where their semantics match. Explain the overlap without requiring
application authors to duplicate the same rule. This refines the modern-platform
direction, not the existing runtime: concrete mappings, validator APIs and editing/
commit behavior remain undecided. See GC-205 §085. No implementation is authorized
by this documentation clarification.


Owner clarification on locale/format compatibility, 2026-10-16: "preferisco
adeguarmi alla versione moderna se non c'è corrispondfenza il codice legacy dovra
essere adattato". For localized formatting, modern platform conventions take
precedence where legacy formats have no corresponding semantics. Application code
must be adapted; do not build legacy-format emulation solely to preserve those
incompatible declarations. Document concrete before/after examples and reasons for
Softwell. This supersedes compatibility-first assumptions for this bounded formatting
choice, not the whole legacy authoring contract. Exact Gramlot attributes/options,
input parsing, translation markers/catalog engine and browser qualification remain
open. No runtime change is made by recording this decision. See GC-235 §070.


### Amendment 11.78 — Signature-driven localization and page metadata — 2026-10-16

Owner proposes "un tipo per le stringhe localizzabili nelle firme dei builder e
delle routes. intl_str", then defines the concrete SQL distinction: `name` is
`str`, `name_long` and `name_plural` are `intl_str`. The owner states that the
collector should recognize the text from this declared type, asks "non serve forse
nemmeno !!", and subsequently confirms "label è intl_str". These concrete examples
establish typed recognition: localizable parameters do not require `!!` on each
supplied text. This refines the earlier preference to retain the legacy marker;
it does not decide compatibility for untyped strings or old catalogs.

Owner places source language at package scope, then specifies page class/common
folder metadata for Gramlot, naming "pages/_metadata" and confirming "in metadata
possiamo mettere tutte le cose che accomunano certe pagine". The direction is shared
page metadata defaults with page-specific declarations possible, not a language-only
file. Exact file format/extension, language key, permitted properties, nested-folder
lookup and merge semantics remain open. Source language is distinct from user target
language. Shared component text provenance is not yet settled.

The DB example explains semantics; the owner says "per il db lo spiego al db".
Do not change database repositories or Builder/Routes dependencies under this record.
The request is to document decisions. This refines the component/localization
contract without choosing a type implementation, collector, message engine, runtime
language-switch policy or port. No publication is authorized. GC-240 contains the
owner evidence, unresolved annotation-payload question and implementation boundaries;
GC-225 §045 records owner-supplied names before future implementation.

11.78 clarification — 2026-12-22, owner “Sì, sourceLanguage del package autore”.
This resolves the open source-language key and ownership question above.
The authoring package supplies `sourceLanguage` to the Builder. Mark literal
`intl_str` text once with `::[language]`, preserving explicit markers including
context, bindings and expressions. Do not infer English or use the target locale.
Metadata storage and discovery remain open.

11.78 follow-up — 2026-10-16: owner confirms "ok aggiorna il documento con queste
decisioni e fai un piano per introdurre intl_str nei builder, nelle routes, nei
componenti e nei messaggi", explicitly "non è preioritario o bloccante". Record the
proposed shared `Annotated[str, "intl_str"]` alias as the design direction: values
remain strings; concrete text is in arguments/defaults. The shared Genro package
and Routes/JS descriptor details remain open. This supersedes the earlier unresolved
class/alias and annotation-text choices in 11.78, without implementing the alias.

Scope includes component display labels (including an existing `lbl` parameter),
placeholders, tooltips, accessible descriptions, notification/alert/confirmation
text and titles/action captions, and user-facing validation/error messages. JS-owned
component descriptions carry the qualification into generated Python signatures.
Recognition follows the actual type, not a parameter-name heuristic; no `lbl` alias
is introduced. Keep message templates separate from variable arguments, and stable
error codes separate from translated messages. User data and raw exceptions/logs
are not automatically collected or translated. Exact template/escaping/plural syntax,
collector, engine, source metadata and runtime language behavior remain open.

GC-240 §§050–060 records the decisions, future sequence and acceptance scenarios.
This work is explicitly deferred, non-priority and non-blocking for components or
releases. The request authorizes documentation/planning only, not dependency changes,
implementation, agent assignments or publication. DB work remains with its owner.

### Amendment 11.79 — Shared labelbox and reactive label position — 2026-10-16

Owner: "si includiamo labelbox con lbl_ e box_ nel contratto condiviso", followed by
"per position prevedevo TL TC TR per il top poi L e R e poi BL BC e BR per iol bottom",
"e puo essere ^position", and "si TL come default. aggiorna il contratto con labelbox,
lbl_ e box_ e lbl_position anche reattivo".

Accept shared labelbox presentation with `lbl`, `lbl_`, `box_` and the described
`box_l_`/`box_c_` label/control-container subdivisions. The explicit `lbl_position`
parameter resolves before generic label attributes; specific box prefixes resolve
before the general prefix. Its domain is TL/TC/TR/L/R/BL/BC/BR, default TL on omission;
it accepts reactive pointers such as `^position`. Framework binding resolves values;
layout updates preserve the existing input, value, focus and caret/selection.

This supersedes the proposed lbl_side/top/bottom/left/right contract; no alias is
added. Label text is qualified as intl_str; localization remains deferred. See
GC-205 §090 and GC-225 §050. This is contract documentation only, not an implementation,
Builder extension, finalized export schema or authorization of the earlier proposed
invalid-value commit policy. Unknown/null position behavior, detailed layout and
remaining input decisions stay open.


### Amendment 11.80 — Fourth version segment for quick Python bugfixes — 2026-10-16

Owner selected `gramlot-py-server` 0.2.8.1 ("no farei 0.2.8.1") for the Kajenn
routing correction and confirmed "per i bugfix al volo mi va bene la 4 cifra".
A fourth numeric release segment is accepted for quick bugfixes of this Python
package. The concrete authorized release is 0.2.8.1, superseding the proposed
0.2.9 number; no existing release is replaced. This does not prescribe a version
representation for npm/JSR packages. Publication of subsequent releases still
requires explicit owner authorization under section 10.

### Amendment 11.81 — General pointer suffix masks and `{}` placeholder — 2026-10-16

Owner: "allora toglierei width="${pixels}px", pixels="^width" e manterrei :{}px";
"anche in mask userei {} invece di %s"; "la regola è che quando ho un pointer in
qualunque modo fatto e ovunqu vedo se è seguio da :xxxx".

Accept the pointer-wide `:xxxx` mask suffix for any supported pointer kind and
consumer, using `{}` as the value placeholder. This is shared pointer semantics,
not an attribute- or CSS-specific feature. The existing `mask` parameter uses the
same placeholder in the new design, replacing `%s`. Formatting leaves the Data
value intact. The single-pointer example becomes `width="^width:{}px"`; the
multi-parameter template facility is not removed. No compatibility alias or inverse
write-back conversion is approved. GC-210 §095 records remaining delimiter,
escaping, null, typing, write-back and composition decisions. This records the
accepted direction without claiming runtime implementation or changing public
examples ahead of implementation. Names are recorded in GC-225 §055.

11.81 follow-up — 2026-10-16: owner confirms "ok teniamo : per i template e := per
le espressioni, con {} per il valore e {nome} per gli altri attributi. aggiorna il
contratto". The shared pointer suffix now distinguishes text templates (`:`) from
JavaScript expressions with typed results (`:=`). Both use `{}` for the resolved
pointer value and `{name}` for another resolved Source-node attribute. Referenced
attribute bindings participate in the dependencies. Expression inputs are passed
as typed values, not pasted as executable data text. Neither mode implies inverse
write-back conversion. The `{}` choice for the separate text `mask` remains in force.

This refines 11.81's mask-only suffix description and supersedes the unimplemented
`#`, mode inference and always-evaluate proposals. Existing `${...}` templates are
not removed. GC-210 §095 and GC-225 §055 record the accepted contract and remaining
escape, grammar, dependency, static rendering and write-back details. Documentation
only: no runtime implementation, dependency edit or release is claimed or authorized
by the request to update this contract.

11.81 scope correction — 2026-10-16: owner states "la sintassi col : NON è ammessa
in value. seve oer attributi ma non per il valore del widget". Both pointer suffix
modes (`:` templates and `:=` expressions) apply to attributes but are prohibited
in widget `value`; a plain value pointer retains its existing behavior. This
supersedes the earlier unrestricted "every consumer" wording. Reject transformed
widget-value declarations; do not invent inverse conversion or silently change their
binding mode. The rule does not establish a blanket ban on other writable attributes.
GC-210 §095 and GC-225 §055 are aligned. Contract clarification only; no runtime change.

11.81 null behavior — 2026-10-16: owner answers "ok" to the explicit proposal that
a null leading pointer skips template interpolation and returns null, while expression
mode receives null and evaluates normally. Zero and false remain valid values:
`^w:{}px` yields "0px" for zero; `^draft:=!{}` yields true for null. Null output uses
the destination attribute's existing projection rules. This does not settle empty
strings or missing/null named references, nor amend the standalone mask contract.
GC-210 §095 records this accepted behavior; no runtime implementation is claimed.

11.81 missing named attribute — 2026-10-16: owner answers "si" to the proposal
that a `{name}` reference to a nonexistent Source-node attribute raises an explicit
error identifying the node and missing attribute, rather than silently yielding
empty text. This governs both suffix modes. Existing attributes resolving to null
and missing Data paths remain separate unresolved cases. GC-210 §095 records the
rule; no runtime implementation is claimed.

11.81 null named attributes — 2026-10-16: owner answers "ok" to applying the same
null rule to existing referenced Source attributes: a null `{name}` makes the whole
template result null; expression mode receives typed null and evaluates normally.
For w = 38 and unit = null, `^w:{}{unit}` yields null. This settles the null-attribute
case left open in the earlier follow-ups; absent Source attributes still raise errors.
Empty strings and missing Data paths remain undecided. GC-210 §095 is aligned;
this is a contract decision, not a runtime implementation.

11.81 required template values and empty-string opt-in — 2026-10-16: owner confirms
"mi piace. di norma prevale il fatto che è obbligatorio ma abbiamo una escape lane"
after the proposal `{}`/`{name}` versus `{?}`/`{?name}`. In text templates, ordinary
slots require nonempty values; an empty string blocks composition. `?` explicitly
allows an empty string and continues interpolation. Zero/false remain valid. Null
still yields null even with `?`; nonexistent Source attributes still raise errors.
This supersedes the earlier unresolved empty-string admission rule, but does not yet
choose null versus empty string as the blocked required-empty result. It does not
amend typed expression inputs or implicitly extend optional slots to standalone mask.
GC-210 §095 and GC-225 §055 record the bounded decision. Documentation only.

11.81 required-empty result — 2026-10-16: owner answers "sin null" to choosing null
when a required template slot contains an empty string. The complete template result
is null and follows the destination's existing null projection behavior. This settles
the blocked-result choice left open in the previous follow-up. Optional empty strings,
null inputs, zero/false and expression-mode behavior remain as already agreed.
GC-210 §095 and GC-225 §055 are aligned; documentation only, no runtime change.

11.81 path names and suffix delimiter — 2026-10-16: after being shown that the
current implementation accepts colons and hyphens in Data labels, the owner corrects
the intended path contract: "no :desideri che come path siano amiuscole minuscole _
0-0 e basta direi." Path segment names use ASCII letters, digits and underscore
only (`[A-Za-z0-9_]+`). Dots separate segments; existing pointer/addressing operators
are syntax, not characters in segment names. A colon cannot belong to a segment:
the first `:` starts the transform, with `:=` selecting expression mode; later
colons belong to its body. No colon-in-name escape is introduced. This supersedes
the unresolved delimiter question in GC-210 §095. This records the intended path contract; it does not authorize modifying the Bag
library. The owner clarification below removes mandatory runtime validation.

11.81 path-contract enforcement clarification — 2026-10-16: owner requests an
issue on Bag "senza necessariamente mettere una validazione per evitare il cntrollo
ma chi usa caratteri diversi puo avere side effects". The supported segment alphabet
is a caller contract, not a requirement to validate every path operation. Unsupported
characters can produce side effects; acceptance does not establish support or promise
an exception. This supersedes the preceding mandatory-enforcement wording. Issue
[genro-bag #73](https://github.com/genro-org/genro-bag/issues/73) requests aligned
Python and JavaScript documentation. No dependency implementation changes authorized
or performed by this issue request.

11.81 formatting helper — 2026-10-16: owner confirms "Sì, _F locale alle
espressioni" to `title="^prezzo:=_F({}, {pattern: '0.00', mask: '{} €'})"`.
`_F` calls the owning page's `gramlot.format` from Gramlot expressions only, with no
global function. Node text retains its existing `format` then `mask` pipeline.
Owner subsequently says "ok procedi" after the progressive syntax examples.

11.81 path-consumer clarification — 2026-10-16: the owner rejects a proposed
blanket exclusion of `datapath` and `*_path`: "quando trovi un ponter ... prendo
dopo il ^ o = fino alla fie o fino a ':' ... con quel path reso assoluto prendo il
valore ... è un '=' ? ... eval se no ... template", followed by "ok".
Apply that same read-then-transform sequence to attribute consumers; the previously
confirmed widget-value prohibition remains. Typed arguments enter the existing
compiler rather than being pasted as executable data text. This supersedes the
agent's proposed address-attribute restriction; it was never an approved constraint.

11.81 Source-attribute resolution — 2026-10-16: owner clarifies "non va letto dal
dom ma dal spource npde" and "in questi casi bisogna attualizzare tutti gli attributi
e usarli". Named references read Source-node attributes, never DOM attributes.
Resolve the complete current attribute input set before applying suffixes, and
reuse those values for named references and projection rather than rereading
bindings independently. Source declarations and Data remain unchanged.

### Amendment 11.82 — Legacy formatting API with modern implementation — 2026-10-16

Owner confirmation: "ok recuperiamo api vecchia miglioraimola nel casom
diovumentiamola e realizziamola con strumenti moderni", following the comparison
of `gramlot.format` and `gramlot.formatter.format`.

Use `gramlot.format` as the public formatting entry point; recover the useful
legacy `_F` calling model, document intentional improvements and implement with
modern tools. This authorizes formatting work, not a wholesale Dojo port or a
translation engine. The modern-conventions priority of 11.77 remains in force.
The exact supported patterns, options, temporal/precision handling and execution
context for `_F` still require a bounded contract; do not infer these from the
legacy implementation alone. GC-235 §075 records evidence and remaining work.
The separate question about Toolbox natural-language dates is an investigation,
not authorization to add a parser to Gramlot or modify Toolbox.

### Amendment 11.83 — Bounded JavaScript date-expression parser port — 2026-10-16

Owner: "allora portiamola subito in gramlot", replying to the confirmed presence
of `parseDateExpression` in the PoC, with an example of its explicit locale and
workdate, date/period/error outcomes and 11 passing parser tests.

Port that standalone JavaScript parser into Gramlot. Preserve its existing name
and bounded parsing contract; document differences from Toolbox Python. This is
a browser/Node utility port, not a Python authoring builder or a Python parser
replacement. It does not add an editor/calendar, implicit Data writes, remote
parsing, translation or the separate `gramlot.format` implementation. Existing
PoC normalization and supported language forms are retained as part of this
specific port, not a general authorization for compatibility fallbacks.
This supersedes the investigation-only boundary for the parser in 11.82.
Record destination scope and verification in PORT-0009-date-expression-parser.

11.83 follow-up — 2026-10-16: owner answers "o procedi" to the proposal to use
Toolbox Python as the semantic reference, complete missing forms and exercise
JavaScript against its test corpus, retaining structured browser outcomes.
This supersedes preservation of conflicting PoC parsing rules: align month/year
inference, the two-digit-year window, vocabulary and empty input (open period).
Keep `parseDateExpression` and its existing option names; `twoDigitYearAhead`
now uses Toolbox's pivot window [work year + value - 100, work year + value - 1].
Python date/exception types do not dictate JS representation. No Toolbox edits,
new parser aliases, custom-locale loading API, editor or formatter are authorized.
Document accepted/rejected syntax changes and any residual differences explicitly.

11.82 Unicode pattern decision — 2026-10-16: owner answers "si" to "confermi i
pattern Unicode usati anche da Dojo, come #,##0.00 e dd/MM/yyyy, implementati con
strumenti moderni?". Use Unicode/LDML number and date pattern conventions for
`gramlot.format`. This chooses the grammar family, not a Dojo dependency or a
claim that native Intl accepts pattern strings. Exact supported tokens/features,
engine, options shape, type/locale/timezone defaults, null/mask behavior and `_F`
exposure remain to settle. GC-235 §080 records this bounded decision.

11.82 pattern option decision — 2026-10-16: owner answers "ok" to using `pattern`
in the options object and making `gramlot.format(value, "#,##0.00")` equivalent to
`gramlot.format(value, {pattern: "#,##0.00"})`. The options object is the second
argument. This supersedes the proposed object key `format`; no alias is approved.
The subsequent request to examine separate numeric positive/negative/null formats
opens their contract discussion; it does not approve a particular section order
or grouping of zero and null.

11.82 numeric zero case — 2026-10-16: owner replies "zero va bene" after the
legacy positive/zero/negative explanation. Record approval of zero as the special
numeric case. This brief response does not explicitly choose null-to-zero
conversion, a separate null format or a new null default. Keep those open.

11.82 null output — 2026-10-16: owner confirms "si, null stringa vuota senza mask"
in response to returning empty text without applying either the numeric pattern
or mask. `gramlot.format(null, ...)` returns `""`, bypassing pattern formatting
and mask composition. This replaces the unresolved null choice and excludes
legacy null-to-zero conversion. It does not settle undefined or empty-string input,
which must not be silently conflated with null.

11.82 typed-value dispatch — 2026-10-16: owner answers "per ora si: sesara
necessario cambieremo poi" to inferring the formatter's type from the value and
its TYTX typing, distinguishing civil dates, datetimes and timezone-bearing
datetimes, without interpreting numeric/date-looking strings as typed values.
This is the current approved contract, open to a later explicit revision if needed;
it does not authorize automatic future coercions or settle missing type metadata.

11.82 locale precedence — 2026-10-16: owner answers "ok" to giving the formatter's
explicit `locale` option precedence over the page locale, and using the page locale
when the option is omitted. This settles that precedence only: the page locale's
storage/configuration and behavior when no page locale exists remain undefined.
No implicit browser/server locale fallback or timezone policy is approved here.

11.82 timezone behavior — 2026-10-16: owner answers "ok" to preserving civil date
and timezone-free datetime fields without timezone shifts, and displaying datetime
instants in the explicit call timezone or, when omitted, the page timezone. This
does not select the option spelling, page configuration path or fallback when the
page has no timezone. Preserve the actual TYTX type distinction; do not infer an
instant from an untyped date-looking string.

11.82 three numeric sections — 2026-10-16: owner answers "ok" to retaining the
legacy order `positive;zero;negative` for three numeric sections, explicitly as a
Gramlot extension to Unicode patterns. Confirmed example:
`{pattern: "#,##0.00;-;(#,##0.00)", locale: "it-IT"}` produces `12,50`, `-`,
`(12,50)` for positive/zero/negative values; null remains empty without a mask.
This settles three-section order, not the meaning of two sections, empty sections
or quoted separators.

11.82 two numeric sections — 2026-10-16: owner answers "si" to using Unicode
`positive;negative` for two numeric sections, while retaining the confirmed
Gramlot `positive;zero;negative` extension for three. This explicitly supersedes
the legacy positive/zero meaning of a two-section format; document migration.
It does not settle empty sections, literal separator escaping or mask composition.

11.82 mask composition order — 2026-10-16: owner answers "ok" to formatting the
value with `pattern` first, then inserting that formatted result into `mask` at
`{}`. Confirmed example: 1234.5 with pattern `0.00`, locale `it-IT` and mask
`Totale: {} €` yields `Totale: 1234,50 €`. Null still returns empty text without
pattern or mask. This does not settle optional/named mask slots, escaping or the
handling of an empty formatted result for non-null input.

11.82 empty zero section — 2026-10-16: owner answers "ok" to the example
`#,##0.00;;(#,##0.00)`: the empty middle (zero) section produces `""` for zero
and skips mask composition. This is intentional suppression, not an omitted
section that falls back to another numeric pattern. It does not settle empty
positive/negative sections or empty-string input.

11.82 named date formats and default — 2026-10-16: owner states "per le date vale
l9ng short ecc" and answers "ok" to the explicit proposal of `short`, `medium`,
`long`, `full` or an explicit date pattern, with `short` used when `pattern` is
omitted. Named date formats follow the agreed locale precedence. This settles
this date default only; it does not approve defaults for numbers/booleans or
select which time fields are included for datetime values. Engine and bounded
pattern coverage remain to define; no formatter runtime implementation claimed.

11.82 incremental implementation — 2026-10-16: owner says "per ora impostalo
anche se incompletom non serve sia perfetto subito. basat che sia predisposto
efunzioni in alcuni casi". Implement a bounded working subset of the confirmed
contract now, explicitly documenting unsupported cases rather than treating the
remaining design work as a prerequisite for all implementation. This does not
approve silent fallbacks, dependency workarounds or publication. The initial
numeric subset requires explicit pattern and locale; page-context defaults and
temporal dispatch remain incomplete. TYTX 0.16.2 decodes D, DH and DHZ to Date
without retaining their distinction; do not recreate that distinction heuristically.

11.82 explicit dtype and inferred dates — 2026-10-16: owner says "noi posso o
anche nel caso passare il tipo" and confirms "ok" to "tipo dedotto dal valore,
con dtype esplicito quando serve disambiguare, come nel legacy". The `dtype`
option takes precedence over inference, allowing the same Date to be formatted
as D or DHZ. This supersedes the no-inference constraint in the typed-dispatch
and initial numeric-slice records, specifically for Date inference following the
existing TYTX rules (UTC midnight => D, non-midnight epoch day => H, otherwise
DHZ). Inference does not recover the original wire type; dtype is the explicit
override. No string coercion or TYTX modification is authorized or required.
The incremental implementation may now support temporal named styles. Civil D/H
fields retain UTC fields; DHZ is an instant. Page locale/timezone defaults remain
pending, so the first slice requires explicit call context for instant display.

11.82 page context and live display — 2026-10-16: owner authorizes "ok procedi
con locale e timezone della pagina e poi collega format e mask al motore. lo
scopo e una release intermedia con questo e poi alla ,3 i famosi webcomponent".
Provide startup Page locale/timezone metadata in Python and JS, propagated to
the browser in HTTP and Worker bootstraps. Call/node options take precedence.
Connect live HTML text `format` and `mask` to the existing formatter; keep the
original Data and editable control values unchanged. Apply the previously agreed
`{}` mask syntax to static and live text, replacing `%s` without an alias. This
supersedes the older legacy-mask display rule. Static Intl formatting, SVG display
formatting and pointer suffixes remain incomplete in this bounded increment;
static renderers retain their existing consumed-but-unapplied `format` behavior.
No new dependency or Python formatting substitute is introduced. A question on
browser defaults when Page context is absent remains pending; keep the existing
explicit-context requirement until answered. The intermediate release direction
does not select a version or authorize publication in this turn; web components
remain assigned to 0.3.

11.82 browser defaults — 2026-10-16: owner answers "Sì, usa i valori del browser"
to the question about missing Page locale/timezone. Resolve each omitted setting
from the browser at page startup. Precedence is explicit call/node option, then
Page metadata, then browser. This supersedes the pending/missing-context policy
in the earlier follow-ups; server system locale/timezone is not a fallback.


### Amendment 11.84 — Component 0.3 planning, callback selection and radio review — 2026-10-16

Owner: "ok includiamo callbackSelect nella 0.3 con questo esempio random. aggiorna
il piano e partiamo dal textbox con labelbox", followed by the request to revisit
registration, hierarchies and feature mixins and design several components together.
The owner then asks about radio buttons/groups and directs: "se non trovi ispirati
a legacy genropy come sintassi".

Include callbackSelect and the discussed page-local random-data example in the 0.3
plan. Start from textbox with shared labelbox and use several concrete control
shapes to assess generality. Include single/group radio in the design review, using
legacy authoring evidence where the PoC lacks dedicated components. GC-245 records
the proposed stages, registration flow, hierarchy/capability composition, radio
syntax evidence and validation gates; GC-205 retains the earlier analysis.

This supersedes the earlier agent proposal to defer callbackSelect and its
textbox-then-tabs pilot order. It authorizes the requested planning update; it does
not turn proposed public names, schemas, registration/override policies, lifecycle
hooks, null/draft policies or the whole PoC inventory into accepted runtime contracts.
Existing confirmed decisions in 11.76–11.79 remain; application collection-selection
syntax and localization implementation stay deferred. No dependency edits, package
publication or parallel agent assignment are authorized by this plan update.


11.84 widget naming correction — 2026-10-16: owner states "i nomi dei widget sono
idewntici e possinilment non case sensitive in python e js". Widget authoring
names are identical in Python and JavaScript, superseding GC-225's mechanical
snake_case/camelCase mapping for widget names only. Prefer case-insensitive
widget lookup; installed Python and JS Builders already provide it through their
schema tag lookup. Keep a single canonical declaration/documented spelling; case
variants resolve that declaration, not separately registered widgets. This does
not change parameter names, ordinary language identifiers or DOM custom-element
tag rules. GC-245's earlier mapping requirement is superseded. Runtime component
implementation remains pending.


11.84 component definition implementation — 2026-10-16: owner confirms "ok mi
torna, aggiorna il contratto e procedi con textbox e labelbox, verificando che la
stessa struttura funzioni anche per checkbox e radioButtonText" after reviewing
the defineComponent/defineCollection sketch. Implement JS-owned descriptors with
name, tag, base, mixins, parameters and implementation(Base); explicit collection
membership activates Builder grammar and browser custom-element registration.
NativeControl and ChoiceGroup share lifecycle and compose Labelbox and FieldState.
Labelbox owns lbl, reactive lbl_position (TL default), lbl_*, box_*, box_l_* and
box_c_* routing. The runtime owns pointer resolution and Data writes. Export the
same effective parameter declarations as JSON for Python, including intl_str
qualification without implementing translation. Start with textbox and labelbox;
checkbox (boolean) and radioButtonText (one string code, values and cols) qualify
the shared structure. This approves the concrete API sketch for this increment,
not the remaining input inventory or application collection-loading syntax.


11.84 gallery collection activation — 2026-10-16: owner confirms "Sì, collega
inputs all’avvio della gallery" and subsequently "ok procedi con questo
collegamento e aggiungi gli esempi di textbox checkbox e radioButtonText con
labelbox nella gallery così li provo". The gallery explicitly selects inputs at
application startup in Python, Node and serverless. Each collection pairs generated
Builder JSON with a browser JS module exporting its ComponentCollection. Application
server configuration supplies `collections` entries with `grammar` and `module`;
the server loads grammar for Source requests and PageBootstrap imports/registers the
modules before mounting Source. Serverless embeds the same modules and grammar.
This resolves the bounded loading gap deferred in 11.76/11.84 for this gallery
increment; it does not authorize discovery, automatic dependency resolution or a
release. Connected changes in gramlot-examples and both server integrations belong
to this scope.


### Gallery toolbar and side panels — owner follow-up, 2026-10-16

Within amendment 11.63, the owner requests "una barra sueriore col titolo e i due switch" and
"il codice potrebbe esserte simmetrico alla barra di navigazieone". The gallery
gets a top toolbar, independently collapsible navigation and code sidebars,
resizable separators, smaller code typography and internal padding. Source owns
the structure and UI changes; closing a panel preserves the existing iframe.
The reusable IndexPage exposes an optional `header(shell)` hook before navigation;
its shared runtime owns panel toggles, resizing and saved preferences. Gallery
source contents and their styles remain in gramlot-examples. This supersedes the
gallery's preview/code splitter inside each example, not the iframe-tab model.


11.84 simple input family — owner authorization, 2026-10-16: "ok procedi con
il primo blocco: textarea, password, radio singolo, colore e slider orizzontale
e verticale, con labelbox ed esempi compatti nella gallery". Implement these six
controls using the accepted component definitions, NativeControl, Labelbox and
existing runtime binding; extend metadata with numeric parameters for ranges.
Single radio retains the documented legacy/native boolean-per-button `group`
contract, including renderer/form scoping. Gallery lessons remain Python-first
and portable across Python, Node and serverless. Typed editors, callback choices
and a validation engine remain subsequent blocks; no publication is requested.


11.84 portable component types — owner correction, 2026-10-16: "ma ndeve
esportare come dtype gramlot T L N R DH DHZ X Ecc", followed by "esatto" after
reviewing a value descriptor using dtype, nullable and binding. Export shared
Gramlot/TYTX dtype codes, not Python class names, as the component's portable type
contract. Each language interprets that contract through its type facilities.
Binding/pointer acceptance and nullability remain separate from the value dtype.
Reuse the owning type libraries rather than duplicating a type catalog in widgets.
This supersedes the proposed named-Python-type extension for typed editors in
GC-245 §070. The typed editor assignment and text-editor choice remain approved;
this record does not claim an implemented dtype grammar or authorize publication.


11.84 dtype implementation — owner, 2026-10-16: "ok procedi con il supporto dei dtype nei builder e poi completa gli input numerici, date e orari con labelbox ed esempi compatti nella gallery". Bounded connected edits to Builder Python/JS are explicitly authorized for portable dtype annotations, and to Gramlot's loader/components and gallery for the typed editors. Use the TYTX registry for type identity. No publication or unrelated dependency changes are authorized.


11.84 choice input implementation — owner, 2026-10-16: requested select and callbackSelect with compact labelbox gallery lessons, and confirmed "Sì, confermo questa API" to filteringSelect(value='^choice', values='a:Alpha,b:Beta', lbl='Choice') and callbackSelect(value='^choice', callback='searchChoices', lbl='Choice'). The named Logic method receives the Source node and query keywords (_querystring for search or _id for identity lookup), returning {rows, identifier, caption}, synchronously or through a Promise. Native select remains unchanged. Reuse the existing Logic registry and binding adapter; no new evaluator or application DOM wiring. This resolves GC-245 §035's callback API gap for this bounded block. The random lesson generates its Data Bag once; regeneration and other choice families are not part of this increment. No publication is authorized.


11.84 remaining local choices — owner, 2026-10-16: "procedi" in response to
"Partirei da comboBox e checkBoxText, per completare le scelte prima del calendario.
Procediamo con questi due?" authorizes these two components and compact gallery
lessons using existing labelbox/binding. comboBox accepts free text alongside
suggestions; checkBoxText is a multiple-choice checkbox group. No calendar,
validation engine, new dependencies or publication is included. The group's value
representation remains a separate explicit question before its implementation.


11.84 checkBoxText value confirmation — owner, 2026-10-16: "Sì, stringa di
codici come nel PoC" confirms comma-separated selected codes (for example
"email,sms") and null for no selection. This resolves the remaining local-choice
value question above. Implement the inline group with shared ChoiceGroup,
Labelbox and the existing Data writer; the current increment does not introduce
store-backed values or the PoC popup variant.


11.84 calendar integration — owner, 2026-10-16: "si confermo calendar=True di default, disattivabile con calendar=False. procedi con dateCalendar e collegamento a dateTextBox, con labelbox ed esempi compatti nella gallery". Implement standalone dateCalendar (nullable D value) and reuse its calendar view in dateTextBox's optional popup. calendar defaults to true; false keeps text editing only. Both use existing Labelbox and ControlAdapter Data writes. Include compact Python-first lessons on Python, Node and serverless. No release or dependency edits are authorized. This supersedes the earlier increment's calendar deferral only.


11.84 basic input validation — owner, 2026-10-17: "si confermo, il valore non valido resta nel campo con il messaggio e la Data mantiene l'ultimo valore valido. procedi con obbligatorietà e lunghezza." Implements the reviewed validate_notnull / validate_len syntax and their *_error messages, shared by input components. A rejected edit remains visible with its message; Data keeps the last valid value. Keep the existing live/change editing timing and IME gate. Reuse native validity presentation where its meaning agrees, without a second rule engine. This bounded block does not authorize remote/custom validators, form/save orchestration or publication.


11.84 validation presentation correction — owner, 2026-10-17: "il messaggio occupa spazio e sposta in basso il resto: non deve succedere. il campo sbagliato deve essere rosso. verifica come faceva il legacy. per il messaggio lo metterei floating e che scompare" (spelling normalized). Supersedes the initial inline validation message presentation: invalid state is red and persists until corrected; the message floats without affecting layout and disappears. Reuse FieldState and the existing last-valid Data policy; no new validation rules, dependencies or publication.


11.84 theme families — owner, 2026-10-17: "gramlot nasce per avere molti temi";
requests looks analogous to legacy Mimi and Gioanna, proposing genropy-mimi and
genropy-gioanna. Implement these theme profiles and connect shared input/component
presentation to theme tokens. Legacy reference is resources/common/themes/mimi.css
and joanna.css (legacy spelling); Gramlot retains the owner's genropy-gioanna name.
The existing light/dark choice stays independent. Light palettes follow legacy;
dark variants are Gramlot adaptations, not claims of legacy parity. This approves
bounded theme/gallery integration, not legacy widgets or publication.


11.84 gallery settings — owner, 2026-10-17: requests a footer gear opening a popup for themes, color mode, label position and shared variants. Keep these gallery-only controls in gramlot-examples; reuse native popover, existing IndexPage preferences and the owned-frame postMessage bridge. Label position is an explicit preview override of labelled component Source attributes, with an example-default choice restoring authored declarations. Keep the local position control only in the dedicated labelbox lesson. The supplied Demetra manual illustrates an application-specific theme layered on a base; its palette is not the definition of Mimi or Gioanna. No publication is authorized.

Theme naming correction to §11.84 (owner, 2026-10-17): “per i temi chiamali mimi e joanna ma non mettere genropy davanti”. The theme IDs, displayed names and directories are mimi and joanna, superseding genropy-mimi and genropy-gioanna. Scope is naming only; theme behavior is unchanged.

Validation presentation refinement to §11.84, owner 2026-10-17: request “il messaggio potrebbe sparire piu velocemente ... in dissolvenza ... background rosso invece del bordo” and reduction of unwanted OS assistance. Use the shared error background instead of an error outline, shorter fading tooltip, and standard text assistance opt-out attributes on component editors. This supersedes the prior four-second/error-outline presentation, preserving Data validation and focus behavior.


Touch preview — owner, 2026-10-17: “ok procedi con la modalità touch, l’attributo di pagina e le linguette Normale e Mobile nella gallery, mantenendo lo stesso esempio e i dati quando cambio vista”. Add independent touch sizing, informational Page device suitability, and same-iframe gallery previews. This authorizes bounded gallery and serverless bootstrap integration. It does not promise automatic responsive conversion or real-device emulation, and does not authorize publication.


Popup trigger presentation, owner 2026-10-17: “mi piacerebbe che per i pop up si mettesse iconcina dentro al widget a dx e non esterna” (spelling normalized). Place dateTextBox’s calendar trigger inside the right edge of the field, reserving text space and preserving the real button, keyboard operation, disabled/readonly state and touch sizing. Choice editor dropdown triggers follow the same inside-field presentation. No new component API or publication.


Formlet, groupBox and switch — owner, 2026-10-17: “ok TYTX di default e menu per scegliere JSON. procedi con formlet, groupBox con copia e checkbox in modalità switch, con esempi compatti nella gallery”. Approves the reviewed layout-only formlet (columns or col_min_width, shared reactive lbl_*/box_* defaults, explicit field overrides), groupBox with title and opt-in Data-scope copy (TYTX by default, JSON from its menu), and checkbox variant="switch". Extend component declarations to containers and activate the layout collection in the Python/JS/serverless gallery. Reuse existing Source, Data, labelbox, themes and binding. No database/form-save services, drag/drop, paste, dependency changes or publication. TYTX supersedes the initially proposed default JSON copy.


Component review cleanup — owner, 2026-10-17: “ok procedi con le correzioni e la pulizia di tutti i punti della revisione, aggiungi i test che mancavano e verifica tutto prima di costruire altri componenti”. This authorizes the bounded R1–R10 corrections recorded under PORT-0011, including shared state/projection, effective theme tokens, copy recovery, and removal of tag/child-grammar coupling. Internal descriptor presentationDefaults lists inherited attribute prefixes; dataScope explicitly requests the existing readDataScope capability. Neither defines a general inheritance/service framework. No new component, dependency edit or publication is included.

R10 correction detail within the authorized review cleanup: all local choice widgets use one code:caption parser. Empty whole values means no options; empty codes/entries and duplicate codes are rejected rather than skipped or admitted inconsistently. No new serialization or compatibility syntax is introduced.


Button component direction — owner, 2026-10-17: proposes `button` as the Web Component
`gramlot-button`, retaining `html_button` as plain HTML, then confirms “si” and
requests analysis of legacy button syntax including dropdown and state-indicator
buttons. Follow-up includes the button bar with alternative/sticky commands,
dropdowns, dynamic addition/removal and leading/trailing objects. This extends
the 0.3 design scope; the extended APIs remain proposals in GC-310. It supersedes
only the native DOM representation of Gramlot `button` in the planned component
increment, not the single command mechanism, plain html_button, delay and lifecycle
contracts of 11.75. No implementation or publication is claimed by this record.


Unified dropdown and scope correction — owner, 2026-10-17: defers the button bar
(including add/remove and leading/trailing objects) to containers. Requests one
dropdown widget: main click executes its default action without opening the menu;
arrow opens the menu; main action and label can change together, with optional
persistence. Supersedes the proposed separate dropDownButton/comboButton direction
and current-increment mixed-bar delivery, while retaining legacy analysis in
GC-310 §040. Exact API, menu-item execution timing and persistence details remain
proposed; no runtime change or publication is implied.


Button family implementation — owner, 2026-10-17: “ok aggiorna il contratto e procedi con button, toggle con led e dropdown unico con questa logica e persist, lasciando fuori la bottoniera. aggiungi gli esempi nella gallery”. Implements GC-310 §045: button, toggleButton with LED and one dropDownButton; normal menu selection executes only, Shift+selection executes and changes default action/caption, optional persistence stores the selected code. Built-in command component definitions retain button availability; Python consumes generated metadata. html_button stays native; button bars are deferred. Bounded gallery examples are authorized; publication is not. Supersedes the preceding pending-implementation/API status.


Builder alignment — owner, 2026-10-17: “si procedi con l'allineamento ai nuovi builder, togli le duplicazioni e verifica tutti i test e gli esempi della gallery”. Gramlot consumes genro-builders >=0.29.0 and @genrojs/builders >=0.6.0. Builder owns portable signature/dtype decoding and attribute-pointer parsing, templates, dependency discovery and runtime resolution. Gramlot supplies the activation/CSP-aware expression hook with page-local `_F`, reactive subscriptions and structural/variable-datapath context. Ordinary `${name}` text is literal, including a preceding backslash: it neither interpolates nor consumes helper attributes. Explicit `:`/`:=` suffixes replace automatic attribute templates; referenced attributes retain their normal projection. JavaScript template literals in authored scripts and grammar `collection_key` substitution remain unchanged. This supersedes the automatic-template and coexistence Q6 provisions and 11.81, GC-210 §095 and GC-225. The authorization includes consumer/gallery migration and verification, not upstream source edits or publication.


Checkbox mode and inspector enumerations — owner, 2026-10-17: “se ci sono valori predefiniti l'inspector dovrebbe avere una tendina”, followed by “piu che variant forse mi piacerebbe 'mode'”. Use checkbox `mode="checkbox"` (default) or `mode="switch"`, including reactive pointers; this supersedes the checkbox `variant` spelling in the formlet/groupBox/switch increment of §11.84. No compatibility alias. Component parameter enumerations feed the inspector's literal-value dropdowns through Source metadata and the existing page bridge. Authored pointers remain textual. `groupBox.lbl_variant` is unchanged.

Switch active color — owner, 2026-10-17: proposed `switch_color`, confirmed “ok perfetto”. Approves a reactive checkbox parameter that sets only the active switch track color; omission/null uses the theme, the off state remains theme-controlled, and `color` retains text styling. Extends the checkbox mode contract without a new widget or theme alias.


Automatic formlet label columns — owner, 2026-10-17: “ok fai adattare automaticamente la larghezza delle label nel formlet alla più larga per ogni colonna, mantenendo i campi allineati. lbl_width solo se esplicito e togli le larghezze fisse dalla gallery”. Formlet owns intrinsic alignment of left labels per rendered column; explicit lbl_width remains an override. Recompute on label/column/container changes without replacing fields or Data. Gallery demonstrates this library behavior with formlets instead of fixed label tracks. Supersedes the gallery-only fixed-width alignment workaround; no publication authorized.


Full input validation — owner, 2026-10-17: “tutte le validazioni”, followed by “Motore completo; DB/grid nel loro filone”. Supersedes the basic-validation deferral of custom/remote rules in §11.84. Port the shared ordered validation engine, transformations, per-rule conditions, warnings, custom callbacks, asynchronous RPC validators and acceptance/rejection callbacks. Preserve rejected drafts and the last accepted Data value. Reuse Source activation, Logic, RPC and the existing single ControlAdapter Data writer. `validate_nodup`, `validate_exist` and `validate_gridnodup` remain explicitly deferred to DB/grid. This does not introduce a form persistence/save service, dependencies or publication.


Responsive gallery — owner, 2026-10-17: “ok procedi con la modalità mobile della gallery: esempio a tutta larghezza, menu a scomparsa e viste Esempio, Codice e Inspector separate, mantenendo gli stessi dati. sistemala in entrambe le versioni python e js”. Approves responsive presentation in the shared gallery, with the existing iframe and Data retained across view changes. Gallery-specific navigation and presentation stay in gramlot-examples, using Source and Bag state under the existing gallery behavior boundary. Core supplies the device-width viewport in both server bootstraps and a dynamically docked presentation of the existing inspector; docking/hiding must not recreate its runtime or selection. Desktop presentation remains available at wider widths. This extends the earlier same-iframe touch preview to the gallery shell itself; no dependency changes or package publication are authorized by this increment.


Gallery language correction — owner, 2026-10-17: “si correggi tutte le etichette in inglese e aggiorna entrambe le gallery e lo zip serverless”. Gallery interface labels are English: Example / Code / Inspector and Normal / Mobile. This supersedes the Italian captions used in the preceding responsive-gallery implementation without changing its behavior. Updating the examples package, both hosted galleries and their serverless ZIP is explicitly authorized; the core runtime is unchanged.


CI-triggered gallery updates — owner, 2026-10-17: “ok ora facciamo partire l’aggiornamento delle due gallery e dello zip direttamente dalla CI quando finisce la pubblicazione, senza aspettare il controllo ogni 10 minuti”. Approves replacing periodic release polling with a workflow triggered by successful completion of Publish release in each of the four product repositories. Preserve registry/version gates, coordinated Python/Node/serverless generation, browser checks and rollback. Bounded retries for a received event handle registry propagation and concurrent release events. No new package release or framework behavior is required. Owner subsequently confirmed “Sì, autorizzo questo accesso ristretto” for the dedicated gramlot-gallery-ci account, its sole privileged update command and a distinct SSH key in each of the four GitHub repositories; arbitrary shell commands, uploads and forwarding remain forbidden. This explicit confirmation resolves the earlier automatic approval-review block.


Container presentation constraint — owner, 2026-10-18: after requesting legacy/PoC analysis for borderContainer, tabContainer and stackContainer in 0.4, the owner clarified “dovremmo ottenere il risultato solo con operazioni di cambio dimensioni, nascondendo ecc. ma non dovremmo toccare il DOM o i dati o il Source. L'optimum sarebbe farlo solo di CSS” (spelling normalized), then requested deeper analysis including Dojo. Layout and panel-selection presentation must preserve content element identity, tree position, component instances, Source and business Data; prefer CSS geometry/visibility. This rules out layout-driven removal/reparenting, reconstruction and save/restore caches. Explicit structural insertion/deletion is a separate operation. This clarifies the requested design direction; it does not approve the detailed 0.4 APIs or authorize implementation/publication. The analysis and proposed contract are recorded in private gramlot-meta, GM-035.


Container drawer clarification — owner, 2026-10-18: “ci sono entrambe le cose: lo splitter_ e il concetto di drawer che vorrei portare identico. nel legacy nota anche framepane che è un border container più personalizzato” (spelling normalized). Preserve legacy drawer behavior in the proposed container port and include splitter_* configuration and framePane in the investigation. The legacy region-collapse behavior is the baseline; a mobile overlay must not silently replace it. This extends design scope, not approval of an unreviewed API, dependency change or implementation. Evidence and unresolved splitter_* forwarding are recorded in GM-035 §060.


Container author-surface confirmation — owner, 2026-10-18: “ok aggiorna il contratto mantenendo questi parametri legacy, drawer e framePane, poi fammi vedere la sintassi Python completa prima di implementare”, with splitter_* recalled as a possible experiment. Retain legacy design, liveSplitters, persist, regional splitter/minSize/maxSize, drawer and drawer_* handle styling/placement, and framePane named regions/default center in the proposed port contract. Do not introduce an unverified generic splitter_* namespace or expose Dojo's internal _splitterClass. GM-035 §065 records exact evidence and Python review examples. This supersedes the preceding provisional requirement to retain splitter_*; implementation must wait for the requested syntax review. Persistence plumbing and other unconfirmed detailed policies remain open.


Always-live splitters — owner, 2026-10-18: “si lo terrei sempre live e forse non metterei il parametro” (spelling normalized). The container contract resizes panels continuously during dragging and exposes no liveSplitters parameter. This supersedes retaining liveSplitters in the preceding legacy-surface confirmation. Deferred resizing is outside scope; no runtime implementation authorized by this clarification. GM-035 §070 records the change.


Border-first scope — owner, 2026-10-18: “comunque splitter_ lo lascerei nel perimetro subito perché può essere comodo”, then proposes an increment limited to borderContainer. Include splitter_* customization in the initial container design as an intentional Gramlot addition, without claiming verified legacy forwarding; it supersedes exclusion of that namespace in the preceding author-surface record. Keep always-live resizing and drawer behavior. Stage tabContainer, stackContainer and framePane afterward. Exact styling API and implementation remain subject to the requested syntax review. Core 0.3.1 is already marked released; the mentioned number cannot be reused. No implementation, version bump or publication authorized here.


Border implementation — owner, 2026-10-18: “ok procedi con borderContainer per la 0.3.2, con splitter sempre live, splitter_ e drawer come nel legacy. aggiungi esempi nella gallery e verifica i test”. Authorizes the bounded core layout increment and connected Python/JS/serverless gallery examples and tests. Include the ordinary contentPane needed for border regions, existing component/Source projection, CSS geometry, live pointer/keyboard splitters and drawer styling/placement. No tab/stack/framePane, dependency edits or publication. 0.3.2 is the intended release target; no release is claimed by implementation.


Drawer authoring defaults — owner, 2026-10-18: “si confermo drawer_minimize. procedi con questi default, aggiorna il contratto e gli esempi nella gallery python così li provo”. drawer_minimize is boolean, default false. drawer_label is visible, small and oriented automatically (vertical on left/right; horizontal on top/bottom). drawer_icon remains visible and upright. With drawer_minimize=true only the caption is hidden until hover/keyboard focus; touch keeps it visible. Handles have no border, with white captions on dark fills and dark gray on light fills. This supersedes requiring drawer-reveal/drawer-rotated classes for authoring these behaviors; those are internal presentation details. CSS tokens remain optional theme controls. Iteration verification is Python-gallery-only until owner satisfaction and final release qualification; no publication is authorized.


Drawer mobile resting presentation — owner, 2026-10-18: “ok correggi solo l'errore: etichette compatte a riposo anche su mobile, mantenendo zoom e transizione quando interagisco. verifica nella gallery python”. Clarifies the drawer-default amendment: touch-visible text must not force the hover-expanded resting box. Keep zoom/transitions on interaction and the same panel open/closed state; no mobile overlay or automatic region collapse is authorized.


Border notifications — owner, 2026-10-18: “confermo closable_change anche per i drawer e splitter_resize. aggiorna il contratto e procedi con questi eventi sul border, con un esempio nella gallery python poi pensa a tab e stack container”. Authorizes the reviewed border notifications through existing Source publish/subscribe and the bounded Python gallery example. Region emits closable_change after an effective visibility change; container emits splitter_resize after an effective completed user resize. No new regions-Bag orchestration, tab/stack implementation or publication. Tab/stack planning continues separately.


Tab/stack implementation — owner, 2026-10-18: “si confermo: closable elimina il pannello dalla Source ma conserva i Data. aggiorna il contratto e procedi con tab e stack, con esempi nella gallery python”. Approves the reviewed shared selection contract (selectedPage/pageName, selected index; hiding/showing/selected notifications), closable Source removal with business Data retained, synchronous onClose veto and closing/closed notifications, and Python-gallery implementation. Tab adds a tab strip to shared mounted-panel selection; stack has no hidden strip. This supersedes the tab/stack implementation deferral above. FramePane, regions-Bag orchestration, release/publication and final JS/serverless example alignment remain outside this increment.


Tab presentation — owner, 2026-10-18: “si confermo, procedi con tabMode, tabPosition, icone e badge reattivi. aggiorna il contratto e aggiungi esempi nella gallery python, curando bene mimi e joanna”. Approves tabMode=tabs/underline (default tabs), tabPosition=top/bottom/left/right (default top), and panel icon, badge and badge_color metadata, including Data bindings. Extends the selected-container presentation scope; mounted Source/Data/DOM and the selection/closing contract remain unchanged. Python-first examples and visual qualification in mimi/joanna; no release/publication.


Gallery composition — owner, 2026-10-18: requests richer container examples, a dedicated drawer demo, a clear explanation instead of the Mobile preview panel, and an index composed with the new containers and drawers. Authorizes that Python-gallery iteration using the approved components and existing index services. Actual responsive/touch support remains; the iframe and its Data survive explanation/preview switches. No publication or final JS/serverless qualification is authorized.


First guided gallery demo — owner, 2026-10-18: “procedi con una prima demo guidata dei drawer nella gallery python, con pannello sotto, spiegazione passo passo e voce opzionale”. Authorizes a bounded gallery teaching tool for l04: Source-authored lower drawer and controls, declarative steps changing the example's Data through existing bindings, and optional browser speech reading the same English explanation. The gallery owns sequencing, cancellation and speech lifecycle; no event recording/replay API, new core proxy or general component is approved. Stop leaves current example values; no iframe reload or automatic Data rollback. Python verification first; no publication.


Drawer default — owner, 2026-10-18: “genericamente di default i drawer devono avere l'etichetta minimizzata”. Supersedes the earlier drawer_minimize=False default: omitted drawer_minimize now means True; explicit False keeps a caption visible. Icons remain independent and visible. Existing touch readability, compact rest state and interaction zoom remain unchanged. The gallery teaching handle uses a short caption and compact theme variables. Owner also requests beginner-oriented explanations instead of terse implementation/checklist prose; the current Python container lessons and first guided tour are rewritten as tutorials, without extending playback to other demos.


Drawer thickness and unified caption — owner, 2026-10-18: “se c'è l'icona sta comunque col testo e se l'etichetta si minimizza l'icona scompare anche lei”. Supersedes the always-visible independent icon slot. Minimize collapses icon and caption together to the thin grip, reducing width on side handles and height on top/bottom handles. Expanded content stays compact, with the icon in the same flow as the text; no square icon minimum. Explicit non-minimized handles, touch readability and interaction transitions remain supported.


Source inspector structural editing — owner, 2026-10-18: “va bene, procedi con queste modifiche all’inspector: + e - sul Source, dialogo per aggiungere elementi, drag dei rami e undo/redo per tutte le modifiche”. This explicitly approves Source-only structural editing: hover/focus child insertion and subtree removal, a dialog choosing an installed widget/container or an HTML tag, branch reordering/reparenting, and Undo/Redo for inspector Source/Data value and attribute edits and these structural operations. It extends the scalar-only editing scope of 11.61 and the provisional tree/bridge contracts of 11.62. The existing Styles trial retains its separate preview/reset lifecycle. Implementation uses the owning page's public Source/Bag and Builder APIs, the shared page agent, and Source/Data/named Logic for the inspector controls. The tree handles native drag gestures internally; it emits an intent and never mutates application state itself. This is inspector edit history, not a general application transaction system: external changes must not be overwritten, and application effects triggered by Source changes are not rolled back. No dependency-source edits, publication or deployment are authorized. Owner visual acceptance remains distinct from implementation verification.


Review repairs and consolidation — owner, 2026-10-18: “ok procedi con le cinque correzioni e poi con la pulizia strutturale, mantenendo automatismi e default sensati. aggiungi i test mancanti e verifica nella gallery python”. Approves GC-070 §1365 R01–R08 repairs: validate required container child attributes before inspector insertion; keep keyboard order aligned with Source; derive drawer contrast and intrinsic dimensions from effective styling; separate guided review from execution; consolidate existing gallery selection/state and renderer component responsibilities. No new authoring API, general replay system, dependency edits or publication. Python-gallery verification remains the acceptance surface.


Tab strip alignment — owner, 2026-10-18: “Sì, aggiungi tabAlign”, confirming the proposed tabAlign=start/center/end, default start. It aligns entries along the strip: horizontal start/center/end and vertical top/center/bottom, independently of tabMode and tabPosition. Supports the existing Data-binding contract and Python-gallery comparisons; no panel replacement, dependency changes or publication.


### Numeric border dimensions and live binding — owner, 2026-10-18

Owner: “esatto, lo splitter deve aggiornare lo stesso valore numerico tramite il
binding, così si aggiorna anche lo slider. aggiorna il contratto e correggi il
componente e l’esempio”. Confirms the preceding numeric-pixel proposal: regional
width (left/right) and height (top/bottom) accept finite nonnegative numbers,
interpreted as pixels by borderContainer. A plain reactive pointer to that numeric
value is bidirectional: each effective live splitter resize, including keyboard
resizing, writes the constrained number through the same Source binding. Relative
paths and Data-node attribute pointers retain the existing binding semantics.
The declaration and mounted content are preserved; no separate regions Data Bag
or application controller is introduced. Literal dimensions and read-only pointers
do not write Data. Existing CSS string dimensions remain supported; transformed
pointers remain read-only, without inverse parsing or unit conversion. The numeric
path is the gallery's primary slider/splitter example in Python and JavaScript.
This supersedes the earlier border increment's exclusion of automatic Data writes
for this bounded numeric dimension binding. It does not extend notification timing:
splitter_resize still fires after a completed gesture, with CSS pixel strings.
Persistence and drawer behavior otherwise retain their existing contracts. No
package release or deployment is authorized by this implementation request.


Release authorization — owner, 2026-10-18: “bene, pubblica la correzione e aggiorna entrambe le gallery e lo zip serverless, poi verifica che anche online slider e splitter siano sincronizzati”. Authorizes the bounded core/examples correction release, both hosted galleries and their downloadable serverless ZIP. The implementation scope above is unchanged.


### Slider correction of external values — owner, 2026-10-18

Owner: “esatto, aggiorna il contratto e lo slider così corregge anche i valori
esterni secondo lo step, senza cicli, e verifica nell’esempio che splitter e slider
rimangano sincronizzati”. For horizontalSlider and verticalSlider, the native
range's finite numeric value after applying min/max/step is also the bound value.
An external finite number, including initial Data and subsequent limit/step
changes, is corrected through the existing plain reactive value pointer when it
differs. The native range defines step anchoring, rounding and bounds. Equal
values are not written again, and correction is guarded against reentrancy.
Literal and read-only pointers are not written; other input controls retain their
existing projection contract. This supersedes the simple-input increment's
presentation-only normalization for these two sliders. It adds no splitter step,
parallel Data state or application controller. Controls sharing a path must have
compatible range constraints; conflict resolution between incompatible constraints
is not introduced. No publication or deployment is authorized by this request.


Release authorization — owner, 2026-10-18: “bene, pubblica anche questa correzione e aggiorna entrambe le gallery e lo zip serverless, poi verifica online che lo slider corregga i decimali dello splitter”. Authorizes the bounded slider quantization correction release, both hosted galleries and the regenerated serverless ZIP, followed by live browser verification.


### Amendment 11.85 — Method name resolved from the page; one request in flight per Source node — 2026-10-19

Owner decisions of 2026-10-19, taken in the coordinating chat of the review of the
0.3.5 releases. Changed principle: the method of `remote`, `dataRpc` and `dataRemote`
and the handling of their requests. Superseded: 11.60 (fixed literal method of
`remote`) and the literal-method contract kept by 11.66; the rule "the latest call
of a node wins" of 11.58 item 5 for `dataRpc`; the latest-wins rule of
`remoteSource` (GC-210 P24) and the cancellation of `remote` and `dataRemote`
requests of 0.2.17.

1. Method name. `remote`, `dataRpc`, `dataRemote` and `gramlot.src.remoteSource`
   name the method with a string, `"method"` or `"a.b.c.method"`, always resolved
   from the page; never an object reference. A `^`/`=` pointer is accepted on the
   three constructs, and the documentation warns that a reader of the Source no
   longer sees the method. An empty or `null` name, or a name outside the syntax,
   is an error when the request is sent; "no method yet" is written with `_if`.
   The core syntax is `REMOTE_NAME`: segments of an ASCII letter followed by ASCII
   letters, digits and `_`, separated by `.`, the same portable pattern in Python
   and JavaScript. The owner decided that the syntax belongs to the server; its
   declaration by the server is a later phase of the same review.
2. Resolution. Every segment before the last is a public attribute (its name does
   not start with `_`), with no marker for now; a property getter runs when a
   request names it (accepted effect). The last member is declared with `@source`
   or `@endpoint` (JavaScript `registerSource` or `registerEndpoint`), whose `auth`
   rule is the only authorization of the request. In JavaScript every object on the
   path is an instance of `Exposed`, a base class holding only the two markers,
   which `Page` extends; in Python the objects are ordinary (accepted asymmetry:
   the decorators are functions). A member inherited from `Object`, such as
   `constructor`, never leads to a method; both conformance checks verify it.
3. Requests. One request is in flight for each Source node. It always finishes and
   its answer is applied (fragment mounted, value written, `_onRemote` or
   `_onResult` run). The first change during the flight waits with its method and
   parameters of that moment; later changes do nothing while one waits; at the
   answer the waiting request is sent. Only the removal of the node, the close of
   the page and the `timeout` of `dataRpc` abort a request. Accepted effect: the
   content can stay behind the Data until the next change.
4. `_onCalling` applies to `dataRpc`, `remote` and `dataRemote`; a result `false`
   makes no call, as in the legacy. The state of the requests is reached from
   `this` (the Source node) through one object, `node.requests`: `inflight`
   (`method`, `params`, `sentAt`, `cancel()`) and `pending` (`method`, `params`),
   null when empty; `cancel()` makes the node ignore the answer. Provisional, decided
   by the coordinator on the owner's delegation of the same day and to be reviewed
   after this implementation: after a cancel inside `_onCalling` the new call is
   sent at once; the `_onCalling` of `dataRemote` runs before each load;
   `remoteSource` has no debounce.
5. `_if` is a readiness condition, as in the legacy: false makes no request,
   cancels nothing and leaves the content unchanged; `_else` stays inline code.
6. `_delay`, `_timing`, `_userChanges` and `_onCalling` are control attributes of
   `remote`. `_delay` is a debounce that cancels only the scheduled call, never the
   request in flight. No default delay; the documentation suggests `_delay`.
7. The callback and cache names stay those of the legacy, per construct:
   `_onResult` and `_onError` on `dataRpc`, `_onRemote` and `_cachedRemote` on
   `remote`, `cacheTime` on `dataRemote`.

The names `Exposed` and `node.requests` were chosen by the implementation and
confirmed by the owner on 2026-10-19 (GC-225 §010). No release or deployment is
authorized by these decisions.

Rules: [GC-095 §100](public/098-server-calls.md#gc-095-100),
[GC-095 §105](public/099-remote-content.md#gc-095-105). Contract: GC-230 §015.
Status: GC-070 §1440.


### Amendment 11.86 — `Logic` is optional in a logic module — 2026-10-19

Owner decision of 2026-10-19, taken in the coordinating chat of the review of the
0.3.5 releases: "Facoltativa: si scrive solo se serve". Changed principle: the
`Logic` export of a JavaScript logic module. Superseded: the sentence of 11.55 item 1
"beside a Python page it exports `Logic`: the browser rejects a module without it,
naming the file".

1. A logic module (the page module `foo.js`, `foo_aux.js`, a `js_requires` resource)
   exports `class Logic` only when the page has logic methods. A module without the
   `Logic` export has no logic methods; its group, when it names one, exists with no
   method. A `Logic` export that is not a class stays an error naming the file.
2. A misspelt export (`logic`) is not an error at load: it shows when a `func="..."`
   names a method, and the error names the method and the resources of the group.
3. The servers do not change: Python sends `foo.js` beside `foo.py` without reading
   its exports; the JavaScript `GramlotFileServer` sends the page module only when it
   exports `Logic`, else `foo_aux.js`.

No release or deployment is authorized by this decision.

Rules: [GC-095 §060](public/097-data-binding.md#gc-095-060),
[GC-090 §030](public/090-classes-and-hosts.md#gc-090-030). Status: GC-070 §1450.


### Amendment 11.87 — Operations shared by the adapters, server-declared name syntax, server adapter, base theme, synchronous call — 2026-10-19

Owner decisions of 2026-10-19, taken in the coordinating chat of the review of the
0.3.5 releases (review plan decisions d-adapter-api, d-bom, d-owner, d-theme and
d-pointer-separator; the synchronous call and the `sync` attribute of `dataRemote`,
sent by the coordinator on the same day). Changed principles: the division of the
server code between the core and the adapters, the name syntax, the client transport,
the theme of a page and the read of `dataRemote`. Superseded: 11.58 item 2 (the
bootstrap config `{pageId, rpcUrl, closeUrl, rootId, capabilities}`), item 3 (an
evaluator that knows only the owner) and item 4 (the client sends through
`HttpTransport` or an injected transport); 11.48 item 3 (load order "`Page.css` URLs
as written, then the companions"); 11.85 item 1 (the core syntax `REMOTE_NAME`, the
server's declaration left to a later phase); 11.59 and 11.85 item 3 for `dataRemote`
where they say a read never waits; the GC-230 §135 sentence that allows a null owner
for every HTTP request.

1. Two levels (d-adapter-api). The core holds what every server shares, the
   serverless Worker included: `GramlotServer.decode_body`/`decodeBody` (the request
   body as UTF-8), `call(text, owner=…, identity=…)`, `close(text, owner=…)` (the close
   message), `open_page`/`openPage` (which maps `<path>/index.html` to `<path>/`),
   `close_all`/`closeAll`, `theme_file`/`themeFile` (the file of a `/themes/` URL; on
   `GramlotServer` since review p4d, because it does not read the pages folder) and
   `GramlotFileServer.companion_file`/`companionFile`. Everything only HTTP adds
   (methods and 405 with `Allow`, `Cache-Control`, the owner cookie, media types,
   shutdown) belongs to the bases of the adapters in gramlot-py-server and
   gramlot-js-server.
2. Byte order mark (d-bom). A request body that starts with the UTF-8 byte order mark
   is accepted everywhere: the core decoding removes it. The conformance checks it.
3. Owner (d-owner). Over HTTP each browser has its own owner; a null owner for every
   request is not allowed. The Worker keeps the null owner.
4. Identity. The identity of a request (the avatar of a login) travels with the call:
   `call(text, owner=…, identity=…)` gives it to `evaluate_auth(rule, owner=…,
   identity=…)`; the server keeps nothing of it, so an adapter never stores it on the
   shared server.
5. Name syntax (d-pointer-separator). The syntax of a method name belongs to the
   server: `GramlotServer.name_syntax`/`nameSyntax`, a `NameSyntax`, is a portable
   regex in the format of genro-builders, carried by the bootstrap (`nameSyntax`) to
   the browser, where the `remote` helper and the names read from Data are checked
   with it. The core default `NAME_SYNTAX` is the syntax of 11.85 item 1.
6. Server adapter (d-pointer-separator). `gramlot.serverAdapter` holds the
   server-dependent behaviour of a page; the core consults it, page authors do not.
   The server names the module of its class in the bootstrap
   (`resources.serverAdapter`), imported through the import map; the core
   `ServerAdapter` realises HTTP. It creates the transport of `gramlot.rpc`, whose
   contract is `call`, `close` and `dispose`, all required.
7. Theme (d-theme). Every page loads a theme before its CSS: the base theme of the
   server (`css_theme`/`cssTheme`, default `gramlot-base`, `False` for none), unless the
   page sets `css_theme` (a theme name, or `False` for none). `Page.css` is the CSS
   added after the theme. Load order: the theme, `Page.css`, the companions; each URL
   once in its last position.
8. Synchronous call. `gramlot.rpc.callSync` waits for the answer, as the legacy
   `genro.serverCall` without callback, on a transport that declares
   `supportsCallSync` (HTTP, with a synchronous `XMLHttpRequest`); any other transport
   throws. `dataRemote` gets the legacy attribute `sync`, default true: on such a
   transport an expired read calls synchronously and returns the value through the
   resolver's own `resolve`. On a transport without it (the Worker) the read stays
   asynchronous: a debt for the plan of the asynchronous resolvers. `dataRpc` and
   `remote` stay asynchronous. Browsers deprecate the synchronous request and it blocks
   the page; a later step aims to avoid synchronous calls.

The names chosen by the implementation (GC-225 §010: `ServerAdapter`,
`createTransport`, `NameSyntax`, `callSync`, `supportsCallSync`, `decode_body`,
`close`, `companion_file`, `theme_file`, `theme_css`) were confirmed by the owner on
2026-10-19. The "no theme" value `False` still awaits the owner's confirmation. No
release or deployment is authorized by these decisions.

Rules: GC-230 §010, §015, §030, §045, §120, §125, §135, §145, §150;
[GC-090 §017](public/090-classes-and-hosts.md#gc-090-017),
[GC-090 §020](public/090-classes-and-hosts.md#gc-090-020),
[GC-090 §030](public/090-classes-and-hosts.md#gc-090-030),
[GC-095 §105](public/099-remote-content.md#gc-095-105),
[GC-096 §005](public/096-themes-and-css.md#gc-096-005). Status: GC-070 §1455.


### Amendment 11.88 — Shared Source identity and coordinated release — 2026-10-20

Owner: “facciamo un lavoro coordnato con builders python e js”; to using
`nodeId` as the sole Source identity attribute in both languages, including
Python `pane.div(nodeId="…")`, the owner answered “Sì, nodeId in entrambi”.
The canonical Source identity attribute is `nodeId`. This supersedes the
`node_id` spelling in earlier Source/binding contracts. DOM `id` stays separate,
symbolic paths such as `#editor` keep their meaning, and ordinary methods retain
`node_by_id` in Python / `nodeById` in JavaScript. No old-name alias or automatic
serialized-Source conversion is approved.

For this migration §14 permits source changes in genro-builders and
genro-builders-js, then Gramlot and the connected gramlot-examples consumers.
Bag source remains outside scope. Owner release authorization: “peer ora va bene
cosi : sistema cosi e facciamo le release con questi nomi”. This authorizes the
coordinated source push, consolidation and package releases with these names,
including the necessary gallery/example migration and normal release workflows.
Other proposed renames are deferred. Historical records retain dated spelling.

### Amendment 11.89 — Language words, system parameters and namespaces — 2026-10-20

Owner: “in linea di massiam le cose che potremmo considerare parile del
linguiaggio nostro sono camel”. Shared camelCase is the default for Gramlot
language words in Python and JavaScript; ordinary Python APIs/local variables
keep their language conventions. This supersedes applying language-specific
snake_case/camelCase conversion indiscriminately to declarative vocabulary.

Owner confirmed “si” to retaining `_onCalling`, `_onResult`, `_onError`: the
leading underscore distinguishes framework system parameters from application
arguments. Owner then specified “node_label resta snake è un nome con ul name
space node: la label del ode” and “anche node_position e target_id seguono lo
stesso criterio del namespace, quindi restano così”. Those three names retain
their underscore namespace separator and current semantics. The separately
confirmed `nodeId` spelling is unchanged. No additional names or prefix families
are renamed in this release. This defines naming, not a new namespace/object API.


### Amendment 11.90 — reusable frame and filesystem index verification (2026-10-20)

Owner instruction: “bene procediamo con questa struttura e usiamo la gallery per verificarla”, following the explicit region, panel, URL and index-filename confirmations recorded in GC-070 §1535. Implement and verify `FramePage` → `IndexPage` → gallery in Python and JS. FramePage declares center and the optional top/bottom/left/right hooks; each defined hook configures and populates its contentPane. IndexPage adds a Bag-backed tree and retained tabContainer panels. `panel(pane, node)` builds the first panel for a selected URL; subsequent selections reuse it. The default panel is an iframe. Directory children may be lazy resolvers and a directory may independently have its own index.py/index.js page.

This supersedes the former IndexPage-specific header/footer presentation: the gallery owns its title and Inspector above, Code to the right and Settings below. Navigation/Code labels belong to the shared drawers. The bottom Settings drawer supersedes the native popover decision in 11.84. Core owns the reusable frame/navigation coordinator; gramlot-examples owns filesystem catalogue discovery and gallery presentation; integration repositories stage the corresponding page routes and Logic. No direct filesystem access enters core, no Builder/Bag changes are authorized, and no tab limit, LRU eviction, publication or deployment is included. Verification does not imply final owner acceptance.


Drawer presentation follow-up — owner, 2026-10-20: “le linguette dovrebbero essere minimizzate … 3 pixel o 4 … opacity bassa … lo zoom deve essere con transizione … apertura dei drawer … transizione”. Approves thin translucent resting gallery grips and shared animated reveal/open/close, using existing drawer theme tokens. Gallery captions are minimized, superseding the always-visible gallery caption choice in the initial FramePage verification. Retain touch readability, reduced-motion support, live resizing and the existing Source/Data lifecycle. No new authoring API or publication.


Intermediate release scope — owner, 2026-10-21: “prima di farlo facciamo release internmedia di quanto c'è fin ora. la quida deve essere nel repo”, narrowed to “Solo tree, pagine, gallery e guida”. This authorizes the bounded coordinated release and its necessary Python/JavaScript integration updates; database selectors, Genropy experiments and editor ports are excluded. Owner additionally confirms “Sì, adegua il contratto prima della release” for NavigationResolver alignment with the published resolver lifecycle, retaining lazy directory loads, cache and cancellation. This supersedes the no-publication limitation of the earlier implementation checkpoints only for that bounded scope.


Editor release authorization — 2026-10-21: owner asks “possiamo fare una release a questo punto ?” after the accepted remote-edit gallery trial. Authorizes coordinated release of the implemented editor/IDE/gallery scope and required integrations, preserving prior exclusions of database selectors and legacy experiments. Existing release-triggered gallery deployment gates remain unchanged. This is publication authorization for the agreed implementation, not an architecture amendment or authorization to publish genro-typst.


### Audit runtime and security correction — owner, 2026-10-22

Owner instruction: “Sì, procedi con la prima tranche e le correzioni di sicurezza confermate, aggiungi i test di regressione e verifica tutto. Per drawer_label manteniamo HTML sanitizzato.”

Approved scope: shared runtime Bag identity for bundled stores and validator results; binding ownership before attr_* expression installation; remote declaration removal and its scheduled work; SVG node publication through the root builder; Python page module registration, reload and shutdown cleanup; sanitized HTML drawer labels; refusal of javascript: in native form action; and preventing Data from supplying script-element executable content. Regression tests and complete core qualification are included.

This extends 11.53's browser-run checks to native form action (html_action) and script-element text/URLs. Script content must be literal Source; the live runtime activates it at Source reception and rejects subsequent replacement. Safe drawer HTML is preserved using the tree-caption DOMPurify policy, superseding unsanitized drawer HTML. The iframe srcdoc contract of 11.54 is unchanged. First-party source edits, parent-frame trust policy, additional embedding/SVG attack surfaces, Typst restructuring, general refactoring and publication are outside this correction.

<a id="gc-000-jsr-suspension"></a>

### JavaScript distribution through npm only — owner, 2026-10-22

Owner confirms: “sospenderei e basta. teniamo solo npm. piu semplice”. Suspend JSR publication for Gramlot core and retain npm as its sole JavaScript distribution channel; Python distribution stays on PyPI. Remove the JSR publication job, release-version requirement and dedicated packaging/check configuration, and align maintained installation and contributor documentation. Existing registry versions and dated release records remain available. This supersedes earlier core JSR publication requirements, including the optional-channel decision of 2026-10-20; the historical JSR dependency-range exceptions do not apply to the current npm distribution. No changes to Bag, Builders, TYTX or integration repositories, no registry deletion and no release/publication are authorized by this change.


### Bounded core correction release and follow-up priorities — owner, 2026-10-22

Owner requests closing the current release as implemented while retaining the review debts: “ora vorrei chiudere la release attuale a come è ora anche se abbiamo debiti come rilevato dalla review”. Publication scope is core on PyPI and npm, clarified by “no anche npm ovviamente”; “gramlot-js server e serverless possono attendere” defers releases of those integration packages. Python use cases have priority, and connected environments may realign less frequently. Existing CI-triggered gallery update policy remains in force. This authorizes release of the consolidated runtime/security corrections and JSR suspension, not unrelated local experiments or closure of outstanding audit items. Full qualification precedes publication.

The following work is Gramlot Catalog and the requested dialog, floating, labelgroup if absent, and copy button, with existing implementations checked before porting. Owner confirms the Catalog maturity meanings with “Sì, confermo”: Alpha means usable with essential review and declared limitations; Beta means a consolidated contract and broader functional verification; Stable means complete review and explicit acceptance; unassessed entries remain Unclassified. The requested Catalog includes the component/library tree, status, annotations, JavaScript implementation and parameters; visual-editor and Inspector insertion should offer a dedicated parameter form. Persistence and implementation design remain open; no component receives a maturity level from publication alone.

### Group container identification — owner, 2026-10-22

For the requested dialog/floating/labelgroup/copy-button assessment, the owner
confirms "Sì, intendo groupBox" when asked whether labelgroup means the existing
labeled container grouping multiple fields. Treat this request as referring to
groupBox; it does not approve a new labelgroup component or alias. The remaining
component contracts require their bounded destination review.

### Dialog and floating priority and modality — owner, 2026-10-22

Owner clarifies: "si scusa intendevo prima vedomo dalog e floating. per dialog
esamina legacy per vedere tutte le possibilita. tieni presente che vorrei poter
fare muovibile per spostralo e resiszble . pero impedisce di usare altro".

Prioritize the dialog/floating legacy assessment over the proposed copyButton
slice. The dialog must support moving and manual resizing while retaining modal
blocking of other page content. This establishes those requirements without
approving all legacy options, the new API names/defaults or a blanket legacy port.
Python authoring priority is unchanged. GC-070 §1620 records evidence and open
contract choices; publication remains outside this assessment.

### Dialog closing and additional inventory — owner, 2026-10-22

Owner replies "ok. poi vorrei che tu inventariassi anche frame pane e slotbar"
to the proposal that dialog X/Escape initiates an application-interceptable close
request, permitting refusal or confirmation, with normal closure when no handler
intercepts. This confirms that behavior; it does not choose callback names,
asynchronous execution semantics or unrelated dialog defaults.

Add framePane and slotBar to the legacy/PoC/core inventory. Dialog and floating
retain priority; this inventory request does not approve wholesale legacy
implementation or a FrameForm/database port. GC-070 §1625 records the comparison.

### SlotButton frame recipient and sender identity — owner, 2026-10-22

Owner replies "ok" to the concrete proposal: "possiamo conservare il concetto
legacy di contenuto designato come destinatario del frame, aggiungendo
un'identificazione chiara del mittente", following the legacy routing explanation.

A frame's slotButton publishes a command to the content explicitly designated as
that frame's recipient, preserving the legacy frameTarget concept. The message
explicitly identifies the originating button. The button publishes the request;
the recipient owns the operation. This supersedes the unconfirmed proposal that
the center-region node must always be the stable recipient.

This confirms responsibilities and routing semantics, not exact payload field
names, registration syntax, legacy topic concatenation, fallback routing or a
second messaging implementation. Those details must align with the existing
publish/subscription contract and GC-225 before implementation. No publication.

### Dialog and floating window structure — owner, 2026-10-22

Owner specifies: "ora un dialog o un foating hanno sempremuna title bar col botone
chiusura collasso e magari anche maximize, il resize handler e al cnetro un frame
pane che volendo mi consente di mettere ad esempio una top bar con certi slotbutto
e una botton bar con altri".

Both dialog and floating have window chrome: a title bar with closing and collapse
controls, a resize handle, and an internal framePane. The framePane allows the
application to populate regions, including top and bottom bars with distinct
slotButtons. Window controls operate on the containing window; application
slotButtons retain the designated-frame-content recipient contract. The title
bar is separate from the application's framePane top region.

Maximize is an optional capability under consideration ("magari"), not a settled
default or complete maximize/restore contract. Modal dialog collapse behavior
requires clarification: the existing modal requirement must not silently become
nonmodal on collapse. Public API names, geometry state and component composition
details remain to be specified; no runtime implementation or publication claimed.

### Collapsed dialog remains modal — owner, 2026-10-22

Owner confirms: "Sì, il dialog resta modale anche quando è collassato; il floating
invece lascia usare il resto della pagina."

Collapsing a dialog to its title bar preserves modal blocking of other page
content. Its visible window controls remain operable. A floating window remains
nonmodal both expanded and collapsed. Collapse changes presentation, not the
interaction-blocking policy. This resolves the modal-collapse question in the
preceding window-structure decision; maximize and other pending API details are
not implicitly approved.

### Dialog and floating interaction defaults — owner, 2026-10-22

Owner specifies that collapse, resizing and movement are disabled by default but
can be enabled, then clarifies the scope: "per il dialog per il floating ttto attivo".

Default capabilities are therefore:
- Dialog: collapsible false, resizable false, movable false.
- Floating: collapsible true, resizable true, movable true.

These are configurable capabilities; the names above describe semantics and do
not settle the final authoring parameter spelling. This refines the earlier
window-chrome requirement: the title bar remains, but collapse controls and resize
handles are available when their capabilities are enabled, and title dragging
requires movement to be enabled. The earlier modal requirement is unchanged:
a dialog remains modal when collapse is enabled and used; a floating window
remains nonmodal. "All active" answers the three-capability clarification and
does not approve maximize or resolve its pending default. Closing keeps its
previously confirmed interceptable-request behavior.

### Nested bars and complete window/frame design — owner, 2026-10-22

Owner confirms: "Bene, manteniamo questa possibilità di annidare le slotbar e avere
più barre nella stessa regione. Ora prepara il progetto completo con la sintassi
Python proposta. troviamo il modo piu pulito di farlo ma la sintassie era molto
potente. l'unico punto e che era un acrocchio come realizzazione parte python
parte js. fatto in webcomponent dovrebbe venire meglio".

Preserve slotBars nested within named slot content and multiple independent bars
in the same frame region. Prepare the complete design with proposed Python
syntax, clean declarative authoring and Web Component runtime responsibilities.
This authorizes the design artifact, not automatic adoption of its syntax or
implementation of every legacy feature. GC-320 distinguishes confirmed behavior,
proposals, feasibility gates and remaining decisions. Runtime implementation and
publication remain separate.

### Extension packaging and fixed slotButton grammar — owner, 2026-10-22

Owner states: "io la registrazione la farei solo js. python 'riceve' da js la
grammatica, non la produce". Registration and component grammar originate in JS;
Python consumes generated definitions. This supersedes the Python registry
proposal in this discussion, not the existing JS-owned descriptor contract.

Owner supplies `from xxx.yyy import mygramlot` and
`class Page(GramlotPage): gramlots = [mygramlot]`, then specifies
"di default c'è il gramlot base". Select importable extension objects through
Page.gramlots; the base is implicit. The precise object, packaging, CLI syntax,
resource serving and bootstrap integration remain to be designed/implemented.
This does not amend 11.57's ownership of named css_requires/js_requires resources.

Owner replaces compact strings/generated button methods with explicit
`bar.slotButton("xxx:save")` and `bar.slotSpacer(size=12)` /
`bar.slotSpacer(flex=1)`, clarifying "i nomi sono solo quelli della grammtica base".
Use fixed grammar element names with registry keys as values, not generated
per-button grammar names or a context-switching grammar. Namespaces/group
registration are the reviewed direction; detailed registration lifecycle and
metadata are still proposals. This supersedes GC-320's compact-authoring
recommendation as the selected path; preserve it as historical proposal evidence.

Unknown-name rendering/diagnostics are deferred: after discussing a ??? button
and console warnings, owner says "decidiamo poi". No fallback or strict error
policy is approved. Nested bars remain confirmed, but the exact free-content
slot API is still proposed.

Owner requests "ok quindi potremmo fare un doc 'how to extend gramlot ?".
GC-325 records current foundations, selected contracts and remaining proposals.
This authorizes documentation, not runtime implementation, dependency changes
or publication. New API names must enter GC-225 before implementation.

### Source-based bars and menu expansion study — owner, 2026-10-22

Owner settles the bar/store comparison: "no va bene di fatto la slotbar diventa
un flex e i simfolo nodi hanno il resto". Keep ordinary Source children with their
own behavior/bindings; slotBar owns flex layout. A tree-style storepath renderer
is not the selected bar path. This resolves that comparison without approving
new parameter spellings or alternate runtime models.

Owner then proposes a spacer represented by an unnamed slotButton and observes
that slotBars resemble menus. These remain proposals: no approval is inferred
for removing slotSpacer, renaming the registry or merging menu and bar interaction.

Owner requests: "allora i vorrei che tu esaminassi i menu legacy e mettessimo
anche in ballo come riportarli qui". This authorizes a read-only legacy/core
inventory and a port proposal, recorded in GC-330 / PORT-0023. Core already
has the bounded local menu/menuline of PORT-0012. Existing split-dropdown,
Shift-selection and persistence contracts remain in force. General submenus,
context menus, registry sharing and Bag/resolver menus require bounded decisions
and implementation authorization. Dialog/floating priority is not superseded.

### Common menu system design — owner, 2026-10-22

Owner requests: "ok allora progettiamo un sistema comune per menu che mantenga
tutta la potenza del legacy, ma con una realizzazione più pulita. poi a partire
da quel vediamo se riusciamo a dire che una slotbar è di fatto un menu aperto".

Design the complete menu family, retaining the legacy capability inventory, and
evaluate the slotBar relationship from that foundation. This expands the design
assignment beyond a registry/local-menu increment; it does not approve all
proposed APIs, data projection or a menu/slotBar identity in advance. GC-335
records the common Source/entry/invocation proposal and presentation profiles.
Existing Source-based bars, single command execution, JS grammar ownership and
dropdown behavior remain constraints. Implementation, new public names and
publication require their explicit decisions.

### Common menu architecture confirmed — owner, 2026-10-22

Asked to confirm the common architecture with slotBar as the permanent
presentation, owner answers: "Sì, confermo. Ora vediamo la sintassi Python per
dichiarare un menu e usarlo anche come slotbar." The common Source family and
persistent-bar relationship are accepted. This supersedes their pending status
above and in GC-335. Exact syntax, registry metadata, projection details, state
timing and unknown-name behavior remain open. Python syntax design is authorized;
runtime implementation and publication are not.

### Common menu vocabulary and resolver priority — owner, 2026-10-22

Owner confirms "Sì, usiamo menu e menuline" and requests registered-key shorthand
menu.menuline("documenti:save") instead of repeated label/code. The common
vocabulary is chosen; identity defaults, exact signature and migration from the
existing positional caption still require design (GC-335 §060).

Owner adds "nel legacy la maggior parte delle volte il contenuto era un resolver
calcolato all'apertura". Treat resolver-at-opening menus as a primary design use
case, not a final optional increment. This supersedes the recommended ordering
that postponed all resolver content until after the common model. It does not
approve a cache policy, new resolver protocol, automatic remote calls or runtime
implementation. Bag/Source ownership and dependency boundaries remain in force.

Toolbar submenu clarification — owner, 2026-10-22: "tieni presente che i submenu
su una toolbar diventano menu". Permanent presentation belongs to the root;
descendant menus open as popups. Owner requests the paired Python example with
a resolver-backed submenu. GC-335 §065 supplies a design sketch, not runtime
implementation approval or acceptance of its remaining parameter/schema details.

Direct menu resolver — owner, 2026-10-22: "Sì, colleghiamo il resolver direttamente
al menu. Verifica come usare i resolver che abbiamo già e aggiornami l'esempio
Python per popup e toolbar senza dataRemote e scope aggiuntivi." The menu owns
its lazy resolver connection; authored dataRemote and extra scopes are not
required. Reuse existing resolver/cache/request contracts. GC-335 §§065–070
supersede the earlier scope-based example. Exact API fields and new menu runtime
integration remain pending; this authorizes verification and design/example work.

Direct-resolver syntax confirmation — owner, 2026-10-22: "Ok, confermo questa
sintassi. Ora definiamo come deve essere fatta la Bag restituita dal resolver,
con checked, disabled, separatori e altri sottomenu." Confirms the reviewed Python
example: menu/menuline, registered-key shorthand, bar presentation, and direct
menu resolver with resolver_* arguments, cacheTime and sync. GC-335 §065 is the
retrievable example. The new returned-Bag schema in §075 remains a proposal;
field defaults, identity rules and checked mutation are not implicitly approved.
No runtime implementation or publication is authorized by this design step.

Menu result schema and live state — owner, 2026-10-22: "Sì, lo schema va bene,
però checked e disabled vorrei poterli legare ai dati con i binding, non solo
calcolarli quando si apre il menu." Accepts GC-335 §075 with checked and disabled
supporting normal reactive Data bindings as well as literal booleans. This
supersedes its earlier literal-only restriction and pending-schema status.
Projection preserves these pointers for the normal Source binding runtime;
bound state updates independently of resolver cache/opening. No implicit
checked writeback is introduced: the command handler owns Data changes.
Menu projection and checked rendering remain implementation work; this design
confirmation does not authorize publication.

Menu hidden binding — owner, 2026-10-22: "Anche hidden dovrebbe poter usare un
binding, così posso mostrare o nascondere una voce in base ai dati, sia nel menu
che nella toolbar." Extends the confirmed GC-335 §075 live read-binding contract
to hidden, alongside checked and disabled. Literal booleans remain supported;
visibility follows Data without recalling the resolver, for popup and bar
presentations. Supersedes the earlier literal-only hidden field. This is a
design update; menu integration remains to implement.

Shared command registry name — owner, 2026-10-22: "Direi di chiamarlo
gramlot.commands.registerGroup, visto che vale sia per menu che per toolbar.
Ora definiamo bene il messaggio con sender, target, command, parameters e
modificatori." Confirms gramlot.commands.registerGroup as the shared registry
entry point, superseding gramlot.widgets.slotbutton.registerGroup in the design.
GC-225 records the convention. The request to define the message authorizes
design work, not automatic approval of field types or delivery semantics;
GC-335 §080 records the proposal. No runtime implementation is claimed.

Five-field command contract — owner, 2026-10-22: "Sì, confermo il contratto
a cinque campi. Aggiorna il progetto con queste decisioni e dimmi cosa resta
ancora da definire prima di implementare." Confirms the reviewed GC-335 §080
contract: sender and target are live SourceBagNode references; command is the
full registry key; parameters is a detached explicit argument snapshot; modifiers
contains shift/ctrl/alt/meta from activation. Delivery topic remains the registry
publish value, distinct from command identity. The envelope is read-only by
contract, Source references stay local, and handlers own Data mutations. Delivery
rechecks live recipient and visible/enabled state, with no global fallback.
Supersedes the earlier GC-320 payload proposal including frame. This instruction
authorizes project updates and an open-decision inventory, not implementation.

Collection loading lifecycle — owner, 2026-10-22: "ok", answering "Confermi
questo ciclo: stessa dichiarazione registerCommands usata dal preparatore per
esportare il catalogo e dal bootstrap per attivare i comandi della pagina?"
Confirms GC-325 §040: defineCollection exposes registerCommands(gramlot), with
static declarations collected in isolation during preparation and activated in
the page registry before app.start(). Python consumes generated grammar/catalogue
metadata through the selected gramlots descriptors; host integration supplies
packaged asset URLs to bootstrap. Imports do not activate global registries.
Concrete descriptor/manifest/CLI formats, identity and collision rules remain
open. This confirms the design lifecycle, not runtime implementation or release.

Collection identity and duplicates — owner, 2026-10-22: "ok", confirming
the preceding proposal: name identifies the collection; repeated inclusion of
the same collection activates it once; different collections with the same name
raise an explicit error rather than overwrite each other. This applies to the
selected page collection set, before command registration. GC-325 §040 records
the contract. Artifact identity verification and command-group/key collision
policies remain separate open details. No runtime implementation is authorized
by this design confirmation.

Duplicate command keys — owner, 2026-10-22: "ok", confirming the preceding
proposal: documenti:save and fatture:save may coexist; registering the same full
key twice is an explicit error, never an overwrite. Repeated inclusion of the
same collection does not register twice because collection activation is
deduplicated. Applies to the page command registry; command-group ownership
remains a separate open decision. Design confirmation only; no implementation.

Command namespace ownership — owner, 2026-10-22: "confermo", answering the
proposal that one collection owns each namespace. The collection registering
documenti defines its commands; other collections may use those commands but
must register their own under another namespace. Cross-collection additions to
an owned group are not allowed. This settles group ownership without imposing
equality between collection name and namespace. Runtime implementation remains
pending; publication is not authorized.

Cumulative Page.gramlots inheritance — owner, 2026-10-22: "ok", confirming
the example BasePage.gramlots = [documenti], Page(BasePage).gramlots = [report].
Page selects implicit base Gramlot plus documenti plus report, deduplicated by
the already confirmed collection rule. A subclass adds to inherited selections;
its declaration does not replace them. This confirms cumulative inheritance,
not a removal API or new multiple-inheritance precedence. Implementation pending.

Automatic collection dependencies — owner, 2026-10-22: "ok", confirming
that a collection can declare required collections, automatically included and
loaded before the requiring collection. Missing or circular dependencies produce
an explicit error. Pages declare only their direct collection choices; the
existing deduplication/collision rules also apply to required collections.
Dependency declaration syntax and generated packaging representation remain open.
This is design approval, not implementation or publication authorization.

Collection dependency syntax — owner, 2026-10-22: "ok", answering "Confermi
dependencies: [common]?" Confirms defineCollection.dependencies as a list of
imported collection objects, e.g. import common from "./common.js", followed by
dependencies: [common]. Preparation derives the generated package dependency
metadata from these references; no manually duplicated Python declaration.
Concrete generated descriptor/manifest and asset packaging remain open.
Design confirmation only; implementation and publication are not authorized.

Python package descriptor name — owner, 2026-10-22: "ok", replying to the
commentary proposing a lightweight Python descriptor named GramlotCollection
that locates generated grammar, command catalogue and assets without redefining
them. Confirms that name and role, retaining gramlots = [mygramlot].
Constructor fields and file layout in GC-325 §045 were not yet presented in a
user-facing example and remain proposals. No runtime implementation authorized.

Python descriptor fields and package layout — owner, 2026-10-22: "ok",
answering "Confermi questi campi e questa struttura del pacchetto?" Confirms
GC-325 §045: generated mygramlot = GramlotCollection(name, package, grammar,
commands, module, css, dependencies) with package-relative resource paths;
grammar.json, commands.json, assets/index.js, assets/documenti.css and assets/icons/
in the reviewed documenti/widgets package. The descriptor connects generated
metadata/assets without a duplicate resource manifest; Python dependencies are
generated references, not a second authored list. Page usage stays unchanged.
Import is inert; the host maps package resources to bootstrap URLs. A collection
may ship within its application distribution without separate publication.
Exact command-catalogue schema, JS-to-Python dependency mapping and build/asset
consistency mechanisms remain open. Design approval only; no implementation.

Namespaced command catalogue — owner, 2026-10-22: "ok", answering "Confermi
questo formato per i gruppi delle collezioni?" Confirms GC-325 §050 commands.json:
document_format name gramlot_commands, schema version 1.0, groups keyed by
namespace and commands keyed by local name. Full keys derive from those keys.
Group author/description and command icon/tooltip are optional; label/publish
are required. Only locally owned definitions are emitted; dependencies retain
their catalogues. Entry state/bindings and per-instance arguments stay outside.
Python consumes metadata; browser registration remains registerCommands, not a
second registration from JSON. Unqualified base-command representation is still
open. This records design acceptance, not runtime implementation or publication.

Unqualified standard commands — owner, 2026-10-22: "ok", confirming the
empty group name "" reserved to the base collection, registered with
gramlot.commands.registerGroup("", metadata). Standard local name save has full
key save; documenti's save has full key documenti:save. The catalogue uses the
empty string as the corresponding groups key. No alias or cross-namespace
fallback lookup is introduced. Runtime implementation remains pending.

Single group creation — owner, 2026-10-22: "ok", confirming that registerGroup
creates each namespace once within a registry. A second call for that namespace
raises an explicit error, including from its owning collection. The returned
group may be shared among modules of that collection to add commands, subject
to the existing duplicate-command rule. Preparation and each page use separate
registries, so this does not prevent the approved preparation/bootstrap cycle.
This design approval does not authorize runtime implementation or publication.

Build destination mapping — owner, 2026-10-22: "ok", answering "Confermi
questa mappa di destinazioni, con le dipendenze ricavate esclusivamente dalle
dichiarazioni JS?" Confirms GC-325 §055 gramlot.build.json: output plus collections
entries with entry and pythonPackage. Each JS entry maps to a generated Python
package; dependencies come solely from the JS collection declarations and
generate Python descriptor imports/references. Missing destination mappings
produce an explicit build error, never inferred package names. The reviewed
example covers common and documenti in one application distribution.
External-package mapping and emitted browser import/asset details remain open.
Design confirmation only; no generator implementation or publication authorized.

External collection mapping — owner, 2026-10-22: "ok", answering "Confermi
externals con entry e pythonImport per questo collegamento?" Confirms GC-325
§060: externals maps a JS collection module entry to an existing Python
GramlotCollection descriptor through module:attribute. Only local collections
are generated; external packages, metadata and assets are referenced, not
regenerated or copied. Dependency edges remain solely in JS declarations.
Missing dependencies fail; no automatic installation. Browser import-to-URL
linking and JS/Python artifact correspondence remain open design work.
This accepts the design, not implementation or publication.

Browser collection linking — owner, 2026-10-22: "ok", answering "Confermi
i riferimenti generati @gramlot/collections/<nome> con import map costruita
automaticamente dall'host?" Confirms GC-325 §065: emitted collection imports use
the collection name in a stable symbolic specifier; authored imports stay intact.
The host derives an import map from selected descriptors/dependencies before
module execution. Local and external collections use the same mechanism and
the same resolved module URL in dependency imports and bootstrap. Command hooks
run once per page in dependency order. Preserve existing core mappings and
provide the shared @gramlot/gramlot/components browser entry. Artifact identity,
cache/asset delivery details remain open. Design acceptance, not implementation.

Build correspondence principle — owner, 2026-10-22: "ok", answering the
proposal for a common build fingerprint in the Python descriptor and JS module,
checked at startup with an explicit error blocking the page on mismatch.
Confirms GC-325 §070: do not combine grammar/metadata and runtime from different
builds. Fingerprint calculation, covered inputs, representation/field names,
cache linkage and exact validation timing remain to define. No algorithm or
dependency-version pin is implied. Design approval only; implementation pending.

Fingerprint calculation and verification — owner, 2026-10-22: "ok", answering
"Confermi questo schema di calcolo e verifica?" Confirms GC-325 §075: SHA-256
over collection-owned generated metadata/resources, descriptor build_id and files,
JS buildId, and a fixed generated entry wrapper hashed with a placeholder then
emitted with the digest. Resource references and dependency names participate;
timestamps, absolute paths, host URLs and dependency fingerprints do not.
Dependencies are verified separately, without dependency-version locks.
Preparation emits consistent artifacts; host recomputes installed-file identity;
bootstrap checks every module before component/command activation. Missing or
mismatched identity blocks startup with diagnostics. Asset base paths include
the fingerprint to keep relative resources on the same build. Host route shape
remains host-owned. This is design approval, not runtime implementation/release.

Preparation CLI and generated output — owner, 2026-10-23: "ok", replying to
the proposal for gramlot-builder build/check with optional --config and default
gramlot.build.json. Confirms the independent command name and the GC-325 §080
output policy: stage and validate before updating recognized generated files;
preserve unchanged/manual files and parent package initializers; remove obsolete
files only from verified prior generated output. check regenerates temporarily
and compares against sources without updating project output. Building needs
the JS toolchain; consuming prepared Python packages does not invoke the builder.
The existing server-owned gramlot launcher remains separate. This supersedes the
unapproved gramlot collection build spelling. Exact exit codes, toolchain
distribution and output recovery mechanics remain open. Design approval only:
no implementation, publication or release is authorized by this confirmation.

Collection development toolchain — owner, 2026-10-23:
"Sì, confermo: comando Python in gramlot e generatore npm separato, installato
nel progetto solo per chi sviluppa le collezioni." Confirms the preceding
proposal: gramlot provides the Python gramlot-builder launcher; the separate
@gramlot/builder npm package, maintained in the same core repository, provides
the JS generator and its build dependencies. Collection developers install it
locally as a development dependency. The launcher uses Node and the generator
installed in the selected configuration's project, with actionable errors for
missing prerequisites and no automatic downloads. Consumers of prepared Python
collections require neither Node nor the generator. This settles the distribution
split left open in GC-325 §080; exact discovery and launcher/generator protocol
remain to define. No runtime implementation or package publication is implied.

Launcher/generator contract — owner, 2026-10-23: "Sì, confermo questo
contratto. Aggiorna il progetto e poi vediamo come collegare le risorse al
bootstrap." Confirms the preceding proposal: locate the JS project by ascending
from the selected configuration to the first package.json; keep configured paths
relative to the configuration file. Use environment Node and project-resolved
@gramlot/builder, including ordinary npm workspace resolution, without a global
generator fallback or downloads. Run one Node process per command, with a JSON
request on stdin, a JSON result on stdout and diagnostics on stderr. Version the
protocol independently of package releases and reject incompatible protocols.
Python reads configuration/imports external Python descriptors, invokes JS,
validates candidates and existing file ownership, then updates for build or
compares for check. JS resolves the collection graph and generates candidates in
temporary storage, returning inventory/diagnostics without modifying project
outputs. GC-325 §090 records the approved design; implementation remains pending.

Bootstrap CSS ordering and readiness — owner, 2026-10-23:
"Sì, confermo: tema, collezioni e poi pagina. Aspettiamo i CSS prima dell’avvio
e blocchiamo se un caricamento fallisce. Aggiorna il progetto."
Confirms GC-325 §095: CSS order is theme, collections (dependencies first and
descriptor order within each collection), then page resources. All declared
stylesheets must load successfully before app.start(); stylesheet load failure
blocks startup with explicit diagnostics. This supersedes the pending CSS-policy
proposal, not an implemented runtime: current CSS loading does not yet await
load/error. Existing graph/import-map/fingerprint decisions remain unchanged.
Concrete host integration and exact bootstrap fields remain to define. Approval
is for the design update, not implementation or publication.

Bootstrap records and packaged assets — owner, 2026-10-23: "ok", answering
"Confermi questi campi e questa modalità di esposizione degli asset?"
Confirms GC-325 §100: retain config and the existing CSS, Logic and optional
serverAdapter channels; resources.collections holds {name, url, buildId}
records for extensions/dependencies, each once in dependency order. Base
Gramlot remains supplied by the runtime. Compare imported collection name and
module buildId before activation; use the same resolved entry URL in bootstrap
and import map. Host exposure uses verified descriptors and inventory-listed
assets/ files, preserving relative paths under a fingerprinted base. Unknown
identities, fingerprints or non-exposed files return 404; old fingerprints never
serve new build bytes. Do not expose Python paths/package metadata in bootstrap
or run generation when serving assets. Route spelling remains illustrative;
concrete adapter APIs, caching and retention policies are not decided here.
This supersedes pending approval of the record/exposure proposal, not the
architecture boundary: core owns shared contracts, integrations own serving.
Design approval only; no implementation or publication is authorized.

Python collection resource APIs — owner, 2026-10-23: "Sì, confermo. Ora vediamo
come popolare il registro in tutti i processi del server senza dover ripetere
le dichiarazioni di Page.gramlots." Confirms the preceding GC-325 §105 proposal:
GramlotCollectionResources in gramlot-py-server with base_url and register,
url, asset operations; GramlotServer.collection_url is the neutral mapping hook.
The common service validates/registers descriptors and resolves inventory-listed
packaged resources; adapters own HTTP responses and the core imports no concrete
integration service. Package resources need not be ordinary filesystem paths.
Registration lifecycle across processes remains to decide. This supersedes
pending API/name approval only; no implementation or publication is authorized.

Process-local collection catalogue initialization — owner, 2026-10-23:
"Sì, confermo: ricaviamo il registro dalle pagine all’avvio e lo manteniamo fisso
per la durata del processo. Aggiorna il progetto e dimmi cosa resta da definire
prima di implementare." Confirms GC-325 §110 and the preceding proposal:
GramlotServer.iter_page_classes supplies trusted page classes; every serving
process resolves effective Page.gramlots and dependencies and validates/registers
the full resource catalogue before accepting requests. No second handwritten
collection declaration or first-page registration is required. Module-level
page imports occur during initialization, without executing page methods.
Invalid initialization prevents readiness; no partly populated catalogue is
exposed. Resource availability is application-wide; activation stays page-local.
The catalogue remains fixed for the process lifetime, and changed declarations
or collection builds require restart/reinitialization. This assumes identical
deployed inputs; cross-version rolling retention is not implicitly solved.
Supersedes the pending lifecycle decision, not the core/integration boundary.
Design approval only; page-file discovery details and implementation are pending.

Python page discovery — owner, 2026-10-23: "Sì, confermo questo criterio,
compresa l’importazione dei moduli candidati. Aggiorna il progetto e poi vediamo
come dichiarare CSS e altri asset nella collezione JS." Confirms GC-325 §120:
enumerate route-eligible Python candidates in the configured page directory
deterministically using existing routing/loading rules; classify their Page
exports. A proper gramlot.Page subclass is a page; no Page export or the base
class alone identifies a support module. Other Page values and candidate import
failures stop initialization with diagnostics. Import candidate support modules
as well, without invoking page methods. Deduplicate file aliases/class objects;
preserve containment and routing precedence. Non-file providers enumerate their
trusted page classes. No second page/collection list or filename marker is added.
This settles discovery, not implementation or publication.

Authored collection CSS and assets — owner, 2026-10-23: "Bene, torniamo alle
collezioni: confermo css e assets nella definizione JS. Aggiorna il progetto e
poi vediamo il protocollo del generatore." Confirms the preceding GC-325 §125
proposal: optional ordered css URL entries and named assets URL entries on the
JS collection; resolve relative to the declaring module through import.meta.url.
Declared CSS loads automatically in order; referenced local stylesheets, images
and fonts are packaged without repeated declarations. Named assets remain
available as generated JS URLs without automatic loading/execution. The builder
rewrites references and derives Python paths, inventory and fingerprints.
The initial source-input scope is packaged local files; CDN policy remains
separate. This supersedes pending css/assets approval, not implementation or
publication authorization.

Generator process protocol and exit codes — owner, 2026-10-23: "Sì, confermo
il protocollo e i codici di uscita. Aggiorna il progetto e poi vediamo come gestire
un errore durante la sostituzione degli output." Confirms GC-325 §130: one JSON
request/result with exact version-1 schemas, independent of package versions;
structured diagnostics and stderr progress; verified staged descriptors/files
without executing generated Python. Node exits 0/2 and must agree with its
result. Python owns output validation/replacement and freshness; CLI exits 0
for successful build/current check, 1 for stale/missing check output, 2 for
errors. Reject malformed/incompatible/contradictory results; never salvage
partial candidates. Supersedes pending protocol/exit-code approval in §080/090;
output replacement recovery remains a separate proposal. No implementation,
publication or new recovery command is authorized.

Output replacement recovery — owner, 2026-10-23: "Sì, confermo questa politica
di recupero. Aggiorna il progetto e dimmi cosa resta da definire prima di
implementare." Confirms the preceding recovery policy recorded in GC-325 §135:
prepare verified prior-file copies and persistent operation records before output
mutation; attempt whole-build rollback on replacement failure. Preserve backup
evidence and report unresolved paths when restoration fails or independent edits
conflict. The next build recovers an interrupted update and stops with exit 2;
a further explicit build starts fresh generation. check reports recovery required
with exit 2 and makes no changes. Completed commits retain verified new output
when only backup cleanup remains. Per-file replacement is not a globally atomic
build switch; outputs must not be consumed during update/recovery. This settles
the pending recovery policy without adding a recovery verb, clean/force path,
live deployment guarantee or implementation/publication authorization.

Concrete collection generator — owner, 2026-10-23: "Bene, torniamo al generatore:
confermo punto d’ingresso, versioni Node ed esbuild. Aggiorna il progetto e poi
definiamo la prima integrazione con Uvicorn." Confirms the preceding proposal
recorded in GC-325 §140: stable @gramlot/builder/cli ESM export, resolved locally
inside the one Node process; Node 22.x/24.x/26.x supported and verified on current
patches, Node 24 recommended, future majors qualified before support. Use esbuild
for browser ESM/es2022 and ordered CSS/resource processing; the Gramlot exporter
owns collection linking, metadata, URL relocation, descriptors and fingerprints.
Shared runtime imports stay external and all writes stay in staging before Python
validation/replacement. Existing JSON protocol and recovery contracts are unchanged.
This supersedes pending concrete toolchain approval. Uvicorn is selected as the
first integration to design; the new §145 scope/lifecycle/route proposal remains
pending. No runtime implementation, connected source edits or publication is
implicitly authorized by this design confirmation.

First Uvicorn collection integration — owner, 2026-10-23: "ok", answering
"Confermi questo perimetro e il comportamento proposto?" after the concrete
Uvicorn scope proposal. Confirms GC-325 §145: core and generator plus the shared
resource service and Uvicorn wiring in gramlot-py-server; page-derived catalogue
verification during ASGI lifespan startup before readiness, failure blocking
startup and HTTP 503 before ready. Each process has a fixed catalogue, rebuilt
on restart. Reserve /gramlot/collections for verified fingerprinted resources,
serve Traversable GET/HEAD with MIME/404/405 semantics and apply the mount prefix
once; bootstrap and import maps share final URLs. No second authored collection
list. The approved verification scope covers a generated component/command/CSS/
asset collection and dependencies through Python and Uvicorn. Supersedes pending
§145 scope/behavior/route approval. Other adapters, gallery changes, menu/windows
and publication remain outside this increment. This records design/scope approval;
implementation and runtime acceptance are not claimed.

Collection implementation and consumer migration — owner, 2026-10-23:
"Sì, procedi con l’implementazione nel perimetro approvato, includendo i test di
regressione e la verifica completa con Uvicorn. Preserva il lavoro locale già
presente." Authorizes implementation and verification of GC-325 §§040–145.
Following discovery that existing bootstrap consumers send collection URL strings,
the owner explicitly answers "Includi la migrazione dei consumatori esistenti"
to including existing gallery/host consumers and necessary connected-repository
adjustments. This bounded migration supersedes §145's exclusions of gallery and
other adapters only where required to move those consumers to verified collection
descriptors and records. No old/new bootstrap compatibility branch is authorized.
Preserve unrelated local work in every repository, use isolated checkouts and keep
publication, deployment and unrelated feature work outside this authorization.
Integration development tests may use the new core artifact in isolated environments;
this does not change released integration dependency policy or authorize a release.

Serverless derived collection bundles — owner, 2026-10-23:
"Approvo il bundle derivato verificato", answering the concrete question about
file-origin exports and relative imports from blob URLs. For that existing
serverless export only, verify the original prepared artifact before producing
a derived bundle; preserve its buildId as the original artifact reference.
This bounded exception supersedes the unchanged-byte hosting constraint for
file-origin derived bundles, not for HTTP resource hosts. It authorizes connected
implementation and verification; publication remains separate.


Shared collection artifact verification — owner, 2026-10-23: "Confermo API condivisa nel core". The public JavaScript functions `collectionBuildId(metadata, files)` and `verifyCollectionArtifact(metadata, files)` belong to core and are shared by the generator and hosts. They use asynchronous Web Crypto, accept a Map of relative paths to Uint8Array bytes and have no filesystem or server dependency. The first returns the framed SHA-256 buildId; the second resolves only after checking the exact inventory, wrapper and fingerprint. This replaces duplicated JavaScript fingerprint implementations, without changing the artifact format or the Python verification contract.


Window first increment — owner 2026-10-23: “Sì, confermo dialog per il componente, html_dialog per il tag nativo e floatingPane per il floating. Procedi con gli adeguamenti interni e la prima versione da provare nella gallery.” Approves the bounded window implementation and native-dialog call-site migration. In the layout collection, dialog denotes the modal component and html_dialog explicitly denotes native HTML. FloatingPane remains nonmodal. Existing confirmed collapse/resize/movement defaults and collapsed modality apply. The provisional first version follows GC-320 window composition and retained-content design, using existing framePane/menu components; historical slot syntax is not revived. No maximize, persistence, publication or stable acceptance is included.


Window maximize increment — owner 2026-10-23 requests maximize/restore for dialog
and floating, then answers “ok” to the concrete contract: maximizable defaults
false on both components; maximized is Data-bindable; maximize fills the viewport,
restore recovers prior geometry; move/resize are suspended while maximized;
collapse retains maximized state and dialog remains modal. This supersedes only
the earlier first-increment exclusion of maximize. The scope includes core,
regressions and Python gallery examples; no publication or stable acceptance.


Documentation publication — owner 2026-10-23: “Bene, pubblica la documentazione aggiornata su Read the Docs, compresi gli esempi eseguibili.” The owner further confirms “Sì, consolida i prerequisiti necessari” in response to the explicit proposal to verify and consolidate on main the required runtime and serverless exporter prerequisites, without publishing npm/PyPI packages. This authorizes source consolidation and the two documentation deployments, including the verified collection protocol required by embedded examples. It does not authorize a package release, hosted-gallery deployment or unrelated local work. Existing provisional component interaction contracts remain provisional.


DataSetter consumption — owner, 2026-10-24: “no procedi in modo piu semplice : quando il builder li incontra e setta il valore in data li toglie contestualmente dal source. verifica che il trigger ignorori questa rimozione di un datasetter”. This supersedes the temporary-Bag/pre-insertion staging proposal: Gramlot's installer writes Data and immediately closes and removes each setter from Source; the renderer ignores that setter deletion. Ordinary Bag events remain available to other observers. Initial pages, remote fragments and local Source insertions use the same installation path, with regression tests and paired documentation. No Builder JS/Bag JS modification is authorized or required. Existing literal-value, ordering, null-path and no-rollback rules remain; consumed declarations do not retain bindings or nodeId registrations.

Widget reference organization — owner, 2026-10-24: “nella doc raggruppa i widget per tipologie e spiega a patre le cose comuni come la validate_. non decvi metteral tutte le volte ma ogni widget deve modtrare solo i suoi tatributi specifici”. Group the reference by widget purpose, document shared parameter contracts once and link them from the applicable widget sections. Preserve stable document/block IDs and metadata differences in type, default and binding.


<a id="gc-000-automatic-page-data"></a>

Automatic page Data companion — owner, 2026-10-24: “implementa il caricamento automatico di foo_data.tytx e fammi provare un esempio Python e JS, anche nella documentazione, prima di migrare tutta la gallery”, clarified with “è un aggiunta. i datsettder restano e restanio tutti gli altri modi di mettere dei datil si aggiuunge solo un modo nuovo basato sulla convenzione del nome”. Add an optional same-name TYTX Data Bag, available before defaults and rendering, without page loader declarations. Existing dataSetter, defaults, endpoints and resolvers remain available. This explicitly extends the initial-Data mechanisms of 11.47 item 1; its prohibition of a second Data envelope does not exclude this companion. Source delivery remains in the existing response value; initial main may additionally carry data. Missing companions leave existing page behavior unchanged. The bounded implementation covers core, one Python/JS example, gallery staging and the documentation's Worker exporter; no mass migration or publication. The earlier proposed replacement main result {source, data} is not adopted.


Gallery companion migration — owner, 2026-10-24: “ora migriamo gli esempi della gallery: dati di esempio nei file _data.tytx, default per lo stato dell’interfaccia e dataSetter solo dove serve davvero mostrarne l’uso”. This extends the preceding pilot scope to existing gallery lessons and their executable documentation. The owner also requests optional manual entry or block loading of sample data (“si puo iniziare in blocco oppunre provare io, carattere per caratterel dipende dalla complessita”). Start with a block-load demonstration using normal Data bindings; character-by-character playback is not required for this increment. Existing dynamic server mechanisms remain available. No publication or release is included.


Paced Play and file carousel — owner, 2026-10-24: “per il play potremmo mettere un leggero ritardo tra un campo e l'altro ?” and “verifica e correggi il crash del carosello esportato da file”. Extend the gallery pilot with a brief delay between field updates and diagnose/fix the reproduced carousel export failure. Existing Source/Data/controller mechanisms remain the application path. This is bounded example and regression work; it does not authorize publication, dependency edits or a new playback API.


Gallery framePane toolbar — owner, 2026-10-24: “Sì, procedi con una prima versione nella gallery: framePane con toolbar a sinistra, navigazione in alto e impostazioni in fondo. Su mobile spostiamo la toolbar sotto, poi la provo.” This authorizes the initial gallery composition using the existing framePane and menu/menuline contracts: navigation first, elastic spacer, settings last, one toolbar moved below the content on mobile. Existing pages and their state must survive the responsive transition. Generalizing the core IndexPage API is not part of this trial; no publication or release is authorized by this request.


Gallery rail polish — owner, 2026-10-24: “l'inspector potrebbe stare sopra ingranaggio”, followed by the request to explain the blue top line and create continuity between the title area and left rail using a slightly darker theme color. Move the existing Inspector control into the rail above Settings, remove the decorative top border, and share a theme-derived surface between title and rail. This refines the authorized gallery trial only.


Gallery settings floating and navigation rail — owner, 2026-10-24:
“per i setting ora che abbiamo i floating potremmo usare un floating e mettere bene in widget in un formlet”,
following the request for a dedicated Inspector SVG and removal of the navigation drawer label now that the toolbar opens it.
Compose the existing floatingPane, framePane and formlet in the gallery; Settings is nonmodal and its gear reflects the bound open state.
Replace the navigation drawer tab with the existing toolbar action while retaining its splitter, and use an example-owned Inspector SVG.
This supersedes the gallery's bottom Settings drawer and navigation-tab presentation only. No core API, dependency, publication or release change is authorized.


Mela theme — owner, 2026-10-24: “Sì, procedi con il tema Mela per desktop e mobile, chiaro e scuro. Aggiungilo alle impostazioni della gallery così lo provo con toolbar, menu, campi, dialog e floating.” Add the Apple-inspired Mela appearance using existing theme tokens, light/dark and responsive CSS, expose it in gallery settings and provide a Python-first/JS comparison lesson. Behavior, modality and component contracts remain unchanged. No publication or release is authorized.


Floating visibility correction — owner, 2026-10-24: “i floating non dovrebbero essere trasparenti”. Correct the core floating layer so ordinary page splitters/drawer chrome cannot paint over its opaque surface, retaining nonmodality, peer raising and modal/popup top-layer behavior. This is a bounded defect correction, not a new window API.


Page-loading performance — owner, 2026-10-24: “Sì, correggi la cache e carica solo le collezioni necessarie alla pagina. Evitiamo anche di ricostruire le grammatiche ogni volta, poi verifica quanto migliorano i tempi.” Authorizes bounded core, gallery and connected host changes: page-local activation, reuse of verified artifacts and prepared grammars, and immutable HTTP caching of build-ID resources. The process-fixed registry owns a verified byte snapshot; changed artifacts require restart with their new build ID. Source, Data, authorization and mutable builder schema remain request-local. No dependency edits or publication.


JavaScript loading performance — owner, 2026-10-24: “Bene, applica le stesse ottimizzazioni anche al server JavaScript: cache, collezioni necessarie per pagina e riuso delle grammatiche. Poi verifica i tempi anche lì.” Extends the preceding Python scope to the JavaScript server and gallery. Reuse Page.gramlots for class-local declarations and dependency-first startup discovery; prepared byte snapshots and immutable build-ID HTTP caching; compilation reuse with request-local mutable builder state. No Builder/Bag source edits, release or publication.


Gallery toolbar placement trial — owner, 2026-10-24: “Bene, ora torniamo allo switch mobile: consideriamo anche il rapporto larghezza altezza e fammi provare la toolbar sotto o di lato nella gallery.” Authorizes a gallery-only trial: automatic placement considers viewport proportions in addition to width, with explicit Left/Bottom choices for comparison. It reuses the existing Source-authored frame/menu, Data bindings and provisional runner presentation lifecycle. No framework device-classification change, dependency edits or publication. Concrete thresholds are provisional trial settings, not a frozen product contract.

Gallery organization and IDE drafts — owner, 2026-10-24: “dividerei alla inizio tra ... data logic rpc ... gli editor a parte ... tool ... metti la ide ... una cartella doc esempio ... potremo fare modifiche ma non salvare se non è abilitato remote edit”. Authorizes the gallery taxonomy/title revision and bounded Python IDE integration with sample documents. Existing IDE documents remain editable in memory even when the host forbids saving; Remote Edit gates persistence on the server. This supersedes coupling the editor's read-only state to the host's writable flag for the IDE only. Other read-only widgets retain their behavior. Use the existing Source/Data/IDE and filesystem RPC contracts. Sample files are outside executable pages and only their disposable workspace is exposed. No native Python/Typst recipe execution, unrestricted filesystem roots or public write access is authorized.

<a id="gc-000-mobile-gallery-integration"></a>
## Mobile gallery integration — owner, 2026-10-25

Owner: “Integra nella gallery il modulo Mobile application e il tema Mela aggiornato, seguendo il contratto” GCP-110, including its six explicit integration requirements. Authorizes the external native-only catalogue, direct same-origin frames, existing DeviceProvider broker and lifecycle, updated core Mela/mobile resources, and the existing frame theme protocol. The mobile module remains in gramlot-capacitor (bounded exception to 11.56); ordinary examples remain in gramlot-examples. The receiver integrates the bounded DeviceHandler/resolver, DeviceFrameHost/FrameDeviceProvider, MobileEnvironment and transformPane prerequisites from the connected device work, preserving the newer gallery/core baseline. Capacitor detection is presentation, never authorization. No APNs keys/private host configuration, native build, package release or public deployment is included. This supersedes the examples-only restriction solely for these shared-runtime and host integration prerequisites.


<a id="gc-000-detachable-tabs"></a>
### Detachable tab presentation — 2026-10-25

Owner confirms `detachable=True`: “si e diovrebbe far comparire un icona da draggare. e quando chiudo il floating ritorna.” The parameter belongs to tab child contentPane configuration; it defaults to false. Source and content DOM ownership stay fixed. A draggable, keyboard-operable icon opens the same content in a shared nonmodal window; closing returns it to its original tab. Naming follows existing boolean child parameters and window vocabulary: internal `WindowSurface` (`components/window-surface.js`) owns shared chrome/geometry; `WindowShell` remains the custom-element adapter. No new public custom element or alternate Source representation is introduced.


<a id="gc-000-mobile-sqlite-deployment"></a>
### Mobile motion and SQLite deployment — owner, 2026-10-25

Owner: “Aggiorna e pubblica la gallery per usare la beta iOS Gramlot senza dipendere dal Mac”, explicitly including GCP-110 §050/055/060, matching core, compiled provider, English module pages and catalogue. Integrate the existing device-worktree DeviceHandler motion/database lifecycle and the frame broker database resources; preserve the newer gallery/core changes. Module and Asqueel model remain in gramlot-capacitor. Publish only the Python gallery application and its matching assets, keeping Remote Edit disabled, unavailable host prerequisites omitted, HTTPS-only routes and the Apple association. No TestFlight upload or npm/PyPI publication.


<a id="gc-000-detach-inside-panel"></a>
### Detach handle inside the active panel — 2026-10-25

Owner correction: “il detachable non deve essere sul tab esteno ma nella parte interna in modo ce sia visibile solo se lo apro”. This supersedes the external tab-strip handle placement. The handle belongs to the open panel and is hidden when its tab is inactive or its content is floating. Source, Data and docking semantics are unchanged. Detachable navigation is discussed as a possible application; this correction does not claim support for detaching border regions.


<a id="gc-000-tree-search"></a>
### Explicit tree search — 2026-10-25

Owner confirms `searchText` and requests a navigation search toolbar, including unloaded branches and expansion restoration on clear. Search explicitly reads resolver-backed children; ordinary rendering still does not fetch them. The literal, case-insensitive query is debounced, highlights sanitized caption text, keeps ancestors, and uses temporary expansion without changing the store, selection or normal expansion set. Late reads may populate the owning resolver cache but cannot reinstate a cleared filter.


<a id="gc-000-review-error-notifications"></a>
### Visible asynchronous errors — owner, 2026-10-25

Owner approved “Notifica non modale, con dettagli espandibili” for the confirmed review defects in remote loading and drag/drop, and subsequently instructed “vai” on the correction plan including navigation and component commits. Report failures without blocking the page or stealing focus; details remain expandable. Intentional cancellation and completion after disposal do not create alerts. This replaces console-only/unhandled behavior for this bounded scope, not explicit caller-owned rejection contracts or best-effort HTTP close. Notifications use Source and named Logic; no application-level DOM workaround, new public proxy, or dependency edit is authorized by this decision.


<a id="gc-000-modern-browser-policy"></a>
### Modern browser capabilities and compatibility range — owner, 2026-10-25

Owner: “genericamente tendiamo a sfruttare tutte le funzionalita attuali e quindi potremmo solo documentare una fascia di compatibilita”, after stating no strong interest in compatibility with old browsers. Use current web capabilities and document the actual compatibility range instead of automatically adding legacy implementations. This does not approve every new API or claim that every current engine implements it. The minimum range must follow the APIs actually used, engine/WebView requirements and executed checks; distinguish required capabilities, tested versions and unverified environments. No fixed version matrix is approved by this statement. In particular, no notification fallback for browsers without Popover is added. Explicit compatibility exceptions still require owner approval under §13.

<a id="gc-000-error-notification-limits"></a>
### Bounded error notifications — owner, 2026-10-25

Owner answered “ok” to: at most five distinct errors visible, a counter for further errors, and suppression of the same dismissed periodic error until the page is loaded again. This supersedes coalescing only while visible. Identity is the existing title/message pair; dismissed identities belong to the current BindingRuntime. Diagnostic text must remain literal, including text resembling pointers or inline expressions. Non-Error rejections, including null and undefined, must not cause a secondary unhandled exception. The correction scope includes transformPane completion errors through the same internal runtime notification channel.


<a id="gc-000-data-state-relocatability"></a>
### Data-only state and Source-owned external objects — owner, 2026-10-25

Owner instruction: “mai mai mai scrivere se non nella bag dei dati ... MAI”, followed by: “posso accettare di 'appiccicare a nodi di source oggetti esterni ma gramlot data è l'unico luogo dove si salva lo stato e l'accesso per path relativi garantisce relocabilita”.

This clarifies §4 across Gramlot: Data is the sole store of Gramlot state, including component and UI coordination state. Logic instance properties, side maps and other parallel containers must not become alternative state stores. Reusable behavior accesses its Data through paths relative to its Source context, so changing the enclosing datapath does not require rewriting the behavior. Distinct component instances must not depend on a shared mutable “current instance” reference.

External objects may be attached to Source nodes. This allowance does not authorize storing Gramlot state inside those objects instead of Data. The attachment mechanism, names and detailed lifecycle are not newly defined by this clarification. No formal Live Object Tree semantics are implied.

This supersedes the agent's proposed state-owning IDE coordinator as a solution to multiple IDE mounts; that proposal was not an approved implementation contract. Existing code is not evidence of an exception. The immediate review will distinguish Data state from external objects before proposing a bounded IDE correction. This record approves the architectural rule, not a claim that current implementations already conform or an authorization for a repository-wide rewrite.


Floating detachment clarification — owner, 2026-10-25: “spostare in un floating dovrebbe riguardare solo l'albero dom non l'albero source”. Detaching and docking a panel moves its existing DOM subtree only; the panel's Source subtree remains in its original position and retains its identity, ancestry and relative Data context. Detachment must not reparent or recreate that Source subtree, rebase its datapath, or recreate the panel as a new instance. Docking restores the DOM presentation to its original host. This makes explicit the Source/Data preservation requirement of the detachable-panel contract and supersedes any interpretation that floating detachment relocates Source. It does not prohibit Source changes for unrelated, explicitly requested structural editing. Runtime conformance remains to be verified; no new attachment API is approved here.


<a id="gc-000-source-data-state-ownership"></a>
### Source and Data state ownership — owner correction, 2026-10-25

Owner corrects the preceding Data-only wording: “puoi anche usare la source entrambe hanno il loro senso ... il data è più volatile mentre il source accompagna il widget nella sua vita”. Data owns values and the state associated with a datapath; Source may also own the widget's instance and lifecycle state, including external objects. This supersedes the preceding prohibition on all non-Data coordination state. Logic must not keep mutable instance state outside both owners. Behavior starts from its owning Source node and reaches Data through relative paths; a datapath is not a reverse unique identifier for Source, since controls may share Data. DOM-only floating detachment remains unchanged.

Owner then requests correcting the IDE under this ownership rule and explicitly requests a separate agent audit of other occurrences. This authorizes the bounded IDE/filesystem coordination correction and regression tests; the audit is read-only and does not authorize unrelated runtime rewrites or publication.


<a id="gc-000-logic-index-runtime-ownership"></a>
### Logic, iframe pages and Gramlot-owned runtime state — owner, 2026-10-25

Owner: “logic MAI MAI MAI puo essere toccato per mettere dati”. Logic provides behavior; application/widget instance data, lifecycle state and coordinator references must not be assigned to a shared Logic group. In particular, IndexLogic.this.index is outside the approved ownership model even if existing closure-based callbacks do not demonstrate a collision. Methods start from their supplied Source context and access its Data relatively.

Owner further clarifies: “le varie pagine che creo sono iframe e quindi ogni pagina ha un suo gramlot con i suoi dati e il suo source ... la index page è un'entità che ha un suo source node e dei dati e solo lì vanno messi”. Each iframe page has its own Gramlot instance, Source and Data. The containing IndexPage has its own Source owner and Data in the parent page; its coordination must not be placed on Logic or confused with the child pages' state.

Owner explicitly allows Gramlot itself to retain runtime state for responsibilities managed by Gramlot: “unica eccezione è gramlot ... potrebbe tenere degli stati nella sua memoria ma sono cose che deve gestire lui”. This refines the preceding Source/Data rule with a framework-runtime exception, not permission to relocate application or widget state into Gramlot. The owner's example of a mounted-iframe registry in the parent Gramlot identifies a possible runtime responsibility; no new registry API, representation or implementation is approved by that example. IndexPage alternatives must first inspect existing runtime mechanisms. No Source movement is authorized for DOM-only panel detachment.

IndexPage implementation authorization — owner, 2026-10-25: “Sì, ora sistema IndexPage con lo stato nel suo Source e nei suoi Data, senza mettere nulla su Logic. Riusa i meccanismi esistenti e aggiungi i test di regressione.” Scope: the existing IndexPage coordinator, relative Data access and Python/JS authoring, with regression tests. Reuse Source attachments and renderer disposal; do not introduce a Gramlot iframe registry, move Source during detachment, or publish this work.


<a id="gc-000-index-load-outcomes"></a>
### IndexPage load outcomes — owner, 2026-10-25

Owner answered “si” to completing `onLoad` with `cancelled` and separating load
completion from selection. Each started panel load has one terminal outcome:
`ready`, `error` or `cancelled`, independently of the selected URL. Closing a
pending panel cancels it without an error notification; late replies must not
emit another outcome or affect a reopened replacement. Source-owned coordinator
disposal cancels its pending loads as well. The gallery indicator follows the
relevant active load. Reuse the callback, Source/Data ownership and existing
remote-source cancellation; no new reactive-state representation or publication
is authorized. `ready` means the panel was mounted, not that iframe navigation
and all its resources finished loading.


<a id="gc-000-future-http-websocket-delivery"></a>
### Future HTTP/WebSocket coexistence — owner, 2026-10-25

Deferred design, not implemented or authorized for implementation in this tranche.
The owner wants a priority WebSocket between the index page and server while
retaining HTTP RPC, with both channels usable together. Owner confirmation:
“Il piggyback solo per HTTP, sul websocket il server manda subito. I due canali
devono poter convivere senza duplicare i messaggi.” HTTP responses carry pending
server-to-client messages by piggyback; WebSocket delivers them immediately.
The two channels must not cause duplicate message processing at the destination.

Owner confirmed the acknowledgement boundary: “la conferma parte quando il runtime
della pagina destinataria prende in carico il messaggio, senza aspettare le
operazioni asincrone”. This acknowledges runtime acceptance by the destination
page, not successful completion of application handlers or durable business effects.
An intermediate index-page relay must not be confused with destination acceptance.
Runtime communication resources remain runtime-owned; Logic stores no state and
each iframe retains its own Source and Data.

The proposed shared delivery queue, message IDs, deduplication and acknowledgement
routing are design candidates; wire schema, retention, reconnect/replay behavior,
ordering and implementation boundaries still need definition. No durable
exactly-once guarantee across reloads or crashes is established. Owner explicitly
defers this work: “prendi nota di questo punto per il futuro per ora procediamo
sul punto dove eravamo”. Resume the existing HttpTransport close-error review;
this note neither changes its current HTTP paths nor approves a beacon-only
implementation. No runtime change or publication is included.


<a id="gc-000-http-close-beacon"></a>
### One HTTP close path — owner, 2026-10-25

Owner: “Sì, usa sendBeacon anche per la chiusura esplicita, mantieni il TTL e
distingui gli errori di configurazione. Procedi con la correzione e i test.”
All HTTP page closes use sendBeacon, including explicit disposal and bootstrap
cleanup. This supersedes fetch/keepalive for explicit close; ordinary RPC fetch
is unchanged. No alternate delivery path or retry is introduced. A refused or
undelivered beacon leaves server cleanup to the existing TTL. Missing required
API, invalid configuration and native beacon URL TypeErrors must remain visible;
local cleanup must still release the transport. The obsolete beacon selector is
removed from close/dispose calls and declarations. WebSocket work remains deferred.


<a id="gc-000-error-layer-deferral"></a>
### Error policy deferred to the application-use layer — owner, 2026-10-25

Owner: “io sospenderei tutta questa parte perché andiamo molto in logica
applicativa. qui stiamo facendo il layer della GUI. poi ci sarà sopra un layer
di uso che chiuderà queste parti”. Suspend the current error-handling/presentation
workstream: notification ownership changes, notification-count/suppression policy,
and the proposed uniform `_onError` extension. The immediate scope is the GUI layer;
the later application-use layer will define these higher-level policies. This
supersedes proceeding now with the recently discussed hook uniformity. It does
not approve a new error framework or treat the existing five-notification limit
as a definitive GUI contract.

The current implementation and existing dataRpc `_onError` remain unchanged by
this decision; suspension does not instruct a rollback or deletion. No uniform
hook extension has been implemented. Previously completed GUI/runtime lifecycle,
Source/Data ownership and HTTP-close corrections are not reopened by this pause.
Future resumption must distinguish existing implementation from newly agreed
application-layer behavior. No publication is authorized.


<a id="gc-000-editor-data-projection"></a>

### Editor Data projection preserves the widget — owner, 2026-10-25

Owner: “Correggi i tre editor usando le API per aggiornare il contenuto senza
ricrearli o azzerare lo stato. Aggiungi test che verifichino che l’istanza resti
la stessa. Poi vediamo separatamente type, multiple e group.” Further clarification:
“la regola se si incorpora un tool esterno è di capire cosa offre la sua API”.

HTML/Jodit, Markdown/ProseMirror and CodeMirror project external Data values
through the existing engine's content-update APIs. They retain the instance,
configuration and existing history, suppress projection echoes to Data, and
preserve/map selection where the new content permits. Content changes can enter
engine history; they do not establish a new empty history baseline. This supersedes
the documented external-replacement/Revert history-reset behavior for these three
editors. Engine destruction remains tied to component disposal. The review of
`type`, `multiple` and `group` is separate and is not implemented by this change.
Tree/grid content regeneration is not classified as widget recreation.


<a id="gc-000-jodit-official-sanitization"></a>
### Jodit update and official sanitization — owner, 2026-10-26

Owner: “Sì, aggiorna Jodit e usa i suoi meccanismi ufficiali di sanitizzazione.
Verifica su WebKit e semplifica la nostra integrazione, senza perdere stato,
binding e undo.” The scope is the existing HTML editor, its bundled dependency,
regressions and documentation. Use upstream sanitization APIs and preserve the
Source-owned editor instance, Data bindings and native history. This supersedes
the editing canvas's script-disabled sandbox in PORT-0020: retain the iframe for
style isolation, use official sanitization and retain its restrictive CSP. It does
not relax htmlPreview's empty sandbox or authorize executing document scripts.
The loss-preserving document codec remains separate from display sanitization;
original source is not silently rewritten into sanitized application Data.
No dependency-source patch, application sanitizer service, release or deployment
is authorized. Upstream limitations must be recorded rather than worked around.


<a id="gc-000-setter-before-rebuild"></a>
### Use the setter before rebuilding — owner, 2026-10-26

Owner: “ho un setter ? allora lo uso” / “non ho il setter =? allora ricreo”, then
“ok” to applying this rule to input.type. A control's supported setter is the
primary update path; rebuild only when no setter exists. Inspect the embedded
tool/browser API first. This supersedes the classification of input.type as
setterless in 11.48 item 13 / C04.1. Input type changes keep the DOM element,
Source and NodeBinding. Replace only the internal control adapter when the value
semantics require it; do not convert or rewrite application Data as part of the
projection. Compatible type changes retain the adapter and uncommitted draft.
Native sanitization and selection limitations still apply to the chosen type.
This implementation tranche covers input.type; multiple and group are separate
follow-up reviews. Existing freeze/thaw behavior and actual HTML-tag replacement
are not redesigned. No publication is authorized.


<a id="gc-000-component-setters"></a>
### Native multiple and component setters — owner, 2026-10-26

Owner confirmed proceeding with multiple ("ok") and clarified: "useremo molt
piu spesso gramloto components che elementi html. per questo potrai predisporre
ne components tutti i settere che hanno senso". Native input/select.multiple
therefore uses its supported setter, preserving the element, Source and binding.
Application Data is not converted by a mode change: callers supply the value
contract appropriate to the selected control. This extends the previous tranche;
group remains a separate review. Gramlot components should expose meaningful
setters for mutable parameters, using existing projection mechanisms. Embedded
tools must be inspected for their supported APIs before proposing reconstruction.
This is an API design principle, not approval for speculative parameters or a
claim that every component has been audited. No Logic state or parallel store;
no release/deployment is authorized by this amendment.


<a id="gc-000-radio-group-reset"></a>
### Radio group changes clear the related Data — owner, 2026-10-26

Owner requested clearing selections in both "partenza e destinazioen", clarified
that group names represent choices such as color or shipping, and concluded
"ok svuota i relativi dati". A resolved group change on an existing radio clears
the writable boolean Data values of the moving radio and both affected groups,
within their existing form/page scope. False represents no selection. Keep DOM,
Source, binding and adapter identity; update membership through the existing radio
registry. This supersedes the group-rebuild policy and the proposed rejection
when a changed group already has a selected peer. Initial group construction and
form-scope changes retain their existing conflict checks. Literal/read-only value
expressions retain their existing no-write contract; do not invent Data paths.
No new public parameter, application state on Logic, release or deployment.


<a id="gc-000-html-labelbox-experiment"></a>
### HTML labelbox experiment — 2026-10-26

Owner: "primo farei un branch sperimentale per metterli e vedere se non crea
problema mettere lbl e box anch ad esempio ad un div". Authorizes an isolated
prototype of existing lbl/box_* presentation on HTML, starting with div/input.
No new component, release, deployment or adoption into develop is approved.
Source and Data identities remain unchanged; presentation wrappers belong to
the renderer. Structural HTML and component-parent interactions must be assessed,
not silently normalized. This extends the component-only scope for experiment.


<a id="gc-000-unified-labelbox-experiment"></a>
### Unified Labelbox and movable workspace direction — 2026-10-26

Owner: “esista SOLO il label box”, “mettere lbl ... è solo una scorciatoia”,
“potenzialmente qualunque cosa può stare in un lbl box”, then “puoi fare un lavoro
fatto per bene per farlo”. Extend the isolated experiment to one renderer-owned
Labelbox composition for HTML and components, preserving Source/Data, controls,
bindings and editor state. This supersedes the prototype's component-owned
Labelbox construction and div/input-only restriction. HTML content-model
constraints remain explicit; there is no dependency workaround or publication.

Owner confirmed “Sì, questo è il comportamento” to contained movement from the
label, resizing, optional grid snapping and geometry/stacking stored in Source or
bound Data, independently of floating detachment. This approves behavior; concrete
workspace authoring parameters remain to be settled before implementing movement.


<a id="gc-000-tray-pane-direction"></a>
### TrayPane: DOM workspace and restorable state — 2026-10-26

Owner selected “traypane” after the trayPane proposal, then specified selectable
blocks which can move to higher/lower levels, “anche ruotati e zoomati”, confirmed
“esatto. tutto dom”, and required parameters to be saved and read again.
The authoring name is trayPane, following framePane/floatingPane. This supersedes
canvasPane/workspacePane proposals; no aliases are approved.

Blocks remain DOM widgets with their Source, Data and bindings. Selection,
position, dimensions, stacking level, rotation and scale are explicit restorable
state in Source or bound Data, never application state on Logic or only DOM style.
Interaction updates the owning state; rendering projects that state. Zoom scales
content and controls visually; resize changes layout space. Neither operation
reconstructs widgets. Persisted parameters must restore the arrangement when read.
No automatic storage backend or localStorage/sessionStorage policy is approved.
Detailed parameter names/units, transform origin, selection cardinality and
serialization entry points remain to be settled. Existing Bag serialization is
the basis; no parallel state format is authorized. Scope remains experimental,
with no release or deployment.


<a id="gc-000-tray-pane-geometry"></a>
### TrayPane geometry contract — 2026-10-26

Owner replied “ok” to the concrete geometry proposal: numeric left, top, width
and height in tray-plane pixels; integer stacking level z_index; rotation in
degrees; scale as a zoom factor with 1 meaning normal size. All accept Data
bindings and interactions update their canonical Source/Data values. Rotation
and scale use the block center as origin; position and dimensions describe the
untransformed rectangle. This resolves the geometry names/units/origin questions
in the preceding TrayPane direction, without approving a selection policy,
automatic storage backend or unmentioned transform/group behavior.


<a id="gc-000-tray-pane-selection"></a>
### TrayPane selection — 2026-10-26

Owner requested multiple selection with visible highlighting, then replied “ok”
to the proposed interaction: a thin theme-colored border on every selected block,
without changing its background/content; click selects one block, Shift+click
adds/removes a block, and clicking empty tray space clears the selection.
This resolves selection cardinality and basic pointer interaction. It does not
settle how rotation/scale operate on multiple selected blocks. Selection remains
Source/Data state under the previously approved ownership rule; no Logic state
or browser-only persistence is introduced.


<a id="gc-000-labelbox-phases"></a>
### Incremental Labelbox scope — 2026-10-26

Owner: “ora concentriamoci sul fare una prima fase col label box che funziona.
poi il movable e poi il resto. non fare un unico passo gigante ... la vista
d'assieme ... per farti progettare meglio”. Complete and qualify the unified
Labelbox first. Movement is a separate subsequent phase; selection, stacking,
rotation, zoom and their further details are future directions. Do not block
Labelbox on completing the TrayPane design or implement these as one increment.
Earlier accepted behavior informs architecture but does not require all-at-once
implementation. This supersedes the immediately preceding next-decision sequence.


<a id="gc-000-labelbox-movement-trial"></a>
### Labelbox movement and card trial — 2026-10-26

Owner: “Sì, confermo lbl_variant="card", predefinito per il movable.
Procedi con il trascinamento dall’etichetta dentro il pannello e fammelo provare.
La x la vediamo dopo.” Implement only contained label dragging in the isolated
experiment, using the already named trayPane and numeric left/top contract.
Card has a centered light title on a dark header and rounded outer corners.
Keep geometry in Source literals or writable Data bindings, never Logic or
DOM-only state; preserve the existing widget and binding instances. No resize,
selection, stacking changes, rotation, scale or close button in this phase.


<a id="gc-000-tray-pane-storepath"></a>
### TrayPane geometry Bag — 2026-10-26

Owner: “la position dovrebbe stare in dati collegati al trayPane ... storepath”,
then “Sì, usa node_label come chiave nella Bag del trayPane. Procedi con storepath,
trascinamento e lbl_variant="card", poi fammelo provare.” Geometry for this
increment belongs exclusively to the Data Bag selected by storepath; each exact
Source node_label identifies one child Bag with numeric left/top. Content
Datapaths remain independent. This supersedes the Source-literal position path
proposed immediately before this clarification. Reuse Bag serialization for
save/restore; do not introduce another state store or automatic persistence.


<a id="gc-000-tray-pane-resize"></a>
### TrayPane resize increment — 2026-10-26

Owner: “completiamo prima il resize: width e height nella Bag del trayPane,
senza ricreare il contenuto. Aggiorna la prova ... oggetti anche più complessi”.
Extend the isolated trial with resize and numeric width/height in the same
node_label-keyed geometry Bag. Preserve widget, DOM, Source and bindings. Include
slider, buttons and toolbar content in the Python trial. Layers and collision
rules remain a subsequent increment, as explicitly confirmed by the owner.


<a id="gc-000-tray-pane-layers"></a>
### TrayPane layers and contact — 2026-10-26

Owner: “Sì, procedi con layer nella Bag: stesso layer si fermano al contatto
anche nel resize, layer diversi possono sovrapporsi. Metti nella prova un modo
per cambiare layer così verifico.” Each row's integer `layer` is the sole
stacking value, projected to CSS z-index inside its isolated tray. This
supersedes `z_index` as the tray geometry field in the earlier geometry proposal.
Movement and resize stop at first contact with blocks in the same layer; they
may overlap blocks of other layers. Owner also confirms “Sì, rifiuta il cambio”
when a layer change would create overlap: retain its previous layer without
moving either block. No layer groups, selection, rotation or zoom in this step.


<a id="gc-000-tray-pane-selection-data"></a>
### TrayPane selection in its Data Bag — 2026-10-26

Owner: “aggiungiamo la selezione multipla dei blocchi, con un bordo che evidenzi
quelli selezionati e lo stato sempre nella Bag del trayPane. Rotazione e zoom
li vediamo dopo.” Implement the earlier confirmed click/Shift-click/empty-space
selection policy in the isolated trial. Selection belongs to each geometry row,
not Logic or a parallel runtime set. Preserve mounted contents and existing
individual movement/resize; this does not authorize group transformations.


<a id="gc-000-tray-layer-menu"></a>
### Tray layer popup control — 2026-10-26

Owner requests a vertical slider opened from the upper-right corner of each
block (correcting the preceding upper-left request), then confirms “-10 a 10”.
Add this bounded integer editor to the isolated tray trial, retaining layer
in the existing Bag and the approved overlap rejection. The slider's range
is -10 through +10; the underlying integer layer model is not redefined.


<a id="gc-000-tray-transforms"></a>
### Tray rotation, zoom and settings — 2026-10-26

Owner: “Sì, confermo il rettangolo esterno trasformato, senza ombre e
arrotondamenti. Procedi con rotazione e zoom nella Bag e il floating delle
impostazioni aperto dall’ingranaggio in alto a destra, poi fammelo provare.”
Extend the isolated trial with rotation (degrees) and scale (factor), centered
on the existing Labelbox, preserving content instances. The transformed outer
rectangle governs continuous first contact on the same layer and tray bounds;
ignore shadows and rounded corners. Different layers may overlap. Replace the
layer popup with an upright floating settings panel opened by a subtle gear.
Keep geometry in the existing Data rows. Group transforms remain out of scope.


<a id="gc-000-tray-rotation-handle"></a>
### Tray rotation handle and zoom slider — 2026-10-26

Owner: “per la rotazione puoi mettere nell’angolo sinistro un handler di
rotazione da trascinare? e lo zoom slider”. Add an upper-left rotation grip
and a zoom slider in the existing settings floating, retaining the current
geometry Bag, collision rules and stable content.


<a id="gc-000-tray-lock-save"></a>
### Tray layout lock and Bag snapshot — 2026-10-26

Owner requests a tray toolbar with a lock hiding move/resize/rotation/settings
chrome and Save/Reload to verify position, dimensions, layer, rotation and scale.
Implement a bindable trayPane locked state for layout editing; mounted widgets
remain usable. The Python trial saves an independent copy of its geometry Bag
in Data and restores an independent copy without remounting content. No disk,
backend persistence or publication is included.


<a id="gc-000-tray-compact-controls"></a>
### Separate layer and zoom sliders — 2026-10-26

Owner: “metti di nuovo icona piani con lo slider per il livello ... per lo zoom
fai un'altra icona a fianco sempre con vertical slider”. Replace the gear and
settings floating with two header icons and vertical-slider popovers. Retain
the left rotation grip, layer -10..10 and zoom 10..200%. Lock hides both.
This supersedes the settings-floating UI, not the Data geometry contract.


<a id="gc-000-tray-grid"></a>
### Tray grid and Shift snapping — owner decision, 2026-10-26

Owner: “Sì, procedi con la griglia opzionale e i passi modificabili nella toolbar.
Shift aggancia spostamento, resize e rotazione; senza resta tutto libero.
Salva le impostazioni nella Bag e fammelo provare.” Grid visibility is independent
of snapping. Spatial step is a nonnegative integer in pixels (0 disables it);
angular step is editable in degrees, initially 15. Contact and containment remain
higher priority than quantization. Parameters bind to tray-owned Data settings;
no state on Logic. Scope: isolated Labelbox/trayPane trial, no publication.


<a id="gc-000-tray-group-move"></a>
### Tray selected-group movement — owner decision, 2026-10-26

Owner: “se seleziono più blocchi vorrei poterli spostare insieme, mantenendo le
distanze e rispettando il contatto con gli altri blocchi dello stesso layer.”
Extend title dragging to the selected group. Apply one common translation limited
by each member's same-layer external obstacles and tray bounds. Members moving
together are not mutual obstacles. Existing geometry and selection remain in
Data, with gesture snapshots only for cancellation. Scope: isolated tray trial.


<a id="gc-000-tray-marquee"></a>
### Tray rectangle selection — owner request, 2026-10-26

Owner: “vorrei poter selezionare più blocchi trascinando un rettangolo da una zona
vuota del trayPane, senza doverli cliccare uno per uno.” Extend selection gestures
in the isolated tray trial. Selection remains the existing per-block selected
Data field; rectangle DOM and cancellation snapshot exist only during the gesture.
No publication or separate persistent selection model.


<a id="gc-000-tray-implicit-controls"></a>
### Tray membership and frame composition — owner decisions, 2026-10-26

After clarification that movable/resizable only act on tray children, owner:
“allora li toglerei”. Remove both child parameters: direct tray children receive
movement/resize and card chrome implicitly. locked still blocks tray editing.
Window parameters are separate and unchanged. This supersedes the optional
per-child tray flags and immovable-member rule in the experimental tray design.
Owner “esatto” confirms composing the trial with framePane: menu bar in top,
trayPane in center. The tray does not duplicate frame region management.

<a id="gc-000-toolbox-date-parser"></a>

Date-expression parser from Toolbox — owner, 2026-10-25: “Approvo l'emendamento: scrivilo in docs e docs_llm, aggiorna i docs correnti e committa.” `parseDateExpression` comes from `@genrojs/toolbox` (0.19.0 or later), which was extracted from the Gramlot port and runs the same Toolbox corpus. Gramlot re-exports it from `@gramlot/gramlot` with the same name, options and type names (`DateExpressionOptions`, `DateExpressionResult`, `DateExpressionErrorCode`), so consumers do not change. This supersedes the in-Gramlot location of the parser in 11.83 and the `date-parser/` module organization of GC-225 §065. Parsing semantics and their corpus tests belong to Toolbox; Gramlot tests only the re-export and its shipped bundles. No new parser API, alias or publication is authorized.

<a id="gc-000-shared-websocket-design"></a>

### Parallel HTTP RPC and shared WebSocket design — owner, 2026-10-27

Owner requests one WebSocket held by the primary page, serving its iframe pages
and opened, connected windows through postMessage; every window retains its own
Gramlot. This extends the design scope of 11.72 from direct iframe messaging to
opened child windows and shared server connectivity. Registration, routing,
authorization and lifecycle details still require explicit decisions.

Owner settles the initial transport split: "per ora immagianmo due meccanismi
paralleli : poi posso decidere di fare le rpc over websocket".
RPC remains on the existing HTTP path for each page; the shared WebSocket is a
separate communication channel. RPC over WebSocket is deferred to a future owner
decision, not an automatic fallback or part of the initial implementation scope.

This narrows the initial design relative to the optional RPC-over-WebSocket
realisation in 11.58 / GC-230 Part D; the transport-independent RPC envelope and
existing HTTP behavior remain unchanged. GC-230 §305's socket-close/page-close
coupling remains an explicit unresolved lifecycle decision. This records design
decisions, not a delivered transport or implementation acceptance.

Owner clarification, 2026-10-27: "per la pagina figli ail canale è trasparente :
lei parla col server tramite il suo page id" and "ogni pagina puo ignorare di
essere figlia diretta o no". Each page communicates with the server under its
own pageId; page-facing behavior does not depend on its depth or on holding the
physical socket. Connection selection and interwindow forwarding are internal
responsibilities. Forwarding preserves the originating page identity rather than
replacing it with the primary page's identity. The owner's hypothetical send
with from pageId and content illustrates the logical message; it does not settle
the public method name/signature or wire field names. This refines the shared
channel design above without changing the parallel HTTP RPC decision.

Owner direction clarification, 2026-10-27: "no attento nella send io mando SOLO
al server". Send is exclusively page-to-server; the originating pageId is not a
destination selector. The publish/subscribe analogy does not authorize page-to-page
send or multicast. Receiver declarations and incoming Bag write semantics remain
under discussion in GC-070 §1615.

Owner confirmation, 2026-10-27: "esatto", answering whether the path in the
server's proposed send(pageId, channel, path, data_tytx, fired) is relative to the
path declared by the page receiver. Confirmed example: with
page.receiver('orders', 'data.orders'), channel orders and path selected target
data.orders.selected. The server selects the receiving page and channel; the
receiver supplies the base Data path. This settles relative addressing, not
channel multiplicity, path grammar, empty paths, lifecycle, exact public naming
or the detailed fired behavior. It adds to the shared-channel design above and
does not change the existing RPC envelope.

Owner confirmation, 2026-10-27, answering whether each channel must identify a
single receiver in a page: "no : nessun vincolo" and "non è un problema avere
sovrapposizioni. se poi serve le eviteremo". Multiple receivers may register the
same channel; equal or overlapping receiver paths are permitted. A message is
delivered to the matching receivers, each applying its declared base path.
Do not introduce uniqueness or overlap rejection. This resolves the previously
open multiplicity question without implying delivery to other pages. Any future
restriction requires a new owner decision; delivery ordering remains unspecified.

Owner design direction, 2026-10-27: "unmprogettista di applicazione dovrebbe per
la pagina progettare il datastore del client e quello del server".
The application author designs both the client and server datastores for a page,
including their intended relationship. Do not infer a complete automatic mirror
from the earlier word counterpart. The two-store design belongs to the same
logical page identified by pageId; concrete structure, transfer declarations,
storage ownership/lifetime and synchronization rules remain to be specified.
Server-side dataController/dataFormula were discussed as a possible reactive
execution model, not approved as an implemented API or runtime contract.

Owner authorizes an isolated Uvicorn PoC, 2026-10-27: "potremmo fare in branch
separati un poc con le modifiche all adapter python e a gramlotr per gestire
i websocket ?" and "per ua prova neutra potremmo usare solo uvicorn".
The bounded work spans core and gramlot-py-server in separate development
worktrees/branches. The owner selects "Prima pagina singola, poi finestre figlie"
for a trial of a per-page Bag, declarative dataBinder, initial snapshot,
bidirectional changes and one reactive server controller producing an outcome.
This advances that scope from design-only to PoC implementation authorization;
API decisions not yet specified remain subject to section 1/11.43.
For this experiment, the Python adapter may use the local core branch and
qualify Uvicorn first, rather than requiring a released core and simultaneous
implementation in all five adapters. The permanent host-neutral boundary of
section 7 remains: shared semantics in core, ASGI/WebSocket integration in
gramlot-py-server. Bag and Builder sources remain outside the edit scope.
Kajenn and child-window routing are later work, and publication, deployment
and acceptance into main are not authorized. The HTTP RPC path is preserved.

Owner specifies the separate server class, 2026-10-27: "la chiamerei PageStore
e la metterei nello stesso modulo della Page, con un suo main che costruisce
la recipe". PageStore.main builds the server recipe and its named methods
execute server behavior; Page.main continues to build client Source. This
supersedes the proposed Page.store(root) entry point, rejected by "no farei
una classe diversa". The two classes are not combined.

Owner authorizes a bounded Bag JS correction, 2026-10-27: "ok correggilo allora
se è un errore", after the explanation that popNode forwards reason in the
pathlist argument of _onNodeDeleted. For this defect only, section 14's
dependency-edit prohibition is lifted for the owning genro-bag-js repository,
including regression tests and local package verification in the PoC.
Builder source remains excluded; no release or publication is authorized.

Owner advances the shared-window PoC, 2026-10-27: "ok procediamo con iframe e
finestre figlie, mantenendo una sola websocket nella pagina primaria".
This supersedes the single-page implementation limit above: implement and test
iframe and opened-window routing through parents, including descendants, with
one physical WebSocket in the primary and each page's own pageId and PageStore.
The existing dataBinder API and parallel HTTP RPC remain unchanged.
The bounded Uvicorn/local-core experiment authorization continues; this is not
authorization for Kajenn, reconnect, persistence, publication or deployment.

Owner confirms server recipe activation, 2026-10-27: "si certo diciamo che
se metto il page store deve funzionare", after the bounded proposal to recover
Python reactivity in GramlotBuilder for PageStore only, with node/child/container
trigger context and separate binder synchronization. Declaring PageStore is
sufficient: hosting activates and closes its builder runtime automatically.
Ordinary Page authoring remains inert. Implement current Bag-event routing,
fresh parameter resolution and trigger context for synchronous controllers and
formulas; keep generic genro-builders/Bag sources and unrelated deferred features
outside this change. This supersedes the PoC's minimal controller executor,
not the current first-party dependency ownership boundaries.

Owner extends the shared WebSocket PoC to RPC, 2026-10-27: "quindi potremmo
far passare anche le dataRpc sulla stessa websocket mantenendo la sintassi
attuale?" followed by "bisognerebbe quindi completare il girmwebsocer ance
facendo transitare le rpoc". This supersedes the HTTP-only RPC restriction of
the earlier PoC. With websocketUrl configured, the existing asynchronous RPC
envelopes use the primary socket, including child-page routing; dataRpc authoring
and the server dispatcher remain unchanged. HTTP remains the transport for
hosts without that channel. No automatic HTTP retry or synchronous WebSocket
call is introduced. Cancellation is cooperative and cannot undo completed
side effects. The bounded Uvicorn scope and publication restrictions remain.

Owner unifies page-family communication, 2026-10-27: "la pagina main deve avere
i suoi iframe e i suoi popup ... ogni iframe poi ha l'elenco dei suoi ... alla
chiusure di una finestar si debono chiudere le figie ... le nipoti" and
"dovrebbe essereci u. solo protocollo di comunicazione usato da tutti".
Extend the existing FrameMessages mechanism to own the direct Gramlot
parent/iframe/popup hierarchy, peer identity, readiness and recursive closure.
Publish and server-bound binder/RPC traffic share that protocol and registry.
Remove PageStoreConnection's parallel window handshake, listener and lifecycle.
Its pageId routes remain transport routing information, not a second window
registry. Only registered Gramlot children belong to the hierarchy; unrelated
windows are excluded. Closing a page or removing its Source iframe tears down
its descendants, including opened popup windows. No cross-window direct
Gramlot calls, worker migration or publication is authorized by this change.

Owner authorizes WebSocket publication to PageStore topics, 2026-10-27:
"vorrei potere usare anche la publish e subscrive attraversi i websochet ...
avere sul page stire dei datacontroller subscribed" and the routing rule
"verso il server senza indicare un ... id significa quello del mittente ...
se invece indico un page id ... un altro id ... se ho il permesso".
The owner selects "Consentito tra pagine dello stesso owner" for authorization.
Use the existing publication descriptor with server=true and optional pageId.
Omission targets the sender's PageStore; an explicit pageId targets another live
PageStore owned by the same owner, including on another socket. Preserve the
verified sender identity separately from the destination. Activate existing
subscribe_<topic> declarations in the Python recipe and retain named payload,
declared-argument precedence, local-first publication and synchronous provider
semantics. This supersedes the earlier exclusion of server-topic delivery for
this bounded Uvicorn PoC. It does not authorize cross-owner delivery, retained
topics, retries, a distributed broker or RPC-style replies to publications.

Owner corrects publication rejection and confirms acknowledgements, 2026-10-27:
"dovrebbe rifiutare solo quel messaggio" and "se ... publish segue il protocollo
simil rpc allora basta rendere 'ok' oppure un errore". A server publication
uses a correlation id and returns ok or a structured error to the sending
page on the existing socket. This supersedes the no-reply restriction above
and socket closure on a rejected destination or publication payload.
Synchronous subscriber completion produces ok; it is not a database commit
guarantee or a controller result. Produced data still travels through binders.
Application failures are error outcomes without rollback. Socket identity
and transport failures remain separate. No retry, retained delivery or new
window protocol is authorized.

Owner supersedes subscriber-completion acknowledgement, 2026-10-27:
"non facciamo mai wait" followed by "ok" after confirmation that a subscribed
controller does not delay the publication acknowledgement. A server publication
acknowledges validation and acceptance before invoking its subscribers, without
wait/nowait/sync options. Validation and authorization failures still return
correlated errors. Subsequent controller failures do not replace the acceptance
or close the socket; applications expose business outcomes through Data.
This supersedes the completion/error semantics above, not owner checks or
page-family routing. No asynchronous Python provider or worker execution is
introduced: controllers retain their synchronous, serialized execution.


Owner extends the gallery scope, 2026-10-27: "metti esempi in gallery", then
"Sì, includi gli adeguamenti" to preserving PageStore during gallery staging,
enabling the Uvicorn WebSocket for the examples and staging current lesson URLs.
Add Python-first trial lessons in gramlot-examples and the bounded gallery
integration in gramlot-py-server. Preserve the optional PageStore class and the
gallery Logic companion; use existing catalogues and the common family channel.
This authorizes these integration changes beyond the examples-only boundary;
it does not authorize other adapter WebSocket implementations or deployment.


Owner adds a family publication lesson, 2026-10-27: "aggiungiamo anche un esempio
con iframe e finestre figlie che fanno publish verso il PageStore mantenendo una
sola websocket nella primaria". The owner additionally answers "Sì, correggi anche
questo" to the bounded core fix for the false channel error during intentional
parent closure. Once Gramlot is disposed, removing a family channel must not
announce transient channel loss before the existing recursive close message.
Live-page channel loss still propagates. No new protocol or lifecycle state.


Owner adds publication sender metadata, 2026-10-27: "sì aggiungilo come metadato
della publish e aggiorna l'esempio così il controller può sapere il pageId della
finestra mittente". The server passes the validated publication sender pageId
to PageStore subscribers as metadata separate from application payload. This
extends the existing topic context; it supersedes payload-only dispatch without
changing owner checks, acceptance timing or the single family WebSocket.
The gallery recipient exposes the received sender identity through its Bag.


Owner approves server-to-browser publication, 2026-10-27: "sì implementiamola e
aggiorniamo l'esempio così il controller del PageStore fa una publish verso la
finestra mittente e lì un datacontroller subscribed la riceve". Extend the agreed
PageStore.publish with explicit page_id to address the browser page of the same
owner. Omission preserves local PageStore subscribers. Route through the existing
primary WebSocket and family channel, including another primary connection. The
browser delivers the topic to its existing subscriptions. This is a new event,
not the correlated acceptance or a controller-result RPC. No retention, replay,
new socket or parallel window protocol. Missing/disconnected targets fail locally
on the server; application subscriber failures must not close the browser channel.


Owner approves reverse publication metadata, 2026-10-27: "sì aggiungiamo anche
i metadati nella publish dal PageStore al client e aggiorniamo l'esempio così il
datacontroller nella finestra figlia mostra il pageId del PageStore mittente".
The server produces metadata.pageId from the validated source PageStore identity;
the outer pageId still routes to the browser recipient. The browser controller
receives _subscription_metadata separately from payload. This extends the
previous reverse event without changing delivery, ownership or acknowledgement.


Owner authorizes release preparation and Bag JS publication, 2026-10-27:
"ok allora prima pubblichiamo la correzione di Bag JS, poi allineiamo tutto alle
versioni correnti e risolviamo i test per fare release". The previously approved
delete-origin correction may be published in its owning Bag JS repository.
Integrate the PageStore/WebSocket work with current Gramlot, Python adapter and
examples releases and resolve required tests. This supersedes the no-publication
restriction for that dependency correction and authorizes coordinated release
preparation; preserve unrelated newer work and the existing deployment boundary.


Owner authorizes coordinated publication and deployment, 2026-10-27:
"Sì, pubblica e aggiorna le gallery", answering the explicit question about
core 0.3.19, Python adapter 0.3.19, examples 0.3.20 and the automatic update of
both public galleries. This supersedes the release-preparation-only and
no-deployment boundary for these candidates. Publish through the existing
verified workflows in dependency order, then verify both hosted galleries.
The WebSocket adapter scope remains Uvicorn; no other adapter implementation
is authorized by this release approval.


### Kajenn WebSocket and database integration — owner, 2026-10-28

Owner: "ora portiamo la gestione websocket anche su Kajenn, usando il suo
supporto nativo e su kajen usando kajen db metti anche il supporto ad asqueel
e agli altri db."

This extends the Uvicorn-only integration scope to the Kajenn adapter in
`gramlot-py-server`, using Kajenn's native WebSocket facilities and reusing the
existing Gramlot channel semantics: one primary connection, child-page routing,
PageStore binders, RPC and publication with owner validation and sender metadata.
The existing Uvicorn integration remains supported. Shared channel rules belong
to the integration repository; core remains independent of Kajenn.

Database integration must use Kajenn and kajenn-db's existing handlers, including
Asqueel and the available SQLAlchemy/Django implementations. This request does
not imply complete backend capability parity: declared upstream limitations
must remain explicit. The Page/PageStore authoring API is awaiting the owner's
answer to the proposed db(name)/async_db(name) surface. No new database-selector
contract or ORM is inferred. This supersedes the preceding Uvicorn-only and
no-database implementation limits for this bounded increment; publication and
deployment of the new increment are not authorized by this request.


Database authoring API confirmed, 2026-10-28: owner answers "Sì, db e async_db
su Page e PageStore" to exposing db(name)/async_db(name) through Kajenn's
configured databases and kajenn-db handlers, without introducing dbSelect or a
Gramlot ORM. The adapter owns Kajenn call registration, sync worker execution
and database cleanup; core exposes only backend-neutral access and invocation
seams. Synchronous PageStore recipes remain synchronous. This resolves the
pending API question above.


Kajenn/Asqueel gallery example authorized, 2026-10-28: owner says "sì procediamo
con l'esempio in gallery Kajenn e Asqueel su SQLite, con lettura e salvataggio del
cliente anche da iframe e finestre figlie". Implement the optional Python
catalogue in gramlot-examples and its Kajenn/SQLite setup in gramlot-py-server.
Use existing Source, dataBinder, PageStore controllers and publication, with one
primary WebSocket. Read/save outcomes remain Data; use a dedicated demonstration
database and explicit commits. The upstream cancellation issue remains tracked
in Kajenn #89; this synchronous example does not change that work or authorize
publication/deployment.


Prepared collection named exports — owner, 2026-10-29: "ok", confirming the
proposed change for issue #80: the fixed prepared collection wrapper also
re-exports named exports from collection.js. Python and JavaScript artifact
verification use that wrapper, and existing prepared collections must be
regenerated. This supersedes the prior fixed-wrapper format; no old-format
compatibility path or publication is authorized.

Public release authorized, 2026-10-28: owner says "rendi tutto pubblico" after
reviewing the completed Kajenn/Asqueel gallery. This confirms publication of the
core host database API, native Kajenn adapter and optional SQLite examples,
including package releases, consolidation into main, public documentation and
the existing automatic hosted-gallery update workflows. The optional Kajenn
catalogue is distributed as source/pages and its runner; the existing deployments
continue to serve their standard catalogues. Kajenn #89 remains an explicitly
documented upstream async-cancellation limitation; no upstream source correction
or claim that it is resolved is authorized by this publication request.


### Amendment 11.93 — auxColumns implementation limited to Kajenn initially — 2026-10-28

Owner correction in the selector review chat: “no auxciolumn va implementato magari con sintassi diverse e in ogni caso per ora è relativo solo al backend kajen nentre gli altri non hamno le capabiities”.

auxColumns is required implementation work, initially available only through the
Kajenn backend. Other backends do not currently have this capability. Its purpose
must be supported even if the destination syntax differs from legacy; no specific
replacement syntax was selected by this instruction.

This clarifies §8's backend-specific boundary and supersedes the review's framing
of whether to implement auxColumns as a pending decision. It does not generalize
the capability to SQLAlchemy/SQLite or other backends, require legacy syntax
compatibility, or approve a new general capability protocol. Shared browser
presentation stays in core; backend/model integration retains its existing owner.
This is an implementation direction, not a claim that the current Kajenn adapter
already exposes the service. Exact API, result metadata and capability signaling
remain to be settled under §1; no release or deployment is authorized.


### Amendment 11.94 — Selector integration targets Kajenn and Asqueel, not a database engine — 2026-10-28

Owner, responding to the proposed PostgreSQL-first qualification plan:
“basta keajenn e asqueel . poi lui gestisce se postgres o altro”.

The advanced selector integration targets Kajenn + Asqueel. Asqueel owns the
underlying database choice and engine-specific behavior. Do not introduce a
PostgreSQL-first product contract, engine-specific selector paths or separate
Gramlot selector implementations for PostgreSQL, SQLite or another engine.
Use the supported Asqueel contract; missing database-layer capabilities belong
in Asqueel, not in consumer workarounds.

This clarifies §8 and amendment 11.93: auxColumns remains initially scoped to
Kajenn with Asqueel. References to the existing SQLAlchemy/SQLite provider concern
that separate provider, not a ban on SQLite underneath Asqueel. It supersedes the
unapproved engine-by-engine rollout proposal in the preceding chat response.
Integration checks still verify Kajenn/Asqueel end to end; this decision does not
claim automatic support for every database or waive Asqueel's own engine tests.
Concrete selector APIs and new capability signaling remain to be agreed. No
additional dependency edits, release or deployment are authorized here.


### Historical record 11.95 — Overbroad Asqueel authorization interpretation, corrected — 2026-10-28

Owner: “se il piano è prontopuoi implementare come worktree separato”. Separate
Gramlot implementation worktrees are authorized. The earlier version of this
record incorrectly treated that instruction as approval to implement Asqueel
prerequisites directly. The owner's explicit answer to the Asqueel-worktree
question is “fai unnissue”. That answer controls: report prerequisites upstream,
do not implement the dependency in this task. See amendment 11.96. Exploratory
Asqueel changes have been preserved as evidence and removed from the active
dependency worktree; they are not accepted APIs.

### Amendment 11.96 — Upstream Asqueel issue and HTML selector template — 2026-10-28

Owner answers: “fai unnissue” to the question about directly implementing Asqueel
prerequisites; “metterei template e un template html in cui mettere le colonne”
to the auxColumns/multiline proposal, also clarifying “piu che multilane direi che
doun template”.

Use an upstream issue for Asqueel model-caption/search/projection gaps:
[asqueel-org/asqueel#63](https://github.com/asqueel-org/asqueel/issues/63).
The previous direct-dependency implementation interpretation in 11.95 is withdrawn.
Do not substitute consumer implementations for missing Asqueel capabilities.

The selector presentation parameter is template, containing authored HTML with
record-column values. This replaces the proposed auxColumns_multiline control.
The precise placeholder grammar remains a proposal until explicitly confirmed;
the HTML-template decision does not itself approve a general template framework,
a new capability protocol or all advanced result metadata. Kajenn + Asqueel remains
the integration target and Asqueel still owns database differences. This amendment
clarifies 11.93–11.94 and supersedes the multiline proposal. No publication,
release or deployment is authorized.

### Amendment 11.97 — Selector HTML record placeholders — 2026-10-28

Owner answered “Confermo {nome}” to the concrete proposal
template="<b>{name}</b><br>{city}", where {name} reads a record column and inserts
its value as text while authored HTML defines presentation. This settles the
placeholder decision left open by 11.96. It does not change Source-attribute
pointer-template semantics or authorize JavaScript evaluation in a template.
The upstream-issue boundary for Asqueel remains in force. Advanced service/result
capabilities remain separate from this shared rendering contract.

### Amendment 11.98 — Implement the proposed selector package in a dedicated worktree — 2026-10-28

After GC-315 §§110–130 and its first-package summary, the owner asks “puoi provare
in un suo worktree a 9imlementare ?”. This authorizes the proposed package and its
recommended shared-control behavior: automatic selected/template projection,
dbComboBox preserving free text until explicit suggestion navigation/selection,
and an optional dbSelect null choice separate from placeholder. Existing columns
meaning remains unchanged. New work starts from the verified template snapshot
in its own worktree. This is implementation authorization, not acceptance of the
result or permission to publish.

The upstream-issue boundary in 11.96 remains in force. Asqueel #63 is still open
at this implementation checkpoint; do not implement missing dependency APIs in
this task or create a consumer substitute. Advanced response field names and
service capability signaling still require their concrete contract before coding.

### Amendment 11.99 — Bounded Kajenn adaptations for a real Asqueel selector — 2026-10-28

Owner: “si ma per ora puoi usare comunque il db e mettere adattamenti in kajenn
gramlot”. This explicitly permits the bounded consumer adaptations needed to run
the database selectors against actual Asqueel now, in the Gramlot Python/Kajenn
integration. For this selector increment it supersedes the no-consumer-substitute
restriction in 11.96 and 11.98 and the corresponding general restriction in §13.
Explicit trusted selection configuration may supply caption/search fields and
projection mappings while the upstream model helpers are unavailable. Query
predicates and result adaptation belong in that integration, using supported
Asqueel query/session APIs. Database differences remain managed by Asqueel;
do not introduce per-engine branches or change Asqueel/Builder/Bag sources.

Use the existing dbSelect endpoint/provider and {rows, identifier, caption}
response contract, with the confirmed template and selected-field projection.
Qualify a real Kajenn RPC path and an isolated database. No live application data,
publication or release is authorized. The existing dedicated adapter/core worktrees
may be used together for this unreleased integration qualification, superseding
the adapter's release-only setup rule solely within this work. Keep Asqueel #63
open for the complete model-derived APIs; do not claim full legacy parity.

### Amendment 11.100 — Read-only test_invoice_pg model and selector qualification — 2026-10-28

Owner requests using the existing PostgreSQL test_invoice_pg, preparing a complete
model folder for all tables, verifying the customer structure built by Asqueel,
and trying dbSelect/dbComboBox through Kajenn without modifying data. This
supersedes 11.99's isolated-database-only boundary solely for read-only access to
this named database. Catalog inspection and SELECT qualification are authorized;
data/schema writes, migrations and dependency edits are not. Use database-enforced
read-only connections, preserve the model as local application files and record
physical coverage separately from application formulas/behavior qualification.


### Amendment 11.101 — Separate Base and Application galleries — 2026-10-29

Owner's pasted assignment: “Implementa due gallery, Base e Application, in worktree separati” and “Le decisioni seguenti sono già approvate: procedi senza richiederne conferma.” Both galleries and their Python pages belong to gramlot-examples. Base shares one precise minimum physical model of state, customer, invoice, product and invoice_row, implemented through Asqueel, SQLAlchemy and Django in gramlot-py-server. It reduces columns, never rows; dedicated PostgreSQL copies retain every source row and verify counts and relations. PostgreSQL is the common qualification engine, not a new core database dependency. Application reuses the complete test_invoice_pg model with Kajenn/Asqueel, initially qualifying real customer dbSelect/dbComboBox, templates and selected fields. It does not implement a complete Invoice management system.

The source test_invoice_pg remains database-enforced read-only, including Application. No original schema/data changes, record dumps, credentials or personal data enter repositories. Adapter-owned local tooling populates dedicated copies. Concrete models/data access remain in the adapters; examples retain pages, the common specification and dataset references, with no universal modeling framework. No Asqueel/Builder/Bag edits, dependency pins, publication, deployment or merge are authorized. Existing worktrees remain intact. This supersedes the temporary placement of application pages in the Python adapter under 11.100 and extends the dedicated-copy verification scope; the physical/application coverage limits of 11.100 remain.


### Amendment 11.102 — Base customer selector with full state name — 2026-10-29

Owner: “ora fammi una dbselect conil customer e il nome dello stato (non la sigla) in asquell dovrebbe essere sempluce negli altri meno”. Extend the Base gallery's shared customer selector with the related state's name across its three native providers. This supersedes the physical-fields-only presentation restriction of 11.101 solely for this relation projection; the five-table, 21-physical-column dataset stays unchanged. Use native relation/query expressions in the integration and the existing template/selected-field contract in examples. All read-only, dependency and publication boundaries remain in force. This instruction is implementation authorization, not acceptance of its eventual result.


### Amendment 11.103 — Direct auxiliary relation columns — 2026-10-29

> The per-field registration restriction below is superseded by owner clarification 11.104.

Owner: “allora fai come nel legacy, voglio poter mettere auxColumns='@state.name' direttamente nella dbSelect senza dover creare un aliasColumn”. Implement the legacy auxiliary-field authoring path through Asqueel and the shared selector popup, without a model aliasColumn. This extends 11.102 and supersedes the simple-field-only selector projection restriction for explicitly exposed relation paths. Asqueel resolves relations and result aliases; the integration enforces the registered projection boundary. Retain the current columns meaning and template precedence. Reuse legacy response names columns and headers for ordered display metadata (JSON arrays in the current rows/identifier/caption envelope), rather than introduce a separate advanced-service protocol. Other registered providers may expose their existing simple projections as auxiliary columns; this does not authorize a cross-ORM relation language or full legacy parity. Existing read-only and repository boundaries remain.


### Amendment 11.104 — Asqueel auxiliary fields resolve from the model — 2026-10-29

Owner clarification in chat Implementa le due gallery (01a18653-4f32-7ac0-9f91-3f9539643005):
“nel legacy bastava metterlo in auxColumns”, “probabilmente questa feature e asqueel only”,
and “asqueel se chiedo in campo non esistente mi rebnde errore”. Responsibility for
component/provider corrections returns to the dbSelect/dbComboBox chat; the gallery
chat retains pages, models and datasets.

For Asqueel, auxColumns model fields and relation paths are resolved for each
request by Asqueel, without registering each auxiliary field in columns first.
Native compilation errors propagate through the existing RPC error path; they
must not become empty successful results. SQLAlchemy/Django retain their explicit
projection contracts and may reject unsupported inputs. This supersedes the
per-auxiliary-field registration requirement recorded in 11.103, GC-315 §175 and
GC-070 §2450; it is not a new cross-provider relation language. Table registration,
search fields, eligibility conditions and existing non-auxiliary request policies
remain unchanged. Compiled output names, template precedence and the read-only,
dependency and publication boundaries remain in force.


<a id="gc-000-form-drafts"></a>
### Form registers and incomplete typed drafts — 2026-10-29

Owner: “Sì, teniamo il testo incompleto nel Source e l’ultimo valore tipizzato
nei Data, bloccando il salvataggio. Aggiorna il contratto e procedi con la prima
tranche delle form, con test e un esempio nella gallery.”

The form Source node owns its baseline, net changes (including previous values),
errors, pending validations and unfinished editor drafts. Logic contains behavior,
never these registers. Inside a form, parsed values enter Data even when validation
rejects them; unparseable number/date text remains on the field Source while Data
retains its last typed value. Both errors and unfinished/pending validation block
acceptance. Returning to the loaded value clears the net change. Outside a form,
the existing accepted-value policy remains unchanged. This supersedes the historical
field-only rejection rule solely inside a form. The first tranche is a local GUI
lifecycle; server persistence, record stores, undo/redo and Invoice remain separate.
The earlier form study in another worktree numbered its amendment 11.95; this stable
anchor preserves that decision without replacing this checkout’s unrelated 11.95.


<a id="gc-000-grid-view-ownership"></a>
### Independent grid collection views — owner, 2026-10-29

Owner: “si confermo, ogni grid deve avere ordinamento e filtered propri
condividendo gli stessi dati. procedi e metti in gallery un esempio con due grid
ordinate e filtrate diversamente”. Each grid owns a Source-attached collection
view with its own order index, sort criteria and filtering. The parent collection
store shares the original resident Bag nodes and publishes their changes.
This supersedes GC-375's earlier shared row-node rowidx and containing-node
sortedBy/filter contract for this worktree. Sorting or filtering one grid must not
change another grid or write ordering metadata into shared business nodes. No
record copying, dependency edits, general router change or remote-store contract
is authorized. Source-owned widget state follows the existing ownership rule.


### Independent grouplet collection — owner, 2026-10-28

Owner: “ok allora su worktree separato comincia ad implementare i grouplet come
collezione autonoma”, accepting Gramlot components built on the existing remote
Source mechanism. Implement in the prepared grouplets worktree, starting with the
base grouplet in its own opt-in collection. Reuse the current collection
preparation/activation, Source/Data and remote request lifecycle. This authorizes
the component implementation; it does not settle the saved-resource format or
Kajenn write API. The requested resource integration remains in the plan. No
release or deployment. This supersedes the unapproved Page-object-only proposal,
not the existing core/host ownership boundary.


### Incremental grouplet gallery cases — owner, 2026-10-28

Owner: “si :farei un pezzettino per volta e farei nela. galleri dei casi con i
@source necessari”. Deliver one grouplet increment at a time with runnable
gallery cases containing the required Python @source methods. Connected changes
to gramlot-examples are authorized for these examples. Examples remain in their
own repository; this does not authorize a runner in core, a public deployment
or acceptance of future composed-family/resource contracts.


### Grouplet card first increment — owner, 2026-10-28

Owner requests: “ok procediamo con i grouplet card, sempre guardando i test legacy
e con esempi completi nella gallery”. The concrete follow-up proposal was confirmed
with “Confermo questo primo incremento”: bindable title, top/left/right header,
checkbox and collapse state in Data, static or remote/@source content and nested
cards. Use ordinary Gramlot bindings, boolean collapsible/collapsed and paths
relative to the card datapath. Do not add legacy titleField/titleTemplate or
collapsible='closed' alternatives. The complete gallery case is an order dossier
with customer, billing and delivery. Menu/Clear, documentation and shared form
integration remain subsequent increments. This authorizes the first groupletCard
component in the optional grouplets collection and connected gallery work; it
does not change Source/Data/remote ownership or approve a resource/save protocol.


### Grouplet card checkbox label — owner, 2026-10-28

Owner: “sì aggiungi checkboxLabel e metti una scritta chiara accanto ai checkbox
nella gallery”. Add checkboxLabel to groupletCard for the application-defined
meaning of its optional header checkbox. Render a visible native label beside
the control and use it as its accessible name. The gallery labels its review
checklist explicitly. This extends the confirmed card presentation only; checkbox
Data binding and state ownership are unchanged.


### Grouplet card menu and Clear — owner, 2026-10-28

Owner answers “Confermo questo contratto” to card.menu()/menuline header menus
and a Data-bindable boolean delitem enabling Clear. Clear asks for confirmation
and nulls only writable value bindings inside the card Data scope, including
nested cards, preserving external Data and fold/review states. The gallery must
include complete shipping management, custom actions, cancellation and an invoice
lock. This supersedes the menu/Clear deferral for the first card increment only.
Reuse shared menus, confirmation and binding rules; no legacy editmenu dictionary,
form engine, save protocol or publication is authorized.


### Grouplet card inline guide — owner, 2026-10-28

Owner chooses “Primo incremento: guida nella card” in response to the concrete
proposal: doc as Data-bound Markdown, an information button, readable popup even
while the card is collapsed, Escape closure and a complete customer/delivery
gallery lesson with contextual guidance. This authorizes the read-only card guide
and connected gallery increment. Shared documentation addresses, manual/notes
lookup, editing, languages and permissions via resources/Kajenn remain a distinct
required future contract, as explicitly selected by the owner; they are not
implemented or implied by this Markdown presentation. No publication.


<a id="gc-000-resident-grid-window-20261029"></a>
### Resident Grid viewport — 2026-10-29

Owner: “sì procedi con la virtualizzazione della grid sulla Bag residente,
mantenendo altezze variabili, sort e filtri per ogni grid. metti in gallery un
esempio con 10000 righe così proviamo lo scroll. pria 1000”. The final correction
sets the first gallery fixture to 1,000 rows. Approves bounded DOM rendering of
each Grid's resident view, preserving variable/manual heights and independent
sort/filter state. Supersedes PORT-0026's fully resident DOM limitation only.
Data remains fully resident; no partial network provider, database editing or
publication is authorized. Non-Asqueel database adapters load complete selections;
Asqueel partial loading remains future scope.


### Base XL dataset and resident invoice-row Grid — owner, 2026-10-29

Owner: “usiamo test_invoice_pg_xl per la copia Base e facciamo un esempio con
le righe fattura, con la tendina fino a 100000 e i tempi server così proviamo
davvero”. This supersedes the Base source choice of 11.101: the same five-table,
21-column specification now takes all rows from test_invoice_pg_xl. Refreshing
the three dedicated Base copies is authorized; preserve a local recovery copy
before replacing their data. Both original datasets remain database-enforced
read-only. Application's source and complete model remain unchanged. The new
Python gallery example uses existing native ORM invoice/product relations and
dataRpc to return up to 100,000 rows as a fully resident Bag, with query/endpoint
timing. This introduces no core API, partial server loading or dependency edits.


### Separate JSON/JSONL selection experiments — owner, 2026-10-29

Owner requests separate pages, one with the current full-response behavior and
one using JSONL with TYTX iterators, displaying query, transfer, Bag creation
and search timings. Authorization is experimental, not approval of a public wire
protocol or release. Keep the original gallery lesson and ordinary RPC unchanged.
The comparison uses HTTP for both new pages (the original gallery uses WebSocket).
Reusable browser behavior and typed framing belong to an isolated core experiment;
Kajenn integration owns HTTP streaming, examples own Python pages/query declarations.
Both use ordinary endpoint ownership/auth dispatch. Build the new selection in
isolation and publish only after a valid completion receipt. Late/failed/cancelled
loads cannot replace the last successful selection. Search timing is an optional
binding on the existing searchBox, measuring applyFilter only (no debounce/paint).
No dependency source changes, publication or final protocol acceptance are implied.

<a id="gc-000-virtual-selection-20261223"></a>
### Virtual selection ownership · 2026-12-23

Owner instruction: “sposta tutta la logica dalla gallery nella grid e negli adapter asqueel dei tre server”
and “con la grouped view sulla stessa cache”. This supersedes the 2026-10-29
experiment's allocation of the lifecycle to the example and of windowSelection
to an experimental collection. The standard Grid collection owns the generic
viewport coordinator. Each server adapter owns materialization, requests,
search, ordering, grouping and cleanup. Examples declare their selection
and present its results. Primary and grouped reads share a page-owned
selection. No database or host dependency enters the core.

<a id="gc-000-cached-selection-20261029"></a>
### Bounded Asqueel cached-selection experiment — owner, 2026-10-29

Owner instruction: "sì procedi con una pagina Asqueel only sulle righe fattura,
cachedFetch sul server e finestra piccola nel browser. ricerca e sort sul server,
con i tempi di materializzazione, prima finestra, scroll e ricerca. in questo caso
possiamo mettere 500000 come limite. ovviamente se sono magari solo 1000 righe non
usaom la cached". Threshold confirmation: "proviamo con 1000 in ogni caso potrebbe
essere un parametro di config". Scope: one additional optional gallery page; the
resident JSON/JSONL/complete WebSocket comparisons remain available.

The core owns generic bounded viewport geometry and request bindings; the isolated
windowSelection experiment coordinates Source/DataBinder/PageStore messages.
The example owns the invoice query and server selection lifecycle. The integration
owns the Asqueel model/connection. No database dependency enters the core.
Grid receives a small Bag and explicit total/start/revision, never placeholder
BagNodes for the full selection. Sort/search execute on the server, per page.
This bounded experiment does not accept a general remote CollectionStore API.

Owner explicitly answered "si" to request_user_input_async
call_3431a1b186554c889bfa46533de4eb80: create schema _asql_ in local
`gramlot_base_asqueel`, NOLOGIN role `gramlot_cached_trial`, SELECT on the five
example invc tables and writes in the cache schema. The role is a PostgreSQL
cluster object; this experiment grants it access only in the named local database.
No source database writes, ordinary service privilege changes, dependency source
edits, releases or deployments are authorized. Cache tables are isolated by a
unique PageStore owner and explicitly cleaned on close. Process crashes require
explicit cleanup; no automatic TTL or live snapshot refresh is claimed.

<a id="gc-000-jsonl-adoption-20261030"></a>
### JSONL for local resident invoice selections — owner, 2026-10-30

Owner: "allora eliminiamo pure il json e usiamo jsonl". Asked whether this also
covers Database grid · resident invoice rows in the floating pane, the owner
confirmed "Anche la grid nel floating" (request_user_input_async
call_a4e20d5f2e4b40c1ae240d97864a828c). Scope: the local resident invoice-row
examples and their existing Kajenn JSONL host, in addition to the transfer lesson.
This supersedes retaining complete JSON HTTP/WebSocket comparison variants in
the local trial. The measured comparison remains historical evidence in GC-375.

Use the existing TYTX iterator JSONL path and publish the completed Bag atomically;
remove its JSON alternative, wire selector and full-response trial endpoint.
The floating invoice grid shares that loader/query, preserving layout and local
sort/filter. The local Base and release-preview hosts must expose the JSONL route
when serving the floating page, independently of the optional timing catalogue.
No general dataRpc transport replacement, adapter-wide public protocol, dependency
source change, release or deployment is approved by this bounded adoption.


<a id="gc-000-environment-collections-20261030"></a>
### Environment collections and deferred engines — owner, 2026-10-30

Owner: "Sì, procedi così: collezioni disponibili dalla classe base dell’ambiente
 e moduli esterni caricati solo quando servono. Verifica i pesi e togli gli import
 delle collezioni dai singoli esempi." This supersedes per-example selection for
collections already included by the environment; it does not activate every
installed Python package or discover arbitrary packages by import side effects.

The environment declares its prepared collections once. Its effective Page base
makes their complete grammar and browser components available to every page.
Python and JS servers compose and cache an environment-local Page class without
mutating the imported application class. Existing additional Page.gramlots
selections still accumulate. Prepared grammar is reused across openings.

A component declares an external engine through its existing dynamic module
import. The collection generator preserves that boundary as inventoried ESM
chunks: activating the collection must not fetch CodeMirror, Jodit, ProseMirror
or Typst. First component use imports its engine; the browser module cache
shares the import within a document. Bootstrap retains verified collection URLs
and build IDs; relative engine URLs remain part of the same verified artifact.
No additional engine metadata schema or parallel loader is introduced.

The existing self-contained file-origin export embeds verified derived bundles.
It currently retains eager engine bytes; deferred downloads in that profile are
not claimed. Changing that packaging is a separate unresolved part of this goal.
No dependency edits, public release or deployment are authorized by this change.

<a id="gc-000-common-release-20261030"></a>
### Complete common-base release — owner, 2026-10-30

Owner requested a release now ("tutto sommato preferirei fare una release proprio
ora e poi ripartire da li col resto") and rejected excluding the latest Grid work:
"no: mi serve tutto nella release attuale". This explicitly supersedes the local-only
publication restriction of the resident virtualization, JSONL selection-transfer,
cached-selection and environment-collection increments above. Their technical
boundaries and experimental status remain unchanged.

Include the consolidated core, Python and JavaScript servers, examples, complete
Grid changes, typed JSONL loader and optional Asqueel cached-selection lessons.
The experimental selection_trial collection is prepared by the normal core build
and distributed as gramlot.collections.selection_trial, so installed examples
need no private build directory. Invoice application remains excluded. Python
compiled-page export stays suspended; dataSelection/dbQuery and database-managed
permissions remain design work. Bundle deduplication is deferred until after the
release. No TestFlight upload or new database privilege provisioning is authorized.


<a id="gc-000-grid-jsonl-loading-20261101"></a>
### Initial JSONL Grid loading feedback — 2026-11-01

Owner: “lo stesso indicatore deve comparire anche durante il caricamento iniziale delle 100000 righe via jsonl, sempre con il delay”. Bounded extension: selectionTrial writes a boolean loading
parameter to Data; Grid reads loading and combines it with its missing-window
request state. Reuse the centered SVG and its 200 ms delay. Bind the floating
invoice and JSONL timing examples through their existing Data scope. Only the
current request may clear loading; failures/cancellation preserve the last
completed selection. This supersedes GC-375 §140/145's limitation to missing
windows for these JSONL examples. No new transport, cache, editing, publication
or general provider contract is approved.


<a id="gc-000-shared-editing-20261101"></a>
### Shared local editing for forms and grids — 2026-11-01

Owner: “sì procedi con il meccanismo comune di editing per form e grid, senza
duplicazioni e senza collegare ancora il db. verifica che la form continui a
funzionare e che scrollando non si perdano bozze ed errori della grid”.

Generalize the existing Source-owned form session for resident Bag grid editing.
Use one baseline/change/error/draft lifecycle and existing typed controls and
validation rules. Form-contained grid data participates in the same session;
standalone grids own a local session. Editor disposal/virtualization is distinct
from removal of its data field. Typed invalid values remain in working Data;
unparseable text remains a Source-owned draft and blocks local acceptance.
No database writes, autosave, row traffic lights or remote-window editing are
authorized in this tranche; those integration responsibilities remain specific
to Asqueel–Kajenn. This extends the local form contract and resident read-only
grid scope only for the approved local editing work.


<a id="gc-000-session-validation-20261101"></a>
### Validation survives editor unmount — 2026-11-01

Owner: “quel limite non va bene: la validazione deve appartenere alla sessione e
continuare anche se scrollando l'editor viene chiuso. sistemalo alla radice,
senza workaround”. This supersedes the reported cancelled-validation limitation
of the preceding local editing tranche. The shared editing session owns rule
execution, cancellation, pending results and errors. Removing an editor's view
must not cancel validation or require reopening it. New candidates, changed
validation dependencies, row removal, load/restore and session disposal invalidate
obsolete work. Existing Source declarations retain callback scope while their
views are unmounted; no hidden editor, alternate Data tree or DB save is added.

Within an editing session, parsed candidates and accepted normalization use the
same canonical HtmlElement.writeParameter binding writer directly from the session;
the temporary ControlAdapter no longer owns those writes or validation completion.
Standalone controls retain their existing adapter commit contract.


<a id="gc-000-editing-reports-20261101"></a>
### Shared editing reports — 2026-11-01

Owner: “ora mettiamo anche l’elenco degli errori e la history delle modifiche,
come nel poc, usando la sessione comune a form e grid”. Add shared session reports
for validation errors and outstanding changes, with original/current values,
including form fields and grid cells. PoC evidence is grid-status.js and
GridEditor.confirm in gramlot-poc/js/dom/src/collections: its changes Bag is a
baseline-relative summary, not a chronological audit or undo/redo stack.
Reports read existing session registers; they do not own editing state. Selecting
an entry asks the relevant field/grid presentation to focus that data path,
including virtualized rows. A hidden/removed field must not silently reset a
filter or mutate Data. No persistence, autosave or audit log is added.


<a id="gc-000-grid-editing-arrows-20261101"></a>
### Grid editor arrows — 2026-11-01

Owner confirmed “Sì, come nel PoC” to: Up/Down move to the same editable column
in the previous/next visible row while retaining drafts and errors; Left/Right
remain caret keys; Tab changes editable cells. Menus, dates and multiline editors
retain their own arrow behavior. Navigation follows each grid's filtered/sorted
view and reveals virtualized destination rows; it does not wait for validation.


<a id="gc-000-grid-caret-boundaries-20261101"></a>
### Horizontal cell navigation at caret boundaries — 2026-11-01

Owner requested Right at the end of a field to advance and Left at the beginning
to return to the previous field; clarified “Campo successivo, anche compilato”.
This supersedes the preceding unconditional Left/Right caret-only statement.
In single-line text editors, collapsed selection at the text boundary navigates
through editable cells using the existing view order. Otherwise the control owns
the key, including selected text, modified keys, composition and open popups.
Multiline and date/time controls keep their existing keyboard behavior. Moving
between cells retains drafts, errors and session-owned validation. This adds no
empty-field search, alternate editor or new editing state.

### Amendment 11.105 — Asqueel relation-tree enrichment in the adapter — 2026-11-01

The owner rejects adding the explorer enrichment to the Asqueel resolver and directs “no. er ora fallo nel nostro adapter”, in response to the explicit question whether the resolver itself should return groups, virtual columns and explorer metadata. For this bounded relation-tree increment, `gramlot-py-server` may enrich the Asqueel relation resolver's output using the Asqueel model to supply those explorer features. This is a temporary exception to §13's ownership of a missing explorer capability; it supersedes that ownership rule only for this adapter enrichment. Core remains host/database independent. This decision does not authorize editing Asqueel, changing unrelated dependency boundaries, bypassing application authorization, publication or release.
<a id="gc-000-uploader-design-direction"></a>

### Shared uploader design direction — owner, 2026-10-29; resumed 2026-10-30

Retrievable decision record: Codex chat **Inventaria gli uploader legacy di
Genropy**, `01a1876d-e384-7c92-8abb-8599c230162d`. The owner states:
“Progettiamo il contratto per entrambi, ma realizziamo prima il percorso con
server. Prepariamo il piano completo per step. faremo tutto in worktree separato”.
They answer “si” to Python ASGI/Uvicorn through gramlot-py-server, and “ok” to each
of: a dedicated binary channel coordinated with Gramlot; destination resolved by
an authorized server application operation; preparation with temporary
authorization followed by binary transfer; retry only after an unsaved outcome,
reconciliation of uncertain outcomes and cancellation with cleanup/actual result.

On 2026-10-30 the owner requests a delegated implementation for the visual Source
editor after “no serve un uploader”, rejecting a separate readText proposal. This
authorizes resuming that shared uploader workstream; it does not turn unanswered
API, state, wire, token-lifetime or storage choices into approved decisions.
The dedicated channel is a confirmed design direction; the exact bounded addition
to GC-230/11.58 must be agreed before transport code. Existing inout and RPC
contracts remain unchanged until then. GC-385 separates confirmed direction from
the concrete proposal and its pending decisions. No local-file substitute is
introduced in the editor.


Uploader start modes — owner, 2026-10-30: “Sì, entrambe le modalità” confirms
immediate transfer after file selection/drop and explicit transfer started by
Upload, using the same queue and engine. Supersedes the pending UI-mode decision
recorded in GC-385 §005. It does not by itself confirm the proposed public API
spelling, transfer URLs or server-operation declaration.


Uploader server boundary — owner, 2026-10-31: in Codex chat Inventaria gli
uploader legacy di Genropy, the owner answered “ok” to the concrete client
`uploader` declaration, then “ok” to the server boundary: `@upload(auth=...)`
returns an application-owned `UploadTarget` with max_bytes and write, finish,
abort and status operations; the server authorizes admission, and transfer
results support reconciliation. The first implementation is ASGI/Uvicorn.
This adds a dedicated binary channel to 11.58/GC-230: typed control and outcome
messages retain the existing envelope, while binary bytes travel separately.
The existing RPC and close contracts remain valid. Other adapter implementations
are delivered separately; capability must not be claimed before implementation.
Precise control and binary wire conventions remain to be specified consistently
for server and serverless without inventing unapproved alternatives.


Per-file uploader metadata — owner, 2026-11-01: “Sì, confermo. Procedi con i metadati per file e poi con le altre funzionalità mancanti.” The owner confirms GC-385 §050: each queue row owns an editable metadata Data Bag; preparation snapshots it as the always-present `fields` mapping alongside `name`, `size` and `mediaType`. The application operation validates its fields. This extends the previously fixed three-field preparation record for the shared server and serverless contract; files, grants and destinations remain outside Data. No editable-grid contract is approved by this decision.


il controllo nel core”, in reply to the concrete clipboard regression: a duplicate
nodeId is rejected only after live Source insertion. Approves a bounded extension
of `validateCandidate` to reject nodeId conflicts before mutation. Validate nested
candidate duplicates and mounted conflicts, retaining replacement-descendant
exclusions and protecting the retained target/outside nodes. No nodeId rewriting,
new clipboard/core API or consumer workaround is authorized by this correction.


Serverless uploader operation — owner, 2026-11-01: “ok” following the explanation of the proposed operation executed in the Worker confirms that the browser passes the selected file and its metadata to the Worker, where the application upload operation chooses its destination and returns its outcome to the shared queue. Serverless execution does not itself provide persistent storage. The transport details and full verification remain open.


Worker uploader transport — owner, 2026-11-01: “ok” confirms GC-385 §055: the browser passes the selected File to the Worker, which reads bounded chunks, reports progress and returns the target outcome. Cancellation and status follow the shared semantics; a terminated Worker cannot establish that an external write was unsaved. This extends the shared uploader binary channel to the Worker; it adds no persistence guarantee.


Per-file metadata form — owner, 2026-11-01: “Sì, va bene. Procedi così e poi continua con le altre funzionalità mancanti.” confirms a file list and a form for the selected file, with fields declared by the application and ordinary Gramlot bindings. The form edits the selected queue row metadata before manual upload. This does not define editable grid cells or introduce a second metadata store.


Attachments for a new record — owner, 2026-11-01: “Sì, carichiamoli dopo il salvataggio” confirms that files selected for an unsaved parent remain in the browser queue and are uploaded after the parent is saved. Closing the page beforehand loses those selected files. This does not select a database model, storage backend, service API or a temporary server-side attachment lifecycle.


Per-request application identity — owner, 2026-11-01: “Sì, identità fornita dall’host (consigliato)” confirms that the host provides the authenticated identity of the individual request to the application method and the application checks access to the particular record. The identity is host-supplied, not client metadata; absent identity is None/null. A fresh Page receives it per invocation, never on the shared server. This extends GC-230 §030, where the per-call identity previously reached only the auth evaluator. Application login, user model, storage and record permissions remain outside Gramlot.


Uploader target authorization recheck — owner, 2026-11-01: “ma nondai... questa è paranoia” rejects a mandatory application-target authorization hook invoked by the framework before binary admission and before completion. The application performs its record authorization using the host identity at preparation and may implement any further checks it needs. The existing declared operation rule at admission remains unchanged. This rejects the proposed addition to UploadTarget; it does not weaken existing page ownership or operation authorization.


Editable image direction — owner, 2026-11-01: “si il ritaglio nell'url per certi versi era comodo ma forse troppo complicato” confirms keeping the original and the framing parameters separately while editing, and generating the cropped image on confirmation. Crop parameters encoded in the image URL are not the chosen primary representation. This confirms that bounded direction; it does not fix the public widget API, output format, persistence or camera contract.


Image storage destinations — owner, 2026-11-01: “certe immagini ma vanno bene di fatto nel database e altre invcce su server”. The application may store the confirmed image in its database or as a server file, using the application-owned upload target; Gramlot does not impose base64 or a database/storage technology. Browser-only persistence remains a separate question.


Browser-only image editing — owner, 2026-11-01: “Sì, anche nel browser” confirms that the crop editor also works entirely in the browser, in addition to application-owned database and server-file destinations. The representation of a browser-only result in Data is not fixed by this answer.


Image result binding — owner, 2026-11-01: “Sì, va bene” confirms that browser-only editing writes a data URL to the bound Data value, while an application upload target returns a displayable URL for an image stored in its database or as a server file. “procedi” confirms implementation of this direction. The application owns storage.


Editable image direct manipulation — owner, 2026-11-01: “ma non posso draggare ? l’immagine e avere lo zoom e rotazoione con modificatori ?” requests direct image manipulation as in the legacy control. “se s0ono nella app mobile o col touch potrtei anche fare rotate e zoom da gesture” requests touch zoom and rotation as well. The image editor uses mouse drag, Shift-drag zoom, Alt-drag rotation, one-finger movement and two-finger movement/zoom/rotation. Sliders and confirmation remain available; this does not restore crop parameters in URLs.


Editable image trackpad — owner, 2026-11-01: “ok” confirms trackpad pinch to zoom and rotation where browser gesture events expose it, retaining Alt-drag as an available rotation control. This extends direct manipulation in the crop dialog; it does not introduce URL-encoded crop or change storage.


Trackpad rotation in Chrome — owner, 2026-11-01: “ok” confirms Alt plus two-finger trackpad scrolling over the image crop frame to rotate without clicking. Ordinary scrolling remains available and pinch continues to zoom.


Image editor controls — owner, 2026-11-01: “lo slider di traslazione verticale dovrebbe essere verticale” requests vertical orientation for vertical translation. “mettere un quadratino da afferrare ... per ruotare o per ingrandire ... come nel traycontainer” requests visible direct manipulation handles. The crop editor places translation controls along their axes and provides separate rotation and zoom handles; the existing gestures and crop result contract remain.


Image editor presentation — owner, 2026-11-01: “togli slidere che son brutti. e le icone ruota e ridimensioan dovrebbero essete piu leggere e trasoarenti e/o esterne per non infastidire” removes the crop dialog sliders and requests lighter, translucent and/or external rotation and zoom handles. The handles now sit outside the image; direct gestures and keyboard operation remain. This supersedes the preceding slider-placement decision.


Shared upload context — owner, 2026-11-01: “Sì, contesto condiviso” confirms that an application supplies context shared by queued files, such as the saved parent record identifier, separately from each file’s own metadata. The application owns storage and the record. Files selected before save are uploaded after save under the confirmed deferred-upload behavior.


Image camera acquisition — owner, 2026-11-01: “Sì, usa lo stesso editor” confirms offering a take-photo action when the attached device provider supplies camera capability, opening the existing crop editor after capture and using the image uploader’s configured browser or application destination. The existing device camera command and provider own acquisition; cancellation and failure do not replace the image.


Reusable attachment manager — owner, 2026-11-01: “Sì, operazioni dell’applicazione” confirms a reusable component using the shared uploader, with application-provided operations to list, read and remove attachments; the existing application upload operation stores them. Application ownership of storage, records and authorization remains unchanged. Files chosen before parent save remain in the browser queue.


Browser camera — owner, 2026-11-01: “Sì, anche nel browser” confirms browser camera capture in the image uploader and gallery, reusing the existing device-provider camera contract and crop editor. Browser acquisition is explicitly installed by the application; capture starts only from the user action, and camera resources stop on completion or cancellation. This extends the native-provider camera direction to browser execution without changing storage ownership.


Browser screen image — owner, 2026-11-01: “Sì, usa lo stesso editor” confirms choosing a screen, window or tab through the browser and framing the desired area in the existing image editor. Capture follows the configured browser or application upload destination and uses the editor’s configured aspect ratio. The browser owns source selection and permission.

<a id="gc-000-visual-editor-consolidation"></a>
<a id="gc-000-studio-visual-editor"></a>
### Visual Editor belongs to Gramlot Studio — owner, 2026-12-25

Owner: “Visual editor esce dagli oggetti base e resta solo in gramlot sudio”
and “procedi con il trasferimento del Visual Editor in Gramlot Studio”.
This supersedes the shared editor placement of 2026-11-01 (PORT-0029).
Studio owns composition, Source import, canvas, editing Logic, editor styles
and dedicated host integration. Remove editor exports and gallery examples.
Shared Source, document codecs, catalog, upload and file services stay
independent of Studio. No editor compatibility exports.

### Visual Editor consolidation — owner, 2026-11-01

> Historical record. Placement superseded by the Studio decision above.

Owner: “Lasciamo documentato il limite WebKit e passiamo al Visual Editor:
verifica il lavoro rimasto e integra quello che approvi nella base comune, con
i test. Preserva gli originali e lascia Invoice fuori.” This authorizes the
bounded integration of the reviewed editor and its Python/Node/Bun/Worker
consumers, not a release or deployment. PORT-0029 records inputs and verification.

The original decisions are retained from the Visual Editor chat
01a18910-bc12-7bd0-a921-3e26ce63c53c (2026-10-30 through 2026-11-01):
“usa i metadati del widget e i parametri richiesti dal contenitore”,
“chiedi solo i parametri obbligatori”, “Sì, aggiungi copyText”,
“procediamo con l’estrazione dell’editor come componente riutilizzabile e
mettiamolo nella gallery con la chat”, “Sì, bozza Python e Salva”,
“Sì, pannello comune e supporto Node/Bun”, and “Sì, allinea anche serverless”.
The Source composition and delegated Logic follow ChatPane/IdeLogic conventions;
page edits remain Source mutations, UI drafts remain Data, native picker resources
have a disposal lifetime. No state is placed on Logic. SourcePicker is the shared
selection helper approved as “Sì, funzione riutilizzabile”. Imported Source is
validated before replacement, including nodeId collisions with the mounted page.

The owner's docked-panel request (“poi tutti sono detachable”) covers the editor's
frame regions. Detachment moves their DOM presentation, retaining Source, Data,
bindings and control instances; closing docks it again. It does not relocate Source
or introduce a general persisted window-layout model. Root Data inspection excludes
reserved __editor state (owner “ok”); this supersedes the initial pageData-only
editor presentation, while explicit scoped data roots remain supported.

Host editing is explicitly configured per document, read-only by default, with
revision and syntax checks. Save is explicit; preview executes the saved Page.main.
It is not a sandbox for untrusted code and does not install target endpoints or
companion Logic. The optional chat provider and filesystem stay outside core;
Source-to-code rewriting and automatic saving are excluded.

The WebKit automatic bottom-region layout defect remains documented as requested
(“Lascia il difetto segnalato”). File-origin Worker uploads retain the separately
confirmed WebKit limitation; no compatibility transport is added. These decisions
supersede the trial-only placement of this bounded editor, not §§13–14 or dependency
ownership. Invoice and Python compiled-page export are not included.


<a id="gc-000-selector-caption-field"></a>
### Explicit selector caption field — owner, 2026-11-01

Owner in selector chat 01a18169-f8b7-7d43-8618-dea9169e8b9f:
“teniamo ovunque caption_field”. Owner in the common-base consolidation chat:
“1 completa”, referring to the missing widget-to-server caption_field wiring.
Use caption_field for the optional reactive dbSelect/dbComboBox request parameter,
without a captionField alias or dependency rename. An explicit widget value wins;
otherwise retain the configured server caption, including the Asqueel table-model
default. The response caption key and selectedCaption output are unchanged.
This completes the bounded selector increment; composite legacy rowcaption and
full legacy search parity are not included. Invoice remains excluded.


<a id="gc-000-grid-cell-max-height-20261102"></a>
### Shared display/editor cell height limit — 2026-11-02

Owner requests max height for textarea editors and the same limit for textual
cell contents, with internal scrolling. The column struct carries max_height;
its text viewport and editor share that CSS limit. Content is never truncated in
Data. Other columns or manual row sizing can require a taller row; the capped
content/editor does not expand to that additional height. Without max_height,
existing natural cell heights and editor fit remain. This does not add automatic
textarea growth, a separate editor height policy, or new editing state.


<a id="gc-000-complete-validation-20261102"></a>
### Complete session validation — 2026-11-02

Owner: “ora procediamo con la validazione di tutte le celle, anche quelle mai
aperte, sempre nella sessione comune e senza creare gli editor”. Timing confirmed:
“Alla conferma/salvataggio”. The shared session validates every declared editable
cell in the resident Bag, including filtered and offscreen rows, before local
acceptance. Modified cells continue immediate validation. Execution uses existing
rules, typed policies, Source callback scope and error registers, without creating
editor elements. Asynchronous checks must finish before acceptance; changed Data,
load/restore, removed rows and disposal invalidate obsolete checks. No DB save is
added. This supersedes the whole-selection omission of the earlier editing tranche.


<a id="gc-000-public-collection-llm-20261102"></a>
### Public collection LLM documentation — 2026-11-02

Owner explicitly authorizes publishing the updated Read the Docs manual and the
LLM guides for each collection so agents can use them. This narrowly supersedes
GC-005 §020's blanket exclusion of concise mirrors: publish the agent index and
the ten GC-410–455 compact collection guides as directly readable Markdown.
Keep the exact types, defaults, bindings and constraints aligned with human guides
and the accepted component metadata. Internal records and future proposals remain
excluded. Public documentation follows main; this authorizes documentation
publication, not a runtime/package release. Details: GC-005 §040.


<a id="gc-000-mobile-catalogue-opt-in-20261102"></a>
### Optional mobile catalogue visibility — 2026-11-02

Owner: “possiamo opzionalmente fa comunquue comparire quella parte sempre?”
and “si” to the proposed Show mobile examples setting, saved with the gallery
preferences. This supersedes native-only catalogue visibility in GE-020/GCP-110
for an explicit browser/PWA opt-in. Capacitor iOS and Android still show the
branch automatically. Catalogue visibility does not enable device capabilities:
retain the same-origin, owned-iframe broker, native HTTPS requirement, resource
cleanup and host prerequisite filtering. Browser panels identify native-only
features, without simulating plugins. State belongs to gallery Data and its
existing preference persistence; hiding the catalogue preserves open examples.
This increment authorizes local implementation and verification, not deployment.


<a id="gc-000-device-database"></a>

> Historical record — recovered from the preserved mobile checkout. Later approved mobile integration and publication decisions retain precedence.

Device database PoC — owner, 2026-10-25: “ok procedi con SQLite nativo senza SQLCipher e Asqueel JS, sempre passando dai dati Gramlot. Poi completiamo la beta TestFlight senza caricarla ancora.” The owner subsequently confirms “ok” to openDatabase/query/execute/close and its Data/lifecycle contract (GC-225 device database). Bounded changes in core and gramlot-capacitor are authorized: core remains database-technology-independent, native SQLite and Asqueel integration belong to gramlot-capacitor. Python demonstration creates its database from the app and verifies persistent notes after reopening. No Asqueel/Bag/Builder edits, publication, deployment or TestFlight upload are authorized.


<a id="gc-000-english-mobile-ui"></a>

> Historical record — recovered from the preserved mobile checkout. Later approved mobile integration and publication decisions retain precedence.

## English application pages — owner, 2026-10-25

Owner explicitly requires all application pages to be English and no Italian pages. Apply this to the mobile app, its examples/catalogue and gallery integration, including authored labels, help and messages. This adds a product-language requirement to the existing English code/documentation rule; it does not authorize changes to device-wide language settings or publication. The connected implementation and handoff are GCP-110 §055.


<a id="gc-000-mobile-device-frames"></a>

> Historical record — recovered from the preserved mobile checkout. Later approved mobile integration and publication decisions retain precedence.

## Mobile environment and device frames — owner, 2026-10-25

Owner: “Sì, procedi con l’adattamento mobile automatico nel framework e il collegamento ai plugin dagli iframe, così eliminiamo il doppio passaggio nella gallery.” Authorizes moving automatic touch/edge treatment into shared Gramlot infrastructure and delegating child-frame device provider operations to the native-capable top page. Existing device Data/commands remain the application interface. The integration owns the trusted origins and native providers; core remains Capacitor-independent. Child requests require both an allowed origin and an actual Source-owned iframe, with a dedicated connection released on navigation/removal/disposal. Native SDK injection into every arbitrary iframe is not the selected path. Existing iframe/session authentication and host cookies are not weakened. Bounded gallery and Capacitor integration/build/deployment changes necessary for the iPhone PoC are authorized; Android, login, preference persistence and ActivityKit are separate.


<a id="gc-000-mobile-examples-module"></a>

> Historical record — recovered from the preserved mobile checkout. Later approved mobile integration and publication decisions retain precedence.

### Mobile example module ownership — 2026-10-25

Owner: “ok separiamo gli esempi mobile in gramlot-capacitor e prepara il contratto di integrazione da passare alla chat che sta sistemando la gallery. inoltre dato che si possono fare temi in gramlot vorrei che seguendo le linee guida apple tu riudscissi a fare un thema che risulti il piu nativo possibile ovviamente con gli adattamenti perf gramlot”.

Bounded exception to §7 / 11.56: the mobile demonstration module (Python pages, companion Logic, assets and catalogue) belongs to gramlot-capacitor; the general examples and gallery remain in gramlot-examples. The host mounts the module, and the gallery consumes a catalogue contract prepared here for the separate gallery work. No gallery edits, publication or messaging another chat are implied. Reusable device and viewport behavior remains core-owned. The existing Apple-inspired Mela theme may be refined in core and exercised by the mobile module. Native plugins remain in the app/provider. Private APNs configuration is not part of the public module. This supersedes only the requirement that these bounded mobile demonstrations live in gramlot-examples, not the general repository dependency direction.


<a id="gc-000-typst-design-recovery-20261103"></a>
## Historical record — Typst design recovered on 2026-11-03

Recovered verbatim from the old primary checkout. The original amendment number
belongs to that historical document and does not renumber current amendments.
This retains confirmed design and its local-trial limits; it does not certify
implementation, supersede later decisions or authorize deployment. Reconcile
optional packaging and package-policy implementation before reopening this work.

### Original amendment 11.91 — Separate Typst compilation and requested PDF — 2026-10-22

Owner confirms: “si procediamo così: typst separato, compilazione via dataRpc sul server e nel worker per serverless offline, e pdf solo su richiesta”. Move Typst into optional packaging independent of the core. Server preview compilation uses declarative dataRpc; serverless offline compilation uses a Worker with local compiler/font assets. PDF compilation occurs only on explicit export. Preserve draft binding, lifecycle cancellation and stale-result rejection. This supersedes the initial Typst port’s browser-only compilation and automatic combined SVG/PDF output. Owner placement confirmation: “Pacchetti separati nel repository Gramlot”. Python and JavaScript packages remain optional and live in this repository; the core must not depend on them. No new publication is implied by this implementation step.


Package availability follow-up — owner, 2026-10-22: “al limite decidiamo in configurazione del server i pacchetti disponibili e rifiutiamo gi altri”. The server configuration controls the available Typst packages; compilation rejects every package outside that configured set. Apply the rule at package resolution, including transitive and dynamically constructed imports. This supersedes the initial blanket exclusion of external packages for server compilation, without permitting unrestricted automatic downloads. The document cannot extend the server's package policy. The previously proposed Node requirement for Python hosting remains unapproved.


Local native compiler trial — owner, 2026-10-22: “Sì, solo per la prova locale”, answering the explicit request to try gallery/IDE with native Python compilation before package-policy enforcement is available. Allows native package resolution only in this opt-in local trial; the configured-package restriction remains mandatory before publication. No production enablement, release or Node requirement is approved.


### Shared icon-only command defaults — 2026-11-04

Owner: “Sì, procedi nel componente condiviso: i pulsanti con sola icona devono essere giusti di default ovunque, e togli le correzioni locali dalla prova.” Shared command controls automatically use a quiet, compact presentation when they show an icon without a caption. Theme tokens own icon size and spacing; hover, keyboard focus, disabled/pressed state and touch target remain available. Text buttons and popup menu rows retain their presentation. Remove trial-local button styling. This authorizes implementation and local verification, not publication.


### Shared FrameGrid toolbar — 2026-11-04

Owner: “Sì procedi: una sola toolbar della frameGrid, searchOn pronto e standard come nel legacy e icona grafico nella stessa barra. Deve essere il comportamento condiviso, non una correzione dell’esempio.” FrameGrid composes one top toolbar, with a reusable authoring reference for adding commands; searchOn populates its search area automatically. Shared search styling is compact and independent of ordinary form-field height. Search column choice and filtering semantics remain available. The chart trial adds its command to that toolbar using an SVG icon. This supersedes the dedicated search-only toolbar composition; it does not port the legacy slotbar DSL or promote the experimental chart to public API.


Search capsule refinement — 2026-11-04: owner requests a fully rounded, lower and more compact shared searchBox, darker column-selector background and no information icon unless explicitly requested. The shared defaults become 26 px input height, 240 px width and 12 px type (touch minimum retained). `searchHelp=False` is the Boolean opt-in on frameGrid/searchBox; it forwards unchanged to the search control and is reactive there. This supersedes the preceding rectangular 32 px default and always-visible help button. No example-local styling.


Grid color display — 2026-11-04: owner requests the color itself instead of its textual value in the chart configuration grid. Shared grid columns whose editor tag is colorpicker display a swatch outside editing, preserving the stored text and existing editor. Internal cell-color-swatch follows cell-content naming. The color code remains available as tooltip/accessibility text. This bounded presentation does not introduce a generic cell renderer API.


Chart exploration — 2026-11-04: owner confirms “Sì procedi: tutte le colonne dello store, compresi Product e Region, scelta dell’aggregazione e più tipi di grafico. Voglio poter provare davvero le possibilità senza limiti messi nell’esempio.” The trial derives dimension choices from all store attribute names and measure choices from numeric columns, rather than a hand-picked allowlist. Private aggregation uses none/sum/avg/min/max/count (count means rows per category); chartData prepares the filtered view without mutating source rows. Chart types: bar, line, area, stackedBar, stackedArea, horizontalBar, pie, donut, scatter. These names follow existing chartType and ECharts series vocabulary. Configuration remains in Data Bags. Pie/donut require one nonnegative measure, stacked series a common axis, scatter a numeric/date dimension; visible messages explain incompatible selections and recover when configuration changes. This extends the experiment, not the public API. Category discovery runs when the Python fixture is built; it is not a runtime schema observer.


Radial chart legend and measure selection — 2026-11-04: owner requests a separate responsive legend area and says “se ci sono grafici cone pye che hanno una solo misura scegli la prima di quelle correntamte selezionate”. Pie/donut now render the first field in valueFields without changing the selection Bag. This supersedes the earlier multi-measure rejection for radial charts; other chart types retain all selected fields. Their horizontal scroll legend occupies a reserved bottom band, while the pie series and outside labels use a separate viewport above it. ECharts recalculates both on resize; long legends paginate instead of wrapping into slice labels. No new API names or public component contract.


Shared ChartPane — 2026-11-04: owner: “allora rendiamo riusabile anche il configuratore: voglio un componente condiviso a cui passare store e bag di configurazione, con toolbar e drawer standard. procedi”. Following ChatPane, Python ChartPane composes Source framePane, toolbar, detachable configuration drawer and shared chartView; the charts collection owns browser rendering. Inputs store/configuration are Bags; storepath and datapath identify their Data destinations; rowMode follows grid, optional gridId follows a source grid filter. No grid is required for standalone use. The composition discovers fields from the supplied store at authoring time, defaults missing configuration entries, preserves explicit options and derives valueFields from seriesOptions.selected. Each instance owns its drawer state under its datapath. ChartPane/chartView follow existing Pane/View naming; charts follows collection naming; the former private chartTrial entry is replaced without aliases. This authorizes shared composition and packaging, not release/publication or 3D integration.


Reactive chart fields — 2026-11-04: owner requests “rendiamo reattiva anche la lista delle colonne”, including store structure changes without component recreation. Replace ChartPane authoring-time field discovery with shared chartFields, a Source-owned store observer. It updates category options and measure menu through Source nodes, and reconciles seriesOptions in Data. Existing numeric series retain configuration; new numeric fields receive defaults, removed/non-numeric fields leave the selected series. If the dimension disappears, choose the first available field; empty stores have no dimension/series until rows arrive. chartFields follows chartView naming; categoryId/measureMenuId reference existing nodeIds, configpath denotes the configuration Data path. This supersedes the documented rebuild-on-schema-change limitation, without a parallel DOM/state system.


3D bars — 2026-11-04: owner requests “ora proviamo anche le barre 3D: Product e Region come dimensioni e Revenue come misura, con scelta dei campi nel configuratore condiviso”. Add bar3D using ECharts GL 2.1.0 (declared peer ECharts 5/6, packaged BSD-3-Clause). captionField is the first dimension; secondCaptionField is the second; measureField explicitly chooses the single 3D measure. Field lists remain reactive. These extend existing captionField/valueFields vocabulary without aliases. ChartFields receives secondCategoryId and measureId Source references. The fixture defaults these fields to Product/Region/Revenue with sum. 3D aggregation groups both dimensions; sparse combinations stay absent. Rendering loads GL on first 3D use and changes to Canvas/WebGL, preserving SVG for 2D. No release or additional 3D chart types are authorized.


Grouped 3D measures — 2026-11-04: owner confirms “Sì procedi: anche nel 3D più misure affiancate su ogni piano, con un colore per misura e la stessa griglia di configurazione. Togli il selettore «3D measure».” bar3D uses valueFields and seriesOptions.selected/color just like 2D. Remove measureField, measureId and the dedicated selector without aliases. Each second-dimension plane contains groups along the first dimension, with adjacent non-overlapping bars for selected measures and a common Z scale. chartBar3DOptions follows existing chartData3D naming and remains a private renderer helper. Numeric X positions represent category centers plus bounded within-group measure offsets; labels and tooltips expose category names, never internal offsets. Legend names/colors correspond to measures. Supersedes the earlier single-measure bar3D contract.


Additional 3D charts — 2026-11-04: owner says “metti tutto dai” after the list of lines, scatter, surfaces, maps, paths and polygons. Implement the Cartesian line3D/scatter3D/surface types with existing dimension/measure controls first. chartSpatialOptions and spatialChartTypes follow chartBar3DOptions/chartType conventions; no alternative data authority. Lines group by second-dimension plane and measure; scatter uses numeric/date dimensions; surfaces use numeric/date coordinates, explicit pair aggregation and gaps for missing combinations, without interpolation. Geographic input format is awaiting the owner's response to the explicit GeoJSON/coordinate-list question.


Geographic chart input — 2026-11-04: owner confirms “Sì, GeoJSON e coordinate nello store”. configuration.geoJSON holds a GeoJSON FeatureCollection as a JSON value, with Polygon/MultiPolygon features and properties.name matching captionField. geometryField selects row coordinate lists: paths use longitude/latitude/altitude points; polygons use closed rings with optional holes. These names follow GeoJSON and existing field/Id conventions; geometryId references the Source selector. Map3D aggregates by name; geographic paths/polygons render each geometry row. Multiple measures receive distinct panels and colors to avoid overlapping geographic geometry. Standard ECharts map registration uses a per-renderer name and clears retained geometry on disposal. Tests use explicitly synthetic territories, not claimed real geography.


Polygon rendering — 2026-11-04: owner confirms “Sì, usa map3D per i poligoni”, approving conversion of store coordinate rings to GeoJSON and rendering through map3D instead of native polygons3D with geo3D. chartPolygonGeoJSON follows chartGeographicOptions naming. Each row becomes a named Polygon feature; captions must be unique, rings closed, measure heights nonnegative. This replaces the native polygon rendering path, not a fallback.


GeoJSON file configuration — 2026-11-04: owner requests loading GeoJSON and choosing the store field linked to territories in the shared configurator. chartGeoJSON follows chartView/chartFields naming and uses a two-way value binding to configuration.geoJSON. Local file reading and validation belong to this shared charts component; no server upload is required. captionField remains the reactive store-field selector and matches properties.name, without introducing an alias. Invalid files leave the previous configuration intact.


2D choropleth maps — 2026-11-04: owner confirms “Sì procedi nel configuratore condiviso: mappa 2D con colori graduati e legenda, scelta della misura anche per cliente e variazione annuale. Teniamo il 3D come opzione.” chartType=map uses one numeric mapValueField, a continuous color scale with numeric legend and contrasting territory borders. mapLabelField optionally selects store captions independently of territory matching. mapMeasureId/mapLabelId follow chartFields Source-reference conventions; chartMapOptions follows chartGeographicOptions naming. All controls live in ChartPane/charts. Business-derived ratios and year changes belong to the supplied store, not a chart-specific business model: the Australian host provides 2025 revenue divided by 2025 distinct customers and (2025/2024 - 1)*100. Signed measures use a zero-centered diverging scale; unmatched territories remain uncolored and are never treated as zero. 3D types and measure configuration remain available.


Chart reuse qualification — 2026-11-04: owner requests “prova a lavorarci per avere qualcosa di riusabile e da testare in vari casi” after distinguishing shared charts from the snapshot integration. Qualify existing ChartPane with standard dataRpc loading: replacement Bags at storepath, multiple independent chart configurations over one collection, grid filters, empty/error/recovery cases and both row modes. ChartDataView.bindStore follows BagCollectionView.bindStore and retains its last filter while changing resident data. Empty results convey no schema change: preserve configuration and present an empty status; reconcile actual field removals when nonempty data returns. This supersedes the chartView store-replacement rejection and destructive empty-store reconciliation. Database queries belong to the Python adapter/application, test/example pages to gramlot-examples, and core uses its own fixtures. No alternate transport, database dependency or business model enters core.


Modular charts collection — 2026-11-04. Owner: “Sì procedi: riorganizza la
collection charts in piccoli moduli per tipo, con parti comuni condivise e
configuratore in Gramlot JS. Manteniamo tutte le funzionalità già fatte e
verifichiamo gli esempi.” This supersedes Python ownership of the ChartPane UI:
Python ChartPane seeds the two Data Bags and authors chartPane; the charts
collection composes standard Source toolbar, drawer and configuration controls.
chartPane follows framePane naming; configpath follows chartFields and avoids
using the component's inherited datapath as a second configuration authority.
Internal chart-types modules declare id, label, controls, threeD, measureLimit,
buildOptions and optional mapData. chartTypes/chartType follow chartType vocabulary.
Common controls own Source composition; each chart type selects applicable groups.
The same descriptor dispatches rendering, without another central type switch.
Generated child IDs derive from the chartPane ID (view/layout/measures suffixes).
These are qualification selectors, not a second child-authoring API. Existing
ChartPane helper remains the Python authoring entry, not a duplicate GUI path.
No new chart families, server protocols, dependency modifications or publication.


Chart data responsibility — 2026-11-04. Owner: “non metterei qui il fato di
fare aggregaziini, qui dobbiamo mettere quello che trpviamo nella bag dei dati.
le operaziini maemartiche devono strare fuori”. Remove aggregation from the
charts parameters, controls and render preparation. Charts project the supplied
store rows; no sum, average, count, minimum/maximum or business-derived measure
is calculated here. Upstream stores/providers supply prepared measures. Map
territories and surface coordinates requiring uniqueness reject duplicate keys
with an explicit upstream-preparation message. Scale extents, layout geometry
and date coordinate encoding remain rendering responsibilities. This supersedes
the earlier chart aggregation selector/algorithms; other chart features remain.


Chart engine adapters — 2026-11-05. Owner: “Sì procedi: separiamo l’adattatore
ECharts con i metodi render_ e proviamo Plotly su barre, linee e torta, usando lo
stesso configuratore e segnalando le opzioni incompatibili senza cambiarle
automaticamente.” Confirmed after discussing Vega: Plotly remains the second
engine. engine (echarts/plotly) is the shared configuration selector, default
echarts. EChartsAdapter/PlotlyAdapter own instance lifecycle and render_<type>
translation methods; the render_ inventory is their supported-type authority.
ChartRenderer coordinates engine selection and current updates; chart-types
retain only engine-independent labels, controls and measure selection semantics.
validate(context) checks engine restrictions before rendering without Data writes.
The type selector disables unsupported choices while preserving a current
unsupported value and reporting its cause. No fallback engine or silent option
rewrite is authorized. Existing pie first-selected-measure semantics remain for
both engines without changing selected measures. Plotly is loaded lazily from a
MIT basic bundle and initially implements bar/line/pie only. Unsupported types
and unrepresentable data/options are explicit. No aggregation or business math
enters charts. Names follow chartType/configuration and the owner's render_
prefix convention; this supersedes engine functions on chart-type descriptors.


Vega adapter — 2026-11-05. Owner: “puoi aggungere vega ?” following the three-type
Plotly comparison. Add VegaAdapter and engine=vega under the existing engine
contract, initially render_bar/render_line/render_pie. Use Vega directly, not
Vega-Lite. The common method inventory, Source configurator and Data Bags remain
the authorities. Vega parsing, SVG View lifecycle, responsive sizing and disposal
belong to this adapter. Vega transforms may compute graphical coordinates (pie
angles), never business aggregates or derived measures. No configuration rewrite,
engine fallback, new component, 3D support or publication. VegaAdapter follows
EChartsAdapter/PlotlyAdapter naming; no new configuration names are introduced.


Chart capability choices — 2026-11-05. Owner: “nel configuratore se un motore
bnon supporta non dovrebbe proporlo nella scelta”. The shared configurator now
hides and disables unsupported chart-type options for the selected engine, and
unsupported engine options for the current chart type. Source bindings update
both lists reactively from the existing render_ method inventory. This supersedes
the earlier visible-but-disabled unsupported choices. External incompatible
configuration is still retained and reported; no automatic engine/type rewrite.


uPlot streaming qualification — 2026-11-05. Owner: “proviamo a integrare anche
uPlot con lo stesso configuratore e un esempio di sinusoide in streaming, così
vediamo come si comporta”. Add UPlotAdapter, engine=uplot and render_line under
the existing adapter/method-inventory contract. Reuse shared Source controls,
measure colors/axes and raw store data. The example is Python-authored in
Gramlot examples with named browser Logic and the existing dataController timer;
it generates sine samples upstream of rendering in a bounded Data Bag window.
No WebSocket transport or bypass of CollectionStore is introduced in this trial.
UPlotAdapter follows the existing EngineAdapter naming, uplot the package/engine
identifier convention; the example's Logic methods use existing named-logic rules.
No new shared component, aggregation, fallback or publication is authorized.


Plotly coverage expansion — 2026-11-05. Owner requested “tutti gli adattamenti
per plotly per andare alla steessa copertutra di echarts”. Extend the existing
PlotlyAdapter render_ inventory and shared configurator to the existing chart
types without changing store values or selected configuration. Engine-owned
plotlySpatial/plotlyMap helpers follow the existing engine/helper naming rules;
chartMapData extracts renderer-neutral territory validation/projection shared
with ECharts. Use Plotly's full lazy bundle for native 2D, Cartesian 3D and
GeoJSON choropleths. No business aggregation or automatic option conversion.
The non-native mesh3d construction of bars/extruded territories is a separate
pending owner decision; do not advertise those capabilities until implemented.


Chart scope confirmation — 2026-11-05. Owner answered “Solo tipi nativi per ora” to the proposed mesh3d implementation for Plotly. The accepted scope is 13 native types; custom 3D geometry is excluded for now. Owner then instructed “sì procedi a sistemare il trasferimento dei filtri dalla grid al grafico, nel componente condiviso e per tutti i motori”, authorizing the shared BagCollectionView filter-transfer defect repair across runtime and collection bundles. This does not authorize engine-specific filtering or new data representations.


Vizabi bubble trial — 2026-11-05. Owner: “Procedi con una prima prova del bubble chart animato in una collection separata, con store e Bag di configurazione Gramlot e Vizabi caricato come libreria opzionale.” Collection vizabi and component vizabiBubble (gramlot-vizabi-bubble) follow library collection and camelCase component conventions. Storepath, rowMode, configuration and libraryUrl use existing parameter nouns. VizabiSession is the internal library lifecycle adapter. The optional host ESM module exports Vizabi, BubbleChart, mobx, style (CSS text) and locale (English locale object); Gramlot ships none of those third-party libraries. Configuration fields entityField,timeField,xField,yField,sizeField,colorField,year,playing,speed describe the bounded bubble trial. Model state remains a projection of the Gramlot Bag; playback writes year/playing back to it. Prepared entity/year rows require no application aggregation. This authorizes a bounded optional collection and Python-authored qualification; no release or publication.


Chart temporal snapshots — 2026-11-05. Owner abandoned the Vizabi trial (“lasciamo perdere”) and authorized “una prova nel configuratore condiviso: scegliamo il campo temporale e facciamo scorrere le fotografie dei dati con slider e Play/Pausa, usando i motori che abbiamo già”. Vizabi work is suspended, with its known upstream lifecycle defect unresolved; no upstream patch is authorized. ChartTimeline / chartTimeline / chart-timeline.js and ChartTimeView derive from existing ChartFields/ChartDataView naming. Configuration timeField (empty disables), timeStep (day/month/year), timeIndex, timeValue (Date), timeMax, timeLabel, timePlaying and timeSpeed (seconds) describe the bounded trial. UTC calendar periods span the complete store's minimum/maximum, including empty periods. Source dataController advances timeIndex, stops at the end; manual slider input pauses. Temporal filtering intersects the chart's existing grid-filtered view and performs no aggregation. Existing adapter capabilities remain unchanged; uPlot still requires a numeric/date X field. No cumulative/window mode, gesture or new engine is implemented in this trial.


Temporal chart domains — 2026-11-05. Owner: “Sì procedi: assi e colori stabili su tutto l’intervallo temporale, nel componente condiviso e per tutti i motori. Ricalcolali solo quando cambiano dati, filtri o configurazione.” The shared temporal projection owns cached domains over all dated rows accepted by non-temporal filters. Numeric ranges, ordered category domains and color references remain constant while the selected period advances. Data/filter changes invalidate the cache; relevant chart configuration changes recompute it. Adapters translate these references to their supported chart types without aggregating source measures. This supersedes per-frame automatic domains during temporal playback; non-temporal charts retain existing behavior. Internal chart-domains.js/chartDomains follows chart-data.js/chartData conventions; context.domains carries this derived rendering state, not another application Bag.


Expandable temporal controls — 2026-11-05. Owner: “Sì, settimane da lunedì a domenica in UTC. Procedi con la sezione espandibile e i passi temporali in funzione del tipo di dato, lasciandoli modificabili.” Shared chartControls composes ordinary Source details/summary. Calendar steps add week (Monday–Sunday UTC); timestamp fields additionally offer hour/minute. The existing TYTX getDateType classification identifies time-bearing Date values; this resident store has no independent declared column schema. Automatic step selects the finest applicable unit spanning at most 36 transitions, or year for longer intervals. Explicit timeStep remains untouched; derived timeUnit is the concrete unit and timeHasClock drives intraday choices. timeStep defaults to auto only when absent. Existing explicit periods remain valid. Internal timeProfile/timeLabel extend chart-time.js naming. Playback, fixed domains and non-temporal filters retain their contracts.


Sparse temporal playback — 2026-11-05. Owner answered “si. nuovi oppure dobbiamo ttrovare un modi diverso” to the explicit proposal to retain the last available snapshot in empty periods by default, with a configurable empty-period mode and displayed snapshot date. timeEmpty (previous/empty, default previous) follows the time configuration prefix. ChartTimeView selects the latest occupied period not later than the cursor from the currently filtered rows; selection is independent of playback direction and does not fill individual missing entities or interpolate measures. No future rows are used before the first eligible period. Optional chartView configpath uses the existing shared configuration path convention to publish derived timeSnapshotLabel for ChartPane's timeline. This supersedes blank-by-default temporal gaps; explicit empty mode preserves the earlier behavior.


Australian temporal qualification — 2026-11-05. Owner: “Sì procedi con la prova sulle vendite australiane, usando dati reali, filtri e più misure. Vediamo anche come si comporta come prestazioni.” Authorizes a bounded connected application qualification: SQL read-only aggregation and timing in gramlot-py-server, a Python-authored temporal report in gramlot-examples, and local browser verification against the current core. Monthly/daily per-territory prepared rows, revenue/invoice/quantity measures and shared FrameGrid search exercise existing chart capabilities. No new core behavior, database writes, publication or raw customer data export. Performance results must distinguish source invoice-line count, browser store size, server preparation, page load and render/update latency.


Chart playback presentation — 2026-11-05. Owner: “mettiamo magari icone tipo play e stop classici e migliora l’aspetto grafico”. The shared ChartPane timeline uses existing icon-only buttons: a stateful Play/Pause toggle and Stop (pause and return to the first period), accessible names/tooltips and the standard theme tokens. Existing timePlaying/timeIndex fields and action bindings remain authoritative. No example-local button styling, icon framework or additional state is introduced. Stable IDs retain the time-play suffix; time-stop follows that convention.


Temporal step controls — 2026-11-05. Owner: “metterei anche due frecce per avanzare o tornare indietro di un periodo, senza dover usare lo slider”. Shared ChartPane adds Previous period / Next period icon buttons, one configured period per click, pausing playback like manual slider input. Controls disable at the corresponding boundary; no wrap or skip of empty periods. IDs time-previous/time-next follow existing time-play/time-stop. Derived timeAtEnd uses the existing time prefix and Source dataFormula so changes to either index or range update the end control.


Australian geographic drill-down — 2026-11-05. Owner: “ok procedi” after the proposal for an Australia → State → suburb gallery demo, reusable map selection/loading, retained measure/filters/period and explicit unmatched-locality reporting. Bounded connected work includes the examples page and read-only host provider; SAL 2021 geometries load per selected State. Shared chartView exposes selectedTerritory, a two-way territory key written on a 2D map click, carried through ChartPane configuration. ECharts and Plotly translate their map click events; non-map engines acquire no new capability. selectedTerritory follows selected/key and existing map configuration naming; internal onTerritorySelect is the adapter callback. Geographic data matching uses exact suburb + State names only; unmatched/ambiguous names remain visible, never silently assigned. SQL aggregation and geographic preparation remain upstream, with no business math in core, dependency edits or publication.


Australian locality suffix matching — 2026-11-05. Owner explicitly answers “Sì, ignora il suffisso dello Stato” to ignoring only the official State suffix in ABS SAL names while matching within a State and leaving ambiguous cases unmatched. Host matching removes only a terminal parenthesized State label (NSW, Vic., Qld, SA, WA, Tas., NT, ACT as used by SAL 2021). Compound locality/district qualifiers, case differences, postal-centre names and other text are not rewritten. The canonical name index must resolve to exactly one feature. This supersedes the exact-SAL-name-only rule for this geographic provider; no normalization is added to core charts.


Geographic values and overlaid bars — 2026-11-05. Owner confirms “si” to repairing/verifying map colors, showing values as zoom permits and adding overlaid 3D bars. Shared mapLabelMode (none/name/value/nameValue, default value) follows mapLabelField; label collision handling is rendering-only. mapBar3D/render_mapBar3D follows map3D/render_map3D and bar3D; ECharts GL implements geographic bars, while the native-only Plotly boundary remains unchanged. chartMapAnchors derives display anchors inside polygon geometry, shared with map labels. Multiple selected measures use adjacent bars, their configured colors and one common height scale. No source measure aggregation or coordinate changes in Data.

Owner answers “opzione in config” to the explicit proposal for an invisible graphic range reference because ECharts GL's native geo3D altitude range starts at data minimum. mapBarScale (zero/extent, default zero) exposes that decision. A silent, invisible renderer-owned scatter3D reference fixes zero/full range or data extent, including stable temporal domains; it is excluded from tooltip and legend and never enters the Data Bag. This is a bounded exception to §13 for this documented engine limitation, not permission for other workarounds.


FrameGrid chart options — 2026-11-05. Owner: “Sì, procedi con chart=True o il tipo e le opzioni chart_*, tutto nella Bag della frameGrid. Poi completa la sezione Grafici con esempi semplici e fammela provare in locale.” FrameGrid chart=False omits the command; True enables the shared chartPane, a type string supplies its initial chartType. chart_* supplies initial configuration using existing chart property names. A chart-enabled frame declares its own datapath; its configuration is the relative Data Bag ._chart, while storepath identifies the shared row store. Existing configuration is retained. Source composition reuses menu, floatingPane and chartPane; no parallel chart renderer, toolbar implementation or grid filtering. The new section teaches reactive rows/configuration, engines, simple charts, time, 3D and geographic inputs. No publication authorized.


Audio sample chart input — 2026-11-05. Owner confirms “ok” to the shared chart input for numeric arrays and sample interval metadata. ChartView reuses storepath with explicit rowMode="samples"; sampleStep (positive, default 1) and sampleStart (finite, default 0) define X = start + index * step. The array remains the value of one Data node. captionField and the single valueFields name identify the virtual X/Y columns. ChartSampleView follows ChartDataView naming and exposes the existing renderer view protocol without Bag nodes. No grid filters, temporal playback or ChartPane configurator is claimed for this bounded input. Existing row modes and engine adapters remain unchanged.


Audio producer snapshot migration — 2026-11-05. Owner confirms “si” to connecting
the analyser to the shared array chart input and updating the gallery. Existing
audioAnalyser waveform/spectrum outputs now publish plain numeric arrays, one
Data node per output, replacing the former per-sample Bag rows. sampleRate and
fftSize retain their meanings; the producer keeps the minimumDb floor for silent
FFT bins. Source-owned capture lifecycle is unchanged. This is the bounded
producer migration, not implementation of the proposed audioSource/audioRecorder
parent-child redesign. Original audio source and tests remain preserved in the
audit-runtime-security worktree; primary source now supports reproducible builds.


Stable audio chart axes — 2026-11-05. Owner: “gli assi non dovrebbero cambiare : se non no si legge nulla”. Sample input adds optional paired sampleMin/sampleMax real read bindings, following sampleStep/sampleStart naming. When configured, the existing shared domain contract fixes the measure extent and derives X only from sample count, step and start. No per-frame amplitude autoscaling. Audio gallery sets waveform -1/+1 and spectrum minimumDb/0; FFT or sample-rate changes may update X. Other chart modes and absent bounds retain their existing behavior.


Ordered toolbar tail — 2026-11-05. Owner: “mi stupirenise il secondo passasse nel menu e il terzo ne prendess eil posto”, then “quindimlo toglerei”. Removes menuline overflowable and priority selection: the visible toolbar is a contiguous prefix in declaration order. From the first non-fitting unit, the complete suffix moves into the existing vertical popup. Groups remain indivisible, original DOM/Source and live bindings remain intact; spacers and orphan separators are decorative and suppressed when inappropriate. Supersedes earlier priority/pinned-unit toolbar behavior. No replacement per-item flag or compatibility alias.


### Reserved system Data namespace — owner, 2026-11-05

The owner approved proceeding with the general system-path migration after the
DeviceHandler audit ("possiamo procedere"). System-owned root Data now uses
`_gramlot`: device state is `_gramlot.device` and generated drawing state is
`_gramlot.drawing`; generated grid structure/filter state uses `_gramlot.grid`. This supersedes the earlier `gramlot.device` Data reservation.
Update producers and consumer bindings together; do not introduce aliases.
The JavaScript runtime object, native bridge protocol/plugin names and persistent
storage keys are unchanged. The proposed Inspector root-node exclusion remains
a future possibility, explicitly not part of this implementation.


### Standard collections owned by GramlotServer — owner, 2026-11-05

Owner confirmation: "non la gallery / qualunque sito", "è un compito da gramlot
server", "parti". Standard packaged collections are automatically included by
GramlotServer in Python and JavaScript. This supersedes requiring each site or
launcher to declare the standard collections on its environment Page base.
The packaged inventory drives both authoring grammar and bootstrap resources.
Custom collections remain explicit additions; arbitrary installed packages and
experimental selection_trial are not activated. Adapters serve verified packaged
assets; they do not maintain a second standard inventory. Hosted external engines
remain lazy; file exports embed resources for offline use. No Invoice integration
or publication is authorized by this change.


### Third-party libraries on first use — owner, 2026-11-07

Owner directive for gramlot-org/gramlot#82: "Every third-party library a component
uses loads on first use, from a CDN (jsDelivr, exact version) or, when a CDN is not
possible, from a vendored copy we ship. One manifest describes them." This supersedes
"No additional engine metadata schema or parallel loader is introduced" in
"Environment collections and deferred engines" (2026-10-30): the manifest
`libraries` and the loader `loadLibrary` of the core describe and load every
third-party library of the standard components (GC-325 §160). Servers choose `cdn`
(default) or `local`; serverless and file exports use the local copies. The names and
the public API wait for owner confirmation (GC-225, 2026-11-07).


### Documentation-owned interactive examples — owner, 2026-11-10

Owner: “Ok, tieni gli esempi Python accanto alla documentazione e integra la
generazione TYTX nella build di Read the Docs, senza dipendere da gramlot-examples.”
This supersedes amendment 11.56 only for bounded interactive examples that teach
the accompanying core documentation: their Python source and styles live beside
the guide, and the documentation build generates TYTX and browser assets from the
core. The general example pages, their gallery and runner remain in gramlot-examples;
core does not depend on gramlot-examples or an adapter. This decision does not
authorize package publication or an application deployment.

### Data and structure by address only — owner, 2026-11-10

Owner decisions of plan symbolic-references (d-rule, d-scope, d-exception, 2026-11-07),
completed on 2026-11-09 and 2026-11-10.

1. Data and structure are referenced only by address in the page Data or Source, never by
   holding a Bag or a BagNode. Only the root Data and the Source root are held; only the
   final consumer reads values; the data Bag is never replaced.
2. Passing a node or a Bag to a synchronous call that does not keep it is allowed.
3. A Bag without a parent may be held: a Bag created internally (also a copy) or a literal
   Bag in Source. A Bag with a parent is a sub-Bag of Data or Source and is passed by path
   (owner, 2026-11-10: "basta che non abbia parent. se ha parent significa che sto passando
   una sub bag"). An internal Bag inserted into a store gets a parent and is no longer held.
4. Non-reactive state of a Source node goes to `node._internal`: plain values, or helpers
   that hold no Bag or node except their own Source node. State an author may read or bind
   goes to `#WORKSPACE` in Data.
5. Attributes whose name starts with `_dv_` are derived values and never count as a change
   of an editing session (owner, 2026-11-10). The choice caption is `_dv_displayedValue`.
6. The legacy symbolic paths are resolved in Python and JavaScript with the same cases:
   `#ROW`, `#WORKSPACE`, `#DATA`, `#FORM`, `#ANCHOR`, `#<nodeId>`, `#parent`, `?attr`,
   named children (GC-210, "Symbolic paths").
7. Exceptions only with the owner's explicit authorization, case by case (d-exception).
   Recorded exception: the inspector history holds nodes of the inspected page until the
   inspector is redesigned as two synchronized pages (owner, 2026-11-10).

This supersedes, in "Reserved system Data namespace" (2026-11-05), the generated drawing
state at `_gramlot.drawing` and the grid state at `_gramlot.grid`: component state now lives
in the component's private area `#WORKSPACE` (`_gramlot.workspace.<name>`). It also
supersedes the inspector tree's `storeBag` (Amendment 11.62, 2026-10-14): a tree reads its store only at
`storepath`, and the inspector keeps its copies through a named connection.


<a id="gc-000-shared-server-paths"></a>
### Shared server path binding — owner, 2026-11-17

Owner: “ok procedi a implementare il binding condiviso in gramlot server e poi
usiamolo per la chat sourcerer della stanza. prima di fare deploy avvisami”.
Scope: server-owned shared path binding, admission-checked room chat using the
existing Source/Data/dataBinder mechanism, followed by consumer integration.
This extends the page-local store contract without changing its default isolation.
Deployment requires a prior notice to the owner. No cross-process persistence is
claimed by the process-local implementation.

### Reconnecting a retained PageStore — 2026-11-24

Owner decision: “Alla riconnessione prevale lo stato del server. La scheda riprende con lo stesso pageId e rilegge i dati autorizzati (consigliato).”

For a host that retains logical pages and advertises `pageStoreReconnect`,
the primary browser channel can reconnect for the same page ID. On a dropped
channel the client invalidates bound views and pending calls. Upon reconnect
each page subscribes again and replaces its local projection with the server’s
currently authorized snapshot. Offline edits and in-flight calls are not
replayed. A shared family continues to use the primary page’s physical socket.
This extends the earlier bounded PageStore PoC for hosts that opt in.

<a id="gc-000-cooperative-suspension"></a>
### Cooperative suspension of retained pages — 2026-12-17

Owner asked “prima del soft tramite websocket avvisiamo tutte le pagine ?”
and answered “si” to the bounded handshake, frame acknowledgements and
onBeforeSuspend/onResume events. For a planned pause, notify the connected
family before closing its channel. Block new PageStore operations and allow
pending calls to finish within a shared deadline. The root confirms for its
family. Resume after authorized state returns. This extends retained-page
reconnection. Unexpected loss still uses the existing recovery path.
No worker restart or cross-process persistence is implied.

<a id="gc-000-tab-bar-detach-gesture"></a>
### Dragging a detachable tabBar title — 2026-11-26

Owner clarification for the IndexPage tabBar trial: “ma io volevo detachare draggando il bottone”.
In `tabMode="tabBar"` the title button also serves as a drag target for a
`detachable=True` panel. A release outside the strip opens the same nonmodal
floating presentation. Closing docks it in its original panel. This supersedes
the panel-handle-only gesture for this mode. The existing keyboard-operable
handle remains inside the active panel, as specified in the 2026-10-25
detachable panel decision. Source and Data ownership follow that decision.

Owner clarification, 2026-11-26: “se faccio detach mi aspetto che vada via talla bottoniera”. In `tabBar` mode the floating panel leaves the strip and its overflow menu until it docks. Only docked visible panels count toward bar visibility. Docking restores the tab in its retained visual order. This supersedes keeping a floating panel’s button available in this mode.

Owner correction, 2026-11-28: “farei il dtach sulla sua label trascinandola”; “s8 resta” confirms that the last detachable tab keeps its label. The title itself provides pointer and keyboard detachment in all tabContainer presentations. This supersedes the internal panel handle of 2026-10-25 and 2026-11-26, and single-tab strip collapse for a remaining detachable tab. Border region detachment has its own contract.



<a id="gc-000-reusable-index-theme"></a>
### Reusable application index and theme across open pages — 2026-11-27

Owner decision, 0.4 scope review: “vorrei ancge che kla pagina idex hanche come stile, icone ecc fosse riusabule direttamente nei vari progetti per un iformita e riuso”; implementation confirmation: “sì, partirei dall’indice riusabile e dai difetti visivi. Metti un agente sull’indice e uno sui widget in parallelo. Verifica che il tema scelto valga per tutte le schede già aperte, anche su Kajenn SPA e tra Gallery e Chart.”

The reusable IndexPage owns the common presentation, navigation and settings commands and their shared icons. The application's choice of profile, palette and light/dark mode applies to retained, new and nested Gramlot pages. This includes ordinary application pages on Kajenn SPA and the two galleries hosted by the galleries index. This supersedes the gallery-only placement in 11.44 and 11.84 for this theme responsibility. Catalogues, lesson presentation, guide, code viewer, inspector integration and other gallery-specific preferences remain the responsibility of gramlot-examples. Host independence and the one-way dependency on core continue to apply.


<a id="gc-000-native-advanced-galleries"></a>

### Native Advanced lessons across hosts — 2026-11-29

Owner: “sì, procedi con le versioni native anche per Avanzati. Voglio le stesse
lezioni nello stesso ordine sui tre server, con la lingua della gallery già
selezionata in Codice. Parti dalle quattro PageStore che mancano in JavaScript.”

This extends the earlier Uvicorn and Kajenn PageStore integration scope to the
Node host for the Advanced lessons. The existing contracts for binders, server
publication, sender identity, RPC and one connection per page family apply.
Page and PageStore authoring belongs in core and the Node WebSocket transport
belongs in the JavaScript integration repository. The gallery owns lesson
sources and presentation. Acceptance of a lesson requires exercising its native
implementation; this decision does not authorize a release or deployment.

### Page authoring with framework components — 2026-11-29

The owner required that pages always use the containers and widgets Gramlot
provides for the use case and that each subsequent authoring rule enter the
maintained guide. This strengthens the existing Source and shared-component
authoring rule. It applies equally to gallery lessons, the index and review
pages. Record each confirmed authoring rule in GC-095 or its linked
capability guide, updating both documentation trees in the same change.
[Writing pages](public/095-writing-pages.md#gc-095-170).

Owner confirmation, 2026-11-29: “DEVI SEMPRE SENPRE SEMPRE usare contaier
widget ecc che gramlot offre” and “le regole che ti dico man mano ntrassero in
questa guida”.

### Resumable page-owned attachments — 2026-11-29

The owner confirmed “si” in response to “Confermi la ripresa dall’ultimo blocco confermato?” for Python, JavaScript and Rust. Each file has one transfer ID. The client sends ordered binary blocks of up to 256 KiB and reconciles a lost response against the confirmed byte offset while the page is open. The chat publishes a file reference on completion. This supersedes the single-request transport in the first GC-385 implementation and the inline attachment size policy in GC-390. Application and provider quotas remain application-owned. [Binary contract](internal/230-server-protocol.md#gc-230-uploader-preview).

<a id="gc-000-expand-in-bar"></a>

### Responsive toolbar submenus — 2026-11-29

The owner confirmed “priorità più alta vuol dire che le icone restano visibili più a lungo. implementa expandInBar”. A toolbar menuline may declare a numeric expansion priority for its submenu. Its children occupy the parent's position when space permits. Collapse the lowest priority first, from the end on ties. Then apply the 2026-11-05 ordered-tail rule to the compact toolbar. This amends that rule only for submenu presentation. Source order, command identity and bindings are preserved.

<a id="gc-000-toolbar-presentation"></a>

### Toolbar commands and frame regions — 2026-11-29

The owner approved the toolbar design with “ok”, requested optional hover names, labels underneath icons, fixed and flexible space and dividers, and specified “le toolbar nn devono mai mostrae uno scroll”. A frame may receive multiple permanent menus directly in each of its five regions. Ordinary region content retains its unique pane. Frame, menu and occurrence supply inheritable icon paint. An occurrence owns its bound badge. This extends the direct child grammar of framePane and supersedes scrolling the visible command strip. Ordered overflow and submenu priority still apply.


## Owner decision · 2026-11-30 · Unified icons for 0.4

The owner approved “implementa icon= ovunque, con nome o asset e addIcon per le
icone personalizzate”, then specified the `icon_` presentation prefix and a
widget-owned `iconslot`, including reactive `icon_size="^.foo?icnsz"`, and
confirmed “ok implementimao in modo che entri nella 4”. Implement the common
icon resolver and slot projection in Gramlot, migrate maintained examples and
paired documentation, and verify bindings. This authorizes local 0.4 development,
not publication or a framework release.

## Owner decision · 2026-11-30 · Core JavaScript build lockfile

For the core JavaScript build, commit `js/package-lock.json` and verify the
runtime from a clean checkout with `npm ci && npm run build` in `js/`.
This supersedes the first-party lockfile restriction in §12 and amendments
11.34–11.35 solely for that file. Dependency declarations and all other
projects retain their existing version policy. Update this lockfile when
refreshing dependencies and verify the build before merging.

Owner confirmation for Gramlot #120: “Sì, confermo l’eccezione solo per il
lockfile della build JavaScript del core.”

<a id="gc-000-eager-check"></a>

### Optional eager tree checks — 2026-11-19

Owner: “tieni eagerCheck come opzione e metti eagerCheck=True nella lezione”.
This supersedes the exclusion of `eagerCheck` in GC-197 §110. With the option
enabled, checking a collapsed branch loads its selectable descendants and
publishes their leaf selection without opening it. The default remains lazy.

The form editor may opt into spatial snapping with an **Autosnap** toolbar flag in Edit mode (owner, 2026-11-20: “potrebbe esserenun falg autosnap sulla toobar se in edit”). This extends the 2026-10-26 grid decision. Grid visibility is independent. The form editor uses the tray-local drop position and edits layer and zoom in its palette.

Owner decision, 2026-11-20 (“allora procedi”, following the two-subclass proposal): share geometry, selection, gestures, snapping and drop placement in a tray base. Keep the existing trayPane for window cards and use formTrayPane for fields with selection handles and palette-owned layer/zoom. This supersedes the development-only showSettings switch.

## Owner decision · 2026-12-02 · No inline code in core components

Two owner decisions of 2026-12-02 (gramlot-org/gramlot#185, #180, #181).

1. **Gramlot components use trusted named code.** Core components and core
   pages use no inline code. They use named logic: `func=` and methods of a
   page `Logic` or of a component Logic group. This applies to inline
   actions, `connect_on*` handlers, `drawer_onclick`, `==` expressions and
   `:=` pointer expressions. Inline code is for application code that the
   developer writes. That developer chooses the permissive CSP profile,
   which allows `'unsafe-eval'`.
2. **External texts stay in Data.** A core component keeps every external
   text in Data, and its node points there with `^path`, as ask-dialog
   does. Examples are error titles, messages and details, chat texts,
   attachment names and tree inspect values. A text in Data is inert.
   Pointers in the Source come only from author code or from tools: the
   visual editor, the inspector and the console. A core component never
   places an external text as a node value.

Under the strict CSP profile, every core component and core page opens and
runs its commands without an EvalError. A test under
`node --disallow-code-generation-from-strings` verifies this. These rules
complete item 5 of amendment 11.47, which states only that named logic is
primary.

<a id="gc-000-amendment-11-106"></a>

### Amendment 11.106 — A call during the flight discards the answer — 2026-12-02

Owner decision of 2026-12-02 on gramlot-org/gramlot#182. It supersedes item 3 of
amendment 11.85 and the `pending` field of its item 4.

1. Reads. The rule applies to `remote`, `dataRemote`, `gramlot.src.remoteSource`
   and `dataRpc`, which has no read or write marker. One request is in flight for
   each Source node. A call during the flight keeps no parameters: it only sets a
   flag.
2. Answer. An answer is applied only when no call was made during its flight. When
   the answer arrives with the flag set, it is discarded: no fragment is mounted, no
   value is written, `_onRemote` and `_onResult` do not run. One new request starts
   at once with the current parameters.
3. Current parameters. `remote` reads its attributes again from the Data and
   evaluates `_if` and `_cachedRemote` again. `dataRpc` reads its attributes again;
   its trigger fields (`_triggerpars`, `_reason`, the click arguments) are those of
   the last call made during the flight. For `remoteSource` called by code the last
   call wins, and the promise of the replaced call resolves with `undefined`.
4. No comparison of parameters: a parameter can be a large object.
5. `node.requests.pending` is a boolean, true while the flag is set.
6. The request in flight is not aborted. `inflight.cancel()` keeps its rule.
7. Writes are protected on the user interface side: a button blocks repeated clicks
   while its call runs (gramlot-org/gramlot#192). A lock of a container during a call
   is gramlot-org/gramlot#186.

The owner accepts that the rule is not complete and will review it later.

Rules: [GC-095 §105](public/099-remote-content.md#gc-095-105).

<a id="gc-000-amendment-11-107"></a>

### Amendment 11.107 — A click blocks its button while its call runs — 2026-12-02

Owner decision of 2026-12-02 on gramlot-org/gramlot#192, the write side of
amendment 11.106. It supersedes the sentence of amendment 11.75 that does not port
the legacy 200 ms guard.

1. Without `_delay`, a click disables the button for 200 ms, as legacy
   `'*pendingclick*'` (`_ButtonLogic.clickHandler`). A `disabled` from the Source
   during that time stays.
2. A button whose mechanism is a nested `dataRpc` stays disabled until the request
   of that node returns: answer, error, abort or timeout. The legacy does not have
   this part.
3. A `menuline` is not blocked: its click closes the menu.
4. The block does not stop an action that waits for its `ask`: only a `disabled`
   from the Source does.

Rules: [GC-095 §075](public/097-data-binding.md#gc-095-075).

<a id="gc-000-amendment-11-108"></a>

### Amendment 11.108 — `_lockScreen` on `dataRpc` — 2026-12-02

Owner decision of 2026-12-02 on gramlot-org/gramlot#186. `_lockScreen` moves to
core 0.5.1. It is the write-side protection of amendment 11.106, with the button
guard of amendment 11.107.

1. `_lockScreen` is an attribute of `dataRpc`, with the legacy syntax:
   `_lockScreen=True` or `_lockScreen=dict(nodeId=..., delay=..., message=...)`.
   `nodeId` names the node to cover; the default is the root of the page. `delay`
   has the default 200 ms. `message` is the text of the layer.
2. At the start of the call, at once, the covered element gets `inert` and the class
   `gramlot-locked`. The element that had the focus is kept.
3. After `delay`, if the call has not returned, the layer appears. The delay applies
   only to the layer, never to the block.
4. When the call returns (answer, error, abort or timeout), `inert`, the class and
   the layer go. The kept element gets the focus back if it is still in the document.
5. The locks of an element are counted by reason, as legacy `_lockingElements`.
6. `thermo` is not part of 0.5.1. The legacy `_onInflight` idea is dropped.
7. Open point, not for 0.5.1: `inert` also hides the element from screen readers.

Rules: [GC-095 §100](public/098-server-calls.md#gc-095-100).

<a id="gc-000-amendment-11-109"></a>

### Amendment 11.109 — A blocked button keeps the focus — 2026-12-02

Owner decision of 2026-12-02 (answer "a"). It supersedes the word "disables" in
items 1 and 2 of amendment 11.107: the button is blocked, not disabled.

1. During the 200 ms block and during the wait of a nested `dataRpc`, the inner
   `<button>` does not get the native `disabled`. A disabled element loses the
   focus, so Enter from the keyboard moved the focus to the page.
2. The inner `<button>` gets `aria-disabled="true"`. Click, Enter and Space do
   nothing until the block ends. The focus stays on the button.
3. At the end of the block, `aria-disabled` goes.
4. A `disabled` from the Source sets the native `disabled`, as before.
5. The other rules of amendment 11.107 stay.

Rules: [GC-095 §075](public/097-data-binding.md#gc-095-075).

<a id="gc-000-amendment-11-110"></a>

### Amendment 11.110 — The tab of a detachable panel has no key — 2026-12-06

Owner decision of 2026-12-06 ("toglilo"; "per gli shortcut per ora nn li
mettimao ma se li mettiamo vorrei il meccanismo del legacy"; "l'uso completo
da tastiera puo essere oggetto di una revisione successiva e facendo in modi
di poter personalizzare gli shortcut"). It supersedes "keyboard detachment"
of the correction of 2026-11-28 and "keyboard-operable" of the decisions of
2026-10-25 and 2026-11-26.

1. The drag of the tab title out of the strip detaches a `detachable=True`
   panel. No key does this action.
2. Gramlot components get no keyboard shortcuts for now. When shortcuts come,
   they use the mechanism of GenroPy legacy.
3. Full use from the keyboard is the subject of a later revision. In that
   revision the user can customize the shortcuts.

Rules: [GC-105 §960](public/105-components.md#gc-105-960).

<a id="gc-000-amendment-11-111"></a>

### Amendment 11.111 — Data of another page — 2026-12-06

Owner decisions of 2026-12-06 ("us adatasubscriber"; "no mettli subito tutti";
"xxx manda e basta", "yyy scrive"; "publish e copy ?"; "teniamo strade
separate").

1. The element `dataSubscriber(destination_path, ext_path)` writes in a page
   the changes of one Data path of another page. The changes go one way.
2. `parent`, `iframe` (an id or `*`) and `pageId` name the other page, as in
   `publish`. An element without one of them is an error.
3. `ext_path` is a literal absolute path. `destination_path` can be relative.
4. Each change is one publication of the topic `ext_data_change`. Its record
   is `{path, evt, value, attr, index}`, as in `DataBinder`. `path` is the
   path in the page that sends.
5. A parent page writes `publish_paths` and `copy_paths` on an iframe.
   `publish_paths` sends the records only. `copy_paths` also makes the page
   in the frame write them at the same path. Each value is one string of
   paths, separated by commas.
6. A page does not subscribe to the settings of its parent page. The parent
   page writes `copy_paths="_gramlot.settings"` on its iframes.
7. A browser window for the page of an iframe receives the paths of the iframe.
8. `dataSubscriber` and `copy_paths` work between pages of the same origin.
   Open point: Gramlot applications on different hosts.
9. `dataBinder` keeps its own `change` message and publishes no event.
10. Postponed: a server feature like legacy `setInClientData`, and `fired`.

Rules: [GC-095 §175](public/097-data-binding.md#gc-095-175).

<a id="gc-000-amendment-11-112"></a>

### Amendment 11.112 — `main_wrapper` — 2026-12-06

Owner decision of 2026-12-05 ("ok main_wrapper, procedi").

1. A base page class defines `main_wrapper(self, root)` to act before or
   after the `main` of its subclasses.
2. When a page has `main_wrapper`, the server calls it in place of `main`.
   `main_wrapper` calls `self.main(root)`.
3. A base class above another base class with `main_wrapper` calls
   `super().main_wrapper(root)`.
4. The form follows `mainWrapper` of GenroPy legacy.
5. Python has it now. JavaScript and Rust follow Python.

<a id="gc-000-amendment-11-113"></a>

### Amendment 11.113 — The automatic `foo_data.tytx` rule leaves the core — 2026-12-06

Owner decisions of 2026-12-05 ("ma anche il data non è una regola ma è uno
storage che ogni pagin a decode di aprire direi"; "b"; "è un loavorto unico.
fatta la prova passerai tutte le pagine"). It supersedes "Automatic page Data
companion" of 2026-10-24.

1. The core does not load `foo_data.tytx` by itself.
   `GramlotFileServer.resolve_data` and the field `data` of the answer of
   `main` go.
2. `GalleryPage` reads the data of a lesson from the storage. This applies to
   the galleries only.
3. The change of the core comes in one work with the move of all the pages
   of today to `GalleryPage`, after the trial. Until then the rule stays in
   the code.

<a id="gc-000-amendment-11-114"></a>

### Amendment 11.114 — The label position setting is a page default — 2026-12-06

Owner decisions of 2026-12-05 ("uelo che noi kettiamo dall 3sterno e solo il
default"; "se una cosa è nei settings è ovvio che non è costante"; "era
lbl_posiion aturalmente"; "Sì, quel path") and of 2026-12-06 ("Sì, anche
card"; "Sì, resta"). It supersedes the label position override and the
example-default choice of 11.84.

1. A value that a setting can change is in the Data. The settings of the
   framework are below `_gramlot.settings`.
2. `_gramlot.settings.lbl_position` is the default label position of a page.
3. It is a default only. The position of a group and the position of the
   node come after it.
4. The field "Label position" has no `example` choice.
5. The default applies also to a widget with `lbl_variant="card"`.
6. A page without that value uses the default `TL` of the component.
7. The value goes to the child pages with `copy_paths` (amendment 11.111),
   not with the postMessage bridge of 11.84.
8. The galleries of today keep the override of 11.84 until they move to
   `GalleryPage`.

<a id="gc-000-amendment-11-115"></a>

### Amendment 11.115 — The files that a page requires — 2026-12-06

Owner decisions of 2026-12-05 ("dobbiamo dire che comunque le js require e
css requires servono per caricare nel bootstrap dei files"; "ora un fil css
si aggiunge e basta. uno js si aggiunge e alsuo interno fa quello che
vuiolel"; "in questo caso foo.js è una requires automatica"; "si"; "ok"). It
supersedes the rule "`foo.js`, else `foo_aux.js`" of 11.55 item 1 and 11.86
item 3. For the files beside a class it supersedes 11.57 item 4 and 11.48
items 1 and 2.

1. `js_requires` and `css_requires` load files in the bootstrap. A CSS file
   is added. A JavaScript file is added and does what it wants.
2. The class of a page says which JavaScript file the page loads without a
   declaration: `js_auto_requires`. The base `Page` says `foo.js` for the
   page `foo`. `GalleryPage` says `foo_aux.js`: in a gallery `foo.js` is the
   JavaScript version of the lesson.
3. No server reads inside these files. The server has no option for them.
4. For the galleries, the file of a require is beside the Python file of
   the class that declares it. Resource folders and package or site levels
   come with the final version on Kajenn, on the model of GenroPy legacy.
5. For the trial, a file outside the pages folder has the URL
   `/gramlot/requires/<module>/<name>`, with the name of the Python module
   of the class (owner, 2026-12-06: "Sì, resta"). For these files this is an
   exception to "Do not expose Python paths/package metadata in bootstrap"
   of 2026-10-23. The final form comes with the resource system on Kajenn.

<a id="gc-000-amendment-11-116"></a>

### Amendment 11.116 — `gramlot.addProxy` and the path of an action — 2026-12-06

Owner decisions of 2026-12-05 ("oppure per proteccere potrebbe fare
gramlot.addProxy('foo', fooobjcet)"; "se mettimao clearProxy possiamo fare
sia override totale che incrementale"; "no sono vietati. sia clear che
override"; "il metodo cge devo chiamare è gramlot.foo.calcola direi"; "solo
se ho fatto add proxy logic") and of 2026-12-06 ("oppure opuo essere
gramlot.frameManager.open"; "A, resta così"). It adds to the proxies of
GC-225 §015 and to the named logic of 11.86 and of the decision of
2026-12-02.

1. A required JavaScript file gives methods to the page with
   `gramlot.addProxy('foo', object)`. The methods are then at `gramlot.foo`.
2. `addProxy` on a name that it created before replaces the methods with the
   same name and keeps the others. `gramlot.clearProxy('foo')` removes the
   proxy.
3. `addProxy` and `clearProxy` on a member of `gramlot` that `addProxy` did
   not create are errors. `src`, `rpc`, `dom` and `utl` are such members.
4. An `action` or a `func` has the path of the method from `gramlot`, with
   no parentheses: `action="gramlot.foo.calcola"`. The path is in the place
   of inline code.
5. `gramlot.addProxy('logic', object)` adds methods to the page logic. The
   short form `action="salva"` names a method of the page logic.
6. An action path from `gramlot` names only a proxy that `addProxy`
   created. The own methods of `gramlot` are not actions: that rule is
   postponed.
7. The proxy of `MultiFramePage` is `gramlot.frameManager`. Its method `open`
   shows the frame of an icon.

<a id="gc-000-amendment-11-117"></a>

### Amendment 11.117 — `application` and `storage` of a page — 2026-12-06

Owner decisions of 2026-12-05 ("intendevo che gia eravamo d'accordo nell
avere sel.application.storage.read"; "tutte e due diventano nomi riservati";
"non credo pcomplichi piu di tabto"; "L'application") and of 2026-12-06
("Sì, resta lì").

1. A page has `application`: the application that serves it. The server sets
   it before it calls a method of the page.
2. `storage` and `db` are reserved names of a page. `self.storage` gives the
   storage of the application. The form of `self.db` is postponed.
3. A page on a host without an application gets an error from
   `self.storage`.
4. `application.storage` is in the Kajenn adapter of gramlot-py-server.
5. The application of a gallery declares the storage mount of the gallery,
   at startup. The site does not declare it.

<a id="gc-000-amendment-11-118"></a>

### Amendment 11.118 — A publication to all the child pages — 2026-12-06

Owner decision of 2026-12-05 ("e la pagian base se campia il tema o altro
fa una pubish a tutti i figli"). It records one more variant of 11.72, in
the legacy form.

1. `gramlot.publish({topic, iframe: '*'}, payload)` sends the publication to
   each ready child page.
2. Each of these pages delivers it to its subscribers and sends it to its
   own child pages.
3. The local subscribers run first, as in 11.72. With no ready child page
   the publication is local only.
4. The standard publication `parent_change` of 2026-12-05 is not in the
   code: `ext_data_change` of amendment 11.111 replaced it.

Rules: [GC-095 §115](public/095-writing-pages.md#gc-095-115).

<a id="gc-000-amendment-11-119"></a>

### Amendment 11.119 — A browser window for the page of a tab — 2026-12-06

Owner decisions of 2026-12-05 ("Sì, finestra separata"; "potrei immaginare
un MAIUSOLO + detach per farlo come finestra searata cge si rucarica ?";
"Sì, registra") and of 2026-12-06 ("B, subito"; "Sì, resta"). It adds to
"Detachable tab presentation" of 2026-10-25, which keeps its rule for the
window inside the page.

1. The drag of the title of a detachable tab out of the strip opens the
   window inside the page. The content does not start again.
2. Shift + the same drag opens the page of the panel in a separate browser
   window. The page starts again from its URL.
3. This applies to a panel that has an iframe with a page. Another panel
   opens the window inside the page.
4. The panel stays in its tab beside the browser window.
5. The browser window receives the paths of `publish_paths` and
   `copy_paths` of the iframe (amendment 11.111).
6. No key opens the browser window (amendment 11.110).

Rules: [GC-105 §960](public/105-components.md#gc-105-960).

<a id="gc-000-amendment-11-120"></a>

### Amendment 11.120 — `MultiFramePage` and the first trial — 2026-12-06

Owner decisions of 2026-12-05 ("class Page(MultiFramePage)"; "nota che
ultipage frame puomavere come figlie page 1 page 2 e page 3 non deve
necessariamente avere le gallery ma solo il meccanismo per mettere pagfine
figlie in quel modo e settare temi ecc"; "nel legacy è a 2 livelli. qui
siamo a 3"; "menubar"; "preferisco openframe"; "quind i settings comuni a
tutti sono nelle pagine base poi il gestore delle gallery aggiunge le sue";
"ok mi pare che andiamo bene"; "poi solo se diamo persistenza dobbiamo dire
se sono individuali o per tutti"; "utente"; "la prima prova è solopython e
solo 2 gallery con solo un paio di esempi ciascuna").

1. `MultiFramePage` is a generic page of the framework, in the core. Its
   child pages are any pages, also pages that are not Gramlot pages.
2. The pages have three levels: `MultiFramePage`, then `IndexPage`, then the
   page that an `IndexPage` opens. In the galleries the third level is
   `GalleryPage`.
3. `menubar(self, bar)` writes the bar of icons of the page.
   `self.openframe(bar, caption, icon, url)` adds an icon that shows the
   frame of a page. `self.opensettings(bar)` adds the icon of the settings.
4. The stack of the frames is always there. A setting shows or hides the
   tabs of the frames.
5. `settings(self, pane)` writes the panel of the settings. The base page
   `FramePage` writes appearance, palette and theme. A page adds its fields
   with `super().settings(pane)`.
6. The values are "settings" until they are saved. Settings of the user and
   settings of the application come with persistence. Appearance, palette
   and theme are then values of the user.
7. The first trial is Python only, with two galleries and four lessons.
   JavaScript and Rust translate the Python code after the trial. Until then
   the asymmetry of 11.47 item 11 is accepted for this code.

<a id="gc-000-amendment-11-121"></a>

### Amendment 11.121 — A gallery can depend on its Kajenn adapter — 2026-12-06

Owner decisions of 2026-12-05 ("se vogliamo che le gllery posaano funzionare
in modo indipendente dire che lo fanno le gallery"; "L'application";
"gramlot-examples"; "GalleryApplication") and of 2026-12-06 ("Sì, emenda
11.56"). It changes item 2 of amendment 11.56 for the galleries.

1. `GalleryApplication`, the Kajenn application class of a gallery, is in
   `gramlot-examples`, beside `GalleryPage`.
2. `gramlot-examples` depends on the Kajenn adapter of gramlot-py-server
   through an optional extra only. The package `gramlot_examples.gallery`
   does not export `GalleryApplication`: a lesson does not need Kajenn.
3. The other rules of item 2 of 11.56 stay. The core does not depend on
   gramlot-examples or on any adapter.

<a id="gc-000-amendment-11-122"></a>

### Amendment 11.122 — The datapath of the user domain — 2026-12-06

Owner decisions of 2026-12-06 ("uello che è nel dominio utente il datapath
lo deve decidere l'utente , quello che mettono internamente i webcomponnt
meglio finiscain gramlot"; "dal punto di vista dell galleru comunwu nell
inspector non si vede").

1. The user decides the datapath of what is in the user domain.
2. The state that a web component keeps internally is below `_gramlot`. This
   is `#WORKSPACE` of "Data and structure by address only" (2026-11-10).
3. A page class that the user inherits is in the user domain. `IndexPage`
   and `MultiFramePage` keep their state at the `datapath` of the page. The
   user can change it in the page class. The defaults are `index` and
   `multiframe`.
4. The state of a page is in the Data of that page only. The page in a
   frame does not see it: it receives only the paths of `copy_paths`.

<a id="gc-000-amendment-11-123"></a>

### Amendment 11.123 — Bootstrap order and message fields of the trial — 2026-12-06

Recorded on the delegation of the owner of 2026-12-06 ("dai per approvato
valutando attentamente in base ai transcript e chiedendo solo se noti
discrepanze"). The items follow from amendments 11.115, 11.116, 11.118 and
11.119. The owner did not decide them one by one.

1. `PageBootstrap.run` makes `new Gramlot(config)` and sets `window.gramlot`
   before it imports the JavaScript files. A required file calls
   `gramlot.addProxy` when it loads. The check of the Logic rules comes after
   the imports. This supersedes Q12.2 of amendment 11.48 item 14.
2. Load order of the CSS: the theme, `Page.css`, the required files of the
   page classes, the files of the page. This adds the required files to
   amendment 11.87 item 7.
3. A publication for all the child pages has the field `all: true` in the
   message between the pages. A page that receives it sends it to its own
   child pages.
4. A browser window that a page opens for the page of an iframe is a child
   page of that page.

<a id="gc-000-amendment-11-124"></a>

### Amendment 11.124 — A command opens the inspector — 2026-12-06

Owner decisions of 2026-12-06 ("l'nspector deve aprisi con un comando, ad
esempio gramlot.openInspector poi che si un bottone o dove sia conta poco";
"Sì, gramlot.dev"; "per sempificare mettiamo il simbolo dell'ìinspector nella
pagime galleri nell header"; "poi decidiamo il posizionamento ma va bene").

1. A command opens the inspector: `gramlot.dev.openInspector()`. The name
   follows `genro.dev.openInspector` of GenroPy legacy. A button, a symbol or
   other code can call the command.
2. `gramlot.dev` is the proxy of `Gramlot` for the development tools.
3. The command inspects the page that calls it. It does not inspect another
   page.
4. The pages of the new gallery show a symbol for the inspector in their
   header. The owner decides the position of the symbol later.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
items follow from items 1 and 2. The owner did not decide them one by one.

5. The class of `gramlot.dev` is `DevHandler`.
6. The command imports `@gramlot/gramlot/tools/inspector` at the first call.
   The runtime bundle does not contain the inspector. No page loads the
   inspector before the command.
7. The command adds one `gramlot-tools-inspector` element to the page and
   gives it the `Gramlot` instance of that page. A call with the element in
   the page returns that element.
8. A server serves the built inspector file as a sibling of the runtime file.
   The import map of a page names it. The Python server has the property
   `inspector_url`.

This changes item 2 of amendment 11.61: the core runtime has the command and
the servers serve the tool. The tool stays optional.

<a id="gc-000-amendment-11-125"></a>

### Amendment 11.125 — A search field in the index page — 2026-12-06

Owner decision of 2026-12-06. Question: does the search field above the tree
of the lessons enter 0.6.0? Answer: "Sì, in IndexPage".

1. `IndexPage` has a search field above the navigation tree. Each index page
   has it, not only a gallery.
2. The field follows the `searchOn` bar above the menu tree of GenroPy legacy
   (`frameplugin_menu.py`).

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

3. The field writes `navigationSearch` at the `datapath` of the page. The
   tree reads it as its `searchText`.
4. The id of the field is `<shell_id>-navigation-search`. Its CSS class is
   `gramlot-index-search`. Its placeholder is the text `search` of the page
   language.
5. No class attribute removes the field.

<a id="gc-000-amendment-11-126"></a>

### Amendment 11.126 — `application` and `storage` on the five Python adapters — 2026-12-06

Owner decisions of 2026-12-06 ("per i py seerver sara fondamentale fare un
controllo che vadano anche gli altri python oltre kayenn"; "Gallery
completa"; "oggetto leggerissimo"; "sinmo ano servoni  nodibasta cye rima0ppi
un file con read e write open e cose"; "per remote edit deve fare anche
write"). It replaces item 4 of amendment 11.117.

1. The work of the new gallery is checked on the five adapters of
   gramlot-py-server: Uvicorn, Django, Flask, FastAPI and Kajenn.
2. The complete gallery works on the five adapters: the tree, the
   explanation and the code. The alternative was the lessons alone.
3. Each adapter is the `application` of its pages and has `storage`.
4. On Uvicorn, Django, Flask and FastAPI the storage is a very light object
   of gramlot-py-server. gramlot-py-server gets no new dependency. The
   alternative was `genro-storage`. Kajenn keeps the storage of its server.
5. The object has no class for a node. It gives a file that reads, writes
   and opens. The fourth quotation above has typing errors. The work read it
   as this item. The owner did not correct that reading.
6. The object writes a file. The remote edit of a gallery needs it.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

7. The class is `gramlot_py_server.storage.Storage`. Its methods have the
   names of the Kajenn storage: `add_mount`, `has_mount` and `node`.
8. `node("<mount>:<path>")` returns a `pathlib.Path` of the standard
   library.
9. The object has only local folders. Another `protocol` gives an error. A
   path outside the folder of the mount gives an error. A mount that the
   object does not have gives an error.
10. Item 3 of amendment 11.117 stays: a page on a host without an
    application gets an error from `self.storage`.
11. The server keeps a weak reference to its application. The server does
    not keep its application alive.

<a id="gc-000-amendment-11-127"></a>

### Amendment 11.127 — A site of several applications on the four adapters — 2026-12-06

Owner decisions of 2026-12-06. Question: on the other four servers, one
gallery for each process, or the site with the start page and several
galleries? Answer: "Sito con più gallery". Question: several applications in
one process, one common form for the four adapters, or each adapter with its
own way? Answer: "Forma comune". Question: do `create_site` and `serve_site`
go on the four adapters, with the list of the Kajenn site recipe? Answer:
"Sì, scrivi".

1. On each of the five adapters of gramlot-py-server one process serves the
   start page and several galleries, as the Kajenn site does.
2. Uvicorn, Django, Flask and FastAPI take the same list of applications.
   Each item has the keys of an application of a Kajenn site recipe: `code`,
   `mount`, `pages` and `app_class`.
3. Each of the four modules has `create_site(applications)` and
   `serve_site(applications, host, port)`.
4. `code` is an attribute of the application on the four adapters, as on
   Kajenn.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

5. `create_site` returns the object of the framework: an ASGI application
   `Site` on Uvicorn, a URLconf `Site` on Django, a `Flask` app, a `FastAPI`
   app.
6. Without `mount` the mount is the `code`, as on Kajenn. Each other key of
   an item is an option of the adapter.
7. The application with the longest mount answers a request. Two
   applications with the same mount give an error.
8. `base.site_applications` builds the applications for the four modules.

### Amendment 11.128 — `index_url` of the index page — 2026-12-06

Owner decision of 2026-12-06. Question: the introduction of a gallery with no
lesson open, in the core as `index_url`, or an entry in the tree of the
gallery? Answer: "Nel core, index_url".

1. `IndexPage` has the attribute `index_url` (JavaScript `indexUrl`), as
   `index_url` of `frameindex` of GenroPy legacy. Its default is `None`.
2. With a value, the page of that URL fills the center while no page is open.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

3. The page of `index_url` is in a frame with no tab, as `indexTab = False`
   of the legacy. The frame has the attributes of `openframe`: its page
   receives the settings.
4. The frame hides when a page opens. The tabs hide while no page is open.
   The frame stays in the document: its page does not load again.
5. The Data of the index page has `indexHidden` and `tabsHidden`. Two
   `dataFormula` write them from `active`, with the methods `indexHidden` and
   `indexTabsHidden` of `IndexLogic`.
6. The id of the frame is `<shell_id>-index`. Its title is the title of the
   page.
7. `GalleryIndexPage` of gramlot-examples sets `index_url` to the page
   `00-index` of the pages folder of the gallery.

### Amendment 11.129 — The automatic file of a JavaScript page — 2026-12-06

Owner decision of 2026-12-06. Question: which file does a JavaScript page
`foo.js` load in the browser without a declaration? Answer: "foo_aux.js". The
other choices were `foo.js` always, and `foo.js` only when it exports `Logic`.

1. In JavaScript the base `Page` has `js_auto_requires = "{page}_aux"`: the
   page `foo.js` loads `foo_aux.js`. In Python the base `Page` keeps
   `"{page}"` (amendment 11.115 item 2).
2. The page file `foo.js` is the page on the server. The bootstrap does not
   name it.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

3. The JavaScript file server does not read the exports of the page file. For
   JavaScript pages this completes amendment 11.115 item 3. The error "Two
   logic modules for one page" does not exist any more.
4. A JavaScript page class with `js_auto_requires = "{page}"` names its page
   file: the browser then imports the page file.
5. The file server answers the URL of each `.js` file of the pages folder, a
   page file included. This amendment does not change it.
6. A Python page and a JavaScript page with the same name share `foo_aux.js`
   when the Python class has `js_auto_requires = "{page}_aux"`.

### Amendment 11.130 — The file of a JavaScript class that declares requires — 2026-12-06

Owner decision of 2026-12-06. Question: how does a JavaScript class say where
its file is, for `js_requires` and `css_requires`? Answer: "Riga nella
classe". The other choice was a call after the class,
`GalleryPage.registerRequires(import.meta.url)`.

1. A JavaScript page class that declares `css_requires` or `js_requires` has
   the line `static module_url = import.meta.url;`. The files of its requires
   are beside that file, as the files of a Python class are beside its Python
   file (amendment 11.115 item 4).

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

2. The name `module_url` was a proposal in the question. The owner did not
   comment on the name.
3. `MultiFramePage` exists in JavaScript. Its browser files
   `multi_frame_page.js` and `multi_frame_page.css` are byte copies of the
   files beside the Python class. A test compares them.

### Amendment 11.131 — The URL of a required file in JavaScript — 2026-12-06

Owner decision of 2026-12-06. Question: which URL does a required file outside
the pages folder have in JavaScript? Answer: "Nome della classe". The other
choices were a name that the class declares (`static module_name`, the same URL
as Python) and a code computed from the address of the file.

1. In JavaScript a required file outside the pages folder has the URL
   `/gramlot/requires/<class>/<name>`, with the name of the class that declares
   the name. Example: `/gramlot/requires/MultiFramePage/multi_frame_page.js`.
2. The URL is not the URL of Python, which has the name of the Python module
   (amendment 11.115 item 5). As for Python, this is the form of the trial: the
   final form comes with the resource system on Kajenn.
3. Two classes with the same name in two files that declare requires outside
   the pages folder give an error.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

4. The JavaScript file server has the requires of the Python file server:
   `resolveResources`, `requireFolder`, `requireUrl`, `requireFile` and
   `REQUIRES_URL` are the translations of `resolve_resources`,
   `require_folder`, `require_url`, `require_file` and `REQUIRES_URL`.
5. The class that declares a require has its own `module_url`. A subclass
   that declares requires has its own line: the line of a base class does not
   count. A missing line gives `InvalidResourceName`.
6. The JavaScript server answers the URL of a required file after it opened a
   page of the class in the same process. Python finds the class in
   `sys.modules`; JavaScript has no such list.

### Amendment 11.132 — The server writes `module_url` on the page class — 2026-12-06

Owner decision of 2026-12-06. Question: who writes `module_url` for a
JavaScript lesson? Answer: "Il server". The other choice was the line
`static module_url = import.meta.url;` in each lesson.

1. The JavaScript file server writes `module_url` on the page class that it
   loads. The page file has no line for it.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

2. `GramlotFileServer.resolvePage` writes the field. The value is the URL from
   which the server imports the page file. A class with its own `module_url`
   keeps it.
3. A page class that declares `css_requires` or `js_requires` needs no line:
   its file is the page file. This changes item 5 of amendment 11.131 for the
   page class.
4. A class in another file keeps the line of amendment 11.130: the server
   does not load that file as a page.

<a id="gc-000-amendment-11-133"></a>

### Amendment 11.133 — A page gets its data with the logic of the application — 2026-12-07

Owner decision of 2026-12-07. Question: how does a page outside the galleries
get its start data? Answer: "tipicamente è labusiness logc dell'applicazionel.
ad esempio dal db o da chiamte di rete. i dati inziali sono virtulamente
nulli."

1. A page gets its data with the logic of the application, for example from
   the database or from network calls.
2. The start data of a page are almost empty.

Recorded on the delegation of the owner of 2026-12-06 (amendment 11.123). The
owner did not decide these items one by one.

3. The framework gives no mechanism in place of the `foo_data.tytx` rule.
4. Item 3 of amendment 11.113 is done. `GramlotFileServer.resolve_data`,
   `GramlotServer.resolve_data` and the field `data` of the answer of `main`
   are not in the Python and JavaScript servers.
5. The browser still reads a field `data` in the answer of `main` from a host
   that sends it. The Rust server sends it.
6. A page with a file of sample data reads the file in `main` and writes each
   node with `dataSetter`. The docs example `toolbars/catalogue.py` does this.
7. The serverless build of gramlot-js-server does not put `foo_data.tytx` in
   the bundle.

### Amendment 11.134 — Local index navigation and lesson ownership — 2026-12-07

Owner instruction in the discussion of gramlot-examples #55, 2026-12-07,
“ok procediamo allora a rendere generica la IndexPage e a spostare nel wrapper la parte specifica delle gallery sia in python che in js. per ora non tocchiamo le singole lezioni”.

This supersedes the server-side panel hook in 11.90 for Python and JavaScript.
The browser opens a navigation URL in a local iframe and retains its tab by
exact URL. It copies the page settings. A destination can still use server services.
The gallery index owns catalogue navigation. The lesson wrapper owns the heading,
Inspector, Example, Explanation and Code and passes the example container to the
existing lesson method under 11.112. Individual lessons are outside this change.

<a id="gc-000-amendment-11-135"></a>

### Amendment 11.135 — Optional page middleware — 2026-12-07

Owner, discussion of gramlot-examples #55, “devi vedere i wrapper come dei middlware”
and “ok procediamo a implementare i wrapper come middleware sia in python che in js e adattiamo le gallery senza toccare per ora le singole lezioni”.

This supersedes 11.112 and the reference to it in 11.134 for Python and JavaScript.
With no selection the page builds `main(root)` directly. The URL parameter `wrapper`
selects named page middleware in order. Each may act before and after `next(pane)`,
choose the container or stop. The last continuation builds `main`. Selection is
optional and caller-controlled, so authorization must remain independent.
The gallery requests start data and presentation explicitly. IndexPage remains
generic and individual lessons stay unchanged.

<a id="gc-000-amendment-11-136"></a>

### Amendment 11.136 — Iframe query parameters — 2026-12-07

Owner, gramlot-examples #55 discussion, “ok procediamo allora a implementare il meccanismo src_* per gli iframe in gramlot e usiamolo per correggere stack e gallery tray sia in python che in js”.

This extends 11.135 and supersedes its exclusion of individual lesson changes
for Stack and Gallery tray. An iframe may declare query parameters as
`src_<name>` alongside its own `src`. The renderer resolves the parameters
in the iframe's Source context. The child selects its own middleware from
the resulting URL. The two lessons request `data` for embedded examples.

<a id="gc-000-amendment-11-137"></a>

### Amendment 11.137 — Native and managed iframes — 2026-12-07

Owner, “si lazy=True di default. procediamo allora a distinguere html_iframe e iframe e a implementare lazy e onStarted sia in python che in js. poi semplifichiamo la lezione stack e ricontrolliamo le gallery”.

This supersedes the common iframe identity under 11.136. Both declarations
render an HTML iframe and retain the sandbox rule for bound srcdoc.
`html_iframe` uses native navigation. `iframe` owns `src_*`, family messaging
and Data sharing. By default it waits for first display, then keeps the page
mounted when hidden. `lazy=False` in Python or `lazy: false` in JavaScript
starts navigation immediately. `onStarted` runs once per ready child session.

<a id="gc-000-amendment-11-138"></a>

### Amendment 11.138 — Automatic dialog sizing — 2026-12-07

Owner, “si concordo. procediamo allora a implementare autoSize, windowRatio e parentRatio per i dialog sia in python che in js. se lo ridimensiono manualmente sospendiamo l'automatismo fino alla riapertura”.

This extends the window sizing contract for modal dialogs only. A ratio sets
the requested size or limits content fitting with autoSize. A manual resize
suspends automatic sizing until the next opening. Moving a dialog leaves
automatic sizing active. Existing floatingPane geometry is unchanged.

<a id="gc-000-amendment-11-139"></a>

### Amendment 11.139 — Local floating windows — 2026-12-07

Owner, “ok teniamo separati movable e constrainTo, eliminiamo _floatingArea e usiamo il nodeId o il riferimento source. procediamo allora sia in python che in js e poi sistemiamo System monitor”.

Extends 11.138 to floatingPane. This supersedes the earlier marker proposal
and viewport-only maximization for constrained windows. The optional
`constrainTo` selects a container by nodeId or Source reference. That
container bounds placement, movement, resizing, visibility and maximization.
Without it the viewport remains the reference. Movement is independently
enabled by `movable`. Source and Data ownership and dialog modality stay
unchanged. System monitor uses an explicit workspace in both builders.

<a id="gc-000-amendment-11-140"></a>

### Amendment 11.140 — One Toolbox page identifier — 2026-12-08

Owner, “per il pageID: DEVE tassativamentre essere l'id di 22 caratteri che è creato in toolbox python.  deve essere usabile ovunque e deve esserec solo lui”.

Every page opening uses the 22-character identifier defined by Python
`genro_toolbox.get_uuid()`. Each runtime calls its official Toolbox implementation.
This supersedes host-specific page ID generation, including hexadecimal UUIDs
and random tokens. A page keeps that same ID across transports and reconnects.
The rule covers server, Worker and static pages. Ownership checks, nonces and
request identifiers remain independent. See [GC-230 §010](internal/230-server-protocol.md#gc-230-010).

<a id="gc-000-amendment-11-141"></a>

### Amendment 11.141 — Scoped access to live stores — 2026-12-08

Owner, Kajenn #49 discussion: “with self.page_store(page_id,path='customers.c123') as customer”,
“tutto quello che cambia nella subbag va trasmesso”, “usiamo spa” and
“implementare quanto abbiamo deciso per gli store e i lock sia in python che in js e a sistemare la #49 di kajenn”.

Page reuse is an execution choice. Keep mutable application state in stores.
Protect the whole destination store during scoped access, regardless of the
selected path. Begin with a snapshot of the selected branch and bind the
temporary Bag in both directions for the duration of the operation. Preserve
ordinary reactive ordering and derived changes. Suppress direct echoes.
This supersedes application-wide serialization of independent Kajenn page
requests. The framework owns locking and cleanup. The scope provides
exclusive access, not rollback or automatic coalescing of reactions.

Page access checks the destination's ownership. Kajenn SPA also uses its
registry for user and connection scopes. Other hosts supply page scope.
This decision does not authorize access across unrelated owners or require
a distributed transport. See [GC-225](internal/225-naming-and-proxy-conventions.md).

<a id="gc-000-amendment-11-142"></a>

### Amendment 11.142 — Component variants without aliases — 2026-12-08

Owner, button review #215: “nella 0.6 mettiamo il concetto di variants senza alias”
and “se la ckasse primaria definisce setVariant allora usa setVariant se bon revbuold”.

A component may declare named variants with attribute defaults. The canonical
Source tag stays the same. A reactive `variant` selects the specialization.
Explicit attributes take precedence over variant defaults. A change can affect
internal structure. The component handles it through `setVariant` when provided,
otherwise the renderer rebuilds the affected presentation from Source and Data.
Keep one catalogue entry per component. No generated authoring names or extra
registrations. This adds a capability and leaves existing component-specific
parameters such as `tabMode` and checkbox `mode` unchanged. The suggested
naming shortcuts remain open for a later review.

<a id="gc-000-amendment-11-143"></a>

### Amendment 11.143 — Optional keyboard focus outline — 2026-12-08

Owner, Tree #214 discussion: “metterei nei settings il ring cosi ho dove abilitare e disabiliate”,
“si” to disabled by default, then “nei settings darei un select tra none e magari sottile tratteggiato colore”
and “direi una bag di proprietà che produce il css”.

This supersedes always drawing the Gramlot keyboard outline and the proposed
binary control. Settings selects a preset or a custom outline derived from a
property Bag. The preference follows the page theme into owned frames. Keyboard
operation, selection, validation and drag feedback remain independent. The
wider style editor is future work tracked in [#220](https://github.com/gramlot-org/gramlot/issues/220).

<a id="gc-000-amendment-11-144"></a>

### Amendment 11.144 — Component inheritance and technical CSS — 2026-12-08

Owner, Gallery review, on separating technical CSS from shared theme styling
and deriving Foo from Egg, “esatto : i tecnici possono esse ereditati e ridefiniti”,
then “sì, mettiamolo nella costituzione e vediamo come implementare l’ereditarietà dei componenti e dei loro css tecnici”.

A component owns the technical CSS that makes its structure work, including
layout, positioning and overflow. A derived component inherits those rules
and can add or override them. Apply technical CSS from base to specialization.
Shared themes own common visual choices, including colors, typography, density
and interaction states. For example, a component centers an icon and the
theme supplies its size.

This extends §6 and the shared theme principle of §11.84. It supersedes no
previous decision. The declaration API and composition details remain open.
[§11.142](#gc-000-amendment-11-142) still governs variants. Variant-specific
technical CSS is under consideration.

<a id="gc-000-amendment-11-145"></a>

### Amendment 11.145 — Internal technical CSS for variants — 2026-12-08

Owner, after reviewing the optional `css` field on a variant, “ora metterei
alle varnti la possibilita di definire i css tecnici interni”.

This resolves the open variant question in [§11.144](#gc-000-amendment-11-144)
and extends [§11.142](#gc-000-amendment-11-142). A variant may supply internal
technical CSS. Its rules apply after the component's own rules only while that
variant is active. Shared themes retain common aesthetic choices. The existing
Source tag, attribute precedence and reactive variant contract are unchanged.
The general component inheritance API remains open.

<a id="gc-000-amendment-11-146"></a>

### Amendment 11.146 — Variants belong to the declaring component — 2026-12-08

Owner, after proposing final variants, “no le variantiforse sono solo finali
e non vengono estese . credo sia troppo complesso”. The owner confirmed the
second option (a derived component declares its own variants) with “per ora
siol da rivedere se fosse una scelta infelice”.

For now, a derived component inherits the parent's base behavior, parameters
and technical CSS. Each component declares its own final variants. The parent's
variant names, defaults, variant CSS and generated `variant` parameter do not
carry over. Only local declarations generate the derived component's variant
choices. Revisit this decision if practical use exposes a limitation.

This clarifies [§11.144](#gc-000-amendment-11-144) and
[§11.145](#gc-000-amendment-11-145) and supersedes no previous decision.
The inheritance API and dispatch of inherited variant hooks remain open.

<a id="gc-000-amendment-11-147"></a>

### Amendment 11.147 — Component extension and local variant hooks — 2026-12-08

Owner, “sì, setVariant resta locale al componente. procediamo con extends”.

This settles the open API and hook questions in
[§11.146](#gc-000-amendment-11-146). A component may declare `extends` with
another component's descriptor. It inherits the parent's base behavior,
parameters and technical CSS and can specialize them. Its own technical
rules follow the inherited rules ([§11.144](#gc-000-amendment-11-144)).
Each component owns its variant declarations and `setVariant` hook. An
ancestor's hook cannot handle a descendant's variants or suppress the
rebuild required by [§11.142](#gc-000-amendment-11-142) without a local hook.
The decision to keep variants local remains reviewable.

<a id="gc-000-amendment-11-148"></a>

### Amendment 11.148 — Declarative menu composition — 2026-12-08

Owner, after reviewing the GenroPy bar syntax and the proposal “La renderei
una capacità generale di `menu`. Concordi?”, answered “si”.

The shared `menu` authoring API may expand a comma-separated sequence into
ordinary Source children. Preserve their order. Use `*` for a flexible spacer,
an integer for a fixed gap in pixels and `|` for a visible divider. Named
entries represent content and may take a parameter with `@`. Reuse `menuline`
and `spacer`. This extends the shared menu and bar decision of 2026-10-22
and supersedes no previous decision. The entry point and named entry
resolution remain open. No separate slotBar widget is introduced.

<a id="gc-000-amendment-11-149"></a>

### Amendment 11.149 — Menu authoring parameter — 2026-12-08

Owner, “sì, slots va bene. vediamo ora come risolvere i nomi degli slot”.
The sequence in [§11.148](#gc-000-amendment-11-148) is the `slots` parameter
of `menu`. This resolves the parameter name and supersedes no previous
decision. Named slot resolution remains open.

<a id="gc-000-amendment-11-150"></a>

### Amendment 11.150 — Page access through the root Builder — 2026-12-08

Owner, “allorab mettiamo che il builder ad ognio livello conosce page”
and “la rot conosce page e ogni livello conosce root”.
When building main or a Source fragment, the root Builder holds the current
Page instance. Every level reaches it through the root Builder, including
nodes with a different local dialect. The reference stays local to the build
and is never part of serialized Source. This supersedes no previous decision.

<a id="gc-000-amendment-11-151"></a>

### Amendment 11.151 — Resolve named menu slots on the Page — 2026-12-08

Owner, “ok procediamo con la risoluzione degli slot sulla page”.
For each named entry in `menu(slots=...)`, call the current Page's
`slot_<name>` method with the menu and, when supplied, the parameter
following `@`. Use the root Builder of §11.150. This resolves the open
lookup in §§11.148–149 and supersedes no previous decision.

<a id="gc-000-amendment-11-152"></a>

### Amendment 11.152 — Four independent appearance settings — 2026-12-08

Owner, “ok procediamo cosi. mettiamo nei settings le 4 scelte indipendenti
e poi vediamo come viene intanto nel catalog e poi nel resto”.

This extends §11.120 items 5–6 and §11.144. The settings of FramePage
separate Theme (visual treatment), Density (measurements and spacing),
Palette (colors) and Mode (system, light or dark). Selecting a theme no
longer selects a density or palette in Settings. Desktop single-line fields
use 17, 20 and 22 CSS pixels for Compact, Base and Wide. Touch keeps its
44px target. The choices follow the same preference and owned-frame rules.
Standalone profile stylesheets retain their complete presentation.

<a id="gc-000-amendment-11-153"></a>

### Amendment 11.153 — Declarative MultiFramePage menubar — 2026-12-08

Owner, “sì procediamo con menubar dichiarativa nella MultiFramePage”.
A page can declare its bar as a `menubar` string using the standard menu
slots (§§11.148–151). The inherited `settings` slot opens the existing
settings panel. A page can still build its bar with the method of §11.120
item 3. This extends that item and supersedes no previous decision.

<a id="gc-000-amendment-11-154"></a>

### Amendment 11.154 — Density as a spacing adjustment — 2026-12-08

Owner, “e rappresenta glispazi extra. 0 è fair enough poi uno se lo aggiusta”
and “ok procedi con lo slider nei settings e vediamo come viene nella gallery”.
This supersedes the three Density presets in §11.152. The slider adjusts
spacing live in integer steps from −4 through +4. Zero is the natural size,
also restored by double-click. Each step changes desktop field height by
one CSS pixel, with related changes to gaps and padding. Fonts, corner radii,
palette and mode stay fixed. Touch retains a 44px minimum.

<a id="gc-000-amendment-11-155"></a>

### Amendment 11.155 — Material 3 for Gramlot applications — 2026-12-08

Owner, Material 3 discussion on 2026-12-08, from “sì confermo la B” through
“sì confermo corner-full per le search box sia desktop sia touch”, then
“ok procedi tu con il resto delle scelte e passa all’implementazione con gli agenti. poi vediamo il risultato nella gallery e correggiamo”.

Material 3 is the visual reference for current and future applications.
Gramlot keeps its own components and inherited technical CSS (§11.144).
No Google widget wrappers, Material Web or Lit runtime. Use GC-225 for the
catalog names, CSS projection and Gramlot extensions. The system includes
46 color roles, separate success and warning families, emphasized weights,
a code face, desktop body text at 13/16px, the Material touch scale and
15 corner tokens. Desktop text and icon buttons and outlined fields use
4px corners. Search uses the full corner on desktop and touch.

This replaces earlier visual defaults where they differ. It preserves
configurable focus (§11.143), the four independent choices (§11.152) and
the density scale and minimum touch target (§11.154). The owner delegated
remaining visual choices for implementation and Gallery review. These
choices await visual acceptance. This does not authorize a release.

<a id="gc-000-amendment-11-156"></a>

### Amendment 11.156 — Page.devices removed — 2026-12-09

Owner, issue #228 on 2026-12-09: “ok togli devices e procedi col piano”.

This revokes the device suitability part of the Touch preview amendment of
2026-10-17. No code read `Page.devices`. The only reader, a tooltip of the
gallery, was removed in gramlot-examples 0.3.4. The attribute also took a
common name from the methods of the page: an `@endpoint def devices` broke
the page open. Remove `Page.devices`, `config.devices`, `gramlot.devices`
and the `devices` field of `THEME_READY`. Touch sizing and
`gramlot.dom.setTouchMode` stay. A declared method cannot use the name of
an attribute of a base class (GC-101 §015). Add a page attribute again only
together with the code that reads it.

<a id="gc-000-amendment-11-157"></a>

### Amendment 11.157 — `db`, `storage` and the `requires` of a page — 2026-12-11

Owner decisions of 2026-12-11 on issue #267 ("si, base"; "si, allineiamo a
Kajenn develop"; "unificherei a table anche per dbselect"; "la AsqueelPage
eredita da db page ed è dichiarata nel pyserver che usa kajenn asqueel";
"lo chiamerei select_method"). It replaces item 3 of amendment 11.117 and
the database authoring API of 2026-10-28.

Contract and capabilities

1. Every page on every server has `self.db` and `self.storage`.
2. Each of the two objects has `capabilities`. It has two groups: `base`
   and `extended`.
3. Each group has one key for each method of the contract. The value is
   `true` or `false`. Every key is always present.
4. A server without a database or a storage gives all the keys `false`.
   Each method then raises an error that says "unsupported". This applies
   to gramlot-rust-server, the serverless Worker and the serverless PoC.
5. Some methods have a sync form and an async form. The two forms are
   descriptive only. A server can give one form, the other, or both.

Base contract of `storage`

6. `storage` has `add_mount`, `has_mount` and `node("<mount>:<path>")`.
7. A node has `exists`, `read_text`, `read_bytes`, `write_text`,
   `write_bytes`, `open(mode)` and `async_open(mode)`.
8. The object of `open` has `read(size)`, `write(data)` and `close()`. The
   object of `async_open` has the same methods in async form.

Extended contract of `storage`

9. The extended contract has the other methods of the node of
   genro_storage, with their names. Examples: `delete`, `copy_to`,
   `move_to`, `mkdir`, `children`, `size`, `mtime`, `url`, `versions`.
10. Kajenn gives all of them. Another server gives the ones it can.

Form of `db`

11. The page has the properties `db` and `async_db`, and the methods
    `get_db(name)` and `get_async_db(name)`. This is the form of Kajenn
    `develop` (Kajenn #172).
12. `db` is an object with `capabilities`. kajenn-db gives this object.
13. The release of Gramlot that carries this form needs a release of Kajenn
    and kajenn-db with Kajenn #172.

Base contract of `db`

14. `db.pkey(table)` gives the primary key of the table.
15. `db.caption_field(table)` gives the column that captions a row.
16. **Superseded by [§11.165](#gc-000-amendment-11-165).** The original contract
    for `db.query(table, columns, where, order_by, limit)` gave a list of
    rows. Each row is a dict of column and value.
17. `where` is a list of conditions `[column, operator, value]`. All the
    conditions must be true. The operators are `exact`, `startswith`,
    `istartswith`, `contains` and `icontains`, as the Django lookups.
18. `order_by` is a list of columns. A `-` before a column gives the
    descending order.
19. The value of `table` depends on the server and on the database. An
    example is `invc.customer` on Asqueel.

Extended contract of `db`

20. The extended contract has `table`, `migration_plan` and `migrate`.
21. `table(name)` gives the Asqueel table. Its `query` takes the SQL
    `where` of Asqueel and all the options of Asqueel.
22. A server with SQLAlchemy or Django gives `table` the value `false`.

`DbPage` and `AsqueelPage`

23. A page that uses the database inherits from `DbPage`. `DbPage` is in
    the core, in Python and in JavaScript.
24. `DbPage` has the endpoint `dbSelect`. It uses only the base contract.
25. `AsqueelPage` inherits from `DbPage`. It is in gramlot-py-server, with
    Kajenn and Asqueel. It uses the extended contract.
26. `DatabaseSelectors`, `self.database` and the three selector providers
    of gramlot-py-server are removed. The registration of a selector table
    is removed. The owner did not ask for it.

Parameters of the database widgets

27. `dbSelect`, `dbComboBox` and `checkBoxText` use `table` in place of
    `dbtable`. The value is the table of the database.
28. The widgets use `select_method` in place of `method`. The default is
    `dbSelect`.
29. The request uses `select_qs` in place of `_querystring` and
    `select_id` in place of `_id`. `select_` is a reserved prefix.
30. The widget can give `caption_field`. Without it, `dbSelect` uses
    `db.caption_field(table)`. There is no `rowcaption` parameter.

`requires` of a page

31. A page declares what it needs in the class attribute `requires`.
32. `requires` is a dict. Its keys are `server`, `storage` and `db`.
33. The values of `server` are the capabilities of the bootstrap:
    `upload`, `pageStoreReconnect` and `auth`.
34. The values of `storage` and `db` are paths below `capabilities`.
    Example: `{'db': ['extended.table'], 'storage': ['extended.url']}`.
35. The lists add up along the class inheritance. `DbPage` declares
    `base.pkey`, `base.caption_field` and `base.query` under `db`.
    `AsqueelPage` adds `extended.table`.
36. A page with one capability that the server does not give is not
    served. The gallery menu removes it.
37. The `requires` of the catalog entries of the gallery is removed.

Python and JavaScript have the same names and the same form for each item.

<a id="gc-000-amendment-11-158"></a>

### Amendment 11.158 — Prepared grammar shared by the requests — 2026-12-11

Owner, issue #277 on 2026-12-11: “allora facciamo la parte che ci dà i 13,5 e
mettiamo un agente a fare in modo che scendano molto”.

This replaces one sentence of the page-loading performance amendment of
2026-10-24: “mutable builder schema remain request-local”. That copy made each
page opening copy the grammar of all the collections of the page. A page
opening took about 28 ms of CPU and 137,000 `deepcopy` calls.

The server prepares the grammar of a set of collections once per process.
The prepared schema is the class schema of a subclass of the builder class.
Each request builds with an instance of that subclass and reads the schema
without a copy. A builder that changes its own grammar copies the class schema
first. Thus no request changes the schema of another request. Source, Data,
authentication and authorization stay request-local.

The prepared schema keeps only the data that the builder reads. It has no
catalog examples and no documentation. The Python schema also has no raw
signature, because the Python builder reads its compiled form. Python and JS
follow the same steps with the same names (`_prepared_builder`, `preparedBuilder`).

<a id="gc-000-null-attribute-editing"></a>

### Bounded Builder JS change for attribute editing — 2026-12-11

The owner authorized an opt-in Builder JS write that keeps the key of a cleared
attribute with value `null`: “Ti autorizzo a intervenire in genro-builders-js con
un’opzione mirata per conservare la chiave dell’attributo quando il valore viene
svuotato a null.” The follow-up restricts activation to the attribute editor:
“Attivala solo nell’editor degli attributi”.

This extends the dependency-edit boundary in §14 for this option in Builder JS.
The option is enabled only on the generated attribute controls of
`multiValueEditor`. Builder's default write behavior applies everywhere else.

The owner also authorized publishing this Builder JS correction and then updating
and testing Gramlot against the published package: “Ti autorizzo a pubblicare la
versione corretta di genro-builders-js. Poi aggiorna la dipendenza in Gramlot e
riesegui il test con il pacchetto pubblicato.”

### Amendment 11.159 — Page authorization default for Source and endpoint calls — 2026-12-05

Owner decision in the Kajenn authentication chat (01a244e3-9eda-7fb0-876a-91d1ebf8ff1d):
“pageAuthTags come default e auth esplicita che prevale” (01a245e6-475b-7da1-86c5-f8a4d5d9641f).
The owner specified direct calls to `@endpoint` and `@source` (01a245ea-05a0-7073-a964-1ec9c5eb8b92)
and confirmed “ok, portiamo la demo Kajenn sul dispatcher di Gramlot” (01a245ff-b58c-7960-bd54-5c00d112e321).
This revises 11.85 item 2 for server calls. The root Page supplies `pageAuthTags()` in both languages.
Its base result is `None` / `null`. Each call of `main` uses that default. An endpoint or Source method,
including one reached through a dotted name, uses its declared rule when present and the page default
otherwise. The host evaluates one rule against the current call identity before invoking the method.

<a id="gc-000-amendment-11-160"></a>

### Amendment 11.160 — No collection fingerprint check in the server — 2026-12-11

Owner, issue #277 on 2026-12-11: “cambiala. la regola è calcolare la probabilità
del problema e la gravità confrontandola col costo che abbiamo sempre”.

This replaces one sentence of “Fingerprint calculation and verification” of
2026-10-22: “host recomputes installed-file identity”. The server does not
read the installed files of a collection to compute its fingerprint.
The build still writes the fingerprint. The browser still checks the
`buildId` of each collection module before activation.

The check cost a peak of about 12 MiB and a second read of every grammar
in each process. A grammar and a module from different builds can occur only
in development, when the server runs during a new build. A restart corrects it.
A package installed from PyPI or npm comes from one build.

Rule for checks of this kind: compare the probability and the severity of the
problem with the cost that the check adds on every run. Keep the check only
when the risk is larger than that cost.

<a id="gc-000-amendment-11-161"></a>

### Amendment 11.161 — Collection grammars as JSON lines, composed per page — 2026-12-11

Owner, issue #277 on 2026-12-11: “ma non potremmo avere a livello di app una
collections che è un dict delle collections e la grammatica usa la
composizione?”, then “togli grammar.json e usa solo il jsonl”. On name
conflicts: “la regola è che in caso di conflitto con html si usa html come
prefisso”.

This replaces the prepared builder class of amendment 11.158 in the Python
server. The build writes the grammar of a collection only as `grammar.jsonl`.
The first line holds the document header. Each other line holds one abstract
or one element. The server reads the file one line at a time and keeps one
schema Bag per collection.

The page schema is the class schema and the schemas of the page collections.
The server composes it once per builder class and set of collections, without
a copy of the compiled declarations. Each request builder reads it as its
schema. A name is declared once. A collection may take the name of a class
element only when the class keeps the HTML element as `html_<name>`, as
`dialog` and `html_dialog`, `colgroup` and `html_colgroup`.

Readers that need the whole document rebuild it from the lines:
`grammar_document` in Python and `grammarDocument` in JS.

<a id="gc-000-amendment-11-162"></a>

### Amendment 11.162 — Drop queryfields from the advanced selector scope — 2026-10-31

After a review of the legacy use, the owner says “allora la casserei. invece
controlla se asqueel implementa caption_field”. The advanced selector work does
not include model `queryfields`. This replaces the `queryfields` part of
GC-315 §195 and its question about a separate Asqueel worktree. It does not
authorize changes in dependencies. It does not remove composite rowcaption or
the legacy search from the wider selector work.

The selector uses the existing model metadata `caption_field`. The record
“Explicit selector caption field” of 2026-11-01 gives the result. No code reads
`queryfields`.

Recorded on 2026-12-12 from work that was not published (#296). The draft used
the number 11.105, which another amendment now has.

<a id="gc-000-amendment-11-163"></a>

### Amendment 11.163 — One transmission format for Source and Data — 2026-12-13

Owner, issue #290 on 2026-12-12: “a me interessa stabilizzare e unificare il
formato bag in modo che il js decodifichi nel browser sempre la stessa cosa e
che usando jsonl si riduca l'impatto in memoria”. Also “lo scopo finale è di
unificare la serializzazione tra python js e rust in modo da evitare possibili
incoerenze”.

1. A Bag travels as a `.tytxl` block of JSON lines. The first line is the
   header `{"__cls": <class>}`, with `__meta` only when there are metadata.
   Each node is one row `[parentPath, label, tag, value, attr]`. The last line
   is `{"__totalrows": N}`. The reader ignores empty lines. Every format key
   starts with `__`.
2. The Bag libraries own the format: `to_tytxl` and `from_tytxl` in genro-bag
   and genro-bag-rs, `toTytxl` and `fromTytxl` in genro-bag-js. The compact mode
   of TYTX is removed. Size is reduced with gzip.
3. Every RPC answer is one JSON Lines document, with the HTTP media type
   `application/jsonl`. Line 1 is `{"__envelope": {...}}` with `id`,
   `contentType`, `icons`, `metaformats`, `error` or a scalar `value`, and
   `__blocks`. The blocks follow. An error answer has no block.
4. The meaning of the blocks is a convention of the application. A `source`
   answer of `main` from the core servers has only the Source block
   (amendment 11.133 stays). A remote Source answer has one Source block.
5. A JSON Lines document is never split. It travels preferably on HTTP. On a
   WebSocket channel, a `source` call goes on HTTP; other calls use the socket.
6. A resolver travels as `{resolver_module, resolver_class, args, kwargs}`.
   `kwargs` holds every constructor parameter with its Python name, defaults
   included. The client applies `cache_time` and `read_only`. The server runs
   the rebuilt resolver as read only and keeps no copy.
7. The module name of a page file is `gramlot_page_` and the first 16 hex
   characters of the SHA-256 of its absolute path without extension:
   `page_module_name` in Python and Rust, `pageModuleName` in JS. A Python page
   and a JS page in one folder get the same name. Two folders get two names.
8. A `.grmlt` file (VisualEditor) is a header line, a Source block and an
   optional Data block.
9. A `.grmltx` file is the serverless package. Its header gives `__format`,
   `__version`, `__blocks`, `__resources` and, when `main` has them, `icons` and
   `metaformats`. The blocks and the resources follow; each resource has a header
   line and a content line. At startup the Worker does not run `main`: the page
   mounts the packaged blocks.
10. The XML Recipe is removed: its reader, `sourceFormat` and the `.grmt.xml`
    fixtures. The XML Recipe decisions of 2026-11-26 (branch
    `codex/xml-recipe-plan`, commit 93505f59) never entered this constitution
    and do not apply.
11. Python, JavaScript and Rust implement one algorithm with the same names.
    The core parity tests compare the answers of the Python and JavaScript
    reference servers byte for byte.

GC-230 and GC-101 give the exact format.

<a id="gc-000-amendment-11-164"></a>

### Amendment 11.164 — Value formatting in the core, also in static output — 2026-12-13

The owner decided that value formatting belongs to Gramlot, not to
genro-builders: “builders è minimalista, lo uso per qualsiasi gerarchia”. The
Python core gets `gramlot.format.format_value`, the translation of
`js/src/format.js`, with the same functions, names and error texts. Babel is a
core dependency and gives the CLDR data in Python. The mask placeholder stays
`{}`: “usa {} come in format.js”.

The Python and JavaScript static HTML renderers apply `format` with this
formatter. This replaces the static part of the record “11.82 page context and
live display”: static renderers no longer keep `format` unapplied, and the
sentence “No new dependency or Python formatting substitute is introduced” no
longer applies. A static renderer has no page context; the node gives the
locale. A format that shows elements, markup or a colour swatch raises an error
in a static renderer. A parity test runs the same cases in both languages and
lists the Babel/Intl differences.

The owner also accepted the currency sign: “si ma il simbolo di valuta del
format si puo usare”. A numeric section can carry one `¤` before or after the
digits. The `currency` option gives the ISO 4217 code, and `¤` becomes the
symbol of that currency in the locale. A pattern with `¤` and no `currency` is
an error. This replaces the currency part of the limits of GC-095 §125.

<a id="gc-000-amendment-11-165"></a>

### Amendment 11.165 — Query metadata and fetched rows — 2026-12-15

Owner decision for #267, thread `01a27892-ee0a-71d3-acb4-0cdc40b00ece`.
The owner said “si. la query da i metadati e la fetch il risultato” and
confirmed the flat dictionaries and the five required keys with “ok”.
This replaces §11.157 point 16 only. Implementation is pending.

1. In Python and JavaScript, the base call
   `db.query(table, columns, where, order_by, limit)` returns a query object.
   The input `columns` describes the requested projection.
2. The public property `query.columns` describes the result in projection order.
   It is available before `fetch()`, including for queries that yield zero rows.
   Callers need no access to compiler internals.
3. Each result column is a flat dictionary with all five keys below.
   Only `name` must have a non-null value. Use `None` in Python or `null` in
   JavaScript for unavailable values. Additional attributes are allowed.
4. `query.fetch()` returns a list of row dictionaries, empty for zero rows.
   Each row uses the result names from `query.columns` as keys.

| Key | Meaning |
| --- | --- |
| `name` | Actual result key, including any alias |
| `dtype` | Data type |
| `source` | Originating model column |
| `name_long` | Human-readable name |
| `name_short` | Short display name |

For example, when Asqueel resolves `@state.name` to `_state_name`, the
descriptor's `name` and the row key are both `_state_name`, even when the
value is null. The selector's existing display list refers to those result
names (§§11.103–11.104 and GC-225). The compiler owns alias resolution.
This decision leaves the `auxColumns` syntax unchanged. Localization and
additional standard attributes remain open.

### Amendment 11.166 — Standard two-axis input — 2026-12-14

Owner, 2026-12-14: “aggiungilo agli slider e prevedi anche la variante joystick
che al rilascio ritorna al centro cion una velocita parametrizzabile” and
“si ma anche una 'curva' credo che nelle animazion ci sia”. Promote Studio's
slider2d interaction to the standard inputs. The ordinary slider holds its
position. The joystick returns on release with speed in units per second
and a configurable easing curve.

The owner also confirmed “deve essere un parametro dello slider 2 d e per ora mettiamo 30 quad”. The position curve is independent of return easing. This extends the inputs collection and supersedes no existing input.

<a id="gc-000-amendment-11-167"></a>

### Amendment 11.167 — Ant Design and Phosphor — 2026-12-13

In the Theme Designer review the owner chose “ok andiamo su ant che ha
una licenza piu libera” and clarified “togliamo del tutto material”.

This supersedes §11.155's Material 3 reference, its 46 color roles and
its Material naming requirements. Ant Design is the sole reference for
color generation and semantic colors in Gramlot and Theme Designer.
Use Phosphor for icons. Gramlot owns the widgets, their layout, state
behavior and theme application. Remove Material dependencies and names
without a compatibility layer. This decision does not authorize deleting
saved themes, publishing packages or deploying the application.


<a id="gc-000-application-style"></a>

### Application Style preferences — 2026-12-14

**Background preferences — 2026-12-21.** The owner confirmed “No, consenti
entrambi anche nei temi bloccati, solo per gli sfondi”. This supersedes
the fixed-color restriction below only for background brightness and tint.
Both controls remain available in branded themes. Their palette selection,
semantic action colors and text colors remain locked. One slider follows
the scheme, including System, with very light and very dark gray at its
neutral midpoint. The owner chose “Sì, con un selettore di colore libero”
for a shared tint in Light and Dark.

Owner, gallery review: “se scelgo il tema le variazioni si settano allo standard per il tema”,
“ovviamente il concetto ddi variante cromatica non appare nei temi brandizzati”,
“si e dovrei vedere immediatamente l'effetto su tutto” and “segue anche il touch7no touch, largo stretto e dimensioni del device”.

This supersedes §11.152 and the preservation of independent choices in §11.155
for application Style. Theme selection and Reset restore the selected theme's
defaults. Offer only the permitted Ant palettes on unbranded themes, bounded
rounding, density and font size, and a motion switch. The shared frame must
respect system scheme, input type, available width and device dimensions.
Retain §11.154's minimum touch size and the owned-frame boundary. Application
controls such as gallery tabs remain application settings.

Owner: “il salvataggio lo farei sempre nello storage del browser e se l'applicativolo prevede un salvataggio sulle pre utente”.
The owner accepted passing local preferences to the application at login
(“perfetto riesci a farmi tutto ?”). Store selection and user adjustments
in the browser. The application owns resolving local, user and organizational
preferences and optionally saving to a user account. Core remains independent
of authentication and database technology.

Owner: “Sì, temi standard più quelli aggiunti dallo sviluppatore”.
The application provides its additional themes alongside the standard themes.
A public gallery of themes on the Gramlot website is a future possibility.
Theme icons can vary by semantic name, including omission. Keep §11.167's
Phosphor requirement. Owner: “icone diverse a parita di significato semantico”.

Owner, 2026-12-14: “si” to the six semantic surface roles on regions,
containers and bars. The theme determines their rendering. An unspecified
region shows its container's base color. The top has no special treatment.
“le toolbar devono sempre essere riconoscibili e i comandi devono sempre stare in toolbar”
includes confirmation and cancellation actions. Commands always have captions.
“Quattro opzioni. Automatica, a fianco, sotto, solo icone.” Automatic layout
uses captions below icons on vertical bars. On horizontal bars try beside,
then below if space is tight. Keep the caption visible without an icon.

The density control uses the standard two-axis input (§11.166), centered on
the selected theme with quadratic adjustments of ±50% and 44px touch targets.

Owner amendment, 2026-12-17, “±50% su entrambi gli assi”. This supersedes
the ±30% limit for shared Settings spacing. Moving right increases horizontal
spacing and moving down increases vertical spacing. Keep the selected theme
at the center and retain saved offsets.

Owner, 2026-12-16, “sì procedi per tutte le applicazioni e poi aggiorna le gallery su gpkube”.
This replaces the legacy theme selector and Styling panel in the shared Python
and JavaScript frames. General holds application settings. Style offers the
Ant themes without Mimi or Joanna. Widgets keeps label and card preferences
with compact controls and a live preview. The hosted rollout covers Python
and JavaScript galleries only.

<a id="gc-000-svg-movable"></a>

### Standard SVG movement · 2026-12-20

Owner decision in session 01a29382-0d37-7b81-b9d4-a58d0f40c774 (#341),
“deve essere una capacità dello svg standard”, “se muovo con shift muove
ianche i figi”, “mettici anche la gesture pinch in e pinch out”. The owner
confirmed each proposal with “ok” and root activation with “si”. Extend
standard live SVG with opt-in background pan and midpoint pinch zoom,
group drag, Shift or touch hold for logical descendants, local identifiers
and explicit edge endpoints. A second touch cancels node drag. Initial
anchors and adjacent cubic controls follow their respective nodes. A private
offset Bag and percentage zoom allow optional two-way bindings. See
[GC-095](public/095-writing-pages.md#gc-095-svg-movable).
This extends SVG interaction only and supersedes no previous decision.

<a id="gc-000-canvas-svg"></a>

### SVG canvas toolbar · 2026-12-20

Owner in session 01a29382-0d37-7b81-b9d4-a58d0f40c774 (#341):
“aggiungi una griglia sottilissima opzionale con snap to grid. questo signifiva creare un webcomponent canvasSvg con una toolbar”.
Add the optional grid and snapping toolbar in the standard drawing collection
as `canvasSvg`. The standard SVG movement decision above remains in force.

Owner follow-up in the same session, “si . pendso che per il canvas undo e redo siano importanti”.
Each canvas keeps private Bag history for completed moves. One branch drag
is one step. A new move clears redo. Restore clears both offsets and history.
This extends the toolbar without changing the public offsets binding.

<a id="gc-000-amendment-11-168"></a>
### Amendment 11.168 — Single-record writes and explicit deletion — 2026-12-22

Giovanni approved “Sì, estendiamo il contratto base e Kajenn DB” for
`db.save_record(table, pkey, data)` on authorized pages, then added
“e anche delete record e delete selection”. This extends §11.157 points
14–19 and supersedes the initial save-only scope. The additional base
capabilities are `save_record`, `delete_record` and `delete_selection`.
JavaScript calls use camelCase. A host without support declares false.
The application authorizes the operation, table, keys and writable fields
before calling the service. Only a flat row is saved. The legacy
`*newrecord*` requests insertion. Updates target the supplied key.
Selection deletion takes explicit keys in one transaction. Cluster writes
and optimistic merge remain specific to Asqueel.

<a id="gc-000-amendment-11-169"></a>
### Amendment 11.169 — Form cluster ownership — 2026-12-23

Giovanni confirmed “asqueel non deve sapere nulla delle convenzioni”
and “spettano al nostro adapter” in the 0.6.4 release session, and asked
to move the work from Asqueel PR 145. This supersedes the last sentence
of §11.168 on ownership. The Python adapter for Asqueel interprets Gramlot
Form clusters, including relation markers, change tracking, validation
metadata and the Form's conflict policy. Asqueel supplies the model,
row locks, keys, transactions and ordinary writes independently of Gramlot.
The application authorizes the full change set and owns commit and rollback.
The portable database contract stays limited to flat records.

<a id="gc-000-amendment-11-170"></a>
### Amendment 11.170 — Stack panel close confirmation — 2026-12-23

Owner, “Sì, testo di conferma sullo Stack e booleano come oggi”.
For stackContainer panels only, this extends the 2026-10-18 Tab/stack
decision. A synchronous onClose result may also be text asking the user
to confirm before removing the panel. Cancellation preserves Source and
Data. The Boolean veto remains. TabContainer still requires a Boolean.
