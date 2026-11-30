import {fromTytx} from '@genrojs/tytx';

const blockSize = 256 * 1024;

function waitForRetry(signal, delay) {
    signal?.throwIfAborted();
    return new Promise((resolve, reject) => {
        const abort = () => { clearTimeout(timer); reject(signal.reason); };
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', abort);
            resolve();
        }, delay);
        signal?.addEventListener('abort', abort, {once:true});
    });
}

function postBlock(window, url, headers, block, signal) {
    return new Promise((resolve, reject) => {
        const xhr = new window.XMLHttpRequest();
        xhr.open('POST', url);
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
        const abort = () => xhr.abort();
        const finish = fn => () => { signal?.removeEventListener('abort', abort); fn(); };
        xhr.addEventListener('load', finish(() => {
            try {
                if (xhr.status !== 200) throw new Error(`Upload HTTP ${xhr.status}`);
                resolve(fromTytx(xhr.responseText));
            } catch (error) { reject(error); }
        }));
        xhr.addEventListener('error', finish(() => reject(new TypeError('Upload connection failed'))));
        xhr.addEventListener('abort', finish(() => reject(new Error('Upload cancelled'))));
        signal?.addEventListener('abort', abort, {once:true});
        xhr.send(block);
    });
}

function readBlock(window, blob) {
    return new Promise((resolve, reject) => {
        const reader = new window.FileReader();
        reader.onload = () => resolve(new Uint8Array(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsArrayBuffer(blob);
    });
}

/** One checkpoint per complete block. A lost response is reconciled before another write. */
export async function sendUploadBlocks(page, file, grant, {window, offset = 0, signal, progress = () => {}}) {
    const {pageId, rpc, uploadUrl} = page;
    const {transferId, authorization} = grant;
    let delay = 250;
    for (;;) {
        signal?.throwIfAborted();
        const end = Math.min(offset + blockSize, file.size);
        const block = file.slice(offset, end);
        let outcome;
        try {
            outcome = uploadUrl ? await postBlock(window, uploadUrl, {
                'X-Gramlot-Page-Id':pageId, 'X-Gramlot-Transfer-Id':transferId,
                'X-Gramlot-Upload-Token':authorization, 'X-Gramlot-Upload-Offset':String(offset),
            }, block, signal) : await rpc.transport.upload({pageId, transferId, authorization, offset, block:await readBlock(window, block)}, progress, signal);
        } catch (error) {
            for (;;) {
                signal?.throwIfAborted();
                try {
                    outcome = await rpc.call('upload', 'status', {transferId}, {signal});
                    break;
                } catch (statusError) {
                    if (statusError.name !== 'TypeError' && !page._pageStore?.reconnecting) throw statusError;
                    await waitForRetry(signal, delay);
                    delay = Math.min(delay * 2, 5000);
                }
            }
            if (outcome.state === 'pending' && outcome.offset === offset) {
                if (!(error instanceof TypeError)) throw error;
                await waitForRetry(signal, delay);
                delay = Math.min(delay * 2, 5000);
                continue;
            }
        }
        if (outcome.state === 'completed') progress(file.size);
        if (outcome.state !== 'pending' || outcome.offset === undefined) return outcome;
        if (outcome.offset !== end || end === offset || end === file.size) throw new Error('Invalid upload checkpoint');
        offset = end;
        progress(offset);
        delay = 250;
    }
}
