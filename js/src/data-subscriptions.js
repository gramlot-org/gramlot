import {Bag} from '@genrojs/bag';

/** The topic of the publication that carries one change of the Data of another page. */
export const EXT_DATA_CHANGE = 'ext_data_change';

// The family channel on which a page registers the Data paths that it wants from another page.
const CHANNEL = 'dataSubscriber';
// The reason of a write that comes from another page; the session of that page follows it.
const EXT_REASON = 'gramlot-ext-data-change';
// The same rule as the server path of `dataBinder`.
const LITERAL_PATH = /^[^.?#\[\]!:]+(?:\.[^.?#\[\]!:]+)*$/;

/**
 * The Data that the pages of one family send to each other.
 *
 * A page sends the current value of one of its Data paths, and each change at or below it, as the
 * publication `ext_data_change`. The record is `{path, evt, value, attr, index}`, the change record of
 * `DataBinder`. `path` is the path in the page that sends the record. A subscriber of `ext_data_change` reads
 * the page that sent the record in `metadata.pageId`.
 *
 * A page sends a path to another page in three cases:
 * - The other page has an element `dataSubscriber` for the path. It registers the path with the message
 *   `{op: 'subscribe', path, request}` on the family channel `dataSubscriber`, and writes each record in the
 *   destination path of the element.
 * - The page wrote the path in `publish_paths` of the iframe of the other page. The other page writes nothing.
 * - The page wrote the path in `copy_paths` of the iframe of the other page. The other page writes each
 *   record at the same path of its Data.
 *
 * The page answers each `subscribe` message with the message `{op: 'value', request, record}` on the family
 * channel. `record` is the current value of the path, or null when the path has no value. The answer goes only
 * to the `dataSubscriber` elements that the request asked for: an element that received its value before
 * keeps its local changes. One request is sent for the new elements of a path at each registration, so each
 * new element receives its own current value, whatever the number of requests pending on the path.
 *
 * One change gives one record for each page, also when the page receives more than one path that contains
 * the change. The record then has the path of the outermost of these paths, or the path of the change below
 * it. The page that receives it writes the part of each `dataSubscriber` and of each `copy_paths` path.
 *
 * A page writes the records before its subscribers of `ext_data_change` receive them.
 */
/** A copy of a Bag value: one record can reach more than one destination path, and each destination holds its
 * own Bag. Other values are returned as they are. */
function copied(value) {
    return value instanceof Bag ? value.deepcopy() : value;
}

export class DataSubscriptions {
    #app; #frames;
    #subscriptions = new Set();
    #registered = new Map();
    /** For each connected window, the subscriptions that already asked its current value. */
    #delivered = new Map();
    /** For each connected window, the requests that wait for an answer: request number -> the subscriptions
     * that the request asks the current value for. */
    #awaiting = new Map();
    /** The number of the last `subscribe` request. */
    #request = 0;
    #served = new Map();

    constructor(app, frames) {
        this.#app = app;
        this.#frames = frames;
        frames.registerChannel(CHANNEL, this, true);
    }

    /**
     * Write in `destinationPath` the changes of the Data path `extPath` of other pages: the parent page
     * (`parent`), one child page (`iframe`: the id or the Source node of its iframe; `pageId`), or all the
     * child pages (`iframe: '*'`). Returns the function that stops the subscription.
     */
    subscribe({destinationPath, extPath, parent = false, iframe, pageId}) {
        if (typeof destinationPath !== 'string' || !destinationPath || destinationPath.includes('?')) {
            throw new TypeError('dataSubscriber requires a nonempty destination Data path');
        }
        if (typeof extPath !== 'string' || !LITERAL_PATH.test(extPath)) {
            throw new TypeError('dataSubscriber requires a literal ext path');
        }
        if (typeof parent !== 'boolean') throw new TypeError('parent must be boolean');
        if (pageId !== undefined && (typeof pageId !== 'string' || !pageId)) throw new TypeError('pageId must be a nonempty string');
        if (!parent && iframe === undefined && pageId === undefined) {
            throw new Error('dataSubscriber requires parent, iframe or pageId');
        }
        const subscription = {destinationPath, extPath, parent, iframe, pageId};
        this.#subscriptions.add(subscription);
        this.sync();
        return () => {
            if (this.#subscriptions.delete(subscription)) this.sync();
        };
    }

    /** Register in each connected page the paths that this page wants from it, and remove the other paths. */
    sync() {
        for (const peer of this.#frames.connections) this.changed(peer);
    }

    /** Family channel: the state of the page `peer` changed. */
    changed(peer) {
        if (this.#app.state !== 'started' || !peer.ready || !peer.known) return;
        this.#declare(peer);
        if (!peer.channels?.[CHANNEL]) return;
        const wanted = new Set(), matching = new Set(), fresh = new Map();
        const delivered = this.#delivered.get(peer.window) ?? new Set();
        for (const subscription of this.#subscriptions) {
            if (!this.#matches(subscription, peer)) continue;
            wanted.add(subscription.extPath);
            matching.add(subscription);
            if (delivered.has(subscription)) continue;
            if (!fresh.has(subscription.extPath)) fresh.set(subscription.extPath, new Set());
            fresh.get(subscription.extPath).add(subscription);
        }
        const registered = this.#registered.get(peer.window) ?? new Set();
        const awaiting = this.#awaiting.get(peer.window) ?? new Map();
        // Each new subscription asks the current value with its own request (GC-097 §175: an element made after
        // the connection receives the current value too). The answer goes to the subscriptions of the request only.
        for (const path of wanted) {
            if (registered.has(path) && !fresh.has(path)) continue;
            const request = ++this.#request;
            awaiting.set(request, fresh.get(path) ?? new Set());
            this.#frames.send(peer.window, CHANNEL, {op: 'subscribe', path, request});
        }
        for (const path of registered) {
            if (!wanted.has(path)) this.#frames.send(peer.window, CHANNEL, {op: 'unsubscribe', path});
        }
        if (wanted.size) {
            this.#registered.set(peer.window, wanted);
            this.#delivered.set(peer.window, matching);
            this.#awaiting.set(peer.window, awaiting);
        } else {
            this.#registered.delete(peer.window);
            this.#delivered.delete(peer.window);
            this.#awaiting.delete(peer.window);
        }
    }

    /** Family channel: the page `peer` is no longer connected. */
    disconnected(peer) {
        this.#registered.delete(peer.window);
        this.#delivered.delete(peer.window);
        this.#awaiting.delete(peer.window);
        for (const [path, served] of [...this.#served]) {
            served.peers.delete(peer.window);
            this.#close(path);
        }
    }

    /**
     * Family channel: the page `peer` registers or removes one path of the Data of this page, or sends the
     * current value of a path that this page registered.
     */
    receive(peer, message) {
        if (message.op === 'value') {
            const record = message.record;
            if (record !== null && typeof record?.path !== 'string') {
                throw new TypeError('dataSubscriber value requires a record with a path, or null');
            }
            const awaiting = this.#awaiting.get(peer.window);
            const subscriptions = awaiting?.get(message.request);
            if (!subscriptions) return;
            awaiting.delete(message.request);
            if (record === null) return;
            for (const subscription of subscriptions) {
                const {destinationPath, extPath, ...target} = subscription;
                if (extPath !== record.path || !this.#subscriptions.has(subscription) || !this.#matches(target, peer)) continue;
                this.#apply(peer, record, extPath, destinationPath);
            }
            return;
        }
        if (typeof message.path !== 'string' || !LITERAL_PATH.test(message.path)) {
            throw new TypeError('dataSubscriber requires a literal ext path');
        }
        if (message.op === 'subscribe') {
            if (peer.origin !== this.#frames.origin) throw new Error('dataSubscriber requires a page of the same origin');
            this.#serve(peer, message.path, 'requested');
            // The current value goes to the `dataSubscriber` elements of the request only.
            this.#frames.send(peer.window, CHANNEL, {op: 'value', request: message.request, record: this.#record(message.path)});
        } else if (message.op === 'unsubscribe') {
            const target = this.#served.get(message.path)?.peers.get(peer.window);
            if (!target) return;
            target.requested = false;
            if (!target.declared) this.#served.get(message.path).peers.delete(peer.window);
            this.#close(message.path);
        } else throw new Error('Unknown dataSubscriber message');
    }

    /**
     * The page `peer` sent `record` as `ext_data_change`: write it in the destination path of each subscription.
     * `copy` has the paths that the parent page wrote in `copy_paths`: write the record at the same paths too.
     */
    received(peer, record, copy = []) {
        if (typeof record?.path !== 'string') throw new TypeError('ext_data_change requires a record with a path');
        for (const {destinationPath, extPath, ...target} of [...this.#subscriptions]) {
            if (this.#matches(target, peer)) this.#apply(peer, record, extPath, destinationPath);
        }
        if (!Array.isArray(copy)) throw new TypeError('ext_data_change requires copy as a list of paths');
        if (!copy.length) return;
        if (!peer.parent || peer.origin !== this.#frames.origin || copy.some(path => !LITERAL_PATH.test(path))) {
            throw new Error('copy_paths requires a parent page of the same origin');
        }
        for (const path of copy) this.#apply(peer, record, path, path);
    }

    dispose() {
        this.#subscriptions.clear();
        this.#registered.clear();
        this.#delivered.clear();
        this.#awaiting.clear();
        for (const {registration} of this.#served.values()) registration.close();
        this.#served.clear();
    }

    /**
     * Write in `destinationPath` the part of `record` that is at or below `extPath` (as `DataBinder.apply`).
     * A record of a path above `extPath` has the whole branch: its node at `extPath` is the part.
     */
    #apply(peer, record, extPath, destinationPath) {
        const {data} = this.#app;
        const reason = EXT_REASON + ':' + peer.session;
        if (record.path === extPath || record.path.startsWith(extPath + '.')) {
            const path = destinationPath + record.path.slice(extPath.length);
            if (record.evt === 'del') data.popNode(path, reason);
            else if (record.evt === 'upd_attrs') data.getNode(path).setAttr(record.attr, reason, false, false);
            else data.setItem(path, copied(record.value), record.attr, record.index ?? '>', false, false, reason);
        } else if (extPath.startsWith(record.path + '.') && record.evt !== 'upd_attrs') {
            const node = record.evt !== 'del' && record.value instanceof Bag
                ? record.value.getNode(extPath.slice(record.path.length + 1)) : null;
            if (node) data.setItem(destinationPath, copied(node.value), {...node.attr}, '>', false, false, reason);
            else if (data.getNode(destinationPath)) data.popNode(destinationPath, reason);
        }
    }

    /** True when the subscription names the page `peer`. */
    #matches({parent, iframe, pageId}, peer) {
        if (peer.parent) return parent;
        if (iframe === '*' || (pageId !== undefined && peer.pageId === pageId)) return true;
        return iframe !== undefined && peer.node != null
            && this.#frames.frameElement(iframe) === this.#app.dom.getDomNode(peer.node);
    }

    /**
     * Send to a child page the paths that this page wrote in `publish_paths` and `copy_paths` of an iframe:
     * the iframe of the page, or the iframe of the page that a browser window shows (`FrameMessages.openWindow`).
     */
    #declare(peer) {
        const node = peer.node ?? peer.frame;
        if (peer.parent || node == null) return;
        const fresh = [];
        for (const [attribute, copy] of [['publish_paths', false], ['copy_paths', true]]) {
            const value = node.getAttr(attribute);
            if (value == null) continue;
            if (typeof value !== 'string') throw new TypeError(`${attribute} requires Data paths separated by commas`);
            for (const path of value.split(',').map(path => path.trim())) {
                if (!LITERAL_PATH.test(path)) throw new TypeError(`${attribute} requires literal Data paths`);
                if (this.#served.get(path)?.peers.get(peer.window)?.declared) continue;
                if (this.#serve(peer, path, 'declared', copy)) fresh.push(path);
            }
        }
        // One record for each outermost new path: it has the value of the paths below it.
        for (const path of fresh) if (!this.#outer(peer.window, path)) this.#current(peer, path);
    }

    /**
     * Send to the page `peer` each change at or below `path`. `source` says why: the page asked
     * (`requested`) or this page wrote the path on the iframe (`declared`). Returns true when the page did
     * not receive `path` before: neither `path` nor a path above it.
     */
    #serve(peer, path, source, copy = false) {
        const fresh = !this.#served.get(path)?.peers.has(peer.window) && !this.#outer(peer.window, path);
        let served = this.#served.get(path);
        if (!served) {
            served = {peers: new Map(), registration: this.#app.src.binding.router.register({path, subtree: true,
                recipient: {receive: change => this.#changed(path, change)}})};
            this.#served.set(path, served);
        }
        const target = served.peers.get(peer.window) ?? {requested: false, declared: false, copy: false};
        target[source] = true;
        target.copy ||= copy;
        served.peers.set(peer.window, target);
        return fresh;
    }

    /** The record of the current value of `path`, or null when the path has no value. */
    #record(path) {
        const node = this.#app.data.getNode(path);
        return node ? {path, evt: 'upd_value', value: node.value ?? null, attr: {...node.attr}, index: null} : null;
    }

    /** Send to the page `peer` the current value of `path`, when the path has a value. */
    #current(peer, path) {
        const record = this.#record(path);
        if (record) this.#publish([peer.window], record);
    }

    /** True when the page of `window` receives a path above `path`. */
    #outer(window, path) {
        for (const [other, served] of this.#served) {
            if (path.startsWith(other + '.') && served.peers.has(window)) return true;
        }
        return false;
    }

    /** Stop the service of `path` when no page receives it. */
    #close(path) {
        const served = this.#served.get(path);
        if (!served || served.peers.size) return;
        served.registration.close();
        this.#served.delete(path);
    }

    /** One change at or below the served `path`: send its record (as `DataBinder.receive`). */
    #changed(path, change) {
        const ancestor = change.level === 'container';
        const node = ancestor ? this.#app.data.getNode(path) : change.node;
        // A page that receives a path above `path` gets the record of that path: one record for one change.
        const windows = [...this.#served.get(path).peers.keys()].filter(window => !this.#outer(window, path));
        this.#publish(windows, {
            path: ancestor ? path : change.path,
            evt: ancestor ? (node ? 'upd_value' : 'del') : change.evt,
            value: node?.value ?? null, attr: {...node?.attr},
            index: change.index ?? null,
        }, change.reason);
    }

    /**
     * Send `record` to the pages of `windows`, with the `copy_paths` paths of each page that are at, above
     * or below the path of the record. A change that came from a page does not go back to that page.
     */
    #publish(windows, record, reason) {
        for (const peer of this.#frames.connections) {
            if (!peer.ready || !windows.includes(peer.window) || reason === EXT_REASON + ':' + peer.session) continue;
            const copy = [];
            for (const [path, served] of this.#served) {
                if (served.peers.get(peer.window)?.copy && (path === record.path
                    || record.path.startsWith(path + '.') || path.startsWith(record.path + '.'))) copy.push(path);
            }
            this.#frames.publishTo([peer], EXT_DATA_CHANGE, record, copy.length ? {copy} : {});
        }
    }
}
