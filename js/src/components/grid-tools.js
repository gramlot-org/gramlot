import {attachGridMenu} from './grid-menu.js';
import {callLogic} from '../binding/hooks.js';
import {GridPicker} from './grid-picker.js';
import {gridText} from './grid-messages.js';
import {groupAliases,openConfigurator} from './grid-configurator.js';
import {gridColumnPalette} from './grid-column-palette.js';
import {displayText} from '../formatted-content.js';
import {Bag} from '@genrojs/bag';
import {loadLibrary} from '../libraries.js';
import {isDecimal} from '@genrojs/tytx';
import {Toast} from '../binding/toast.js';
import {GridRows} from './grid-rows.js';

const fieldBindings = new WeakSet();

function registerFieldsTree(runtime) {
    if (fieldBindings.has(runtime)) return;
    const notice = new Toast(runtime.gramlot);
    const tr = key => gridText(runtime.gramlot.src.renderer.destination.ownerDocument, key);
    const warn = (field, reason) => notice.show(field + ' — ' + reason, true);
    runtime.gramlot.subscribe('selection_column_error', ({field, reason}) => warn(field, reason));
    const publish = change => runtime.gramlot.publish({topic:'selection_column',server:true},change);
    async function add(node, attr, position) {
        const change = {field:attr.fieldpath, caption:attr.fullcaption, ...position};
        if (attr.many_path) {
            let dtype = attr.dtype;
            const operations = [];
            const levels = attr.many_path.split('.').reverse();
            for (const [index, level] of levels.entries()) {
                const numeric = ['I','L','N','R'].includes(dtype);
                const text = ['A','C','T'].includes(dtype);
                const join = text && index === levels.length - 1;
                const choices = {
                    ...(numeric ? {sum:tr('Sum'),avg:tr('Average')} : {}),
                    ...(join ? {join:tr('Join')} : {}),
                    count:tr('Count'), distinct:tr('Count distinct'),
                    ...(numeric || text || ['D','H','DHZ'].includes(dtype) ? {min:tr('Minimum'),max:tr('Maximum')} : {})
                };
                const fields = [{name:'operation', lbl:level, tag:'select', values:choiceValues(choices)}];
                if (join) fields.push({name:'separator', lbl:tr('Join separator')});
                const answer = await runtime.askDialog.show(runtime.bindingFor(node),
                    {title:attr.fullcaption, fields}, {operation:Object.keys(choices)[0], separator:change.separator ?? ', '});
                if (answer === null) return;
                operations.push(answer.operation);
                if (answer.operation === 'join') change.separator = answer.separator ?? '';
                if (['count','distinct','avg','sum'].includes(answer.operation)) dtype = 'N';
            }
            change.operations = operations.join(',');
        }
        publish(change);
    }
    const dimensions = new Set(['break','join','date','year','month','day']);
    function configure(node, changes) {
        const state = node.GET('.state');
        if (!state) return warn(tr('Grouped view'),tr('The selection is not ready.'));
        const {plan,tree,counter,revision} = state.asDict();
        runtime.gramlot.publish({topic:'selection_branch',server:true},{tree,counter,revision,...changes,plan:changes.plan ? JSON.stringify(changes.plan) : plan});
    }
    function orderedPlan(node, byAlias) {
        const cells=node.GET('.structure.view_0.rows_0');
        if (!cells || node.GET('.state.tree')) return;
        const keys=cells.keys().filter(key=>byAlias.has(key));
        if (keys.length!==byAlias.size) return;
        const levels=keys.filter(key=>key.startsWith('d'));
        const measures=keys.filter(key=>key.startsWith('m'));
        if (levels.some((key,i)=>key!=='d'+i) || measures.some((key,i)=>key!=='m'+i))
            return keys.map(key=>byAlias.get(key));
    }
    class Logic {
        flat(node) { configure(node,{tree:false}); }
        tree(node) { configure(node,{tree:true}); }
        counter(node) { configure(node,{counter:!node.GET('.state.counter')}); }
        reorder(node) {
            const state=node.GET('.state');
            if (!state) return;
            const plan=JSON.parse(state.getItem('plan'));
            const pending=node.GET('.pendingDrop');
            if (pending) {
                const {revision,expected,next}=JSON.parse(pending);
                if (state.getItem('revision')!==revision) {
                    node.SET('.pendingDrop',null);
                    if (expected===JSON.stringify(plan)) configure(node,{plan:next});
                    else warn(tr('Grouped view'),tr('The view changed. Drop the column again.'));
                    return;
                }
            }
            const ordered=orderedPlan(node,groupAliases(plan));
            if (!ordered) return;
            const first=ordered.find(item=>dimensions.has(item.mode));
            if (first?.mode==='join' || first?.noBreak) {
                node.SET('.pendingDrop',null);
                warn(first.caption,tr('A joined field needs a preceding grouping level.'));
                return;
            }
            configure(node,{plan:ordered});
        }
        async group(node,{dropValues,path,placement}) {
            const {field,caption,dtype} = dropValues.groupfield;
            const state=node.GET('.state');
            if (!state) return warn(caption,tr('The selection is not ready.'));
            if (node.GET('.pendingDrop')) return warn(caption,tr('Wait for the previous column.'));
            const original=JSON.parse(state.getItem('plan'));
            const byAlias=groupAliases(original);
            const ordered=orderedPlan(node,byAlias);
            const plan=ordered || original;
            const first=plan.find(item=>dimensions.has(item.mode));
            if (first?.mode==='join' || first?.noBreak)
                return warn(caption,tr('Move a grouping level before the joined field.'));
            const expected=JSON.stringify(plan);
            const revision=state.getItem('revision');
            const numeric=['I','L','N','R'].includes(dtype), date=['D','DH','DHZ'].includes(dtype);
            const choices={
                ...(numeric?{sum:tr('Sum'),avg:tr('Average'),min:tr('Minimum'),max:tr('Maximum')}:{}),
                ...(date?{date:tr('Date format')}:{}),
                break:tr('Group by'),join:tr('Same level'),distinct:tr('Count distinct')
            };
            const fields=[{name:'caption',lbl:tr('Caption'),required:true},
                {name:'mode',lbl:tr('Aggregation'),tag:'select',values:choiceValues(choices)}];
            if (date) fields.push({name:'pattern',lbl:tr('Date format'),tag:'select',
                values:choiceValues({'YYYY-MM':tr('Year / month'),YYYY:tr('Year'),YY:tr('Short year'),'YYYY-Q':tr('Year / quarter'),Q:tr('Quarter'),MM:tr('Month number'),TMMonth:tr('Month'),TMMon:tr('Short month'),'YYYY-MM-DD':tr('Date'),DD:tr('Day'),TMDay:tr('Weekday'),TMDy:tr('Short weekday'),D:tr('Weekday (Sunday first)'),ID:tr('ISO weekday'),W:tr('Week of month'),WW:tr('Week of year'),IW:tr('ISO week')})});
            if (date) fields.push({name:'noBreak',lbl:tr('Same level'),tag:'select',values:choiceValues({no:tr('No'),yes:tr('Yes')})});
            if (numeric) fields.push({name:'totalize',lbl:tr('Subtotals'),tag:'select',values:choiceValues({yes:tr('Yes'),no:tr('No')})},
                {name:'nonzero',lbl:tr('Exclude zero'),tag:'select',values:choiceValues({no:tr('No'),yes:tr('Yes')})},
                {name:'minimum',lbl:tr('Minimum')},{name:'maximum',lbl:tr('Maximum')});
            fields.push({name:'empty',lbl:tr('Empty value')});
            const answer=await runtime.askDialog.show(runtime.bindingFor(node),{title:tr('Add column'),fields},
                {caption,mode:Object.keys(choices)[0],pattern:'YYYY-MM',noBreak:'no',totalize:'yes',nonzero:'no'});
            if (!answer) return;
            const current=node.GET('.state');
            if (!current || (current.getItem('revision')!==revision &&
                    JSON.stringify(JSON.parse(current.getItem('plan')))!==expected))
                return warn(caption,tr('The view changed. Drop the column again.'));
            const item={field,...answer,noBreak:answer.mode==='date' && answer.noBreak==='yes',totalize:answer.totalize!=='no',nonzero:answer.nonzero==='yes'};
            const target=byAlias.get(path);
            const index=target ? plan.indexOf(target)+Number(placement==='after') : plan.length;
            if ((item.mode==='join' || item.noBreak) && !plan.slice(0,index).some(c=>dimensions.has(c.mode)))
                return warn(caption,tr('Choose a parent level first.'));
            plan.splice(index,0,item);
            // The visual order can precede the server acknowledgement of a move.
            if (ordered && current.getItem('revision')===revision) {
                node.SET('.pendingDrop',JSON.stringify({revision,expected,next:plan}));
                return;
            }
            configure(node,{plan});
        }
        header(node,{dragValues,path,item}) {
            dragValues.groupfield = {field:item.field_getter || path,caption:item.name,dtype:item.dtype};
            dragValues.gridcolumn = path;
            node.SET('._fieldsTree.hideTrash',false);
        }
        end(node) { node.SET('._fieldsTree.hideTrash',true); }
        field(node,{dragValues,item}) {
            const {fieldpath, node_kind, relation_direction} = item.attr;
            if (!fieldpath || node_kind === 'group') return false;
            if (relation_direction === 'descending') {
                warn(item.attr.fullcaption, tr('Expand this relation and drag a field to aggregate.'));
                return false;
            }
            dragValues['text/plain'] = fieldpath;
            // Many-side fields need a projection/aggregation before they can be grouped.
            if (node_kind === 'column' && !item.attr.many_path)
                dragValues.groupfield = {field:fieldpath,caption:item.attr.fullcaption,dtype:item.attr.dtype};
        }
        pick(node) {
            const path = node.GET('.selection');
            if (!path) return;
            const item = node.GET('.store').getNode(path);
            if (item?.attr.node_kind === 'column') {
                add(node, item.attr, {placement:'toggle'});
                node.SET('.selection',null);
            }
        }
        place(node,context) {
            const {dropValues,path,placement,shiftKey}=context;
            const data=dropValues.nodeattr;
            const handler=node.getAttr('onDroppedColumn');
            if (handler) {
                const treeNode=runtime.gramlot.src.source.getNode(context.source.sourcePath.slice('_root_.'.length));
                return callLogic(runtime,node,handler,{...context,data,column:path,treeNode,
                    fieldcellattr:shiftKey && !data.many_path ? data.fieldcellattr ?? null : null});
            }
            return add(node,data,{target:path ?? null,placement});
        }
        remove(node,{dropValues}) { publish({field:dropValues.gridcolumn,placement:'remove'}); }
    }
    runtime.logicRegistry.register(Logic,{group:'gridFields',resource:'gramlot:grid'});
    fieldBindings.add(runtime);
}

/** Export formats of `grid:export`, by `format` parameter: caption, file extension and media type. */
export const EXPORT_FORMATS = Object.freeze({
    csv: {caption:'CSV', extension:'csv', type:'text/csv'},
    json: {caption:'JSON', extension:'json', type:'application/json'},
    tytx: {caption:'TYTX', extension:'tytx', type:'text/plain'},
    xml: {caption:'XML', extension:'xml', type:'application/xml'},
    xlsx: {caption:'Excel', extension:'xlsx', type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'},
});

// The Excel writer is an external engine, loaded on first use.
let excelEngine = null;

/** Grid toolbar commands of the `grid` namespace, delivered to the frame's target grid by publication. */
export const GRID_COMMANDS = Object.freeze({
    export: {label:'Export', publish:'export', icon:'download', tooltip:'Export the grid rows'},
    printRows: {label:'Print', publish:'printRows', icon:'print', tooltip:'Print the grid rows'},
    lineNumbers: {label:'Line numbers', publish:'lineNumbers', tooltip:'Show or hide the row numbers'},
    picker: {label:'Pick records', publish:'picker', icon:'search', tooltip:'Pick records'},
    addrow: {label:'New row', publish:'addrow', tooltip:'Add a row'},
    duprow: {label:'Duplicate', publish:'duprow', icon:'duplicate', tooltip:'Duplicate the selected rows'},
    delrow: {label:'Delete', publish:'delrow', tooltip:'Delete the selected rows'},
    saveChangedRows: {label:'Save', publish:'saveChangedRows', icon:'save', tooltip:'Save changed rows'},
    configuratorPalette: {label:'Grid configurator',publish:'configuratorPalette',icon:'settings',tooltip:'Configure grid'},
    configurable: {label:'Columns', publish:'configurable', icon:'settings', tooltip:'Choose visible columns'},
    chart: {label:'Chart', publish:'chart', icon:'chart', tooltip:'Show the rows in a chart'},
});

// Commands that change rows: they require at least one editable column.
const EDIT_COMMANDS = new Set(['grid:picker', 'grid:saveChangedRows', 'grid:addrow', 'grid:duprow', 'grid:delrow']);
// Commands that act on the selected rows: they require a selection mode.
const SELECTION_COMMANDS = new Set(['grid:duprow', 'grid:delrow']);

/** Register the grid command group on one Gramlot page. */
export function registerGridCommands(gramlot) {
    // The catalog generator supplies only {commands}. A page owns the Source and its document.
    const tr = gramlot.src === undefined ? key => key
        : key => gridText(gramlot.src.renderer.destination.ownerDocument, key);
    const group = gramlot.commands.registerGroup('grid', {description:tr('Grid toolbar tools')});
    for (const [name, definition] of Object.entries(GRID_COMMANDS)) {
        group.register(name, {...definition, label:tr(definition.label), tooltip:tr(definition.tooltip)});
    }
}

/** Row scopes of export and print, in dialog order, with their captions. */
export const ROW_SCOPES = Object.freeze({all:'All rows', visible:'Visible rows', selected:'Selected rows'});

/** Print orientations, legacy print_gridres values: H horizontal (landscape), V vertical (portrait). */
const PRINT_ORIENTATIONS = Object.freeze({V:'Vertical', H:'Horizontal'});

function csvField(text, separator) {
    return text.includes('"') || text.includes('\r') || text.includes('\n') || text.includes(separator)
        ? `"${text.replaceAll('"', '""')}"` : text;
}

/** Legacy `values` text of an ask select field: `code:caption` items separated by commas. */
function choiceValues(choices, captionText = caption => caption) {
    return Object.entries(choices).map(([code, caption]) => `${code}:${captionText(caption)}`).join(',');
}

/**
 * The file name of an export, cleaned as legacy btcexport `prepareFilePath`: spaces, `.` and `/` become `_`, at most
 * 64 characters, ASCII only. A trailing `.<extension>` is removed first, then the extension is added.
 */
export function exportFileName(name, extension) {
    const base = name.endsWith(`.${extension}`) ? name.slice(0, -extension.length - 1) : name;
    return `${base.replace(/[ ./]/g, '_').slice(0, 64).replace(/[^\x00-\x7f]/g, '')}.${extension}`;
}

/**
 * Toolbar tools of one grid element: subscriptions to the grid's own command topics while it is
 * connected, export and print of the rows of a scope, the row-number toggle and row insertion.
 */
export class GridTools {
    #context;
    #host;
    #handles = [];
    #picker;

    /**
     * `host` gives `columns()`, `rows(scope, closedBranches)` (the rows of a ROW_SCOPES scope, in view order),
     * `hierarchical()`, `reader()` (shown values), `store()` ({mode}), `selected()` (selected rows in view order),
     * `selectionMode()`, `parameters()` and `document`.
     */
    constructor(context, host) {
        this.#context = context;
        this.#host = host;
    }

    get source() { return this.#context.sourceNode; }
    get runtime() { return this.source.rootBuilder.binding; }

    #initialized=false;
    loadDefault() {
        if (this.#initialized || this.source.getAttr('viewStore')==null ||
            this.source.getAttr('selfsubscribe_configuratorPalette')) return;
        // A binder replaces its placeholder on the first snapshot. That projection
        // calls loadDefault again with the actual fields and the binder ready.
        const app=this.runtime.gramlot, path=this.#context.attrDatapath('structpath');
        for (const connection of [app._pageStore,...app.rpc.connections.values()]) {
            if (!connection) continue;
            for (const binder of connection.binders.values()) {
                if (!binder.ready && (path===binder.clientPath || path.startsWith(binder.clientPath+'.'))) return;
            }
        }
        this.#initialized=true;
        openConfigurator(this.runtime,this.#context,gridColumnPalette(this.source),'initial')
            .catch(error=>this.#context.reportError(error,'Grid tool'));
    }

    quickEdit(field,code) {
        if (!this.source.getAttr('frameTarget') || this.source.getAttr('selfsubscribe_configuratorPalette') ||
            !this.source.parentNode.parentNode.value.getNode('top.bar.configuratorPalette')) return false;
        openConfigurator(this.runtime,this.#context,gridColumnPalette(this.source),'edit',{field,code})
            .catch(error=>this.#context.reportError(error,'Grid tool'));
        return true;
    }

    connect() {
        if (this.#handles.length) return;
        if (this.source.getAttr('onDrag') === 'gridFields.header' || this.source.getAttr('onDrop') === 'gridFields.group') registerFieldsTree(this.runtime);
        if (this.source.getAttr('onDrop') === 'gridPicker.drop')
            this.#picker = new GridPicker(this.runtime, this.source, row => this.addRow(row));
        queueMicrotask(() => {
            if (this.#handles.length) attachGridMenu(this, this.#host, this.#context);
        });
        const subscriptions = this.runtime.subscriptions;
        const handlers = {picker:message => this.#picker.open(message), export:message => this.exportCommand(message), printRows:message => this.printCommand(message),
            lineNumbers:() => this.toggleLineNumbers(), addrow:message => this.addRow(message.parameters.defaults ?? {}),
            duprow:() => this.duplicateRows(), delrow:() => this.deleteRows(), chart:() => this.openChart(),
            saveChangedRows:() => this.source.saveChangedRows(),
            configuratorPalette:message => {
                if (!this.source.getAttr('selfsubscribe_configuratorPalette')) {
                    return openConfigurator(this.runtime,this.#context,gridColumnPalette(this.source),message.parameters.action);
                }
            },
            configurable:() => this.configureColumns()};
        for (const [topic, handler] of Object.entries(handlers)) {
            this.#handles.push(subscriptions.subscribe(subscriptions.topicFor(this.source, topic), async message => {
                try { await handler(message); } catch (error) { this.#context.reportError(error, 'Grid tool'); }
            }));
        }
    }

    disconnect() {
        this.#picker?.close();
        for (const handle of this.#handles) this.runtime.subscriptions.unsubscribe(handle);
        this.#handles = [];
    }

    #tr(key) { return gridText(this.#host.document, key); }

    /** Edit the current Grid projection. The application still owns the column declarations and the rows. */
    async configureColumns() {
        if (this.source.getAttr('onDrag') === 'gridFields.header') {
            this.source.setRelativeData('._fieldsTree.open', !this.source.getRelativeData('._fieldsTree.open'));
            return;
        }
        const palette = gridColumnPalette(this.source);
        const structure = palette.structure;
        if (!structure) return;
        const columns = palette.tree.flatMap(entry => entry.columns
            ? entry.columns.map(column => ({...column, name:entry.name + ' · ' + column.name}))
            : [entry]);
        const fields = columns.map(({name, hidden}, i) =>
            ({name:'column_' + i, lbl:name, type:'checkbox', default_value:!hidden}));
        fields.push({name:'reset', lbl:this.#tr('Restore original columns, order and widths'), type:'checkbox'});
        const values = await this.runtime.askDialog.show(this.runtime.bindingFor(this.source),
            {title:this.#tr('Visible columns'), fields}, {});
        if (!values || !palette.structure) return;
        const warn = message => this.runtime.gramlot.toast(message);
        if (palette.structure !== structure) return warn(this.#tr('Columns changed. Open the list again.'));
        const hidden = new Map(columns.map(({field}, i) => [field, !values['column_' + i]]));
        const layout = values.reset ? palette.originalLayout() : structure.columnLayout().map(entry =>
            hidden.has(entry.field) ? {...entry, hidden:hidden.get(entry.field)} : entry);
        try { palette.restoreColumns(layout); }
        catch (error) {
            if (!(error instanceof TypeError)) throw error;
            warn(error.message);
        }
    }

    checkColumnSelection(editable) {
        if (editable.length) return;
        if (this.#host.parameters().delrow === 'row') throw new TypeError(this.#tr('Keep an editable column visible.'));
        this.requireEditableTools(editable);
    }

    /** Open the chart window that frameGrid composes beside the grid, at `._chart.open`. */
    openChart() { this.source.setRelativeData('._chart.open', true); }

    /** The row nodes as text cells of the displayed columns, as shown by the grid. */
    #table(nodes) {
        const columns = this.#host.columns().filter(column => !column.check);
        const rows = new GridRows(this.#host.reader(), this.#context.format, this.source._internal.subBagCells).read(columns, nodes);
        return {captions:columns.map(column => column.name), cells:rows.map(row => row.cells.map(cell => displayText(cell, this.#host.document)))};
    }

    /** CSV of the row nodes, with the column captions; `separator` divides the fields. */
    csv(nodes, separator = ',') {
        const {captions, cells} = this.#table(nodes);
        return [captions, ...cells].map(line => line.map(text => csvField(text, separator)).join(separator)).join('\r\n') + '\r\n';
    }

    /** The displayed columns and the row nodes with their raw values (view values included). */
    #records(nodes) {
        const columns = this.#host.columns().filter(column => !column.check), reader = this.#host.reader();
        return {columns, rows:nodes.map(node => [node, columns.map(column => reader.value(node, column.field) ?? null)])};
    }

    /** The row nodes as a Bag shaped like the store: one row per label, values or attributes. */
    rowsBag(nodes) {
        const {columns, rows} = this.#records(nodes), bag = new Bag(), values = this.#host.store().mode === 'values';
        for (const [node, cells] of rows) {
            const fields = Object.fromEntries(columns.map((column, index) => [column.field, cells[index]]));
            if (values) bag.setItem(node.label, new Bag(fields));
            else bag.setItem(node.label, null, fields);
        }
        return bag;
    }

    /** XML of the row nodes under the legacy `GenRoBag` root element (values as text, no type markers). */
    xml(nodes) {
        const root = new Bag();
        root.setItem('GenRoBag', this.rowsBag(nodes));
        return root.toXml({docHeader:true});
    }

    /** JSON array of the row nodes, keyed by field, converted as the groupBox Copy JSON. */
    json(nodes) {
        const {columns, rows} = this.#records(nodes);
        return JSON.stringify(rows.map(([, cells]) => new Bag(Object.fromEntries(columns.map((column, index) => [column.field, cells[index]])))
            .asDict(false, false, true)), null, 2);
    }

    /** XLSX Blob of the row nodes: captions, then typed cells (numbers, dates, booleans, text). */
    async xlsx(nodes) {
        const {columns, rows} = this.#records(nodes);
        const writeExcelFile = (await (excelEngine ??= loadLibrary('writeExcelFile', this.#host.document, () => import('write-excel-file/browser')))).default;
        const cell = (value, column) => {
            if (value === null) return null;
            if (isDecimal(value)) return Number(value.toString());
            if (value instanceof Date) return {value, type:Date, format:['DH', 'DHZ'].includes(column.dtype) ? 'yyyy-mm-dd hh:mm:ss' : 'yyyy-mm-dd'};
            if (['number', 'boolean', 'string'].includes(typeof value)) return value;
            return String(value);
        };
        const header = columns.map(column => ({value:column.name, fontWeight:'bold'}));
        const data = [header, ...rows.map(([, cells]) => cells.map((value, index) => cell(value, columns[index])))];
        return writeExcelFile(data, {sheet:this.source.label, stickyRowsCount:1}).toBlob();
    }

    /** The default scope, as legacy `currentData`: the selected rows when a selection exists, else the visible rows. */
    #defaultScope() { return this.#host.selected().length ? 'selected' : 'visible'; }

    /** The scope choices of the dialog: `selected` only when rows are selected. */
    #scopeChoices() {
        return Object.fromEntries(Object.entries(ROW_SCOPES).filter(([scope]) => scope !== 'selected' || this.#host.selected().length));
    }

    /** The scope fields of the export and print dialogs: the row scope, and closed branches with hierarchical. */
    #scopeFields() {
        return [{name:'scope', lbl:this.#tr('Rows'), tag:'select', values:choiceValues(this.#scopeChoices(), key => this.#tr(key))},
            ...(this.#host.hierarchical() ? [{name:'closedBranches', lbl:this.#tr('Include closed branches'), type:'checkbox'}] : [])];
    }

    /**
     * The values of a command: `defaults`, then the command parameters. The dialog of `fields` opens unless the
     * parameter `ask` is false or the command was sent with Shift (legacy `skipOn='Shift'`). Null when cancelled.
     */
    async #ask(message, title, fields, defaults) {
        const {ask = true, ...parameters} = message.parameters;
        const values = {...defaults, ...parameters};
        if (ask === false || message.modifiers?.shift) return values;
        const answer = await this.runtime.askDialog.show(this.runtime.bindingFor(this.source), {title, fields}, values);
        return answer === null ? null : {...values, ...answer};
    }

    /** The rows of `scope` (ROW_SCOPES); with hierarchical, `closedBranches` includes the rows of closed branches. */
    #scopeRows(scope, closedBranches) {
        if (!Object.hasOwn(ROW_SCOPES, scope)) throw new TypeError(`grid rows scope must be one of ${Object.keys(ROW_SCOPES).join(', ')}`);
        return this.#host.rows(scope, Boolean(closedBranches));
    }

    /**
     * `grid:export`: the dialog asks file name, format, CSV separator, scope and, with hierarchical, closed branches.
     * The parameter `formats` lists the formats of the dialog (default: every EXPORT_FORMATS format).
     */
    async exportCommand(message) {
        const formats = message.parameters.formats ?? Object.keys(EXPORT_FORMATS);
        if (!Array.isArray(formats) || !formats.length || formats.some(name => !Object.hasOwn(EXPORT_FORMATS, name))) {
            throw new TypeError(`grid export formats must list formats of ${Object.keys(EXPORT_FORMATS).join(', ')}`);
        }
        const choices = Object.fromEntries(formats.map(name => [name, EXPORT_FORMATS[name].caption]));
        const fields = [{name:'downloadAs', lbl:this.#tr('Download as')}, {name:'format', lbl:this.#tr('Format'), tag:'select', values:choiceValues(choices)},
            {name:'csv_colseparator', lbl:this.#tr('CSV separator')}, ...this.#scopeFields()];
        const values = await this.#ask(message, this.#tr('Export'), fields,
            {downloadAs:this.source.label, format:formats[0], csv_colseparator:',', scope:this.#defaultScope(), closedBranches:false});
        if (values !== null) await this.exportRows(values);
    }

    /** Save the rows of `scope` in `format` (EXPORT_FORMATS) as `downloadAs`, cleaned by exportFileName. */
    async exportRows({format, downloadAs = this.source.label, scope = 'visible', closedBranches = false, csv_colseparator = ','}) {
        const definition = EXPORT_FORMATS[format];
        if (!definition) throw new TypeError(`grid export format must be one of ${Object.keys(EXPORT_FORMATS).join(', ')}`);
        if (typeof csv_colseparator !== 'string' || !csv_colseparator) throw new TypeError('grid export csv_colseparator requires a text');
        const nodes = this.#scopeRows(scope, closedBranches);
        const content = format === 'csv' ? this.csv(nodes, csv_colseparator) : format === 'json' ? this.json(nodes)
            : format === 'tytx' ? this.rowsBag(nodes).toTytx() : format === 'xml' ? this.xml(nodes) : await this.xlsx(nodes);
        // saveText takes any Blob part: text or the XLSX Blob.
        this.runtime.gramlot.utl.inout.saveText(content, exportFileName(downloadAs || this.source.label, definition.extension), definition.type);
    }

    /** `grid:printRows`: the dialog asks title, orientation, scope and, with hierarchical, closed branches. */
    async printCommand(message) {
        const fields = [{name:'print_title', lbl:this.#tr('Title')}, {name:'orientation', lbl:this.#tr('Orientation'), tag:'select', values:choiceValues(PRINT_ORIENTATIONS, key => this.#tr(key))},
            ...this.#scopeFields()];
        const values = await this.#ask(message, this.#tr('Print'), fields,
            {print_title:'', orientation:'V', scope:this.#defaultScope(), closedBranches:false});
        if (values !== null) this.printRows(values);
    }

    /** Print the rows of `scope` as a plain table in a temporary frame, under `print_title`, in `orientation` (H or V). */
    printRows({print_title = '', orientation = 'V', scope = 'visible', closedBranches = false} = {}) {
        if (!Object.hasOwn(PRINT_ORIENTATIONS, orientation)) throw new TypeError('grid print orientation must be H or V');
        const document = this.#host.document;
        const {captions, cells} = this.#table(this.#scopeRows(scope, closedBranches));
        const frame = document.createElement('iframe');
        frame.className = 'gramlot-grid-print';
        frame.setAttribute('aria-hidden', 'true');
        frame.style.cssText = 'position:fixed;inset-inline-start:-10000px;inline-size:1px;block-size:1px;border:0';
        document.body.append(frame);
        const page = frame.contentDocument;
        const table = page.createElement('table');
        const head = page.createElement('thead'), body = page.createElement('tbody');
        const line = (parent, values, tag) => {
            const row = page.createElement('tr');
            for (const value of values) { const cell = page.createElement(tag); cell.textContent = value; row.append(cell); }
            parent.append(row);
        };
        line(head, captions, 'th');
        for (const values of cells) line(body, values, 'td');
        table.append(head, body);
        const style = page.createElement('style');
        style.textContent = `@page{size:${orientation === 'H' ? 'landscape' : 'portrait'}}h1{font:bold 16px sans-serif}`
            + 'table{border-collapse:collapse;font:12px sans-serif}th,td{border:1px solid #888;padding:2px 6px;text-align:start}';
        page.head.append(style);
        if (print_title) {
            const title = page.createElement('h1');
            title.textContent = print_title;
            page.body.append(title);
        }
        page.body.append(table);
        frame.contentWindow.addEventListener('afterprint', () => frame.remove());
        frame.contentWindow.print();
    }

    /** Show or hide the row numbers (legacy showLineNumber): a `^` pointer writes Data, a literal the Source. */
    toggleLineNumbers() {
        const value = !this.#host.parameters().rowHeaders;
        if (this.source.pointerType(this.source.getAttr('rowHeaders'))) this.#context.writeParameter('rowHeaders', value);
        else this.source.setAttr({rowHeaders:value});
    }

    /** The Data path of the row of key `label`: `#ROW` of the grid for that row. */
    #rowPath(label) { return this.source.absDatapath('#ROW', {row:label}); }

    /** Append one row with `defaults` at its path in the store; an editing session records it as a change. */
    addRow(defaults) {
        const path = this.#rowPath(`r_${crypto.randomUUID().replaceAll('-', '')}`);
        if (this.#host.store().mode === 'values') this.source.data.setItem(path, new Bag(defaults));
        else this.source.data.setItem(path, null, defaults);
    }

    /** Append a copy of each selected row, with a new identity. */
    duplicateRows() {
        const values = this.#host.store().mode === 'values';
        for (const node of this.#host.selected()) {
            const path = this.#rowPath(`r_${crypto.randomUUID().replaceAll('-', '')}`);
            if (values) this.source.data.setItem(path, node.staticValue.deepcopy());
            else this.source.data.setItem(path, null, {...node.getAttr()});
        }
    }

    /** Remove the selected rows at their paths in the store; an editing session records each removal. */
    deleteRow(label) { this.source.data.popNode(this.#rowPath(label)); }

    deleteRows() {
        for (const node of this.#host.selected()) this.deleteRow(node.label);
    }

    /** Edit tools declared in the grid's frame require an editable column; selection tools a selection mode. */
    requireEditableTools(columns) {
        const editable = columns.some(column => column.edit), selecting = this.#host.selectionMode() !== 'none';
        if (editable && selecting) return;
        let frame = this.source.parentNode;
        while (frame && frame.nodeTag !== 'framePane') frame = frame.parentNode;
        if (!frame) return;
        const visit = node => {
            if (node.nodeTag === 'framePane') return;
            const command = node.nodeTag === 'menuline' ? node.getAttr('command') : null;
            if (!editable && EDIT_COMMANDS.has(command)) throw new TypeError(`grid tool '${command}' requires an editable column`);
            if (!selecting && SELECTION_COMMANDS.has(command)) throw new TypeError(`grid tool '${command}' requires selectionMode single or multi`);
            if (!editable && node.nodeTag === 'editingStatus') throw new TypeError('grid editing status requires an editable column');
            if (node.value instanceof Bag) for (const child of node.value.getNodes()) visit(child);
        };
        for (const child of frame.value.getNodes()) visit(child);
    }
}
