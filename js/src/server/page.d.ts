/**
 * Server-side page base class, the `Exposed` base of the classes reached by a method path, and the
 * `registerSource` and `registerEndpoint` markers.
 *
 * @module
 */
import type {Bag} from '@genrojs/bag';
import type {PreparedCollection} from './gramlot-server.js';
import type {GramlotBuilder} from '../builder/gramlot-builder.js';

/** The marker of a Source method: `{auth}` on the method. */
export const SOURCE_METHOD: unique symbol;
/** The marker of an endpoint: `{auth}` on the method. */
export const ENDPOINT_METHOD: unique symbol;
/** The marker of an upload operation. */
export const UPLOAD_METHOD: unique symbol;

/** The registered Source method `name` of `page`, or null. */
export function sourceMethod(page: Page, name: string): Function | null;
/** The registered endpoint `name` of `page`, or null. */
export function endpointMethod(page: Page, name: string): Function | null;
export function uploadMethod(page: Page, name: string): Function | null;
/**
 * The method a request names, or null; `method` runs with `this` = `instance`. `name` is a method of
 * `page` or a path `a.b.c.method` read from `page`: every segment is a public attribute whose value is an
 * `Exposed` instance, and the last one is a method declared with `marker`.
 */
export function resolveDeclared(page: Page, name: string, marker: typeof SOURCE_METHOD | typeof ENDPOINT_METHOD | typeof UPLOAD_METHOD):
    {instance: Exposed, method: Function} | null;

/**
 * The base of every class whose methods a request names: `Page` and the classes of the objects reached
 * from the page by a method path (`orders.list`). It holds only the markers.
 */
export class Exposed {
    /**
     * Mark the own method `methodName` of this class as a remote Source method,
     * equivalent to the Python `@source`; call it after the class. A Source method populates
     * its `root` argument and returns nothing.
     *
     * A declared fragment is requested from code with `gramlot.src.remoteSource` (GC-230 §035);
     * the `remote` attribute requests it declaratively (GC-095 §105).
     */
    static registerSource(methodName: string, options?: {auth?: string | null}): void;
    /** Mark the own method `methodName` of this class as an endpoint called with
     * `contentType: 'data'`, equivalent to the Python `@endpoint`; call it after the class. */
    static registerEndpoint(methodName: string, options?: {auth?: string | null}): void;
    static registerUpload(methodName: string, options?: {auth?: string | null}): void;
}

/** Server-side page base; unrelated to browser view components. */
export class Page extends Exposed {
    pageStore<T>(callback: (bag: Bag) => T | Promise<T>, options?: {pageId?: string; path?: string}): Promise<T>;
    addIcon(name: string, asset: string): void;
    /** Register a page-local boolean metaformat, read as `#name` in a format. */
    addMetaformat(name: string, format: string): void;
    /** Trusted host identity of the current invocation, or null. */
    readonly requestIdentity: unknown;
    /** The application that serves the page, or null. The server sets it before it calls a method of the page. */
    application: PageApplication | null;
    static requires: {db?: string[]; storage?: string[]; server?: string[]};
    readonly storage: PageStorage;
    readonly db: PageDb;
    readonly asyncDb: PageDb;
    getDb(name: string): PageDb;
    getAsyncDb(name: string): PageDb;
    /** Default server rule for main and Source/endpoint methods without an explicit rule. */
    pageAuthTags(): string | null;
    /** The title of the page document. */
    canSaveSiteIcons(): boolean;
    saveSiteIcons(params: {selection:import('../gramlot.js').SiteIcons}): Promise<null>;
    saveThemeIconPreset(params: {theme:string; preset:import('../gramlot.js').SiteIconPreset}): Promise<null>;
    static title: string;
    /** Class-local prepared collections; inherited declarations accumulate. */
    static gramlots: PreparedCollection[];
    language?: string;
    /** Place the returned value directly in a data RPC result. Available with a configured localizer. */
    localizer?: (marked: string, values: Record<string, unknown>) => unknown;
    static locale: string | null;
    static timeZone: string | null;
    static installable: boolean;
    static appIcon: string | null;
    manifest(options?: {baseUrl?: string}): Record<string, unknown> | Promise<Record<string, unknown>>;
    /** CSS URLs of the page, loaded after its theme. */
    static css: string[];
    /** The theme of the page: null takes the base theme of the server, a theme name replaces it, false loads none. */
    static css_theme: string | false | null;
    /** Comma-separated names of the CSS resources of the page. */
    static css_requires: string;
    /** Comma-separated names of the JS resources of the page. */
    static js_requires: string;
    /** The URL of the file of the class. `GramlotFileServer` writes it on the page class that it loads. A class in
     * another file that declares `css_requires` or `js_requires` has `static module_url = import.meta.url`. */
    static module_url?: string;
    /** The JavaScript file that the page loads without a declaration: `{page}` is the name of the page file. */
    static js_auto_requires: string;
    /** The builder class that authors the Source of the page. */
    static sourceBuilder: typeof GramlotBuilder;
    slot_searchOn(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_picker(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_addrow(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_duprow(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_delrow(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_export(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_printRows(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_advancedTools(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_configurable(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_gridsemaphore(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_chart(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): void;
    slot_navigation(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_first(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_prev(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_next(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_last(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_dismiss(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_formcommands(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_delete(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_add(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_revert(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_discard(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_save(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_locker(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_semaphore(bar: import('../builder/gramlot-builder.js').GramlotSourceNode): void;
    slot_stackButtons(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): import('../builder/gramlot-builder.js').GramlotSourceNode;
    slot_parentStackButtons(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): import('../builder/gramlot-builder.js').GramlotSourceNode;
    slot_languageSelector(bar: import('../builder/gramlot-builder.js').GramlotSourceNode, options?: Record<string, unknown>): import('../builder/gramlot-builder.js').GramlotSourceNode;
    /** The id of the page, set by the server. */
    pageId?: string;
    /** Populate the `main` Source in `root`; subclasses must implement it. */
    main(root: unknown): void | Promise<void>;
}

export {SettingsPane} from './settings-pane.js';
export {IndexPage} from "./index-page.js";
export {AppSwitcher, MultiFramePage} from "./multi-frame-page.js";
export {IndexLogic, mountIndexPage} from "../index-page-runtime.js";

export {FramePage} from "./frame-page.js";
export {ServerAdapter} from "../server-adapter.js";
/** The typed literals a page authors, the same names as in the browser entry point: a Bag, and an exact Decimal
 * made with `createDecimal('12.50')`. A date or a time is a `Date`; TYTX types it from its content. */
export {Bag, BagNode} from "@genrojs/bag";
export {createDecimal} from "@genrojs/tytx";

export {codeMirrorWithOptions} from '../components/editor-options.js';

export {fileSystemTree, FileSystemLogic, FileSystemController, DirectoryResolver} from "../filesystem.js";
export {IdeLogic} from "../ide-runtime.js";

export {treeStore, TreeStore, TreeStoreResolver, TreeStoreLogic} from '../tree-store.js';
export {UploadTarget} from './upload.js';


export {PageStore} from './page-store.js';

export {ChatPane, ChatPageStore} from './chat.js';

export type ServiceCapabilities = {base: Record<string,boolean>; extended: Record<string,boolean>};
type CapabilityOptions = {base?: string[] | true; extended?: string[] | true};
export function dbCapabilities(options?: CapabilityOptions): ServiceCapabilities;
export function storageCapabilities(options?: CapabilityOptions): ServiceCapabilities;
export interface PageDb {
    capabilities: ServiceCapabilities;
    pkey(table: string): string | Promise<string>;
    saveRecord(table: string, pkey: string | number, data: Record<string,unknown>): string | number | Promise<string | number>;
    deleteRecord(table: string, pkey: string | number): number | Promise<number>;
    deleteSelection(table: string, pkeys: (string | number)[]): number | Promise<number>;
    captionField(table: string): string | Promise<string>;
    query(table: string, columns: string[], where: [string,string,unknown][], orderBy: string[],
          limit: number | null): Record<string,unknown>[] | Promise<Record<string,unknown>[]>;
    table(name: string): unknown;
    migrationPlan(...args: unknown[]): unknown;
    migrate(...args: unknown[]): unknown;
}
export interface PageStorage {
    capabilities: ServiceCapabilities;
    addMount(options: object): unknown;
    hasMount(name: string): boolean;
    node(path: string): unknown;
}
export interface PageApplication {
    dbCapabilities: ServiceCapabilities;
    db: PageDb;
    asyncDb: PageDb;
    storage: PageStorage;
    getDb(name: string): PageDb;
    getAsyncDb(name: string): PageDb;
}
export interface UnsupportedDb extends PageDb {}
export class UnsupportedDb {}
export interface UnsupportedStorage extends PageStorage {}
export class UnsupportedStorage {}
