import {withPageServices} from './page-services.js';
import {Bag} from '@genrojs/bag';
import {DATA_ROOT} from '@genrojs/builders';
import {getUuid} from '@genrojs/toolbox';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {GramlotBuilder} from '../builder/gramlot-builder.js';
import {StoreRecipe} from './store-recipe.js';

const mapping = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const intersects = (a,b) => !a || !b || a === b || a.startsWith(b + '.') || b.startsWith(a + '.');
function checkPath(path, relative = false) {
    if (typeof path !== 'string' || !(relative && !path) && !/^[^.?#\[\]!:]+(?:\.[^.?#\[\]!:]+)*$/u.test(path)) {
        throw new TypeError('A store path must contain dot-separated literal labels');
    }
}

function apply(data, path, message, reason) {
    if (message.evt === 'del' || message.op === 'snapshot' && !message.exists) data.popNode(path, reason);
    else if (message.evt === 'upd_attrs') {
        const node = data.getNode(path);
        if (!node) throw new Error('Attribute target does not exist');
        node.setAttr(message.attr, reason ?? true, false, false);
    } else data.setItem(path, message.value, message.attr, message.index ?? '>', false, false, reason);
}

function* deltas(event, pathlist) {
    for (const node of Array.isArray(event.node) ? event.node : [event.node]) {
        const parts = [...pathlist];
        if (event.evt === 'ins' || event.evt === 'del') parts.push(node.label);
        const frozen = fromTytx(toTytx({value:node.value, attr:{...node.attr},
            oldvalue:event.oldvalue ?? null, attrs_diff:event.attrs_diff ?? null}));
        yield {...frozen, path:parts.join('.'), event:{...event, node,
            pathlist:[...(event.pathlist ?? [])], oldvalue:frozen.oldvalue, attrs_diff:frozen.attrs_diff}};
    }
}

/** Wait until every Promise of `pending` has settled. A Promise added to `pending` while this function waits is
 * waited for too. Returns `{error}` with the reason of the first rejected Promise in list order, or undefined. */
async function settled(pending) {
    let failure;
    for (let index = 0; index < pending.length; index++) {
        try { await pending[index]; }
        catch (error) { failure ??= {error}; }
    }
    return failure;
}

/** One live Data Bag and synchronous Source recipe per server page. */
export class PageStore extends withPageServices(Object) {
    #subscribers;
    #bindings;
    #clients;
    #recipe;
    #changes;
    #currentChange;
    #started;
    #rootOrigin = null;
    #owner = null;
    #depth = 0;
    #waiting = [];

    constructor() {
        super();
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
        this._application = null;
        this._requestIdentity = null;
    }

    /** Trusted host identity of the WebSocket that serves this store, or null. The adapter gives it
     * when it connects the page channel. It is null before the connection and after the transport loss. */
    get requestIdentity() { return this._requestIdentity; }

    /** The object that gives the pages the API of the application, as `Page.application`, or null. */
    get application() { return this._application === null ? null : this._application(); }

    // WebSocket traffic that arrives while a callback awaits belongs to another
    // execution. Synchronous publications inside a recipe stay in the current turn.
    #external(operation) {
        if (this.#owner === null || this.#currentChange) return operation();
        return this.#exclusive(Symbol(), operation);
    }

    async #exclusive(owner, operation) {
        if (this.#owner !== null && this.#owner !== owner) {
            await new Promise((resolve, reject) => this.#waiting.push({owner, resolve, reject}));
        }
        this.#owner = owner;
        this.#depth++;
        try {
            this.#requireOpen();
            return await operation();
        } finally {
            if (--this.#depth === 0) {
                const next = this.#waiting.shift();
                this.#owner = next?.owner ?? null;
                next?.resolve();
            }
        }
    }

    /** A callback can re-enter from the same Page invocation. Other callers wait in order. */
    async access(owner, path, callback) {
        this.#requireOpen();
        if (path !== undefined) checkPath(path);
        return this.#exclusive(owner, () => this.#binding(path, callback));
    }

    async #binding(path, callback) {
        const id = 'access_' + getUuid();
        // An attached Bag emits its atomic replace event on the parent.
        const holder = new Bag();
        // A write to a held shared path returns a Promise. The access ends only when every such write has
        // settled, whatever the number of writes and the order of their failures.
        const pending = [];
        let bag, replacing = false;
        try {
            this.#subscribe(id, path ?? '', wire => {
                const message = fromTytx(wire);
                if (message.path) {
                    apply(bag, message.path, message, id);
                    return;
                }
                const value = message.evt === 'del' || message.exists === false ? new Bag() : message.value;
                if (!(value instanceof Bag)) throw new TypeError('Store access requires a Bag branch');
                if (message.op === 'snapshot') {
                    bag = value;
                    holder.setItem('branch', bag, message.attr);
                } else if (message.evt !== 'upd_attrs') {
                    replacing = true;
                    try { bag.replace(value); }
                    finally { replacing = false; }
                }
            });
            holder.subscribe(id, {any:event => {
                if (event.reason === id || event.reason === 'autocreate') return;
                if (replacing && event.node === bag.parentNode) return;
                for (const {path, value, attr} of deltas(event, event.pathlist.slice(1))) {
                    const written = this.#change(id, {path, value, attr, evt:event.evt, index:event.ind});
                    if (written) {
                        // settled() below gives the error to the caller; this keeps it handled meanwhile.
                        written.catch(() => {});
                        pending.push(written);
                    }
                }
            }});
            let result, failure;
            try { result = await callback(bag); }
            catch (error) { failure = {error}; }
            // The caller receives the first error: the callback error, else the first write error in queue order.
            const writeFailure = await settled(pending);
            failure ??= writeFailure;
            if (failure) throw failure.error;
            return result;
        } finally {
            holder.unsubscribe(id, {any:true});
            this.#subscribers.delete(id);
        }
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

    /** Run a synchronous function on the path of controllers and binder changes. JavaScript runs one
     * thread, so store code never runs beside a controller: the function runs at once (Python
     * `PageStore.run_sync` waits for the store lock). */
    async runSync(function_, ...args) {
        this.#requireOpen();
        return function_(...args);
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
            apply(this.data, message.path ? path + '.' + message.path : path, message, null);
        };
        // A held target queues the subscription. The returned Promise then gives the
        // identifier or the error, and a failed subscription removes the binding.
        let subscribed;
        try { subscribed = target.subscribe(record.id, targetPath, receive); }
        catch (error) { this.unbindPath(path); throw error; }
        if (!subscribed) return record.id;
        return subscribed.then(() => record.id, error => { this.unbindPath(path); throw error; });
    }

    isPathBound(path) { return this.#bindings.has(path); }

    unbindPath(path) {
        const record = this.#bindings.get(path);
        if (!record) return;
        this.#bindings.delete(path);
        record.target.#clients.delete(record);
        const unsubscribed = record.target.unsubscribe(record.id);
        this.data.popNode(path);
        return unsubscribed;
    }

    unbindPaths() { for (const path of this.#bindings.keys()) this.unbindPath(path); }

    subscribe(binderId, path, send) {
        checkPath(path);
        return this.#external(() => this.#subscribe(binderId, path, send));
    }

    #subscribe(binderId, path, send) {
        this.#requireOpen();
        checkPath(path, true);
        for (const record of this.#bindings.values()) {
            if (intersects(path, record.path) && !record.authorize()) this.unbindPath(record.path);
        }
        if (this.#subscribers.has(binderId)) throw new Error('Binder is already registered');
        this.#subscribers.set(binderId, {path, send});
        try { send(this.#snapshot(binderId, path)); }
        catch (error) { this.#subscribers.delete(binderId); throw error; }
    }

    #snapshot(binderId, path) {
        if (!path) return toTytx({op:'snapshot', binderId, path:'', exists:true, value:this.data, attr:{}});
        const node = this.data.getNode(path);
        return toTytx({op:'snapshot', binderId, path:'', exists:!!node, value:node?.value ?? null, attr:{...node?.attr}});
    }

    // As in Python, removal does not require an open store. A store that closes while
    // the removal waits has already cleared every registration.
    unsubscribe(binderId) {
        const removed = this.#external(() => { this.#subscribers.delete(binderId); });
        return removed && removed.catch(error => { if (!this.closed) throw error; });
    }

    change(binderId, message) {
        return this.#external(() => this.#change(binderId, message));
    }

    #change(binderId, message) {
        this.#requireOpen();
        const registration = this.#subscribers.get(binderId);
        if (!registration) throw new Error('Unknown binder');
        checkPath(message.path, true);
        const path = message.path && registration.path ? registration.path + '.' + message.path : message.path || registration.path;
        for (const record of this.#bindings.values()) if (intersects(path, record.path)) {
            if (!record.authorize()) { this.unbindPath(record.path); throw new Error('Shared path access denied'); }
            if (!record.writable || path !== record.path && !path.startsWith(record.path + '.')) throw new Error('Shared path is read-only or an ancestor replacement was attempted');
            const target = record.target, relative = {...message, path:path.slice(record.path.length + 1)};
            // The target omits the originating subscriber. Refresh this page's mirror too.
            // A held target queues the write and the refresh together and returns a Promise.
            return target.#external(() => {
                const changed = target.#change(record.id, relative);
                const receive = () => target.#subscribers.get(record.id).send(target.#snapshot(record.id, record.targetPath));
                return changed ? changed.then(receive) : receive();
            });
        }
        if (message.fired) throw new Error('Fired events are outside the PageStore contract');
        if (!['del','ins','upd','upd_value','upd_attrs'].includes(message.evt)) throw new TypeError('Unsupported datachange event');
        if (message.evt !== 'del' && !mapping(message.attr)) throw new TypeError('Change attributes must be a mapping');
        if (path) apply(this.data, path, message, binderId);
        else {
            this.#rootOrigin = binderId;
            try { this.data.replace(message.value); }
            finally { this.#rootOrigin = null; }
        }
    }

    #receive(event) {
        if (event.reason === 'autocreate' || event.pathlist?.[0] !== DATA_ROOT) return;
        if (event.node === this.data.parentNode) event = {...event, reason:this.#rootOrigin};
        this.#changes.push(...deltas(event, event.pathlist.slice(1)));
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
            if (!base || path === base || path.startsWith(base + '.')) {
                Object.assign(message, {path:base ? path.slice(base.length + 1) : path, evt:event.evt, index:event.ind ?? null, value, attr});
            } else {
                if (event.evt === 'upd_attrs') continue;
                const child = event.evt !== 'del' && value instanceof Bag ? value.getNode(path ? base.slice(path.length + 1) : base) : null;
                Object.assign(message, {path:'', evt:child ? 'upd_value' : 'del', index:null,
                    value:child?.value ?? null, attr:{...child?.attr}});
            }
            registration.send(toTytx(message));
        }
    }

    publish(topic, payload = {}, options = {}) {
        return this.#external(() => this.#publish(topic, payload, options));
    }

    #publish(topic, payload, {metadata = null, pageId = null}) {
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
        for (const waiter of this.#waiting.splice(0)) waiter.reject(new Error('PageStore is closed'));
        this._publishToPage = this._sourceBuilder = this._sharedStore = null;
        this.#recipe.close();
        this.data.parent.unsubscribe('page-store', {any:true});
        this.#subscribers.clear();
        this.#changes.length = 0;
    }
}
