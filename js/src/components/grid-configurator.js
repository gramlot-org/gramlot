import {Bag, sourceTarget} from '@gramlot/gramlot';
import {randomId} from '../random-id.js';
import {GridStructEditor} from './grid-struct-editor.js';
import {CELL_STYLES, HEADER_STYLES, MEMBER_STYLES} from './grid-structure.js';

/** Types offered for a new calculated column (legacy configurator: N, L, T, B, D). */
const NEW_COLUMN_TYPES = 'N:Decimal,L:Integer,T:Text,B:Boolean,D:Date';
const COLUMN_TYPES = 'T:Text,B:Boolean,L:Integer,R:Real,N:Decimal,D:Date,H:Time,DHZ:Date and time';
// Legacy configurator: totalize only for numeric and boolean types.
const TOTALIZABLE = new Set(['L', 'R', 'N', 'B']);
const STYLE_FIELDS = {background:['textbox', 'Background'], color:['textbox', 'Color'], border:['textbox', 'Border'],
    font_size:['textbox', 'Font size'], font_style:['filteringSelect', 'Font style', 'normal,italic'],
    font_weight:['filteringSelect', 'Font weight', 'normal,bold,bolder,lighter'],
    font_variant:['filteringSelect', 'Font variant', 'normal,small-caps'], font_family:['textbox', 'Font family']};

/**
 * View configurator of one grid: a floatingPane with the master-detail editing of the grid struct
 * (the column list beside a form of the selected column, and the same for the columnsets), composed
 * as Source in the grid on first opening. Every edit writes the live struct through GridStructEditor;
 * the window's own Data holds only the selection, the dialog drafts and values derived from the struct.
 */
export class GridConfigurator {
    #context; #host;
    #path = null; #data = null; #editor = null; #fields = '';
    #fieldMenu = null; #registrations = []; #releaseView = null; #listNode = null;
    #syncing = false; #ordering = false;

    /** `host` gives `structpath()` (absolute), `formulaErrors()`, `label()` and `saveViewMethod()`. */
    constructor(context, host) {
        this.#context = context;
        this.#host = host;
        context.sourceNode.rootBuilder.binding.bindingFor(context.sourceNode).track(() => this.dispose());
    }

    get source() { return this.#context.sourceNode; }
    get runtime() { return this.source.rootBuilder.binding; }
    /** The struct editor of the open configurator, or null before the first opening. */
    get editor() { return this.#editor; }
    /** Absolute Data path of the configurator state, or null before the first opening. */
    get path() { return this.#path; }

    /** `grid:configurator`: compose the window on first use, then open it with its state kept. */
    open() {
        this.#build();
        this.#data.setItem('open', true);
    }

    #build() {
        if (this.#data) return;
        const owner = this.source, builder = owner.rootBuilder;
        for (const tag of ['floatingPane', 'dialog', 'framePane', 'formlet', 'stackContainer', 'borderContainer', 'contentPane']) {
            if (!builder.schemaTag(tag)) throw new TypeError(`grid configurator requires the ${tag} element (layout collection)`);
        }
        this.#editor = new GridStructEditor(this.runtime.data, this.#host.structpath());
        this.#path = `_gramlot.grid.${randomId()}.configurator`;
        this.#data = new Bag({open:false, page:'columns', columnsView:true, columnsetsView:false, selected:null, columnPath:null,
            columnsetSelected:null, columnsetPath:null, hasColumn:false, noColumn:true, hasColumnset:false, noColumnset:true, visible:'', columnsetValues:'', formulaDisabled:true, totalizeDisabled:true,
            styleSummary:'', headerStyleSummary:'', cellsStyleSummary:'', status:'', styleOpen:false, headerStyleOpen:false, cellsStyleOpen:false,
            newColumn:new Bag({open:false, field:null, name:null, dtype:'N', formula:null, error:''}),
            newColumnset:new Bag({open:false, code:null, name:null, error:''})});
        owner.setRelativeData(this.#path, this.#data);
        const container = builder.wrapSource(owner).div({node_label:`configurator_${randomId()}`, slot:'configurator', display:'contents'});
        const pane = sourceTarget(container);
        pane.setAttr({datapath:this.#path});
        const fragment = new builder.source.constructor(null, builder);
        this.#compose(builder.wrapSource(fragment));
        const prepared = this.runtime.gramlot.src.prepareSource(fragment);
        this.runtime.renderer.validateCandidate(prepared);
        pane.setValue(prepared);
        this.refresh();
        this.connect();
    }

    /** Menu nodes reach this configurator from their menuline actions. */
    #menu(parent, attrs) {
        const menu = parent.menu(attrs);
        Object.defineProperty(sourceTarget(menu), 'gridConfigurator', {value:this, configurable:true});
        return menu;
    }
    #action(method, ...args) {
        return `this.parentBag.parentNode.gridConfigurator.${method}(${args.map(arg => JSON.stringify(arg)).join(',')})`;
    }

    #compose(root) {
        const abs = name => `^${this.#path}.${name}`;
        const window = root.floatingPane({title:`Configure view · ${this.#host.label()}`, open:'^.open', width:'800px', height:'560px',
            movable:true, resizable:true, maximizable:true, node_label:'window'});
        const frame = window.frame;
        const bar = this.#menu(frame.top, {presentation:'bar', node_label:'bar', aria_label:'Configurator toolbar', class:'gramlot-grid-toolbar'});
        bar.menuline({caption:'Columns', checked:'^.columnsView', node_label:'columns', action:this.#action('showPage', 'columns')});
        bar.menuline({caption:'Columnsets', checked:'^.columnsetsView', node_label:'columnsets', action:this.#action('showPage', 'columnsets')});
        bar.menuline({caption:'Add', icon:'+', labelPosition:'tooltip', tooltip:'Add a calculated column or a columnset',
            node_label:'add', action:this.#action('openAdd')});
        bar.spacer({flex:1});
        bar.menuline({caption:'Copy structure', icon:'⎘', labelPosition:'tooltip', tooltip:'Copy the structure as TYTX',
            node_label:'copy', action:this.#action('copyStructure')});
        if (this.#host.saveViewMethod()) bar.menuline({caption:'Save view', icon:'✓', node_label:'save', action:this.#action('saveView')});
        frame.bottom.div('^.status', {role:'alert', node_label:'status', padding:'2px 10px', min_height:'1.4em', font_size:'12px',
            color:'var(--gramlot-error)'});
        const stack = frame.center.stackContainer({selectedPage:'^.page', node_label:'pages'});
        this.#columnsPage(stack.borderContainer({pageName:'columns', node_label:'columnsPage'}), abs);
        this.#columnsetsPage(stack.borderContainer({pageName:'columnsets', node_label:'columnsetsPage'}), abs);
        this.#newColumnDialog(root);
        this.#newColumnsetDialog(root);
        this.#styleDialog(root, {open:'^.styleOpen', datapath:'^.columnPath', title:'Cell style', names:CELL_STYLES, label:'cellStyle'});
        this.#styleDialog(root, {open:'^.headerStyleOpen', datapath:'^.columnsetPath', title:'Columnset header style', names:HEADER_STYLES, label:'headerStyle'});
        this.#styleDialog(root, {open:'^.cellsStyleOpen', datapath:'^.columnsetPath', title:'Columnset cell style', names:MEMBER_STYLES, label:'cellsStyle'});
    }

    #columnsPage(page, abs) {
        const left = page.contentPane({region:'left', width:'340px', splitter:true, minSize:200, maxSize:520, node_label:'list'});
        const list = left.grid({storepath:this.#editor.columnsPath, rowMode:'attributes', selectionMode:'single', selfDragRows:true,
            selectedId:'^.selected', height:'100%', width:'100%', node_label:'grid'});
        this.#listNode = sourceTarget(list);
        const struct = list.struct();
        struct.column({field:'shown', name:'', title:'Visible', width:'32px', align:'center', check:'multiple', checked:'^.visible', checkedField:'field'});
        struct.column({field:'name', name:'Caption', width:'104px'});
        struct.column({field:'field', name:'Field', width:'84px'});
        struct.column({field:'dtype', name:'Type', width:'44px'});
        struct.column({field:'formula', name:'ƒ', title:'Formula', width:'56px'});
        const center = page.contentPane({region:'center', padding:'10px 14px', overflow:'auto', node_label:'detail'});
        center.div('Select a column in the list.', {hidden:'^.hasColumn', color:'var(--gramlot-text-secondary)', node_label:'hint'});
        const form = center.formlet({datapath:'^.columnPath', hidden:abs('noColumn'), columns:1, lbl_position:'L', node_label:'form'});
        form.textbox({value:'^.?name', lbl:'Caption'});
        form.textbox({value:'^.?field', lbl:'Field', readonly:true});
        form.filteringSelect({value:'^.?dtype', lbl:'Type', values:COLUMN_TYPES});
        form.textbox({value:'^.?formula', lbl:'Formula', disabled:abs('formulaDisabled')});
        const insert = this.#menu(form, {presentation:'bar', node_label:'formulaTools', aria_label:'Formula tools'});
        this.#fieldMenu = sourceTarget(this.#menu(insert.menuline({caption:'Insert field', icon:'ƒ', node_label:'insertField',
            disabled:abs('formulaDisabled')}), {node_label:'fields'}));
        form.textbox({value:'^.?format', lbl:'Format'});
        form.textbox({value:'^.?width', lbl:'Width', placeholder:'120px'});
        form.filteringSelect({value:'^.?columnset', lbl:'Columnset', values:abs('columnsetValues')});
        form.checkbox({value:'^.?totalize', lbl:'Totalize', disabled:abs('totalizeDisabled')});
        form.checkbox({value:'^.?edit', lbl:'Edit'});
        form.checkbox({value:'^.?hidden', lbl:'Hidden'});
        form.textbox({value:abs('styleSummary'), lbl:'Style', readonly:true, node_label:'styleSummary'});
        this.#menu(form, {presentation:'bar', node_label:'styleTools', aria_label:'Style tools'})
            .menuline({caption:'Edit style…', node_label:'editStyle', action:this.#action('openStyle', 'styleOpen')});
    }

    #columnsetsPage(page, abs) {
        const left = page.contentPane({region:'left', width:'300px', splitter:true, minSize:200, maxSize:480, node_label:'list'});
        const list = left.grid({storepath:this.#editor.columnsetsPath, rowMode:'attributes', selectionMode:'single',
            selectedId:'^.columnsetSelected', height:'100%', width:'100%', node_label:'grid'});
        const struct = list.struct();
        struct.column({field:'code', name:'Code', width:'100px'});
        struct.column({field:'name', name:'Name', width:'170px'});
        const center = page.contentPane({region:'center', padding:'10px 14px', overflow:'auto', node_label:'detail'});
        center.div('Select a columnset in the list.', {hidden:'^.hasColumnset', color:'var(--gramlot-text-secondary)', node_label:'hint'});
        const form = center.formlet({datapath:'^.columnsetPath', hidden:abs('noColumnset'), columns:1, lbl_position:'L', node_label:'form'});
        form.textbox({value:'^.?code', lbl:'Code', readonly:true});
        form.textbox({value:'^.?name', lbl:'Name'});
        form.textbox({value:abs('headerStyleSummary'), lbl:'Header style', readonly:true, node_label:'headerStyleSummary'});
        form.textbox({value:abs('cellsStyleSummary'), lbl:'Cell style', readonly:true, node_label:'cellsStyleSummary'});
        const tools = this.#menu(form, {presentation:'bar', node_label:'styleTools', aria_label:'Style tools'});
        tools.menuline({caption:'Edit header style…', node_label:'editHeaderStyle', action:this.#action('openStyle', 'headerStyleOpen')});
        tools.menuline({caption:'Edit cell style…', node_label:'editCellsStyle', action:this.#action('openStyle', 'cellsStyleOpen')});
    }

    #dialog(root, {open, title, label, datapath = null}) {
        const dialog = root.dialog({title, open, width:'380px', node_label:label, ...(datapath ? {datapath} : {})});
        return dialog.frame;
    }

    #newColumnDialog(root) {
        const frame = this.#dialog(root, {open:'^.newColumn.open', title:'New calculated column', label:'newColumn', datapath:'.newColumn'});
        const form = frame.center.formlet({columns:1, lbl_position:'L', padding:'12px', node_label:'form'});
        form.textbox({value:'^.field', lbl:'Field', required:true});
        form.textbox({value:'^.name', lbl:'Caption'});
        form.filteringSelect({value:'^.dtype', lbl:'Type', values:NEW_COLUMN_TYPES});
        form.textbox({value:'^.formula', lbl:'Formula', required:true});
        form.div('^.error', {role:'alert', color:'var(--gramlot-error)', node_label:'error'});
        const bar = this.#menu(frame.bottom, {presentation:'bar', node_label:'bar'});
        bar.spacer({flex:1});
        bar.menuline({caption:'Cancel', node_label:'cancel', action:this.#action('closeDialog', 'newColumn')});
        bar.menuline({caption:'Add column', node_label:'confirm', action:this.#action('addColumn')});
    }

    #newColumnsetDialog(root) {
        const frame = this.#dialog(root, {open:'^.newColumnset.open', title:'New columnset', label:'newColumnset', datapath:'.newColumnset'});
        const form = frame.center.formlet({columns:1, lbl_position:'L', padding:'12px', node_label:'form'});
        form.textbox({value:'^.code', lbl:'Code', required:true});
        form.textbox({value:'^.name', lbl:'Name'});
        form.div('^.error', {role:'alert', color:'var(--gramlot-error)', node_label:'error'});
        const bar = this.#menu(frame.bottom, {presentation:'bar', node_label:'bar'});
        bar.spacer({flex:1});
        bar.menuline({caption:'Cancel', node_label:'cancel', action:this.#action('closeDialog', 'newColumnset')});
        bar.menuline({caption:'Add columnset', node_label:'confirm', action:this.#action('addColumnset')});
    }

    /** One style form bound to the `?attr` of the edited node; `names` may carry the `cells_` prefix. */
    #styleDialog(root, {open, datapath, title, names, label}) {
        const dialog = root.dialog({title, open, width:'360px', node_label:label, closable:true});
        const frame = dialog.frame;
        const form = frame.center.formlet({datapath, columns:1, lbl_position:'L', padding:'12px', node_label:'form'});
        for (const name of names) {
            const [tag, caption, values] = STYLE_FIELDS[name.replace(/^cells_/, '')];
            form[tag]({value:`^.?${name}`, lbl:caption, ...(values ? {values} : {})});
        }
        const flag = open.slice(2);
        this.#menu(frame.bottom, {presentation:'bar', node_label:'bar'}).menuline({caption:'Close', node_label:'close', action:this.#action('closeStyle', flag)});
    }

    showPage(name) {
        this.#data.setItem('page', name);
        this.#data.setItem('columnsView', name === 'columns');
        this.#data.setItem('columnsetsView', name === 'columnsets');
    }

    /** Add on the current page: a calculated column or a columnset. */
    openAdd() {
        const draft = this.#data.getItem(this.#data.getItem('page') === 'columns' ? 'newColumn' : 'newColumnset');
        draft.setItem('error', '');
        draft.setItem('open', true);
    }
    closeDialog(name) { this.#data.setItem(`${name}.open`, false); }
    openStyle(flag) { this.#data.setItem(flag, true); }
    closeStyle(flag) { this.#data.setItem(flag, false); }

    /** Append the calculated column of the dialog; an error stays in the dialog. */
    addColumn() {
        const draft = this.#data.getItem('newColumn');
        try {
            this.#editor.addColumn({field:draft.getItem('field'), name:draft.getItem('name'), dtype:draft.getItem('dtype'), formula:draft.getItem('formula')});
        } catch (error) { draft.setItem('error', error.message); return; }
        for (const name of ['field', 'name', 'formula']) draft.setItem(name, null);
        draft.setItem('error', '');
        draft.setItem('open', false);
    }

    addColumnset() {
        const draft = this.#data.getItem('newColumnset');
        try {
            this.#editor.addColumnset({code:draft.getItem('code'), name:draft.getItem('name')});
        } catch (error) { draft.setItem('error', error.message); return; }
        for (const name of ['code', 'name']) draft.setItem(name, null);
        draft.setItem('error', '');
        draft.setItem('open', false);
    }

    /** Append `field` to the formula of the selected column (legacy: separated by a space). */
    insertField(field) {
        const label = this.#data.getItem('selected');
        const formula = this.#editor.column(label).getAttr('formula');
        this.#editor.update(label, {formula:formula ? `${formula} ${field}` : field});
    }

    /** Legacy briefcase: the struct as TYTX text in the clipboard. */
    async copyStructure() {
        try { await this.runtime.gramlot.utl.inout.copyText(this.#editor.toTytx()); }
        catch (error) { this.#context.reportError(error, 'Grid configurator'); }
    }

    /** Save view: the page Logic method named by the grid's `saveViewMethod` receives the live struct Bag. */
    async saveView() {
        try { await this.#context.callLogic(this.#host.saveViewMethod(), {struct:this.#editor.struct}); }
        catch (error) { this.#context.reportError(error, 'Grid configurator'); }
    }

    connect() {
        if (!this.#data || this.#registrations.length) return;
        const router = this.runtime.router, receive = method => ({receive:() => this[method]()});
        this.#registrations.push(router.register({path:this.#editor.path, subtree:true, recipient:receive('structChanged')}));
        this.#registrations.push(router.register({path:`${this.#path}.visible`, recipient:receive('visibleChanged')}));
        for (const name of ['selected', 'columnsetSelected']) this.#registrations.push(router.register({path:`${this.#path}.${name}`, recipient:receive('refresh')}));
        // The list grid's own view (the runtime keeps one per grid node): its manual order is the struct order.
        const view = this.runtime.collectionView(this.#listNode, this.#editor.columns, 'attributes');
        // The struct moves after the view has notified its own change.
        this.#releaseView = view.subscribe(() => queueMicrotask(() => this.#listOrderChanged(view)));
    }

    disconnect() {
        for (const registration of this.#registrations) registration.close();
        this.#registrations = [];
        this.#releaseView?.(); this.#releaseView = null;
    }

    dispose() {
        this.disconnect();
        if (this.#path) this.runtime.data.popNode(this.#path);
    }

    structChanged() {
        if (this.#syncing) return;
        this.#syncing = true;
        try {
            for (const node of this.#editor.columns.getNodes()) this.#editor.clearEmpty(node);
            for (const node of this.#editor.columnsets.getNodes()) this.#editor.clearEmpty(node);
        } finally { this.#syncing = false; }
        this.refresh();
    }

    visibleChanged() {
        if (this.#syncing) return;
        this.#editor.setVisible(this.#data.getItem('visible'));
    }

    /** The list's manual order (after a row drag) becomes the struct order; a header sort does not. */
    #listOrderChanged(view) {
        if (!this.#releaseView || this.#ordering || view.sortedBy !== '') return;
        const labels = view.getRows(false).map(node => node.label);
        if (labels.join(',') === this.#editor.columns.getNodes().map(node => node.label).join(',')) return;
        this.#ordering = true;
        try {
            this.#editor.order(labels);
            // A moved Bag node re-enters the view at its end: the view takes the struct order again.
            const nodes = this.#editor.columns.getNodes();
            nodes.forEach((node, index) => { if (index) view.moveRow(node, nodes[index - 1], true); });
        } finally { this.#ordering = false; }
    }

    /** Called by the grid after each projection: the formula errors are current. */
    update() {
        if (!this.#data) return;
        this.refresh();
    }

    /** Values derived from the struct and the selection; the struct itself is never copied. */
    refresh() {
        if (!this.#data) return;
        const data = this.#data, editor = this.#editor, set = (name, value) => { if (data.getItem(name) !== value) data.setItem(name, value); };
        this.#syncing = true;
        try {
            const columns = editor.columns, columnsets = editor.columnsets;
            const selected = data.getItem('selected'), columnsetSelected = data.getItem('columnsetSelected');
            const column = selected ? columns.getNode(selected) ?? null : null;
            const columnset = columnsetSelected ? columnsets.getNode(columnsetSelected) ?? null : null;
            set('columnPath', column ? editor.columnPath(column.label) : null);
            set('columnsetPath', columnset ? editor.columnsetPath(columnset.label) : null);
            set('hasColumn', column !== null); set('noColumn', column === null);
            set('hasColumnset', columnset !== null); set('noColumnset', columnset === null);
            set('visible', editor.visibleFields());
            set('columnsetValues', columnsets.getNodes().map(node => `${node.label}:${node.getAttr('name') ?? node.label}`).join(','));
            set('formulaDisabled', !column?.getAttr('calculated'));
            set('totalizeDisabled', !TOTALIZABLE.has(column?.getAttr('dtype')));
            set('styleSummary', column ? GridStructEditor.styleSummary(column) : '');
            set('headerStyleSummary', columnset ? GridStructEditor.styleSummary(columnset, HEADER_STYLES) : '');
            set('cellsStyleSummary', columnset ? GridStructEditor.styleSummary(columnset, MEMBER_STYLES, 'cells_') : '');
            const structure = editor.error();
            const formula = column ? this.#host.formulaErrors().get(column.getAttr('field')) : undefined;
            set('status', structure ? structure.message : formula ? `${column.getAttr('field')}: ${formula.message}` : '');
            this.#refreshFields(columns.getNodes().map(node => node.getAttr('field')));
        } finally { this.#syncing = false; }
    }

    /** The Insert field menu lists the struct fields; it is rebuilt when they change. */
    #refreshFields(fields) {
        const signature = fields.join(',');
        if (signature === this.#fields) return;
        this.#fields = signature;
        const builder = this.source.rootBuilder, fragment = new builder.source.constructor(null, builder);
        const lines = builder.wrapSource(fragment);
        for (const field of fields) lines.menuline({caption:field, node_label:field, action:this.#action('insertField', field)});
        const prepared = this.runtime.gramlot.src.prepareSource(fragment);
        this.runtime.renderer.validateCandidate(prepared);
        this.#fieldMenu.setValue(prepared);
    }
}
