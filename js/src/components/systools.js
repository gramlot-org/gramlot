import {defineCollection} from './registry.js';
import inputs from './inputs.js';
import layout from './layout.js';
import tree from './tree.js';
import grid from './grid.js';
import {BagEditor} from './bag-editor.js';
import {BagNodeEditor} from './bag-node-editor.js';
import {MultiValueEditor} from './multi-value-editor.js';
import {CssVariableEditor} from './css-variable-editor.js';

export {BagEditor, BagNodeEditor, MultiValueEditor, CssVariableEditor};

export default defineCollection({
    name:'systools', dependencies:[layout,tree,inputs,grid],
    css:[new URL('./multi-value-editor.css', import.meta.url)],
    components:[MultiValueEditor, BagNodeEditor, BagEditor, CssVariableEditor]
});
