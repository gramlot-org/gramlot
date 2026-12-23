import type {CommandRegistry} from './commands.js';
/**
 * One Gramlot page in the browser.
 *
 * @module
 */
import type {DomElement, DomDocument, DomEvent, DomWindow} from './dom.d.ts';
import type {Bag} from '@genrojs/bag';
import type {createDecimal} from '@genrojs/tytx';
import type {SourceBagNode} from '@genrojs/builders';
import type {RpcTransport} from './handlers/rpc-handler.js';
import type {ServerAdapter} from './server-adapter.js';
import type {NameSyntaxDescriptor} from './builder/name-syntax.js';
import type {SourceHandler} from './handlers/source-handler.js';
import type {RpcHandler} from './handlers/rpc-handler.js';
import type {DomHandler} from './handlers/dom-handler.js';
import type {DeviceHandler} from './handlers/device-handler.js';
import type {UtilitiesHandler} from './handlers/utilities-handler.js';
import type {DevHandler} from './handlers/dev-handler.js';

/** The options of a `Gramlot` instance. */
export interface SiteIconPreset {
    icon: {color:string; size:number; opacity:number};
    iconHover: Omit<SiteIconPreset['icon'], 'size'>;
    box: {background:string; border:boolean; outline:string; radius:number; padding:number};
    boxHover: Omit<SiteIconPreset['box'], 'radius' | 'padding'>;
    iconSelected: SiteIconPreset['iconHover'];
    iconChecked: SiteIconPreset['iconHover'];
    boxSelected: SiteIconPreset['boxHover'];
    boxChecked: SiteIconPreset['boxHover'];
}
export interface SiteIcons {
    sets?: string[];
    names?: string[];
    assets?: Record<string, string>;
}

export interface GramlotOptions {
    /** Leave the host document's viewport configuration intact. */
    embedded?: boolean;
    siteIcons?: SiteIcons;
    siteIconPresets?: Record<string, SiteIconPreset>;
    /** Experimental shared family WebSocket for PageStore synchronization and asynchronous RPC. */
    websocketUrl?: string | null;
    /** Language of the package authoring localized Source. */
    sourceLanguage?: string | null;
    /** Formatting locale of this page; null/omitted uses the browser locale. */
    locale?: string | null;
    /** Timezone for instants; null/omitted uses the browser timezone. */
    timeZone?: string | null;
    /** The id of the server page, as registered by the server. */
    pageId?: string;
    /** The URL of the rpc endpoint that receives the envelopes. */
    uploadUrl?: string | null;
    rpcUrl?: string;
    /** The URL of the page close endpoint. */
    closeUrl?: string;
    /** The id of the root element that receives the page. */
    rootId?: string;
    /** The capabilities announced by the server in the bootstrap. */
    capabilities?: string[];
    /** The root element; when null it is looked up by `rootId`. */
    element?: DomElement | null;
    /** The document of the page. */
    document?: DomDocument;
    /** A transport, or `false` for an instance with no server transport; null takes the one of `serverAdapter`. */
    transport?: RpcTransport | false | null;
    /** Grammar collections loaded into the builder. */
    collections?: unknown[];
    /** The server-dependent behaviour the core consults; the HTTP `ServerAdapter` of the core by default. */
    serverAdapter?: ServerAdapter;
    /** The name syntax the server declared in the bootstrap; null for the core default `NAME_SYNTAX`. */
    nameSyntax?: NameSyntaxDescriptor | null;
}

/** The lifecycle state of a `Gramlot` instance. */
export type GramlotState = 'ready' | 'loading' | 'started' | 'failed' | 'disposed';

/** Opaque registration returned by subscribe; meaningful only to its owning page. */
export interface SubscriptionHandle { readonly __subscriptionHandle: unique symbol; }

/** Bounded formatting subset. Call options override the page context. */
export interface FormatOptions {
    /** Numeric pattern or temporal short (default), medium, long, full. */
    pattern?: string;
    locale?: string;
    /** Overrides value inference; does not coerce strings or other incompatible values. */
    dtype?: 'L' | 'R' | 'N' | 'D' | 'H' | 'DHZ';
    /** Overrides the page timezone for DHZ; D/H do not shift. */
    timeZone?: string;
    /** Wrap formatted text using {}. Null and an empty zero section bypass the mask. */
    mask?: string;
    /** ISO 4217 code of the currency whose symbol replaces ¤ in a numeric pattern. */
    currency?: string;
}

/**
 * Legacy-shaped publication. Frame forwarding follows synchronous local delivery.
 * `iframe: '*'` sends to all the child pages; each child page sends it to its own child pages.
 */
export type Publication = string | {topic: string; nodeId: string} |
    {topic: string; parent?: boolean; iframe?: string | SourceBagNode; pageId?: string; server?: boolean};

/**
 * The record of the publication `ext_data_change`: one change of a Data path that this page subscribed in
 * another page with `dataSubscriber`. `path` is the path in the page that sent the record. The subscriber
 * reads that page in `metadata.pageId`.
 */
export interface ExtDataChange {
    path: string; evt: 'ins' | 'upd_value' | 'upd_value_attr' | 'upd_attrs' | 'del';
    value: unknown; attr: Record<string, unknown>; index: number | null;
}

/** One Gramlot page: lifecycle, Data and the four proxies `src`, `rpc`, `dom`, `utl`. */
export class Gramlot {
    readonly commands: CommandRegistry;
    locale: string;
    timeZone: string;
    /** The id of the server page. */
    pageId: string | undefined;
    uploadUrl: string | null;
    /** The capabilities announced by the server in the bootstrap, frozen. */
    capabilities: readonly string[];
    /** The server-dependent behaviour the core consults (the transport); not a proxy, page authors do not call it. */
    serverAdapter: ServerAdapter;
    /** The root group of the named logic of the page. */
    logic: unknown;
    /** The Source and every change of it. */
    src: SourceHandler;
    /** The Data Bag of the page. */
    data: Bag;
    dvc: DeviceHandler;
    /** The exchange with the server. */
    rpc: RpcHandler;
    /** The DOM and its correspondence with the Source. */
    dom: DomHandler;
    /** Page utilities grouped by theme. */
    utl: UtilitiesHandler;
    /** The development tools of the page: `openInspector`. */
    dev: DevHandler;
    /** The lifecycle state. */
    state: GramlotState;
    /** The controller aborted on dispose; its abort aborts every call of `rpc` in flight. */
    abort: AbortController;
    /** The pending `start` promise, while loading. */
    loading?: Promise<Gramlot> | null;
    /** The window whose `pagehide` disposes the page; set when the page has a transport. */
    window?: DomWindow;
    /** The `pagehide` listener that disposes the page with a beacon; set when the page has a transport. */
    pagehide?: (event: DomEvent) => void;
    /** Create the page instance; the construction order is the one of the source plan. */
    constructor(options?: GramlotOptions);
    /** Publish one named payload; forwarding uses postMessage and requires a ready page. */
    /**
     * Add the members of `object` to the proxy `gramlot.<name>` and return the proxy; the first call creates it.
     * `logic` is the page logic. A member of `gramlot` that this method did not create is an error.
     */
    addProxy(name: string, object: Record<string, unknown>): Record<string, unknown>;
    /** Remove the proxy `gramlot.<name>` that `addProxy` created; `logic` removes the methods of the page logic. */
    clearProxy(name: string): void;
    /** The `{group, method}` of the path `gramlot.<proxy>.<method>` of a proxy that `addProxy` created. */
    proxyMethod(name: string, node: SourceBagNode): {group: object; method: (...args: unknown[]) => unknown};
    publish(topic: {topic: string; server: true; pageId?: string}, payload?: Record<string, unknown>): Promise<'ok'>;
    publish(topic: Publication, payload?: Record<string, unknown>): void | Promise<'ok'>;
    /** Subscribe to a local page topic, synchronously in registration order. */
    registerDocument(document:Document):void;
    getCollection(name:string): {readonly name:string; toDocument():unknown; register(window:Window):void} | undefined;
    subscribe(topic: string, callback: (payload: Record<string, unknown>, metadata: {pageId?: string}) => unknown): SubscriptionHandle;
    /** Remove a registration; repeating removal of an owned handle is harmless. */
    unsubscribe(registration: SubscriptionHandle): void;
    /** Show a localized confirmation for 1.5 seconds without taking focus. */
    toast(message: string): void;
    /** Format a number, Date or null. Explicit dtype overrides TYTX-style Date inference. */
    format(value: number | Date | ReturnType<typeof createDecimal> | null, options?: string | FormatOptions): string;
    /** Load `main` from the server and mount it; resolves with the instance. */
    start(): Promise<Gramlot>;
    /** Request `main` from the transport and mount it. */
    loadMain(): Promise<Gramlot>;
    /** Dispose the page: abort requests, close bindings and the renderer, and close the server page. */
    dispose(): void;
}
