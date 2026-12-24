/**
 * The browser entry point of Gramlot: declarative HTML and SVG interfaces with live data binding.
 * It exports the page instance (`Gramlot`), the bootstrap that starts it, the builder and the
 * renderers, the transport, the four handlers and `gramlot.utl.inout`, and re-exports `Bag`, `BagNode` and `createDecimal` from the Bag and TYTX libraries.
 *
 * @module
 */
export {Gramlot} from './gramlot.js';
export {Handler} from './handlers/handler.js';
export {SourceHandler} from './handlers/source-handler.js';
export {RpcHandler} from './handlers/rpc-handler.js';
export {DomHandler} from './handlers/dom-handler.js';
export {UtilitiesHandler} from './handlers/utilities-handler.js';
export {DevHandler} from './handlers/dev-handler.js';
export type {SiteIcons, GramlotOptions, GramlotState, Publication, SubscriptionHandle, FormatOptions} from './gramlot.js';
export {PageBootstrap} from './bootstrap.js';
export type {PageBootstrapOptions, PageResources} from './bootstrap.js';
export {Exposed, Page, codeMirrorWithOptions} from './server/page.js';
export {GramlotBuilder} from './builder/gramlot-builder.js';
export type {GramlotSourceNode, GramlotSourceBag} from './builder/gramlot-builder.js';
export {GramlotRenderer} from './renderer/gramlot-renderer.js';
export {GramlotHtmlRenderer} from './renderer/gramlot-html-renderer.js';
export {GramlotSvgRenderer} from './renderer/gramlot-svg-renderer.js';
export {Bag, BagNode} from '@genrojs/bag';
export {default as createDOMPurify} from 'dompurify';
export {loadMarkdown} from './markdown-loader.js';
export function renderMarkdownHtml(text: string, document: Document): Promise<string>;
export declare function withFrameQuery(attrs: Record<string, unknown> & {src: string}): Record<string, unknown> & {src: string};
export {createDecimal, toTytx, fromTytx, fromTytxIter} from '@genrojs/tytx';
export {References} from './references.js';
export type {SourceReference} from './references.js';
export {HttpTransport} from './http-transport.js';
export {ServerAdapter} from './server-adapter.js';
export type {Fetcher} from './http-transport.js';
export {RpcError} from './handlers/rpc-handler.js';
export type {RpcErrorOutcome, RpcTransport} from './handlers/rpc-handler.js';
export {InOut} from './inout.js';
export type {BeaconNavigator, DomDocument, DomElement, DomEvent, DomFragment, DomNode, DomWindow} from './dom.d.ts';

export {IndexPage} from "./server/index-page.js";
export {MultiFramePage} from "./server/multi-frame-page.js";
export {watchTheme} from './theme.js';
/** The weights of a hosted icon: the drawing under the theme root and the three weight variants of styling.iconWeight. */
export declare const HOSTED_ICON_WEIGHTS: readonly ['regular', 'thin', 'light', 'bold'];
/** Give the hosted icons of a document assets supplied by the host, by name and weight. */
export declare function setHostedIconAssets(document: Document,
    assets: Record<string, Partial<Record<'regular' | 'thin' | 'light' | 'bold', string>>>): void;
export {IndexLogic, mountIndexPage} from "./index-page-runtime.js";

export {getUuid, parseDateExpression} from '@genrojs/toolbox';
export {objectExtract} from './object-extract.js';
export type {DateExpressionOptions, DateExpressionResult, DateExpressionErrorCode} from '@genrojs/toolbox';

export {FramePage} from "./server/frame-page.js";
export {NavigationResolver} from "./navigation-resolver.js";

export {fileSystemTree, FileSystemLogic, FileSystemController, DirectoryResolver} from "./filesystem.js";
export {FormStore, ItemFormStore, CollectionFormStore, FormStoreLogic, formStoreOf} from "./form-store.js";
export {IdeLogic} from "./ide-runtime.js";

export {CommandRegistry} from './commands.js';
export type {CommandDefinition,CommandGroupMetadata} from './commands.js';

export {collectionBuildId, verifyCollectionArtifact} from './collection-artifact.js';

export {DeviceHandler} from './handlers/device-handler.js';
export {BrowserCameraProvider} from './browser-camera-provider.js';
export type {DeviceDatabase, DeviceOrientation, DeviceMotionEvent, DeviceProvider, DeviceClipboard, DeviceName, DeviceAudio, DeviceAudioSession, DeviceNetwork, DeviceLifecycleEvent, DeviceHapticStyle, AppInfo, DeviceLocation, DevicePhoto, DeviceBarcode, DeviceBiometrics, DeviceNotificationRequest, DeviceNotificationSchedule, DeviceNotificationEvent, DevicePushRegistration, DevicePushEvent, DeviceShortcutRequest, DeviceLinkRequest} from './handlers/device-handler.js';

export {MobileEnvironment} from './mobile-environment.js';

export {chatRender, chatComposerState, chatSend, chatDraftKey, chatCompleted, chatReset, chatResize, chatPickAttachments, chatRenderAttachments, chatRemoveAttachment} from './chat.js';

// Preserve fluent Source identity across separately prepared collection bundles.
export {sourceTarget} from '@genrojs/builders';
export {treeStore, TreeStore, TreeStoreResolver, TreeStoreLogic} from './tree-store.js';
export {UploadTarget} from './server/upload.js';

export {VisualEditorLogic, visualEditorScope} from './visual-editor.js';
export {VisualEditor} from './server/visual-editor.js';
export {SourceImport} from './server/source-import.js';
export {SourcePicker} from './source-picker.js';

/** 16 random bytes as 32 lowercase hex characters, the format of the Python `uuid4().hex` ids of the server. */
export declare function randomId(): string;

/** The libraries and runtime modules shared with prepared collections, keyed by import specifier. */
export declare const sharedModules: Readonly<Record<string, Readonly<Record<string, unknown>>>>;
/** The standard collections, carried by the runtime bundle (GC-325 §165). */
export declare const bundledCollections: ReadonlyArray<{readonly name: string; register(window: Window): void}>;
/** One third-party library of the manifest (GC-325 §160). */
export interface LibraryEntry {
    readonly packages: Readonly<Record<string, string>>;
    readonly local: string;
    readonly url: string | null;
    readonly integrity: string | null;
    readonly format: 'module' | 'style' | 'script';
    readonly global?: string;
}
/** The third-party libraries of the standard components, keyed by name. */
export declare const libraries: Readonly<Record<string, LibraryEntry>>;
/** The library `name` for a component of `document`: from jsDelivr when the document says `cdn`, else the local copy. */
export declare function loadLibrary(name: string, document: Document, localImport: () => Promise<unknown>): Promise<unknown>;

export {PageStore} from './server/page-store.js';

export {SettingsPane} from './server/settings-pane.js';
export {OptionsPane} from './server/options-pane.js';
export {ChatPane, ChatPageStore} from './server/chat.js';
