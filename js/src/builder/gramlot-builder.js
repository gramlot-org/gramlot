/* @ts-self-types="./gramlot-builder.d.ts" */
/**
 * The Gramlot vocabulary and inert authoring on the shared builder grammar.
 *
 * @module
 */
import {languageNames} from '../language-selector.js';
import {codeMirrorWithOptions} from '../components/editor-options.js';
import {htmlEditorToolbar} from '../components/html-editor-commands.js';
import {markdownEditorToolbar} from '../components/markdown-editor-commands.js';
import buttons from '../components/buttons.js';
import {ComponentCollection} from '../components/registry.js';
import {objectExtract} from '../object-extract.js';
import {validateStoreMethods} from '../form-store-methods.js';
import {Bag} from '@genrojs/bag';
import {HtmlBuilder, SourceBagNode, sourceTarget} from '@genrojs/builders';
import {META_ATTRIBUTES} from '../renderer/attributes.js';
import {toTytx} from '@genrojs/tytx';
// Loading the Gramlot Source classes adds GramlotBuilderBag to the TYTX subtype
// dictionary of X, so every GramlotBuilder user can encode and decode it.
import {FRAME_DATA_ATTRIBUTES, GramlotBuilderBag, SOURCE_MARKER} from './source.js';
import {NAME_SYNTAX, NameSyntax} from './name-syntax.js';
import {GramlotHtmlRenderer} from '../renderer/gramlot-html-renderer.js';
// Byte copy of src/gramlot/collections/binding.json: the JS package ships js/ only.
import BINDING from './binding.json' with {type: 'json'};
import WEBCOMPONENT from './webcomponent.json' with {type: 'json'};
import {webcomponentCode} from '../webcomponent.js';
import {randomId} from '../random-id.js';
import {pointerTransform} from '@genrojs/builders';


// P19: `data` is ambiguous between the legacy data-element and the HTML5 element.
const DATA_FORBIDDEN = 'data is forbidden: write dataSetter for a Data value or html_data for the HTML5 <data> element';
// Declarations that Gramlot does not accept and that fail explicitly (source plan, section 2).
const EXCLUDED_ELEMENTS = new Set();
const EXCLUDED_ATTRIBUTES = new Set(['serverpath', 'dbenv', 'shared_id']);
const EXCLUDED_ATTRIBUTE_PREFIXES = ['formsubscribe_'];

// P18 and B8: the Data path of each data-element, which does not accept `?attr`,
// and its inline attribute, which excludes `func` on the same node, as `_if` does (Q11.1).
const DATA_PATH_ATTRIBUTES = {dataSetter: 'destination_path', dataFormula: 'result_path', dataRpc: 'result_path',
    dataRemote: 'destination_path'};
const DATA_INLINE_ATTRIBUTES = {dataFormula: 'formula', dataController: 'script'};

/** The P18 violation of a data-element's attributes, or null. */
// Builder's framework call keywords, accepted by every element.
const FRAMEWORK_ATTRIBUTES = new Set(['node_label', 'node_position', 'nodeId', 'target_id', 'datapath', 'iterate', 'store', '_tag', '_meta', 'ns']);
// Export formats of the grid:export command, in dialog order.
const EXPORT_FORMATS = ['csv', 'json', 'tytx', 'xml', 'xlsx'];
// frameGrid composes these grid attributes itself; its own parameters reach the grid too.
const FRAME_GRID_COMPOSED = new Set(['node_label', 'frameTarget', 'nodeId']);
const FRAME_GRID_PARAMETERS = new Set(['storepath', 'rowMode', 'structpath']);
// An editor frame composes these canvas attributes itself.
const EDITOR_FRAME_COMPOSED = new Set(['node_label', 'frameTarget']);
// formStore (PORT-0031): legacy handlers and store types; js/src/form-store.js is the runtime.
const FORM_STORE_HANDLERS = ['memory', 'document', 'record', 'rpc'];
const FORM_STORE_TYPES = ['Item', 'Collection'];
// linkedForm toolbar: the legacy formhandler slots it supports, in the default order.
const LINKED_FORM_TOOLBAR = 'navigation,*,delete,add,revert,save,semaphore';
const LINKED_FORM_ICONS = {dismiss:'cancel', first:'first', prev:'previous', next:'next', last:'last',
    locker:'^.controller.lockIcon', delete:'delete', add:'new', discard:'undo', revert:'undo', save:'save'};
const LINKED_FORM_COMMANDS = {
    dismiss: {caption:'Dismiss', func:'gramlot_form.formStoreDismiss'},
    locker: {caption:'Toggle edit lock', func:'gramlot_form.formStoreLock', disabled:'^.controller.protect_write'},
    delete: {caption:'Delete', func:'gramlot_form.formStoreDelete', disabled:'^.controller.deleteDisabled'},
    add: {caption:'Add', func:'gramlot_form.formStoreAdd', disabled:'^.controller.locked'},
    revert: {caption:'Revert', func:'gramlot_form.formStoreRevert'},
    discard: {caption:'Discard changes', func:'gramlot_form.formStoreDiscard'},
    save: {caption:'Save', func:'gramlot_form.formStoreSave', disabled:'^.controller.disabled'},
};
// Dismiss is explicit: the dialog already has a close button.
const LINKED_FORM_NAVIGATION = [['first', 'First', '^.controller.navigation.first'],
    ['prev', 'Previous', '^.controller.navigation.first'], ['next', 'Next', '^.controller.navigation.last'],
    ['last', 'Last', '^.controller.navigation.last']];

function validateRowDefaults(defaults) {
    const mapping = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
    if (mapping(defaults)) return;
    if (!Array.isArray(defaults) || !defaults.length || !defaults.every(pair =>
        Array.isArray(pair) && pair.length === 2 && typeof pair[0] === 'string' && pair[0].trim() && mapping(pair[1]))) {
        throw new TypeError('addrow_defaults requires a mapping or a nonempty list of (caption, mapping) pairs');
    }
}

function gridViewMenu(bar) {
    const menu=bar.menuline({caption:'Grid configurator',icon:'settings',labelPosition:'tooltip',node_label:'configuratorPalette'}).menu();
    for (const [action,caption,icon] of [['edit','Edit','edit'],['save','Save view','save'],['load','Load view','folder'],['delete','Delete view','delete']])
        menu.menuline({command:'grid:configuratorPalette',caption,icon,node_label:action,parameters:{action}});
}

export function gridSlot(bar, name, {picker = null, defaults = null, label = null, searchOn = true, searchHelp = false,
    formats = null, printRows = false} = {}, frame = bar.parentNode?.parentNode) {
    const grid = frame?.nodeTag === 'framePane' ? frame.value.getNode('center.grid') : null;
    if (grid?.nodeTag !== 'grid' || grid.getAttr('frameTarget') !== true) {
        throw new TypeError(`Slot '${name}' requires a Grid toolbar`);
    }
    const exportLine = parent => parent.menuline({command:'grid:export', labelPosition:'tooltip',
        node_label:'export', parameters:{formats:formats ?? [...EXPORT_FORMATS]}});
    if (name === 'searchOn') {
        bar.menuline({group:true, node_label:'search', class:'gramlot-grid-search'}).searchBox({searchOn, searchHelp});
    } else if (name === 'picker') {
        if (!picker) throw new TypeError('picker slot requires picker');
        bar.menuline({command:'grid:picker',node_label:'picker',parameters:picker});
    } else if (name === 'addrow') {
        if (defaults !== null) validateRowDefaults(defaults);
        if (Array.isArray(defaults)) {
            const menu = bar.menuline({caption:label ?? 'New row', icon:'new', node_label:'addrow', class:'button--standard'}).menu();
            defaults.forEach(([caption, values], index) => menu.menuline({command:'grid:addrow',
                caption, node_label:`preset${index}`, parameters:{defaults:values}}));
        } else {
            bar.menuline({command:'grid:addrow', node_label:'addrow', class:'button--standard',
                ...(label === null ? {} : {caption:label}), ...(defaults === null ? {} : {parameters:{defaults}})});
        }
    } else if (name === 'duprow') bar.menuline({command:'grid:duprow', node_label:'duprow'});
    else if (name === 'delrow') bar.menuline({command:'grid:delrow', node_label:'delrow', disabled:true,
        class:'button--standard', ...(label === null ? {} : {caption:label})});
    else if (name === 'export') exportLine(bar);
    else if (name === 'printRows') bar.menuline({command:'grid:printRows', node_label:'printRows'});
    else if (name === 'advancedTools') {
        const tools = bar.menuline({caption:'Advanced tools', icon:'list', labelPosition:'tooltip', node_label:'advancedTools'}).menu();
        tools.menuline({command:'grid:lineNumbers', node_label:'lineNumbers'});
        if (formats?.length) exportLine(tools);
        if (printRows) tools.menuline({command:'grid:printRows', node_label:'printRows'});
    } else if (name === 'gridsemaphore') bar.menuline({group:true, node_label:'semaphore'}).editingStatus();
    else if (name === 'saveChangedRows') bar.menuline({command:'grid:saveChangedRows', node_label:'saveChangedRows'});
    else if (name === 'configuratorPalette') gridViewMenu(bar);
    else if (name === 'configurable') bar.menuline({command:'grid:configurable', labelPosition:'tooltip', node_label:'configurable'});
    else if (name === 'chart') bar.menuline({command:'grid:chart', labelPosition:'tooltip', node_label:'chart'});
    else throw new TypeError(`Unknown frameGrid toolbar slot '${name}'`);
}

export function formSlot(bar, name) {
    let frame = bar.parentNode;
    while (frame && frame.nodeTag !== 'framePane') frame = frame.parentNode;
    const store = frame?.value.getNode('formStore');
    if (store?.getAttr('func') !== 'gramlot_form.formStoreMount') throw new TypeError(`Slot '${name}' requires a Form toolbar`);
    if (store.getAttr('storeType') !== 'Collection' && ['navigation','first','prev','next','last'].includes(name)) {
        throw new TypeError(`Slot '${name}' requires a collection Form`);
    }
    if (store.getAttr('storeType') === 'Item' && store.getAttr('handler') === 'memory' && ['delete','formcommands'].includes(name)) {
        throw new TypeError(`Slot '${name}' requires a store with deletion`);
    }
    if (name === 'navigation' || name === 'formcommands') {
        const group = bar.menuline({group:true, node_label:name});
        const members = name === 'navigation' ? LINKED_FORM_NAVIGATION.map(([cmd]) => cmd) : ['delete','add','revert','save'];
        const page = bar.rootBuilder.page;
        for (const member of members) {
            if (page == null) formSlot(group, member);
            else page[`slot_${member}`](group);
        }
        return;
    }
    if (name === 'semaphore') {
        if (!bar.rootBuilder.schemaTag('editingStatus')) throw new TypeError('linkedForm semaphore requires the editingStatus collection');
        bar.menuline({group:true, node_label:name}).editingStatus({childname:'semaphore'});
        return;
    }
    let caption, disabled, controller;
    if (Object.hasOwn(LINKED_FORM_COMMANDS, name)) {
        const spec = LINKED_FORM_COMMANDS[name];
        ({caption, disabled} = spec);
        controller = {func:spec.func, ...(name === 'delete' ? {_ask:'Delete this record?'} : {})};
    } else {
        const nav = LINKED_FORM_NAVIGATION.find(([cmd]) => cmd === name);
        if (!nav) throw new TypeError(`linkedForm toolbar: unknown entry '${name}'`);
        [, caption, disabled] = nav;
        controller = {func:'gramlot_form.formStoreNavigation', command:name};
    }
    const grouped = bar.nodeTag === 'menuline';
    const group = grouped ? bar : bar.menuline({group:true, node_label:name});
    group.button({icon:LINKED_FORM_ICONS[name], title:caption, aria_label:caption,
        class:'button--quiet', node_label:grouped ? name : 'button', ...(disabled ? {disabled} : {})})
        .dataController(controller);
}

/**
 * An element whose `_meta.keywordPattern` is set accepts, besides its declared attributes, only the
 * keywords matching that pattern (grid column `formula_<name>`); the error names the first other one.
 */
function keywordPatternError(spec, attrs) {
    const pattern = spec?._meta?.keywordPattern;
    if (!pattern) return null;
    const declared = new Set(spec.attributes.parameters.filter(parameter => !parameter.kind.startsWith('var_')).map(parameter => parameter.name));
    const unknown = Object.keys(attrs).find(name => !declared.has(name) && !FRAMEWORK_ATTRIBUTES.has(name) && !new RegExp(pattern).test(name));
    return unknown === undefined ? null : `unknown attribute '${unknown}'`;
}

/** frameGrid `export`: true for every format, false for none, or a comma-separated list such as 'csv,json'. */
function frameGridExportFormats(exportRows) {
    if (typeof exportRows === 'boolean') return exportRows ? [...EXPORT_FORMATS] : [];
    if (typeof exportRows !== 'string' || !exportRows.trim()) throw new TypeError('frameGrid export requires a boolean or a list of formats');
    const formats = exportRows.split(',').map(item => item.trim());
    const unknown = formats.find(item => !EXPORT_FORMATS.includes(item));
    if (unknown !== undefined) throw new TypeError(`frameGrid export format '${unknown}' is not one of ${EXPORT_FORMATS.join(', ')}`);
    return formats;
}

function validateComponent(component, attrs) {
    if (!component) return;
    if (pointerTransform(attrs.value)) throw new Error("'value' does not accept pointer suffixes");
    const {variant} = attrs;
    if (component.variants && variant != null && !(typeof variant === 'string' && /^[=^].+/.test(variant))
        && !component.parameters.variant.enum.includes(variant)) {
        throw new TypeError(`Unknown component variant: ${variant}`);
    }
}

function dataElementError(tag, attrs) {
    if (['input', 'textarea', 'select', 'webcomponent'].includes(tag) && pointerTransform(attrs.value)) {
        return "'value' does not accept pointer suffixes; use an ordinary value pointer";
    }
    if (tag === 'html_iframe' && Object.keys(attrs).some(name =>
        ['lazy', 'onStarted', ...FRAME_DATA_ATTRIBUTES].includes(name) || name.startsWith('src_'))) {
        return 'plain HTML iframe: use iframe for Gramlot frame attributes';
    }
    if (tag === 'html_button' && Object.keys(attrs).some(name =>
        ['action', 'ask', '_delay', 'fire'].includes(name) || name.startsWith('fire_'))) {
        return 'plain HTML button: use button for action, ask, fire or _delay';
    }
    if (Object.hasOwn(attrs, 'ask') && !['button', 'toggleButton', 'dropDownButton', 'menuline'].includes(tag)) return "'ask' is supported on buttons";
    if (Object.hasOwn(attrs, '_ask') && !['dataController', 'dataFormula', 'dataRpc'].includes(tag)) return "'_ask' requires a controller, formula or RPC";
    if (['dataSetter', 'dataRemote'].includes(tag) && Object.keys(attrs).some(name => name.startsWith('subscribe_') || name.startsWith('selfsubscribe_'))) {
        return 'topic subscriptions are supported on controllers, formulas, RPCs and rendered elements';
    }
    const pathName = DATA_PATH_ATTRIBUTES[tag];
    if (pathName && String(attrs[pathName] ?? '').includes('?')) {
        return `'${pathName}' does not accept '?attr': '${attrs[pathName]}'`;
    }
    const inlineName = DATA_INLINE_ATTRIBUTES[tag];
    if (inlineName && attrs[inlineName] != null && attrs.func != null) {
        return `'func' and '${inlineName}' cannot be declared on the same node`;
    }
    if (inlineName && attrs._if != null && attrs.func != null) {
        return "'_if' is inline and cannot be declared with 'func': write the condition in the method";
    }
    return null;
}

/** The first excluded attribute name of `attrs`, or undefined. */
function excludedAttribute(attrs) {
    return Object.keys(attrs).find(name => EXCLUDED_ATTRIBUTES.has(name)
        || EXCLUDED_ATTRIBUTE_PREFIXES.some(prefix => name.startsWith(prefix)));
}

/** Remove the `<slot>_<parameter>` attributes of each named slot; return them by slot name. */
function menuSlotParameters(slots, attributes) {
    if (typeof slots !== 'string') throw new TypeError('menu slots must be a string');
    const parameters = {};
    for (const entry of slots.split(',')) {
        const name = entry.trim();
        if (Object.hasOwn(parameters, name) || !/^[A-Za-z][A-Za-z0-9]*$/.test(name)) continue;
        const prefix = `${name}_`;
        parameters[name] = {};
        for (const key of Object.keys(attributes)) {
            if (!key.startsWith(prefix)) continue;
            parameters[name][key.slice(prefix.length)] = attributes[key];
            delete attributes[key];
        }
    }
    return parameters;
}

/** Gramlot vocabulary and inert authoring on the shared builder grammar. */
export class GramlotBuilder extends HtmlBuilder {
    static _name = 'gramlot';
    static containers = ['languageSelector', 'frameGrid', 'codeMirrorWithOptions', 'htmlEditor', 'markdownEditor',
        'formStore', 'fsStore', 'frameForm', 'linkedForm'];
    static _sourceClass = GramlotBuilderBag;
    // Composed on the inherited HtmlBuilder grammar; its data-elements replace Builder's.
    static { this.defineGrammar(BINDING); }
    static { this.defineGrammar(WEBCOMPONENT); }
    static { this.defineGrammar(buttons.toDocument()); }

    languageSelector(parent, {value = null, languages = null, ...attrs} = {}) {
        const names = languageNames;
        const codes = languages === null ? Object.keys(names) : languages.split(',').map(code => code.trim());
        if (new Set(codes).size !== codes.length || codes.some(code => !Object.hasOwn(names, code)))
            throw new TypeError('languageSelector requires distinct supported languages');
        const target = sourceTarget(parent);
        const bar = target instanceof SourceBagNode && target.nodeTag === 'menu' ? parent : parent.menu({presentation:'bar'});
        const path = value ?? '^_gramlot.language';
        const line = bar.menuline({icon:'globe', caption:path, aria_label:'Language', labelPosition:'beside', ...attrs});
        if (value === null) {
            const choices = line.menu();
            choices.dataController({func:'gramlot.languageSelector.mount', _onBuilt:true});
            for (const code of codes) choices.menuline({caption:names[code], checked:path + ":={}=='" + code + "'",
                action:'gramlot.languageSelector.choose', parameters:{code}});
        } else line.menu({value:path, values:codes.map(code => code + ':' + names[code]).join(',')});
        return line;
    }

    codeMirrorWithOptions(parent, options) {
        codeMirrorWithOptions(parent, options);
    }

    /**
     * A framePane with the htmlEditorCanvas in its center and the htmlEditor toolbar in top.bar. `toolbar` is true
     * (the standard toolbar), false (no toolbar) or the list of toolbar entries: group names, command names and `-`.
     */
    htmlEditor(parent, {toolbar = true, ...attrs} = {}) {
        return this.editorFrame(parent, 'htmlEditor', 'htmlEditorCanvas', this.editorToolbarOption('htmlEditor', toolbar, htmlEditorToolbar), attrs);
    }

    /**
     * A framePane with the markdownEditorCanvas in its center and the markdownEditor toolbar in top.bar. `toolbar` is true
     * (the standard toolbar), false (no toolbar) or the list of toolbar entries: group names, command names and `-`.
     * `split` true puts a Markdown codeMirror (node `canvas`) at the left and a markdownPreview (node `preview`) of
     * the same value at the right, with a splitter between them. A split frame has no toolbar; `preview_` routes an
     * attribute to the preview (GC-225 #353).
     */
    markdownEditor(parent, {toolbar = true, split = false, ...attrs} = {}) {
        if (typeof split !== 'boolean') throw new TypeError('markdownEditor split requires a boolean');
        const previewAttrs = objectExtract(attrs, 'preview_*');
        if (!split) {
            if (Object.keys(previewAttrs).length) throw new TypeError('preview_* options require split');
            return this.editorFrame(parent, 'markdownEditor', 'markdownEditorCanvas', this.editorToolbarOption('markdownEditor', toolbar, markdownEditorToolbar), attrs);
        }
        if (Array.isArray(toolbar)) throw new TypeError('markdownEditor split has no toolbar');
        this.editorToolbarOption('markdownEditor', toolbar, markdownEditorToolbar);
        for (const tag of ['framePane', 'borderContainer', 'codeMirror', 'markdownPreview']) {
            if (!this.schemaTag(tag)) throw new TypeError(`markdownEditor requires the ${tag} collection`);
        }
        for (const name of ['value', 'node_label']) {
            if (Object.hasOwn(previewAttrs, name)) throw new TypeError(`markdownEditor: 'preview_${name}' is composed by markdownEditor`);
        }
        const [frameAttrs, routed] = this.frameRoute(attrs, {owner:'markdownEditor', tag:'codeMirror', prefix:'canvas_',
            composed:new Set([...EDITOR_FRAME_COMPOSED, 'language'])});
        if (routed.value === undefined) throw new TypeError('markdownEditor split requires value');
        const canvasAttrs = {...routed, language:'markdown', node_label:'canvas', frameTarget:true, height:'100%', box_height:'100%'};
        const previewNodeAttrs = {...previewAttrs, value:routed.value, node_label:'preview', height:'100%'};
        this.validateNodeValues('codeMirror', null, canvasAttrs);
        this.validateNodeValues('markdownPreview', null, previewNodeAttrs);
        const frame = parent.framePane({height:'400px', ...frameAttrs});
        const panes = frame.center.borderContainer({height:'100%'});
        panes.contentPane({region:'left', splitter:true, width:'50%', min_width:0}).codeMirror(canvasAttrs);
        panes.contentPane({region:'center', min_width:0}).markdownPreview(previewNodeAttrs);
        return frame;
    }

    /** The toolbar composer of an editor frame for its `toolbar` option, or null for no toolbar. */
    editorToolbarOption(owner, toolbar, compose) {
        if (toolbar === true) return compose;
        if (toolbar === false) return null;
        if (Array.isArray(toolbar)) return bar => compose(bar, toolbar);
        throw new TypeError(`${owner} toolbar requires a boolean or a list`);
    }

    /**
     * Compose an editor frame: a framePane, the canvas as frame target in its center (node `canvas`) and
     * the standard toolbar in top.bar. Canvas parameters go to the canvas; `canvas_`/`frame_` force any attribute.
     */
    editorFrame(parent, owner, canvasTag, toolbar, attrs) {
        for (const tag of ['framePane', canvasTag]) {
            if (!this.schemaTag(tag)) throw new TypeError(`${owner} requires the ${tag} collection`);
        }
        const [frameAttrs, routed] = this.frameRoute(attrs, {owner, tag:canvasTag, prefix:'canvas_', composed:EDITOR_FRAME_COMPOSED});
        const canvasAttrs = {...routed, node_label:'canvas', frameTarget:true, height:'100%', box_height:'100%'};
        this.validateNodeValues(canvasTag, null, canvasAttrs);
        const frame = parent.framePane({height:'400px', ...frameAttrs});
        frame.center[canvasTag](canvasAttrs);
        if (toolbar) toolbar(frame.top.menu({presentation:'bar', node_label:'bar', aria_label:'Editor toolbar', labelPosition:'tooltip'}));
        return frame;
    }

    #fieldsTree(right, table, tag) {
        right.setAttr({width:'248px', splitter:true, hidden:'^._fieldsTree.open:=!{}'});
        const pane = right.div({datapath:'._fieldsTree', display:'flex', height:'100%', flex_direction:'column',
            padding:'6px', gap:'4px', box_sizing:'border-box'});
        for (const [key,value] of Object.entries({open:false,hideTrash:true,'model.search':''})) {
            pane.dataSetter({destination_path:'.'+key,value});
        }
        const bar = pane.menu({presentation:'bar'});
        pane.dataSetter({destination_path:'.viewName',value:this._sourceLanguage ? 'Base view::[en]' : 'Base view'});
        bar.menuline({group:true}).span('^.viewName',{font_size:'12px',font_weight:500});
        bar.spacer({flex:1});
        gridViewMenu(bar);
        pane.textbox({value:'^.model.search',live:true,variant:'search',placeholder:'Search fields',aria_label:'Search fields',font_size:'12px'});
        const area = pane.div({position:'relative',flex:1,min_height:0,display:'flex',flex_direction:'column'});
        this.page.fieldsTree(area, {datapath:'.model', table, treeAttributes:{
            draggable:true,dragTags:tag,effectAllowed:'copy',onDrag:'gridFields.field',
            flex:1,min_height:0,overflow:'auto',class:'gramlot-fields-tree',searchText:'^.search',searchEager:false}});
        const trash = area.div({hidden:'^.hideTrash',position:'absolute',left:'0',right:'0',top:'0',bottom:'0',
            z_index:2,display:'flex',align_items:'center',justify_content:'center',
            background:'color-mix(in srgb, var(--gramlot-surface, Canvas) 76%, transparent)',
            dropTarget:true,dropTypes:'gridcolumn',dropTags:tag,dropEffect:'move',
            onDrop:'gridFields.remove',aria_label:'Remove column',class:'gramlot-fields-trash'});
        trash.div({width:'54px',pointer_events:'none'}).menu({presentation:'bar',icon_size:44}).menuline({
            caption:'Remove column',icon:'delete',labelPosition:'tooltip',showTooltip:false});
    }

    /** Compose real Source nodes; frame/grid/menu retain their existing runtime owners. */
    frameGrid(parent, {storepath, rowMode, picker = null, structpath, searchOn = false, searchHelp = false, chart = false,
        export: exportRows = false, printRows = false, advancedTools = false, addrow = false, addrow_defaults = null, addrow_label = null,
        duprow = false, delrow = false, delrow_label = null, gridsemaphore = false, table = null, groupable = false, configurable = false, configuratorPalette = false, toolbar = null, ...attrs} = {}) {
        for (const tag of ['framePane', 'grid']) {
            if (!this.schemaTag(tag)) throw new TypeError(`frameGrid requires the ${tag} collection`);
        }
        let slots;
        if (toolbar !== null) {
            if (typeof toolbar !== 'string') throw new TypeError('frameGrid toolbar requires a comma-separated list');
            slots = toolbar.split(',').map(value => value.trim()).filter(Boolean);
            const names = slots.filter(name => !/^(?:[|*]|[0-9]+)$/.test(name));
            if (new Set(names).size !== names.length) throw new TypeError('Duplicate frameGrid toolbar slot');
            if (names.includes('delrow') && delrow === 'row') throw new TypeError('Choose toolbar delrow or row deletion');
            if (names.includes('searchOn') && searchOn === false) searchOn = true;
            if (names.includes('chart') && chart === false) chart = true;
            if (names.includes('export') && exportRows === false) exportRows = true;
            if (names.includes('addrow') && addrow === false) addrow = true;
            if (names.includes('gridsemaphore') && gridsemaphore === false) gridsemaphore = true;
            if (names.includes('printRows') && printRows === false) printRows = true;
        }
        const options = objectExtract(attrs, 'picker_*');
        if (picker !== null) {
            if (![picker,options.storepath,options.identifier,options.columns].every(v => typeof v === 'string' && v.trim()))
                throw new TypeError('picker requires a target, storepath, identifier and columns');
            if (Object.keys(options).some(k => !['storepath','identifier','columns','searchOn','filter','defaults','mapping','nodup'].includes(k)))
                throw new TypeError('Unknown picker option');
            if ('nodup' in options && typeof options.nodup !== 'boolean') throw new TypeError('picker_nodup requires a boolean');
            if (toolbar !== null && !slots.includes('picker')) throw new TypeError('Include picker in the toolbar');
        } else if (Object.keys(options).length || slots?.includes('picker')) throw new TypeError('picker options and slot require picker');
        const chartOptions = objectExtract(attrs, 'chart_*');
        const [frameAttrs, routed] = this.frameGridRoute(attrs);
        const twice = Object.keys(routed).find(name => ['storepath', 'rowMode'].includes(name) || name === 'structpath' && structpath != null);
        if (twice !== undefined) throw new TypeError(`frameGrid: '${twice}' is given twice`);
        if (chart !== false) {
            if (chart !== true && (typeof chart !== 'string' || !chart)) throw new TypeError('chart requires a boolean or chart type');
            if (!frameAttrs.datapath) throw new TypeError('A chart frameGrid requires its own datapath');
            if (!this.schemaTag('chartPane')) throw new TypeError('frameGrid requires the chartPane collection');
            if (typeof chart === 'string') chartOptions.chartType = chart;
        } else if (Object.keys(chartOptions).length) throw new TypeError('chart_* options require chart');
        const exportFormats = frameGridExportFormats(exportRows);
        for (const [name, value] of Object.entries({printRows, advancedTools, addrow, duprow, gridsemaphore, groupable, configuratorPalette, configurable})) {
            if (typeof value !== 'boolean') throw new TypeError(`frameGrid ${name} requires a boolean`);
        }
        if (typeof delrow !== 'boolean' && delrow !== 'row') throw new TypeError('frameGrid delrow requires a boolean or row');
        if (addrow_defaults !== null) {
            if (!addrow) throw new TypeError('addrow_defaults requires addrow');
            validateRowDefaults(addrow_defaults);
        }
        if (gridsemaphore) {
            if (!frameAttrs.datapath) throw new TypeError('A gridsemaphore frameGrid requires its own datapath');
            if (!this.schemaTag('editingStatus')) throw new TypeError('frameGrid requires the editingStatus collection');
            frameAttrs.form = true;
        }
        const gridAttrs = {storepath, rowMode, ...(structpath == null ? {} : {structpath}),
            node_label: 'grid', frameTarget: true, height: '100%', width: '100%',
            // Legacy frameGrid default: the current row identity at .selectedId of the frame's own datapath.
            ...(frameAttrs.datapath ? {selectedId: '^.selectedId'} : {}), ...routed};
        if (delrow === 'row') {
            gridAttrs.delrow = delrow;
            if (delrow_label !== null) gridAttrs.delrow_label = delrow_label;
        }
        if (chart !== false) gridAttrs.nodeId = randomId();
        const catalog = table !== null && (toolbar === null ? configurable : slots.includes('configurable'));
        if (groupable && (typeof table !== 'string' || !table.trim() || !frameAttrs.datapath))
            throw new TypeError('A groupable frameGrid requires table and datapath');
        if (catalog && (typeof table !== 'string' || !table.trim())) throw new TypeError('frameGrid requires a table name');
        if (catalog || groupable) {
            const tag = 'columns_' + (catalog ? randomId() : frameAttrs.datapath);
            Object.assign(gridAttrs,{draggable:true, dragTags:tag, effectAllowed:'copyMove', onDrag:'gridFields.header'});
        }
        if (catalog) {
            const tag = gridAttrs.dragTags;
            Object.assign(gridAttrs, {draggable:true, dragTags:tag, effectAllowed:'copyMove',
                onDrag:'gridFields.header', onDragEnd:'gridFields.end', dropTarget:true, dropTypes:'nodeattr',
                dropTags:tag, dropEffect:'copy', onDrop:'gridFields.place'});
        }
        if (picker !== null) {
            if ('onDrop' in gridAttrs) throw new TypeError('picker requires the grid drop target');
            Object.assign(gridAttrs,{dropTarget:true,dropTypes:'picker',dropTags:'picker_'+randomId(),
                dropEffect:'copy',onDrop:'gridPicker.drop'});
        }
        this.validateNodeValues('grid', null, gridAttrs);
        if (searchOn !== false) this.validateNodeValues('searchBox', null, {searchOn, searchHelp});
        const frame = parent.framePane(frameAttrs);
        frame.center.grid(gridAttrs);
        const bar = frame.top.menu({presentation:'bar', node_label:'bar', aria_label:'Grid toolbar', class:'gramlot-grid-toolbar'});
        if (groupable) {
            bar.menuline({node_label:'groupable',icon:'panel-left',caption:'Grouped view',
                labelPosition:'tooltip',checked:'^._groups.open',action:"this.SET('._groups.open', !this.GET('._groups.open'))"});
            frame.left.setAttr({width:'min(590px, 48vw)',splitter:true,hidden:'^._groups.open:=!{}'});
            const pane = frame.left.div({datapath:'._groups',height:'100%',min_height:0});
            const cells = new Bag();
            cells.setItem('dimension',null,{tag:'cell',field:'dimension',name:'Group',width:'70%'});
            cells.setItem('nrows',null,{tag:'cell',field:'nrows',name:'Count',dtype:'L',width:'30%'});
            pane.dataSetter({destination_path:'.structure',value:new Bag({view_0:new Bag({rows_0:cells}),info:new Bag({columnsets:new Bag()})})});
            pane.dataSetter({destination_path:'.rows',value:new Bag()});
            pane.dataBinder({destination_path:'.structure',server_path:'selection_group_structure'});
            pane.dataBinder({destination_path:'.rows_meta',server_path:'selection_group_metadata'});
            pane.dataBinder({destination_path:'.rows',server_path:'selection_groups'});
            const grouped=pane.frameGrid({storepath:'.rows',structpath:'.structure',rowMode:'attributes',
                height:'100%',width:'100%',configuratorPalette:true});
            pane.dataBinder({destination_path:'.state',server_path:'selection_group_state'});
            pane.dataBinder({destination_path:'.error',server_path:'selection_group_error'});
            pane.dataController({script:"if(reason) gramlot.toast('Grouped view: check fields and aggregation.')",reason:'^.error'});
            pane.dataBinder({destination_path:'.window',server_path:'selection_group_window'});
            grouped.toolbar.menuline({"caption": "Flat", "action": "gridFields.flat", "checked": "^.state.tree:=!{}"});
            grouped.toolbar.menuline({"caption": "Hierarchical", "action": "gridFields.tree", "checked": "^.state.tree"});
            grouped.toolbar.menuline({"caption": "Count", "action": "gridFields.counter", "checked": "^.state.counter"});
            grouped.toolbar.value.move(0, grouped.toolbar.value.length-1);
            grouped.grid.setAttr({dropTags:gridAttrs.dragTags, ...{"selectedPkeys": "^.keys", "selectionMode": "multi", "windowInfo": "^.window", "viewport": "^.viewport", "dropTarget": true, "dropTypes": "groupfield", "dropEffect": "copy", "onDrop": "gridFields.group", "selfsubscribe_onToggleBranch": "if(p_0.opened) gramlot.publish({topic:'selection_branch',server:true},{path:p_0.path})"}});
            pane.dataController({"script": "if(active) gramlot.publish({topic:'selection_branch',server:true},{keys:opened && keys || []})", "keys": "^.keys", "opened": "^.open", "active": "^.rows_meta", "_delay": 100});
            pane.dataController({"script": "if(v && win) gramlot.publish({topic:'selection_branch',server:true},{start:v.start,count:v.count,revision:win.getItem('revision')})", "v": "^.viewport", "win": "=.window", "_delay": 35});
            pane.dataController({"func": "gridFields.reorder", "cells": "^.structure.view_0.rows_0", "state": "=.state", "_delay": 80});
        }
        if (toolbar === null) {
            const enabled = {searchOn:searchOn !== false, picker:picker !== null, addrow, duprow, delrow:delrow === true,
                export:exportFormats.length, printRows, advancedTools, gridsemaphore, configuratorPalette, configurable, chart};
            slots = Object.keys(enabled).filter(key => enabled[key]);
        }
        const parameters = {
            picker:{picker:{target:picker,...options}},
            searchOn:{searchOn, searchHelp},
            addrow:{...(addrow_defaults === null ? {} : {defaults:addrow_defaults}), ...(addrow_label === null ? {} : {label:addrow_label})},
            delrow:delrow_label === null ? {} : {label:delrow_label},
            export:{formats:exportFormats}, advancedTools:{formats:exportFormats, printRows}
        };
        if (slots.length) this.#menuSlots(bar, slots.join(','), parameters, (bar, token, options) => gridSlot(bar, token, options, frame));
        if (catalog) {
            bar.value.getNode('configurable').setAttr({icon:'panel-right', labelPosition:'tooltip', checked:'^._fieldsTree.open'});
            this.#fieldsTree(frame.right, table, gridAttrs.dragTags);
        }
        if (chart !== false) {
            const window = frame.center.floatingPane({title:'Chart', open:'^._chart.open', width:'820px', height:'560px',
                movable:true, resizable:true, maximizable:true, node_label:'chartWindow'});
            window.frame.center.chartPane({storepath,rowMode,gridId:gridAttrs.nodeId,configpath:'._chart',
                configDefaults:new Bag(chartOptions),height:'100%'});
        }
        return frame;
    }

    /**
     * Legacy formStore: the store of the form root `parent` (PORT-0031). It composes one dataController that
     * mounts the FormStoreLogic store at build; the record pane (childname `record`, form=true) holds the record.
     */
    formStore(parent, {handler, storeType, parentStore = null, locationpath = null, identifier = '_pkey', newPath = null, table = null, startKey = null, loadMethod = null, saveMethod = null, deleteMethod = null} = {}) {
        if (!FORM_STORE_HANDLERS.includes(handler)) throw new TypeError(`formStore handler must be one of ${FORM_STORE_HANDLERS.join(', ')}`);
        validateStoreMethods(handler, storeType, table, loadMethod, saveMethod, deleteMethod);
        if (handler === 'record' && (typeof table !== 'string' || !table)) throw new TypeError('A record store requires table');
        if (!FORM_STORE_TYPES.includes(storeType)) throw new TypeError(`formStore storeType must be one of ${FORM_STORE_TYPES.join(', ')}`);
        if (storeType === 'Collection' && !parentStore) throw new TypeError('A Collection formStore requires parentStore');
        if (storeType === 'Item' && handler === 'memory' && !locationpath) throw new TypeError('An Item memory formStore requires locationpath');
        const options = Object.fromEntries(Object.entries({handler, storeType, parentStore, locationpath, identifier, newPath, table, startKey, loadMethod, saveMethod, deleteMethod})
            .filter(([, value]) => value !== null));
        return parent.dataController({func:'gramlot_form.formStoreMount', _onBuilt:true, node_label:'formStore',
            insertedMessage:'Record created', savedMessage:'Changes saved', deletedMessage:'Record deleted', ...options});
    }

    /**
     * Legacy fsStore on a grid: the rows come from the host method `getFileSystemSelection`, written at the grid
     * storepath. The grid must use rowMode attributes. Firing `.reload` of the grid lists the folders again.
     */
    fsStore(parent, {folders, include = '*.xml', columns = null, childname = 'store', ...attrs} = {}) {
        const grid = sourceTarget(parent);
        if (grid.nodeTag !== 'grid') throw new TypeError('fsStore requires a grid');
        if (grid.getAttr('rowMode') !== 'attributes') throw new TypeError('fsStore requires a grid with rowMode attributes');
        if (typeof folders !== 'string' || !folders) throw new TypeError('fsStore requires folders');
        this.wrapSource(grid.parentNode).dataSetter({destination_path:grid.getAttr('storepath'), value:new Bag()});
        return this.wrapSource(grid.parentNode).dataRpc({method:'getFileSystemSelection', result_path:grid.getAttr('storepath'), node_label:childname,
            folders, include, ...(columns === null ? {} : {columns}), reload:'^.reload', ...attrs});
    }

    frameForm(parent, {frameCode, datapath, store, table = null, store_startKey = null, store_locationpath = '.data', toolbar = '*,locker,discard,save,semaphore', ...attrs} = {}) {
        if (!frameCode || !datapath || !['memory','record'].includes(store)) throw new TypeError('frameForm requires frameCode, datapath and a memory or record store');
        const form = parent.framePane({...attrs, datapath, nodeId:frameCode + '_form'});
        this.prepareForm(form);
        this.formStore(form,{handler:store,storeType:'Item',table,startKey:store_startKey,locationpath:store === 'memory' ? store_locationpath : null});
        this.linkedFormToolbar(form,toolbar);
        return form;
    }

    prepareForm(form) {
        form.dataSetter({destination_path:'.record', value:new Bag()});
        form.dataSetter({destination_path:'.controller', value:new Bag({open:false,disabled:true,locked:false,lockIcon:'unlock'})});
        form.dataSetter({destination_path:'.pkey', value:null});
        form.center.div({inert:'^.controller.disabled'}).div({form:true, datapath:'.record', childname:'record'});
    }

    /**
     * Legacy linkedForm on a grid, in a dialog or formRoot panel (PORT-0031). The form root is the frame (nodeId
     * `<frameCode>_form`, Data at `datapath`); `store` is the handler of its Collection store over the grid.
     * A double click on a row opens it. Returns the form frame; `form.record` is the record pane.
     */
    linkedForm(parent, {frameCode, datapath, store, table = null, attachTo = null, formRoot = null, loadEvent = 'onRowDblClick', handlerType = 'dialog',
        childname = null, toolbar = LINKED_FORM_TOOLBAR, identifier = '_pkey', newPath = null, loadMethod = null, saveMethod = null, deleteMethod = null, ...attrs} = {}) {
        const grid = sourceTarget(parent);
        if (grid.nodeTag !== 'grid') throw new TypeError('linkedForm requires a grid');
        if (typeof frameCode !== 'string' || !frameCode) throw new TypeError('linkedForm requires frameCode');
        if (typeof datapath !== 'string' || !datapath) throw new TypeError('linkedForm requires datapath');
        if (!['dialog','palette'].includes(handlerType)) throw new TypeError('linkedForm supports handlerType dialog or palette');
        if (!['onRowDblClick','onSelected'].includes(loadEvent)) throw new TypeError('Invalid linkedForm loadEvent');
        const selected = loadEvent === 'onSelected';
        const event = selected ? 'selfsubscribe_onSelectedRow' : 'connect_ondblclick';
        if (grid.getAttr(event) != null) throw new TypeError('linkedForm requires a grid without ' + event);
        if (formRoot && (handlerType==='palette' || attachTo || Object.keys(attrs).length)) throw new TypeError('formRoot excludes dialog options');
        const windowAttrs = objectExtract(attrs, handlerType+'_*');
        const unknown = Object.keys(attrs)[0];
        if (unknown !== undefined) throw new TypeError(`linkedForm: unknown attribute '${unknown}'`);
        for (const key of ['beforeClose','datapath','open']) {
            if (key in windowAttrs) throw new TypeError('linkedForm owns '+handlerType+'_'+key);
        }
        const formId = `${frameCode}_form`;
        let gridId = grid.getAttr('nodeId');
        if (gridId == null) {
            gridId = `${formId}_grid`;
            grid.setAttr({nodeId:gridId});
        }
        grid.setAttr({[event]:selected ? 'gramlot_form.formStoreSelected' : 'gramlot_form.formStoreEditRow'});
        const tag = handlerType === 'palette' ? 'floatingPane' : 'dialog';
        const form = formRoot ? formRoot.framePane({datapath}) :
            (attachTo ?? this.wrapSource(grid.parentNode))[tag]({...windowAttrs, datapath, open:'^.controller.open', beforeClose:'gramlot_form.formStoreBeforeClose'}).frame;
        form.setAttr({nodeId:formId, ...(childname === null ? {} : {childname})});
        this.prepareForm(form);
        this.formStore(form, {handler:store, storeType:'Collection', parentStore:gridId, identifier, newPath, table, loadMethod, saveMethod, deleteMethod});
        this.linkedFormToolbar(form,toolbar);
        return form;
    }

    /** The linkedForm toolbar shares the editing session of the record pane. */
    linkedFormToolbar(form, toolbar) {
        if (typeof toolbar !== 'string') throw new TypeError('linkedForm toolbar requires a comma-separated list');
        const entries = toolbar.split(',').map(entry => entry.trim()).filter(Boolean);
        if (!entries.length) return;
        const bar = form.top.menu({presentation:'bar', node_label:'bar', aria_label:'Form toolbar'});
        this.#menuSlots(bar, entries.join(','), {}, formSlot);
    }

    /** Split frameGrid keywords: unprefixed grid parameters go to the grid, `grid_`/`frame_` force any attribute. */
    frameGridRoute(attrs) {
        return this.frameRoute(attrs, {owner:'frameGrid', tag:'grid', prefix:'grid_', composed:FRAME_GRID_COMPOSED, parameters:FRAME_GRID_PARAMETERS});
    }

    /**
     * Split the keywords of a frame composite between the frame and its central `tag`. Unprefixed parameters
     * of `tag` go to it; `prefix` and `frame_` force any attribute. `composed` names are set by the composite;
     * `parameters` are its own keywords.
     */
    frameRoute(attrs, {owner, tag, prefix, composed, parameters = new Set()}) {
        const declared = name => new Set(this.schema[name].attributes.parameters.filter(parameter => !parameter.kind.startsWith('var_')).map(parameter => parameter.name));
        const source = new Set([...FRAMEWORK_ATTRIBUTES, ...META_ATTRIBUTES]);
        const childNames = declared(tag), frameNames = declared('framePane');
        // A declared parameter family (grid selected_<field>); most elements declare none.
        const family = this.schema[tag]._meta.parameterPattern, pattern = family ? new RegExp(family) : null;
        // A name the frame also accepts stays on the frame unless forced with the prefix.
        const routed = name => (childNames.has(name) || Boolean(pattern?.test(name))) && !frameNames.has(name) && !source.has(name)
            && !composed.has(name) && !parameters.has(name);
        const frame = {}, child = {};
        for (const [key, value] of Object.entries(attrs)) {
            let name, target;
            if (key.startsWith(prefix)) {
                name = key.slice(prefix.length); target = child;
                if (composed.has(name)) throw new TypeError(`${owner}: '${key}' is composed by ${owner}`);
            } else if (key.startsWith('frame_')) { name = key.slice('frame_'.length); target = frame; }
            else { name = key; target = routed(key) ? child : frame; }
            if (Object.hasOwn(target, name)) throw new TypeError(`${owner}: '${name}' is given twice`);
            target[name] = value;
        }
        return [frame, child];
    }

    /** Tag prefixes of the parent dialects, from the `_name` of the classes above GramlotBuilder. */
    static get dialectPrefixes() {
        const prefixes = [];
        for (let cls = Object.getPrototypeOf(GramlotBuilder); cls && cls !== Function.prototype; cls = Object.getPrototypeOf(cls)) {
            if (Object.hasOwn(cls, '_name') && cls._name) prefixes.push(`${cls._name}_`);
        }
        return prefixes;
    }

    constructor(name = null, {collections = [], auth = null, nameSyntax = NAME_SYNTAX, page = null, sourceLanguage = null} = {}) {
        if (!(nameSyntax instanceof NameSyntax)) throw new TypeError(`nameSyntax must be a NameSyntax, not ${nameSyntax}`);
        super(name);
        this._binding = null;
        this._auth = auth;
        this._sourceLanguage = sourceLanguage;
        this._intlStrings = new Set();
        this._page = page;
        this._nameSyntax = nameSyntax;
        for (const collection of collections) this.loadCollection(collection);
    }

    /** The Page building this Source, or null outside a page build. */
    get page() { return this._page; }

    /** The `auth` evaluator, `rule => null | 'not_authenticated' | 'not_authorized'`, or null:
     * without it every element is serialised. */
    get auth() { return this._auth; }

    /** The NameSyntax of the method names of `remote`: the one of the server that built this builder
     * (`GramlotServer.nameSyntax`) or of the page (`Gramlot` option `nameSyntax`), the core default
     * `NAME_SYNTAX` otherwise. */
    get nameSyntax() { return this._nameSyntax; }

    /** The BindingRuntime of the Gramlot page that owns this builder, or null for authoring alone. */
    get binding() { return this._binding; }
    /** Set by Gramlot right after creating the builder (§4.3). */
    set binding(runtime) { this._binding = runtime; }

    /** Builder supplies typed slots; Gramlot owns activation, CSP and page-local _F. */
    evaluatePointerExpression(node, name, raw, expression, inputs) {
        return this.binding
            ? this.binding.inlineCompiler.compilePointerExpression(node, name, raw, expression.text)(inputs)
            : null;
    }

    /** Builder's nodeById; inside a Gramlot page it reads the nodeId map of the BindingRuntime (R06). */
    nodeById(nodeId) {
        if (!this.binding) return super.nodeById(nodeId);
        const node = this.binding.nodeIds.get(nodeId);
        if (!node) throw new Error(`nodeId not found: ${nodeId}`);
        return node.builder.wrapSource(node);
    }
    loadCollection(document) {
        this.loadGrammar(document instanceof ComponentCollection ? document.toDocument() : document);
        return this;
    }

    /**
     * Builder's schemaTag for authored names and resolved tags.
     *
     * A parent-dialect prefix reaches an element the node API shadows (`html_label`):
     * the prefixed name is returned as written and `bagCall`/`commandOnNode` resolve it,
     * because Builder's validation calls this method with resolved tags such as `data`.
     * The prefix `gramlot_` and the excluded declarations are errors.
     */
    schemaTag(name) {
        const lookup = name.toLowerCase();
        const prefixes = GramlotBuilder.dialectPrefixes;
        if (lookup.startsWith(`${GramlotBuilder._name}_`)) {
            throw new Error(`${name}: the tag prefix '${GramlotBuilder._name}_' is not accepted; use the prefix '${prefixes[0]}'`);
        }
        if (EXCLUDED_ELEMENTS.has(lookup)) throw new Error(`${name}: excluded from Gramlot`);
        const tag = this.schemaTagNames[lookup];
        if (tag) return tag;
        for (const prefix of prefixes) {
            if (lookup.startsWith(prefix) && this.schemaTagNames[lookup.slice(prefix.length)]) return lookup;
        }
        return null;
    }

    /** Builder's element call from the Proxy on a Source Bag. */
    bagCall(bag, tag, value, attrs) {
        tag = this.#authoredTag(tag);
        const [content, attributes, slots, slotParameters] = this.menuArguments(tag, value, attrs);
        const child = super.bagCall(bag, tag, content, attributes);
        if (slots != null) this.#menuSlots(this.wrapSource(child), slots, slotParameters);
        return child;
    }

    /** Builder's element call from the Proxy on a Source node. */
    commandOnNode(node, tag, value, attrs) {
        tag = this.#authoredTag(tag);
        const [content, attributes, slots, slotParameters] = this.menuArguments(tag, value, attrs);
        const child = super.commandOnNode(node, tag, content, attributes);
        if (slots != null) this.#menuSlots(this.wrapSource(child), slots, slotParameters);
        return child;
    }

    menuArguments(tag, value, attrs = {}) {
        if (tag === 'menu') {
            const {slots, ...attributes} = attrs;
            const slotParameters = slots == null ? null : menuSlotParameters(slots, attributes);
            return [value ?? new GramlotBuilderBag(null, this), attributes, slots, slotParameters];
        }
        if (tag === 'menuline' && value != null && value !== '-') {
            if (Object.hasOwn(attrs, 'command')) throw new TypeError('menuline command must be declared once');
            return [null, {...attrs, command: value}];
        }
        return [value, attrs];
    }

    /** Expand the menu declaration into ordinary Source children in author order. */
    #menuSlots(bar, slots, parameters, standalone = null) {
        for (const entry of slots.split(',')) {
            const token = entry.trim();
            if (token === '*') bar.spacer({flex: 1});
            else if (token === '|') bar.menuline('-');
            else if (/^[0-9]+$/.test(token)) bar.spacer({size: Number(token)});
            else {
                if (!/^[A-Za-z][A-Za-z0-9]*$/.test(token)) throw new TypeError(`Invalid menu slot: '${token}'`);
                const page = bar.rootBuilder.page;
                if (page == null && standalone) {
                    standalone(bar, token, parameters[token]);
                    continue;
                }
                if (page == null) throw new TypeError(`Menu slot '${token}' requires a Page`);
                const method = `slot_${token}`;
                if (typeof page[method] !== 'function') throw new TypeError(`Missing Page method: ${method}`);
                page[method](bar, parameters[token]);
            }
        }
    }

    /** Builder's value check, plus the excluded attributes (authoring names the tag). */
    validateNodeValues(tag, value, attrs = {}) {
        validateComponent(this.schema[tag]?._meta?.gramlot_component, attrs);
        if (tag === 'webcomponent') webcomponentCode(attrs);
        const excluded = excludedAttribute(attrs);
        if (excluded) throw new Error(`${tag}: attribute '${excluded}' is excluded from Gramlot`);
        const error = dataElementError(tag, attrs) ?? keywordPatternError(this.schema[tag], attrs);
        if (error) throw new Error(`${tag}: ${error}`);
        return super.validateNodeValues(tag, value, attrs);
    }

    /** Builder's node check, plus the excluded attributes (a Source node names tag and label). */
    validateNode(node, options = {}) {
        validateComponent(node._getMeta('gramlot_component'), options.attrs ?? node.getAttr());
        if (node.nodeTag === 'webcomponent') webcomponentCode(options.attrs ?? node.getAttr());
        const excluded = excludedAttribute(options.attrs ?? node.getAttr());
        if (excluded) throw new Error(`${node.nodeTag} '${node.label}': attribute '${excluded}' is excluded from Gramlot`);
        const error = dataElementError(node.nodeTag, options.attrs ?? node.getAttr())
            ?? keywordPatternError(this.schema[node.nodeTag], options.attrs ?? node.getAttr());
        if (error) throw new Error(`${node.nodeTag} '${node.label}': ${error}`);
        return super.validateNode(node, options);
    }

    /** The plain HTML declarations occupy their native slots in content models. */
    _validateChildren(parentTag, info, tags, includeMinimum) {
        try {
            return super._validateChildren(parentTag, info,
                tags.map(tag => ['html_button', 'html_colgroup', 'html_dialog', 'html_iframe'].includes(tag) ? tag.slice(5) : tag), includeMinimum);
        } catch (error) {
            if (!['button', 'colgroup', 'dialog', 'iframe'].includes(parentTag)) throw error;
            throw new Error(`${error.message}; for the HTML element use \`html_${parentTag}\``, {cause: error});
        }
    }

    /** Custom elements are outside the native HTML child catalogue, as components are. */
    _countsForGrammar(info) {
        return info === this.schema.button || (!info?._meta?.gramlot_component && info !== this.schema.webcomponent && super._countsForGrammar(info));
    }

    /** Builder's child insertion; a plain object `value` of `dataSetter` becomes `new Bag(value)` (P25). */
    setChild(bag, tag, value, attrs, parentOverride = null) {
        const plain = tag === 'dataSetter' && attrs?.value !== null && typeof attrs?.value === 'object'
            && Object.getPrototypeOf(attrs.value) === Object.prototype;
        let actual = plain ? {...attrs, value: new Bag(attrs.value)} : attrs;
        if (this._sourceLanguage) {
            const info = this.schema[tag];
            const component = info?._meta?.gramlot_component;
            const parent = parentOverride ?? bag.parentNode;
            const childParams = parent?._getMeta('gramlot_component')?.childParameters;
            const annotated = new Set(info?.attributes?.parameters?.filter(p =>
                p.annotation?.metadata?.some(m => m.kind === 'value' && m.value === 'intl_str')).map(p => p.name));
            if (component?._text?.qualification === 'intl_str') value = markLiteral(value, this._sourceLanguage);
            actual = {...actual};
            for (const [name, text] of Object.entries(actual)) {
                const key = name === 'aria_label' ? 'aria-label' : name;
                const spec = key === 'aria-label' || key === '_text' ? component?.[key] : component?.parameters?.[key];
                if (annotated.has(key) || spec?.qualification === 'intl_str' || childParams?.[key]?.qualification === 'intl_str') {
                    actual[name] = markLiteral(text, this._sourceLanguage);
                }
            }
        }
        const child = super.setChild(bag, tag, value, actual, parentOverride);
        // Keep the catalog independent of the current user's authorization.
        if (isMarkedLiteral(value)) this._intlStrings.add(value);
        for (const key in actual) {
            if (Object.hasOwn(actual, key) && isMarkedLiteral(actual[key])) this._intlStrings.add(actual[key]);
        }
        return child;
    }

    /** The schema tag of a `schemaTag` result; `data` is forbidden (P19). */
    #authoredTag(tag) {
        if (tag === 'data') throw new Error(DATA_FORBIDDEN);
        if (this.schemaTagNames[tag.toLowerCase()] === tag) return tag;
        const prefix = GramlotBuilder.dialectPrefixes.find(prefix => tag.startsWith(prefix));
        return this.schemaTagNames[tag.slice(prefix.length)];
    }
    /** The string renderer of the Gramlot Source (static render; authoring stays inert). */
    get renderer_html() { return new GramlotHtmlRenderer(this); }

    create() { this.setup(this.data); this.main(this.root); }
    computeLogic() {} // Browser declarations are not executed by server authoring.

    /**
     * Preserve mixed leading text when a scalar element gains children. The promoted `_text` keeps
     * its type, as the Python `_promote_child_content`; the browser renderer converts it to text once.
     */
    promoteNodeValue(node, oldValue, branch) {
        const attributes = oldValue !== null && oldValue !== undefined
            ? {_text: oldValue} : null;
        node.setValue(branch, true, attributes, true);
    }

    /**
     * Create a transportable reference descriptor for an authored node. A Source node given as an
     * attribute value becomes this descriptor when the Source is rendered or serialized
     * (`GramlotBuilderBagNode.referenceAttributes`). The browser gets the DOM element with
     * `gramlot.dom.getDomNode(node)`.
     */
    reference(node) {
        node = sourceTarget(node);
        if (!(node instanceof SourceBagNode)) throw new TypeError('Reference requires an element');
        let id = node.getAttr('__ref');
        if (id === null || id === undefined) {
            id = randomId();
            node.setAttr({__ref: id});
        }
        return {$gramlotRef: id, kind: 'node'};
    }

    /** Serialization-only Source with a request-local iterator for both TYTX formats. */
    wireSource(localizer = null) {
        const wire = new GramlotBuilderBag();
        wire._nodeFlattener = this.source._prepareNodes.bind(this.source, this.auth, localizer);
        return wire;
    }

    /** The Source of `wireSource` encoded as TYTX text, as the Python `to_tytx`. It embeds a Source for
     * `startSource`. The servers do not send this text: an RPC answer carries `wireSource` as a `.tytxl` block. */
    toTytx(localizer = null) {
        return toTytx(this.wireSource(localizer));
    }
}

function markLiteral(value, language) {
    if (typeof value !== 'string' || !value.trim() || /^[=^]/.test(value) || SOURCE_MARKER.test(value)) return value;
    return value + '::[' + language + ']';
}

function isMarkedLiteral(value) {
    return typeof value === 'string' && value.endsWith(']') && !/^[=^]/.test(value) && SOURCE_MARKER.test(value);
}
