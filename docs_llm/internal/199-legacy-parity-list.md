# 199 · Legacy parity list

Document ID: **GC-199**. Date: **2026-11-07**.

[Expanded counterpart](../../docs/internal/199-legacy-parity-list.md).

<a id="gc-199-005"></a>

## 005 · Purpose and sources

Block ID: **GC-199-005**.

Legacy GenroPy runtime features and their Gramlot state: ported, decided and waiting, to evaluate,
not ported. Legacy paths under `/Users/gporcari/Sviluppo/Genropy/genropy/gnrjs/gnr_d11/js/`; Gramlot paths
from the repository root. Default is legacy behavior (legacy parity, owner 2026-11-07).

<a id="gc-199-010"></a>

## 010 · Ported

Block ID: **GC-199-010**.

- `watch`/`unwatch` on the Source node: legacy `gnrdomsource.js:1930-1955` (same in `genro.js:879-903`);
  Gramlot `GramlotBuilderBagNode.watch`/`unwatch`, `js/src/builder/source.js`. Interval tracked on the
  NodeBinding, so a node's watches stop at its close; `action` may be null; no global counterpart.
- `fireNode(runKwargs)`: legacy `gnrdomsource.js:179`; Gramlot `GramlotBuilderBagNode.fireNode`
  (`source.js`), trigger kind `fireNode` in `Provider.invoke` (`js/src/binding/providers.js`). Provider runs
  now, `runKwargs` over its arguments; no provider is an error; no open binding runs nothing; `_delay` not applied.
- `FIRE_AFTER` same-path cancellation: legacy `genro.js:1216-1226` (`pendingCallAfter`); Gramlot
  `BindingRuntime.fireAfter` (`js/src/binding/runtime.js`), keyed by absolute Data path, one registry per
  page. Node-close cancellation, returned cancel function, 10 ms default kept; runtime disposal cancels pending fires.

<a id="gc-199-015"></a>

## 015 · Decided, waiting

Block ID: **GC-199-015**.

- `_lazyBuild`/`_onLazyBuilt`: legacy `gnrdomsource.js:1107-1117`, `1345-1359`; Gramlot builds all tab/stack
  panels (`js/src/components/selected-container.js:77`). Port driven by visibility events, not polling.
- Dialog `windowRatio`/`parentRatio`/`fullScreen`/autoSize: legacy `genro_widgets.js:1836-1880`, window
  `onresize` at `1973`; Gramlot `js/src/components/windows.js:46-51` has `width`, `height`, `maximized` only.

<a id="gc-199-020"></a>

## 020 · To evaluate

Block ID: **GC-199-020**.

Legacy helpers used to build components: port if useful or for compatibility. Empty.

<a id="gc-199-025"></a>

## 025 · Decided not to port

Block ID: **GC-199-025**.

Empty.
