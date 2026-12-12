/* @ts-self-types="./websocket-transport.d.ts" */
/**
 * RPC over the page's existing logical channel; Gramlot owns its socket lifecycle. A `source` call goes on HTTP:
 * a JSONL document travels preferably on HTTP (GC-230 §020).
 */
export class WebSocketTransport {
    constructor(channel, httpTransport) {
        this.channel = channel;
        this.httpTransport = httpTransport;
    }
    get supportsCallSync() { return false; }
    call(text, signal, contentType) {
        return contentType === 'source' ? this.httpTransport.call(text, signal) : this.channel.call(text, signal);
    }
    // Also release a bootstrapped page whose channel never attached.
    close(pageId, options) { this.httpTransport.close(pageId, options); }
    dispose() { this.httpTransport.dispose(); }
}
