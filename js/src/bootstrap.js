/* @ts-self-types="./bootstrap.d.ts" */
/**
 * The browser start of one page.
 *
 * @module
 */
import {Gramlot} from './gramlot.js';
import {LogicRegistry} from './binding/logic.js';
import {ServerAdapter} from './server-adapter.js';
import {bundledCollections} from './bundled-collections.js';
import {pageInventory} from './standard-modules.js';
import {prepareMessages} from './page-resources.js';
import {PageCollections} from './page-collections.js';
import {pageLoadingStyle} from './page-loading.js';

export {pageLoadingStyle};

// The hold of a page during its start (issue #126). Legacy GenroPy fades the page in over 400 ms and fires
// `gnr.onStart` 100 ms after the build (genro.dostart): the reveal and the quiet time take these values. The
// indicator delay is also the `animation-delay` of the loading indicator in `pageLoadingStyle`.
const LOADING_INDICATOR_DELAY = 300;
const STARTUP_QUIET_TIME = 100;
const QUIET_CHECK_INTERVAL = 25;
const STARTUP_HOLD_CAP = 2000;
const REVEAL_DURATION = 400;

/**
 * The browser start of one page (source plan §4.12). The server writes
 * `await new PageBootstrap({config, resources}).run()` into the bootstrap HTML;
 * `resources` is `{css: [url], js: [{url, group}]}`, already in load order and
 * with the mount prefix, with `collections` and `serverAdapter` when the server has them.
 * A collection record of the runtime bundle (`bundledCollections`) is not imported; any other collection is
 * imported before the page starts.
 *
 * The page stays hidden while it starts (issue #126): the starting HTML of the server marks the document as loading,
 * else `run` does it before the imports, and a loading indicator shows when the hold lasts beyond a short delay. After the start the page shows when
 * its calls in flight (`gramlot.rpc.remoteRequests`) stay empty for a quiet time, or after a cap, so a slow
 * or long-polling call never keeps it hidden. A failed start, a dispose or a close shows the page at once.
 */
export class PageBootstrap {
    // The style element of the hold; the functions that release the timers of the wait (indicator, quiet check,
    // cap), released at the reveal; the functions that release the dispose listener and the fade, released at the show.
    #loadingStyle = null;
    #waitReleases = [];
    #holdReleases = [];

    constructor({config, resources, document = globalThis.document}) {
        this.config = config;
        this.resources = resources;
        this.document = document;
        // The HTTP ServerAdapter of the core, replaced by run when the server names another (loadServerAdapter).
        this.serverAdapter = new ServerAdapter();
    }

    /**
     * The server adapter the server names (imported first), CSS links and collection imports awaited,
     * `new Gramlot` (assigned to `window.gramlot`), the JS files imported one after the other in received
     * order, the Logic check (2bis), logic registration in received order, `start()`. A JS file is free code:
     * it finds `gramlot` and can call `gramlot.addProxy`; its `Logic` export, when it has one, fills its group.
     * Resolves with the app, or with null when the page closed before the start. A failed import or check
     * rejects naming the resource; the CSS links stay, `window.gramlot` is removed and the server page is
     * closed. A failed import of the server adapter rejects before any of this and leaves the server page to
     * its TTL. The page shows after the start when its calls settle, at once when the start fails or the page
     * closes; `run` resolves before that, with the started app.
     */
    async run() {
        const {config, resources, document} = this;
        const window = document.defaultView;
        this.#holdPage();
        try {
            if (resources.serverAdapter !== undefined) this.serverAdapter = await this.loadServerAdapter(resources.serverAdapter);
        } catch(error) {
            this.#showPage();
            throw error;
        }
        let closed = false, resolveClosed, app;
        const styleCleanup = [];
        const closing = new Promise(resolve => { resolveClosed = resolve; });
        const pagehide = event => {
            if (event.persisted || closed) return;
            closed = true;
            try { this.closePage(); }
            finally { resolveClosed(null); }
        };
        window.addEventListener('pagehide', pagehide);
        try {
            const names = new Set();
            const records = resources.collections ?? [];
            for (const record of records) {
                if (!record || typeof record !== 'object' || Object.keys(record).sort().join(',') !== 'buildId,name,url' ||
                        typeof record.name !== 'string' || typeof record.url !== 'string' ||
                        typeof record.buildId !== 'string' || !/^sha256:[0-9a-f]{64}$/.test(record.buildId) || names.has(record.name)) {
                    throw new TypeError('Invalid or duplicate collection bootstrap record');
                }
                names.add(record.name);
            }
            // Auxiliary JS and custom collections can use the synchronous
            // builder before main. A plain server page waits for its Source.
            const selective = pageInventory && !resources.js.length && records.length &&
                records.every(({name}) => Object.hasOwn(pageInventory, name));
            const styleOwners = new Map();
            if (selective) for (const {name, url} of records) {
                for (const path of pageInventory[name].styles) {
                    styleOwners.set(new URL(path, new URL(url, document.baseURI)).href, name);
                }
            }
            const loadStyle = url => new Promise((resolve, reject) => {
                const link = document.createElement('link');
                link.rel = 'stylesheet'; link.href = url;
                const cleanup = () => { link.removeEventListener('load', loaded); link.removeEventListener('error', failed); };
                styleCleanup.push(cleanup);
                const loaded = () => { cleanup(); resolve(); };
                const failed = () => { cleanup(); reject(new Error(`${url}: stylesheet load failed`)); };
                link.addEventListener('load', loaded); link.addEventListener('error', failed);
                document.head.append(link);
            });
            const deferred = new Map();
            const styles = [];
            for (const url of resources.css) {
                const owner = styleOwners.get(new URL(url, document.baseURI).href);
                if (!owner) styles.push(loadStyle(url));
                else {
                    if (!deferred.has(owner)) deferred.set(owner, []);
                    deferred.get(owner).push(url);
                }
            }
            // The browser fetches the JS files now; they run later, in order, when `gramlot` exists.
            // A preload link takes the nonce of the bootstrap scripts: a nonce CSP blocks a link without it.
            const nonce = document.querySelector('script[nonce]')?.nonce;
            for (const {url} of resources.js) {
                const link = document.createElement('link');
                link.rel = 'modulepreload'; link.href = url;
                if (nonce) link.nonce = nonce;
                document.head.append(link);
            }
            const bundled = new Map(bundledCollections.map(collection => [collection.name, collection]));
            const load = async record => {
                const {name,url,buildId} = record;
                // The runtime carries this collection: its artifact reads it from the runtime.
                if (bundled.has(name)) return bundled.get(name);
                let module;
                try {
                    [module] = await Promise.all([import(new URL(url, document.baseURI).href),
                        ...(deferred.get(name) ?? []).map(loadStyle)]);
                }
                catch(error) { throw new Error(`${name}: collection import failed: ${error.message}`, {cause:error}); }
                if (module.default?.name !== name || module.buildId !== buildId) {
                    throw new Error(`${name}: collection identity mismatch; expected ${buildId}, received ${module.buildId}`);
                }
                return module.default;
            };
            const collectionImports = selective ? [] : records.map(load);
            const result = await Promise.race([Promise.all([Promise.all(styles), Promise.all(collectionImports)]), closing]);
            if (closed) { this.#showPage(); return null; }
            const [,collections] = result;
            // Verify the complete graph before activating any component or command.
            for (const collection of collections) collection.register(window);
            app = new Gramlot({...config, document, serverAdapter:this.serverAdapter,
                collections:[...(config.collections ?? []), ...collections]});
            window.removeEventListener('pagehide', pagehide);
            for (const collection of collections) collection.registerCommands(app);
            if (selective) app.rpc.pageCollections = new PageCollections(pageInventory, records, load);
            window.gramlot = app;
            const disposed = new Promise(resolve => { app.abort.signal.addEventListener('abort', () => resolve(null)); });
            await Promise.race([prepareMessages(document,collections.map(item=>item.name)), disposed]);
            if (app.state === 'disposed') { delete window.gramlot; this.#showPage(); return null; }
            const entries = await Promise.race([this.importFiles(resources.js), disposed]);
            if (app.state === 'disposed') { delete window.gramlot; this.#showPage(); return null; }
            LogicRegistry.check(entries);
            for (const {logicClass,group,resource} of entries) app.src.logicRegistry.register(logicClass,{group,resource});
            await app.start();
            await app.dom._themeReady();
            this.#watchStartupCalls(app);
            return app;
        } catch(error) {
            this.#showPage();
            if (app) { app.dispose(); if (window.gramlot === app) delete window.gramlot; }
            else if (!closed) this.closePage();
            throw error;
        } finally {
            for (const cleanup of styleCleanup) cleanup();
            window.removeEventListener('pagehide', pagehide);
        }
    }
    /**
     * Import the JS files `[{url, group}]` one after the other, in received order: the code of a file runs after
     * the code of the files before it. Returns `[{logicClass, group, resource}]`.
     */
    async importFiles(js) {
        const entries = [];
        for (const {url, group} of js) {
            let module;
            try { module = await import(new URL(url, this.document.baseURI).href); }
            catch(error) { throw new Error(`${url}: import failed: ${error.message}`, {cause:error}); }
            entries.push({logicClass:module.Logic, group, resource:url});
        }
        return entries;
    }
    /**
     * The ServerAdapter the server names in `resources.serverAdapter`: an instance of the default export of the
     * module `url`, which imports the core through the import map and so shares the runtime already loaded. A
     * failed import rejects naming the module.
     */
    async loadServerAdapter(url) {
        let module;
        try { module = await import(new URL(url, this.document.baseURI).href); }
        catch (error) { throw new Error(`${url}: server adapter import failed: ${error.message}`, {cause: error}); }
        return new module.default();
    }

    /**
     * Hide the page: the style of the hold and the marker `data-gramlot-loading` `hidden`, `waiting` after a delay.
     * The starting HTML of a server already carries them; the hold then takes the style element of that HTML.
     */
    #holdPage() {
        const {document} = this, window = document.defaultView, root = document.documentElement;
        this.#loadingStyle = [...document.head.children]
            .find(element => element.localName === 'style' && element.textContent === pageLoadingStyle);
        if (!this.#loadingStyle) {
            this.#loadingStyle = document.createElement('style');
            this.#loadingStyle.textContent = pageLoadingStyle;
            document.head.append(this.#loadingStyle);
        }
        root.setAttribute('data-gramlot-loading', 'hidden');
        const indicator = window.setTimeout(() => root.setAttribute('data-gramlot-loading', 'waiting'), LOADING_INDICATOR_DELAY);
        this.#waitReleases.push(() => window.clearTimeout(indicator));
    }

    /**
     * Show the page when the calls in flight of `app` stay empty for `STARTUP_QUIET_TIME`, after
     * `STARTUP_HOLD_CAP`, or when `app` is disposed, whichever comes first.
     */
    #watchStartupCalls(app) {
        const window = this.document.defaultView, signal = app.abort.signal;
        let quietChecks = 0;
        const check = window.setInterval(() => {
            quietChecks = app.rpc.remoteRequests.size === 0 ? quietChecks + 1 : 0;
            if (quietChecks * QUIET_CHECK_INTERVAL >= STARTUP_QUIET_TIME) this.#revealPage();
        }, QUIET_CHECK_INTERVAL);
        const cap = window.setTimeout(() => this.#revealPage(), STARTUP_HOLD_CAP);
        const disposed = () => this.#showPage();
        signal.addEventListener('abort', disposed, {once: true});
        this.#waitReleases.push(() => window.clearInterval(check), () => window.clearTimeout(cap));
        this.#holdReleases.push(() => signal.removeEventListener('abort', disposed));
    }

    /**
     * Show the page after its start: release the timers of the wait and fade the body in with the marker
     * `revealing`; at the end of the fade show the page.
     */
    #revealPage() {
        const {document} = this, window = document.defaultView;
        for (const release of this.#waitReleases.splice(0)) release();
        document.documentElement.setAttribute('data-gramlot-loading', 'revealing');
        const fade = window.setTimeout(() => this.#showPage(), REVEAL_DURATION);
        this.#holdReleases.push(() => window.clearTimeout(fade));
    }

    /**
     * Show the page at once: at the end of the fade, or with no fade for a failed start, a page disposed or
     * closed. Release the timers and listeners of the hold, remove its marker and its style.
     */
    #showPage() {
        for (const release of [...this.#waitReleases.splice(0), ...this.#holdReleases.splice(0)]) release();
        this.document.documentElement.removeAttribute('data-gramlot-loading');
        this.document.documentElement.removeAttribute('data-gramlot-loading-theme');
        this.#loadingStyle.remove();
    }

    /** The close request of a page that never got its Gramlot instance: through a transport of the server adapter,
     * with a beacon, as `Gramlot` sends on pagehide. */
    closePage() {
        const transport = this.serverAdapter.createTransport({...this.config, document: this.document});
        try { transport.close(this.config.pageId); }
        finally { transport.dispose(); }
    }
}
