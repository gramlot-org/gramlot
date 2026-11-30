/** One browser queue, independent of its presentation. Files and grants stay private. */
import {Bag} from '@genrojs/bag';
import {sendUploadBlocks} from './upload-blocks.js';
import {randomId} from '../random-id.js';

/** Read the optional shared context at preparation time, independently of file fields. */
export function readUploadContext(sourceNode, path) {
    if (path === null) return {};
    const context = sourceNode.getRelativeData(path);
    if (!(context instanceof Bag)) throw new TypeError('uploader contextPath must resolve to a Bag');
    return context.asDict(false, false, true);
}

export class UploadEngine {
    #files = new Map();
    #active = new Map();
    #transfers = new Map();
    #checking = new Set();
    #closed = false;
    /** The queue lives at the absolute Data `path`; the engine keeps the Data root and the path. */
    constructor({gramlot, window, data, path, operation, onComplete, onChange, getContext}) {
        if (!(data instanceof Bag)) throw new TypeError('uploader requires the Data root Bag');
        if (typeof path !== 'string' || !path) throw new TypeError(`uploader requires a Data path: ${path}`);
        Object.assign(this, {gramlot, window, data, path, operation, onComplete, onChange, getContext});
    }
    /** The queue Bag, read at its address without resolvers at each use. */
    get store() {
        const store = this.data.getItem(this.path, null, true);
        if (!(store instanceof Bag)) throw new TypeError('uploader storepath must resolve to a Bag');
        return store;
    }
    add(file) {
        if (this.#closed) throw new Error('Uploader is closed');
        const id = `f_${randomId().replaceAll('-', '')}`;
        this.#files.set(id, file);
        this.store.setItem(id, new Bag({name:file.name, size:file.size, mediaType:file.type || '',
            metadata:new Bag(), status:'queued', loaded:0, result:null, error:null}));
        this.onChange();
        return id;
    }
    #update(id, values) {
        if (this.#closed) return;
        const row = this.store.getItem(id);
        if (!row) return;
        for (const [key, value] of Object.entries(values)) row.setItem(key, value);
        if (!this.#closed) this.onChange();
    }
    async start(id) {
        if (this.#closed || this.#active.has(id)) return;
        const file = this.#files.get(id);
        const row = this.store.getItem(id);
        if (!file || !row || row.getItem('status') !== 'queued') return;
        if (!this.gramlot.capabilities.includes('upload')) {
            this.#update(id, {status:'failed', error:'Upload is unavailable in this environment'}); return;
        }
        const state = {controller:new AbortController(), transferId:null, cancelled:false};
        this.#active.set(id, state);
        this.#update(id, {status:'preparing', error:null});
        try {
            const grant = await this.gramlot.rpc.call('upload', 'prepare', {operation:this.operation,
                metadata:{name:file.name, size:file.size, mediaType:file.type || '',
                    fields:row.getItem('metadata').asDict(false, false, true), context:this.getContext()}});
            state.transferId = grant.transferId;
            this.#transfers.set(id, grant);
            if (state.cancelled || this.#closed) {
                const outcome = await this.gramlot.rpc.call('upload', 'cancel', {transferId:state.transferId});
                await this.#apply(id, outcome, true); return;
            }
            this.#update(id, {status:'uploading'});
            const result = await sendUploadBlocks(this.gramlot, file, grant, {window:this.window, signal:state.controller.signal, progress:loaded => this.#update(id, {loaded})});
            await this.#apply(id, result, state.cancelled);
        } catch (error) {
            if (state.transferId) {
                try {
                    const outcome = await this.gramlot.rpc.call('upload', state.cancelled ? 'cancel' : 'status',
                        {transferId:state.transferId});
                    await this.#apply(id, outcome, state.cancelled);
                } catch (recoveryError) {
                    this.#update(id, {status:'uncertain', error:recoveryError.message});
                }
            } else this.#update(id, {status:state.cancelled ? 'cancelled' : 'failed', error:error.message});
        } finally {
            this.#active.delete(id);
        }
    }
    async #apply(id, outcome, cancelled = false) {
        if (outcome.state === 'completed') {
            this.#update(id, {status:'completed', result:outcome.result, error:null});
            this.#files.delete(id);
            this.#transfers.delete(id);
            if (!this.#closed && this.onComplete) {
                try { await this.onComplete(this.store.getNode(id), outcome.result); }
                catch (error) { this.#update(id, {error:`Completion callback: ${error.message}`}); }
            }
        } else if (outcome.state === 'unsaved') {
            this.#transfers.delete(id);
            this.#update(id, {status:cancelled ? 'cancelled' : 'failed', error:cancelled ? null : 'Transfer was not saved'});
        } else {
            this.#update(id, {status:'uncertain', error:'Upload outcome is not yet known'});
        }
    }
    localFile(id) { return this.#files.get(id) ?? null; }
    remove(id) {
        const row = this.store.getItem(id);
        if (!row || this.#active.has(id) || !['queued', 'completed', 'failed', 'cancelled'].includes(row.getItem('status'))) return false;
        this.#files.delete(id);
        this.#transfers.delete(id);
        this.store.popNode(id);
        if (!this.#closed) this.onChange();
        return true;
    }
    async reconcile(id) {
        const grant = this.#transfers.get(id);
        if (!grant || this.#closed || this.#active.has(id) || this.#checking.has(id)) return;
        this.#checking.add(id);
        const state = {transferId:grant.transferId, controller:new AbortController(), cancelled:false};
        try {
            this.#active.set(id, state);
            let outcome = await this.gramlot.rpc.call('upload', 'status', {transferId:grant.transferId});
            if (outcome.state === 'pending' && Number.isSafeInteger(outcome.offset)) {
                outcome = await sendUploadBlocks(this.gramlot, this.#files.get(id), grant, {
                    window:this.window, offset:outcome.offset, signal:state.controller.signal, progress:loaded => this.#update(id, {loaded}),
                });
            }
            await this.#apply(id, outcome);
        } catch (error) {
            if (state.cancelled) {
                try {
                    const outcome = await this.gramlot.rpc.call('upload', 'cancel', {transferId:grant.transferId});
                    await this.#apply(id, outcome, true);
                } catch (recoveryError) { this.#update(id, {status:'uncertain', error:recoveryError.message}); }
            } else this.#update(id, {status:'uncertain', error:error.message});
        } finally {
            this.#active.delete(id);
            this.#checking.delete(id);
        }
    }
    retry(id) {
        const row = this.store.getItem(id);
        if (!row || !this.#files.has(id) || !['failed', 'cancelled'].includes(row.getItem('status'))) return;
        this.#update(id, {status:'queued', loaded:0, error:null});
    }
    cancel(id) {
        const state = this.#active.get(id);
        if (!state) return;
        state.cancelled = true;
        state.controller.abort();
    }
    dispose() {
        this.#closed = true;
        for (const id of this.#active.keys()) this.cancel(id);
        this.#files.clear();
    }
}
