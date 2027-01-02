import {supportsPage} from './page-services.js';
/* @ts-self-types="./gramlot-server.d.ts" */
import {collectionGraph} from './collection-graph.js';
import {standardCollections} from '../../dist/standard-collections.js';
import {declaredCollections} from '../../dist/declared-collections.js';
/**
 * The neutral server: registers pages and builds their Sources, with no HTTP engine.
 *
 * @module
 */
import {localizeData, resultLocalizer} from '../builder/source.js';
import {BagSerializationError, decodeResolver} from '@genrojs/bag';
import {SignatureError, getUuid} from '@genrojs/toolbox';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {GramlotBuilder} from '../builder/gramlot-builder.js';
import {isBlockValue, writeAnswer} from '../documents.js';
import {NAME_SYNTAX} from '../builder/name-syntax.js';
import {gramlotDev} from './assets.js';
import {ENDPOINT_METHOD, Page, SOURCE_METHOD, UPLOAD_METHOD, resolveDeclared} from './page.js';
import {PageStore} from './page-store.js';
import {ChatPageStore} from './chat.js';
import {UploadRegistry, UploadTarget} from './upload.js';
import {InvalidResourceName, SEGMENT, loadOrder} from './resources.js';
import {libraries} from '../libraries.js';
import {pageLoadingStyle, loadingThemeScript} from '../page-loading.js';
import {themeBackgroundStyles} from './theme-backgrounds.js';

export class PageExpired extends Error { name = 'PageExpired'; }
export class PageNotFound extends Error { name = 'PageNotFound'; }
/** An unknown remote Source method, as the Python `SourceNotFound`. */
export class SourceNotFound extends Error { name = 'SourceNotFound'; }
export class EndpointNotFound extends Error { name = 'EndpointNotFound'; }
export class NotAuthenticated extends Error { name = 'NotAuthenticated'; }
export class NotAuthorized extends Error { name = 'NotAuthorized'; }
/** A request envelope that is not `{id, pageId, contentType, name, params}`, as the Python `InvalidRequest`. */
export class InvalidRequest extends Error { name = 'InvalidRequest'; }
export class ServerCapacity extends Error { name = 'ServerCapacity'; }

/** The single place the outcome codes are spelled; any other error is application_error. */
const OUTCOME_CODES = new Map([[PageExpired, 'page_expired'], [SourceNotFound, 'not_found'],
    [EndpointNotFound, 'not_found'], [NotAuthenticated, 'not_authenticated'], [NotAuthorized, 'not_authorized']]);

/** A random secret of 32 bytes as base64url, as the Python secrets.token_urlsafe(32). */
function pageSecret() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(32));
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const isMapping = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

/** Resolve the entire selection before any middleware runs. Never invoke getters or remote methods. */
function wrappedMain(page, {wrapper, ...params}) {
    if (typeof wrapper !== 'string' || !/^[a-z][a-z0-9]*(,[a-z][a-z0-9]*)*$/.test(wrapper)) {
        throw new SourceNotFound('Invalid wrapper selection');
    }
    let build = root => page.main(root, params);
    for (const name of wrapper.split(',').reverse()) {
        const key = 'wrapper' + name[0].toUpperCase() + name.slice(1);
        let proto = Object.getPrototypeOf(page);
        while (proto && !Object.hasOwn(proto, key)) proto = Object.getPrototypeOf(proto);
        const method = proto && Object.getOwnPropertyDescriptor(proto, key).value;
        if (typeof method !== 'function' || method[SOURCE_METHOD] || method[ENDPOINT_METHOD] || method[UPLOAD_METHOD]) {
            throw new SourceNotFound(`Unknown wrapper: ${name}`);
        }
        const next = build;
        build = root => method.call(page, root, next);
    }
    return build;
}

// Declaration keys that the JS builder does not read: the documentation and the catalog examples.
// JS reads `attributes` at build time. Python keeps signatures carrying intl_str.
const UNREAD_DECLARATION_KEYS = ['doc'];

/** Remove from a prepared schema the declaration data that the builder does not read. */
function stripPreparedSchema(schema) {
    for (const declaration of Object.values(schema)) {
        for (const key of UNREAD_DECLARATION_KEYS) delete declaration[key];
        const component = declaration._meta?.gramlot_component;
        if (component && Object.hasOwn(component, 'examples')) {
            const {examples, ...rest} = component;
            declaration._meta = {...declaration._meta, gramlot_component: rest};
        }
    }
}

/** Whether `value` is JSON written unchanged by `JSON.stringify`: null, a boolean, a string, a finite number,
 * or an array or plain object of such values, without cycles. The check of Python `json.dumps(allow_nan=False)`. */
function isJson(value, ancestors = new Set()) {
    if (value === null || typeof value === 'boolean' || typeof value === 'string') return true;
    if (typeof value === 'number') return Number.isFinite(value);
    if ((!Array.isArray(value) && !isMapping(value)) || ancestors.has(value)) return false;
    ancestors.add(value);
    const result = Object.values(value).every(item => isJson(item, ancestors));
    ancestors.delete(value);
    return result;
}

/** Whether `value` names a theme: one segment of letters, digits, `_` or `-` (a folder of `themes/`). */
const isThemeName = value => typeof value === 'string' && SEGMENT.test(value);

/** Decode and check the request envelope {id, pageId, contentType, name, params}. */
function parseRequest(text) {
    let request;
    try {
        request = fromTytx(text);
    } catch (error) {
        throw new InvalidRequest('Request is not TYTX text', {cause: error});
    }
    if (!isMapping(request)) throw new InvalidRequest('Request must be a mapping');
    for (const field of ['id', 'pageId', 'contentType', 'name']) {
        if (typeof request[field] !== 'string') throw new InvalidRequest(`Request ${field} must be a string`);
    }
    if (!['source', 'data', 'upload', 'resolver'].includes(request.contentType)) {
        throw new InvalidRequest('Request contentType must be source, data, upload or resolver');
    }
    if (!isMapping(request.params)) throw new InvalidRequest('Request params must be a mapping');
    return request;
}

// The Node.js file lookup, loaded by themeFile on its first call. The specifier is a constant, not a literal of
// `import()`, so a bundler for the browser (the Worker) does not follow it into the Node.js imports of files.js.
const NODE_FILES = './files.js';

const scriptJson = value => JSON.stringify(value).replaceAll('<', '\\u003c');

/** 16 random bytes in URL-safe base64 without padding, as Python secrets.token_urlsafe(16). */
function createNonce() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

/** Add the mount prefix once to a root-relative URL (/…, not //…); relative and
 * absolute URLs stay as written. */
const prefixed = (prefix, url) => url.startsWith('/') && !url.startsWith('//') ? prefix + url : url;

/** Neutral server: no static Node/Bun imports and no server startup side effects; only themeFile loads
 * Node.js modules, on its first call, and a Worker never calls it. The core never searches the
 * application's files: override resolvePage and resolveResources in concrete integrations;
 * GramlotFileServer implements them on one pages folder. Adapters supply request ownership.
 * `cssTheme` is the base theme of every page, the name of a folder of the core themes
 * (`/themes/<name>/theme.css`), or false for no base theme; a page replaces it with
 * `Page.css_theme`. The methods shared by every adapter, whatever its transport, are
 * decodeBody (the request body), call (the request envelope), close (the close message),
 * openPage or registerPage, closeAll and themeFile (the file of a /themes/ URL).
 *
 * A page expires `pageTtl` seconds after its last use: opening it and the end of every call that names it
 * for its owner move the expiry to now plus `pageTtl`. A page with a call in progress does not expire
 * (GC-230 §010).
 *
 * `librarySource` says where the pages take the third-party libraries of the components: `'cdn'` (jsDelivr,
 * at the exact version of the manifest) or `'local'` (the copies served with the collections). With `'cdn'`
 * the import map of the bootstrap carries the integrity of each CDN module and contentSecurityPolicy adds the
 * CDN origin to the policy (GC-325 §160).
 */
export class GramlotServer {
    static sourceLanguage = null;
    static localizer = null;
    get markdownUrl() { return this.runtimeUrl.replace(/[^/]+$/, 'gramlot-markdown.js'); }
    /** The URL of the optional inspector, beside the runtime: `gramlot.dev.openInspector` loads it. */
    get inspectorUrl() { return this.runtimeUrl.replace(/[^/]+$/, 'gramlot-tools-inspector.js'); }

    constructor({runtimeUrl = '/assets/gramlot.js', rpcUrl = '/gramlot/rpc', closeUrl = '/gramlot/close', uploadUrl = null,
                 rootId = 'gramlot-root', pageTtl = 1800, maxPages = 1000, collections = [], uploadsEnabled = false,
                 cssTheme = 'gramlot-base', librarySource = 'cdn', websocketUrl = null, siteIcons} = {}) {
        if (!['cdn', 'local'].includes(librarySource)) {
            throw new TypeError(`The library source must be 'cdn' or 'local', not ${JSON.stringify(librarySource)}`);
        }
        if (cssTheme !== false && !isThemeName(cssTheme)) {
            throw new TypeError(`The base theme must be a theme name or false, not ${JSON.stringify(cssTheme)}`);
        }
        if (typeof pageTtl !== 'number' || pageTtl <= 0 ||
            !Number.isFinite(performance.now() + pageTtl * 1000) ||
            !Number.isSafeInteger(maxPages) || maxPages < 1) {
            throw new TypeError('Page TTL must be finite and positive; capacity must be a positive safe integer');
        }
        Object.assign(this, {runtimeUrl, rpcUrl, closeUrl, rootId, pageTtl, maxPages, cssTheme, librarySource, websocketUrl, uploadUrl, siteIcons});
        this.libraries = libraries;
        this.pages = new Map();
        this.pageCalls = new Map();
        this.sharedStores = new Map();
        this.uploads = uploadsEnabled ? new UploadRegistry() : null;
        this.collections = this.collectionGraph([...standardCollections, ...collections]);
        this.preparedBuilders = new WeakMap();
        this.environmentPages = new WeakMap();
        this.application = null;
    }

    /** The object that gives the pages the API of the application (`storage`), or null. The adapter sets it.
     * The server keeps a weak reference to it: the server does not keep its application alive. */
    get application() { return this._application === null ? null : this._application.deref() ?? null; }
    set application(value) { this._application = value === null ? null : new WeakRef(value); }

    /** The origins the pages load third-party libraries from: the CDN origin with `'cdn'`, else none. */
    get libraryOrigins() {
        if (this.librarySource === 'local') return [];
        return [...new Set(Object.values(this.libraries).filter(entry => entry.url !== null)
            .map(entry => entry.url.split('/').slice(0, 3).join('/')))];
    }

    /** The `Content-Security-Policy` header of one page: `policy` with `{nonce}` replaced by the nonce of its
     * bootstrap and the library origins added to the directive that governs scripts (`script-src`, else
     * `default-src`) and to the one that governs connections (`connect-src`, else `default-src`); a policy
     * without such a directive leaves that kind unrestricted (GC-101 §140). */
    contentSecurityPolicy(policy, nonce) {
        const directives = policy.replaceAll('{nonce}', nonce).split(';').filter(part => part.trim())
            .map(part => part.trim().split(/\s+/));
        const names = directives.map(directive => directive[0]);
        for (const kind of ['script-src', 'connect-src']) {
            const name = names.includes(kind) ? kind : names.includes('default-src') ? 'default-src' : null;
            if (name === null) continue;
            const directive = directives[names.indexOf(name)];
            directive.push(...this.libraryOrigins.filter(origin => !directive.includes(origin)));
        }
        return directives.map(directive => directive.join(' ')).join('; ');
    }

    /** Check all service requirements inherited by this page. */
    supportsPage(PageClass) { return supportsPage(this, PageClass); }

    /** The Page class of path, or PageNotFound. */
    async resolvePage(path) { throw new PageNotFound(`Page not found: ${path}`); }

    /** Class-local declarations accumulate base first, just like Python Page.gramlots. */
    pageCollections(PageClass) {
        const classes = [];
        for (let cls = PageClass; cls && cls !== Function.prototype; cls = Object.getPrototypeOf(cls)) classes.unshift(cls);
        return this.collectionGraph([...this.collections, ...classes.flatMap(cls => Object.hasOwn(cls, 'gramlots') ? cls.gramlots : [])]);
    }

    /** The URL of the local copy of each third-party library the collections ship (GC-325 §160): the
     * `libraries` of a prepared descriptor name the modules `assets/libraries/<name>.js` of its artifact, which
     * `loadLibrary` imports as `@gramlot/libraries/<name>` through the import map. The first collection of the
     * graph that ships a library provides it; a descriptor without `libraries` ships none. */
    libraryModules(collections) {
        const modules = {};
        for (const collection of collections) {
            for (const [name, url] of Object.entries(collection.libraries ?? {})) if (!Object.hasOwn(modules, name)) modules[name] = url;
        }
        return modules;
    }

    /** Bind this environment without modifying a module shared by other hosts. */
    environmentPage(PageClass) {
        if (!this.collections.length) return PageClass;
        if (!this.environmentPages.has(PageClass)) {
            const gramlots = this.pageCollections(PageClass);
            this.environmentPages.set(PageClass, class extends PageClass {static gramlots = gramlots;});
        }
        return this.environmentPages.get(PageClass);
    }

    collectionGraph(collections) {
        return collectionGraph(collections);
    }

    /** The builder class of `collections`: its class schema is their grammar, prepared once per process.
     * Every request builds with an instance of it and reads the prepared schema without a copy. A builder
     * that changes its own grammar writes its own schema first (`loadGrammar`, `includeComponents`):
     * no request changes the schema of another request. */
    preparedBuilder(Builder, collections) {
        if (!collections.length) return Builder;
        let cache = this.preparedBuilders.get(Builder);
        if (!cache) this.preparedBuilders.set(Builder, cache = new Map());
        const key = JSON.stringify(collections);
        let Prepared = cache.get(key);
        if (!Prepared) {
            Prepared = class extends Builder {};
            for (const collection of collections) Prepared.defineGrammar(collection.grammar);
            stripPreparedSchema(Prepared._classSchema);
            cache.set(key, Prepared);
        }
        return Prepared;
    }

    /** {css: [url], js: [{url, group}]} in load order and without mount prefix, or PageNotFound. */
    async resolveResources(path, PageClass) { throw new PageNotFound(`Page resources not found: ${path}`); }

    // Only file servers have local module bytes to version.
    async _bootstrapJs(entries) { return entries; }

    resolvePageStore(PageClass, path) { return PageStore; }

    createPageStore(StoreClass, {pageId, owner}) { return new StoreClass(); }

    #pageForCall(pageId, record, owner, identity) {
        const page = new record.PageClass();
        page.application = this.application;
        page._siteIconSettings = this._siteIconSettings;
        page._canSaveSiteIcons = () => Boolean(this._siteIconSettings) && this.#authOutcome('admin',owner,identity) === null;
        page.pageId = pageId;
        if (record.store instanceof ChatPageStore) page.chat_files = record.store.attachments;
        Object.defineProperty(page, 'requestIdentity', {value:identity, writable:false});
        // A fresh Page is the reentrancy key for this invocation, never an entire session.
        page._pageStoreAccess = (target = pageId, path, callback) => {
            this.prune();
            const destination = this.pages.get(target);
            if (!destination || destination.owner !== owner || (owner == null && target !== pageId)) {
                throw new PageExpired('Unknown, expired or unowned page');
            }
            destination.expires = this.#expiry();
            if (!destination.store) {
                // A page without a recipe or a WebSocket acquires its first store on demand.
                const store = this.createPageStore(PageStore, {pageId:target, owner});
                store.start();
                destination.store = store;
            }
            return destination.store.access(page, path, callback);
        };
        return page;
    }

    /** Resolve and renew the store only within its page owner's session. */
    pageStore(pageId, {owner} = {}) {
        this.prune();
        const record = this.pages.get(pageId);
        if (!record?.store || owner == null || record.owner !== owner) throw new PageExpired('Unknown, expired or unowned page');
        record.expires = this.#expiry();
        return record.store;
    }

    /** The committed chat attachment `ref` of the page `pageId`, only for the page owner: `{bytes, type}`, or null
     * when the page has no ChatPageStore. The attachments of the store decide which files they open. */
    async openChatAttachment(pageId, ref, {owner}) {
        const store = this.pageStore(pageId, {owner});
        return store instanceof ChatPageStore ? store.attachments.openImage(ref) : null;
    }

    /** Register an adapter's outbound channel until the page closes. `identity` is the trusted identity
     * of the channel's socket: the store gives it as `requestIdentity` until the channel disconnects. */
    connectPageChannel(pageId, send, {owner, identity = null}) {
        const store = this.pageStore(pageId, {owner});
        if (typeof send !== 'function') throw new TypeError('Page channel requires a send callback');
        const record = this.pages.get(pageId);
        if (record.send) throw new Error('Page already has a channel');
        record.send = send;
        store._requestIdentity = identity;
    }

    disconnectPageChannel(pageId, {owner}) {
        const record = this.pages.get(pageId);
        if (record && record.owner === owner) {
            delete record.send;
            if (record.store) record.store._requestIdentity = null;
        }
    }

    sharedStore(key, factory) {
        if (!Array.isArray(key) || !key.length || key.some(part => typeof part !== 'string' || !part)) {
            throw new TypeError('Shared store keys must be nonempty arrays of nonempty strings');
        }
        const encoded = JSON.stringify(key);
        if (!this.sharedStores.has(encoded)) {
            if (this.sharedStores.size >= this.maxPages) throw new ServerCapacity('Shared store registry capacity reached');
            const store = factory();
            if (!(store instanceof PageStore)) throw new TypeError('Shared stores must subclass PageStore');
            store.start();
            this.sharedStores.set(encoded, store);
        }
        return this.sharedStores.get(encoded);
    }

    closeSharedStore(key) {
        const encoded = JSON.stringify(key);
        const store = this.sharedStores.get(encoded);
        if (store) { this.sharedStores.delete(encoded); store.close(); }
    }

    publishToPage(topic, payload, {sourcePageId, pageId, owner}) {
        if (typeof pageId !== 'string' || !pageId || typeof topic !== 'string' || !topic || !isMapping(payload)) {
            throw new InvalidRequest('Publication requires a destination, topic and named payload');
        }
        this.pageStore(sourcePageId, {owner});
        this.pageStore(pageId, {owner});
        const {send} = this.pages.get(pageId);
        if (!send) throw new PageExpired('Page has no connected channel');
        send(toTytx({op:'publish', pageId, topic, payload, metadata:{pageId:sourcePageId}}));
    }

    /** The adapter sends the acceptance before invoking the returned dispatch. */
    preparePublish(text, {owner}) {
        let message;
        try { message = fromTytx(text); } catch (cause) { throw new InvalidRequest('Publication is not TYTX text', {cause}); }
        if (!isMapping(message) || message.op !== 'publish' || typeof message.id !== 'string' || !message.id) {
            throw new InvalidRequest('Expected a publication envelope with a nonempty id');
        }
        const response = {id:message.id, contentType:'data'};
        let dispatch = null;
        try {
            const {pageId, targetPageId = pageId, topic, payload} = message;
            if (Object.keys(message).some(key => !['op','id','pageId','targetPageId','topic','payload'].includes(key)) ||
                [pageId,targetPageId,topic].some(value => typeof value !== 'string' || !value) || !isMapping(payload)) {
                throw new InvalidRequest('Invalid publication fields');
            }
            this.pageStore(pageId, {owner});
            const destination = this.pageStore(targetPageId, {owner});
            dispatch = () => destination.publish(topic, payload, {metadata:{pageId}});
            response.value = 'ok';
        } catch (error) {
            response.error = {code:error instanceof InvalidRequest ? 'invalid_request' :
                OUTCOME_CODES.get(error.constructor) ?? 'application_error', name:error.name, message:error.message};
            if (gramlotDev() === 'DEBUG') response.error.details = error.stack;
        }
        return [writeAnswer(response, []), dispatch];
    }

    /** The capabilities announced in the bootstrap; none in the base server. */
    get capabilities() {
        const capabilities = [];
        if (this.uploads) capabilities.push('upload');
        if (this.websocketUrl) capabilities.push('pageStoreReconnect');
        return capabilities;
    }

    /** The NameSyntax of the method names a request may carry, announced in the bootstrap
     * (`nameSyntax`) and given to the builders of the pages. The core resolves dotted paths from the
     * page (`NAME_SYNTAX`); a subclass may narrow it, and a subclass with another syntax resolves its
     * names itself. */
    get nameSyntax() {
        return NAME_SYNTAX;
    }

    /** The URL of the module whose default export is the ServerAdapter class of the browser (GC-230
     * §010), or null for the HTTP ServerAdapter of the core runtime. The module imports the core from
     * `@gramlot/gramlot/page`, which the import map points at the runtime. */
    get serverAdapter() {
        return null;
    }

    /** null when a target with `rule` may run for `owner` with `identity` (the identity the adapter
     * passed with the call, null when it passed none), else 'not_authenticated' or 'not_authorized'.
     * The base server knows no identity: any rule is closed. */
    evaluateAuth(rule, {owner = null, identity = null} = {}) {
        return rule === null ? null : 'not_authenticated';
    }

    /** evaluateAuth with its result checked: a value other than null, 'not_authenticated' and
     * 'not_authorized' is a TypeError. */
    #authOutcome(rule, owner, identity) {
        const refused = this.evaluateAuth(rule, {owner, identity});
        if (![null, 'not_authenticated', 'not_authorized'].includes(refused)) {
            throw new TypeError("evaluateAuth must return null, 'not_authenticated' or 'not_authorized'");
        }
        return refused;
    }

    /** The expiry of a page used now: `pageTtl` seconds from now, on the clock of `performance.now()`. */
    #expiry() {
        return performance.now() + this.pageTtl * 1000;
    }

    /** True when the page of `record` has expired at `now`: its expiry is past and no call of the page is in
     * progress (GC-230 §010). */
    #pageExpired(pageId, record, now) {
        return record.expires <= now && !this.pageCalls.has(pageId);
    }

    prune() {
        const now = performance.now();
        for (const [id, record] of this.pages) if (this.#pageExpired(id, record, now)) {
            this.closePage(id, {owner:record.owner});
        }
    }

    /** Describe the root application without registering a page session. */
    async pageManifest({prefix = ''} = {}) {
        const PageClass = await this.resolvePage('/');
        if (!this.supportsPage(PageClass) || PageClass.installable !== true) throw new PageNotFound('The root page is not installable');
        const result = await new PageClass().manifest({baseUrl: prefix + '/'});
        if (!isMapping(result) || !isJson(result)) throw new TypeError('Page.manifest must return a JSON object');
        return result;
    }

    /** The CSS URL of the theme of the page class, in an array, or an empty array: `Page.css_theme`
     * when it is a theme name, no theme when it is false, the base theme of the server (`cssTheme`)
     * when it is null. Another value is an InvalidResourceName. */
    themeCss(PageClass) {
        const theme = PageClass.css_theme ?? this.cssTheme;
        if (theme === false) return [];
        if (!isThemeName(theme)) {
            throw new InvalidResourceName(`Page.css_theme must be null, false or a theme name, not ${JSON.stringify(theme)}`);
        }
        return [`/themes/${theme}/theme.css`];
    }

    /** The CSS of the theme mode and the theme background of the starting HTML of the page class (issue #126), or
     * null when the page has no theme or its theme declares no background. The text is static for each theme:
     * a host with a strict `style-src` adds its hash, with the hash of `pageLoadingStyle`. */
    pageBackgroundStyle(PageClass) {
        const theme = PageClass.css_theme ?? this.cssTheme;
        return theme === false ? null : themeBackgroundStyles[theme] ?? null;
    }

    /** The file of the URL path `path` (`/themes/<path>`, mount prefix removed, percent-decoded) when
     * its real path is a file inside the requested packaged folder (themes or authoring), else null (GC-230 §145). The adapter adds the HTTP part (methods, media types,
     * headers). Node.js and Bun only: a Worker has no files and does not call it. */
    async themeFile(path) {
        if (!path.startsWith('/themes/')) return null;
        const {THEMES, AUTHORING, fileBelow} = await import(NODE_FILES);
        if (path.startsWith('/themes/authoring/')) {
            return fileBelow(AUTHORING, path.slice('/themes/authoring/'.length));
        }
        return fileBelow(THEMES, path.slice('/themes/'.length));
    }

    /** Register a page independently of its HTTP or Worker transport. As on a static host,
     * `<path>/index.html` registers the page `<path>/` and `/index.html` the index. The CSS of the
     * page is its theme (themeCss), then the CSS of resolveResources, each URL once in its last
     * position. */
    async registerPage(path, {owner = null, prefix = '', websocketUrl = this.websocketUrl} = {}) {
        if (path.endsWith('/index.html')) path = path.slice(0, -'index.html'.length);
        let PageClass = await this.resolvePage(path);
        if (typeof PageClass !== 'function' || !(PageClass.prototype instanceof Page)) {
            throw new TypeError('Page modules must export a subclass of Page');
        }
        const resolvedClass = PageClass;
        PageClass = this.environmentPage(PageClass);
        if (!this.supportsPage(PageClass)) throw new PageNotFound(`Page not found: ${path}`);
        const StoreClass = await this.resolvePageStore(resolvedClass, path);
        const selected = this.pageCollections(PageClass);
        const resolved = await this.resolveResources(path, PageClass);
        const resources = loadOrder({...resolved, css: [...this.themeCss(PageClass), ...selected.flatMap(collection=>collection.css ?? []), ...resolved.css]});
        resources.js = await this._bootstrapJs(resources.js);
        resources.collections = selected.map(({name,module,buildId}) => {
            if (typeof name!=='string' || !name || typeof module!=='string' || !/^sha256:[0-9a-f]{64}$/.test(buildId)) throw new TypeError('Invalid prepared collection identity');
            return {name,url:module,buildId};
        });
        resources.libraries = this.libraryModules(selected);
        if (this.serverAdapter !== null) resources.serverAdapter = this.serverAdapter;
        this.prune();
        if (this.pages.size >= this.maxPages) throw new ServerCapacity('Page registry capacity reached');
        const pageId = getUuid();
        // The secret signs the resolvers of the answers of this page (GC-230 §015); it dies with the page.
        const record = {PageClass, path, owner, expires:this.#expiry(), secret:pageSecret()};
        this.pages.set(pageId, record);
        try {
            if (websocketUrl !== null || StoreClass !== PageStore) {
                if (StoreClass !== PageStore && !(StoreClass?.prototype instanceof PageStore)) {
                    throw new TypeError('PageStore must subclass gramlot.PageStore');
                }
                const store = this.createPageStore(StoreClass, {pageId, owner});
                record.store = store;
                if (store instanceof ChatPageStore) store.attachments.url = prefix + '/gramlot/attachment/' + pageId + '/';
                store._sourceBuilder = () => {
                    const Builder = this.preparedBuilder(PageClass.sourceBuilder, selected);
                    return new Builder(null, {nameSyntax:this.nameSyntax});
                };
                store._sharedStore = (key, factory) => this.sharedStore(key, factory);
                store._application = () => this.application;
                store._publishToPage = (topic, payload, target) => this.publishToPage(topic, payload, {sourcePageId:pageId, pageId:target, owner});
                store.start();
            }
        } catch (error) { this.closePage(pageId, {owner}); throw error; }
        return {pageId, title: PageClass.title, resources, nameSyntax: this.nameSyntax.toJSON(),
            ...(PageClass.locale == null ? {} : {locale: PageClass.locale}),
            ...(PageClass.timeZone == null ? {} : {timeZone: PageClass.timeZone})};
    }

    /** Register the page (registerPage) and return its bootstrap. prefix is the mount prefix chosen
     * by the adapter, added once to the root-relative bootstrap URLs. */
    async openPage(path, {owner = null, prefix = '', websocketUrl = this.websocketUrl} = {}) {
        if (typeof prefix !== 'string') throw new TypeError('Mount prefix must be a string');
        const {pageId, title, resources, nameSyntax, locale, timeZone} = await this.registerPage(path, {owner, prefix, websocketUrl});
        try {
            const nonce = createNonce();
            // The CSS links and the JS modules reach the page through PageBootstrap (§4.12, D9).
            const bootstrap = scriptJson({
                config: {pageId, rpcUrl: prefixed(prefix, this.rpcUrl), closeUrl: prefixed(prefix, this.closeUrl),
                    rootId: this.rootId, capabilities: this.capabilities, nameSyntax,
                    ...(websocketUrl !== null ? {websocketUrl:prefixed(prefix, websocketUrl)} : {}),
                    ...(this.uploadUrl !== null ? {uploadUrl:prefixed(prefix,this.uploadUrl)} : {}),
                    ...(this._siteIconSettings ? await this._siteIconSettings.bootstrap(this.siteIcons) :
                        this.siteIcons === undefined ? {} : {siteIcons:this.siteIcons}),
                    ...(this.constructor.localizer === null ? {} : {sourceLanguage:this.constructor.sourceLanguage}),
                    ...(locale === undefined ? {} : {locale}), ...(timeZone === undefined ? {} : {timeZone})},
                resources: {...(resources.collections ? {collections: resources.collections.map(record => ({...record,url:prefixed(prefix,record.url)}))} : {}),
                    css: resources.css.map(url => prefixed(prefix, url)),
                    js: resources.js.map(({url, group}) => ({url: prefixed(prefix, url), group})),
                    ...(resources.serverAdapter ? {serverAdapter: prefixed(prefix, resources.serverAdapter)} : {})},
            });
            const document = new GramlotBuilder();
            // The page is held from the first frame (issue #126): the marker, the style of the hold and the theme
            // mode and background; PageBootstrap releases the hold.
            const root = document.root.html({'data-gramlot-library-source': this.librarySource,
                'data-gramlot-theme-root': prefixed(prefix, '/themes/'), 'data-gramlot-loading': 'hidden'});
            const head = root.head();
            head.meta({charset: 'utf-8'});
            head.meta({name: 'viewport', content: 'width=device-width,initial-scale=1'});
            head.style(pageLoadingStyle);
            const backgroundStyle = this.pageBackgroundStyle(this.pages.get(pageId).PageClass);
            if (backgroundStyle !== null) {
                const group = this.pages.get(pageId).PageClass.themeGroup;
                head.script(loadingThemeScript, group == null ? {nonce} : {nonce, 'data-theme-group':group});
                head.style(backgroundStyle);
            }
            head.title(title);
            if (['', 'index', 'index.html'].includes(path.replace(/^\/+|\/+$/g, '')) && this.pages.get(pageId).PageClass.installable === true) {
                head.link({rel: 'manifest', href: prefix + '/app.webmanifest'});
            }
            // A page module served for its Logic imports the core from the runtime already loaded.
            const declared = new Set(declaredCollections.map(({name}) => name));
            head.script(scriptJson({imports: {'@gramlot/gramlot/page': prefixed(prefix, this.runtimeUrl),
                '@gramlot/gramlot': prefixed(prefix, this.runtimeUrl),
                '@gramlot/gramlot/components':prefixed(prefix,this.runtimeUrl),
                '@gramlot/gramlot/markdown':prefixed(prefix,this.markdownUrl),
                '@gramlot/gramlot/tools/inspector':prefixed(prefix,this.inspectorUrl),
                ...Object.fromEntries((resources.collections ?? []).map(({name,url})=>[`@gramlot/collections/${encodeURIComponent(name)}`,prefixed(prefix,url)])),
                // A page module imports a declared core collection for gramlots.
                ...Object.fromEntries((resources.collections ?? []).filter(({name})=>declared.has(name))
                    .map(({name,url})=>[`@gramlot/gramlot/collections/${name}`,prefixed(prefix,url)])),
                // loadLibrary imports the local copy of a library from its collection.
                ...Object.fromEntries(Object.entries(resources.libraries).map(([name,url])=>[`@gramlot/libraries/${name}`,prefixed(prefix,url)]))},
                ...(this.librarySource === 'cdn' ? {integrity: Object.fromEntries(Object.values(this.libraries)
                    .filter(entry => entry.url !== null && entry.format !== 'style').map(entry => [entry.url, entry.integrity]))} : {})}),
                {type: 'importmap', nonce});
            const body = root.body();
            body.div({id: this.rootId});
            body.script(`import {PageBootstrap} from ${scriptJson(prefixed(prefix, this.runtimeUrl))};` +
                `await new PageBootstrap(${bootstrap}).run();`,
                {type: 'module', nonce});
            const html = document.render({doctype: true});
            return {pageId, html, nonce};
        } catch (error) {
            this.closePage(pageId, {owner});
            throw error;
        }
    }

    /** The text of a request body, `data` as bytes (an ArrayBuffer or a typed array): UTF-8, a leading
     * byte order mark removed (GC-230 §120). Bytes that are not UTF-8 are an InvalidRequest. */
    decodeBody(data) {
        try {
            return new TextDecoder('utf-8', {fatal: true}).decode(data);
        } catch (error) {
            throw new InvalidRequest('Request body is not UTF-8', {cause: error});
        }
    }

    /** Answer the request envelope `text` (TYTX) with the RPC answer, a JSONL document (GC-230 §020): the
     * envelope line, then the Bag blocks of the value. Throws only InvalidRequest; every other failure is an
     * outcome in the answer, a value that TYTX cannot serialise included. `identity` is the identity of this
     * call (for example the avatar of a login), supplied by the host to the fresh Page and evaluateAuth; the
     * server keeps nothing of it between calls. */
    async call(text, {owner = null, identity = null} = {}) {
        const request = parseRequest(text);
        const response = {id: request.id, contentType: request.contentType};
        try {
            const value = (await this.#run(request, owner, identity, response)) ?? null;
            const blocks = isBlockValue(value) ? [value] : [];
            if (!blocks.length) response.value = value;
            return this.#encodeResponse(response, blocks, request.pageId);
        } catch (error) {
            delete response.value;
            delete response.icons;
            delete response.metaformats;
            response.error = {code: OUTCOME_CODES.get(error?.constructor) ?? 'application_error',
                name: error?.name ?? 'Error', message: error?.message ?? String(error)};
            if (gramlotDev() === 'DEBUG') response.error.details = error?.stack;
        }
        return writeAnswer(response, []);
    }

    /** The RPC answer of `response` and `blocks`, every resolver in it signed with the secret of the page
     * (GC-230 §015). A page closed during the call has no secret: its resolvers stay unsigned, and the
     * `resolver` request refuses them. */
    #encodeResponse(response, blocks, pageId) {
        const record = this.pages.get(pageId);
        return writeAnswer(response, blocks, record ? record.secret : null);
    }

    /** Run the server resolver of a `resolver` request and return its value: `params` carries the `payload`
     * the page received and the read-time `kwargs`. The payload must carry a valid signature of this page;
     * any other payload answers `not_authorized` (GC-230 §015). */
    async #runResolver(page, secret, name, params) {
        if (name !== 'load') throw new EndpointNotFound(`Unknown resolver request: ${name}`);
        let resolver;
        try {
            resolver = decodeResolver(params.payload, secret);
        } catch (error) {
            if (error instanceof SignatureError || error instanceof BagSerializationError) {
                throw new NotAuthorized('Invalid resolver token', {cause: error});
            }
            throw error;
        }
        if (resolver === null) throw new NotAuthorized('Invalid resolver token');
        return resolver.resolve(params.kwargs ?? {});
    }

    /**
     * Run a checked request on a page of its owner that has not expired: the value of the response. While the
     * call is in progress the page does not expire. The end of the call renews the page, whatever the outcome
     * of the method; any other call renews nothing (GC-230 §010).
     */
    async #run(request, owner, identity, response) {
        this.prune();
        const {pageId} = request;
        const record = this.pages.get(pageId);
        if (!record || record.owner !== owner) throw new PageExpired('Unknown, expired or unowned page');
        this.pageCalls.set(pageId, (this.pageCalls.get(pageId) ?? 0) + 1);
        try {
            return await this.#runCall(record, request, owner, identity, response);
        } finally {
            const calls = this.pageCalls.get(pageId) - 1;
            if (calls) this.pageCalls.set(pageId, calls);
            else this.pageCalls.delete(pageId);
            const current = this.pages.get(pageId);
            if (current) current.expires = this.#expiry();
        }
    }

    /**
     * Run the fragment or endpoint of the request on the page of `record`. `name` is `main` with optional
     * middleware, a method of the page or a path `a.b.c.method` read from the page (`resolveDeclared`) that
     * `nameSyntax` matches; an explicit method rule takes precedence over the root page's
     * `pageAuthTags()` default.
     */
    async #runCall(record, {pageId, contentType, name, params, language = this.constructor.sourceLanguage}, owner, identity, response) {
        const page = this.#pageForCall(pageId, record, owner, identity);
        if (contentType === 'upload') return this.#uploadControl(page, pageId, owner, identity, name, params);
        if (contentType === 'resolver') return this.#runResolver(page, record.secret, name, params);
        const source = contentType === 'source';
        let instance = page;
        let callable = page.main;
        let rule = null;
        if (!source || name !== 'main') {
            const marker = source ? SOURCE_METHOD : ENDPOINT_METHOD;
            const declared = this.nameSyntax.matches(name) ? resolveDeclared(page, name, marker) : null;
            if (!declared) {
                throw source ? new SourceNotFound(`Unknown Source method: ${name}`)
                    : new EndpointNotFound(`Unknown endpoint: ${name}`);
            }
            ({instance, method: callable} = declared);
            rule = callable[marker].auth;
        }
        const refused = this.#authOutcome(rule ?? page.pageAuthTags(), owner, identity);
        if (refused !== null) {
            const Refusal = [NotAuthenticated, NotAuthorized].find(ErrorClass => OUTCOME_CODES.get(ErrorClass) === refused);
            throw new Refusal(`Access refused: ${name}`);
        }
        const {sourceLanguage, localizer} = this.constructor;
        let translate = null;
        if (localizer !== null) {
            if (typeof language !== 'string' || !/^[a-z]{2,3}$/.test(language))
                throw new InvalidRequest('Invalid Source language');
            page.language = language;
            const lookup = localizer(language);
            if (!source) page.localizer = resultLocalizer(lookup);
            const cache = new Map();
            translate = marked => {
                if (!cache.has(marked)) cache.set(marked, lookup(marked));
                return cache.get(marked);
            };
        }
        if (!source) return localizeData(await callable.call(instance, params), translate);
        const {_inheritedAttributes: inherited, ...sourceParams} = params;
        const Builder = this.preparedBuilder(record.PageClass.sourceBuilder, this.pageCollections(record.PageClass));
        const builder = new Builder(name,
            {page, ...(localizer === null ? {} : {sourceLanguage}), auth: elementRule => this.#authOutcome(elementRule, owner, identity), nameSyntax: this.nameSyntax});
        // remote with sendInheritedAttributes: the _root_ node above the fragment carries them, so every
        // node of the fragment inherits them, as the root_wrapper of legacy makeRoot.
        if (inherited !== undefined) builder.source.parentNode.setAttr(inherited, false);
        const value = name === 'main' && Object.hasOwn(sourceParams, 'wrapper')
            ? await wrappedMain(page, sourceParams)(builder.root)
            : await callable.call(instance, builder.root, sourceParams);
        if (value !== undefined && value !== null) throw new TypeError('Source methods populate root and return no value');
        const icons = page._icons.definitions();
        if (Object.keys(icons).length) response.icons = icons;
        const metaformats = page._metaformats.definitions();
        if (Object.keys(metaformats).length) response.metaformats = metaformats;
        return builder.wireSource(translate);
    }

    #uploadOperation(page, operation, owner, identity) {
        const declared = this.nameSyntax.matches(operation) ? resolveDeclared(page, operation, UPLOAD_METHOD) : null;
        if (!declared) throw new EndpointNotFound(`Unknown upload operation: ${operation}`);
        const refused = this.#authOutcome(declared.method[UPLOAD_METHOD].auth, owner, identity);
        if (refused) throw new (refused === 'not_authenticated' ? NotAuthenticated : NotAuthorized)(`Access refused: ${operation}`);
        return declared;
    }

    async #uploadControl(page, pageId, owner, identity, name, params) {
        if (!this.uploads) throw new EndpointNotFound('Upload is unavailable');
        await this.uploads.expire();
        this.prune();
        if (this.pages.get(pageId)?.owner !== owner) throw new PageExpired('Unknown, expired or unowned page');
        if (name === 'prepare') {
            if (Object.keys(params).sort().join(',') !== 'metadata,operation') throw new TypeError('Invalid upload preparation');
            const {operation, metadata} = params;
            if (typeof operation !== 'string' || !isMapping(metadata) ||
                Object.keys(metadata).sort().join(',') !== 'context,fields,mediaType,name,size' ||
                typeof metadata.name !== 'string' || typeof metadata.mediaType !== 'string' ||
                !Number.isSafeInteger(metadata.size) || metadata.size < 0 || !isMapping(metadata.fields) || !isMapping(metadata.context)) {
                throw new TypeError('Invalid upload metadata');
            }
            const {instance, method} = this.#uploadOperation(page, operation, owner, identity);
            const target = await method.call(instance, metadata);
            let registered = false;
            try {
                this.prune();
                if (this.pages.get(pageId)?.owner !== owner) throw new PageExpired('Unknown, expired or unowned page');
                this.#uploadOperation(page, operation, owner, identity);
                const grant = await this.uploads.prepare({pageId, owner, operation, target, size:metadata.size});
                registered = true;
                this.prune();
                if (this.pages.get(pageId)?.owner !== owner) {
                    await this.uploads.closePage(pageId, owner);
                    throw new PageExpired('Unknown, expired or unowned page');
                }
                return grant;
            } catch (error) {
                if (target instanceof UploadTarget && !registered) await target.abort();
                throw error;
            }
        }
        if (!['status','cancel'].includes(name) || Object.keys(params).join(',') !== 'transferId') throw new TypeError('Invalid upload control');
        const record = this.uploads.record(params.transferId, pageId, owner);
        this.#uploadOperation(page, record.operation, owner, identity);
        return name === 'status' ? record.transfer.checkpoint() : record.transfer.abort();
    }

    /** Admit a single binary upload; adapters provide the current request identity. */
    admitUpload({pageId, owner = null, identity = null, transferId, authorization}) {
        this.prune();
        if (!this.uploads) throw new EndpointNotFound('Upload is unavailable');
        const record = this.pages.get(pageId);
        if (!record || record.owner !== owner) throw new PageExpired('Unknown, expired or unowned page');
        const page = this.#pageForCall(pageId, record, owner, identity);
        const upload = this.uploads.record(transferId, pageId, owner);
        this.#uploadOperation(page, upload.operation, owner, identity);
        const transfer = this.uploads.admit(transferId, pageId, owner, authorization);
        record.expires = this.#expiry();
        return transfer;
    }

    /** Close the page named by the close message `text`, `{"pageId": string}` as JSON, when `owner`
     * owns it (GC-230 §125); an unknown or unowned page is left as it is. A text that is not JSON, or
     * whose pageId is not a string, is an InvalidRequest. */
    close(text, {owner = null} = {}) {
        let message;
        try {
            message = JSON.parse(text);
        } catch (error) {
            throw new InvalidRequest('Close message is not JSON', {cause: error});
        }
        if (!isMapping(message) || typeof message.pageId !== 'string') {
            throw new InvalidRequest('Close message pageId must be a string');
        }
        this.closePage(message.pageId, {owner});
    }

    closePage(pageId, {owner = null} = {}) {
        const record = this.pages.get(pageId);
        if (record && record.owner === owner) {
            this.pages.delete(pageId);
            record.store?.close();
            void this.uploads?.closePage(pageId, owner);
        }
    }

    /** Forget every registered page; adapters call it on shutdown. */
    closeAll() {
        for (const [pageId, record] of this.pages) this.closePage(pageId, {owner:record.owner});
        for (const store of this.sharedStores.values()) store.close();
        this.sharedStores.clear();
    }

}
