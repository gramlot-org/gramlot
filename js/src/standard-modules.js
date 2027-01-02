// Synchronous entry points include the complete set. The hosted build
// substitutes a tag inventory generated from these same definitions.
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

export const standardModules = {
    './components/inputs.js': inputs,
    './components/layout.js': layout,
    './components/tree.js': tree,
    './components/grid.js': grid,
    './components/editors.js': editors,
    './components/grouplets.js': grouplets,
    './components/chat.js': chat,
    './components/charts.js': charts,
    './components/audio.js': audio,
    './components/drawing.js': drawing,
    './components/uploads.js': uploads,
    './components/systools.js': systools,
    './components/catalog.js': catalog,
};
export const pageInventory = null;
