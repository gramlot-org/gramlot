import {Bag, toTytx} from '@gramlot/gramlot';
import {randomId} from '../random-id.js';
import {cellText} from './grid-rows.js';

/**
 * Cell text declared by the editor of a column. An editor component with a static
 * `cellText(value, parameters)` gives the text of the read-only cell (checkBoxText shows
 * the captions of its codes); every other column shows `cellText` of grid-rows.
 * `^` options are read when the structure is adopted and again when their Data changes;
 * a Bag option (checkBoxText Bag `values`) is also observed inside. Both re-render the grid
 * through `invalidate`.
 */
export class GridEditorText {
    #source;
    #registry;
    #invalidate;
    #signature;
    #columns = new Map();
    #registrations = [];

    /** `registry` is the CustomElementRegistry of the grid document. */
    constructor(source, registry, invalidate) {
        this.#source = source;
        this.#registry = registry;
        this.#invalidate = invalidate;
    }

    get source() { return this.#source; }
    get runtime() { return this.source.rootBuilder.binding; }

    /** Adopt the editors of `columns`; an unchanged edit declaration keeps the current registrations. */
    configure(columns) {
        const declared = columns.filter(column => column.edit && column.edit !== true && column.edit.tag);
        const signature = toTytx(declared.map(({field, edit}) => ({field, edit})));
        if (signature === this.#signature) return;
        this.disconnect();
        this.#signature = signature;
        const builder = this.source.rootBuilder;
        for (const column of declared) {
            const {tag, ...options} = column.edit;
            const name = builder.schemaTag(tag);
            // A missing editor collection is reported by the editor lifecycle (validation, opening), not by rendering.
            if (!name) continue;
            const Component = this.#registry.get(builder.schema[name]._meta.render_tag);
            if (typeof Component?.cellText !== 'function') continue;
            const entry = {Component, options, parameters:null, bags:[], subscription:`grid-editor-text-${randomId()}`};
            this.#columns.set(column.field, entry);
            this.#read(entry);
            for (const raw of Object.values(options)) {
                if (typeof raw !== 'string' || !raw.startsWith('^')) continue;
                const [path, attr = null] = this.source.absDatapath(raw).split('?');
                this.#registrations.push(this.runtime.router.register({path, attr, recipient:{receive:() => {
                    this.#read(entry);
                    this.#invalidate();
                }}}));
            }
        }
    }

    disconnect() {
        for (const registration of this.#registrations) registration.close();
        this.#registrations = [];
        for (const entry of this.#columns.values()) this.#observe(entry, []);
        this.#columns.clear();
        this.#signature = undefined;
    }

    /** The text of `value` in a cell of `column`. */
    text(value, column, format) {
        const entry = this.#columns.get(column.field);
        return entry ? entry.Component.cellText(value, entry.parameters) : cellText(value, column, format);
    }

    /** Component defaults, then the edit options with `^`/`=` options read from Data. */
    #read(entry) {
        const defaults = Object.entries(entry.Component.gramlotComponent.parameters)
            .filter(([, spec]) => Object.hasOwn(spec, 'default')).map(([name, spec]) => [name, spec.default]);
        const options = Object.entries(entry.options).map(([name, raw]) => [name,
            typeof raw === 'string' && (raw.startsWith('^') || raw.startsWith('=')) ? this.source.getRelativeData(raw) : raw]);
        entry.parameters = Object.fromEntries([...defaults, ...options]);
        this.#observe(entry, Object.values(entry.parameters).filter(value => value instanceof Bag));
    }

    #observe(entry, bags) {
        for (const bag of entry.bags) bag.unsubscribe(entry.subscription, {any:true});
        entry.bags = bags;
        for (const bag of bags) bag.subscribe(entry.subscription, {any:() => this.#invalidate()});
    }
}
