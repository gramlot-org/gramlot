# 199 · Legacy parity list

Document ID: **GC-199**. Date: **2026-11-07**.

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

<a id="gc-199-020"></a>

## 020 · To evaluate

Block ID: **GC-199-020**.

Legacy helpers used to build components: port if useful, or for compatibility. The list is empty.

<a id="gc-199-025"></a>

## 025 · Decided not to port

Block ID: **GC-199-025**.

The list is empty.
