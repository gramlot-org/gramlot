/**
 * The Gramlot vocabulary and inert authoring on the shared builder grammar.
 *
 * @module
 */
import {HtmlBuilder} from '@genrojs/builders';
import type {SourceAttributes, SourceBag, SourceBagNode, ValidateNodeOptions} from '@genrojs/builders';
import type {GramlotHtmlRenderer} from '../renderer/gramlot-html-renderer.js';
import type {SourceReference} from '../references.js';
import type {RpcStoreMethods} from '../form-store.js';
import type {Page} from '../server/page.js';
import type {NameSyntax} from './name-syntax.js';

/** Gramlot Source node. */
export interface GramlotSourceNode extends SourceBagNode {
    readonly rootBuilder: GramlotBuilder;
    /** Existing shared top toolbar of a frameGrid; never creates a second bar. */
    readonly toolbar: GramlotSourceNode;
}

export interface GramlotSourceBag extends SourceBag {
    readonly rootBuilder: GramlotBuilder;
    getNode(path: string | number, isStatic?: boolean, autocreate?: boolean, defaultValue?: unknown): GramlotSourceNode | null;
}

/** Gramlot vocabulary and inert authoring on the shared builder grammar. */
export class GramlotBuilder extends HtmlBuilder {
    /** The dialect name, `'gramlot'`. */
    static _name: string;
    static containers: string[];
    languageSelector(parent: SourceBag | SourceBagNode, options?: SourceAttributes & {languages?: string, value?: string}): GramlotSourceNode;
    codeMirrorWithOptions(parent: SourceBag | SourceBagNode, options: Parameters<typeof import('../components/editor-options.js').codeMirrorWithOptions>[1]): void;
    /** Build an ordinary framePane containing center.grid; requires layout and grid. */
    frameGrid(parent: SourceBag | SourceBagNode, options: SourceAttributes & {
        storepath: string; rowMode: 'values' | 'attributes'; structpath?: string; searchOn?: boolean | string; searchHelp?: boolean; toolbar?: string;
        picker?: string; picker_storepath?: string; picker_identifier?: string; picker_columns?: string;
        picker_searchOn?: string | boolean; picker_filter?: Record<string, unknown>; picker_nodup?: boolean;
        picker_mapping?: Record<string, string>; picker_defaults?: Record<string, unknown>;
        addrow?: boolean; addrow_defaults?: Record<string, unknown> | Array<[string, Record<string, unknown>]>;
        duprow?: boolean; gridsemaphore?: boolean; table?: string; groupable?: boolean; configurable?: boolean; export?: boolean | string; printRows?: boolean; advancedTools?: boolean;
        addrow_label?: string; delrow?: boolean | 'row'; delrow_label?: string; chart?: boolean | string;
    }): SourceBagNode;
    /** Legacy formStore on a form root (PORT-0031): one dataController mounting FormStoreLogic. */
    formStore(parent: SourceBag | SourceBagNode, options: ({handler: 'memory' | 'document' | 'record'} |
        ({handler: 'rpc'; storeType: 'Collection'; parentStore: string; table?: never} & RpcStoreMethods)) & {table?: string; startKey?: string | number; storeType: 'Item' | 'Collection';
        parentStore?: string | null; locationpath?: string | null; identifier?: string; newPath?: string | null}): SourceBagNode;
    /** Legacy fsStore on a grid with rowMode attributes: a dataRpc to the host method getFileSystemSelection. */
    fsStore(parent: SourceBagNode, options: SourceAttributes & {folders: string; include?: string; columns?: string | null; childname?: string}): SourceBagNode;
    frameForm(parent: SourceBag | SourceBagNode, options: SourceAttributes & {frameCode: string; datapath: string;
        store: 'memory' | 'record'; table?: string; store_startKey?: string | number; store_locationpath?: string; toolbar?: string}): SourceBagNode;
    /** Legacy linkedForm on a grid, in a dialog, palette or panel; returns the form frame (`form.record` is the record pane). */
    linkedForm(parent: SourceBagNode, options: SourceAttributes & ({store: 'memory' | 'document' | 'record'} |
        ({store: 'rpc'; table?: never} & RpcStoreMethods)) & {frameCode: string; datapath: string; table?: string;
        attachTo?: SourceBag | SourceBagNode | null; formRoot?: SourceBagNode; loadEvent?: 'onRowDblClick' | 'onSelected'; handlerType?: 'dialog' | 'palette'; childname?: string | null;
        toolbar?: string; identifier?: string; newPath?: string | null}): SourceBagNode;
    /** Tag prefixes of the parent dialects, from the names of the classes above `GramlotBuilder`. */
    static get dialectPrefixes(): string[];
    /** Create a builder; `collections` are grammar documents loaded into it; `auth` evaluates the `auth` rules of the elements when the Source is serialised; `nameSyntax` checks the method names of `remote` (default `NAME_SYNTAX`). */
    constructor(name?: string | null, options?: {collections?: unknown[]; sourceLanguage?: string | null;
        auth?: ((rule: string) => null | 'not_authenticated' | 'not_authorized') | null; nameSyntax?: NameSyntax; page?: Page | null});
    readonly page: Page | null;
    /** The `auth` evaluator, or null: without it every element is serialised. */
    readonly auth: ((rule: string) => null | 'not_authenticated' | 'not_authorized') | null;
    /** The NameSyntax of the method names of `remote`: the server's, the page's, or the core default `NAME_SYNTAX`. */
    readonly nameSyntax: NameSyntax;
    /** The binding runtime of the Gramlot page that owns this builder, or null for authoring alone; set by `Gramlot` right after creating the builder. */
    binding: unknown;
    /** The node with `nodeId`; inside a Gramlot page it reads the node ids of the binding runtime. */
    nodeById(nodeId: string): GramlotSourceNode;
    /** Load a grammar document into the builder. */
    loadCollection(document: unknown): this;
    /** The schema tag of an authored name, or null; the `gramlot_` prefix and excluded declarations raise. */
    schemaTag(name: string): string | null;
    /** An element call from the proxy on a Source Bag. */
    bagCall(bag: SourceBag, tag: string, value?: unknown, attrs?: SourceAttributes): SourceBagNode;
    /** An element call from the proxy on a Source node. */
    commandOnNode(node: SourceBagNode, tag: string, value?: unknown, attrs?: SourceAttributes): SourceBagNode;
    /** Check the value of a node, rejecting the excluded attributes. */
    validateNodeValues(tag: string, value: unknown, attrs?: SourceAttributes): true;
    /** Check a Source node, rejecting the excluded attributes. */
    validateNode(node: SourceBagNode, options?: ValidateNodeOptions): true;
    /** Insert a child; a plain object value of `dataSetter` becomes a Bag. */
    setChild(bag: SourceBag, tag: string, value: unknown, attrs: SourceAttributes,
        parentOverride?: SourceBagNode | null): SourceBagNode;
    /** The string renderer of the Gramlot Source: static render, authoring stays inert. */
    readonly renderer_html: GramlotHtmlRenderer;
    /** Run `setup` on the Data and `main` on the Source root. */
    create(): void;
    /** Browser declarations are not executed by server authoring. */
    computeLogic(): void;
    /** Keep the mixed leading text when a scalar element gains children. */
    promoteNodeValue(node: SourceBagNode, oldValue: unknown, branch: SourceBag): void;
    /**
     * Create a transportable reference descriptor for an authored node. A Source node given as an
     * attribute value becomes this descriptor when the Source is rendered or serialized. The browser
     * gets the DOM element with `gramlot.dom.getDomNode(node)`.
     */
    reference(node: SourceBagNode): SourceReference;
    /**
     * The Source of `wireSource` encoded as TYTX text, to embed a Source for `startSource`. With an `auth`
     * evaluator, without the elements whose `auth` rule it refuses. An RPC answer carries `wireSource` as a
     * `.tytxl` block, not this text.
     */
    toTytx(localizer?: ((marked: string) => string | null | undefined) | null): string;
    wireSource(localizer?: ((marked: string) => string | null | undefined) | null): SourceBag;
}
