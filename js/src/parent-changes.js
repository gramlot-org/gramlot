import {Bag} from '@genrojs/bag';

/** The topic of the standard publication from a parent page to its child pages. */
export const PARENT_CHANGE = 'parent_change';

/**
 * The standard publication `parent_change` of one page.
 *
 * A page names a branch of its Data with `notifyChildren(path)`. Each change below the branch goes to all the
 * child pages as `{changes: [{name, old, new}]}`. `name` is the path of the value below the branch.
 * A child page that connects receives all the current values, with `old` null.
 *
 * A page keeps the values that it received from its parent. It sends them to a child that connects, before
 * its own values. A child page of any level then has the values of all the pages above it.
 */
export class ParentChanges {
    #app; #frames;
    #branches = new Map();
    #received = new Map();

    constructor(app, frames) {
        this.#app = app;
        this.#frames = frames;
    }

    /** Send to the child pages the changes below the Data branch `path`. Returns the function that stops it. */
    notifyChildren(path) {
        if (typeof path !== 'string' || !path) throw new TypeError('notifyChildren requires the path of a Data branch');
        if (this.#branches.has(path)) throw new Error(`notifyChildren already has the Data branch ${path}`);
        const registration = this.#app.src.binding.router.register({path, recipient: {receive: change => {
            if (change.level !== 'child') return;
            const value = change.evt === 'del' ? null : change.node.getValue();
            this.#frames.broadcast(PARENT_CHANGE,
                {changes: [{name: change.path.slice(path.length + 1), old: change.oldvalue, new: value}]});
        }}});
        this.#branches.set(path, registration);
        const changes = this.#values(path);
        if (changes.length) this.#frames.broadcast(PARENT_CHANGE, {changes});
        return () => {
            registration.close();
            this.#branches.delete(path);
        };
    }

    /** The parent page sent `payload`: keep the values for the child pages that connect later. */
    received(payload) {
        if (!Array.isArray(payload?.changes)) return;
        for (const change of payload.changes) this.#received.set(change.name, change.new);
    }

    /** Send all the current values to the child page `peer`, which is now ready. */
    connected(peer) {
        const changes = [...this.#received].map(([name, value]) => ({name, old: null, new: value}));
        for (const path of this.#branches.keys()) changes.push(...this.#values(path));
        if (changes.length) this.#frames.publishTo([peer], PARENT_CHANGE, {changes});
    }

    dispose() {
        for (const registration of this.#branches.values()) registration.close();
        this.#branches.clear();
        this.#received.clear();
    }

    /** One change with `old` null for each value below the branch `path`. */
    #values(path, bag = this.#app.data.getItem(path), prefix = '') {
        const changes = [];
        if (!(bag instanceof Bag)) return changes;
        for (const node of bag.getNodes()) {
            const value = node.getValue();
            if (value instanceof Bag) changes.push(...this.#values(path, value, `${prefix}${node.label}.`));
            else changes.push({name: prefix + node.label, old: null, new: value});
        }
        return changes;
    }
}
