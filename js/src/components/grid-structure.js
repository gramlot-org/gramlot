import {Bag} from '@genrojs/bag';
import {formulaDefinitions, rangeCondition} from './grid-formulas.js';

const TYPES = new Set(['T', 'B', 'L', 'R', 'N', 'D', 'H', 'DHZ']);
const COLUMN_KEYS = new Set(['tag', 'field', 'field_getter', 'name', 'title', 'dtype', 'width', 'align', 'format', 'columnset', 'white_space', 'max_height', 'edit', 'editDisabled', 'check', 'checked', 'checkedField', 'checkStateField', 'hierarchical',
    'formula', 'calculated', 'hidden', 'totalize', 'footer_value', 'footer_format']);
const FORMULA_PARAMETER = /^formula_[A-Za-z_$][\w$]*$/;
const GROUP_KEYS = new Set(['tag', 'code', 'name', 'background', 'color']);

/**
 * A Bag among the editor options of `edit` is used as is only when it is independent: a Bag with a parent
 * is a sub Bag of other data, which a column reaches by its path (`storepath` or a `^` pointer), never by
 * holding it. Plain objects and arrays among the options are checked through, Bags are not entered.
 */
function requireIndependentBags(value, key) {
    if (value instanceof Bag) {
        if (value.parent || value.parentNode) throw new TypeError(`grid edit option ${key} holds a Bag with a parent; pass its path (storepath or a ^ pointer) instead`);
    } else if (Array.isArray(value)) value.forEach((item, index) => requireIndependentBags(item, `${key}[${index}]`));
    else if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
        for (const [name, item] of Object.entries(value)) requireIndependentBags(item, `${key}.${name}`);
    }
}

/**
 * Legacy Data contract: ordered cells and independent columnset definitions. The model keeps plain
 * values and the cell key (label) of each field, never struct nodes; with its Data address
 * (`data`, the page Data root, and `path`, the absolute struct path) it writes the struct by path.
 */
export class GridStructure {
    #labels = new Map();
    #data;
    #path;
    /** Every declared column, hidden ones included, in struct order. */
    #declared;
    /** The columnset definitions by code. */
    #definitions;
    constructor(bag, {data = null, path = null, allowEmpty = false} = {}) {
        this.#data = data;
        this.#path = path;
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
            for (const key of ['background','color']) if (attrs[key] != null && typeof attrs[key] !== 'string') throw new TypeError(`grid ${key} must be text`);
            groups.set(attrs.code, {...attrs, name:attrs.name ?? attrs.code});
        }
        this.columns = [];
        this.groups = [];
        const declared = [];
        for (const node of cells.getNodes()) {
            const attrs = node.getAttr();
            requireKeys(attrs, COLUMN_KEYS, FORMULA_PARAMETER);
            if (attrs.tag !== 'cell' || node.staticValue != null || node.resolver) throw new TypeError('grid cell must be a scalar declaration');
            requireIdentity(attrs.field, 'field');
            if (attrs.field_getter != null) requireIdentity(attrs.field_getter, 'field_getter');
            if (fields.has(attrs.field)) throw new TypeError(`Duplicate grid field: ${attrs.field}`);
            fields.add(attrs.field); this.#labels.set(attrs.field, node.label);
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
            for (const key of ['name', 'title', 'format']) if (attrs[key] != null && typeof attrs[key] !== 'string') throw new TypeError(`grid ${key} must be text`);
            if (attrs.editDisabled != null && typeof attrs.editDisabled !== 'boolean' &&
                !(typeof attrs.editDisabled === 'string' && /^[=^]#ROW[.?][a-zA-Z_][a-zA-Z0-9_]*$/.test(attrs.editDisabled))) {
                throw new TypeError('grid editDisabled requires a boolean or a row pointer such as ^#ROW.locked');
            }
            if (attrs.edit != null && typeof attrs.edit !== 'boolean' && (typeof attrs.edit !== 'object' || Array.isArray(attrs.edit))) throw new TypeError('grid edit requires a boolean or editor options');
            if (attrs.edit != null && typeof attrs.edit === 'object') for (const [key, value] of Object.entries(attrs.edit)) requireIndependentBags(value, key);
            if (attrs.checkStateField != null) {
                if (attrs.check !== 'multiple') throw new TypeError('checkStateField requires a multiple check column');
                requireIdentity(attrs.checkStateField,'checkStateField');
            }
            if (attrs.check != null || attrs.checked != null || attrs.checkedField != null) {
                if (!['multiple','single'].includes(attrs.check) || typeof attrs.checked !== 'string' ||
                    !attrs.checked.startsWith('^') || attrs.checked.length < 2 || attrs.checked.includes('?')) {
                    throw new TypeError('grid check requires single or multiple and checked=^DataPath');
                }
                requireIdentity(attrs.checkedField, 'checkedField');
                if (attrs.edit) throw new TypeError('external check sets cannot edit row fields');
            }
            if (attrs.hierarchical != null && (declared.length || attrs.hidden || attrs.check || attrs.dtype != null && attrs.dtype !== 'T' ||
                typeof attrs.hierarchical !== 'string' || !attrs.hierarchical.length)) {
                throw new TypeError('grid hierarchical requires a separator on the first visible, declared text column');
            }
            requireFormulaAttributes(attrs);
            const column = Object.freeze({...attrs, name: attrs.name ?? attrs.field,
                align: attrs.align ?? (['L', 'R', 'N'].includes(attrs.dtype) ? 'end' : 'start')});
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
        if (!this.columns.length && !(allowEmpty && !declared.length)) throw new TypeError('grid struct requires at least one column');
        this.ranges=[];
        const ranges=info.getItem('ranges');
        if (ranges) for (const column of declared) {
            const rules=ranges.getItem(column.field);
            if (!rules) continue;
            for (const rule of rules.getNodes()) {
                const values=rule.staticValue;
                const matches=rangeCondition(values.getItem('condition'),fields,column.field);
                const styles=[];
                for (const key of ['color','background']) {
                    const value=values.getItem(key);
                    if (!value) continue;
                    if (!/^#[a-f0-9]{6}$/i.test(value)) throw new TypeError('Choose a valid range color');
                    styles.push(key+':'+value);
                }
                if (values.getItem('bold')) styles.push('font-weight:bold');
                if (values.getItem('italic')) styles.push('font-style:italic');
                const name='range_easy_'+this.ranges.length;
                const css='tbody tr.'+name+' td[data-field="'+column.field+'"]{'+styles.join(';')+'}';
                this.ranges.push({name,matches,css});
            }
        }
        this.fields = Object.freeze([...fields]);
        this.#declared = Object.freeze(declared);
        this.#definitions = groups;
        this.formulas = formulaDefinitions(declared);
        for (const group of this.groups) { Object.freeze(group.columns); Object.freeze(group); }
        Object.freeze(this.columns); Object.freeze(this.groups); Object.freeze(this);
    }
    /** The cells Bag at the struct address, read at each use. */
    #cells() {
        if (this.#data === null || this.#path === null) throw new TypeError('grid structure without a Data address cannot be read or written');
        const bag = this.#data.getItem(this.#path, null, true);
        if (!(bag instanceof Bag)) throw new TypeError('grid structpath must resolve to a Bag');
        return branch(branch(bag, 'view_0'), 'rows_0');
    }
    /** The width written in the struct for `field`, read at its address. */
    columnWidth(field) { return this.#cells().getNode(this.#labels.get(field))?.getAttr('width'); }
    /** The field of the cell `step` places after (negative: before) the cell of `field`, or null. */
    adjacentField(field, step) {
        const nodes = this.#cells().getNodes();
        const target = nodes[nodes.findIndex(node => node.label === this.#labels.get(field)) + step];
        return target?.getAttr('tag') === 'cell' ? target.getAttr('field') : null;
    }
    moveColumn(field, targetField, after = false) {
        const label = this.#labels.get(field), targetLabel = this.#labels.get(targetField);
        if (label === undefined || targetLabel === undefined || label === targetLabel) return;
        if (this.columns[0].hierarchical && (field === this.columns[0].field || targetField === this.columns[0].field && !after)) return;
        const bag = this.#cells(), labels = bag.keys();
        const from = labels.indexOf(label), targetIndex = labels.indexOf(targetLabel);
        if (from < 0 || targetIndex < 0) return;
        const position = targetIndex + Number(after) - Number(from < targetIndex);
        if (position !== from) bag.move(from, position);
    }
    setColumnWidth(field, width) {
        if (!Number.isFinite(width) || width <= 0) throw new TypeError('grid resized width must be positive pixels');
        this.#cells().getNode(this.#labels.get(field)).setAttr({width: `${Math.round(width)}px`});
    }
    /**
     * The declared columns as a tree in struct order: a column outside any columnset is a leaf; the columns of
     * one columnset are the children of a single group entry, placed at its first member. Leaves keep field,
     * caption (`name`), `title`, `dtype` and `hidden` as declared; groups keep code, caption and colors.
     */
    columnPalette() {
        const tree = [], entries = new Map();
        for (const column of this.#declared) {
            const leaf = Object.freeze({field:column.field, name:column.name, title:column.title ?? null,
                dtype:column.dtype ?? null, hidden:Boolean(column.hidden)});
            const code = column.columnset ?? null;
            if (code === null) { tree.push(leaf); continue; }
            let group = entries.get(code);
            if (!group) {
                const {name, background = null, color = null} = this.#definitions.get(code);
                group = {code, name, background, color, columns:[]};
                entries.set(code, group); tree.push(group);
            }
            group.columns.push(leaf);
        }
        return Object.freeze(tree.map(entry => entry.columns ? Object.freeze({...entry, columns:Object.freeze(entry.columns)}) : entry));
    }
    editableColumns(visible) {
        return this.#declared.filter(column => visible.has(column.field) && column.edit);
    }
    /** The declared order, widths and hidden flags: the layout restoreColumns writes back. */
    columnLayout() {
        return Object.freeze(this.#declared.map(column => Object.freeze({field:column.field, width:column.width ?? null, hidden:Boolean(column.hidden)})));
    }
    /**
     * Hide or show the column of `field` through its existing `hidden` attribute. The cell node, its attributes,
     * group membership, width and position are kept, so showing it again restores it in place. The last displayed
     * column and a hierarchical column cannot be hidden.
     */
    setColumnHidden(field, hidden) {
        if (typeof hidden !== 'boolean') throw new TypeError('grid column hidden must be a boolean');
        const cells = this.#cells(), node = this.#labels.has(field) ? cells.getNode(this.#labels.get(field)) : null;
        if (!node) throw new TypeError(`Unknown grid field: ${field}`);
        if (Boolean(node.getAttr('hidden')) === hidden) return;
        if (hidden) {
            if (node.getAttr('hierarchical') != null) throw new TypeError('grid cannot hide its hierarchical column');
            if (!cells.getNodes().some(other => other !== node && !other.getAttr('hidden'))) throw new TypeError('grid requires at least one displayed column');
        }
        node.setAttr({hidden});
    }
    /**
     * Write `layout` (columnLayout of a structure) back at the struct address: its fields return to its order
     * ahead of cells it does not list, and to its widths and hidden flags. Only differing attributes are written;
     * cell nodes and their other attributes are kept. Fields no longer in the struct are skipped.
     */
    restoreColumns(layout) {
        const cells = this.#cells();
        const entries = layout.filter(entry => this.#labels.has(entry.field) && cells.getNode(this.#labels.get(entry.field)));
        const listed = new Set(entries.map(entry => this.#labels.get(entry.field)));
        const displayed = entries.some(entry => !entry.hidden)
            || cells.getNodes().some(node => !listed.has(node.label) && !node.getAttr('hidden'));
        if (!displayed) throw new TypeError('grid requires at least one displayed column');
        const order = [...cells.keys()];
        entries.forEach((entry, position) => {
            const label = this.#labels.get(entry.field);
            if (order[position] === label) return;
            const from = order.indexOf(label, position);
            cells.move(from, position);
            order.splice(position, 0, ...order.splice(from, 1));
        });
        for (const {field, width, hidden} of entries) {
            const node = cells.getNode(this.#labels.get(field)), changes = {};
            if ((node.getAttr('width') ?? null) !== width) changes.width = width;
            if (Boolean(node.getAttr('hidden')) !== hidden) changes.hidden = hidden;
            if (Object.keys(changes).length) node.setAttr(changes);
        }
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
