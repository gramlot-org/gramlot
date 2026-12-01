# 199 · Legacy parity list

Document ID: **GC-199**. Date: **2026-11-08**.

[Concise counterpart](../../docs_llm/internal/199-legacy-parity-list.md).

<a id="gc-199-005"></a>

## 005 · Purpose and sources

Block ID: **GC-199-005**.

This list tracks legacy GenroPy runtime features and their state in Gramlot: ported,
decided and waiting, to evaluate, decided not to port. Legacy paths are relative to
`/Users/gporcari/Sviluppo/Genropy/genropy/gnrjs/gnr_d11/js/`. Gramlot paths are relative
to the repository root. Legacy behavior is the default when nothing decides otherwise
(legacy parity, owner 2026-11-07).

<a id="gc-199-010"></a>

## 010 · Ported

Block ID: **GC-199-010**.

| Feature | Legacy | Gramlot | Difference |
|---|---|---|---|
| `watch(watchId, conditionCb, action, delay)` / `unwatch(watchId)` on the Source node | `gnrdomsource.js:1930-1955`, same code in `genro.js:879-903` | `GramlotBuilderBagNode.watch` / `unwatch`, `js/src/builder/source.js` | The interval is tracked on the node's NodeBinding: the watches of a node stop when it closes. `action` may be null. No global `genro.watch` counterpart: no handler theme holds it |
| `fireNode(runKwargs)` on the Source node | `gnrdomsource.js:179` (`setDataNodeValue`) | `GramlotBuilderBagNode.fireNode`, `js/src/builder/source.js`; trigger kind `fireNode` read by `Provider.invoke`, `js/src/binding/providers.js` | Runs the node's provider now, `runKwargs` merged over the arguments. No provider is an error; a node without an open NodeBinding runs nothing. `_delay` does not apply to this call |
| `FIRE_AFTER` cancels the pending fire of the same path | `genro.js:1216-1226` (`pendingCallAfter`) | `GramlotBuilderBagNode.FIRE_AFTER`, `js/src/builder/source.js`; registry `BindingRuntime.fireAfter`, `js/src/binding/runtime.js` | Keyed by absolute Data path, one registry per page, so two nodes on the same path collapse. Node-close cancellation, the returned cancel function and the 10 ms default are kept. The runtime disposal cancels the pending fires |
| `objectExtract(obj, keys, dontpop, dontslice)` attribute families | `gnrlang.js:709` | `objectExtract(obj, keys, {pop, slice})`, `js/src/object-extract.js`, exported by `@gramlot/gramlot`; Python `gramlot.object_extract`, `src/gramlot/object_extract.py` | Options object in place of the positional `dontpop`, `dontslice`; `pop` is a boolean (the legacy object of names kept in place is not ported). Used by `remote`, the validation rules and `frameGrid` |
| `_waitingMessage` of `remote` with the hider layer | `gnrdomsource.js:1820-1836`; `setHiderLayer` `:1398`; `genro_dom.js:1708` (`makeHiderLayer`) | `RemoteBinding`, `js/src/binding/remote.js`; style `.gramlot-waiting-layer` in `themes/gramlot-base/theme.css` | A DOM layer over the element, not a Source child; shown at once, not after a visibility watch; `aria-busy` on the element; a static element is positioned while the layer stays; no shift-double-click removal |
| `sendInheritedAttributes` of `remote` | `gnrdomsource.js:1816`; server `gnrpy/gnr/web/gnrwebpage.py:2784` (`newSourceRoot`), `gnrpy/gnr/core/gnrstructures.py:46` (`root_wrapper`) | `RemoteBinding`, `js/src/binding/remote.js`; `GramlotServer` in `src/gramlot/server/gramlot_server.py` and `js/src/server/gramlot-server.js` | The attributes go on the `_root_` node of the Source builder, the place of the legacy `root_wrapper`; the method does not receive `_inheritedAttributes`. The adapters of gramlot-py-server and gramlot-js-server call these servers |

Owner decisions of 2026-11-08 on the rows above: no global `gramlot.watch`, added only when a use needs it; `fireNode` on a closed node stays silent, as an aborted request; the `FIRE_AFTER` default stays 10 ms, the delay of the legacy `FIRE_AFTER` macro (`gnrlang.js:1844`; `genro.fireAfter` used 1 ms).

<a id="gc-199-015"></a>

## 015 · Decided, waiting

Block ID: **GC-199-015**.

- **`_lazyBuild` / `_onLazyBuilt`.** Legacy: `gnrdomsource.js:1107-1117` (the build waits,
  with `watch`, until the node is visible), `gnrdomsource.js:1345-1359`
  (`lazyBuildFinalize` inserts the content and runs `_onLazyBuilt`). Gramlot builds all
  tab and stack panels: `js/src/components/selected-container.js:77`. The port is driven
  by visibility events, not by polling.
- **Dialog sizing: `windowRatio`, `parentRatio`, `fullScreen`, autoSize.** Legacy:
  `genro_widgets.js:1836-1880` (`mixin_adjustDialogSize`), resize through the window
  `onresize` connection at `genro_widgets.js:1973`. Gramlot: `js/src/components/windows.js:46-51`
  has `width`, `height` and `maximized` only.
- **Method passed by reference in `dataRpc`, `remote` and stores.** Legacy: `remote(method=...)` accepts a callable (`gnrpy/gnr/web/gnrwebstruct/base.py:870`). Gramlot: `dataRpc` and `remote` take the endpoint name as a string, and endpoints are marked `@endpoint` (`src/gramlot/page/base.py:37`). A bound `@endpoint` method is written as its name; anything else is an error at build time (owner 2026-11-07).
- **`node.nodeById(path)` on the Source node.** Legacy: `gnrdomsource.js:666`,
  `genro.js:2153-2190`. Forms `FORM`, `ANCHOR`, `<nodeId>`, `/<childpath>` and child steps,
  on the resolver of the symbolic paths. Decided 2026-11-08; after the symbolic paths branch.

<a id="gc-199-020"></a>

## 020 · To evaluate

Block ID: **GC-199-020**.

Legacy helpers used to build components: port if useful, or for compatibility. The classification is initial; the owner decides per item. Legacy Python paths start at `gnrpy/` under `/Users/gporcari/Sviluppo/Genropy/genropy/`. Behavior of the publish and subscribe family is in GC-196. Entries: 36 (9 exists, 14 partial, 10 missing, 3 superseded by Gramlot components). The decisions of 2026-11-08 are added at the end of the class cell.

- **Collection of page warnings, with a way to send them to the server.** Today the
  runtime writes warnings with `console.warn` (for example `js/src/builder/source.js`,
  `js/src/view/menu.js`) and errors to the `ErrorNotifications` panel. Raised by the
  owner on 2026-11-08; no decision.

| Helper | Legacy | What it does | Gramlot | Initial class |
|---|---|---|---|---|
| Composite widget class `gnr.widgets.gnrwdg` with `createContent(sourceNode, kwargs, children, subTagItems)` | `genro_components.js:2` (`_beforeCreation` :6, `createContent` call :41); `genro_src.js:585` (`stripData`) | A widget class builds its content out of other widgets in the Source tree; the node is then marked `_isComponentNode` and stripped of its own data. | `defineComponent`, `js/src/components/registry.js:20`; web component classes; `docs/public/340-components-and-collections-guide.md` §020 | superseded by Gramlot components (`defineComponent` plus a web component class) |
| `contentKwargs` / `defaultDatapath` / `onStructChild` hooks | `genro_components.js:87`, `:90`, `:79`; called from `gnrdomsource.js:2348` | Per-class hooks: filter the attributes given to `createContent`; give a new child a default `datapath`. | `parameters` and `presentationDefaults` of `defineComponent`, `registry.js:20`. No default-datapath hook found | partial |
| `subtags` / `popSubTagItems` | `genro_components.js:60`; `gnrdomsource.js:2307-2313` | A class declares sub-tags (`<maintag>_<sub>`); the matching children are popped and passed to `createContent`. | `subTags` of `defineComponent`, `js/src/components/registry.js:20` | exists |
| `gnrwdg_set<Attr>` and `gnrwdg_catch_<prefix>` handlers | `genro_components.js:14-27`; examples `:1777`, `:1782`, `:2025` | A dynamic (`^`) attribute of a composite node calls a handler method of the class instead of rebuilding the node. | none found: no `attributeChangedCallback` in `js/src/components`; no equivalent in `js/src/renderer` or `js/src/binding` | missing; decided 2026-11-08: superseded by `projectAttributes(attrs, adapt)`, not ported (GC-199-025) |
| `genro.src.onBuiltCall(cb, delay)` / `afterBuildCalls` | `genro_src.js:174`, `:134`, `:472-476`; users `genro_components.js:5298`, `:6764` | Queues a callback that runs once the current build ends, optionally after a delay. | none found as a call; the node-level case is the `_onBuilt` attribute (next row) | partial |
| `_onBuilt` / `_onStart` attributes | `genro_src.js:690-692` | Run the node's provider after the build, or on page start; a number is a delay. | `js/src/binding/installation.js:187`; `js/src/binding/runtime.js:268`, `:366` | exists |
| `subscribe_*` / `selfsubscribe_*` wiring | `gnrdomsource.js:1066-1086`; `genro_src.js:693-717`; component users `genro_components.js:866`, `:6573` | Prefixed attributes subscribe the node to topics; self topics are prefixed with the node id. | `js/src/renderer/attributes.js:17`; `publish`, `js/src/builder/source.js:384`; behavior in GC-196 | exists |
| `formsubscribe_*` | `gnrdomsource.js:1073`, `:1083`; `genro_src.js:695-710` | Subscribes to `form_<formId>_<name>`; resolved after the build, once the form handler is found. | rejected at declaration: `js/src/builder/gramlot-builder.js:30`; `src/gramlot/page/builder.py:26`; excluded in `docs/internal/365-review-0-3-16.md:84` | missing (explicit exclusion; the owner may reopen it) |
| `connect_*` event connections | `gnrdomsource.js:1067`, `connect` `:824` | Prefixed attributes connect a handler to a DOM or widget event of the node. | `connect_on` prefix, `js/src/renderer/attributes.js:17` | exists |
| `onCreated` and `gnrId` attributes | `gnrdomsource.js:1065`, `:1089-1098` | `onCreated` runs with the built widget and the attributes; `gnrId` registers the widget under a global id. | none found in `js/src`. `nodeId` exists (`js/src/builder/gramlot-builder.js:244`) | missing |
| `objectExtract(obj, 'prefix_*')` attribute families | `gnrlang.js:709`; 565 lines in `genro_components.js` use `objectExtract`, `objectPop` or `objectUpdate` | Splits the `prefix_*` attributes of a component into a sub-object (`remote_`, `tree_`, `grid_`, ...), popping them. | none found: `@genrojs/toolbox` (`js/node_modules/@genrojs/toolbox/js/src`) has no extract function; prefixes are handled one by one (`js/src/renderer/attributes.js:17`) | missing; ported 2026-11-08 (GC-199-010) |
| `childname` / `_childname` and `getChild(path)` | `gnrdomsource.js:2318`, `:2368`; Python `gnrpy/gnr/web/gnrwebstruct/base.py:227`, `:281` | Names a child; looks a descendant up by a `/` path whose steps may be `parent` or `#nodeId`. | `node_label` (`js/src/builder/source.js:246`) and a bag path (`getNode('center.grid')`, `source.js:255`) | partial; `getChild` covered by the symbolic paths branch; public `nodeById` decided (GC-199-015) |
| `nodeById(id)` with scope | `gnrdomsource.js:666`; `genro.js:2153-2190` | Scoped lookup: `id/child`, `/child`, `FORM`, `ANCHOR`, then the page index. | `js/src/builder/gramlot-builder.js:244`: global id map of the page, no scope forms | partial; decided 2026-11-08: public `node.nodeById(path)` (GC-199-015) |
| `wdgById` / `domById` | `gnrdomsource.js:669`, `:673` | The widget or DOM node of a node id. | `getDomNode`, `js/src/handlers/dom-handler.js:31`; there is no widget object | partial |
| `getInheritedAttributes` | `gnrbag.js:365`; users `gnrdomsource.js:777`, `:1817` | Attributes of the node merged over those of its ancestors; `stopInherite` on an ancestor cuts the climb. | `@genrojs/bag`, `js/node_modules/@genrojs/bag/src/bag-node.js:436`; `stopInherite` not found | exists |
| `attributeOwnerNode(name[, value])` | `gnrbag.js:396`; list form `'formId,_fakeform'` at `gnrdomsource.js:1260` | Nearest ancestor that has an attribute (or a given value of it). | `bag-node.js:554` in `@genrojs/bag`; used `js/src/components/grid-selection.js:79`. The comma list of names is not supported | partial |
| `absDatapath(path)` | `gnrdomsource.js:717` | Absolute Data path of a relative path, climbing the `datapath` attributes. | `js/src/builder/source.js:573` | exists |
| `symbolicDatapath`: `#id`, `#WORKSPACE`, `#ROW`, `#DATA`, `#*S`, alias paths | `gnrdomsource.js:682` | Resolves `#...` paths. | `_resolveSymbolicDatapath`, `js/src/builder/source.js:615`: `#id`, `#FORM`, `#ANCHOR`. The others are not found | partial; decided 2026-11-08: covered by the symbolic paths branch, aliases excluded |
| `getRelativeData` / `setRelativeData` | `gnrdomsource.js:544`, `:575` | Read or write Data at a path relative to the node. | `js/src/builder/source.js:442`, `:448` (options object instead of positional `fired, reason, delay`) | exists |
| `getAttributeFromDatasource` / `currentFromDatasource` / `evaluateOnNode` | `gnrdomsource.js:592`, `:604`, `:929` | Resolve the `^`/`=` pointers of one attribute, or of all the attributes of a node, to values. | `pathAttribute`, `js/src/builder/source.js:435`; `pointers()` `:390`. No call that evaluates all attributes of a node found | partial |
| `sourceNode._(tag, name, attrs, extrakw)` child creation | `gnrdomsource.js:2300` | Adds a child node; `remote`, `childname` and `content` are normalized. | `commandOnNode`, `js/src/builder/gramlot-builder.js:286`; the element methods of the builder | exists |
| `_class` merging | `genro_wdg.js:353`, `:450`, `:1821`; `gnrdomsource.js:989` | A component adds its own class to the one given by the caller (`widgetInCell`, `_appliedClass`). | `_class` is accepted and written as `class` (`js/src/binding/inline.js:154`, `js/src/renderer/attributes.js:42`). No merge helper found | partial |
| `genro.dom.addClass` / `setClass(node, cls, set)` | `genro_dom.js:255`, `:338` | Add, remove or toggle a CSS class on the DOM node of a source node. | none found in `js/src/handlers/dom-handler.js`; components use `classList` directly | missing |
| `remote` / `remoteBuilder` / `updateRemoteContent` | `gnrdomsource.js:1763`; `gnrdomsource.js:2324-2334` | A node whose content is built by a server call; `_waitingMessage`, `sendInheritedAttributes`, `_onRemote`, `_cachedRemote`. | `remote`, `js/src/builder/source.js:365`; `js/src/binding/remote.js:19`. `_waitingMessage` and `sendInheritedAttributes` not found | partial; decided 2026-11-08: `_waitingMessage` and `sendInheritedAttributes` ported (GC-199-010) |
| `setHiderLayer` / `genro.dom.makeHiderLayer` | `gnrdomsource.js:1398`; `genro_dom.js:1708` | Covers a node with a message layer until content is ready (used with `_waitingMessage`). | none found (no `hider` in `js/src`) | missing; ported 2026-11-08 as the `_waitingMessage` layer (GC-199-010) |
| `checkOnChildBuilding` / `onChildBuilding` | `gnrdomsource.js:1975`; `genro_components.js:7` | The handler of the parent is told when a child is built and may change it. | `childParameters` of `defineComponent`, `js/src/components/registry.js:20`; no build-time hook found | partial |
| `freeze` / `unfreeze` of a node | `gnrdomsource.js:39`, `:43` | Suspends rebuilding while `createContent` replaces the children. | not needed: a component builds its content in its class | superseded by Gramlot components |
| `getFormHandler` | `gnrdomsource.js:1373`; users `genro_widgets.js:1511`, `:1557`, `genro_components.js:3224` | The form object of the nearest ancestor with `formId` or `_fakeform`. | `formState`, `js/src/builder/source.js:217` (nearest `formId` or `form=true`) | partial |
| `getFrameNode(frameCode, side)` | `genro.js:2132`; `gnrdomsource.js:1363`; users `genro_components.js:4626`, `:6536` | The frame node of a `frameCode`, or its region (`center`, `top`, ...). | `frame`, `frameRegion`, `js/src/builder/source.js:239`, `:272`: from a window to its frame, not from a code | partial |
| `_anchor` and `#ANCHOR` | `gnrdomsource.js:1262`; `genro.js:2181` | Marks an ancestor as anchor of relative paths and lookups. | `js/src/binding/runtime.js:25`; `@genrojs/builders` `source-bag.js:166` | exists |
| `_workspace` and `#WORKSPACE` | `gnrdomsource.js:694`; users `genro_components.js:325`, `:330`, `genro_widgets.js:742` | A private Data area per component instance, under `gnr.workspace`. | none found | missing; decided 2026-11-08: covered by the symbolic paths branch |
| `getStringId()` of a node | `gnrbag.js:70`; users `genro_dom.js:1716`, `genro_widgets.js:893`, `:5903`, `:6374` | A stable id derived from the node's position, used to name generated frames and reasons. | none found (`js/src/random-id.js` is random, not derived from the node) | missing |
| `slot_*` helpers of `SlotBar` | `genro_components.js:6281` (class), `:6561` (`slot_count`), `:6567` (`slot_messageBox`) | Each slot name of a bar is built by a `slot_<name>` method of the class. | none found; `slotBar` is `da implementare` in `docs/internal/050-js-taxonomy-census.md:594`. Grid tools are registered as commands, `js/src/components/grid-tools.js:17` | missing |
| Python `struct_method` | `gnrpy/gnr/web/gnrwebstruct/base.py:40` (1739 uses in 392 files outside `worktrees/`) | Registers a function as a builder method of the structure. | `@source` / `@endpoint`, `src/gramlot/page/base.py:27`, `:37`, mark remote fragments and endpoints, not builder methods. Python extension is a component collection (`docs/public/340-components-and-collections-guide.md` §045) | superseded by Gramlot components (component collections) |
| Python `child()` extras: `fld`, `_tags`, `__forbidden__`, `attr_serverpath` | `gnrpy/gnr/web/gnrwebstruct/base.py:227-281` | Expands a database field, and marks children forbidden by user tags, table permission or preference. | none found for `fld`, `_tags`, `__forbidden__`; `serverpath` is excluded (`js/src/builder/gramlot-builder.js:29`) | missing |
| Data elements used by components: `dataFormula`, `dataController`, `dataRpc`, `dataRemote`, `dataScript`, `dataSelection`, `dataRecord`, `dataResource` | `gnrpy/gnr/web/gnrwebstruct/dojo11.py:87`, `:97`, `:103`, `:113`, `:349`, `:411`, `:425`, `:444` | Child nodes that compute, call or load Data. | `js/src/builder/binding.json:111` (`dataFormula`), `:193` (`dataController`), `:264` (`dataRpc`), `:351` (`dataRemote`), `:63` (`dataSetter`). `dataScript`, `dataSelection`, `dataRecord`, `dataResource` not in `binding.json` | partial |

<a id="gc-199-025"></a>

## 025 · Decided not to port

Block ID: **GC-199-025**.

- **`gnrwdg_set<Attr>` / `gnrwdg_catch_<prefix>`** (`genro_components.js:14-27`). A Gramlot
  component receives every changed attribute in `projectAttributes(attrs, adapt)` and
  updates without a rebuild, the result the legacy handlers gave (owner 2026-11-08).
- **Global `genro.watch`** (`genro.js:886`, one source use at `genro.js:690`). Only the node
  watch exists; a page-level watch is added when a use needs it (owner 2026-11-08).
