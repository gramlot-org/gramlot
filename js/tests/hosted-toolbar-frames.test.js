// The hosted toolbar on Gramlot pages in jsdom: the declarations in the Source, the Data and the family messages.
// `hosted-toolbar.test.js` has the cases of the protocol.
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Gramlot, GramlotBuilder} from '../src/index.js';

const ORIGIN = 'https://studio.test';
const hosted = sent => sent.filter(message => message.channel === 'hostedToolbar').map(message => fromTytx(message.wire));

function start(window, declare) {
    const app = new Gramlot({element: window.document.querySelector('main'), transport: false});
    const builder = new GramlotBuilder();
    declare(builder.root);
    app.src.startSource(builder.source);
    return app;
}
/** Send to `window` the messages of the page `source`. */
function peer(window, source, session, sent) {
    return message => window.dispatchEvent(new window.MessageEvent('message', {source, origin: ORIGIN,
        data: {type: 'gramlot:message', session, ready: true, channels: {hostedToolbar: true}, pageId: session,
            recipient: sent[0]?.session, ...message}}));
}

test('a host page writes the offer of its iframe and sends one activation', () => {
    const window = new JSDOM('<main></main>', {url: `${ORIGIN}/`}).window;
    const app = start(window, root => {
        root.iframe({lazy: false, id: 'app', srcdoc: ''});
        root.dataController({func: 'gramlot_hosted.host', _onStart: true, datapath: 'studio', iframe: 'app', path: '.editor',
            commands: 'save', states: 'dirty', preferences: 'size'});
        root.div({id: 'bar', datapath: 'studio.editor', hidden: '^.commands.save.hidden'});
    });
    const read = path => app.data.getItem(`studio.editor.${path}`);
    assert.deepEqual([read('accepted'), read('commands.save.disabled'), read('states.dirty')], [false, true, false]);
    const frame = window.document.getElementById('app');
    const sent = [];
    frame.contentWindow.postMessage = message => sent.push(message);
    const receive = peer(window, frame.contentWindow, 'child', sent);
    receive({kind: 'hello'});
    receive({kind: 'ready'});
    assert.deepEqual(hosted(sent), [{op: 'request'}]);
    const reply = message => receive({kind: 'message', channel: 'hostedToolbar', wire: toTytx(message)});
    reply({op: 'offer', sequence: 0, commands: {save: true, secret: true}, states: {dirty: true}, preferences: {size: 12}});
    assert.deepEqual(hosted(sent).at(-1), {op: 'accept'});
    assert.deepEqual([read('accepted'), read('commands.save.disabled'), read('states.dirty'), read('preferences.size')],
        [true, false, true, 12]);
    assert.equal(app.data.getNode('studio.editor.commands.secret'), null);
    const bar = window.document.getElementById('bar');
    assert.equal(bar.hidden, false);
    const node = app.dom.getBaseSourceNode(bar);
    const {group, method} = app.src.logicRegistry.resolve('gramlot_hosted.activate', node);
    method.call(group, node, {parameters: {command: 'save'}});
    assert.deepEqual(hosted(sent).filter(message => message.op === 'activate'), [{op: 'activate', id: 'save'}]);
    app.data.setItem('studio.editor.preferences.size', 14);
    assert.deepEqual(hosted(sent).at(-1), {op: 'preference', id: 'size', value: 14, sequence: 1});
    receive({kind: 'close'});
    assert.deepEqual([read('accepted'), read('commands.save.disabled'), read('states.dirty'), read('preferences.size')],
        [false, true, false, null]);
    assert.equal(bar.hidden, true);
    app.dispose(); window.close();
});

test('a child page hides its bar after the acceptance and runs its own action', () => {
    const outer = new JSDOM('<iframe></iframe>', {url: `${ORIGIN}/`}).window;
    const window = outer.document.querySelector('iframe').contentWindow;
    window.document.body.innerHTML = '<main></main>';
    const sent = [];
    outer.postMessage = message => sent.push(message);
    const app = start(window, root => {
        root.dataController({func: 'gramlot_hosted.offer', _onStart: true, datapath: 'editor', accepted_path: '.hosted',
            commands: {save: {action: 'save', enabled: '.canSave'}}, preferences: {size: '.size'}});
        root.div({id: 'bar', datapath: 'editor', hidden: '^.hosted'});
    });
    const calls = [];
    app.addProxy('logic', {save(node, params) { calls.push([node.absDatapath('.'), params]); }});
    app.data.setItem('editor.canSave', true);
    app.data.setItem('editor.size', 12);
    const receive = peer(window, outer, 'host', sent);
    receive({kind: 'hello'});
    receive({kind: 'ready'});
    assert.deepEqual(hosted(sent), []);
    const ask = message => receive({kind: 'message', channel: 'hostedToolbar', wire: toTytx(message)});
    ask({op: 'request'});
    assert.deepEqual(hosted(sent), [{op: 'offer', sequence: 0, commands: {save: true}, states: {}, preferences: {size: 12}}]);
    const bar = window.document.getElementById('bar');
    assert.equal(bar.hidden, false);
    ask({op: 'accept'});
    assert.equal(bar.hidden, true);
    ask({op: 'activate', id: 'save'});
    assert.deepEqual(calls, [['editor', {command: 'save'}]]);
    ask({op: 'preference', id: 'size', value: 14, sequence: 1});
    assert.equal(app.data.getItem('editor.size'), 14);
    ask({op: 'release'});
    assert.equal(app.data.getItem('editor.hosted'), false);
    assert.equal(bar.hidden, false);
    app.dispose(); window.close(); outer.close();
});
