# 520 · Gramlot XML Recipe

Document ID **GC-520**. Implementation plan requested on 2026-11-26. [Compact plan](../../docs_llm/future/520-gramlot-xml-recipe.md).

<a id="gc-520-005"></a>

## 005 · One screen from two producers

A Python page builds a customer panel in `main(self, root)`. A Rust application writes the same panel as XML and displays it in its Tauri WebView. Both should produce the same typed JavaScript Source tree and run with the same Gramlot Data, bindings, stores and renderer. A producer in another language needs only an XML writer and the schema for the chosen collections.

The owner requested “dalla main o da Rust fino alla stessa SourceBag in JS, con l’XSD per le collezioni scelte”, including Labelbox, widgets, containers, tree and grid. The owner also requested the attribute pointer below, minimal dedicated code, and consideration of changes in Bag (Python and JS) or TYTX where they would supply a useful shared capability. The suggested filename is `customer.grmt.xml`. The JS XML reader and the Rust main and remote Source example are implemented. The collection-specific XSD remains a proposal.

The following fragment goes inside `<gramlot><main>…</main></gramlot>` and describes one reusable panel. Its surrounding Data supplies the customer name, an attribute named `xyz` on the node at `.aa.bb`, a document tree and rows with a `name` field.

```xml
<groupBox datapath=".customer" title="Customer">
  <textbox lbl="Name" value="^.name"/>
  <div color='^.aa.bb?xyz'>Documents</div>
  <tree storepath=".documents"/>
  <grid storepath=".rows" rowMode="values">
    <struct>
      <column field="name" name="Name"/>
    </struct>
  </grid>
</groupBox>
```

The field writes edits to the contextual Data path. Changing only the Data attribute `xyz` changes the color. Both collections read their own resident Data Bags. Mounting the same composition under a second parent datapath gives the second customer an independent name, color and stores. [Pointer semantics](../public/097-data-binding.md#gc-095-040) · [Grid structure](../public/445-grid.md#gc-445-390).

<a id="gc-520-010"></a>

## 010 · Reuse and ownership

| Existing path | How to use it and what remains to establish |
| --- | --- |
| Gramlot server and Builder | Today a Source request calls `main` with the Builder root. The server serializes the resulting authorized Source. Propose choosing XML at that serialization boundary. Compare against the same authorized TYTX result, including a child removed by authorization. |
| TYTX scalars and XML | A local JS probe decoded `x="34::L"` as the integer 34 and preserved the attribute pointer verbatim. Reuse TYTX for typed literals. The existing Builder transport with `transport: 'xml'` also round-tripped the panel built through the JS Builder, preserving its concrete class and canonical TYTX serialization. Its XML contained encoded rows inside `tytx_root`. A file written by Rust should express the panel as ordinary element names as shown above. |
| Bag Python/JS and the Builder | Evaluate their current XML read/write paths against the same fixture before choosing the smallest integration. Bag already traverses ordered nodes. The Builder owns authoring names, structural tags, node labels, grammar validation and concrete Source subclasses. Keep these responsibilities there. A loss common to both Bag implementations belongs in their owning projects; a scalar encoding discrepancy belongs in TYTX. Record a reproducer before proposing an upstream change. |
| JS lifecycle | The existing Source entry accepts a `GramlotBuilderBag`, binds it to the runtime Builder and activates it. Hand it the completed tree with real `GramlotBuilderBagNode` instances. Keep projection, pointer subscriptions, control writeback and disposal on this path. [Embedded Source](../public/090-classes-and-hosts.md) · [Source lifecycle test](../../js/tests/embedded-source.test.js). |
| Collection tooling | Use the effective Builder grammar, prepared collection descriptors and declared dependencies. Python Builders already supplies an XSD 1.0 builder for emitting schemas. Evaluate it for schema output; the Gramlot-specific work is the mapping from the effective grammar to the recipe vocabulary. [Collection preparation](../public/340-components-and-collections-guide.md). |

<a id="gc-520-015"></a>

## 015 · Implementation sequence and exit criteria

1. **Establish the reference and settle the wire contract.** Start with the panel above authored in Python and inspect the actual Source after authorization. Record the public XML spelling for authoring names, node labels, repeated siblings and order, scalar node contents, empty branches, whitespace, null and empty text. Exercise `x="34"` and `x="34::L"`, a Boolean, a date and a pointer. Place all top-level Source nodes inside the document’s direct `main` section. Decide which Data Bag values can travel inside the recipe. Approve the limits before advertising serializer coverage. The reference includes a fixture with resident Data so Source and Data identities are tested separately.
2. **Prove the smallest shared codec.** Run the reference through the installed TYTX, Bag XML and Builder operations in Python and JS. Inspect the decoded classes and compare structural tags, node labels, typed attributes, scalar values and child order. Include repeated widget and column tags and a nested branch containing one child. Compare the generic XML traversal with the grammar-driven approach already used by the Python XSD reader. Check whether reusing a traversal with a Builder-owned node factory suffices before introducing any new shared API. Select one lossless route. If a library needs a generic extension, specify the failing fixture and its owning repository, then use the same corpus on both language implementations. Check proposal and public names against the constitution and GC-225 before coding.
3. **Connect both producers to the existing JS mount.** Make the host explicitly select the Source format returned for `main`, retaining the current TYTX default and server authorization. Read the proposed `.grmt.xml` asset as text through the host's normal asset mechanism. XML from either source goes through the same JS decoder and existing mount. Verify malformed XML, an unavailable component and an invalid child fail before partial mount. Test Source and Data updates and cleanup through the ordinary runtime. Keep any host/RPC or PageStore work separate from local Data stores.
4. **Generate the XSD for a chosen collection set.** Resolve the transitive dependencies once and use that result for grammar, schema and available components. The worked selection is `layout` and `grid`; `grid` declares `inputs`, which declares `tree`. Labelbox is a shared capability on eligible components. Include inherited parameters, `lbl_*` and `box_*` where supported, child rules for containers and grid structure, pointers and lexical TYTX types. A suffixed integer cannot be described by bare `xs:integer`. Keep dynamic binding resolution in the runtime and document any grammar constraints that XSD cannot express exactly. Generate at least two selections, validate positive and negative recipes, compare accepted vocabulary with the Builder, and check regeneration for drift. Evaluate JS asset size separately from vocabulary selection because the standard runtime already bundles collections.
5. **Qualify Rust/Tauri with the same fixtures.** Generate the panel from application code in the Rust main handler. Package the runtime, selected collection assets and XSD locally. Run an offline WebView test alongside the existing TYTX and proposed XML outputs of `main`. Compare the JS Source tree and observable results below. Keep the Rust producer in the integration or example destination agreed by the owner. Core qualification uses its own fixtures and has no Tauri dependency.

<a id="gc-520-020"></a>

## 020 · Acceptance and next decision

| Case | Expected observation across all three inputs |
| --- | --- |
| Labelbox and widgets | The textbox has its label and accessible name. A committed edit updates Data and a second bound field. A separate checkbox fixture exercises typed Boolean state and writeback. |
| Container | A layout container owns the relative datapath. Two copies under distinct parent branches edit independently. Preserve child order and layout parameters. |
| Value and attribute pointers | Keep `^.name` and `^.aa.bb?xyz` verbatim in Source. Change only `xyz` and observe the color update. Change the color in one instance and check the other instance. |
| Tree | Populate the local Bag, select an item with the normal selection binding and change a Data node. Compare selection and visible updates. |
| Grid | Render repeated inline columns and resident rows with explicit `rowMode`. Update a row in Data and compare rendered cell values. Check the existing `structpath` alternative separately. |
| Format boundaries | Identical authorized trees and typed values across producers; informative errors for malformed or out-of-profile inputs; no leaked subscriptions after disposal. |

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

A host that serves a recipe needs two pieces of documentation: what to send when the WebView opens the page, and what to return when the runtime requests main. Use the existing [page-opening contract](../public/090-classes-and-hosts.md) as the reference.

1. **Open the page.** The host returns HTML containing the mount element, the runtime import map and the bootstrap module. Use the existing page ID, mount ID, RPC and close URLs, and configured resource descriptors. The module imports `PageBootstrap` from the runtime and calls `await new PageBootstrap({config, resources}).run()`. A guide for Rust should show a complete HTML response with local asset URLs.
2. **Prepare the resources.** PageBootstrap loads styles and Logic modules, registers collections and named Logic, then starts the page. The application supplies its resource descriptors when producing the HTML. It can use the same configuration when generating the recipe in main. This timing matters: a JS file defining `prepara` has to be available when the startup formula runs. A generated main needs its resource list available at page opening too. The XML vocabulary for declaring resources remains open.
3. **Serve main.** Today the runtime calls `callEnvelope('source', 'main')` and passes the returned `value` and initial `data` to the Source mount. The proposed hosted XML example should keep this envelope, put the recipe XML in its Source value, identify the format explicitly and decode only the children of the document's direct `main` into Source. Retain the usual initial Data and authorization path. The Rust fixture below exercises this format end to end. [Runtime request](../../js/src/gramlot.js) · [Resource loading](../../js/src/bootstrap.js).

Acceptance for the guide: open the HTML from a Rust host, observe one main request, and verify that avvio's existing Logic runs once and the bound div displays its result. Include the observed request and response along with the HTML. See the Rust/Chromium observation below for current coverage.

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
