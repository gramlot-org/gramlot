/** The topic of the publication that carries one change of the Data of another page. */
export const EXT_DATA_CHANGE = 'ext_data_change';
/** The Data branch of the settings of a page. */
export const SETTINGS = '_gramlot.settings';

// The family channel on which a page registers the Data paths that it wants from another page.
const CHANNEL = 'dataSubscriber';
// The reason of a write that comes from another page; the session of that page follows it.
const REMOTE = 'gramlot-ext-data-change';
// The same rule as the server path of `dataBinder`.
const LITERAL_PATH = /^[^.?#\[\]!:]+(?:\.[^.?#\[\]!:]+)*$/;

/**
 * The subscriptions of one page to the Data of the other pages of its family (`dataSubscriber`).
 *
 * A subscription names a Data path of another page (`remotePath`) and a Data path of this page (`localPath`).
 * This page registers `remotePath` in the other page with the message `{op: 'subscribe', path}` on the family
 * channel `dataSubscriber`. The other page then sends the current value of the path, and each change at or
 * below it, as the publication `ext_data_change`. The record is `{path, evt, value, attr, index}`, the change
 * record of `DataBinder`. `path` is the path in the page that sends the record.
 *
 * This page writes each record in `localPath` before its subscribers of `ext_data_change` receive it. A
 * subscriber reads the page that sent the record in `metadata.pageId`.
 *
 * Each page has one subscription that it did not declare: `_gramlot.settings` of its parent page goes to its
 * own `_gramlot.settings`.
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
        this.subscribe({localPath: SETTINGS, remotePath: SETTINGS, parent: true});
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
        if (this.#app.state !== 'started' || !peer.ready || !peer.known || !peer.channels?.[CHANNEL]) return;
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
        for (const path of [...this.#served.keys()]) this.#release(peer.window, path);
    }

    /** Family channel: the page `peer` registers or removes one path of the Data of this page. */
    receive(peer, message) {
        if (typeof message.path !== 'string' || !LITERAL_PATH.test(message.path)) {
            throw new TypeError('dataSubscriber requires a literal remote path');
        }
        if (message.op === 'subscribe') this.#serve(peer, message.path);
        else if (message.op === 'unsubscribe') this.#release(peer.window, message.path);
        else throw new Error('Unknown dataSubscriber message');
    }

    /** The page `peer` sent `record` as `ext_data_change`: write it in the local path of each subscription. */
    received(peer, record) {
        if (typeof record?.path !== 'string') throw new TypeError('ext_data_change requires a record with a path');
        const {data} = this.#app;
        for (const {localPath, remotePath, ...target} of [...this.#subscriptions]) {
            if (!this.#matches(target, peer)) continue;
            if (record.path !== remotePath && !record.path.startsWith(remotePath + '.')) continue;
            const path = localPath + record.path.slice(remotePath.length);
            const reason = REMOTE + ':' + peer.session;
            if (record.evt === 'del') data.popNode(path, reason);
            else if (record.evt === 'upd_attrs') data.getNode(path).setAttr(record.attr, reason, false, false);
            else data.setItem(path, record.value, record.attr, record.index ?? '>', false, false, reason);
        }
    }

    dispose() {
        this.#subscriptions.clear();
        this.#registered.clear();
        for (const {registration} of this.#served.values()) registration.close();
        this.#served.clear();
    }

    /** True when the subscription names the page `peer`. */
    #matches({parent, iframe, pageId}, peer) {
        if (peer.parent) return parent;
        if (iframe === '*' || (pageId !== undefined && peer.pageId === pageId)) return true;
        return iframe !== undefined && peer.node != null
            && this.#frames.frameElement(iframe) === this.#app.dom.getDomNode(peer.node);
    }

    /** Send to the page `peer` the current value of `path`, then each change at or below it. */
    #serve(peer, path) {
        if (peer.origin !== this.#frames.origin) {
            throw new Error('dataSubscriber requires a page of the same origin');
        }
        let served = this.#served.get(path);
        if (!served) {
            served = {peers: new Set(), registration: this.#app.src.binding.router.register({path, subtree: true,
                recipient: {receive: change => this.#changed(path, change)}})};
            this.#served.set(path, served);
        }
        served.peers.add(peer.window);
        const node = this.#app.data.getNode(path);
        if (node) this.#publish([peer.window], {path, evt: 'upd_value', value: node.value ?? null, attr: {...node.attr}, index: null});
    }

    #release(window, path) {
        const served = this.#served.get(path);
        if (!served?.peers.delete(window) || served.peers.size) return;
        served.registration.close();
        this.#served.delete(path);
    }

    /** One change at or below the served `path`: send its record (as `DataBinder.receive`). */
    #changed(path, change) {
        const ancestor = change.level === 'container';
        const node = ancestor ? this.#app.data.getNode(path) : change.node;
        // A change that came from a page does not go back to that page.
        const peers = [...this.#served.get(path).peers].filter(window =>
            change.reason !== REMOTE + ':' + this.#frames.connections.find(peer => peer.window === window)?.session);
        this.#publish(peers, {
            path: ancestor ? path : change.path,
            evt: ancestor ? (node ? 'upd_value' : 'del') : change.evt,
            value: node?.value ?? null, attr: {...node?.attr},
            index: change.index ?? null,
        });
    }

    #publish(windows, record) {
        const peers = this.#frames.connections.filter(peer => peer.ready && windows.includes(peer.window));
        this.#frames.publishTo(peers, EXT_DATA_CHANGE, record);
    }
}
