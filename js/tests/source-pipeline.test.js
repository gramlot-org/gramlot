import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {
    SourceBag,
    SourceBagNode,
    sourceBagToTytx,
} from '@genrojs/builders';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import {answerText} from './helpers/rpc-answer.js';

function wire(author) { const builder = new GramlotBuilder(); author(builder.root); return builder.toTytx(); }
/** A fake server: `call` answers `main` and the remote Sources from the given functions, in the response envelope. */
function envelope({main, source, ...rest}) {
    return {close() {}, dispose() {}, ...rest, async call(text, signal) {
        const {id, contentType, name, params} = fromTytx(text);
        const value = name === 'main' ? await main() : await source(name, params, signal);
        return answerText({id, contentType, value});
    }};
}

function appWith(transport) {
    const document = new JSDOM('<div id="gramlot-root"></div>').window.document;
    return new Gramlot({document, pageId: 'test', transport: envelope(transport)});
}
test('registered SourceBag root and branches survive JSON and MessagePack and bind in place', () => {
    for (const transport of ['json', 'msgpack']) {
        const authored = new GramlotBuilder();
        authored.root.section().span('text');
        const runtime = new GramlotBuilder();
        const payload = sourceBagToTytx(authored.source, {transport});
        const restored = fromTytx(payload, transport === 'json' ? null : transport);
        const section = restored.getNodes()[0];
        const branch = section.value;
        const leaf = branch.getNodes()[0];

        assert.ok(restored instanceof SourceBag, `${transport} root`);
        assert.ok(branch instanceof SourceBag, `${transport} branch`);
        assert.ok(section instanceof SourceBagNode, `${transport} parent node`);
        assert.ok(leaf instanceof SourceBagNode, `${transport} leaf node`);
        assert.equal(section.nodeTag, 'section');
        assert.equal(leaf.nodeTag, 'span');
        assert.equal(leaf.value, 'text');
        assert.equal(restored.bindBuilder(runtime), restored);
        assert.equal(restored.getNodes()[0], section);
        assert.equal(section.value, branch);
        assert.equal(branch.getNodes()[0], leaf);
        assert.equal(section.builder, runtime);
        assert.equal(leaf.builder, runtime);
    }
});

test('recipes are outside the active grammar', () => {
    assert.equal(new GramlotBuilder().root.recipe, undefined);
});

test('main inserts the complete Source tree with one observed event', async () => {
    const app = appWith({main: async () => wire(root => root.div('homer').span('bart'))});
    const observed = [];
    app.src.source.subscribe('test', {any: event => observed.push(event.evt)});
    await app.start();
    assert.deepEqual(observed, ['ins']);
    assert.equal(app.src.renderer.destination.textContent, 'homerbart');
    assert.ok(app.src.builder instanceof GramlotBuilder);
    app.dispose();
});

test('failed Source decoding never poisons the initial Source', async () => {
    let value = toTytx(new Bag());
    const app = appWith({main: async () => value});
    let count = 0;
    app.src.source.subscribe('test', {any: () => count++});
    await assert.rejects(app.start(), /SourceBag/);
    assert.equal(count, 0);
    assert.equal(app.src.source.getNodes().length, 0);
    assert.equal(app.src.renderer.records.size, 0);
    value = wire(root => root.div('retry'));
    await app.start();
    assert.equal(app.src.renderer.destination.textContent, 'retry');
    app.dispose();
});

test('remote blocks replace children; failure preserves mounted identities', async () => {
    let response = wire(root => root.div('remote').span('bart'));
    const app = appWith({main: async () => wire(root => root.section(null, {id: 'slot'}).span('old')),
        source: async () => response});
    await app.start();
    const target = app.src.source.getItem('main').getNodes()[0];
    let events = 0;
    app.src.source.subscribe('remote-test', {any: () => events++});
    await app.src.remoteSource(target, 'details', {});
    assert.equal(events, 1);
    assert.equal(app.src.renderer.destination.textContent, 'remotebart');
    const mounted = app.src.renderer.destination.querySelector('#slot');
    const oldValue = target.value;
    response = toTytx(new Bag());
    await assert.rejects(app.src.remoteSource(target, 'details'), /SourceBag/);
    assert.equal(target.value, oldValue);
    assert.equal(app.src.renderer.destination.querySelector('#slot'), mounted);
    assert.equal(events, 1);
    assert.equal(app.src.renderer.records.get(target).cleanup.length, 0);
    app.dispose();
});

test('remote requests of a node run one at a time, the last call wins and disposal blocks late completion', async () => {
    const responses = [];
    const sent = [];
    const app = appWith({main: async () => wire(root => root.div('old')),
        source: (method, params) => new Promise(resolve => { sent.push([method, params.text]); responses.push(resolve); })});
    await app.start();
    const target = app.src.source.getItem('main').getNodes()[0];
    // A search typed "rom" on a slow server: "r" is in flight, "ro" is replaced by "rom".
    const a = app.src.remoteSource(target, 'details', {text: 'r'});
    const b = app.src.remoteSource(target, 'details', {text: 'ro'});
    const c = app.src.remoteSource(target, 'search', {text: 'rom'});
    assert.equal(await b, undefined);
    assert.equal(responses.length, 1);
    assert.equal(target.requests.pending, true);
    responses[0](wire(root => root.span('first')));
    // The flag is set: the answer of "r" is discarded.
    assert.equal(await a, false);
    assert.equal(app.src.renderer.destination.textContent, 'old');
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.deepEqual(sent, [['details', 'r'], ['search', 'rom']]);
    responses[1](wire(root => root.span('new')));
    assert.equal(await c, true);
    assert.equal(app.src.renderer.destination.textContent, 'new');
    const pending = app.src.remoteSource(target, 'details');
    app.dispose();
    responses[2](wire(root => root.span('too late')));
    assert.equal(await pending, false);
    assert.equal(app.src.renderer.records.size, 0);
});

test('removing remote owner prevents late insertion', async () => {
    let resolve;
    const app = appWith({main: async () => wire(root => root.div('old')),
        source: () => new Promise(done => { resolve = done; })});
    await app.start();
    const target = app.src.source.getItem('main').getNodes()[0];
    const pending = app.src.remoteSource(target, 'details');
    app.src.source.getItem('main').popNode(target.label);
    resolve(wire(root => root.span('gone')));
    assert.equal(await pending, false);
    assert.equal(app.src.renderer.destination.textContent, '');
    app.dispose();
});


test('pipeline requires the registered SourceBag contract, without ordinary Bag coercion', async () => {
    const app = appWith({main: async () => toTytx(new Bag())});
    await assert.rejects(app.start(), /SourceBag/);
    assert.equal(app.src.source.getNodes().length, 0);
    app.dispose();
});

test('typed transport retains Source tags, scalar values and builder ownership', async () => {
    const app = appWith({main: async () => wire(root => root.section().span('text'))});
    await app.start();
    const body = app.src.source.getItem('main');
    const section = body.getNodes()[0];
    const leaf = section.value.getNodes()[0];
    assert.ok(body instanceof SourceBag);
    assert.ok(section.value instanceof SourceBag);
    assert.ok(leaf instanceof SourceBagNode);
    assert.equal(leaf.nodeTag, 'span');
    assert.equal(leaf.value, 'text');
    assert.equal(leaf.attr.tag, undefined);
    assert.equal(leaf.attr._text, undefined);
    assert.equal(leaf.builder, app.src.builder);
    leaf.setValue('changed');
    assert.equal(app.src.renderer.destination.textContent, 'changed');
    app.dispose();
});

test('_internal holds a node internal state that fires no Source event and is not serialized', () => {
    const builder = new GramlotBuilder();
    builder.root.div('homer', {id: 'panel'});
    builder.root.div('marge');
    const [node, other] = builder.source.getNodes();
    const before = builder.toTytx();
    const observed = [];
    builder.source.subscribe('test', {any: event => observed.push(event.evt)});
    assert.equal(node._internal, node._internal);
    node._internal.draft = {text: 'bart', value: 'B'};
    node._internal.draft.text = 'lisa';
    assert.deepEqual(node._internal, {draft: {text: 'lisa', value: 'B'}});
    assert.deepEqual(observed, []);
    assert.equal(Object.hasOwn(node, '_internal'), false);
    assert.equal(node.getAttr('_internal'), null);
    assert.deepEqual(other._internal, {});
    assert.equal(builder.toTytx(), before);
});
