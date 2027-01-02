/* @ts-self-types="./rpc-handler.d.ts" */
/**
 * The exchange of one Gramlot page with the server (`gramlot.rpc`).
 *
 * @module
 */
import {ServerSideResolver} from '@genrojs/bag';
import {toTytx} from '@genrojs/tytx';
import {Handler} from './handler.js';
import {readAnswer} from '../documents.js';
import {assertTransportData} from '../references.js';
import {randomId} from '../random-id.js';
import {MessagePortConnection} from '../message-port-connection.js';

/** An error outcome answered by the server inside the response envelope. */
export class RpcError extends Error {
    name = 'RpcError';
    constructor({code, name, message, details}) {
        super(message);
        this.code = code;
        this.remoteName = name;
        if (details !== undefined) this.details = details;
    }
}

/** The exchange with the server. */
export class RpcHandler extends Handler {
    #request(id, contentType, name, params) {
        const request = {id, pageId: this.gramlot.pageId, contentType, name, params};
        if ((contentType === 'source' || contentType === 'data') && this.gramlot.languageSelector.sourceLanguage !== null)
            request.language = this.gramlot.languageSelector.current;
        return toTytx(request);
    }

    constructor(gramlot, {rpcUrl, closeUrl, document, transport}) {
        super(gramlot);
        // The transport given in the options of the page, none for `false`, else the one of the server adapter.
        this.transport = transport === false ? null : transport ??
            gramlot.serverAdapter.createTransport({rpcUrl, closeUrl, document, channel: gramlot._pageStore});
        // The AbortController of each call in flight, by envelope id; written only by `call`.
        this.remoteRequests = new Map();
        // The dataBinder connections over a MessagePort, by name; written by `connection`.
        this.connections = new Map();
        // A server resolver read in Data runs on the server of this page (GC-230 §015), as the legacy
        // genro.rpc.remoteResolver('resolverRecall'). One transport per JavaScript realm: the last page wins.
        ServerSideResolver.setTransport((payload, kwargs) => this.call('resolver', 'load', {payload, kwargs}));
    }

    /** The dataBinder connection of `name`; created waiting for a port when the name is new. */
    connection(name) {
        if (!this.connections.has(name)) this.connections.set(name, new MessagePortConnection(this.gramlot, name));
        return this.connections.get(name);
    }

    /** Carry the binders of the connection `name` on `port`; a new port replaces the previous one. */
    registerConnection(name, port) {
        this.connection(name).setPort(port);
    }

    /** Release the port of the connection `name`: its binders wait for the next port. */
    unregisterConnection(name) {
        const connection = this.connections.get(name);
        if (!connection) return;
        connection.setPort(null);
        if (!connection.binders.size) this.connections.delete(name);
    }
    /** Whether the transport sends a synchronous call: its `supportsCallSync` is true. A transport that does not
     * declare it, or a page without transport, has none. */
    get supportsCallSync() {
        return this.transport?.supportsCallSync === true;
    }

    /**
     * Send one envelope of `contentType` to `name` with `params` and wait for the answer, blocking the page, as
     * the legacy `genro.serverCall` without callback; returns the value or throws an RpcError. Only a transport
     * with `supportsCallSync` sends it (HTTP, with a synchronous XMLHttpRequest, deprecated by the browsers);
     * any other throws. A disposed page throws the abort reason.
     */
    callSync(contentType, name, params = {}) {
        if (!this.supportsCallSync) throw new Error(`rpc '${name}': the transport of this page has no synchronous call`);
        assertTransportData(params);
        if (this.gramlot.abort.signal.aborted) throw this.gramlot.abort.signal.reason;
        const id = randomId();
        const text = this.transport.callSync(this.#request(id, contentType, name, params));
        return this.readResponse(contentType, id, text).value;
    }

    /**
     * The checked response of the RPC answer `text` (GC-230 §020) to the call `id` of `contentType`: the fields
     * of its envelope, `blocks` (the Bags of its blocks, all read before anything else) and `value`. The value of
     * an answer with blocks is its first block: the Bag of a `data` answer, the Source of a `source` answer. An
     * error answer throws an RpcError. A `source` answer delivers its icons and metaformats to the page.
     */
    readResponse(contentType, id, text) {
        const [response, blocks] = readAnswer(text);
        if (response.id !== id) throw new Error('rpc response id mismatch');
        if (response.error) throw new RpcError(response.error);
        response.blocks = blocks;
        if (blocks.length) response.value = blocks[0];
        if ((contentType === 'source' || contentType === 'data') && response.icons) this.gramlot._icons.receive(response.icons);
        if ((contentType === 'source' || contentType === 'data') && response.metaformats) this.gramlot._metaformats.receive(response.metaformats);
        return response;
    }

    /**
     * Send one envelope of `contentType` to `name` with `params`; resolves with the value or rejects with an
     * RpcError. The one cancellation of every call of the page: `signal` and the dispose of the page
     * (`gramlot.abort`) abort the call, which then rejects at once with the abort reason, also when the
     * transport does not stop on the signal it receives; a call aborted before it starts is not sent.
     */
    async call(contentType, name, params = {}, options = {}) {
        return (await this.callEnvelope(contentType, name, params, options)).value;
    }

    /** Return the checked response (`readResponse`): the envelope fields, `blocks` and `value`. The transport
     * receives `contentType`: a WebSocket transport sends a `source` call on HTTP (GC-230 §020). */
    async callEnvelope(contentType, name, params = {}, {signal = null} = {}) {
        if (!this.transport?.call) throw new Error(`rpc '${name}' is unavailable without a server transport`);
        assertTransportData(params);
        const id = randomId();
        const text = this.#request(id, contentType, name, params);
        const sources = signal ? [this.gramlot.abort.signal, signal] : [this.gramlot.abort.signal];
        const before = sources.find(source => source.aborted);
        if (before) throw before.reason;
        const controller = new AbortController();
        const forward = event => controller.abort(event.target.reason);
        for (const source of sources) source.addEventListener('abort', forward, {once: true});
        // An aborted call leaves remoteRequests at once and rejects without waiting for the transport.
        const aborted = new Promise((_, reject) => {
            controller.signal.addEventListener('abort', () => {
                this.remoteRequests.delete(id);
                reject(controller.signal.reason);
            }, {once: true});
        });
        this.remoteRequests.set(id, controller);
        try {
            const answer = await Promise.race([this.transport.call(text, controller.signal, contentType), aborted]);
            const response = this.readResponse(contentType, id, answer);
            if (contentType === 'source' && this.pageCollections) {
                await Promise.race([this.pageCollections.prepare(this.gramlot, response.value), aborted]);
            }
            return response;
        } finally {
            this.remoteRequests.delete(id);
            for (const source of sources) source.removeEventListener('abort', forward);
        }
    }
}
