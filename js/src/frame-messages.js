import {toTytx, fromTytx} from '@genrojs/tytx';
import {SourceBagNode, sourceTarget} from '@genrojs/builders';
import {assertTransportData} from './references.js';
import {invokeHook} from './binding/hooks.js';
import {randomId} from './random-id.js';
import {EXT_DATA_CHANGE, DataSubscriptions} from './data-subscriptions.js';
import {HostedToolbar} from './hosted-toolbar.js';

const TYPE = 'gramlot:message';

/** One Gramlot family registry and protocol for publications and server traffic. */
export class FrameMessages {
    #app; #window; #document;
    #session = randomId();
    #peers = new Map();
    #channels = new Map();
    #closed = false;
    // The browser windows that `openWindow` opened: window → the Source node of the iframe of the page.
    #windows = new WeakMap();
    #listener; #load; #hide; #show; #watch; #subscriptions; #hostedToolbar;

    #embedded;
    constructor(app, document, embedded = false) {
        this.#embedded = embedded;
        this.#app = app;
        this.#document = document;
        this.#window = document.defaultView;
        this.#listener = event => this.#receive(event);
        this.#load = event => {
            if (event.target?.localName !== 'iframe') return;
            const peer = this.#child(event.target);
            if (!peer) return;
            // Navigation preserves WindowProxy. The old close may be lost or arrive
            // after src has changed. Keep a new session that already greeted us.
            const previous = this.#peers.get(peer.window);
            if (previous && (previous.origin !== peer.origin ||
                previous.document !== event.target.contentDocument)) this.#forget(peer.window);
            this.#hello(peer);
        };
        this.#hide = event => { if (!event.persisted) this.#app.dispose({beacon: true}); };
        this.#show = () => this.ready();
        this.#window.addEventListener('pagehide', this.#hide);
        if (!embedded) {
            this.#window.addEventListener('message', this.#listener);
            this.#window.addEventListener('pageshow', this.#show);
            document.addEventListener('load', this.#load, true);
        }
        this.#subscriptions = new DataSubscriptions(app, this);
        this.#hostedToolbar = new HostedToolbar(app, this);
    }

    #watchFamily() {
        if (this.#watch !== undefined) return;
        // Unload messages can be lost when a browser destroys a browsing context.
        this.#watch = this.#window.setInterval(() => {
            if (this.parent?.window.closed) { this.#shutdown(); return; }
            for (const peer of this.children) {
                if (peer.window.closed) this.#forget(peer.window);
                else if (peer.node && !this.#child(this.#app.dom.getDomNode(peer.node))) {
                    this.#forget(peer.window, true);
                }
            }
        }, 500);
    }

    get parent() {
        const iframe = this.#window.parent !== this.#window;
        const window = iframe ? this.#window.parent : this.#window.opener;
        return window ? {window, parent: true, kind: iframe ? 'iframe' : 'popup',
            origin: this.#origin(this.#document.referrer || this.#document.baseURI)} : null;
    }
    /** Internal snapshot of direct Gramlot children, excluding unrelated windows. */
    get children() { return [...this.#peers.values()].filter(peer => !peer.parent); }
    isConnected(window) { return !this.#closed && this.#peers.has(window); }
    /** Internal snapshot of the connected pages of the family: the parent page and the child pages. */
    get connections() { return [...this.#peers.values()]; }
    /** The origin of this page, as the origin of a peer. */
    get origin() { return this.#origin(this.#document.baseURI); }
    /** The subscriptions of this page to the Data of the other pages (`dataSubscriber`). */
    get subscriptions() { return this.#subscriptions; }
    /** The toolbar that this page shares with its parent page or with the pages in its iframes. */
    get hostedToolbar() { return this.#hostedToolbar; }
    /** The iframe element that `target` names: the id of the element or its Source node. */
    frameElement(target) {
        const node = sourceTarget(target);
        return typeof target === 'string'
            ? this.#document.getElementById(target)
            : node instanceof SourceBagNode ? this.#app.dom.getDomNode(node) : null;
    }

    /**
     * Open the page of the iframe `frame` in a browser window. The window is a child page of this page:
     * it receives the paths of `publish_paths` and `copy_paths` of the iframe.
     */
    openWindow(frame, features) {
        const window = this.#window.open(frame.src, '_blank', features);
        const node = this.#app.dom.getBaseSourceNode(frame);
        if (window && node?.nodeTag === 'iframe') this.#windows.set(window, node);
        return window;
    }

    connect() {
        if (this.#embedded) return;
        if (this.parent) { this.#watchFamily(); this.#hello(this.parent); }
        for (const frame of this.#document.getElementsByTagName('iframe')) {
            const child = this.#child(frame);
            if (child) this.#hello(child);
        }
    }
    ready() {
        if (this.#closed) return;
        this.connect();
        for (const peer of this.#peers.values()) {
            this.#announce(peer);
            this.#started(peer);
        }
        // This page is started: register its `dataSubscriber` paths in the pages that are ready.
        this.#subscriptions.sync();
        this.#hostedToolbar.sync();
    }

    /**
     * Send the publication to all the child pages that are ready. Each child page delivers it to its
     * subscribers and sends it to its own child pages. This page does not deliver it to its subscribers.
     */
    broadcast(topic, payload) {
        if (this.#closed || this.#app.state !== 'started') return;
        this.publishTo(this.children.filter(peer => peer.ready), topic, payload, {all: true});
    }
    /**
     * Send the publication to each connection of `peers`. `flags` go beside the payload: `all` sends the
     * publication to all the pages below; `copy` has the paths where a page writes an `ext_data_change` record.
     */
    publishTo(peers, topic, payload, flags = {}) {
        if (!peers.length) return;
        assertTransportData(payload);
        const wire = toTytx({topic, payload, ...flags});
        for (const peer of peers) this.#send(peer, {kind: 'message', recipient: peer.session, channel: 'publish', wire});
    }

    registerChannel(name, handler, state) {
        if (this.#closed || name === 'publish' || this.#channels.has(name)) throw new Error('Invalid family channel');
        this.#channels.set(name, {handler, state});
        for (const peer of this.#peers.values()) handler.changed(peer);
    }
    setChannelState(name, state) {
        this.#channels.get(name).state = state;
        for (const peer of this.#peers.values()) this.#announce(peer);
    }
    unregisterChannel(name) {
        this.#channels.delete(name);
        // Disposal sends a family close next; do not announce transient channel loss.
        if (this.#app.state === 'disposed') return;
        for (const peer of this.#peers.values()) this.#announce(peer);
    }
    /** Every consumer sends data through this typed envelope. */
    send(window, channel, payload) {
        const peer = this.#peers.get(window);
        if (this.#closed || !peer) throw new Error('Destination page is not connected');
        assertTransportData(payload);
        this.#send(peer, {kind: 'message', recipient: peer.session, channel, wire: toTytx(payload)});
    }

    /** Preflight before local dispatch; publications require a started destination. */
    prepare(descriptor, payload) {
        const peers = [];
        if (descriptor.parent) {
            if (!this.parent) throw new Error('This page has no parent frame or opener');
            peers.push(this.parent);
        }
        if (descriptor.iframe !== undefined && descriptor.iframe !== '*') {
            const child = this.#child(this.frameElement(descriptor.iframe));
            if (!child) throw new Error('iframe destination must be an active Gramlot iframe ID or Source reference');
            peers.push(child);
        }
        if (descriptor.pageId !== undefined) {
            const child = this.children.find(peer => peer.pageId === descriptor.pageId);
            if (!child) throw new Error('pageId destination must be a registered direct Gramlot child');
            peers.push(child);
        }
        const destinations = peers.map(peer => {
            const connection = this.#peers.get(peer.window);
            if (!connection?.ready || connection.origin !== peer.origin) throw new Error('Destination page is not ready');
            return {...peer, session: connection.session};
        });
        assertTransportData(payload);
        const wire = toTytx({topic: descriptor.topic, payload});
        return () => {
            if (this.#closed) return;
            for (const peer of destinations) {
                const current = this.#peer(peer.window);
                if (!current || current.origin !== peer.origin || this.#peers.get(peer.window)?.session !== peer.session) {
                    throw new Error('Destination page disconnected before publication');
                }
                this.#send(peer, {kind: 'message', recipient: peer.session, channel: 'publish', wire});
            }
            if (descriptor.iframe === '*') this.broadcast(descriptor.topic, payload);
        };
    }

    dispose() {
        if (this.#closed) return;
        // Let consumers detach routes while the parent link still exists.
        for (const peer of this.children) this.#forget(peer.window, true);
        const parent = this.parent;
        if (parent && this.#peers.has(parent.window)) {
            this.#send(this.#peers.get(parent.window), {kind: 'close'});
            this.#forget(parent.window);
        }
        this.#closed = true;
        this.#subscriptions.dispose();
        this.#hostedToolbar.dispose();
        this.#channels.clear();
        this.#window.removeEventListener('message', this.#listener);
        this.#window.removeEventListener('pagehide', this.#hide);
        this.#window.removeEventListener('pageshow', this.#show);
        this.#window.clearInterval(this.#watch);
        this.#document.removeEventListener('load', this.#load, true);
    }
    #shutdown() {
        this.#app.dispose({beacon: true});
        if (this.#window.parent === this.#window && this.#window.opener) this.#window.close();
    }
    #forget(window, terminate = false) {
        const peer = this.#peers.get(window);
        if (!peer) return;
        if (terminate) this.#send(peer, {kind: 'close'});
        this.#peers.delete(window);
        peer.release?.();
        for (const {handler} of this.#channels.values()) handler.disconnected(peer);
        if (terminate && peer.kind === 'popup' && !peer.parent) window.close();
    }
    #remember(peer, message) {
        const old = this.#peers.get(peer.window);
        const fresh = old?.session !== message.session;
        if (fresh) this.#forget(peer.window);
        const connection = fresh ? {...peer, session: message.session} : old;
        // `known`: the other page named the session of this page, so it accepts the messages of this page.
        Object.assign(connection, {ready: message.ready === true, pageId: message.pageId, channels: message.channels,
            known: connection.known === true || message.recipient === this.#session});
        this.#peers.set(peer.window, connection);
        this.#watchFamily();
        if (fresh && peer.node) connection.release = this.#app.src.binding.bindingFor(peer.node).track(() => {
            this.#forget(peer.window, true);
        });
        for (const {handler} of this.#channels.values()) handler.changed(connection);
        return fresh;
    }
    // Announce first so a command sent by the hook follows the parent's handshake.
    #started(connection) {
        if (connection.kind !== 'iframe' || connection.parent || !connection.ready || connection.started
            || this.#app.state !== 'started') return;
        connection.started = true;
        const handler = connection.node.getAttr('onStarted');
        if (handler) invokeHook(this.#app.src.binding, connection.node, 'onStarted', handler, {pageId: connection.pageId});
    }
    #receive(event) {
        if (this.#closed || event.data?.type !== TYPE) return;
        const peer = this.#peer(event.source);
        if (!peer || event.origin !== peer.origin) return;
        const message = event.data;
        if (typeof message.session !== 'string' || !message.session) return;
        if (message.kind === 'hello' || message.kind === 'ready') {
            if (message.kind === 'ready' && message.recipient !== this.#session) return;
            if (!message.channels || typeof message.channels !== 'object' || Array.isArray(message.channels)) return;
            const fresh = this.#remember(peer, message);
            const connection = this.#peers.get(peer.window);
            if (message.kind === 'hello' || fresh) this.#announce(connection);
            this.#started(connection);
            return;
        }
        const connection = this.#peers.get(peer.window);
        if (!connection || connection.session !== message.session || message.recipient !== this.#session) return;
        if (message.kind === 'close') {
            if (peer.parent) this.#shutdown();
            else this.#forget(peer.window);
        } else if (message.kind === 'message' && typeof message.wire === 'string') {
            const payload = fromTytx(message.wire);
            if (message.channel === 'publish') {
                if (this.#app.state !== 'started' || !connection.ready) return;
                if (typeof payload.topic !== 'string' || !payload.topic) return;
                // A change of the Data of the other page is in the Data of this page before the subscribers run.
                if (payload.topic === EXT_DATA_CHANGE) {
                    this.#subscriptions.received(connection, payload.payload, payload.copy);
                }
                this.#app._subscriptions.publish(payload.topic, payload.payload, {pageId: connection.pageId});
                // A publication for all the pages below goes on to the child pages of this page.
                if (payload.all === true && peer.parent && this.#app.state === 'started') {
                    this.broadcast(payload.topic, payload.payload);
                }
            } else this.#channels.get(message.channel)?.handler.receive(connection, payload);
        }
    }
    #state() {
        return {pageId: this.#app.pageId, ready: this.#app.state === 'started',
            channels: Object.fromEntries([...this.#channels].map(([name, channel]) => [name, channel.state]))};
    }
    #hello(peer) { this.#send(peer, {kind: 'hello', ...this.#state()}); }
    #announce(peer) { this.#send(peer, {kind: 'ready', recipient: peer.session, ...this.#state()}); }
    #send(peer, message) {
        peer.window.postMessage({type: TYPE, session: this.#session, recipient: peer.session, ...message},
            peer.origin === 'null' ? '*' : peer.origin);
    }
    #child(frame) {
        if (frame?.localName !== 'iframe' || !frame.isConnected || !frame.contentWindow) return null;
        const node = this.#app.dom.getBaseSourceNode(frame);
        if (node?.nodeTag !== 'iframe' || !this.#app.src.binding.bindingFor(node) || this.#app.dom.getDomNode(node) !== frame) return null;
        const sandbox = frame.getAttribute('sandbox');
        const opaque = sandbox !== null && !sandbox.split(/\s+/).includes('allow-same-origin');
        const origin = opaque ? 'null' : this.#origin(frame.hasAttribute('srcdoc')
            ? this.#document.baseURI : frame.getAttribute('src') || this.#document.baseURI);
        return {window: frame.contentWindow, document: frame.contentDocument, origin, node, parent: false, kind: 'iframe'};
    }
    #origin(address) {
        const url = new URL(address, this.#document.baseURI);
        return url.protocol === 'file:' ? 'null' : url.origin;
    }
    #peer(window) {
        const parent = this.parent;
        if (parent?.window === window) return parent;
        for (const frame of this.#document.getElementsByTagName('iframe')) {
            const child = this.#child(frame);
            if (child?.window === window) return child;
        }
        // Only an actual same-origin opener relationship can enroll a popup.
        try {
            if (window && window !== this.#window && window.opener === this.#window
                && window.location.origin === this.#window.location.origin) {
                return {window, origin: this.#origin(this.#document.baseURI), parent: false, kind: 'popup',
                    frame: this.#windows.get(window) ?? null};
            }
        } catch { /* Cross-origin windows cannot enroll as popups. */ }
        return null;
    }
}
