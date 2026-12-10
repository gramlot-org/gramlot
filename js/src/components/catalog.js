/** Catalog dependencies are scoped to catalog consumers, not all trees. */
import {defineCollection} from './registry.js';
import layout from './layout.js';
import tree from './tree.js';
import inputs from './inputs.js';
import grid from './grid.js';
import {GramlotCatalog} from './gramlot-catalog.js';
export {GramlotCatalog};

export default defineCollection({name:'catalog', dependencies:[layout,tree,grid,inputs], css:[new URL('./catalog.css',import.meta.url)], components:[GramlotCatalog]});
