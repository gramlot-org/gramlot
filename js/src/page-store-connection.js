import {fromTytx, toTytx} from '@genrojs/tytx';
import {assertTransportData} from './references.js';
import {randomId} from './random-id.js';
import {RpcError} from './handlers/rpc-handler.js';
import {answerEnvelope, isAnswer, readAnswer} from './documents.js';

/** A logical server channel using the common Gramlot family connection. */
export class PageStoreConnection {
    #notice;
    #restoring = false;
    #preparing = false;
    #waiting = new Set();
    #confirmationPending = false;
    #awaitingResume = false;
    #snapshots = new Set();
    #children = new Set();

    constructor(gramlot, url, document, notice) {
        this.#notice = notice;
        this.gramlot = gramlot;
        this.canReconnect = gramlot.capabilities.includes('pageStoreReconnect');
        this.window = document.defaultView;
        this.frames = gramlot._frames;
        this.binders = new Map();
        this.calls = new Map();
        // Server page routes through registered direct children, not a window registry.
        this.routes = new Map();
        this.error = null;
        this.closed = false;
        this.ready = false;
        this.socket = null;
        this.reconnecting = false;
        this.retryTimer = null;
        this.retryDelay = 250;
        const address = new URL(url, document.baseURI);
        address.protocol = address.protocol === 'https:' ? 'wss:' : 'ws:';
        this.endpoint = address.href;
        this.origin = this.window.location.origin;
        this.parent = this.frames.parent?.window ?? null;
        this.frames.registerChannel('server', {
            changed: peer => this.peerChanged(peer),
            disconnected: peer => {
                if (peer.parent && this.parent) this.fail(new Error('PageStore parent disconnected'));
                else this.forget(peer.window);
            },
            receive: (peer, message) => {
                try { this.receive(peer, message); }
                catch (error) { this.fail(error); }
            },
        }, {endpoint: this.endpoint, ready: false});
        this.address = address;
        if (!this.parent) this.open();
    }

    /** The address of the terminal socket of `session` for this page: `terminal` beside the store route. */
    terminalUrl(session) {
        const address = new URL('terminal', this.endpoint);
        address.searchParams.set('pageId', this.gramlot.pageId);
        address.searchParams.set('session', session);
        return address.href;
    }

    /** Opens this page's own WebSocket: the page is the root of its family channel. */
    open() {
        const address = this.address;
        address.searchParams.set('pageId', this.gramlot.pageId);
        const socket = this.socket = new this.window.WebSocket(address.href);
        socket.addEventListener('open', () => {
            if (this.socket !== socket) return;
            // A disabled mount can accept the transport before declining the application.
            if (this.#awaitingResume) socket.send(toTytx({op:'resume', pageId:this.gramlot.pageId}));
            else this.connected();
        });
        socket.addEventListener('message', event => {
            if (this.socket !== socket) return;
            try {
                if (this.#awaitingResume) {
                    const reply = fromTytx(event.data);
                    if (reply.op !== 'resumed' || reply.pageId !== this.gramlot.pageId) return;
                    this.#awaitingResume = false;
                    this.connected();
                    return;
                }
                this.deliver(event.data);
            }
            catch (error) { this.fail(error); }
        });
        socket.addEventListener('error', () => {
            // A browser connection error also dispatches close, which schedules the retry.
            if (this.socket === socket && !this.canReconnect) this.fail(new Error('PageStore WebSocket failed'));
        });
        socket.addEventListener('close', event => {
            if (this.closed || this.socket !== socket) return;
            const error = new Error('PageStore disconnected (' + event.code + ')');
            if (!this.canReconnect || (!this.ready && !this.reconnecting)) {
                this.fail(error);
                return;
            }
            this.socket = null;
            this.suspend(error);
            this.retryTimer = this.window.setTimeout(() => {
                this.retryTimer = null;
                this.open();
            }, this.retryDelay);
            this.retryDelay = Math.min(this.retryDelay * 2, 10000);
        });
    }

    #prepare() {
        if (this.#preparing || !this.canReconnect) return;
        this.#preparing = true;
        if (!this.parent) {
            if (!this.#restoring) this.#notice.show(true);
            for (const [pageId, route] of this.routes) this.#notify(pageId, route);
        }
        try { this.gramlot.publish('onBeforeSuspend'); }
        catch (error) {
            this.window.console.error('onBeforeSuspend failed', error);
            return;
        }
        this.#confirmationPending = true;
        this.#confirm();
    }

    #notify(pageId, route) {
        this.#waiting.add(pageId);
        this.frames.send(route, 'server', toTytx({op:'prepare_suspend', pageId}));
    }

    #confirm() {
        if (!this.ready || !this.#confirmationPending || this.calls.size || this.#waiting.size) return;
        this.#confirmationPending = false;
        this.send({op:'ready_to_suspend'});
    }

    suspend(error) {
        if (this.reconnecting) return;
        this.ready = false;
        this.reconnecting = true;
        if (!this.#restoring && !this.parent && !this.#preparing) this.#notice.show(true);
        if (!this.parent && this.#preparing) this.#awaitingResume = true;
        this.#waiting.clear();
        this.#confirmationPending = false;
        this.#preparing = false;
        this.#restoring = true;
        this.#snapshots.clear();
        for (const child of this.routes.values()) this.#children.add(child);
        this.routes.clear();
        for (const call of this.calls.values()) call.finish(error);
        for (const binder of this.binders.values()) binder.suspend();
        this.frames.setChannelState('server', {endpoint: this.endpoint, ready: false, reconnecting: true});
    }

    peerChanged(peer) {
        if (this.closed) return;
        if (!peer.parent) {
            const state = peer.channels.server;
            if (this.ready && this.#children.has(peer.window) && state?.ready && !state.restoring
                && this.routes.get(peer.pageId) === peer.window) {
                this.#children.delete(peer.window);
                this.#resume();
            }
            return;
        }
        if (!this.parent) return;
        const state = peer.channels.server;
        if (!state) {
            // A parent without a PageStore (a plain container page) leaves this page its own socket.
            this.parent = null;
            this.open();
        } else if (peer.origin !== this.origin || state?.endpoint !== this.endpoint) {
            this.fail(new Error('Parent does not provide the same PageStore endpoint'));
        } else if (state.ready) this.connected();
        else if (state.reconnecting && this.canReconnect) this.suspend(new Error('PageStore parent disconnected'));
        else if (this.ready) this.fail(new Error('PageStore parent channel closed'));
    }

    connected() {
        if (this.closed || this.ready) return;
        this.ready = true;
        this.reconnecting = false;
        this.retryDelay = 250;
        if (this.parent) this.upstream({op: 'attach', pageId: this.gramlot.pageId});
        for (const binder of this.binders.values()) this.subscribe(binder);
        for (const call of this.calls.values()) this.sendCall(call);
        this.frames.setChannelState('server', {endpoint:this.endpoint, ready:true, restoring:this.#restoring});
        this.#resume();
    }

    #resume() {
        if (!this.ready || this.#preparing || !this.#restoring || this.#snapshots.size || this.#children.size) return;
        this.#restoring = false;
        this.frames.setChannelState('server', {endpoint:this.endpoint, ready:true});
        if (!this.parent) this.#notice.show(false);
        try { this.gramlot.publish('onResume'); }
        catch (error) { this.window.console.error('onResume failed', error); }
    }

    receive(peer, payload) {
        if (this.closed || peer.origin !== this.origin || peer.channels.server?.endpoint !== this.endpoint) return;
        if (peer.parent) {
            // The parent forwards the text it received from the server, unchanged.
            this.deliver(payload);
            return;
        }
        if (!this.ready) return;
        const pageId = payload?.pageId;
        if (typeof pageId !== 'string' || !pageId || pageId === this.gramlot.pageId) return;
        if (payload.op === 'attach') {
            if (this.routes.has(pageId)) return;
            this.routes.set(pageId, peer.window);
        } else if (this.routes.get(pageId) !== peer.window) return;
        if (!this.parent && payload.op === 'ready_to_suspend') {
            if (this.#waiting.delete(pageId)) this.#confirm();
            return;
        }
        if (payload.op === 'detach') this.routes.delete(pageId);
        this.upstream(payload);
        if (!this.parent && this.#preparing && payload.op === 'attach') this.#notify(pageId, peer.window);
        if (payload.op === 'detach' && this.#waiting.delete(pageId)) this.#confirm();
    }

    forget(window) {
        this.#children.delete(window);
        for (const [pageId, route] of this.routes) {
            if (route !== window) continue;
            this.routes.delete(pageId);
            this.#waiting.delete(pageId);
            if (this.ready && !this.closed) this.upstream({op: 'detach', pageId});
        }
        this.#confirm();
        this.#resume();
    }

    upstream(message) {
        if (this.closed || !this.ready) throw new Error('PageStore is not connected');
        if (this.parent) this.frames.send(this.parent, 'server', message);
        else this.socket.send(toTytx(message));
    }

    /**
     * Route the server text `wire`. An RPC answer (GC-230 §020) is routed by its envelope line alone; any other
     * message is one TYTX value. A message of a child page goes to its window as the same text.
     */
    deliver(wire) {
        if (this.closed || this.reconnecting) return;
        const answer = isAnswer(wire);
        const message = answer ? answerEnvelope(wire) : fromTytx(wire);
        if (message.pageId === this.gramlot.pageId) {
            if (answer) {
                this.calls.get(message.id)?.finish(null, wire);
                return;
            }
            if (message.op === 'prepare_suspend') {
                this.#prepare();
                return;
            }
            if (message.op === 'closed') {
                this.fail(new Error('PageStore page closed on the server'));
                return;
            }
            if (message.op === 'publish') {
                try { this.gramlot._subscriptions.publish(message.topic, message.payload, message.metadata); }
                catch (error) { this.window.console.error('PageStore publication subscriber failed', error); }
                return;
            }
            const binder = this.binders.get(message.binderId);
            if (binder) {
                binder.apply(message);
                if (message.op === 'snapshot' && this.#snapshots.delete(binder)) this.#resume();
            }
        } else {
            const window = this.routes.get(message.pageId);
            if (window) this.frames.send(window, 'server', wire);
        }
    }

    register(binder) {
        if (this.closed) throw new Error('PageStore connection is closed');
        this.binders.set(binder.id, binder);
        if (this.ready) this.subscribe(binder);
    }

    subscribe(binder) {
        if (this.#restoring) this.#snapshots.add(binder);
        this.send({op: 'subscribe', binderId: binder.id, path: binder.serverPath});
    }

    unregister(binder) {
        if (!this.binders.delete(binder.id)) return;
        if (this.#snapshots.delete(binder)) this.#resume();
        if (!this.closed && this.ready) this.send({op: 'unsubscribe', binderId: binder.id});
    }

    send(message) {
        if (this.#preparing && message.op === 'change') throw new Error('PageStore is suspending');
        this.upstream({...message, pageId: this.gramlot.pageId});
    }

    /** Capture before local subscribers run; events are never queued or replayed. */
    preparePublish(descriptor, payload) {
        if (this.closed || !this.ready) throw new Error('PageStore is not connected');
        assertTransportData(payload);
        const message = {op: 'publish', id: randomId(), pageId: this.gramlot.pageId, topic: descriptor.topic, payload};
        if (descriptor.pageId !== undefined) message.targetPageId = descriptor.pageId;
        const wire = toTytx(message);
        return async () => {
            const [response] = readAnswer(await this.call(wire));
            if (response.error) throw new RpcError(response.error);
            return response.value;
        };
    }

    /** Queue until attached, then pair responses by id independently of binder changes. */
    call(text, signal) {
        if (this.closed) return Promise.reject(this.error ?? new Error('PageStore connection is closed'));
        if (this.#preparing) return Promise.reject(new Error('PageStore is suspending'));
        if (this.reconnecting) return Promise.reject(new Error('PageStore is reconnecting'));
        if (signal?.aborted) return Promise.reject(signal.reason);
        const message = fromTytx(text);
        if (message.pageId !== this.gramlot.pageId || typeof message.id !== 'string'
            || !message.id || (Object.hasOwn(message, 'op') && message.op !== 'publish') || this.calls.has(message.id)) {
            return Promise.reject(new Error('Invalid or duplicate RPC identity'));
        }
        return new Promise((resolve, reject) => {
            const call = {message, sent: false, finish: (error, wire) => {
                if (!this.calls.delete(message.id)) return;
                signal?.removeEventListener('abort', abort);
                if (wire === undefined) reject(error);
                else resolve(wire);
                if (this.#preparing) queueMicrotask(() => this.#confirm());
            }};
            const abort = () => {
                call.finish(signal.reason);
                if (call.sent && this.ready && !this.closed) {
                    try { this.send({op: 'cancel', id: message.id}); }
                    catch (error) { this.fail(error); }
                }
            };
            this.calls.set(message.id, call);
            signal?.addEventListener('abort', abort, {once: true});
            if (this.ready) this.sendCall(call);
        });
    }

    sendCall(call) {
        try {
            this.upstream(call.message);
            call.sent = true;
        } catch (error) {
            call.finish(error);
            this.fail(error);
        }
    }

    /**
     * The first failure of an open channel is reported once. `Gramlot.dispose`, also on the
     * page's own pagehide, closes the channel first: a later failure reports nothing.
     */
    fail(error) {
        const report = !this.closed;
        this.error = error;
        this.close();
        if (report) this.gramlot.src.binding.reportError(error, 'PageStore channel failed');
    }

    close() {
        if (this.closed) return;
        this.closed = true;
        this.#notice.clear();
        this.#children.clear();
        this.#snapshots.clear();
        if (this.retryTimer !== null) this.window.clearTimeout(this.retryTimer);
        if (this.parent && this.ready && this.frames.isConnected(this.parent)) {
            for (const pageId of [...this.routes.keys(), this.gramlot.pageId]) {
                this.frames.send(this.parent, 'server', {op: 'detach', pageId});
            }
        }
        this.ready = false;
        for (const call of this.calls.values()) {
            call.finish(this.error ?? new Error('PageStore connection is closed'));
        }
        this.binders.clear();
        this.routes.clear();
        this.frames.unregisterChannel('server');
        this.socket?.close();
    }
}

