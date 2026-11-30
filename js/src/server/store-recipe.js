import {DataRouter} from '../binding/router.js';

/** Run named server providers synchronously on the same Data paths as browser providers. */
export class StoreRecipe {
    constructor(store) {
        this.store = store;
        this.router = new DataRouter(this);
        this.subscriptions = new Map();
        this.registrations = [];
        this.active = false;
    }

    start() {
        const nodes = this.store.builder.source.getNodes();
        const starters = [];
        for (const node of nodes) {
            if (node.nodeTag === 'dataSetter') continue;
            if (!['dataController', 'dataFormula'].includes(node.nodeTag)) {
                throw new TypeError('Unsupported PageStore recipe element: ' + node.nodeTag);
            }
            const {func, script, formula, _onStart, _userChanges} = node.attr;
            if (typeof func !== 'string' || !func || func.startsWith('_') || func.includes('.') ||
                typeof this.store[func] !== 'function' || this.store[func].constructor.name === 'AsyncFunction') {
                throw new TypeError('PageStore providers require a synchronous named method');
            }
            if (script != null || formula != null) throw new TypeError('PageStore providers require a named func');
            for (const key of Object.keys(node.attr)) {
                if (key.startsWith('_') && !['_meta','_onStart','_userChanges'].includes(key) || key.startsWith('selfsubscribe_')) {
                    throw new TypeError('Unsupported PageStore provider control: ' + key);
                }
                if (key === 'subscribe_') throw new TypeError('A subscription topic must be nonempty');
                if (key.startsWith('subscribe_')) {
                    const topic = key.slice('subscribe_'.length);
                    if (!this.subscriptions.has(topic)) this.subscriptions.set(topic, []);
                    this.subscriptions.get(topic).push(node);
                }
            }
            for (const flag of [_onStart, _userChanges]) {
                if (flag !== undefined && typeof flag !== 'boolean') throw new TypeError('PageStore controls require literal booleans');
            }
            for (const [parameter, pointer] of node.pointers()) {
                if (parameter === 'datapath') continue;
                const [path, attr = null] = node.absDatapath(pointer).split('?');
                const recipient = {receive:change => {
                    if (_userChanges && change.level !== 'node') return;
                    const context = {...change, value:this.currentChange.value, attr:this.currentChange.attr,
                        registration:{path, attr, parameter, sourceNode:node}};
                    this.execute(node, change.level, context);
                }};
                this.registrations.push(this.router.register({path, attr, recipient}));
            }
            if (_onStart) starters.push(node);
        }
        for (const node of nodes) if (node.nodeTag === 'dataSetter') {
            this.store.data.setItem(node.absDatapath(node.attr.destination_path), node.attr.value);
        }
        this.active = true;
        for (const node of starters) this.execute(node, 'start');
    }

    receive(change) {
        if (!this.active) return;
        this.currentChange = change;
        try { this.router.deliver(change.event); }
        finally { this.currentChange = null; }
    }

    publish(topic, payload, metadata) {
        for (const node of this.subscriptions.get(topic) ?? []) {
            if (!node.attr._userChanges || topic === 'node') this.execute(node, topic, null, payload, metadata);
        }
    }

    execute(node, reason, change = null, payload = null, metadata = null) {
        if (this.store.closed) return;
        const [, resolved] = node.rootBuilder.runtimeValues(node);
        const args = {...payload};
        for (const [name, value] of Object.entries(resolved)) {
            if (!name.startsWith('_') && !name.startsWith('subscribe_') &&
                !['func','result_path','formula','script','datapath'].includes(name)) args[name] = value;
        }
        args._node = change?.node ?? null;
        args._reason = reason;
        args._triggerpars = {kw:change, trigger_reason:reason};
        if (payload !== null) {
            args._subscription_kwargs = payload;
            args._subscription_metadata = {...metadata};
        }
        const method = this.store[node.attr.func];
        const formula = node.nodeTag === 'dataFormula';
        const result = formula ? method.call(this.store, args) : method.call(this.store, node, args);
        if (result && typeof result.then === 'function') throw new TypeError('PageStore recipes must be synchronous');
        if (formula && !this.store.closed) node.SET(node.attr.result_path, result);
    }

    close() {
        this.active = false;
        for (const registration of this.registrations) registration.close();
        this.registrations.length = 0;
        this.subscriptions.clear();
    }
}
