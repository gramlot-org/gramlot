/**
 * The modules that the runtime shares with prepared collections.
 *
 * The collection generator keeps every module of this table out of a collection bundle: an import of
 * one of them becomes a read of this table from `@gramlot/gramlot`. A page therefore holds one copy
 * of each module, and its classes keep their identity across the runtime and the collections
 * (`instanceof Bag` holds for a Bag created by a collection).
 *
 * A key is the import specifier: the package name for a library, the path relative to this
 * directory for a runtime module. The generator refuses a collection that would bundle a module of
 * the runtime missing from this table. big.js and @xmldom/xmldom are not shared: the browser runtime
 * does not ship them (see `build-plugins.js`).
 *
 * @module
 */
import * as genrojsBag from '@genrojs/bag';
import * as genrojsBuilders from '@genrojs/builders';
import * as genrojsToolbox from '@genrojs/toolbox';
import * as genrojsTytx from '@genrojs/tytx';
import * as decimal from 'decimal.js';
import * as msgpack from '@msgpack/msgpack';
import * as dompurify from 'dompurify';
import * as fflate from 'fflate';
import * as markdownHtml from './markdown-html.js';
import * as randomId from './random-id.js';
import * as format from './format.js';
import * as librariesModule from './libraries.js';
import * as mediaFrame from './media-frame.js';
import * as validationRun from './validation-run.js';
import * as textInputDefaults from './text-input-defaults.js';
import * as rendererAttributes from './renderer/attributes.js';
import * as viewLabelbox from './view/labelbox.js';
import * as columnFilter from './stores/column-filter.js';
import * as collectionFilter from './stores/collection-filter.js';
import * as idSet from './stores/id-set.js';
import * as bagCollectionStore from './stores/bag-collection-store.js';
import * as bagCollectionView from './stores/bag-collection-view.js';
import * as theme from './theme.js';
import * as buttonStyles from './components/button-styles.js';
import * as bases from './components/bases.js';
import * as choices from './components/choices.js';
import * as container from './components/container.js';
import * as choiceFieldStyles from './components/choice-field-styles.js';
import * as fieldState from './components/field-state.js';
import * as gridFormulas from './components/grid-formulas.js';
import * as gridStructure from './components/grid-structure.js';
import * as labelbox from './components/labelbox.js';
import * as codeImage from './components/code-image.js';
import * as parameters from './components/parameters.js';
import * as popup from './components/popup.js';
import * as validation from './components/validation.js';
import * as inputs from './components/inputs.js';
import * as layout from './components/layout.js';
import * as systools from './components/systools.js';
import * as catalog from './components/catalog.js';
import * as tree from './components/tree.js';
import * as grid from './components/grid.js';
import * as editors from './components/editors.js';
import * as grouplets from './components/grouplets.js';
import * as chat from './components/chat.js';
import * as charts from './components/charts.js';
import * as audio from './components/audio.js';
import * as drawing from './components/drawing.js';
import * as uploads from './components/uploads.js';
import * as gridSearchModule from './components/grid-search.js';

import * as controlMessages from './components/control-messages.js';
import * as contentMessages from './components/content-messages.js';
import * as editorMessages from './components/editor-messages.js';
import * as gridMessages from './components/grid-messages.js';
import * as navigationMessages from './components/navigation-messages.js';
import * as uploadMessages from './components/upload-messages.js';
import * as catalogueScope from './catalogue-scope.js';
import * as widgetProperties from './widget-properties.js';
import * as editorValues from './editor-values.js';
import * as indexPageStyles from './index-page-styles.js';
import * as density from './density.js';
import * as documents from './documents.js';
import * as devHandler from './handlers/dev-handler.js';
import * as densitySlider from './server/density-slider.js';
import * as searchField from './search-field.js';

export const sharedModules = Object.freeze({
    './components/control-messages.js': controlMessages,
    './components/content-messages.js': contentMessages,
    './components/editor-messages.js': editorMessages,
    './components/grid-messages.js': gridMessages,
    './components/navigation-messages.js': navigationMessages,
    './components/upload-messages.js': uploadMessages,
    './catalogue-scope.js': catalogueScope,
    './widget-properties.js': widgetProperties,
    './editor-values.js': editorValues,
    './index-page-styles.js': indexPageStyles,
    './density.js': density,
    './documents.js': documents,
    './handlers/dev-handler.js': devHandler,
    './server/density-slider.js': densitySlider,
    './search-field.js': searchField,
    '@genrojs/bag': genrojsBag,
    '@genrojs/builders': genrojsBuilders,
    '@genrojs/toolbox': genrojsToolbox,
    '@genrojs/tytx': genrojsTytx,
    'decimal.js': decimal,
    '@msgpack/msgpack': msgpack,
    'dompurify': dompurify,
    // @genrojs/bag compresses signed resolver tokens with it; the grid export (write-excel-file) uses it too.
    'fflate': fflate,
    './markdown-html.js': markdownHtml,
    './random-id.js': randomId,
    './format.js': format,
    './libraries.js': librariesModule,
    './media-frame.js': mediaFrame,
    './validation-run.js': validationRun,
    './text-input-defaults.js': textInputDefaults,
    './renderer/attributes.js': rendererAttributes,
    './view/labelbox.js': viewLabelbox,
    './stores/column-filter.js': columnFilter,
    './stores/collection-filter.js': collectionFilter,
    './stores/id-set.js': idSet,
    './stores/bag-collection-store.js': bagCollectionStore,
    './stores/bag-collection-view.js': bagCollectionView,
    './theme.js': theme,
    './components/button-styles.js': buttonStyles,
    './components/bases.js': bases,
    './components/choices.js': choices,
    './components/container.js': container,
    './components/choice-field-styles.js': choiceFieldStyles,
    './components/field-state.js': fieldState,
    './components/grid-formulas.js': gridFormulas,
    './components/grid-structure.js': gridStructure,
    './components/labelbox.js': labelbox,
    './components/code-image.js': codeImage,
    './components/parameters.js': parameters,
    './components/popup.js': popup,
    './components/validation.js': validation,
    // The collections of the runtime bundle (bundled-collections.js) and the modules they share.
    './components/inputs.js': inputs,
    './components/layout.js': layout,
    './components/tree.js': tree,
    './components/systools.js': systools,
    './components/catalog.js': catalog,
    './components/grid.js': grid,
    './components/editors.js': editors,
    './components/grouplets.js': grouplets,
    './components/chat.js': chat,
    './components/charts.js': charts,
    './components/audio.js': audio,
    './components/drawing.js': drawing,
    './components/uploads.js': uploads,
    './components/grid-search.js': gridSearchModule,
});
