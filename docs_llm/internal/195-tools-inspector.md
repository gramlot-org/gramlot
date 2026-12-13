# 195 · Dedicated inspector Web Component

Document ID: **GC-195**. Constitution 11.61 approves this specific tool only.
[Expanded counterpart](../../docs/internal/195-tools-inspector.md).

<a id="gc-195-005"></a>

## 005 · Purpose and boundary

Block ID: **GC-195-005**.

`tools/gramlot-tools-inspector/` is an optional Web Component shared by the in-page
palette and separately owned Chrome extension (§050), outside the future general
component architecture. Its palette shows Data/Source trees, cached values and attributes with live updates,
selection, collapsed branches, move, resize and close/reconnect, plus the editor and
path breakpoints in §025. It does not execute deferred resolvers, discover frames
or provide browser-debugger privileges.
The gallery integration is described below; gallery qualification and remaining platform limits are recorded in GC-070 §780.

<a id="gc-195-010"></a>

## 010 · Ownership and lifecycle

Block ID: **GC-195-010**.

A platform `HTMLElement` creates only a Shadow DOM mounting boundary; a private
Gramlot instance renders all UI through Source, Data and named logic. Embedded CSS
is a Source-declared style. Pointer capture, keyboard movement and resize belong to the provisional palette/splitter internals.
The UI needs no inline compilation or new core service; optional breakpoint
conditions use the distinct, CSP-bound contract in §025.

Assign a live `Gramlot` instance or `null` to `gramlot`. Plain lookalikes and already
disposed instances are rejected. Page and component must import the same core URL.
No implicit global lookup. Two tool subscriptions observe Data/Source; each tree also owns its store subscription;
queued refreshes coalesce events and read `getValue(true)` without resolving data.
Node identity preserves tool selection; relative paths preserve expansion across sibling changes; removal clears
selection details. Display values remain text, including Source pointers.

Retargeting unsubscribes first; disconnect unsubscribes and disposes the UI. Stale
refreshes cannot affect a later connection/target. Multiple palettes are isolated.
Reconnect retains the target but rebuilds UI. The inspected instance is never
owned/disposed by the component. Its lifecycle status is read on refresh, without
polling or a new lifecycle-event API.

<a id="gc-195-015"></a>

## 015 · Build and qualification

Block ID: **GC-195-015**.

Private development package and separate build; the runtime bundle does not contain the tool.
`gramlot.dev.openInspector()` imports it at the first call (constitution 11.124); the build copies the
built file to the Python package resources and the Python server serves it.
The npm package ships `@gramlot/gramlot/tools/inspector`, built from the same source.
The bundle leaves `@gramlot/gramlot` external. Local setup uses `file:../../js`, an
unconstrained peer and no first-party lockfile. See the
[tool README](../../tools/gramlot-tools-inspector/README.md).

Node tests cover live values/attributes, literal markup/pointers, lifecycle,
multiple palettes, no resolver execution/target writes, selection, collapsed state
and target rejection. Browser tests cover Data/Source, move/drag/resize/reconnect and
script CSP without unsafe-eval/unsafe-inline; inline styles are allowed for bound
position. Results and limitations: GC-070 §780. WebKit is not branded Safari.
Passing tests do not imply publication or owner acceptance.


<a id="gc-195-020"></a>

## 020 · Gallery integration

Block ID: **GC-195-020**.

The gallery footer's Inspector button opens one palette in the gallery shell.
The selector offers the shell (`top`) and the visible example, as in DevTools.
Changing the visible example selects it; choosing the shell manually leaves that
example visible. On Introduction the shell remains inspectable. Hidden examples
retain their connections and breakpoints until reload or palette close.
Close updates the footer; no shortcut or persisted open preference is assigned.

The shell and example bundles resolve the tool's core imports to their own running
Gramlot, Data Bag and SourceHandler builder constructors, without another core.
Each registered frame announces readiness; the shell validates the sending window
and transfers a dedicated MessagePort. The agent in that frame owns the real Bags,
executes edits and evaluates breakpoints. The single palette displays passive Bag
copies through `InspectorConnection`; its private UI never enters the inspected
Source. The channel contract is in §040.

The gallery owns the connections: closing disconnects all agents; reloading a frame
replaces its connection. Frame Source disposal releases listeners and the agent.
Python, Node and direct-file serverless use these same gallery assets. No adapter
implementation, automatic core import or extra CSS URL is required.


<a id="gc-195-025"></a>

## 025 · Property editing and path breakpoints

Block ID: **GC-195-025**. Owner correction: constitution 11.61, 2026-10-14.

The selected node's editor sits below the tree. Its fields and draft live in Source
and the inspector's own Data Bag; named Logic applies edits through `setValue` and
`setAttr`. Leaving a row or pressing Enter validates the draft before writing.
Escape reloads the snapshot. Existing property names and types are fixed; only new
attributes expose a name and type field. The + button adds a row; the trash icon
removes a scalar attribute. There are no Apply/Revert form buttons.
A changed/removed node blocks stale drafts. Unedited values retain their identity.
There is no multi-operation transaction: a runtime error during application is
reported, and Escape reloads any already accepted changes.

The scalar conversion implementation lives in core `js/src/editor-values.js`,
shared with the Visual Editor's More attributes tab. The optional inspector
imports that implementation without changing its editing contract.

Editable scalar types are string, finite number, safe integer, boolean, null and
Date values (native date/time/datetime inputs interpreted in UTC). A second
Backspace in an empty cell sets null; in a boolean cell Backspace sets null.
The current editor does not edit Decimal or other object types, arrays, Bag branches,
resolver-backed values or `_meta`. Unsupported scalar/object values are read-only;
Bag value rows and `_meta` rows are omitted and their values preserved. It can add
and remove scalar attributes, preserving null attributes and schema metadata.
Typing an invalid value never silently coerces it or writes another valid draft cell.

For local targets, breakpoint configuration lives in the tool's Data Bag; connected targets use the owning agent (§040). An exact Data or Source path
can pause (`debugger`) or log (`console`) on value/attribute changes, insertion or
deletion. Checks run synchronously in the target Bag subscription, before queued UI
refreshes, retaining the writer on the debugger stack. Structural events use the
parent path plus each affected node label; Bag's documented null root-deletion path
means the empty parent path. The dot on a tree row opens that path’s breakpoint
dialog without changing selection. The left gutter shows a grey outlined circle on hover or keyboard focus when no breakpoint is set. Active breakpoints remain visible: red without a condition, yellow with a condition. The Properties
header counter opens a removable list, including paths whose node was deleted;
the selected path’s hit count appears above its grid.

Optional conditions receive `evt`, `node`, `value`, `oldvalue`, `attrs_diff`, `reason`
and `path`, matching DevTools. They are explicitly authored JavaScript expressions,
compiled in the inspected page's realm under its CSP. Compilation failure leaves
the previous configuration intact; evaluation errors are reported without aborting
the target write. With strict CSP, unconditional breakpoints and all editor features
remain available; blocked conditions are not bypassed or silently ignored.

For the local `.gramlot` API, closing or retargeting unsubscribes and clears breakpoints. Connected targets follow §040: selector changes retain page-specific breakpoints. Conditions, configuration and editor state are not persisted. Pausing needs the browser debugger; the palette
cannot provide resume, stepping or privileged browser APIs. No extension dependency
or general component framework is introduced. Coverage includes real Chromium
Debugger pause/resume with the writer frame present, and Chromium/WebKit editing,
console hits and strict-CSP condition rejection. WebKit does not qualify Safari.


<a id="gc-195-030"></a>

## 030 · Generic declaration and provisional tree

**Historical record:** the provisional tree and its original fixtures were replaced by the shared tree; current behavior and tests are described in §035.

Block ID: **GC-195-030**. Development work under constitution 11.62. The owner
accepted proceeding after the first-tree review with "ok" on 2026-10-14. The full
composition now replaces the previously rejected gallery palette; final owner
visual acceptance remains separate from implementation and verification.

`pane.webcomponent(code="gramlot-poc-tree")` is inert Python authoring. JavaScript
uses `pane.webcomponent({code: 'gramlot-poc-tree'})`. The node keeps its Source tag
`webcomponent`; Python/JS static rendering and browser rendering emit the custom
element named by `code`, consume `code`, and retain ordinary child Source and
scalar-attribute binding. Code is required and literal, never a pointer/expression.
The implementation validates custom-element names, including rejecting reserved
names, before emitting markup. The browser module is explicitly registered by its
consumer; no name-to-module lookup or automatic import is provided.

The native HTML child catalogue cannot list application-defined elements.
`webcomponent` is exempt from that catalogue through the builder's dialect
containment extension; other native HTML containment checks remain in force.
Placement of a custom element is the author's responsibility. This is not a
static Builder `component` expansion and does not set its `_meta.component` flag.

The provisional implementation is confined to `tools/poc/` and imports Bag from the
consumer's `@gramlot/gramlot`. The first tree contract is:

- `storeBag`: the actual Bag or null, assigned explicitly by tool JavaScript.
  Replacing it clears selection/expansion and moves the subscription.
- `selectedPath`: relative Bag path or null. Click/keyboard selection dispatches
  `change`, with `{path, node}`; named Logic receives it via `connect_onchange`.
  Removing the selected path clears it and notifies the consumer.
- `rowActions`: PoC `{id, label, icon}` declarations, with optional `activePaths` and `conditionalPaths`,
  emitting `tree-action` with `{action, path, node}`. Named Logic opens the
  breakpoint dialog for that path; active-path metadata survives refreshes and keeps the indicator visible; conditional paths use yellow.
- Rows display node labels only. Open branches and selection survive updates. Bag event bursts are rendered once per microtask; disconnect cancels a queued redraw.
  Resolver values are inspected without running them. Cyclic Bags are rejected.
- Disconnect releases all Bag event subscriptions with `unsubscribe(id, {any:true})`;
  reconnect restores one subscription. Instances do not share selection or stores.

This transfers only the inspector subset of the PoC tree/CSS, excluding database
relations, navigation, favorites, resolver loading, WidgetLabel and the PoC
Application, renderer and registry. It does not add generic object-property binding.
See [PORT-0006](../../ports/PORT-0006-inspector-components/README.md).

The proof is `tools/poc/tree-fixture.py` plus the browser fixture in
`tools/gramlot-tools-inspector/tests/poc-tree-browser.mjs`. Its surrounding tabs and
path display are a test fixture, not the completed inspector. Run the tool's
`npm test`, then `node tests/poc-tree-browser.mjs` from its directory. The build
emits a separate tree fixture artifact; the optional inspector entry bundles the
four provisional components and leaves the core external.

<a id="gc-195-035"></a>

## 035 · Completed composition and replacement boundary

Block ID: **GC-195-035**.

The inspector uses the shared `borderContainer`, `tabContainer` and `tree` components. For local inspection, the tree observes the original Bag through its Source node without copying or reparenting it. A remote page supplies its existing bridge snapshot because its Bag lives in another execution context. Disabling lazy resolution avoids invoking target resolvers. Selection, Source drag/drop and breakpoint indicators remain available for local and remote targets.

`floatingPane` provides the shared window shell. Its `docked` parameter presents the same mounted Source inline, hides window controls and retains the floating geometry and contents when undocked. Pointer and keyboard movement, resizing, collapse and close use the shared window behavior. The embedded DevTools panel uses the same docked window.

The properties grid, breakpoint dialogs/list and path footer remain Source and
named Logic in `gramlot-tools-inspector`; they do not introduce another generic
component. Cell edits preserve focus when moving between existing rows. Existing
scalar coverage is retained; Decimal/object editing is still outside this tool’s
implemented contract, so this is not a claim of complete DevTools API parity.

The shared components replace the provisional inspector-specific implementations. Qualification is recorded in
GC-070 §780 and PORT-0006. Branded Safari qualification and final owner visual
acceptance are distinct from the tested WebKit engine and implementation checks.
No package release, deployment, dependency-source change or Chrome extension change
is part of this work.

<a id="gc-195-040"></a>

## 040 · Explicit page connection

Block ID: **GC-195-040**. Owner confirmation, 2026-10-14:
"Sì, palette unica e collegamento completo" (constitution 11.62 extension).

`attachInspectorAgent(gramlot, port)` binds one live instance to an explicitly
transferred MessagePort. `new InspectorConnection(port)` exposes passive `data`
and `source` Bag copies, connection state, errors and breakpoint records.
The palette's `targets` accepts unique `{id, title, connection}` records;
`selectedTarget` chooses an offered id. The existing `.gramlot` local API remains
for an explicitly supplied same-realm instance. There is no automatic frame discovery.

Snapshots read cached values only and omit `_meta`. Supported scalar values use
TYTX inside the descriptor protocol to preserve types across realms. Bag branches
are structural descriptors; unsupported objects are read-only display descriptors,
never editable substitutes. The copies are not renderer Source input. Stable agent
node identities preserve panel selection across ordinary updates.

An edit carries the node identity, revision and only the changed scalar value or
attribute patches. The agent checks identity/revision and validates all patches
before writing through the real node. Unedited objects, Dates, null attributes and
schema metadata retain their original identity. Replies acknowledge real writes;
there is no optimistic mutation of the inspected page. Concurrent changes reject
a stale draft. Runtime errors during application are reported, not rolled back.

Breakpoint configuration and synchronous checks live in the owning page's agent.
Conditions compile under that page's CSP, and debugger pauses retain the actual
writer stack. Switching the selector does not move or clear another page's
breakpoints. Closing the gallery palette or reloading the target releases them.
Snapshots/commands travel only over the explicitly transferred ports, including
opaque-origin file previews; window messages are limited to readiness/connection
and checked against the registered frame's WindowProxy.

Qualification includes a core-only opaque-origin iframe fixture, typed snapshots,
revision conflicts, metadata/identity preservation, agent disposal, Data/Source
editing, target CSP and synchronous writer-stack checks. Integrated gallery
results are recorded in GC-070; core tests do not depend on gallery repositories.


<a id="gc-195-045"></a>

## 045 · CSS variable trial

Block ID: **GC-195-045**. Approved by "proviamo", constitution 11.73.

**Styles** edits existing document-root `--gramlot-*` variables, grouped by
colours, typography, spacing, dimensions, effects and other values. CSS text
applies on Enter/change; hexadecimal RGB pickers use the existing colour
control's change event. Compact rows align four columns: name, value,
colour picker, reset. Truncated names retain full-name tooltips; computed values
appear in value-field tooltips separately from entered expressions.
Escape reloads drafts; **Refresh** rereads external theme/stylesheet changes.
No polling or arbitrary rule inspection.

`InspectorStyles` owns one temporary `:root` stylesheet per local tool or agent.
Individual reset removes a declaration; **Reset all** removes the sheet and
reveals the current cascade. Application Source, inline styles and files remain
untouched. Independent sheets support multiple sessions. Overrides use
`!important`, subject to the cascade (inline important/descendant rules can win).
CSS syntax validity does not imply a valid value for every consuming property.
Blocked preview stylesheets report an error.

Local close/retarget removes previews. Connected previews survive target selection
until their agent connection closes or the page exits. Commands `styles`,
`setStyle`, `resetStyle`, `resetStyles` use the existing explicit MessagePort;
no live DOM crosses it. Replies carry current values; old-target replies and
unrelated field acknowledgements cannot overwrite the current draft.

Only root variables: element styling, general CSS, theme switching and
persistence are deferred. Owner visual acceptance remains pending. GC-070 §945
records checks. From the repository root, build the tool then run
`node tools/gramlot-tools-inspector/tests/styles-browser.mjs --serve` for the local
Source fixture; stop its server after use.

**Download CSS** saves `theme-overrides.css` with only the selected target's
applied overrides in a `:root` rule. CSS expressions and preview `!important`
priorities are preserved; computed defaults and unapplied drafts are excluded.
Load the file after the theme stylesheet. The existing cascade limitations apply.
The Source-declared download link uses an inspector-owned Blob URL; it is
unavailable without overrides or while a target operation is pending. Replacement,
reset, retarget and close revoke the previous URL. Local and connected targets
use their acknowledged snapshots; no new bridge command or endpoint is added.


<a id="gc-195-050"></a>
## 050 · Shared DevTools inspector

Block ID: **GC-195-050**.

Owner confirmation, 2026-10-15: "sì facciamo un unico inspector condiviso anche nei devtools"
(constitution 11.74). The optional component now also serves the Chrome extension.
Declaring `<gramlot-tools-inspector embedded>` renders the existing Data, Source,
Styles, property editor, breakpoint dialogs and CSS download in a panel without
palette dragging, resizing or closing controls. Source, Data and named Logic
remain the single UI implementation. The attribute is supplied before connection.

`@gramlot/gramlot/tools/inspector-agent` exports `attachInspectorAgent` separately,
without importing the runtime or a second Bag class. It uses the supplied page's
Bag constructor for scalar TYTX encoding and the renderer's document for CSS.
`tools/inspector` still exports the connection and agent for existing integrations.
Separately loaded agents use unique subscription IDs, so opening DevTools beside
an in-page connection cannot replace or unsubscribe the other inspector.

The extension owns `window.gramlot` discovery, visibility and Chrome routing.
It adapts that transport to native MessagePorts and gives the component an
explicit `InspectorConnection`. Revisions, read-only descriptors, scalar edits,
breakpoints, CSS preview and download keep the shared connection contract (§040).
Snapshots preserve sibling order and surviving node identity. The extension has
removed its vendored PoC inspector and Source subtype codec; `_meta` remains
omitted, and Source copies are passive descriptors rather than exact wire clones.

A selected extension frame has one connection. Switching frame or closing
DevTools releases its previews and subscriptions. Successful breakpoint settings
are retained by the Chrome host and reapplied on reconnect, preserving its existing
behavior. The core does not import or depend on the extension. This development
change does not publish a package or replace a released extension archive.


<a id="gc-195-055"></a>
## 055 · Source structure and edit history

Block ID: **GC-195-055**. Owner authorization: constitution, Source inspector
structural editing, 2026-10-18.

Source rows expose **+** and **−** on hover/focus (always available on touch).
**+** opens a Source-authored dialog: type an HTML tag or select an installed
widget/container. The catalog comes from the selected node's actual Builder
schema; commands use its validation and metadata. Data elements and subbuilder
declarations are not offered. An empty element is created as a child and selected;
its attributes/value can then be edited in Properties. Adding children to scalar
Source preserves its leading text through the existing Builder promotion contract.
**−** removes the entire selected branch; the page root cannot be removed or moved.

Drag a Source row onto another row's middle to make it a child, or its top/bottom
edge to place it before/after that row. An outline or insertion line shows the drop.
Self/descendant moves, incompatible Builder grammars, duplicate sibling labels and
invalid grammar nesting are rejected. The Data tree has no structural actions.
The provisional tree emits `tree-drop`; named inspector Logic submits the command.
It does not construct application DOM or maintain an alternate Source representation.

**Undo / Redo** cover inspector Source/Data scalar values and attributes, child
insertion, complete subtree removal and movement. A completed drag is one entry.
Ctrl/Cmd-Z, Shift-Ctrl/Cmd-Z and Ctrl/Cmd-Y work when focus is outside an editable
field; native text undo remains available within fields. A new effective edit clears
Redo. No-op edits do not consume history. Restoring a branch restores its Source
attributes, binding expressions, nested content and position through public Bag APIs.
Same-parent movement uses `Bag.move`; reparenting uses removal/insertion and may
recreate rendered components. Business Data is retained, but controller, network or
other application side effects are not undone. This is not a general transaction API.

History belongs to the inspected target: locally it clears on close/retarget; with
MessagePort targets it survives target switching until that connection closes.
A conflicting external edit blocks Undo/Redo and reports an error instead of
replacing application changes. Structural entries conservatively check the entire
Source; ordinary edits check the edited node. Errors after a committed Bag change
retain a recoverable entry where the public mutation contract permits it. Breakpoint
configuration and the separate Styles preview/reset lifecycle are outside this
Source/Data edit journal. Reloading the application discards the journal; no Python
source file or server-side definition is saved by editing the live Source.

Qualification uses `tests/history.test.mjs`, `tests/inspector-bridge.test.mjs` and
`tests/structure-browser.mjs` under the inspector tool. The browser fixture covers
local and connected targets, native drag, HTML/widget/container insertion, deletion,
attribute edits, restored bindings and conflict handling. See GC-070 for actual runs;
Playwright WebKit is not a branded Safari qualification.


<a id="gc-195-060"></a>

## 060 · Copies kept by dataBinder; one mode — 2026-11-08

Block ID: **GC-195-060**. Plan symbolic-references p6; owner 2026-11-08: "potrei
fare il bind anche sul client con altra istanza attraverso post messages?", then
"ok"; one mode: "non so se vale la pena di avere doppia modalità", then "concordo".
This block supersedes the passive `data`/`source` copies of `InspectorConnection`
(§040) and, in the earlier blocks, the local tree observing the original Bag and the
separate local history, styles and breakpoint paths.

- The agent keeps a projection Bag of the inspected Data and Source (same labels
  and order; scalar values and attributes as they are; other values as read-only
  display strings; `_meta` omitted) and serves it with `MessagePortStore` on the
  port. Only differences travel, as TYTX text.
- Each projection node carries the reserved attribute `_inspector`: agent identity
  `id`, `revision`, `readonly`, `readonlyAttrs`, `parameterEnums`. The property
  editor omits it as it omits `_meta`; an edit of `_inspector` is refused.
- The palette's own Data holds the copies at `target.data` and `target.source`,
  kept by two `dataBinder` nodes on the connection `target`; the trees use those
  storepaths. `InspectorConnection` holds no Bag: it carries commands, replies,
  breakpoint records and history labels, and shares its port with the palette's
  `target` connection (`InspectorConnection.port`).
- A local target (`inspector.gramlot = instance`) runs the same path on a
  `MessageChannel`: `attachInspectorAgent(instance, port1)` and
  `new InspectorConnection(port2)`. Edits, Undo/Redo, Styles and breakpoints are
  commands in both cases. A command reply follows the projection changes it caused
  on the same port. A draft applied while another edit travels is applied again
  after the reply.
- Edit commands carry typed values (`set: [[name, value]]`, `value`); the scalar
  check stays in the agent. `encodeScalar` is removed.
