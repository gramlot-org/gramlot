/* @ts-self-types="./index.d.ts" */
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
export {PageBootstrap} from './bootstrap.js';
// A page module served for its Logic imports @gramlot/gramlot/page; the bootstrap import map points it here.
export {Exposed, Page, FramePage, codeMirrorWithOptions} from './server/page.js';
export {GramlotBuilder} from './builder/gramlot-builder.js';
export {GramlotRenderer} from './renderer/gramlot-renderer.js';
export {GramlotHtmlRenderer} from './renderer/gramlot-html-renderer.js';
export {GramlotSvgRenderer} from './renderer/gramlot-svg-renderer.js';
export {Bag, BagNode} from '@genrojs/bag';
export {default as createDOMPurify} from 'dompurify';
export {loadMarkdown} from './markdown-loader.js';
export {renderMarkdownHtml} from './markdown-fragment.js';
export {withFrameQuery} from './renderer/attributes.js';
// createDecimal and Bag are the typed literals of a page module, as in server/page.js: the import map of the browser
// resolves @gramlot/gramlot/page to this entry only.
export {createDecimal, toTytx, fromTytx, fromTytxIter} from '@genrojs/tytx';
export {References} from './references.js';
export {HttpTransport} from './http-transport.js';
export {ServerAdapter} from './server-adapter.js';
export {RpcError} from './handlers/rpc-handler.js';
export {InOut} from './inout.js';

export {IndexPage} from './server/index-page.js';
export {MultiFramePage} from './server/multi-frame-page.js';
export {watchTheme} from './theme.js';
export {HOSTED_ICON_WEIGHTS, setHostedIconAssets} from './icons.js';
export {IndexLogic, mountIndexPage} from './index-page-runtime.js';
export {NavigationResolver} from './navigation-resolver.js';

export {getUuid, parseDateExpression} from '@genrojs/toolbox';
export {objectExtract} from './object-extract.js';

export {fileSystemTree, FileSystemLogic, FileSystemController, DirectoryResolver} from "./filesystem.js";
export {FormStore, ItemFormStore, CollectionFormStore, FormStoreLogic, formStoreOf} from "./form-store.js";
export {IdeLogic} from "./ide-runtime.js";

export {CommandRegistry} from './commands.js';
export * from './components/index.js';

export {collectionBuildId, verifyCollectionArtifact} from './collection-artifact.js';

export {DeviceHandler} from './handlers/device-handler.js';
export {BrowserCameraProvider} from './browser-camera-provider.js';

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

// Prepared collections read the shared libraries and runtime modules from this table (GC-325 §155).
export {sharedModules} from './shared-modules.js';
// The standard collections of the runtime bundle: no collection file loads for them.
export {bundledCollections} from './bundled-collections.js';
// Third-party libraries of components: the manifest and the loader on first use (GC-325 §160).
export {libraries, loadLibrary} from './libraries.js';
// The random id of the runtime, for collections prepared outside this package.
export {randomId} from './random-id.js';

export {PageStore} from './server/page-store.js';

export {SettingsPane} from './server/settings-pane.js';
export {OptionsPane} from './server/options-pane.js';
export {ChatPane, ChatPageStore} from './server/chat.js';
