# GC-525 · Integrate Gramlot into a Tauri desktop app

<a id="gc-525-005"></a>

## 005 · Start with the Rust host

Your first deliverable is a Tauri window that displays `ok: init` and loads a reactive fragment from Rust. Use the Gramlot development checkout containing `js/src/builder/xml-recipe.js`. Rust generates the XML from application code. Gramlot JS creates the SourceBag, renders it, and keeps its bindings connected to the page's Data Bag. A `.grmt.xml` file is useful as a reference for the expected output.

Use the existing single-page HTTP host for the first run. From the Gramlot checkout with the JS development dependencies and Rust toolchain installed:

```sh
npm --prefix js run build
cargo run --manifest-path js/tests/fixtures/logic/avvio-host/Cargo.toml -- js/dist/gramlot.js
```

1. Keep the process running. It binds to `127.0.0.1:0` and prints the URL with the assigned port. Open that URL in a browser to establish the baseline.
2. Open the **same URL** in the Tauri desktop WebView. All asset and RPC paths in the bootstrap resolve against that origin. For Tauri 2, the following fragment belongs in the app's setup hook. `app` is the hook argument and `host_url` is the listening host's full URL. Use a unique window label or adapt the application's existing window. [Tauri WebviewWindowBuilder](https://docs.rs/tauri/latest/tauri/webview/struct.WebviewWindowBuilder.html)

   ```rust
   let url = tauri::WebviewUrl::External(host_url.parse()?);
   tauri::WebviewWindowBuilder::new(app, "avvio", url).build()?;
   ```

3. When integrating into the desktop binary, let the Rust app own the listener and serve loop, open the window once the listener is ready, and stop the host on app exit. Package the built runtime and page Logic locally. Gramlot requests in this setup use HTTP and require no Tauri IPC commands.

The reference host has one fixed page ID, `avvio`. A multi-page host must associate its issued page IDs with their owners, handle close, and dispatch only methods the page exposes. The fixture implements startup and one named Source method. [Rust implementation](../../js/tests/fixtures/logic/avvio-host/src/main.rs) · [Server protocol](../public/101-server-protocol.md#gc-101-135)

<a id="gc-525-010"></a>

## 010 · Implement the exchange

| Browser request | Rust response |
| --- | --- |
| `GET /` | HTML with the mount element `gramlot-root` and a module importing `PageBootstrap` from `/gramlot.js`. |
| `GET /gramlot.js`, `GET /avvio-logic.js` | The runtime and the application ES module with JavaScript media types. The latter exports the `Logic` class with `prepara({base, _reason})`. |
| `POST /gramlot/rpc`, `contentType: "source"` | Dispatch by `pageId` and `name`. Return JSON with the request's `id`, `contentType: "source"`, `sourceFormat: "xml"`, and the generated XML string in `value`. Applies to both `main` and named fragments. |
| `POST /gramlot/rpc`, `contentType: "data"` | For applications exposing data methods, return the typed endpoint value or the protocol error for that request. Rust data RPC is outside this fixture's coverage. |
| `POST /gramlot/close` | Receive `{pageId}` and release that page's host state. The single-page fixture answers HTTP 204. |

In the HTML bootstrap pass `{pageId: "avvio", rootId: "gramlot-root", rpcUrl: "/gramlot/rpc", closeUrl: "/gramlot/close"}` as `config` and `{css: [], js: [{group: null, url: "/avvio-logic.js"}]}` as `resources`. Call `await new PageBootstrap({config, resources}).run()`. This loads the named Logic before the initialization formula executes. The bootstrap owns resource loading, including any selected collection modules and styles. [Bootstrap template](../../js/tests/fixtures/logic/avvio-host/bootstrap.html) · [Actual HTML and both RPC exchanges](../../js/tests/fixtures/logic/avvio-host/exchange.http)

The startup recipe initializes `base` with `<data><base>ok</base></data>`. Its direct `main` contains the bound div and the `prepara` formula. The fixture uses the shared root Data fields `base` and `pronto` so the remote fragment can read the result too. For a reusable block, assign a container `datapath` and use relative bindings inside it. Keep pointer attributes such as `color="^.aa.bb?xyz"` as strings. Use TYTX suffixes for typed literals such as `x="34::L"`. Use component names from the selected Builder collections. [Reference recipe](../../js/tests/fixtures/logic/avvio.grmt.xml) · [Application Logic](../../js/tests/fixtures/logic/avvio-logic.js) · [Collection setup](../public/340-components-and-collections-guide.md#gc-340-055)

For example, when `name` is `details` and the request ID is `r2`, return this JSON body with HTTP 200 and `Content-Type: application/json`:

```json
{"id":"r2","contentType":"source","sourceFormat":"xml","value":"<gramlot><main><span id=\"details\">^pronto</span></main></gramlot>"}
```

Use an XML writer for application values and a JSON serializer for the envelope. Both Source responses contain one direct, unqualified `main` under `gramlot`. Its children become page Source at startup or replace the requesting Source node's children on a remote call. The existing Data Bag remains available. [XML reader contract](../public/099-remote-content.md#gc-099-110)

To test an editor-produced recipe, open `avvio.grmt.xml` in a VisualEditor whose bootstrap supplies `avvio-logic.js`. Choose **Data → Initial Data (XML)**, change `<base>ok</base>` to `<base>ciao</base>`, choose **Done**, and download. Serving that file as the XML value for `main` should display `ciao: init`. The calculated `pronto` value belongs to the live Data Bag.


To serve the downloaded file, pass its path after the runtime path (replace the example path with the saved file):

```sh
cargo run --manifest-path js/tests/fixtures/logic/avvio-host/Cargo.toml -- js/dist/gramlot.js /path/to/avvio.grmt.xml
```

The host reads that file at startup and serves its full text for `main`. The Rust handler still generates `details` on request.

<a id="gc-525-015"></a>

## 015 · Verify in the target WebView

1. On startup, check that the Logic module loads, exactly one `source/main` request succeeds, and the exported file displays `ciao: init` (the generated baseline displays `ok: init`). If `prepara` is missing, inspect the module URL, its named `Logic` export, and its bootstrap descriptor.
2. With the unchanged fixture, run the following in the WebView developer console after startup. The first Source node is the fixture's `pronto` div.

   ```js
   const app = window.gramlot;
   const target = app.src.source.getItem('main').getNodes()[0];
   await app.src.remoteSource(target, 'details');
   app.data.setItem('pronto', 'Aggiornato in Tauri');
   ```

3. Inspect the response to `details` and check that `#details` is a span inside the target and displays `Aggiornato in Tauri` after the Data write. This tests remote replacement and the live binding. The startup fixture intentionally makes the remote call only when asked.
4. Record the OS, Tauri version, WebView engine, observed text, and both Source exchanges. The generated baseline was verified in Chromium. Collection-specific XSD generation remains open. If the application adds data endpoints, exercise a typed success and an error separately. [Gramlot XML tests](../../js/tests/xml-recipe.test.js)

On macOS 27.0.1 (arm64), Tauri 2.12.7 with WKWebView displayed `ciao: init` from the VisualEditor download. The single startup RPC returned the exact exported XML (SHA-256 `8a44b0c04674d5a7b893776a699e218eb31c5524ca2859bb1d27b2077a5fc0b9`). The next RPC returned `details`. Both responses were HTTP 200 with matching request IDs and XML Source envelopes. The mounted `#pronto > span#details` displayed `ciao: init`, then `Aggiornato in Tauri` after a write to `pronto`.
