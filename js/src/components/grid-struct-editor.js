import {Bag} from '@gramlot/gramlot';
import {GridStructure, CELL_STYLES, HEADER_STYLES, MEMBER_STYLES} from './grid-structure.js';

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
// Text attributes a form may clear: an empty text removes the attribute.
const CLEARABLE = new Set(['name', 'title', 'dtype', 'width', 'format', 'columnset', 'formula', 'footer_value', 'footer_format',
    ...HEADER_STYLES, ...MEMBER_STYLES]);

/**
 * Editing adapter over one grid struct Bag (the legacy `view_0.rows_0` cells and `info.columnsets`).
 * The struct nodes are the rows: a list reads them with rowMode `attributes` and a form binds
 * `?attr` pointers to the node of one column. The adapter keeps no copy of the configuration:
 * every operation writes the struct nodes, and attributes it does not name are left untouched.
 */
export class GridStructEditor {
    #data;
    #path;

    /** `data` is the page Data Bag and `path` the absolute Data path of the struct Bag. */
    constructor(data, path) {
        this.#data = data;
        this.#path = path;
        new GridStructure(this.struct);
    }

    get path() { return this.#path; }
    /** The struct Bag, read at each access: a replaced struct is followed. */
    get struct() {
        const struct = this.#data.getItem(this.#path);
        if (!(struct instanceof Bag)) throw new TypeError(`grid struct at ${this.#path} must be a Bag`);
        return struct;
    }
    /** Data path of the cells Bag: one node per column, in display order. */
    get columnsPath() { return `${this.#path}.view_0.rows_0`; }
    /** Data path of the columnset definitions, labelled by code. */
    get columnsetsPath() { return `${this.#path}.info.columnsets`; }
    get columns() { return this.#data.getItem(this.columnsPath); }
    get columnsets() { return this.#data.getItem(this.columnsetsPath); }
    /** Data path of the column node `label`, for a form `datapath`. */
    columnPath(label) { return `${this.columnsPath}.${this.column(label).label}`; }
    /** Data path of the columnset node `code`, for a form `datapath`. */
    columnsetPath(code) { return `${this.columnsetsPath}.${this.columnset(code).label}`; }
    column(label) {
        const node = this.columns.getNode(label);
        if (!node) throw new TypeError(`grid struct has no column ${label}`);
        return node;
    }
    columnset(code) {
        const node = this.columnsets.getNode(code);
        if (!node) throw new TypeError(`grid struct has no columnset ${code}`);
        return node;
    }

    /** The validation error of the current struct, or null: the same check as the grid. */
    error() {
        try { new GridStructure(this.struct); return null; } catch (error) { return error; }
    }

    /** Write `attrs` on the column `label`; an empty text or null removes the attribute. */
    update(label, attrs) { this.column(label).setAttr(this.#cleared(attrs)); }

    /** Remove the empty text attributes a form wrote on `node` (a column or a columnset). */
    clearEmpty(node) {
        const empty = Object.keys(node.getAttr()).filter(name => CLEARABLE.has(name) && node.getAttr(name) === '');
        if (empty.length) node.setAttr(Object.fromEntries(empty.map(name => [name, null])));
    }

    #cleared(attrs) {
        return Object.fromEntries(Object.entries(attrs).map(([name, value]) => [name, value === '' ? null : value]));
    }

    /** Fields of the displayed columns, in struct order, comma-separated (a check set value). */
    visibleFields() {
        return this.columns.getNodes().filter(node => !node.getAttr('hidden')).map(node => node.getAttr('field')).join(',');
    }

    /** Show the columns whose field is in `fields` (comma-separated) and hide the others. */
    setVisible(fields) {
        const shown = new Set(fields ? fields.split(',') : []);
        for (const node of this.columns.getNodes()) {
            const hidden = !shown.has(node.getAttr('field'));
            if (Boolean(node.getAttr('hidden')) !== hidden) node.setAttr({hidden:hidden ? true : null});
        }
    }

    /** Reorder the column nodes as `labels`, which must name every column once. */
    order(labels) {
        const columns = this.columns;
        if (labels.length !== columns.length || new Set(labels).size !== labels.length) throw new TypeError('grid column order must name every column once');
        labels.forEach((label, position) => {
            const from = columns.getNodes().indexOf(this.column(label));
            if (from !== position) columns.move(from, position);
        });
    }

    /** Append a calculated column (legacy configurator: field, caption, dtype and its formula); returns its node. */
    addColumn({field, name = null, dtype = null, formula}) {
        if (typeof field !== 'string' || !IDENTIFIER.test(field)) throw new TypeError('A new column requires a simple field identifier');
        if (this.columns.getNodes().some(node => node.getAttr('field') === field)) throw new TypeError(`Duplicate grid field: ${field}`);
        if (typeof formula !== 'string' || !formula.trim()) throw new TypeError('A calculated column requires a formula');
        const label = `cell_${field}`;
        if (this.columns.getNode(label)) throw new TypeError(`grid struct already has a node ${label}`);
        const attrs = this.#cleared({tag:'cell', field, name, dtype, formula, calculated:true});
        return this.#append(this.columns, label, Object.fromEntries(Object.entries(attrs).filter(([, value]) => value != null)));
    }

    /** Append a columnset definition labelled by `code`; returns its node. */
    addColumnset({code, name = null}) {
        if (typeof code !== 'string' || !IDENTIFIER.test(code)) throw new TypeError('A new columnset requires a simple code identifier');
        if (this.columnsets.getNode(code)) throw new TypeError(`Duplicate grid colgroup: ${code}`);
        return this.#append(this.columnsets, code, {tag:'columnset', code, name:name || code});
    }

    /** Insert, then validate the struct as the grid does; an invalid node is removed and the error raised. */
    #append(bag, label, attrs) {
        bag.setItem(label, null, attrs);
        const error = this.error();
        if (error) { bag.popNode(label); throw error; }
        return bag.getNode(label);
    }

    /** The struct as TYTX text (legacy configurator: copy the structure). */
    toTytx() { return this.struct.toTytx(); }

    /** Summary of the style attributes `names` of `node`, as CSS declarations; `prefix` is removed. */
    static styleSummary(node, names = CELL_STYLES, prefix = '') {
        return names.filter(name => node.getAttr(name) != null)
            .map(name => `${name.slice(prefix.length).replaceAll('_', '-')}: ${node.getAttr(name)}`).join('; ');
    }
}
