import {SourceBag, pointerTransform, sourceTarget} from '@genrojs/builders';
import {randomId} from '../random-id.js';

const IDENTITIES = ['id', 'nodeId'];
const CONTROLS = 'a[href],button,input,select,textarea,summary';
// The first field of a pointer relative to the row, in each row representation.
const ROW_FIELD = {values: /^\.([A-Za-z_][A-Za-z0-9_]*)/, attributes: /^\.\?([A-Za-z_][A-Za-z0-9_]*)$/};

/**
 * Check the `cellTemplate` Source node of the column node `column` and return its definition:
 * the declared row fields and the template Source as TYTX text.
 */
export function cellTemplateDefinition(column, node, rowMode) {
    const field = column.getAttr('field');
    if (column.getAttr('hierarchical') != null || column.getAttr('check') != null) {
        throw new TypeError(`grid ${field}: cellTemplate cannot replace a hierarchical or check cell`);
    }
    if (!(node.staticValue instanceof SourceBag) || !node.staticValue.length) {
        throw new TypeError(`grid ${field}: cellTemplate requires Source content`);
    }
    const declared = (node.getAttr('fields') ?? '').split(',').map(name => name.trim()).filter(Boolean);
    const invalid = declared.find(name => !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name));
    if (invalid !== undefined) throw new TypeError(`grid ${field}: cellTemplate fields requires simple field identifiers, not '${invalid}'`);
    const fields = new Set([field, column.getAttr('field_getter') ?? field, ...declared]);
    requireDisplaySource(node.staticValue, {field, fields, rowMode});
    return Object.freeze({field, fields: Object.freeze([...fields]), template: node.staticValue.toTytx()});
}

/**
 * A template is mounted once for each rendered row, and again after a scroll. Page identities and
 * nodes or attributes that write Data at installation are rejected. Relative pointers name declared fields.
 */
function requireDisplaySource(source, context) {
    const {field, fields, rowMode} = context;
    for (const node of source.getNodes()) {
        if (node._getMeta('data_element')) throw new TypeError(`grid ${field}: cellTemplate does not accept ${node.nodeTag}`);
        const attrs = node.getAttr();
        const name = Object.keys(attrs).find(key => attrs[key] != null
            && (IDENTITIES.includes(key) || key === 'default' || key.startsWith('default_') || key.startsWith('attr_')));
        if (name !== undefined) throw new TypeError(`grid ${field}: cellTemplate does not accept the attribute '${name}'`);
        // A datapath can be a bare path; it moves the start of the pointers below it.
        const datapath = typeof attrs.datapath === 'string' && attrs.datapath.startsWith('.') ? `^${attrs.datapath}` : null;
        for (const value of [datapath, ...Object.values(attrs), node.staticValue]) {
            const pointer = pointerTransform(value)?.pointer ?? value;
            // Below a datapath, relative pointers start at its field, already checked.
            if (context.nested || !node.pointerType(pointer) || pointer[1] !== '.') continue;
            const used = ROW_FIELD[rowMode].exec(pointer.slice(1))?.[1];
            if (used === undefined) throw new TypeError(`grid ${field}: cellTemplate pointer '${pointer}' does not name a field of a ${rowMode} row`);
            if (!fields.has(used)) throw new TypeError(`grid ${field}: cellTemplate reads '${used}': declare it in fields`);
        }
        if (node.staticValue instanceof SourceBag) requireDisplaySource(node.staticValue, {...context, nested: context.nested || attrs.datapath != null});
    }
}

/** The nearest element matching `selector` on the path of `event`. Template content is light DOM: closest() cannot leave it. */
export function pathElement(event, selector) {
    return event.composedPath().find(element => element.matches?.(selector)) ?? null;
}

/** True when `event` starts on a control inside a template: the control owns that click or key. */
export function fromTemplateControl(event) {
    const path = event.composedPath();
    const slot = path.findIndex(element => element.matches?.('slot.cell-template'));
    return slot >= 0 && path.slice(0, slot).some(element => element.matches?.(CONTROLS));
}

/**
 * The template instances of one Grid. An instance is a child of the grid Source node, with the Data path
 * of its row as `datapath`, projected in the cell through a named slot. Bindings follow the row key, so an
 * update, a sort or a replaced rows Bag keeps the instance. It leaves the Source with its cell.
 */
export class GridCellTemplates {
    #source;
    #body;
    /** The slot of each mounted instance, by the label of its Source node. */
    #slots = new Map();
    constructor(source, body) {
        this.#source = source;
        this.#body = body;
    }
    /** Mount the template of `field` for the row of key `row` in `content`. False when the column has none. */
    project(content, field, row) {
        const definition = this.#source._internal.cellTemplates?.get(field);
        if (!definition) return false;
        const current = content.firstElementChild;
        if (current && this.#slots.get(current.name) === current) return true;
        const label = `cell_template_${randomId()}`, builder = this.#source.rootBuilder;
        const node = sourceTarget(builder.wrapSource(this.#source).div({node_label: label, slot: label,
            datapath: this.#source.absDatapath('#ROW', {row})}));
        try { node.setValue(builder.binding.gramlot.src.prepareSource(definition.template)); }
        catch (error) {
            this.#source.value.popNode(label);
            throw error;
        }
        const slot = content.ownerDocument.createElement('slot');
        slot.name = label; slot.className = 'cell-template';
        content.replaceChildren(slot);
        this.#slots.set(label, slot);
        return true;
    }
    /** Release the instances whose cell left the rendered window or the structure. */
    prune() {
        for (const [label, slot] of this.#slots) if (!this.#body.contains(slot)) this.#release(label);
    }
    disconnect() {
        for (const label of [...this.#slots.keys()]) this.#release(label);
    }
    #release(label) {
        this.#slots.delete(label);
        // The grid Source branch can already be gone with its children.
        if (this.#source.value?.getNode(label)) this.#source.value.popNode(label);
    }
}
