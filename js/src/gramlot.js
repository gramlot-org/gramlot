import {languageSelector} from './language-selector.js';
import {SiteIconPresets} from './icon-presets.js';
import {IconRegistry} from './icons.js';
import {MetaformatRegistry} from './boolean-format.js';
/* @ts-self-types="./gramlot.d.ts" */
/**
 * One Gramlot page in the browser.
 *
 * @module
 */
import {MobileEnvironment} from './mobile-environment.js';
import {CommandRegistry} from './commands.js';
import {ServerAdapter} from './server-adapter.js';
import {Toast} from './binding/toast.js';
import {ServiceNotice} from './binding/service-notice.js';
import {PageStoreConnection} from './page-store-connection.js';
import {FrameMessages} from './frame-messages.js';
import {NAME_SYNTAX, NameSyntax} from './builder/name-syntax.js';
import {SourceHandler} from './handlers/source-handler.js';
import {RpcHandler} from './handlers/rpc-handler.js';
import {PageTheme} from './index-theme.js';
import {DomHandler} from './handlers/dom-handler.js';
import {SubscriptionsHandler} from './handlers/subscriptions-handler.js';
import {DeviceHandler} from './handlers/device-handler.js';
import {UtilitiesHandler} from './handlers/utilities-handler.js';
import {DevHandler} from './handlers/dev-handler.js';
import buttons from './components/buttons.js';
import {ComponentCollection} from './components/registry.js';
import {formatValue} from './format.js';

/**
 * One Gramlot page: lifecycle, Data and the four proxies `src`, `rpc`, `dom`, `utl`.
 * `SourceHandler` creates the builder, the binding runtime and the renderer in the order of source plan §4.3.
 * `serverAdapter` is the server-dependent behaviour the core consults (the transport); `nameSyntax` is the
 * name syntax the server declared in the bootstrap, `{kind: 'regex', pattern, flags}`, null for the core default.
 */
export class Gramlot {
    #toast;
    #mobileEnvironment;
    #wrapper;
    #collections;
    // The names of the proxies that addProxy created.
    #proxies = new Set();
    constructor({pageId, uploadUrl = null, rpcUrl = '/gramlot/rpc', closeUrl = '/gramlot/close', rootId = 'gramlot-root', capabilities = [],
                 embedded = false, element = null, document = element?.ownerDocument ?? globalThis.document, transport = null, collections = [],
                 sourceLanguage = null, locale = null, timeZone = null, serverAdapter = new ServerAdapter(), nameSyntax = null,
                 websocketUrl = null, siteIcons, siteIconPresets} = {}) {
        this.#collections = [buttons, ...collections.filter(collection => collection instanceof ComponentCollection)];
        this.registerDocument(document);
        this.#wrapper = new URLSearchParams(document.defaultView.location.search).get('wrapper');
        this.commands = new CommandRegistry();
        Object.defineProperty(this, '_icons', {value:new IconRegistry(siteIcons, document, siteIconPresets !== undefined)});
        Object.defineProperty(this, '_iconPresets', {value:new SiteIconPresets(document, siteIconPresets)});
        Object.defineProperty(this, '_metaformats', {value:new MetaformatRegistry()});
        this.pageId = pageId;
        this.uploadUrl = uploadUrl;
        const browserContext = locale == null || timeZone == null
            ? document.defaultView.Intl.DateTimeFormat().resolvedOptions() : null;
        this.locale = locale ?? browserContext.locale;
        this.timeZone = timeZone ?? browserContext.timeZone;
        Object.defineProperty(this, '_subscriptions', {value: new SubscriptionsHandler(this)});
        this.capabilities = Object.freeze([...capabilities]);
        this.serverAdapter = serverAdapter;
        this.src = new SourceHandler(this, {collections, destination: element ?? document.getElementById(rootId),
            subscriptions: this._subscriptions, nameSyntax: nameSyntax === null ? NAME_SYNTAX : NameSyntax.fromJSON(nameSyntax)});
        if (!embedded) this.#mobileEnvironment = MobileEnvironment.install({document,root:this.src.renderer.destination});
        this.data = this.src.builder.data;
        this.abort = new AbortController();
        this.abort.signal.addEventListener('abort', () => this._iconPresets.style?.remove(), {once:true});
        this.dvc = new DeviceHandler(this);
        this.dom = new DomHandler(this, new PageTheme(this));
        this.utl = new UtilitiesHandler(this, document);
        this.dev = new DevHandler(this, document, element ?? document);
        this.state = 'ready';
        Object.defineProperty(this, '_frames', {value: new FrameMessages(this, document, embedded)});
        if (websocketUrl !== null) this._pageStore = new PageStoreConnection(this, websocketUrl, document, new ServiceNotice(this));
        this.rpc = new RpcHandler(this, {rpcUrl, closeUrl, document, transport});
        this.addProxy('languageSelector', languageSelector(this, document.defaultView, sourceLanguage));
        if (sourceLanguage !== null) this.languageSelector.mount();
        this._frames.connect();
        // A page with a transport closes its server page when the browser leaves it (a beacon over HTTP).
        if (this.rpc.transport) {
            this.pagehide = event => { if (!event.persisted) this.dispose(); };
            document.defaultView.addEventListener('pagehide', this.pagehide);
            this.window = document.defaultView;
        }
    }
    publish(topic, payload = {}) { return this._subscriptions.publish(topic, payload); }
    /**
     * Add the members of `object` to the proxy `gramlot.<name>` and return the proxy. The first call creates the
     * proxy. A later call with the same name replaces the members with the same name and keeps the others.
     * The name `logic` is the page logic: its methods answer a short name (`action="salva"`). A method of
     * another proxy answers its path (`action="gramlot.foo.calcola"`). A name that `gramlot` has and that this
     * method did not create (`src`, `rpc`, `dom`, `utl` and every other member) is an error.
     */
    addProxy(name, object) {
        if (object === null || typeof object !== 'object') throw new TypeError('gramlot.addProxy: the second argument is an object');
        if (name === 'logic') {
            this.src.logicRegistry.addMethods(object, 'gramlot.addProxy');
            return this.logic;
        }
        this.#checkProxyName('addProxy', name);
        if (!this.#proxies.has(name)) {
            this.#proxies.add(name);
            this[name] = {};
        }
        return Object.assign(this[name], object);
    }
    /**
     * Remove the proxy `gramlot.<name>` that addProxy created. `clearProxy` and then `addProxy` replace a proxy
     * completely. `logic` removes the methods of the page logic and keeps its groups. A name that `gramlot`
     * has and that addProxy did not create is an error.
     */
    clearProxy(name) {
        if (name === 'logic') return this.src.logicRegistry.clearMethods();
        this.#checkProxyName('clearProxy', name);
        if (this.#proxies.delete(name)) delete this[name];
    }
    #checkProxyName(method, name) {
        if (typeof name !== 'string' || !/^[A-Za-z_$][\w$]*$/.test(name)) {
            throw new TypeError(`gramlot.${method}: invalid proxy name ${JSON.stringify(name)}`);
        }
        if (name in this && !this.#proxies.has(name)) {
            throw new Error(`gramlot.${method}: '${name}' is a member of gramlot, not a proxy that addProxy created`);
        }
    }
    /**
     * `'gramlot.foo.calcola'` → `{group, method}`: the method `calcola` of the proxy `foo` that addProxy created;
     * the caller runs `method.call(group, …)`. More segments name objects inside the proxy
     * (`gramlot.foo.totals.calcola`). A missing name is an error naming the node.
     */
    proxyMethod(name, node) {
        const [, proxy, ...path] = name.split('.');
        const fail = reason => new Error(`${node.nodeTag} '${node.label}': '${name}' not found: ${reason}`);
        if (!this.#proxies.has(proxy)) throw fail(`gramlot has no proxy '${proxy}' that addProxy created`);
        if (!path.length) throw fail('the path names no method');
        let group = this[proxy];
        for (const segment of path.slice(0, -1)) {
            group = Object.hasOwn(group, segment) ? group[segment] : undefined;
            if (group === null || typeof group !== 'object') throw fail(`'${segment}' is not an object of the proxy`);
        }
        const method = Object.hasOwn(group, path.at(-1)) ? group[path.at(-1)] : undefined;
        if (typeof method !== 'function') throw fail(`the proxy has no method '${path.join('.')}'`);
        return {group, method};
    }
    /** Register this page's activated collections in an additional rendering realm. */
    registerDocument(document) {
        for (const collection of this.#collections) collection.register(document.defaultView);
    }
    _activateCollections(collections) {
        if (!collections.length) return;
        this.src.addCollections(collections);
        for (const collection of collections) {
            collection.register(this.src.renderer.destination.ownerDocument.defaultView);
            this.#collections.push(collection);
            collection.registerCommands(this);
        }
    }
    /** Enumerate the page's registered components without exposing the mutable collection list. */
    *_activeCollections() { yield* this.#collections; }
    /** The prepared collection already activated by this page. */
    getCollection(name) { return this.#collections.find(collection => collection.name === name); }
    subscribe(topic, callback) { return this._subscriptions.subscribe(topic, callback); }
    unsubscribe(registration) { this._subscriptions.unsubscribe(registration); }
    toast(message) {
        if (typeof message !== 'string') throw new TypeError('A toast requires a text message');
        this.#toast ??= new Toast(this);
        this.#toast.show(message);
    }
    format(value, options) { return formatValue(value, options, {locale: this.locale, timeZone: this.timeZone, metaformats: this._metaformats}); }

    start() {
        if (this.state === 'disposed') return Promise.reject(new Error('Gramlot is disposed'));
        if (!this.rpc.transport) return Promise.reject(new Error('This Gramlot instance has no server transport'));
        if (this.loading) return this.loading;
        if (this.state === 'started') return Promise.resolve(this);
        this.state = 'loading';
        this.loading = this.loadMain().finally(() => { this.loading = null; });
        return this.loading;
    }
    async loadMain() {
        let wire;
        try {
            const params = this.#wrapper === null ? {} : {wrapper: this.#wrapper};
            wire = await this.rpc.callEnvelope('source', 'main', params);
        } catch (error) {
            // The dispose aborts the call at once (RpcHandler.call): the start rejects naming the dispose.
            if (this.state === 'disposed') throw new Error('Gramlot was disposed during main', {cause: error});
            this.state = 'failed';
            throw error;
        }
        if (this.state === 'disposed') throw new Error('Gramlot was disposed during main');
        try {
            // The main answer: the Source block, then at most one Data block (GC-230 §020).
            const [source, data = null, ...excess] = wire.blocks;
            if (source === undefined || excess.length) throw new Error('main answers a Source block and at most one Data block');
            return this.src.mountMainSource(source, data);
        } catch (error) {
            if (this.state !== 'disposed') this.state = 'failed';
            throw error;
        }
    }
    dispose() {
        if (this.state === 'disposed') return;
        this.#toast?.clear();
        this.state = 'disposed';
        this.dvc.dispose();
        this.#mobileEnvironment?.dispose();
        this._subscriptions.dispose();
        if (this.pagehide) this.window.removeEventListener('pagehide', this.pagehide);
        // Every call in flight is aborted: RpcHandler.call follows this signal.
        this.abort.abort();
        try {
            try { this.src.binding.dispose(); }
            finally { this.src.renderer.dispose(); }
        } finally {
            this._pageStore?.close();
            for (const name of [...this.rpc.connections.keys()]) this.rpc.unregisterConnection(name);
            this._frames.dispose();
            this.dev.dispose();
            if (this.rpc.transport) {
                try { this.rpc.transport.close(this.pageId); }
                finally { this.rpc.transport.dispose(); }
            }
        }
    }
}
