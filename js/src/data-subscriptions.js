/** The topic of the publication that carries one change of the Data of another page. */
export const EXT_DATA_CHANGE = 'ext_data_change';

// The family channel on which a page registers the Data paths that it wants from another page.
const CHANNEL = 'dataSubscriber';
// The reason of a write that comes from another page; the session of that page follows it.
const REMOTE = 'gramlot-ext-data-change';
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
 *   `{op: 'subscribe', path}` on the family channel `dataSubscriber`, and writes each record in the local
 *   path of the element.
 * - The page wrote the path in `publish_paths` of the iframe of the other page. The other page writes nothing.
 * - The page wrote the path in `copy_paths` of the iframe of the other page. The other page writes each
 *   record at the same path of its Data.
 *
 * A page writes the records before its subscribers of `ext_data_change` receive them.
 */
export class DataSubscriptions {
    #app; #frames;
    #subscriptions = new Set();
    #registered = new Map();
    #served = new Map();

    constructor(app, frames) {
        this.#app = app;
        this.#frames = frames;
        frames.registerChannel(CHANNEL, this, true);
    }

    /**
     * Write in `localPath` the changes of the Data path `remotePath` of other pages: the parent page
     * (`parent`), one child page (`iframe`: the id or the Source node of its iframe; `pageId`), or all the
     * child pages (`iframe: '*'`). Returns the function that stops the subscription.
     */
    subscribe({localPath, remotePath, parent = false, iframe, pageId}) {
        if (typeof localPath !== 'string' || !localPath || localPath.includes('?')) {
            throw new TypeError('dataSubscriber requires a nonempty local Data path');
        }
        if (typeof remotePath !== 'string' || !LITERAL_PATH.test(remotePath)) {
            throw new TypeError('dataSubscriber requires a literal remote path');
        }
        if (typeof parent !== 'boolean') throw new TypeError('parent must be boolean');
        if (pageId !== undefined && (typeof pageId !== 'string' || !pageId)) throw new TypeError('pageId must be a nonempty string');
        if (!parent && iframe === undefined && pageId === undefined) {
            throw new Error('dataSubscriber requires parent, iframe or pageId');
        }
        const subscription = {localPath, remotePath, parent, iframe, pageId};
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
        const wanted = new Set();
        for (const subscription of this.#subscriptions) {
            if (this.#matches(subscription, peer)) wanted.add(subscription.remotePath);
        }
        const registered = this.#registered.get(peer.window) ?? new Set();
        for (const path of wanted) {
            if (!registered.has(path)) this.#frames.send(peer.window, CHANNEL, {op: 'subscribe', path});
        }
        for (const path of registered) {
            if (!wanted.has(path)) this.#frames.send(peer.window, CHANNEL, {op: 'unsubscribe', path});
        }
        if (wanted.size) this.#registered.set(peer.window, wanted);
        else this.#registered.delete(peer.window);
    }

    /** Family channel: the page `peer` is no longer connected. */
    disconnected(peer) {
        this.#registered.delete(peer.window);
        for (const [path, served] of [...this.#served]) {
            served.peers.delete(peer.window);
            this.#close(path);
        }
    }

    /** Family channel: the page `peer` registers or removes one path of the Data of this page. */
    receive(peer, message) {
        if (typeof message.path !== 'string' || !LITERAL_PATH.test(message.path)) {
            throw new TypeError('dataSubscriber requires a literal remote path');
        }
        if (message.op === 'subscribe') {
            if (peer.origin !== this.#frames.origin) throw new Error('dataSubscriber requires a page of the same origin');
            this.#serve(peer, message.path, 'requested');
        } else if (message.op === 'unsubscribe') {
            const target = this.#served.get(message.path)?.peers.get(peer.window);
            if (!target) return;
            target.requested = false;
            if (!target.declared) this.#served.get(message.path).peers.delete(peer.window);
            this.#close(message.path);
        } else throw new Error('Unknown dataSubscriber message');
    }

    /**
     * The page `peer` sent `record` as `ext_data_change`: write it in the local path of each subscription.
     * With `copy` the parent page wrote the path in `copy_paths`: write the record at the same path too.
     */
    received(peer, record, copy) {
        if (typeof record?.path !== 'string') throw new TypeError('ext_data_change requires a record with a path');
        for (const {localPath, remotePath, ...target} of [...this.#subscriptions]) {
            if (!this.#matches(target, peer)) continue;
            if (record.path !== remotePath && !record.path.startsWith(remotePath + '.')) continue;
            this.#write(peer, localPath + record.path.slice(remotePath.length), record);
        }
        if (!copy) return;
        if (!peer.parent || peer.origin !== this.#frames.origin || !LITERAL_PATH.test(record.path)) {
            throw new Error('copy_paths requires a parent page of the same origin');
        }
        this.#write(peer, record.path, record);
    }

    dispose() {
        this.#subscriptions.clear();
        this.#registered.clear();
        for (const {registration} of this.#served.values()) registration.close();
        this.#served.clear();
    }

    /** Write `record` at `path` of the Data of this page (as `DataBinder.apply`). */
    #write(peer, path, record) {
        const {data} = this.#app;
        const reason = REMOTE + ':' + peer.session;
        if (record.evt === 'del') data.popNode(path, reason);
        else if (record.evt === 'upd_attrs') data.getNode(path).setAttr(record.attr, reason, false, false);
        else data.setItem(path, record.value, record.attr, record.index ?? '>', false, false, reason);
    }

    /** True when the subscription names the page `peer`. */
    #matches({parent, iframe, pageId}, peer) {
        if (peer.parent) return parent;
        if (iframe === '*' || (pageId !== undefined && peer.pageId === pageId)) return true;
        return iframe !== undefined && peer.node != null
            && this.#frames.frameElement(iframe) === this.#app.dom.getDomNode(peer.node);
    }

    /** Send to the page in an iframe the paths that this page wrote in `publish_paths` and `copy_paths` of the iframe. */
    #declare(peer) {
        if (peer.parent || peer.node == null) return;
        for (const [attribute, copy] of [['publish_paths', false], ['copy_paths', true]]) {
            const value = peer.node.getAttr(attribute);
            if (value == null) continue;
            if (typeof value !== 'string') throw new TypeError(`${attribute} requires Data paths separated by commas`);
            for (const path of value.split(',').map(path => path.trim())) {
                if (!LITERAL_PATH.test(path)) throw new TypeError(`${attribute} requires literal Data paths`);
                if (this.#served.get(path)?.peers.get(peer.window)?.declared) continue;
                this.#serve(peer, path, 'declared', copy);
            }
        }
    }

    /**
     * Send to the page `peer` the current value of `path`, then each change at or below it. `source` says
     * why: the page asked (`requested`) or this page wrote the path on the iframe (`declared`).
     */
    #serve(peer, path, source, copy = false) {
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
        const node = this.#app.data.getNode(path);
        if (node) {
            this.#publish(new Map([[peer.window, target]]),
                {path, evt: 'upd_value', value: node.value ?? null, attr: {...node.attr}, index: null});
        }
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
        this.#publish(this.#served.get(path).peers, {
            path: ancestor ? path : change.path,
            evt: ancestor ? (node ? 'upd_value' : 'del') : change.evt,
            value: node?.value ?? null, attr: {...node?.attr},
            index: change.index ?? null,
        }, change.reason);
    }

    /** Send `record` to the pages of `targets`. A change that came from a page does not go back to that page. */
    #publish(targets, record, reason) {
        const peers = this.#frames.connections.filter(peer => peer.ready && targets.has(peer.window)
            && reason !== REMOTE + ':' + peer.session);
        this.#frames.publishTo(peers.filter(peer => !targets.get(peer.window).copy), EXT_DATA_CHANGE, record);
        this.#frames.publishTo(peers.filter(peer => targets.get(peer.window).copy), EXT_DATA_CHANGE, record, {copy: true});
    }
}
