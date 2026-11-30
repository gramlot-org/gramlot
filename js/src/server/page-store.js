import {Bag} from '@genrojs/bag';
import {DATA_ROOT} from '@genrojs/builders';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {GramlotBuilder} from '../builder/gramlot-builder.js';
import {StoreRecipe} from './store-recipe.js';

const mapping = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const intersects = (a,b) => a === b || a.startsWith(b + '.') || b.startsWith(a + '.');
function checkPath(path, relative = false) {
    if (typeof path !== 'string' || !(relative && !path) && !/^[^.?#\[\]!:]+(?:\.[^.?#\[\]!:]+)*$/u.test(path)) {
        throw new TypeError('A store path must contain dot-separated literal labels');
    }
}

/** One live Data Bag and synchronous Source recipe per server page. */
export class PageStore {
    #subscribers;
    #bindings;
    #clients;
    #recipe;
    #changes;
    #currentChange;
    #started;

    constructor() {
        this.builder = new GramlotBuilder();
        this.data = this.builder.data;
        this.#subscribers = new Map();
        this.#bindings = new Map();
        this.#clients = new Set();
        this.#recipe = new StoreRecipe(this);
        this.#changes = [];
        this.#currentChange = null;
        this.closed = false;
        this.#started = false;
    }

    main(root) {}

    start() {
        this.#requireOpen();
        if (this.#started) throw new Error('PageStore is already started');
        this.#started = true;
        try {
            if (this.main.constructor.name === 'AsyncFunction' || this.main(this.builder.root)?.then) {
                throw new TypeError('PageStore requires a synchronous main');
            }
            this.data.parent.subscribe('page-store', {any:event => this.#receive(event)});
            this.#recipe.start();
        } catch (error) { this.close(); throw error; }
    }

    sourceBuilder() {
        if (!this._sourceBuilder) throw new Error('sourceBuilder requires a PageStore opened by GramlotServer');
        return this._sourceBuilder();
    }

    sharedStore(key, factory) {
        if (!this._sharedStore) throw new Error('sharedStore requires a PageStore opened by GramlotServer');
        return this._sharedStore(key, factory);
    }

    bindPath(path, target, targetPath, {authorize, writable = false}) {
        this.#requireOpen();
        checkPath(path);
        checkPath(targetPath);
        if (!(target instanceof PageStore) || target === this || typeof authorize !== 'function') {
            throw new TypeError('A binding requires another PageStore and an authorization function');
        }
        if (!authorize()) throw new Error('Shared path access denied');
        if ([...this.#bindings.keys()].some(existing => intersects(existing, path))) throw new Error('Shared paths must not overlap');
        const pending = [target], seen = new Set();
        while (pending.length) {
            const next = pending.pop();
            if (next === this) throw new Error('Shared path cycles are not supported');
            if (seen.has(next)) continue;
            seen.add(next);
            for (const entry of next.#bindings.values()) pending.push(entry.target);
        }
        const record = {page:this, path, target, targetPath, authorize, writable, id:'bound_' + crypto.randomUUID()};
        this.#bindings.set(path, record);
        target.#clients.add(record);
        const receive = wire => {
            if (this.closed || this.#bindings.get(path) !== record) return;
            let allowed = false;
            try { allowed = authorize(); } catch { /* A failed access check revokes the binding. */ }
            if (!allowed) { this.unbindPath(path); return; }
            const message = fromTytx(wire);
            this.#apply(message.path ? path + '.' + message.path : path, message, null);
        };
        try { target.subscribe(record.id, targetPath, receive); }
        catch (error) { this.unbindPath(path); throw error; }
        return record.id;
    }

    isPathBound(path) { return this.#bindings.has(path); }

    unbindPath(path) {
        const record = this.#bindings.get(path);
        if (!record) return;
        this.#bindings.delete(path);
        record.target.#clients.delete(record);
        record.target.unsubscribe(record.id);
        this.data.popNode(path);
    }

    unbindPaths() { for (const path of this.#bindings.keys()) this.unbindPath(path); }

    subscribe(binderId, path, send) {
        this.#requireOpen();
        checkPath(path);
        for (const record of this.#bindings.values()) {
            if (intersects(path, record.path) && !record.authorize()) this.unbindPath(record.path);
        }
        if (this.#subscribers.has(binderId)) throw new Error('Binder is already registered');
        this.#subscribers.set(binderId, {path, send});
        try { send(this.#snapshot(binderId, path)); }
        catch (error) { this.#subscribers.delete(binderId); throw error; }
    }

    #snapshot(binderId, path) {
        const node = this.data.getNode(path);
        return toTytx({op:'snapshot', binderId, path:'', exists:!!node, value:node?.value ?? null, attr:{...node?.attr}});
    }

    unsubscribe(binderId) { this.#subscribers.delete(binderId); }

    change(binderId, message) {
        this.#requireOpen();
        const registration = this.#subscribers.get(binderId);
        if (!registration) throw new Error('Unknown binder');
        checkPath(message.path, true);
        const path = message.path ? registration.path + '.' + message.path : registration.path;
        for (const record of this.#bindings.values()) if (intersects(path, record.path)) {
            if (!record.authorize()) { this.unbindPath(record.path); throw new Error('Shared path access denied'); }
            if (!record.writable || path !== record.path && !path.startsWith(record.path + '.')) throw new Error('Shared path is read-only or an ancestor replacement was attempted');
            record.target.change(record.id, {...message, path:path.slice(record.path.length + 1)});
            record.target.#subscribers.get(record.id).send(record.target.#snapshot(record.id, record.targetPath));
            return;
        }
        if (message.fired) throw new Error('Fired events are outside the PageStore contract');
        if (!['del','ins','upd','upd_value','upd_attrs'].includes(message.evt)) throw new TypeError('Unsupported datachange event');
        if (message.evt !== 'del' && !mapping(message.attr)) throw new TypeError('Change attributes must be a mapping');
        this.#apply(path, message, binderId);
    }

    #apply(path, message, reason) {
        if (message.evt === 'del' || message.op === 'snapshot' && !message.exists) this.data.popNode(path, reason);
        else if (message.evt === 'upd_attrs') {
            const node = this.data.getNode(path);
            if (!node) throw new Error('Attribute target does not exist');
            node.setAttr(message.attr, reason ?? true, false, false);
        } else this.data.setItem(path, message.value, message.attr, message.index ?? '>', false, false, reason);
    }

    #receive(event) {
        if (event.reason === 'autocreate' || event.pathlist?.[0] !== DATA_ROOT) return;
        for (const node of Array.isArray(event.node) ? event.node : [event.node]) {
            const parts = event.pathlist.slice(1);
            if (['ins','del'].includes(event.evt)) parts.push(node.label);
            const frozen = fromTytx(toTytx({value:node.value, attr:{...node.attr},
                oldvalue:event.oldvalue ?? null, attrs_diff:event.attrs_diff ?? null}));
            this.#changes.push({...frozen, path:parts.join('.'), event:{...event, node,
                pathlist:[...event.pathlist], oldvalue:frozen.oldvalue, attrs_diff:frozen.attrs_diff}});
        }
        if (this.#currentChange) return;
        try {
            while (this.#changes.length) {
                this.#currentChange = this.#changes.shift();
                this.#broadcast(this.#currentChange);
                this.#recipe.receive(this.#currentChange);
            }
        } finally { this.#currentChange = null; this.#changes.length = 0; }
    }

    #broadcast({path, value, attr, event}) {
        const origin = this.#subscribers.has(event.reason) ? event.reason : null;
        for (const [binderId, registration] of [...this.#subscribers]) {
            const base = registration.path;
            if (origin === binderId || this.#subscribers.get(binderId) !== registration || !intersects(path, base)) continue;
            const message = {op:'change', binderId, origin};
            if (path === base || path.startsWith(base + '.')) {
                Object.assign(message, {path:path.slice(base.length + 1), evt:event.evt, index:event.ind ?? null, value, attr});
            } else {
                if (event.evt === 'upd_attrs') continue;
                const child = event.evt !== 'del' && value instanceof Bag ? value.getNode(base.slice(path.length + 1)) : null;
                Object.assign(message, {path:'', evt:child ? 'upd_value' : 'del', index:null,
                    value:child?.value ?? null, attr:{...child?.attr}});
            }
            registration.send(toTytx(message));
        }
    }

    publish(topic, payload = {}, {metadata = null, pageId = null} = {}) {
        this.#requireOpen();
        if (typeof topic !== 'string' || !topic || !mapping(payload)) throw new TypeError('Publication requires a topic and named data');
        if (pageId !== null) {
            if (metadata !== null) throw new TypeError('Browser publication does not accept server subscription metadata');
            if (!this._publishToPage) throw new Error('PageStore is not attached to a server');
            return this._publishToPage(topic, payload, pageId);
        }
        if (!this.#recipe.active) throw new Error('PageStore recipe is not active');
        this.#recipe.publish(topic, payload, metadata);
    }

    #requireOpen() { if (this.closed) throw new Error('PageStore is closed'); }

    close() {
        if (this.closed) return;
        for (const record of this.#clients) record.page.unbindPath(record.path);
        this.unbindPaths();
        this.closed = true;
        this._publishToPage = this._sourceBuilder = this._sharedStore = null;
        this.#recipe.close();
        this.data.parent.unsubscribe('page-store', {any:true});
        this.#subscribers.clear();
        this.#changes.length = 0;
    }
}
