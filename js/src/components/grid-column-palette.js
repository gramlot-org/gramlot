// Grids that intentionally share a structure also share its initial layout and editing guards.
const layouts = new WeakMap();

/**
 * Source-owned connection of one grid to its column palette, like GridSearch: it holds the original structure
 * the grid received, the structure it currently displays and the grid's editing guard, never rows or the struct
 * Bag. Every change is an ordinary write at the struct address through GridStructure; the grid observes that
 * address and projects the result without being remounted. Nothing is persisted beyond the struct Data.
 */
export class GridColumnPalette {
    #listeners = new Set();
    #previews = new Set();
    subscribeWidth(listener) {
        this.#previews.add(listener);
        return () => this.#previews.delete(listener);
    }
    previewWidth(field, width) {
        for (const listener of this.#previews) listener(field, width);
    }
    #layout = null;
    #original = null;
    structure = null;

    update(bag, structure, holdsField, filtered, checkSelection) {
        this.#layout?.guards.delete(this);
        if (!layouts.has(bag)) layouts.set(bag, {original:structure, guards:new Map()});
        this.#layout = layouts.get(bag);
        this.#original = this.#layout.original;
        this.#layout.guards.set(this, {holdsField, filtered, checkSelection});
        if (this.structure === structure) return;
        this.structure = structure;
        for (const listener of this.#listeners) listener();
    }
    /** Called by the grid when it disconnects: the palette has no structure to act on until it projects again. */
    detach(structure) {
        if (!this.#layout || this.structure !== structure) return;
        this.structure = null;
        this.#layout.guards.delete(this);
        this.#layout = this.#original = null;
        for (const listener of this.#listeners) listener();
    }
    subscribe(listener) { this.#listeners.add(listener); return () => this.#listeners.delete(listener); }

    /**
     * The original columns still declared in the struct, as GridStructure.columnPalette of the original: original
     * order, captions, dtypes and groups. `hidden` is the current state. Empty while detached.
     */
    get tree() {
        const current = this.#current(false);
        if (current === null) return Object.freeze([]);
        const fields = new Set(current.fields);
        const displayed = new Set(current.columns.map(column => column.field));
        const leaf = column => Object.freeze({...column, hidden:!displayed.has(column.field)});
        return Object.freeze(this.#original.columnPalette().flatMap(entry => {
            if (!entry.columns) return fields.has(entry.field) ? [leaf(entry)] : [];
            const columns = entry.columns.filter(column => fields.has(column.field)).map(leaf);
            return columns.length ? [Object.freeze({...entry, columns:Object.freeze(columns)})] : [];
        }));
    }
    originalLayout() { this.#current(); return this.#original.columnLayout(); }
    checkSelection(visible) {
        const current = this.#current();
        if (!visible.size) throw new TypeError('Keep at least one column visible.');
        for (const guard of this.#layout.guards.values()) {
            for (const {field, hierarchical} of current.columns) {
                if (visible.has(field)) continue;
                if (hierarchical) throw new TypeError('Keep the hierarchical column visible.');
                if (guard.holdsField(field)) throw new TypeError('Finish editing before hiding a column with editing state.');
                if (guard.filtered(field)) throw new TypeError('Clear the column filter before hiding this column.');
            }
            guard.checkSelection(visible);
        }
    }
    /** Hide or show an original column in place; hiding is refused while the grid holds editing state for it. */
    setColumnHidden(field, hidden) {
        const current = this.#current();
        if (typeof hidden !== 'boolean') throw new TypeError('grid column hidden must be a boolean');
        if (!this.#original.fields.includes(field)) throw new TypeError(`Unknown grid palette field: ${field}`);
        if (hidden) this.checkSelection(new Set(current.columns.map(c => c.field).filter(name => name !== field)));
        current.setColumnHidden(field, hidden);
    }
    /** Restore the original order, widths and hidden flags; refused while a column to hide holds editing state. */
    restoreColumns(layout = this.originalLayout()) {
        const current = this.#current();
        const hidden = new Map(layout.map(entry => [entry.field, entry.hidden]));
        const displayed = new Set(current.columns.map(c => c.field));
        this.checkSelection(new Set(current.fields.filter(name => hidden.has(name) ? !hidden.get(name) : displayed.has(name))));
        current.restoreColumns(layout);
    }
    #current(required = true) {
        if (this.structure === null && required) throw new TypeError('grid column palette requires a displayed grid');
        return this.structure;
    }
}

export function gridColumnPalette(node) {
    return node._internal.gridColumnPalette ??= new GridColumnPalette();
}
