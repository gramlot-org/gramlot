import {Bag} from '@gramlot/gramlot';
import {formulaDefinitions} from './grid-formulas.js';

const TYPES = new Set(['T', 'B', 'L', 'R', 'N', 'D', 'H', 'DHZ']);
/** Cell style attributes of a column (legacy editable styles without height, width and border). */
export const CELL_STYLES = Object.freeze(['background', 'color', 'font_size', 'font_style', 'font_weight', 'font_variant', 'font_family']);
/** Header style attributes of a columnset (legacy editable styles without height and width). */
export const HEADER_STYLES = Object.freeze(['border', ...CELL_STYLES]);
/** Member cell styles of a columnset: the cell styles with the legacy `cells_` prefix. */
export const MEMBER_STYLES = Object.freeze(CELL_STYLES.map(name => `cells_${name}`));
const COLUMN_KEYS = new Set(['tag', 'field', 'name', 'title', 'dtype', 'width', 'align', 'format', 'columnset', 'white_space', 'max_height', 'edit', 'check', 'checked', 'checkedField',
    'formula', 'calculated', 'hidden', 'totalize', 'footer_value', 'footer_format', ...CELL_STYLES]);
const FORMULA_PARAMETER = /^formula_[A-Za-z_$][\w$]*$/;
const GROUP_KEYS = new Set(['tag', 'code', 'name', ...HEADER_STYLES, ...MEMBER_STYLES]);

/** CSS declarations of the style attributes `names` present in `attrs`; `prefix` is removed from the name. */
function styleOf(attrs, names, prefix = '') {
    const style = {};
    for (const name of names) if (attrs[name] != null) style[name.slice(prefix.length).replaceAll('_', '-')] = attrs[name];
    return Object.freeze(style);
}

/** Legacy Data contract: ordered cells and independent columnset definitions. */
export class GridStructure {
    #nodes = new Map();
    constructor(bag) {
        if (!(bag instanceof Bag)) throw new TypeError('grid structpath must resolve to a Bag');
        const view = branch(bag, 'view_0'), info = branch(bag, 'info');
        const cells = branch(view, 'rows_0'), definitions = branch(info, 'columnsets');
        const fields = new Set(), groups = new Map();
        for (const node of definitions.getNodes()) {
            const attrs = node.getAttr();
            requireKeys(attrs, GROUP_KEYS);
            requireIdentity(attrs.code, 'colgroup code');
            if (attrs.tag !== 'columnset' || node.resolver || node.staticValue != null || node.label !== attrs.code) {
                throw new TypeError('grid columnset requires a scalar definition labelled by code');
            }
            if (groups.has(attrs.code)) throw new TypeError(`Duplicate grid colgroup: ${attrs.code}`);
            if (attrs.name != null && typeof attrs.name !== 'string') throw new TypeError('grid group name must be text');
            for (const key of [...HEADER_STYLES, ...MEMBER_STYLES]) if (attrs[key] != null && typeof attrs[key] !== 'string') throw new TypeError(`grid ${key} must be text`);
            groups.set(attrs.code, {...attrs, name:attrs.name ?? attrs.code, headerStyle:styleOf(attrs, HEADER_STYLES)});
        }
        this.columns = [];
        this.groups = [];
        const declared = [];
        for (const node of cells.getNodes()) {
            const attrs = node.getAttr();
            requireKeys(attrs, COLUMN_KEYS, FORMULA_PARAMETER);
            if (attrs.tag !== 'cell' || node.staticValue != null || node.resolver) throw new TypeError('grid cell must be a scalar declaration');
            requireIdentity(attrs.field, 'field');
            if (fields.has(attrs.field)) throw new TypeError(`Duplicate grid field: ${attrs.field}`);
            fields.add(attrs.field); this.#nodes.set(attrs.field, node);
            if (attrs.columnset != null && !groups.has(attrs.columnset)) throw new TypeError(`Unknown grid columnset: ${attrs.columnset}`);
            if (attrs.dtype != null && !TYPES.has(attrs.dtype)) throw new TypeError(`Unsupported grid dtype: ${attrs.dtype}`);
            if (attrs.align != null && !['start', 'center', 'end'].includes(attrs.align)) throw new TypeError('grid align requires start, center or end');
            if (attrs.width != null && (typeof attrs.width !== 'string' || !/^(?:\d+(?:\.\d+)?)(?:px|em|rem|ch|%)$/.test(attrs.width))) {
                throw new TypeError('grid width requires a nonnegative CSS length (px, em, rem, ch or %)');
            }
            if (attrs.max_height != null && (typeof attrs.max_height !== 'string' || !/^(?:\d+(?:\.\d+)?)(?:px|em|rem)$/.test(attrs.max_height))) {
                throw new TypeError('grid max_height requires a nonnegative CSS length (px, em or rem)');
            }
            if (attrs.white_space != null && !['normal','nowrap','pre-wrap'].includes(attrs.white_space)) throw new TypeError('grid white_space requires normal, nowrap or pre-wrap');
            for (const key of ['name', 'title', 'format', ...CELL_STYLES]) if (attrs[key] != null && typeof attrs[key] !== 'string') throw new TypeError(`grid ${key} must be text`);
            if (attrs.edit != null && typeof attrs.edit !== 'boolean' && (typeof attrs.edit !== 'object' || Array.isArray(attrs.edit))) throw new TypeError('grid edit requires a boolean or editor options');
            if (attrs.check != null || attrs.checked != null || attrs.checkedField != null) {
                if (!['multiple','single'].includes(attrs.check) || typeof attrs.checked !== 'string' ||
                    !attrs.checked.startsWith('^') || attrs.checked.length < 2 || attrs.checked.includes('?')) {
                    throw new TypeError('grid check requires single or multiple and checked=^DataPath');
                }
                requireIdentity(attrs.checkedField, 'checkedField');
                if (attrs.edit) throw new TypeError('external check sets cannot edit row fields');
            }
            requireFormulaAttributes(attrs);
            // The member cell styles of the columnset apply first; the column's own cell styles win.
            const member = attrs.columnset == null ? {} : styleOf(groups.get(attrs.columnset), MEMBER_STYLES, 'cells_');
            const column = Object.freeze({...attrs, name: attrs.name ?? attrs.field,
                align: attrs.align ?? (['L', 'R', 'N'].includes(attrs.dtype) ? 'end' : 'start'),
                cellStyle: Object.freeze({...member, ...styleOf(attrs, CELL_STYLES)})});
            declared.push(column);
            // A hidden column is not displayed; its formula still calculates.
            if (attrs.hidden) continue;
            this.columns.push(column);
            const code = attrs.columnset ?? null;
            let run = this.groups.at(-1);
            if (!run || run.code !== code) {
                run = {code, ...(code === null ? {name:null} : groups.get(code)), columns:[]};
                this.groups.push(run);
            }
            run.columns.push(column);
        }
        if (!this.columns.length) throw new TypeError('grid struct requires at least one column');
        this.fields = Object.freeze([...fields]);
        this.formulas = formulaDefinitions(declared);
        for (const group of this.groups) { Object.freeze(group.columns); Object.freeze(group); }
        Object.freeze(this.columns); Object.freeze(this.groups); Object.freeze(this);
    }
    columnNode(field) { return this.#nodes.get(field); }
    moveColumn(field, targetField, after = false) {
        const node = this.#nodes.get(field), target = this.#nodes.get(targetField);
        if (!node || !target || node === target) return;
        const bag = node.parentBag, nodes = bag.getNodes();
        const from = nodes.indexOf(node), targetIndex = nodes.indexOf(target);
        const position = targetIndex + Number(after) - Number(from < targetIndex);
        if (position !== from) bag.move(from, position);
    }
    setColumnWidth(field, width) {
        if (!Number.isFinite(width) || width <= 0) throw new TypeError('grid resized width must be positive pixels');
        this.#nodes.get(field).setAttr({width: `${Math.round(width)}px`});
    }
}

function branch(bag, label) {
    const node = bag.getNode(label);
    if (!node || node.resolver || !(node.staticValue instanceof Bag)) throw new TypeError(`grid struct requires Bag ${label}`);
    return node.staticValue;
}
function requireKeys(attrs, allowed, pattern = null) {
    for (const key of Object.keys(attrs)) {
        if (!allowed.has(key) && !pattern?.test(key)) throw new TypeError(`Unsupported grid struct attribute: ${key}`);
    }
}
function requireFormulaAttributes(attrs) {
    if (attrs.formula != null && (typeof attrs.formula !== 'string' || !attrs.formula.trim())) throw new TypeError('grid formula must be nonempty text');
    if (attrs.formula == null && (attrs.calculated != null || Object.keys(attrs).some(key => key.startsWith('formula_')))) {
        throw new TypeError(`grid ${attrs.field}: calculated and formula_<name> require a formula`);
    }
    for (const key of ['calculated', 'hidden']) if (attrs[key] != null && typeof attrs[key] !== 'boolean') throw new TypeError(`grid ${key} must be a boolean`);
    if (attrs.totalize != null && typeof attrs.totalize !== 'boolean' && (typeof attrs.totalize !== 'string' || !attrs.totalize)) {
        throw new TypeError('grid totalize requires a boolean or a Data path');
    }
    for (const key of ['footer_value', 'footer_format']) if (attrs[key] != null && typeof attrs[key] !== 'string') throw new TypeError(`grid ${key} must be text`);
}
function requireIdentity(value, label) {
    if (typeof value !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) throw new TypeError(`grid ${label} requires a simple field identifier`);
}
