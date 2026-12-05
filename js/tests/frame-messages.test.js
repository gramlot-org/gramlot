import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Gramlot, GramlotBuilder, Bag} from '../src/index.js';

function fixture() {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({id: 'child', srcdoc: ''});
    builder.root.iframe({id: 'other', srcdoc: ''});
    app.src.startSource(builder.source);
    const frame = window.document.getElementById('child');
    const sent = [];
    frame.contentWindow.postMessage = (message, origin) => sent.push({message, origin});
    const receive = (message, origin = 'https://parent.test', source = frame.contentWindow) =>
        window.dispatchEvent(new window.MessageEvent('message', {source, origin,
            data: {type: 'gramlot:message', session: 'child-session', ready: true, channels: {}, pageId: 'child-page',
                recipient: sent[0]?.message.session, ...message}}));
    return {app, window, frame, sent, receive};
}

test('frame routes preflight readiness and forward typed data after local dispatch to exactly one child', () => {
    const {app, window, sent, receive} = fixture();
    const local = [];
    app.subscribe('refresh', payload => {local.push(payload); assert.equal(sent.filter(x => x.message.channel === 'publish').length, 0);});
    assert.throws(() => app.publish({topic: 'refresh', iframe: 'child'}, {}), /not ready/);
    assert.equal(local.length, 0);
    receive({kind: 'hello', ready: true});
    const data = {when: new Date('2026-10-15Z'), rows: new Bag({title: 'Hello'})};
    app.publish({topic: 'refresh', iframe: 'child'}, data);
    assert.equal(local.length, 1);
    const outgoing = sent.find(x => x.message.channel === 'publish');
    assert.equal(outgoing.origin, 'https://parent.test');
    assert.equal(outgoing.message.recipient, 'child-session');
    assert.equal(fromTytx(outgoing.message.wire).payload.rows.getItem('title'), 'Hello');
    assert.ok(fromTytx(outgoing.message.wire).payload.when instanceof Date);
    app.dispose(); window.close();
});

test('only the current connected source/origin/session can publish; hello reconnect and lifecycle are explicit', () => {
    const {app, window, frame, sent, receive} = fixture();
    const seen = [];
    app.subscribe('reply', payload => seen.push(payload));
    receive({kind: 'hello', ready: true});
    const session = sent[0].message.session;
    const message = {kind: 'message', channel: 'publish', recipient: session, wire: toTytx({topic: 'reply', payload: {value: 1}})};
    receive(message, 'https://wrong.test');
    receive(message, 'https://parent.test', window);
    receive({...message, session: 'stale'});
    receive({...message, recipient: 'stale'});
    assert.deepEqual(seen, []);
    receive(message); receive(message);
    assert.equal(seen.length, 2);
    // A ready hello does not leave a one-way connection after a later load/pageshow.
    receive({kind: 'hello', ready: true});
    app.publish({topic: 'command', iframe: 'child'}, {});
    receive({kind: 'close'});
    assert.throws(() => app.publish({topic: 'command', iframe: 'child'}, {}), /not ready/);
    receive({kind: 'hello', ready: true});
    window.dispatchEvent(new window.PageTransitionEvent('pagehide', {persisted: true}));
    assert.equal(app.state, 'started');
    window.dispatchEvent(new window.PageTransitionEvent('pageshow'));
    assert.equal(sent.at(-1).message.kind, 'ready');
    receive({kind: 'hello', ready: true});
    frame.remove();
    assert.throws(() => app.publish({topic: 'command', iframe: 'child'}, {}), /active Gramlot iframe/);
    app.dispose(); window.close();
});

test('live Source/DOM values are local only, including nested transport fields and Bag attributes', async () => {
    const {app, window, frame, receive} = fixture();
    receive({kind: 'hello', ready: true});
    const node = app.dom.getBaseSourceNode(frame);
    let local;
    app.subscribe('local', payload => {local = payload.target;});
    app.publish('local', {target: node}); assert.equal(local, node);
    for (const value of [node, frame, {nested: [frame]}]) {
        assert.throws(() => app.publish({topic: 'remote', iframe: 'child'}, {target: value}), /Live Source\/DOM/);
    }
    const bag = new Bag(); bag.setItem('one', 1, {target: node});
    assert.throws(() => app.publish({topic: 'remote', iframe: 'child'}, {bag}), /Live Source\/DOM/);
    let calls = 0;
    app.rpc.transport = {call() {calls++;}, close() {}, dispose() {}};
    await assert.rejects(app.rpc.call('data', 'save', {nested: [node]}), /Live Source\/DOM/);
    assert.equal(calls, 0);
    app.dispose(); window.close();
});

test('removing a Source-owned iframe closes its connection even before a browser unload event', () => {
    const {app, window, sent, receive} = fixture();
    receive({kind: 'hello', ready: true});
    app.src.source.getItem('main').popNode('iframe_0');
    assert.equal(sent.at(-1).message.kind, 'close');
    assert.throws(() => app.publish({topic: 'run', iframe: 'child'}, {}), /active Gramlot iframe/);
    app.dispose(); window.close();
});

test('one family session serves publications and server messages; only Gramlot popups join and close', () => {
    const {app, window, receive} = fixture();
    const messages = [], server = [], publications = [];
    const popup = {opener: window, location: {origin: 'https://parent.test'},
        postMessage(message) { messages.push(message); }, close() { this.closed = true; }};
    const unrelated = {opener: null, location: {origin: 'https://parent.test'}, postMessage() {}, close() { this.closed = true; }};
    app._frames.registerChannel('server', {changed() {}, disconnected() {}, receive(peer, data) { server.push([peer.pageId, data]); }},
        {ready: true});
    app.subscribe('reply', data => publications.push(data));
    receive({kind: 'hello', ready: false, pageId: 'popup'}, 'https://wrong.test', popup);
    receive({kind: 'hello', ready: true, pageId: 'stranger'}, 'https://parent.test', unrelated);
    assert.equal(app._frames.children.length, 0);
    receive({kind: 'hello', ready: false, pageId: 'popup'}, 'https://parent.test', popup);
    assert.equal(app._frames.children[0].kind, 'popup');
    const recipient = messages[0].session;
    receive({kind: 'message', recipient, channel: 'server', wire: toTytx({id: 'rpc', pageId: 'popup'})},
        'https://parent.test', popup);
    assert.deepEqual(server, [['popup', {id: 'rpc', pageId: 'popup'}]]);
    assert.throws(() => app.publish({topic: 'ping', pageId: 'popup'}, {}), /not ready/);
    receive({kind: 'hello', ready: true, pageId: 'popup'}, 'https://parent.test', popup);
    app.publish({topic: 'ping', pageId: 'popup'}, {value: 42});
    app._frames.send(popup, 'server', {id: 'rpc', value: 42});
    const sent = messages.filter(message => message.kind === 'message');
    assert.deepEqual(sent.map(message => message.channel), ['publish', 'server']);
    assert.equal(sent[0].session, sent[1].session);
    assert.ok(messages.every(message => message.type === 'gramlot:message'));
    receive({kind: 'message', recipient, channel: 'publish', wire: toTytx({topic: 'reply', payload: {value: 42}})},
        'https://parent.test', popup);
    assert.deepEqual(publications, [{value: 42}]);
    window.dispatchEvent(new window.PageTransitionEvent('pagehide'));
    assert.equal(app.state, 'disposed');
    assert.equal(popup.closed, true);
    assert.equal(unrelated.closed, undefined);
    assert.equal(app._frames.children.length, 0);
    window.close();
});

test('page disposal sends close without announcing a missing channel to its popups', () => {
    const {app, window, receive} = fixture();
    const messages = [];
    const popup = {opener: window, location: {origin: 'https://parent.test'},
        postMessage(message) { messages.push(message); }, close() { this.closed = true; }};
    const handler = {changed() {}, disconnected() {}, receive() {}};
    app._frames.registerChannel('server', handler, {endpoint: 'wss://parent.test/store', ready: true});
    receive({kind: 'hello', ready: true, pageId: 'popup'}, 'https://parent.test', popup);
    // A live page must still announce channel loss to its children.
    app._frames.unregisterChannel('server');
    assert.equal(messages.at(-1).kind, 'ready');
    assert.equal(messages.at(-1).channels.server, undefined);
    app._frames.registerChannel('server', handler, {endpoint: 'wss://parent.test/store', ready: true});
    app._pageStore = {close() { app._frames.unregisterChannel('server'); }};
    messages.length = 0;
    try {
        window.dispatchEvent(new window.PageTransitionEvent('pagehide'));
        assert.deepEqual(messages.map(message => message.kind), ['close']);
        assert.equal(popup.closed, true);
    } finally {
        app.dispose();
        window.close();
    }
});

/** The publications of channel `publish` that the page sent to a window, decoded. */
const published = sent => sent.filter(x => x.message.channel === 'publish').map(x => fromTytx(x.message.wire));

test("iframe '*' sends the publication to all the ready child pages, after the local delivery", () => {
    const {app, window, sent, receive} = fixture();
    const other = window.document.getElementById('other');
    const otherSent = [];
    other.contentWindow.postMessage = (message, origin) => otherSent.push({message, origin});
    const local = [];
    app.subscribe('refresh', payload => local.push(payload));
    // No child page is ready: the publication is local only, with no error.
    app.publish({topic: 'refresh', iframe: '*'}, {step: 0});
    assert.equal(local.length, 1);
    assert.deepEqual(published(sent), []);
    receive({kind: 'hello', ready: true});
    app.publish({topic: 'refresh', iframe: '*'}, {step: 1});
    assert.equal(local.length, 2);
    assert.deepEqual(published(sent), [{topic: 'refresh', payload: {step: 1}, all: true}]);
    // The second iframe did not connect: it receives nothing.
    assert.deepEqual(published(otherSent), []);
    app.dispose(); window.close();
});

test('a page sends a publication for all the pages below to its own child pages', () => {
    // The page of the test is a child: jsdom gives it a parent window through an iframe of an outer document.
    const outer = new JSDOM('<iframe></iframe>', {url: 'https://parent.test/'}).window;
    const window = outer.document.querySelector('iframe').contentWindow;
    window.document.body.innerHTML = '<main></main>';
    const toParent = [];
    outer.postMessage = (message, origin) => toParent.push({message, origin});
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({id: 'child', srcdoc: ''});
    app.src.startSource(builder.source);
    const frame = window.document.getElementById('child');
    const toChild = [];
    frame.contentWindow.postMessage = (message, origin) => toChild.push({message, origin});
    const session = toParent[0].message.session;
    const from = (source, name, message) => window.dispatchEvent(new window.MessageEvent('message', {source,
        origin: 'https://parent.test',
        data: {type: 'gramlot:message', session: name, ready: true, channels: {}, pageId: name, recipient: session, ...message}}));
    from(outer, 'parent-session', {kind: 'hello'});
    from(frame.contentWindow, 'child-session', {kind: 'hello'});
    const seen = [];
    app.subscribe('refresh', payload => seen.push(payload));
    const wire = all => toTytx({topic: 'refresh', payload: {step: 1}, ...(all ? {all: true} : {})});
    // A publication for this page only stays here.
    from(outer, 'parent-session', {kind: 'message', channel: 'publish', wire: wire(false)});
    assert.equal(seen.length, 1);
    assert.deepEqual(published(toChild), []);
    // A publication for all the pages below goes on to the child page.
    from(outer, 'parent-session', {kind: 'message', channel: 'publish', wire: wire(true)});
    assert.equal(seen.length, 2);
    assert.deepEqual(published(toChild), [{topic: 'refresh', payload: {step: 1}, all: true}]);
    // The page writes the settings that its parent sent in its Data; a child page that connects later gets them.
    from(outer, 'parent-session', {kind: 'message', channel: 'publish', wire: toTytx({topic: 'settings_change',
        payload: {path: 'touchMode', evt: 'ins', value: 'on', attr: {}, index: null}, all: true})});
    assert.equal(app.data.getItem('_gramlot.settings.touchMode'), 'on');
    assert.equal(published(toChild).at(-1).topic, 'settings_change');
    toChild.length = 0;
    from(frame.contentWindow, 'child-again', {kind: 'hello'});
    const again = published(toChild);
    assert.equal(again.length, 1);
    assert.deepEqual({topic: again[0].topic, all: again[0].all, path: again[0].payload.path, evt: again[0].payload.evt},
        {topic: 'settings_change', all: true, path: '', evt: 'upd_value'});
    assert.equal(again[0].payload.value.getItem('touchMode'), 'on');
    // An attribute change and a deletion from the parent change the Data of the page.
    from(outer, 'parent-session', {kind: 'message', channel: 'publish', wire: toTytx({topic: 'settings_change',
        payload: {path: 'touchMode', evt: 'upd_attrs', value: 'on', attr: {caption: 'Touch'}, index: null}, all: true})});
    assert.equal(app.data.getNode('_gramlot.settings.touchMode').getAttr('caption'), 'Touch');
    from(outer, 'parent-session', {kind: 'message', channel: 'publish', wire: toTytx({topic: 'settings_change',
        payload: {path: 'touchMode', evt: 'del', value: null, attr: {}, index: null}, all: true})});
    assert.equal(app.data.getNode('_gramlot.settings.touchMode'), null);
    app.dispose(); window.close(); outer.close();
});

test('notifyChildren sends settings_change: the whole branch at connect, then one record for each change', () => {
    const {app, window, sent, receive} = fixture();
    app.data.setItem('_gramlot.settings.lbl_position', 'TC');
    app.data.setItem('_gramlot.settings.grid.density', 'compact');
    const local = [];
    app.subscribe('settings_change', payload => local.push(payload));
    const stop = app.notifyChildren();
    assert.throws(() => app.notifyChildren(), /already sends the Data branch _gramlot.settings/);
    assert.deepEqual(published(sent), []);
    // The child page connects: it receives the whole branch as one record.
    receive({kind: 'hello', ready: true});
    const first = published(sent);
    assert.equal(first.length, 1);
    assert.deepEqual({topic: first[0].topic, all: first[0].all, path: first[0].payload.path, evt: first[0].payload.evt},
        {topic: 'settings_change', all: true, path: '', evt: 'upd_value'});
    assert.equal(first[0].payload.value.getItem('lbl_position'), 'TC');
    assert.equal(first[0].payload.value.getItem('grid.density'), 'compact');
    // A repeated message of the same connection does not send the branch again.
    receive({kind: 'ready', ready: true});
    assert.equal(published(sent).length, 1);
    // A change of a value sends its record: the path below the branch, the value and the attributes.
    app.data.setItem('_gramlot.settings.lbl_position', 'L', {caption: 'Label'});
    assert.deepEqual(published(sent).at(-1), {topic: 'settings_change', all: true,
        payload: {path: 'lbl_position', evt: 'upd_value_attr', value: 'L', attr: {caption: 'Label'}, index: null}});
    app.data.setItem('_gramlot.settings.grid.density', 'wide');
    assert.deepEqual({path: published(sent).at(-1).payload.path, value: published(sent).at(-1).payload.value},
        {path: 'grid.density', value: 'wide'});
    // A change of the attributes only sends a record too.
    app.data.getNode('_gramlot.settings.lbl_position').setAttr({caption: 'Position'});
    assert.deepEqual(published(sent).at(-1).payload,
        {path: 'lbl_position', evt: 'upd_attrs', value: 'L', attr: {caption: 'Position'}, index: null});
    // A new value and a deletion.
    app.data.setItem('_gramlot.settings.touchMode', 'on');
    assert.deepEqual({path: published(sent).at(-1).payload.path, evt: published(sent).at(-1).payload.evt,
        value: published(sent).at(-1).payload.value}, {path: 'touchMode', evt: 'ins', value: 'on'});
    app.data.popNode('_gramlot.settings.touchMode');
    assert.deepEqual({path: published(sent).at(-1).payload.path, evt: published(sent).at(-1).payload.evt},
        {path: 'touchMode', evt: 'del'});
    // A change outside the branch sends nothing; the page does not deliver settings_change to itself.
    const count = published(sent).length;
    app.data.setItem('other.value', 1);
    assert.equal(published(sent).length, count);
    assert.deepEqual(local, []);
    stop();
    app.data.setItem('_gramlot.settings.lbl_position', 'TL');
    assert.equal(published(sent).length, count);
    app.dispose(); window.close();
});
