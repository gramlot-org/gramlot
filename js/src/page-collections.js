import {prepareMessages} from './page-resources.js';
import {SourceBag} from '@genrojs/builders';

// Component ownership is compiled from the same definitions as the prepared
// artifacts. Only server-supplied records can supply module URLs.
export class PageCollections {
    #owners = new Map();
    #commands = new Map();
    #imports = new Map();
    #pending = new Map();

    constructor(inventory, records, load) {
        this.inventory = inventory;
        for (const record of records) {
            const entry = inventory[record.name];
            if (!entry) continue;
            for (const tag of entry.tags) this.#owners.set(tag, record.name);
            for (const command of entry.commands) this.#commands.set(command, record.name);
            this.#imports.set(record.name, () => load(record));
        }
    }

    #request(name) {
        if (!this.#pending.has(name)) {
            const promise = this.#imports.get(name)();
            this.#pending.set(name, promise);
            promise.catch(() => this.#pending.delete(name));
        }
        return this.#pending.get(name);
    }

    async prepare(app, source) {
        const needed = new Set();
        const include = name => {
            if (!name || app.getCollection(name) || needed.has(name)) return;
            if (!this.#imports.has(name)) throw new Error('Missing page collection: ' + name);
            for (const dependency of this.inventory[name].dependencies) include(dependency);
            needed.add(name);
        };
        const visit = bag => {
            for (const node of bag.getNodes()) {
                const owner = this.#owners.get(node.nodeTag);
                include(owner);
                const command = node.getAttr('command');
                if (typeof command === 'string') include(this.#commands.get(command.split(':', 1)[0]));
                // The configurator builds its own dialog synchronously.
                if (owner === 'grid') include('layout');
                if (owner === 'catalog') for (const name of this.#imports.keys()) include(name);
                if (node.staticValue instanceof SourceBag) visit(node.staticValue);
            }
        };
        visit(source);
        if (!needed.size) return;
        const [collections] = await Promise.all([
            Promise.all([...needed].map(name => this.#request(name))),
            prepareMessages(app.src.renderer.destination.ownerDocument,needed)
        ]);
        if (app.abort.signal.aborted) throw app.abort.signal.reason;
        // A concurrent answer may already have activated part of this graph.
        app._activateCollections(collections.filter(item => !app.getCollection(item.name)));
    }
}
