import type {RpcTransport} from './handlers/rpc-handler.js';

/** Asynchronous RPC on an existing page channel; never opens another socket. A `source` call goes on HTTP. */
export class WebSocketTransport {
    constructor(channel: Pick<RpcTransport, 'call'>, httpTransport: Pick<RpcTransport, 'call' | 'close' | 'dispose'>);
    readonly supportsCallSync: false;
    call(text: string, signal?: AbortSignal, contentType?: string): Promise<string>;
    close(pageId: string, options?: {beacon?: boolean}): void;
    dispose(): void;
}
