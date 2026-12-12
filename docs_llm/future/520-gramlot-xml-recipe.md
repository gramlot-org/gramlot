# 520 · Gramlot XML Recipe

Document ID **GC-520**. Requested 2026-11-26. [Full implementation plan](../../docs/future/520-gramlot-xml-recipe.md).

<a id="gc-520-005"></a>

## 005 · Outcome and scope

The owner requests XML from `main` or Rust, the same typed JS SourceBag and an XSD for selected collections. Target Labelbox, widgets, containers, tree and grid, with `color='^.aa.bb?xyz'` explicitly requested. Minimize dedicated code. The owner suggests `.grmt.xml` and allows considering Bag Python/JS and TYTX changes when a shared capability belongs there. Proposed example: a `groupBox` under `.customer`, a labeled textbox bound to `^.name`, a colored div, a tree at `.documents` and a grid at `.rows` with explicit `rowMode` and inline columns. The host supplies resident Data.

<a id="gc-520-010"></a>

## 010 · Verified responsibilities

Python/JS page methods build into the root. Server Source serialization applies authorization. JS accepts a concrete GramlotBuilderBag and performs the existing builder association, activation and mount. Preserve real GramlotBuilderBagNode children. A JS probe verified scalar decoding of `34::L`, literal pointer preservation and an existing XML transport round-trip of the JS Builder panel with equal class and canonical TYTX. That transport emitted encoded rows inside `tytx_root`. Readable XML element syntax needs its own equivalence check.

Use TYTX for scalars, Bag for generic ordered-tree XML concerns, the Builder for grammar, tags, labels and Source construction, and Gramlot for runtime behavior. Inspect the existing XML readers and writers first. Record a failing fixture for any generic upstream change, keep Python and JS in parity, and review public API names in GC-225. Generate schema output from the selected grammar and descriptors; evaluate Python Builders' existing XSD 1.0 builder.

<a id="gc-520-015"></a>

## 015 · Deliverables and gates

1. Golden authorized Python Source and resident Data. Use `gramlot/main` for multiple roots. Settle label/tag distinction, repeated siblings, scalar content, empties, whitespace, nulls, typed values and embedded Data scope. Compare text `34`, integer `34::L`, Boolean, date and pointer.
2. Probe TYTX, Bag and Builder in both languages on that corpus. Compare Bag traversal with the Python XSD reader’s grammar-driven approach and assess a Builder-owned node factory. Select the smallest lossless path, including one-child branches, repeated tags and explicit labels. Review constitutional scope and naming before implementation.
3. Propose explicit selection of XML for `main`, retaining default TYTX and authorization. Route host-loaded XML asset text and XML responses through the same JS reader, then the existing Source mount. Reject invalid input before effects. Preserve disposal and keep local stores independent of host/PageStore services.
4. Generate XSD and resolve the same collection closure for Builder and components. `layout` plus `grid` brings `inputs` and `tree`. Labelbox is shared. Cover inherited parameters, supported label/box families, children, TYTX lexical types and pointers. Compare two selections, test rejected recipes and schema freshness, document XSD expressiveness limits. Measure payload separately from schema selection.
5. Rust generates XML on request from application code. Offline Tauri consumes this response with its local assets. Compare `main` TYTX, `main` XML and Rust XML against the same JS Source and observable results. Keep Tauri outside core dependencies and agree the integration destination.

<a id="gc-520-020"></a>

## 020 · Acceptance and pending decisions

Check structural tags, node labels, concrete classes, typed attributes and values, order and authorization filtering. Verify accessible Labelbox captions, textbox and checkbox writeback, isolated container datapaths, attribute-only `xyz` updates, tree selection/store updates, grid columns/row changes and an independent `structpath` case. Malformed XML, unavailable components and invalid children must leave no partial mount. Verify cleanup of subscriptions.

The XSD projection and mapping of further Source-only metadata remain open.

<a id="gc-520-025"></a>

## 025 · Avvio Source and initial Data

The [Python page](../../js/tests/fixtures/logic/avvio.py) authors the bound div,
the initialization formula and a dataSetter. The [XML recipe](../../js/tests/fixtures/logic/avvio.grmt.xml)
declares the same div and formula in `main` and initializes `base` with
`<data><base>ok</base></data>`. The [comparison](../../js/tests/fixtures/logic/verify-avvio-xml.mjs)
checks ordered Source, labels, attributes and the corresponding initial value.

```sh
node js/tests/fixtures/logic/verify-avvio-xml.mjs .venv/bin/python
```

The bootstrap supplies the Logic and collection resources. Generating the
collection-specific XSD remains open.

<a id="gc-520-030"></a>

## 030 · Host guide for the bootstrap HTML and main response

Planned Rust host guide: include complete local bootstrap HTML with mount element, runtime import map and `PageBootstrap({config, resources})` startup, plus the observed main request/response. Follow the existing [opening contract](../public/090-classes-and-hosts.md). Resolve any future document-level resource declarations before producing the shell; CSS, collections and named Logic are prepared before startup. The existing JS runtime calls `callEnvelope('source', 'main')` and mounts `value` with initial `data`. Proposal: carry explicitly identified recipe XML in the authorized Source value and decode the direct main's children through the normal mount. The XML resource vocabulary remains open. Acceptance: one main request, avvio Logic runs once and the bound div shows the result. The Rust/Chromium fixture below records the verified steps and the remaining integration gap.

<a id="gc-520-035"></a>

## 035 · Avvio served by Rust

On every main request the [Rust handler](../../js/tests/fixtures/logic/avvio-host/src/main.rs) calls `source_recipe("main")`. This function builds the document from the developer's declarations with an XML writer. An application can use its own data, templates or another generator to produce the same document contract. The [.grmt.xml sample](../../js/tests/fixtures/logic/avvio.grmt.xml) is the expected output used for comparison. The host uses the same Logic URL for the [bootstrap template](../../js/tests/fixtures/logic/avvio-host/bootstrap.html) and the generated `resources/js` declaration, so the [Logic module](../../js/tests/fixtures/logic/avvio-logic.js) is available before the formula runs. This fixture uses the root Logic group and local assets. Its fixed page ID identifies the single fixture. The resource syntax is illustrative. The JS reader accepts the explicit response discriminator `sourceFormat="xml"`.

The [HTTP exchange](../../js/tests/fixtures/logic/avvio-host/exchange.http) includes the HTML Rust served and both unmodified request/response pairs, for `main` and `details`. Rust echoes the request ID, identifies the Source with `sourceFormat="xml"` and returns the complete XML text in `value`. The recipe initializes `base` to `ok` in its direct `data` section. The envelope carries no additional Data.

Run from the repository root with a built browser runtime:

```sh
cargo run --manifest-path js/tests/fixtures/logic/avvio-host/Cargo.toml -- js/dist/gramlot.js
```

Open the printed loopback URL. Chromium received the original Rust XML, mounted it directly, and showed `ok: init`. A second Source call to `details` returned a document with the same envelope and a bound span in its main section. The span replaced the requesting node's contents and followed a subsequent Data write. Both exchanges used the production reader. The [Tauri check with the VisualEditor export](525-tauri-gramlot.md#gc-525-015) also passed for main and details on macOS.

<a id="gc-520-040"></a>

## 040 · Language-independent host contract

Owner clarification, 2026-11-26: the host generates the XML from application code using any suitable technique. The browser contract applies equally to Rust and other languages. The proposed Gramlot server integration example should demonstrate these exchanges against the same browser library:

| Request | Host responsibility | Browser conformance check |
| --- | --- | --- |
| Open page | Serve bootstrap HTML, resource URLs and the page configuration. | Load the declared Logic and start the page. |
| RPC `contentType=source`, `name=main` | Generate the page's recipe XML and return it in the matching response. | Decode to typed Source and mount once at the page root. |
| RPC `contentType=source`, named method | Dispatch the requested method with its parameters and generate the XML for the requested fragment. | Decode using the shared Source reader and apply to the requesting node using the existing remote Source lifecycle. Use the same direct main section as on page startup. |
| RPC `contentType=data`, named method | Execute the application's data method and return its typed value or protocol error, correlated to the request ID. | Verify data types, a successful call and an error through the normal RPC handler. |

Use the [server protocol](../internal/230-server-protocol.md) for envelope and lifecycle details. Other services depend on the capabilities the host offers. Avvio demonstrates main and the named Source method details. Data RPC coverage in the Rust example remains planned.

**Compound Source attributes (2026-11-27).** JSON objects and lists carry the TYTX suffix `::JS` in XML attributes, for example `addrow_defaults='{"description":"New item","quantity":1}::JS'`. The reader hydrates their nested values using TYTX. The VisualEditor exporter preserves their types when the recipe reopens.

**JS editor composers (2026-11-28).** A Rust page can write `pane.codeMirrorWithOptions(kw! { datapath: ".document", value: "^.draft" })` or `page.VisualEditor(kw! { height: "100dvh" })`. The corresponding XML elements accept attributes and have no child accessors. The JS reader expands them with the same composers used by JS pages. The VisualEditor page loads the shared `VisualEditorLogic` and registers the Rust `upload::SOURCE_IMPORT` target for native `.grmlt` files. XML documents open through the existing browser-side editor.
