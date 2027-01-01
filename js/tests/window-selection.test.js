import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import grid from '../src/components/grid.js';
import inputs from '../src/components/inputs.js';

function fixture(t) {
    t.mock.timers.enable({apis:['setTimeout']});
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:window.document,transport:false,collections:[inputs,grid]});
    t.after(() => {app.dispose(); window.close();});
    const requests = [];
    t.mock.method(app, 'publish', (topic, payload) => requests.push({topic, ...payload}));
    app.data.setItem('ready', true);
    const b = new GramlotBuilder(null, {collections:[inputs,grid]});
    b.root.windowSelection({node_label:'trial',ready:'^ready',limit:'100000',seed:'^seed',
        sortedBy:'^sort',viewport:'^viewport',inbox:'^inbox',result:'^result',metrics:'^metrics',status:'^status'});
    app.src.startSource(b.toTytx());
    const tick = ms => t.mock.timers.tick(ms);
    tick(0);
    const reply = (request, {start=0,total=100000,revision=1}={}) => {
        const rows = new Bag(); rows.setItem('r'+start, null, {code:'A'});
        const frame = new Bag({request_id:request.request_id,rows,
            window:new Bag({start,total,revision,sortedBy:request.sorted_by}),threshold:1000,mode:'cachedFetch'});
        app.data.setItem('inbox', frame);
        return frame;
    };
    return {app, requests, tick, reply};
}

test('window coordinator rejects superseded replies and preserves selection debounce during scrolling', t => {
    const f = fixture(t);
    assert.equal(f.requests.length, 1);
    const first = f.requests[0];
    f.app.data.setItem('seed','parks');
    f.app.data.setItem('viewport',{start:50000,count:200});
    f.tick(0);
    assert.equal(f.requests.length,1,'old viewport cannot replace pending search');
    f.reply(first);
    assert.equal(f.app.data.getItem('result'),null);
    f.tick(200);
    assert.equal(f.requests.length,2);
    assert.equal(f.requests[1].start,0);
    assert.equal(f.requests[1].seed,'parks');
    const frame=f.reply(f.requests[1],{total:20,revision:2});
    assert.equal(f.app.data.getItem('result.count'),20);
    assert.equal(f.app.data.getItem('result.rows').length,1);
    assert.notEqual(f.app.data.getItem('result.rows'),frame.getItem('rows'),'response Bag retains ownership');
    f.app.data.setItem('viewport',{start:5,count:200});f.tick(0);
    f.app.data.setItem('viewport',{start:10,count:200});f.tick(0);
    f.reply(f.requests[2],{start:5,total:20,revision:2});
    assert.equal(f.app.data.getItem('result.window.start'),0);
    f.reply(f.requests[3],{start:10,total:20,revision:2});
    assert.equal(f.app.data.getItem('result.window.start'),10);
    f.app.data.setItem('seed','next');
    const node=f.app.src.source.getNode('main.trial');node.parentBag.popNode(node.label);
    f.tick(200);
    assert.equal(f.requests.length,4,'unmount cancels pending work');
});

test('invalid window response reports a failure without replacing the previous Bag', t => {
    const f=fixture(t);f.reply(f.requests[0]);
    const result=f.app.data.getItem('result');
    f.app.data.setItem('viewport',{start:10,count:200});f.tick(0);
    f.reply(f.requests[1],{start:10,total:5});
    assert.equal(f.app.data.getItem('result'),result);
    assert.equal(f.app.data.getItem('status'),'Failed: invalid window response');
});

test('a reply is recognized by its request_id at the inbox address, not by the identity of the inbox Bag', t => {
    const f = fixture(t);
    const request = f.requests[0];
    // A stale frame at the inbox does not complete the pending request.
    f.app.data.setItem('inbox', new Bag({request_id:'stale'}));
    assert.equal(f.app.data.getItem('result'), null);
    // The same Bag completed in place: the request_id written last marks the arrival.
    const rows = new Bag(); rows.setItem('r0', null, {code:'A'});
    f.app.data.setItem('inbox.rows', rows);
    f.app.data.setItem('inbox.window', new Bag({start:0,total:5,revision:1,sortedBy:''}));
    f.app.data.setItem('inbox.threshold', 1000);
    f.app.data.setItem('inbox.request_id', request.request_id);
    assert.equal(f.app.data.getItem('result.count'), 5);
    assert.equal(f.app.data.getItem('status'), 'Loaded');
    // A second delivery of the same request_id, in a new Bag, is not applied again.
    const result = f.app.data.getItem('result');
    f.reply(request, {total:9});
    assert.equal(f.app.data.getItem('result'), result);
    assert.equal(f.app.data.getItem('result.count'), 5);
});

test('a branch change requests the start of the same selection and discards the old viewport', t => {
    const f=fixture(t);
    f.reply(f.requests[0]);
    f.app.data.setItem('viewport',{start:700,count:120});
    f.tick(0);
    const old=f.requests.at(-1);
    f.app.data.setItem('inbox',new Bag({branch_revision:2}));
    const branch=f.requests.at(-1);
    assert.equal(branch.start,0);
    assert.equal(branch.refresh,false);
    assert.notEqual(branch.request_id,old.request_id);
    f.reply(old,{start:700});
    f.reply(branch,{total:53,revision:2});
    assert.equal(f.app.data.getItem('result.count'),53);
    assert.equal(f.app.data.getItem('result.window.revision'),2);
});

test('#414 switching window paths isolates prior outstanding replies', t => {
    const f=fixture(t);
    const first=f.requests[0];
    f.app.src.source.getNode('main.trial').setAttr({inbox:'^nextInbox',result:'^nextResult'});
    f.tick(0);
    const late=f.reply(first);
    f.app.data.setItem('nextInbox',late.deepcopy());
    assert.equal(f.app.data.getItem('nextResult'),null);
    assert.equal(f.requests.length,2);
    assert.notEqual(f.requests[1].request_id,first.request_id);
    const current=f.reply(f.requests[1],{total:7});
    f.app.data.setItem('nextInbox',current.deepcopy());
    assert.equal(f.app.data.getItem('nextResult.count'),7);
    assert.equal(f.app.data.getItem('result'),null);
});

test('#414 a suspended selection ignores late replies and reopens when ready',t=>{
    const f=fixture(t);
    const first=f.requests[0];
    f.app.data.setItem('ready',false);
    f.reply(first);
    f.app.data.setItem('ready',true);
    f.tick(0);
    assert.equal(f.app.data.getItem('result'),null);
    assert.equal(f.requests.length,2);
    f.reply(f.requests[1],{total:7});
    assert.equal(f.app.data.getItem('result.count'),7);
});
