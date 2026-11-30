import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {sendUploadBlocks} from '../src/components/upload-blocks.js';
import {UploadTarget, UploadTransfer} from '../src/server/upload.js';

const step = 256 * 1024;
test('resumes the same transfer after a lost request, lost acknowledgement and lost final response', async t => {
    const {window} = new JSDOM();
    t.after(() => window.close());
    const content = new Uint8Array(step * 2 + 17).map((_, i) => i % 251);
    let finished = 0, count = 0;
    class Target extends UploadTarget {
        write(bytes) { assert.deepEqual(bytes, content.subarray(count, count + bytes.length)); count += bytes.length; }
        finish() { finished++; return {state:'completed',result:'saved'}; }
    }
    const transfer = new UploadTransfer(new Target({maxBytes:content.length}), content.length);
    const attempts=[], statuses=[];
    const rpc = {
        transport:{async upload({offset, block}) {
            attempts.push(offset);
            if (attempts.length === 1) throw new TypeError('lost request');
            const result = await transfer.block(offset, block);
            if (offset > 0) throw new TypeError('lost reply');
            return result;
        }},
        async call(type, method) {
            assert.deepEqual([type,method],['upload','status']);
            const status = await transfer.checkpoint();
            statuses.push(status);
            return status;
        },
    };
    const file = new window.File([content], 'data.bin');
    assert.deepEqual(await sendUploadBlocks({pageId:'p',rpc},file,{transferId:'t',authorization:'s'},{window}),
        {state:'completed',result:'saved'});
    assert.deepEqual(attempts,[0,0,step,step*2]);
    assert.deepEqual(statuses,[{state:'pending',offset:0},{state:'pending',offset:step*2},{state:'completed',result:'saved'}]);
    assert.equal(count,content.length);
    assert.equal(finished,1);
});
