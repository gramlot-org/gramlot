import {openConfigurator} from './grid-configurator.js';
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
                    ...(numeric ? {sum:'Sum',avg:'Average'} : {}),
                    ...(join ? {join:'Join'} : {}),
                    count:'Count', distinct:'Count distinct',
                    ...(numeric || text || ['D','H','DHZ'].includes(dtype) ? {min:'Minimum',max:'Maximum'} : {})
                };
                const fields = [{name:'operation', lbl:level, tag:'select', values:choiceValues(choices)}];
                if (join) fields.push({name:'separator', lbl:'Join separator'});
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
    class Logic {
        header(node,{dragValues,path}) {
            dragValues.gridcolumn = path;
            node.SET('._fieldsTree.hideTrash',false);
        }
        end(node) { node.SET('._fieldsTree.hideTrash',true); }
        field(node,{dragValues,item}) {
            const {fieldpath, node_kind, relation_direction} = item.attr;
            if (!fieldpath || node_kind === 'group') return false;
            if (relation_direction === 'descending') {
                warn(item.attr.fullcaption, 'Expand this relation and drag a field to aggregate.');
                return false;
            }
            dragValues['text/plain'] = fieldpath;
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
        place(node,{dropValues,path,placement}) {
            return add(node, dropValues.nodeattr, {target:path ?? null, placement});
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
    addrow: {label:'New row', publish:'addrow', tooltip:'Add a row'},
    duprow: {label:'Duplicate', publish:'duprow', icon:'duplicate', tooltip:'Duplicate the selected rows'},
    delrow: {label:'Delete', publish:'delrow', tooltip:'Delete the selected rows'},
    saveChangedRows: {label:'Save', publish:'saveChangedRows', icon:'save', tooltip:'Save changed rows'},
    configuratorPalette: {label:'Grid configurator',publish:'configuratorPalette',icon:'settings',tooltip:'Configure grid'},
    configurable: {label:'Columns', publish:'configurable', icon:'settings', tooltip:'Choose visible columns'},
    chart: {label:'Chart', publish:'chart', icon:'chart', tooltip:'Show the rows in a chart'},
});

// Commands that change rows: they require at least one editable column.
const EDIT_COMMANDS = new Set(['grid:saveChangedRows', 'grid:addrow', 'grid:duprow', 'grid:delrow']);
// Commands that act on the selected rows: they require a selection mode.
const SELECTION_COMMANDS = new Set(['grid:duprow', 'grid:delrow']);

/** Register the grid command group on one Gramlot page. */
export function registerGridCommands(gramlot) {
    const group = gramlot.commands.registerGroup('grid', {description:'Grid toolbar tools'});
    for (const [name, definition] of Object.entries(GRID_COMMANDS)) group.register(name, definition);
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
function choiceValues(choices) {
    return Object.entries(choices).map(([code, caption]) => `${code}:${caption}`).join(',');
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

    connect() {
        if (this.#handles.length) return;
        if (this.source.getAttr('onDrag') === 'gridFields.header') registerFieldsTree(this.runtime);
        const subscriptions = this.runtime.subscriptions;
        const handlers = {export:message => this.exportCommand(message), printRows:message => this.printCommand(message),
            lineNumbers:() => this.toggleLineNumbers(), addrow:message => this.addRow(message.parameters.defaults ?? {}),
            duprow:() => this.duplicateRows(), delrow:() => this.deleteRows(), chart:() => this.openChart(),
            saveChangedRows:() => this.source.saveChangedRows(),
            configuratorPalette:message => {
                if (!this.source.getAttr('selfsubscribe_configuratorPalette')) {
                    return openConfigurator(this.runtime,this.source,this.#context.attrDatapath('structpath'),gridColumnPalette(this.source),message.parameters.action);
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
        for (const handle of this.#handles) this.runtime.subscriptions.unsubscribe(handle);
        this.#handles = [];
    }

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
        fields.push({name:'reset', lbl:'Restore original columns, order and widths', type:'checkbox'});
        const values = await this.runtime.askDialog.show(this.runtime.bindingFor(this.source),
            {title:'Visible columns', fields}, {});
        if (!values || !palette.structure) return;
        const warn = message => this.runtime.gramlot.toast(message);
        if (palette.structure !== structure) return warn('Columns changed. Open the list again.');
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
        if (this.#host.parameters().delrow === 'row') throw new TypeError('Keep an editable column visible.');
        this.requireEditableTools(editable);
    }

    /** Open the chart window that frameGrid composes beside the grid, at `._chart.open`. */
    openChart() { this.source.setRelativeData('._chart.open', true); }

    /** The row nodes as text cells of the displayed columns, as shown by the grid. */
    #table(nodes) {
        const columns = this.#host.columns().filter(column => !column.check);
        const rows = new GridRows(this.#host.reader(), this.#context.format).read(columns, nodes);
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
        return [{name:'scope', lbl:'Rows', tag:'select', values:choiceValues(this.#scopeChoices())},
            ...(this.#host.hierarchical() ? [{name:'closedBranches', lbl:'Include closed branches', type:'checkbox'}] : [])];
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
        const fields = [{name:'downloadAs', lbl:'Download as'}, {name:'format', lbl:'Format', tag:'select', values:choiceValues(choices)},
            {name:'csv_colseparator', lbl:'CSV separator'}, ...this.#scopeFields()];
        const values = await this.#ask(message, 'Export', fields,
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
        const fields = [{name:'print_title', lbl:'Title'}, {name:'orientation', lbl:'Orientation', tag:'select', values:choiceValues(PRINT_ORIENTATIONS)},
            ...this.#scopeFields()];
        const values = await this.#ask(message, 'Print', fields,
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
