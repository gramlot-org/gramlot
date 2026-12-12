# GC-525 · Run a Gramlot page in Tauri

<a id="gc-525-005"></a>

## 005 · Open the Rust page

Start with a Tauri desktop window that displays `ok: init`. Rust serves a small HTML page and generates its interface as XML on request. The Gramlot browser runtime renders it and maintains Data bindings. The [agent handoff](../../docs_llm/future/525-tauri-gramlot.md) includes the bootstrap settings, Tauri 2 window snippet, example responses and a WebView test.

Use the Gramlot development checkout containing the XML Recipe reader. With its JS dependencies and Rust installed, run from the checkout root:

```sh
npm --prefix js run build
cargo run --manifest-path js/tests/fixtures/logic/avvio-host/Cargo.toml -- js/dist/gramlot.js
```

Open the printed loopback URL in a browser, then load that same URL in the Tauri window. The host chooses its port at startup. When embedding it, the desktop app owns the listener's lifetime and packages the runtime and Logic assets.

<a id="gc-525-010"></a>

## 010 · Follow one page through the host

The bootstrap loads the JavaScript runtime and the page's Logic module. The browser then requests `main`. Rust returns a JSON Source envelope with the matching request ID, `sourceFormat: "xml"` and the recipe in `value`. The direct `data` section initializes `base` to `ok`. The two children of `main` create the bound div and the formula that calls `prepara`. Later, the browser can request `details` from the same RPC URL. The runtime replaces the requesting node's children with the returned span and binds it to the page's existing Data. Data endpoints have their own typed response contract. [Rust implementation](../../js/tests/fixtures/logic/avvio-host/src/main.rs) · [Complete HTTP exchange](../../js/tests/fixtures/logic/avvio-host/exchange.http)

To test an editor-produced recipe, open `avvio.grmt.xml` in a VisualEditor whose bootstrap supplies `avvio-logic.js`. Choose **Data → Initial Data (XML)**, change `<base>ok</base>` to `<base>ciao</base>`, choose **Done**, and download. Serving that file as the XML value for `main` should display `ciao: init`. The calculated `pronto` value belongs to the live Data Bag.


To serve the downloaded file, pass its path after the runtime path (replace the example path with the saved file):

```sh
cargo run --manifest-path js/tests/fixtures/logic/avvio-host/Cargo.toml -- js/dist/gramlot.js /path/to/avvio.grmt.xml
```

The host reads that file at startup and serves its full text for `main`. The Rust handler still generates `details` on request.

<a id="gc-525-015"></a>

## 015 · Check the desktop integration

On macOS 27.0.1 (arm64), Tauri 2.12.7 with WKWebView displayed `ciao: init` from the VisualEditor download. The single startup RPC returned the exact exported XML (SHA-256 `8a44b0c04674d5a7b893776a699e218eb31c5524ca2859bb1d27b2077a5fc0b9`). The next RPC returned `details`. Both responses were HTTP 200 with matching request IDs and XML Source envelopes. The mounted `#pronto > span#details` displayed `ciao: init`, then `Aggiornato in Tauri` after a write to `pronto`. [Step-by-step WebView check](../../docs_llm/future/525-tauri-gramlot.md#gc-525-015)
