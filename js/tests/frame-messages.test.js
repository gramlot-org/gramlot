import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Gramlot, GramlotBuilder, Bag} from '../src/index.js';

function fixture(child = {}) {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: '', ...child});
    builder.root.iframe({lazy: false, id: 'other', srcdoc: ''});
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
    builder.root.iframe({lazy: false, id: 'child', srcdoc: ''});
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
    app.dispose(); window.close(); outer.close();
});

const registered = sent => sent.filter(x => x.message.channel === 'dataSubscriber').map(x => fromTytx(x.message.wire));
const CHANNELS = {dataSubscriber: true};

test('a page serves a Data path that a child page registers: the current value, then one record for each change', () => {
    const {app, window, sent, receive} = fixture();
    app.data.setItem('_gramlot.settings.lbl_position', 'TC');
    app.data.setItem('_gramlot.settings.grid.density', 'compact');
    const local = [];
    app.subscribe('ext_data_change', payload => local.push(payload));
    receive({kind: 'hello', ready: true, channels: CHANNELS});
    const register = (op, path, request) => receive({kind: 'message', channel: 'dataSubscriber',
        wire: toTytx({op, path, request})});
    const answers = () => registered(sent).filter(message => message.op === 'value');
    assert.deepEqual(published(sent), []);
    // A path with no value answers its request with no record; its first value sends a record.
    register('subscribe', 'missing.value', 1);
    assert.deepEqual(answers(), [{op: 'value', request: 1, record: null}]);
    assert.deepEqual(published(sent), []);
    app.data.setItem('missing.value', 1);
    assert.deepEqual(published(sent), [{topic: 'ext_data_change',
        payload: {path: 'missing.value', evt: 'ins', value: 1, attr: {}, index: 0}}]);
    // The registration of a path with a value answers its request with the current value, to that page only.
    register('subscribe', '_gramlot.settings', 2);
    assert.equal(published(sent).length, 1);
    const {request, record} = answers().at(-1);
    assert.deepEqual({request, path: record.path, evt: record.evt}, {request: 2, path: '_gramlot.settings', evt: 'upd_value'});
    assert.equal(record.value.getItem('lbl_position'), 'TC');
    assert.equal(record.value.getItem('grid.density'), 'compact');
    // A change of a value sends its record: the path in this page, the value and the attributes.
    app.data.setItem('_gramlot.settings.lbl_position', 'L', {caption: 'Label'});
    assert.deepEqual(published(sent).at(-1), {topic: 'ext_data_change',
        payload: {path: '_gramlot.settings.lbl_position', evt: 'upd_value_attr', value: 'L', attr: {caption: 'Label'}, index: null}});
    app.data.setItem('_gramlot.settings.grid.density', 'wide');
    assert.deepEqual({path: published(sent).at(-1).payload.path, value: published(sent).at(-1).payload.value},
        {path: '_gramlot.settings.grid.density', value: 'wide'});
    // A change of the attributes only sends a record too.
    app.data.getNode('_gramlot.settings.lbl_position').setAttr({caption: 'Position'});
    assert.deepEqual(published(sent).at(-1).payload,
        {path: '_gramlot.settings.lbl_position', evt: 'upd_attrs', value: 'L', attr: {caption: 'Position'}, index: null});
    // A new value and a deletion.
    app.data.setItem('_gramlot.settings.touchMode', 'on');
    assert.deepEqual({path: published(sent).at(-1).payload.path, evt: published(sent).at(-1).payload.evt,
        value: published(sent).at(-1).payload.value}, {path: '_gramlot.settings.touchMode', evt: 'ins', value: 'on'});
    app.data.popNode('_gramlot.settings.touchMode');
    assert.deepEqual({path: published(sent).at(-1).payload.path, evt: published(sent).at(-1).payload.evt},
        {path: '_gramlot.settings.touchMode', evt: 'del'});
    // The replacement of the branch above the path sends the registered path.
    app.data.setItem('_gramlot', new Bag({settings: new Bag({lbl_position: 'R'})}));
    assert.deepEqual({path: published(sent).at(-1).payload.path, evt: published(sent).at(-1).payload.evt},
        {path: '_gramlot.settings', evt: 'upd_value'});
    assert.equal(published(sent).at(-1).payload.value.getItem('lbl_position'), 'R');
    // A change outside the registered paths sends nothing; this page does not deliver the records to itself.
    const count = published(sent).length;
    app.data.setItem('other.value', 1);
    assert.equal(published(sent).length, count);
    assert.deepEqual(local, []);
    // After the removal of the registration the page sends nothing more.
    register('unsubscribe', '_gramlot.settings');
    app.data.setItem('_gramlot.settings.lbl_position', 'TL');
    assert.equal(published(sent).length, count);
    app.dispose(); window.close();
});

test('a page writes at the same path the records that its parent page sends with copy', () => {
    const outer = new JSDOM('<iframe></iframe>', {url: 'https://parent.test/'}).window;
    const window = outer.document.querySelector('iframe').contentWindow;
    window.document.body.innerHTML = '<main></main>';
    const toParent = [];
    outer.postMessage = (message, origin) => toParent.push({message, origin});
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: '', copy_paths: '_gramlot.settings'});
    app.src.startSource(builder.source);
    const frame = window.document.getElementById('child');
    const toChild = [];
    frame.contentWindow.postMessage = (message, origin) => toChild.push({message, origin});
    const session = toParent[0].message.session;
    const from = (source, name, message) => window.dispatchEvent(new window.MessageEvent('message', {source,
        origin: 'https://parent.test',
        data: {type: 'gramlot:message', session: name, ready: true, channels: CHANNELS, pageId: name, recipient: session, ...message}}));
    const change = (payload, copy = ['_gramlot.settings']) => from(outer, 'parent-session', {kind: 'message', channel: 'publish',
        wire: toTytx({topic: 'ext_data_change', payload, ...(copy ? {copy} : {})})});
    // A page with no dataSubscriber registers nothing in its parent page.
    from(outer, 'parent-session', {kind: 'hello'});
    from(outer, 'parent-session', {kind: 'ready'});
    assert.deepEqual(registered(toParent), []);
    const seen = [];
    app.subscribe('ext_data_change', (payload, metadata) => seen.push(
        {path: payload.path, pageId: metadata.pageId, value: app.data.getItem(payload.path)}));
    // The record is in the Data before the subscriber runs; the subscriber reads the page that sent it.
    change({path: '_gramlot.settings.touchMode', evt: 'ins', value: 'on', attr: {}, index: null});
    assert.deepEqual(seen, [{path: '_gramlot.settings.touchMode', pageId: 'parent-session', value: 'on'}]);
    // A record with no copy goes to the subscribers only: the Data does not change.
    change({path: 'shared.value', evt: 'ins', value: 1, attr: {}, index: null}, null);
    assert.deepEqual(seen.at(-1), {path: 'shared.value', pageId: 'parent-session', value: null});
    // The page in the iframe with copy_paths receives the current value, then the records that came from
    // the parent page, with copy. The records do not go back to the parent page.
    from(frame.contentWindow, 'child-session', {kind: 'hello'});
    assert.deepEqual(published(toChild).map(({topic, copy, payload}) => [topic, copy, payload.path, payload.value.getItem('touchMode')]),
        [['ext_data_change', ['_gramlot.settings'], '_gramlot.settings', 'on']]);
    change({path: '_gramlot.settings.touchMode', evt: 'upd_attrs', value: 'on', attr: {caption: 'Touch'}, index: null});
    assert.equal(app.data.getNode('_gramlot.settings.touchMode').getAttr('caption'), 'Touch');
    assert.deepEqual(published(toChild).at(-1), {topic: 'ext_data_change', copy: ['_gramlot.settings'],
        payload: {path: '_gramlot.settings.touchMode', evt: 'upd_attrs', value: 'on', attr: {caption: 'Touch'}, index: null}});
    change({path: '_gramlot.settings.touchMode', evt: 'del', value: null, attr: {}, index: null});
    assert.equal(app.data.getNode('_gramlot.settings.touchMode'), null);
    assert.equal(published(toChild).at(-1).payload.evt, 'del');
    assert.deepEqual(published(toParent), []);
    // A repeated message of the same connection does not send the current value again.
    const count = published(toChild).length;
    from(frame.contentWindow, 'child-session', {kind: 'ready'});
    assert.equal(published(toChild).length, count);
    app.dispose(); window.close(); outer.close();
});

test('publish_paths and copy_paths of an iframe send the paths to the page in the frame', () => {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: '', publish_paths: 'shared.a, shared.b', copy_paths: '_gramlot.settings'});
    builder.root.iframe({lazy: false, id: 'other', srcdoc: ''});
    app.src.startSource(builder.source);
    app.data.setItem('shared.a', 1);
    app.data.setItem('_gramlot.settings.lbl_position', 'TC');
    const peer = name => {
        const frame = window.document.getElementById(name);
        const sent = [];
        frame.contentWindow.postMessage = message => sent.push({message});
        const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow,
            origin: 'https://parent.test', data: {type: 'gramlot:message', session: `${name}-session`, ready: true,
                channels: {}, pageId: `${name}-page`, recipient: sent[0]?.message.session, ...message}}));
        return {frame, sent, receive};
    };
    const child = peer('child'), other = peer('other');
    // The two attributes are not HTML attributes of the iframe.
    assert.equal(child.frame.hasAttribute('publish_paths') || child.frame.hasAttribute('copy_paths'), false);
    child.receive({kind: 'hello'}); child.receive({kind: 'ready'});
    other.receive({kind: 'hello'}); other.receive({kind: 'ready'});
    // The page in the frame receives the current value of each path that has a value; copy marks copy_paths.
    assert.deepEqual(published(child.sent).map(({topic, copy, payload}) => [topic, copy, payload.path]),
        [['ext_data_change', undefined, 'shared.a'], ['ext_data_change', ['_gramlot.settings'], '_gramlot.settings']]);
    assert.equal(published(child.sent)[1].payload.value.getItem('lbl_position'), 'TC');
    // Each change goes to the page in the frame; an iframe with no paths receives nothing.
    app.data.setItem('shared.b', 2);
    assert.deepEqual(published(child.sent).at(-1), {topic: 'ext_data_change',
        payload: {path: 'shared.b', evt: 'ins', value: 2, attr: {}, index: 1}});
    app.data.setItem('_gramlot.settings.lbl_position', 'L');
    assert.deepEqual(published(child.sent).at(-1), {topic: 'ext_data_change', copy: ['_gramlot.settings'],
        payload: {path: '_gramlot.settings.lbl_position', evt: 'upd_value', value: 'L', attr: {}, index: null}});
    assert.deepEqual(published(other.sent), []);
    app.dispose(); window.close();
});

test('a browser window opened for the page of an iframe receives publish_paths and copy_paths of the iframe', () => {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', src: '/one/', publish_paths: 'shared.a', copy_paths: '_gramlot.settings'});
    app.src.startSource(builder.source);
    app.data.setItem('shared.a', 1);
    app.data.setItem('_gramlot.settings.lbl_position', 'TC');
    const page = name => {
        const sent = [];
        const popup = {opener: window, location: {origin: 'https://parent.test'}, closed: false,
            postMessage(message) { sent.push({message}); }, close() { this.closed = true; }};
        const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: popup,
            origin: 'https://parent.test', data: {type: 'gramlot:message', session: `${name}-session`, ready: true,
                channels: {}, pageId: `${name}-page`, recipient: sent[0]?.message.session, ...message}}));
        return {popup, sent, receive};
    };
    const opened = [];
    const separate = page('separate'), other = page('other');
    window.open = (...args) => { opened.push(args); return separate.popup; };
    assert.equal(app._frames.openWindow(window.document.getElementById('child'), 'popup'), separate.popup);
    assert.deepEqual(opened, [['https://parent.test/one/', '_blank', 'popup']]);
    separate.receive({kind: 'hello'}); separate.receive({kind: 'ready'});
    other.receive({kind: 'hello'}); other.receive({kind: 'ready'});
    assert.deepEqual(app._frames.children.map(peer => peer.kind), ['popup', 'popup']);
    // The page in the window receives the current values, then each change, as the page in the iframe.
    assert.deepEqual(published(separate.sent).map(({topic, copy, payload}) => [topic, copy, payload.path]),
        [['ext_data_change', undefined, 'shared.a'], ['ext_data_change', ['_gramlot.settings'], '_gramlot.settings']]);
    app.data.setItem('_gramlot.settings.lbl_position', 'L');
    assert.deepEqual(published(separate.sent).at(-1), {topic: 'ext_data_change', copy: ['_gramlot.settings'],
        payload: {path: '_gramlot.settings.lbl_position', evt: 'upd_value', value: 'L', attr: {}, index: null}});
    // A window that `openWindow` did not open receives nothing.
    assert.deepEqual(published(other.sent), []);
    app.dispose(); window.close();
});

test('one change gives one record to a page that receives more than one path with the change', () => {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: '', publish_paths: 'shared', copy_paths: 'shared.inner,_gramlot.settings'});
    app.src.startSource(builder.source);
    app.data.setItem('shared.inner.x', 1);
    app.data.setItem('shared.other', 2);
    app.data.setItem('_gramlot.settings.lbl_position', 'TC');
    const frame = window.document.getElementById('child');
    const sent = [];
    frame.contentWindow.postMessage = message => sent.push({message});
    const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'child-session', ready: true,
            channels: CHANNELS, pageId: 'child-page', recipient: sent[0]?.message.session, ...message}}));
    const register = path => receive({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'subscribe', path})});
    const records = () => published(sent).map(({copy, payload}) => [payload.path, copy]);
    receive({kind: 'hello'}); receive({kind: 'ready'});
    // The connection sends one record for each outermost path; copy has the copy_paths paths at or below it.
    assert.deepEqual(records(), [['shared', ['shared.inner']], ['_gramlot.settings', ['_gramlot.settings']]]);
    // The page registers paths that it receives: no second publication. The current value of each path
    // goes on the channel, for the dataSubscriber of that path only.
    register('_gramlot.settings');
    register('_gramlot.settings.lbl_position');
    register('shared.inner');
    assert.equal(records().length, 2);
    assert.deepEqual(registered(sent).map(({op, record}) => [op, record.path, record.evt]), [
        ['value', '_gramlot.settings', 'upd_value'], ['value', '_gramlot.settings.lbl_position', 'upd_value'],
        ['value', 'shared.inner', 'upd_value']]);
    assert.equal(registered(sent)[1].record.value, 'TC');
    // One change, one record, also with three paths of this page above the change.
    app.data.setItem('_gramlot.settings.lbl_position', 'L');
    assert.deepEqual(records().slice(2), [['_gramlot.settings.lbl_position', ['_gramlot.settings']]]);
    app.data.setItem('shared.inner.x', 3);
    assert.deepEqual(records().slice(3), [['shared.inner.x', ['shared.inner']]]);
    app.data.setItem('shared.other', 4);
    assert.deepEqual(records().slice(4), [['shared.other', undefined]]);
    // The replacement of the branch above gives one record of the outermost path.
    app.data.setItem('shared', new Bag({inner: new Bag({x: 5})}));
    assert.deepEqual(records().slice(5), [['shared', ['shared.inner']]]);
    // A path that the page does not receive yet answers with its current value too, then sends its changes.
    app.data.setItem('extra.value', 1);
    register('extra');
    assert.equal(records().length, 6);
    assert.equal(registered(sent).at(-1).record.path, 'extra');
    app.data.setItem('extra.value', 2);
    assert.deepEqual(records().slice(6), [['extra.value', undefined]]);
    app.dispose(); window.close();
});

test('a page writes the part of a record of a path above a dataSubscriber path or a copy path', () => {
    const outer = new JSDOM('<iframe></iframe>', {url: 'https://parent.test/'}).window;
    const window = outer.document.querySelector('iframe').contentWindow;
    window.document.body.innerHTML = '<main></main>';
    const toParent = [];
    outer.postMessage = (message, origin) => toParent.push({message, origin});
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.dataSubscriber({destination_path: 'prefs.label', ext_path: '_gramlot.settings.lbl_position', parent: true});
    app.src.startSource(builder.source);
    const session = toParent[0].message.session;
    const from = message => window.dispatchEvent(new window.MessageEvent('message', {source: outer,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'parent-session', ready: true,
            channels: CHANNELS, pageId: 'parent-page', recipient: session, ...message}}));
    const change = (payload, copy) => from({kind: 'message', channel: 'publish',
        wire: toTytx({topic: 'ext_data_change', payload, ...(copy ? {copy} : {})})});
    from({kind: 'hello'}); from({kind: 'ready'});
    const seen = [];
    app.subscribe('ext_data_change', payload => seen.push(payload.path));
    // One record of the whole branch: the copy at the same path and the part of the dataSubscriber.
    change({path: '_gramlot.settings', evt: 'upd_value', value: new Bag({lbl_position: 'R', touchMode: 'on'}), attr: {}, index: null},
        ['_gramlot.settings']);
    assert.equal(app.data.getItem('_gramlot.settings.touchMode'), 'on');
    assert.equal(app.data.getItem('prefs.label'), 'R');
    assert.deepEqual(seen, ['_gramlot.settings']);
    // The branch arrives without the value of the dataSubscriber: its local value goes away.
    change({path: '_gramlot.settings', evt: 'upd_value', value: new Bag({touchMode: 'off'}), attr: {}, index: null},
        ['_gramlot.settings']);
    assert.equal(app.data.getNode('prefs.label'), null);
    // The current value of a path that the page registered answers its request on the channel: the
    // dataSubscriber of that path writes it, and no subscriber of ext_data_change runs.
    from({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value', request: registered(toParent)[0].request,
        record: {path: '_gramlot.settings.lbl_position', evt: 'upd_value', value: 'TC', attr: {}, index: null}})});
    assert.equal(app.data.getItem('prefs.label'), 'TC');
    assert.equal(app.data.getNode('_gramlot.settings.lbl_position'), null);
    assert.equal(seen.length, 2);
    // A record above a copy path: the page writes the copy path only.
    change({path: 'shared', evt: 'upd_value', value: new Bag({inner: new Bag({x: 1}), other: 2}), attr: {}, index: null},
        ['shared.inner']);
    assert.equal(app.data.getItem('shared.inner.x'), 1);
    assert.equal(app.data.getNode('shared.other'), null);
    app.dispose(); window.close(); outer.close();
});

test('dataSubscriber writes in its destination path the changes of the ext path of the pages that it names', () => {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: ''});
    builder.root.iframe({lazy: false, id: 'other', srcdoc: ''});
    const pane = builder.root.div({datapath: 'prefs'});
    pane.dataSubscriber({destination_path: '.labels', ext_path: 'shared.labels', iframe: 'child'});
    pane.dataSubscriber({destination_path: '.any', ext_path: 'shared.any', iframe: '*'});
    pane.dataSubscriber({destination_path: '.byPage', ext_path: 'shared.byPage', pageId: 'other-page'});
    app.src.startSource(builder.source);
    const peer = name => {
        const frame = window.document.getElementById(name);
        const sent = [];
        frame.contentWindow.postMessage = message => sent.push({message});
        const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow,
            origin: 'https://parent.test', data: {type: 'gramlot:message', session: `${name}-session`, ready: true,
                channels: CHANNELS, pageId: `${name}-page`, recipient: sent[0]?.message.session, ...message}}));
        const change = payload => receive({kind: 'message', channel: 'publish', wire: toTytx({topic: 'ext_data_change', payload})});
        return {sent, receive, change};
    };
    const child = peer('child'), other = peer('other');
    // A page that did not name the session of this page receives no registration.
    child.receive({kind: 'hello'});
    assert.deepEqual(registered(child.sent), []);
    child.receive({kind: 'ready'});
    other.receive({kind: 'hello'}); other.receive({kind: 'ready'});
    const paths = sent => registered(sent).map(({op, path}) => ({op, path}));
    assert.deepEqual(paths(child.sent), [{op: 'subscribe', path: 'shared.labels'}, {op: 'subscribe', path: 'shared.any'}]);
    assert.deepEqual(paths(other.sent), [{op: 'subscribe', path: 'shared.any'}, {op: 'subscribe', path: 'shared.byPage'}]);
    // The record of the named iframe goes to the destination path; the path below the ext path is kept.
    child.change({path: 'shared.labels', evt: 'upd_value', value: new Bag({position: 'R'}), attr: {}, index: null});
    child.change({path: 'shared.labels.position', evt: 'upd_value', value: 'L', attr: {}, index: null});
    assert.equal(app.data.getItem('prefs.labels.position'), 'L');
    // The same path from a page that the node does not name changes nothing.
    other.change({path: 'shared.labels.position', evt: 'upd_value', value: 'X', attr: {}, index: null});
    assert.equal(app.data.getItem('prefs.labels.position'), 'L');
    // iframe '*' takes the records of all the child pages; pageId takes the records of that page.
    child.change({path: 'shared.any', evt: 'ins', value: 1, attr: {}, index: null});
    assert.equal(app.data.getItem('prefs.any'), 1);
    other.change({path: 'shared.any', evt: 'upd_value', value: 2, attr: {}, index: null});
    assert.equal(app.data.getItem('prefs.any'), 2);
    child.change({path: 'shared.byPage', evt: 'ins', value: 'child', attr: {}, index: null});
    assert.equal(app.data.getNode('prefs.byPage'), null);
    other.change({path: 'shared.byPage', evt: 'ins', value: 'other', attr: {}, index: null});
    assert.equal(app.data.getItem('prefs.byPage'), 'other');
    // The removal of the node removes its registration.
    builder.source.getNode('#2').value.popNode('#0');
    assert.deepEqual(registered(child.sent).at(-1), {op: 'unsubscribe', path: 'shared.labels'});
    app.dispose(); window.close();
});

test('a second dataSubscriber of a registered ext path receives the current value', () => {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: ''});
    const pane = builder.root.div({datapath: 'prefs'});
    pane.dataSubscriber({destination_path: '.first', ext_path: 'shared.labels', iframe: 'child'});
    app.src.startSource(builder.source);
    const frame = window.document.getElementById('child');
    const sent = [];
    frame.contentWindow.postMessage = message => sent.push({message});
    const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'child-session', ready: true,
            channels: CHANNELS, pageId: 'child-page', recipient: sent[0]?.message.session, ...message}}));
    const answer = request => receive({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value', request,
        record: {path: 'shared.labels', evt: 'upd_value', value: 'R', attr: {}, index: null}})});
    receive({kind: 'hello'}); receive({kind: 'ready'});
    assert.deepEqual(registered(sent), [{op: 'subscribe', path: 'shared.labels', request: registered(sent)[0].request}]);
    answer(registered(sent)[0].request);
    assert.equal(app.data.getItem('prefs.first'), 'R');
    // The element made after the connection asks the current value with a new request; the answer reaches its destination.
    pane.dataSubscriber({destination_path: '.second', ext_path: 'shared.labels', iframe: 'child'});
    const [first, second] = registered(sent);
    assert.deepEqual([first.op, second.op, second.path], ['subscribe', 'subscribe', 'shared.labels']);
    assert.notEqual(second.request, first.request);
    receive({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value', request: second.request,
        record: {path: 'shared.labels', evt: 'upd_value', value: 'R', attr: {}, index: null}})});
    assert.equal(app.data.getItem('prefs.second'), 'R');
    assert.equal(app.data.getItem('prefs.first'), 'R');
    app.dispose(); window.close();
});

test('the current value for a second dataSubscriber keeps the local changes of the first', () => {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: ''});
    const pane = builder.root.div({datapath: 'prefs'});
    pane.dataSubscriber({destination_path: '.first', ext_path: 'shared.labels', iframe: 'child'});
    app.src.startSource(builder.source);
    const frame = window.document.getElementById('child');
    const sent = [];
    frame.contentWindow.postMessage = message => sent.push({message});
    const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'child-session', ready: true,
            channels: CHANNELS, pageId: 'child-page', recipient: sent[0]?.message.session, ...message}}));
    const answer = request => receive({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value', request,
        record: {path: 'shared.labels', evt: 'upd_value', value: 'R', attr: {}, index: null}})});
    receive({kind: 'hello'}); receive({kind: 'ready'});
    answer(registered(sent)[0].request);
    app.data.setItem('prefs.first', 'local');
    pane.dataSubscriber({destination_path: '.second', ext_path: 'shared.labels', iframe: 'child'});
    receive({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value', request: registered(sent)[1].request,
        record: {path: 'shared.labels', evt: 'upd_value', value: 'R', attr: {}, index: null}})});
    assert.equal(app.data.getItem('prefs.second'), 'R');
    assert.equal(app.data.getItem('prefs.first'), 'local');
    app.dispose(); window.close();
});

/** A page with one iframe page connected for `dataSubscriber`, and the pane `prefs` that holds the subscribers. */
function subscriberPage(t) {
    const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.iframe({lazy: false, id: 'child', srcdoc: ''});
    const pane = builder.root.div({datapath: 'prefs'});
    pane.dataSubscriber({destination_path: '.first', ext_path: 'shared.labels', iframe: 'child'});
    app.src.startSource(builder.source);
    const frame = window.document.getElementById('child');
    const sent = [];
    frame.contentWindow.postMessage = message => sent.push({message});
    const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'child-session', ready: true,
            channels: CHANNELS, pageId: 'child-page', recipient: sent[0]?.message.session, ...message}}));
    const record = value => ({path: 'shared.labels', evt: 'upd_value', value, attr: {}, index: null});
    // The page in the iframe answers the requests in their order, as it receives them.
    let answered = 0;
    const answer = value => receive({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value',
        request: registered(sent).filter(message => message.op === 'subscribe')[answered++].request,
        record: value === null ? null : record(value)})});
    receive({kind: 'hello'}); receive({kind: 'ready'});
    answer('R');
    const subscribe = name => pane.dataSubscriber({destination_path: '.' + name, ext_path: 'shared.labels', iframe: 'child'});
    const values = names => names.map(name => app.data.getItem('prefs.' + name));
    t.after(() => { app.dispose(); window.close(); });
    return {app, sent, answer, subscribe, values};
}

test('three consecutive new dataSubscribers of one path each receive the current value', t => {
    const {app, sent, answer, subscribe, values} = subscriberPage(t);
    app.data.setItem('prefs.first', 'local');
    for (const name of ['second', 'third', 'fourth']) subscribe(name);
    assert.equal(registered(sent).filter(message => message.op === 'subscribe').length, 4);
    for (const value of ['A', 'B', 'C']) answer(value);
    assert.deepEqual(values(['first', 'second', 'third', 'fourth']), ['local', 'A', 'B', 'C']);
});

test('each new dataSubscriber receives the answer of its own request, also an answer with no value', t => {
    const {app, answer, subscribe, values} = subscriberPage(t);
    for (const name of ['second', 'third', 'fourth']) subscribe(name);
    answer('A');
    app.data.setItem('prefs.second', 'local');
    answer(null);
    answer('C');
    assert.deepEqual(values(['first', 'second', 'third', 'fourth']), ['R', 'local', null, 'C']);
});

test('new dataSubscribers between local changes receive the current value and keep the local changes', t => {
    const {app, answer, subscribe, values} = subscriberPage(t);
    app.data.setItem('prefs.first', 'local 1');
    subscribe('second');
    answer('A');
    app.data.setItem('prefs.second', 'local 2');
    subscribe('third');
    app.data.setItem('prefs.first', 'local 3');
    subscribe('fourth');
    answer('B');
    app.data.setItem('prefs.third', 'local 4');
    answer('C');
    assert.deepEqual(values(['first', 'second', 'third', 'fourth']), ['local 3', 'local 2', 'local 4', 'C']);
});

test('two late dataSubscribers receive their current value when their requests overlap', t => {
    const outer = new JSDOM('<iframe></iframe>', {url: 'https://parent.test/'}).window;
    const window = outer.document.querySelector('iframe').contentWindow;
    window.document.body.innerHTML = '<main></main>';
    const toParent = [];
    outer.postMessage = (message, origin) => toParent.push({message, origin});
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.dataSubscriber({destination_path: 'edit', ext_path: 'record', parent: true});
    app.src.startSource(builder.source);
    const session = toParent[0].message.session;
    const from = message => window.dispatchEvent(new window.MessageEvent('message', {source: outer,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'parent-session', ready: true,
            channels: CHANNELS, pageId: 'parent-page', recipient: session, ...message}}));
    t.after(() => { app.dispose(); outer.close(); });
    from({kind: 'hello'}); from({kind: 'ready'});
    const record = {path: 'record', evt: 'upd_value', value: new Bag({v: 1}), attr: {}, index: null};
    const answer = request => from({kind: 'message', channel: 'dataSubscriber', wire: toTytx({op: 'value', request, record})});
    answer(registered(toParent)[0].request);
    app.data.setItem('edit.v', 42);
    for (const destination_path of ['second', 'third']) {
        builder.root.dataSubscriber({destination_path, ext_path: 'record', parent: true});
    }
    assert.equal(registered(toParent).length, 3);
    for (const {request} of registered(toParent).slice(1)) answer(request);
    assert.deepEqual(['edit', 'second', 'third'].map(path => app.data.getItem(path + '.v')), [42, 1, 1]);
});

test('a record for a dataSubscriber and a copy path writes a copy of its Bag in each destination', () => {
    const outer = new JSDOM('<iframe></iframe>', {url: 'https://parent.test/'}).window;
    const window = outer.document.querySelector('iframe').contentWindow;
    window.document.body.innerHTML = '<main></main>';
    const toParent = [];
    outer.postMessage = (message, origin) => toParent.push({message, origin});
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    builder.root.dataSubscriber({destination_path: 'prefs.settings', ext_path: '_gramlot.settings', parent: true});
    app.src.startSource(builder.source);
    const session = toParent[0].message.session;
    const from = message => window.dispatchEvent(new window.MessageEvent('message', {source: outer,
        origin: 'https://parent.test', data: {type: 'gramlot:message', session: 'parent-session', ready: true,
            channels: CHANNELS, pageId: 'parent-page', recipient: session, ...message}}));
    from({kind: 'hello'}); from({kind: 'ready'});
    from({kind: 'message', channel: 'publish', wire: toTytx({topic: 'ext_data_change',
        payload: {path: '_gramlot.settings', evt: 'upd_value', value: new Bag({touchMode: 'on'}), attr: {}, index: null},
        copy: ['_gramlot.settings']})});
    const copied = app.data.getItem('_gramlot.settings'), subscribed = app.data.getItem('prefs.settings');
    assert.equal(copied.getItem('touchMode'), 'on');
    assert.equal(subscribed.getItem('touchMode'), 'on');
    assert.notEqual(copied, subscribed);
    // A local change of one destination does not reach the other.
    const seen = [];
    app.data.subscribe('copy-test', {any: event => seen.push(event.pathlist.join('.'))});
    subscribed.setItem('touchMode', 'off');
    assert.equal(copied.getItem('touchMode'), 'on');
    assert.deepEqual(seen, ['prefs.settings.touchMode']);
    app.dispose(); window.close(); outer.close();
});

test('dataSubscriber requires the page to subscribe, a literal ext path and a destination path', () => {
    const start = attrs => {
        const window = new JSDOM('<main></main>', {url: 'https://parent.test/'}).window;
        const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
        const builder = new GramlotBuilder();
        builder.root.dataSubscriber(attrs);
        try { app.src.startSource(builder.source); } finally { app.dispose(); window.close(); }
    };
    assert.throws(() => start({destination_path: 'a', ext_path: 'b'}), /requires parent, iframe or pageId/);
    assert.throws(() => start({destination_path: 'a', ext_path: '.b', parent: true}), /literal ext path/);
    assert.throws(() => start({destination_path: 'a', ext_path: 'b', parent: 'yes'}), /invalid value for attribute 'parent'/);
});

test('onStarted runs once per ready child session and can publish immediately', () => {
    const {app, window, frame, sent, receive} = fixture({
        onStarted: "this.SET('started', pageId); this.builder.binding.gramlot.publish('childStarted', {pageId})",
    });
    const starts = [];
    app.subscribe('childStarted', ({pageId}) => {
        starts.push(pageId);
        app.publish({topic: 'initialize', iframe: 'child'}, {pageId});
    });
    frame.dispatchEvent(new window.Event('load'));
    receive({kind: 'hello', ready: false});
    assert.equal(app.data.getItem('started'), null);
    receive({kind: 'ready'});
    receive({kind: 'hello'});
    receive({kind: 'ready'});
    assert.equal(app.data.getItem('started'), 'child-page');
    receive({kind: 'hello', session: 'replacement', pageId: 'new-child'});
    assert.deepEqual(starts, ['child-page', 'new-child']);
    assert.deepEqual(sent.filter(x => x.message.channel === 'publish').map(x => x.message.recipient),
        ['child-session', 'replacement']);
    app.dispose(); window.close();
});
