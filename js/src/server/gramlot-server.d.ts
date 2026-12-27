import type {UploadTransfer} from './upload.js';
/**
 * The neutral server: registers pages and builds their Sources, with no HTTP engine.
 *
 * @module
 */
import type {GramlotBuilder} from '../builder/gramlot-builder.js';
import type {Page, PageApplication} from './page.js';
import type {Resources} from './resources.js';
import type {NameSyntax, NameSyntaxDescriptor} from '../builder/name-syntax.js';

export type {Resources};

/** The page is unknown, expired or owned by someone else. */
export class PageExpired extends Error {
    name: 'PageExpired';
}
/** No page exists for the requested path. */
export class PageNotFound extends Error {
    name: 'PageNotFound';
}
/** An unknown remote Source method, as the Python `SourceNotFound`. */
export class SourceNotFound extends Error {
    name: 'SourceNotFound';
}
/** No endpoint of that name, as the Python `EndpointNotFound`. */
export class EndpointNotFound extends Error {
    name: 'EndpointNotFound';
}
/** The `auth` evaluator answered `not_authenticated`. */
export class NotAuthenticated extends Error {
    name: 'NotAuthenticated';
}
/** The `auth` evaluator answered `not_authorized`. */
export class NotAuthorized extends Error {
    name: 'NotAuthorized';
}
/** A request envelope that is not `{id, pageId, contentType, name, params}`, as the Python `InvalidRequest`. */
export class InvalidRequest extends Error {
    name: 'InvalidRequest';
}
/** The page registry is full. */
export class ServerCapacity extends Error {
    name: 'ServerCapacity';
}

/** The outcome of a refused `auth` rule, or null when the call may proceed. */
export type AuthOutcome = 'not_authenticated' | 'not_authorized' | null;

/** Prepared artifact metadata, also accepted by Page.gramlots. */
export interface PreparedCollection {
    name: string;
    buildId: string;
    grammar: Record<string, unknown>;
    module: string;
    css: string[];
    dependencies: string[];
    /** The local copy of each third-party library the artifact ships, by library name (GC-325 §165). */
    libraries?: Record<string, string>;
}

import type {PageStore} from './page-store.js';

/** The options of a `GramlotServer`. */
export interface GramlotServerOptions {
    siteIcons?: import('../gramlot.js').SiteIcons;
    /** URL of the runtime bundle. */
    runtimeUrl?: string;
    /** URL of the request envelopes. */
    rpcUrl?: string;
    websocketUrl?: string | null;
    uploadUrl?: string | null;
    /** URL of the page close endpoint. */
    closeUrl?: string;
    /** Id of the root element of the page. */
    rootId?: string;
    /** Seconds a page lives after its last use: opening it and each call that names it for its owner renew it. */
    pageTtl?: number;
    /** Maximum number of registered pages. */
    maxPages?: number;
    /** Custom collections added to the packaged standards: Builder grammar and root-relative module URL. */
    collections?: PreparedCollection[];
    /** Enable upload control only when the adapter provides a binary transport. */
    uploadsEnabled?: boolean;
    /** The base theme of every page, a folder of the core themes, or false for none; default `gramlot-base`. */
    cssTheme?: string | false;
    /** Where the pages take the third-party libraries of the components: jsDelivr or the local copies; default `cdn`. */
    librarySource?: 'cdn' | 'local';
}

/** The result of `registerPage`. */
export interface RegisteredPage {
    locale?: string;
    timeZone?: string;
    /** The id of the registered page. */
    pageId: string;
    /** The title of the page. */
    title: string;
    /** The resources of the page, in load order. */
    resources: Resources;
    /** The name syntax of the server, as the bootstrap carries it. */
    nameSyntax: NameSyntaxDescriptor;
}

/** The result of `openPage`. */
export interface OpenedPage {
    /** The id of the registered page. */
    pageId: string;
    /** The bootstrap HTML document. */
    html: string;
    /** The nonce of the inline scripts, for the Content Security Policy. */
    nonce: string;
}

/**
 * Neutral server: no Node or Bun imports and no server startup side effects. The core never
 * searches files: override `resolvePage` and `resolveResources` in concrete integrations.
 */
export class GramlotServer {
    static sourceLanguage: string | null;
    static localizer: ((language: string) => (marked: string, values?: Record<string, unknown>) => string | null) | null;
    /** URL of the runtime bundle. */
    runtimeUrl: string;
    /** Shared optional Markdown module, alongside the runtime. */
    readonly markdownUrl: string;
    /** Optional inspector module, alongside the runtime. */
    readonly inspectorUrl: string;
    /** URL of the request envelopes. */
    rpcUrl: string;
    websocketUrl: string | null;
    /** The object that gives the pages the API of the application (`storage`), or null. The server keeps a weak reference to it. */
    application: PageApplication | null;
    uploadUrl: string | null;
    /** URL of the page close endpoint. */
    closeUrl: string;
    /** Id of the root element of the page. */
    rootId: string;
    /** Seconds a page lives after its last use: opening it and each call that names it for its owner renew it. */
    pageTtl: number;
    /** Maximum number of registered pages. */
    maxPages: number;
    /** The base theme of every page, or false for none. */
    cssTheme: string | false;
    /** The registered pages by id. */
    pages: Map<string, {PageClass: typeof Page; path: string; owner: unknown; expires: number}>;
    /** The number of calls in progress by page id; a page with a call in progress does not expire. */
    pageCalls: Map<string, number>;
    /** Create a server. */
    /** Resolve class-local declarations and their named dependencies, base first. */
    pageCollections(PageClass: typeof Page): PreparedCollection[];
    /** Environment-local Page class; the imported class remains unchanged. */
    environmentPage(PageClass: typeof Page): typeof Page;
    collectionGraph(collections: PreparedCollection[]): PreparedCollection[];
    /** The URL of the local copy of each library the collections ship: the first collection that ships it provides it. */
    libraryModules(collections: PreparedCollection[]): Record<string, string>;
    /** The builder class of `collections`, its class schema prepared once per process and shared without a copy. */
    preparedBuilder(Builder: typeof GramlotBuilder, collections: PreparedCollection[]): typeof GramlotBuilder;
    constructor(options?: GramlotServerOptions);
    /** The Page class of `path`, or `PageNotFound`. */
    pageManifest(options?: {prefix?: string}): Promise<Record<string, unknown>>;
    resolvePage(path: string): Promise<typeof Page>;
    supportsPage(PageClass: typeof Page): boolean;
    /** The resources of the page at `path` in load order and without mount prefix, or `PageNotFound`. */
    resolveResources(path: string, PageClass: typeof Page): Promise<Resources>;
    /** The capabilities announced in the bootstrap; none in the base server. */
    get capabilities(): string[];
    /** The syntax of the method names a request may carry, announced in the bootstrap; the core default `NAME_SYNTAX`. */
    get nameSyntax(): NameSyntax;
    /** The URL of the module of the browser ServerAdapter class, or null for the HTTP ServerAdapter of the core. */
    get serverAdapter(): string | null;
    /** null when a target with `rule` may run for `owner` with the `identity` of the call; the base server refuses any rule. */
    evaluateAuth(rule: string | null, options?: {owner?: unknown; identity?: unknown}): AuthOutcome;
    /** Drop the expired pages. */
    prune(): void;
    /** Where the pages take the third-party libraries of the components. */
    librarySource: 'cdn' | 'local';
    /** The origins the pages load third-party libraries from: the CDN origin with `cdn`, else none. */
    get libraryOrigins(): string[];
    /** The page policy: `{nonce}` replaced and the library origins added to the directives of scripts and connections. */
    contentSecurityPolicy(policy: string, nonce: string): string;
    /** The CSS URL of the theme of a page class, in an array, or an empty array. */
    themeCss(PageClass: typeof Page): string[];
    /** The CSS of the theme mode and the theme background of the starting HTML of a page class, or null. Static for each theme. */
    pageBackgroundStyle(PageClass: typeof Page): string | null;
    /** The file of a `/themes/<path>` URL path whose real path is a file of the core themes, or null. Node.js and Bun only. */
    themeFile(path: string): Promise<string | null>;
    /** Register a page independently of its HTTP or Worker transport; `<path>/index.html` registers `<path>/`. */
    registerPage(path: string, options?: {owner?: unknown; prefix?: string; websocketUrl?: string | null}): Promise<RegisteredPage>;
    /** Register the page and return its bootstrap; `prefix` is the mount prefix added to root-relative URLs. */
    openPage(path: string, options?: {owner?: unknown; prefix?: string; websocketUrl?: string | null}): Promise<OpenedPage>;
    /** The text of a request body: UTF-8, a leading byte order mark removed; other bytes throw `InvalidRequest`. */
    decodeBody(data: ArrayBuffer | ArrayBufferView): string;
    /** Answer the request envelope `text` (TYTX) with the response envelope (TYTX); throws only `InvalidRequest`. `identity` is the trusted identity of this call, supplied to the fresh Page and `evaluateAuth`. */
    call(text: string, options?: {owner?: unknown; identity?: unknown}): Promise<string>;
    /** Admit the next block after owner and operation authorization checks. */
    admitUpload(options: {pageId: string; transferId: string; authorization: string; owner?: unknown; identity?: unknown}): UploadTransfer;
    /** Close the page named by the close message `text` (`{"pageId": string}` as JSON) when `owner` owns it; throws `InvalidRequest`. */
    close(text: string, options?: {owner?: unknown}): void;
    /** Forget a registered page when `owner` owns it. */
    closePage(pageId: string, options?: {owner?: unknown}): void;
    /** Forget every registered page; adapters call it on shutdown. */
    closeAll(): void;
    resolvePageStore(PageClass: typeof Page, path: string): typeof PageStore | Promise<typeof PageStore>;
    createPageStore(StoreClass: typeof PageStore, context: {pageId: string; owner: unknown}): PageStore;
    pageStore(pageId: string, context: {owner: unknown}): PageStore;
    /** The committed chat attachment `ref` of the page `pageId`, only for the page owner, or null when the page has no ChatPageStore. */
    openChatAttachment(pageId: string, ref: string, options: {owner: unknown}): Promise<{bytes: Uint8Array; type: string} | null>;
    connectPageChannel(pageId: string, send: (wire: string) => void, context: {owner: unknown; identity?: unknown}): void;
    disconnectPageChannel(pageId: string, context: {owner: unknown}): void;
    sharedStore<T extends PageStore>(key: string[], factory: () => T): T;
    closeSharedStore(key: string[]): void;
    preparePublish(text: string, context: {owner: unknown}): [string, (() => void) | null];
    publishToPage(topic: string, payload: Record<string, unknown>, context: {sourcePageId: string; pageId: string; owner: unknown}): void;
}
