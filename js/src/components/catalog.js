/** Catalog dependencies are scoped to catalog consumers, not all trees. */
import {defineCollection} from './registry.js';
import layout from './layout.js';
import tree from './tree.js';
import {GramlotCatalog} from './gramlot-catalog.js';
export {GramlotCatalog};

export default defineCollection({name:'catalog', dependencies:[layout,tree], components:[GramlotCatalog]});
