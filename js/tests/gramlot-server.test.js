import {collectionStyles} from './helpers/collection-styles.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceTarget} from '@genrojs/builders';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {mkdtemp, mkdir, writeFile, symlink, rm} from 'node:fs/promises';
import {inflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {Bag} from '@genrojs/bag';
import {join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {GramlotServer, Exposed, Page, GramlotBuilder, PageExpired, ServerCapacity, PageNotFound, SourceNotFound, EndpointNotFound,
    InvalidRequest, NotAuthenticated, NotAuthorized, NAME_SYNTAX, NameSyntax} from '../src/server/index.js';
import {GramlotFileServer, pageModuleName} from '../src/server/gramlot-file-server.js';
import {InvalidResourceName} from '../src/server/resources.js';
import {themeBackgroundStyles} from '../src/server/theme-backgrounds.js';
import {pageLoadingStyle, loadingThemeScript} from '../src/page-loading.js';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {SourceBag, sourceBagFromTytx} from '@genrojs/builders';
import {decodeAnswer} from './helpers/rpc-answer.js';
import {readAnswer} from '../src/documents.js';

const pages = fileURLToPath(new URL('./fixtures/pages/', import.meta.url));

/** The decoded response envelope of one call. */
const call = async (server, pageId, contentType, name, params = {}, options = {}) =>
    decodeAnswer(await server.call(toTytx({id: 'r1', pageId, contentType, name, params}), options));
const main = (server, pageId, options) => call(server, pageId, 'source', 'main', {}, options);
const code = async response => (await response).error?.code;

test('file server: bootstrap and async main, identity, fresh page state and cleanup', async () => {
    const server = new GramlotFileServer(pages);
    const opened = await server.openPage('/', {owner: 'alice'});
    assert.ok(opened.html.includes('id="gramlot-root"'));
    assert.ok(opened.html.includes('name="viewport" content="width=device-width,initial-scale=1"'));
    assert.ok(!opened.html.includes('homer'));
    assert.ok(opened.html.includes(opened.pageId));
    assert.ok(opened.html.includes('"closeUrl":"/gramlot/close"'));
    assert.ok(opened.html.includes(`<script type="module" nonce="${opened.nonce}">`));
    assert.notEqual(opened.nonce, opened.pageId);
    assert.ok(!opened.html.includes('<link'));
    assert.equal(await code(main(server, opened.pageId, {owner: 'bob'})), 'page_expired');
    // The source answer is the envelope line and one GramlotBuilderBag block, the Source (GC-230 §020).
    const answer = await server.call(toTytx({id: 'r1', pageId: opened.pageId, contentType: 'source',
        name: 'main', params: {}}), {owner: 'alice'});
    assert.deepEqual(JSON.parse(answer.split('\n')[0]), {__envelope: {id: 'r1', contentType: 'source', __blocks: 1}});
    assert.deepEqual(JSON.parse(answer.split('\n')[1]), {__cls: 'GramlotBuilderBag'});
    const bag = decodeAnswer(answer).value.bindBuilder(new GramlotBuilder());
    assert.ok(bag instanceof SourceBag);
    assert.equal(bag.getNodes()[0].attr._text, 'homer');
    assert.equal(bag.getNodes()[0].value.getNodes()[0].value, 'bart');
    server.closePage(opened.pageId, {owner: 'bob'});
    assert.equal(server.pages.size, 1);
    server.closePage(opened.pageId, {owner: 'alice'});
    assert.equal(await code(main(server, opened.pageId, {owner: 'alice'})), 'page_expired');
    class StatefulPage extends Page {
        count = 0;
        main(root) { root.div(String(++this.count), {id: this.pageId}); }
    }
    class MemoryServer extends GramlotServer {
        async resolvePage() { return StatefulPage; }
        async resolveResources() { return {css: [], js: []}; }
    }
    const memory = new MemoryServer();
    const {pageId} = await memory.openPage('/');
    for (let i = 0; i < 2; i++) {
        const node = (await main(memory, pageId)).value.getNodes()[0];
        assert.equal(node.value, '1');
        assert.equal(node.attr.id, pageId);
    }
});

// The Python page tests/fixtures/pages/index.py and the JavaScript page fixtures/pages/index.js are the same page.
const PYTHON_ANSWERS = `
import asyncio, json, sys
from genro_tytx import to_tytx
from gramlot.server import GramlotFileServer
async def answers():
    server = GramlotFileServer("tests/fixtures/pages")
    page_id = (await server.open_page("/")).page_id
    calls = [("source", "main", {}), ("source", "check_fragment", {"text": "lisa"})]
    return [await server.call(to_tytx({"id": "r1", "pageId": page_id, "contentType": kind, "name": name, "params": params}))
            for kind, name, params in calls]
print(json.dumps(asyncio.run(answers())))
`;

/** The answers of the Python server and of the JavaScript server to the same calls of the same page. */
async function serverAnswers() {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const python = JSON.parse(execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', PYTHON_ANSWERS],
        {cwd: root, env: {...process.env, PYTHONPATH: `${root}/src`}, encoding: 'utf8'}));
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    const calls = [['source', 'main', {}], ['source', 'check_fragment', {text: 'lisa'}]];
    const javascript = [];
    for (const [contentType, name, params] of calls) {
        javascript.push(await server.call(toTytx({id: 'r1', pageId, contentType, name, params})));
    }
    return {python, javascript};
}

test('the Python and JavaScript servers answer the same Source fragment with the same Bag block', async () => {
    const {python, javascript} = await serverAnswers();
    assert.ok(javascript[1].includes('"lisa"'));
    assert.equal(javascript[1], python[1]);
});

test('the Python and JavaScript servers answer the same main with the same Bag block', async () => {
    const {python, javascript} = await serverAnswers();
    assert.equal(javascript[0], python[0]);
});

// The core servers send no Data block in a main answer (GC-101-320, amendment 11.133).
test('a main answer of the Python and JavaScript servers carries only the Source block', async () => {
    const {python, javascript} = await serverAnswers();
    for (const answer of [python[0], javascript[0]]) {
        assert.equal(JSON.parse(answer.split('\n')[0]).__envelope.__blocks, 1);
        assert.equal(readAnswer(answer)[1].length, 1);
    }
});

const parity = fileURLToPath(new URL('./fixtures/parity/', import.meta.url));

// The Python page js/tests/fixtures/parity/server-resolver.py and the JavaScript page server-resolver.js are the same page.
const PYTHON_RESOLVER_ANSWER = `
import asyncio, sys
from genro_tytx import to_tytx
from gramlot.server import GramlotFileServer
async def answer():
    server = GramlotFileServer(sys.argv[1])
    page_id = (await server.open_page("/server-resolver")).page_id
    return await server.call(to_tytx({"id": "r1", "pageId": page_id, "contentType": "data", "name": "levels", "params": {}}))
print(asyncio.run(answer()), end="")
`;

test('the Python and JavaScript servers answer the same server resolver with the same payload', async () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const python = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', PYTHON_RESOLVER_ANSWER, parity],
        {cwd: root, env: {...process.env, PYTHONPATH: `${root}/src`}, encoding: 'utf8'});
    const server = new GramlotFileServer(parity);
    const {pageId} = await server.openPage('/server-resolver');
    const javascript = await server.call(toTytx({id: 'r1', pageId, contentType: 'data', name: 'levels', params: {}}));
    // A token is payload.expiry.signature (genro-toolbox signing): the payload is compressed with zlib, and the
    // signature depends on the secret of the page. The answers compare with each payload decompressed.
    const payloads = text => text.replace(/::RSLV:([A-Za-z0-9_-]+)\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+/g,
        (match, payload) => '::RSLV:' + inflateSync(Buffer.from(payload, 'base64url')).toString('utf8'));
    assert.match(payloads(javascript), /"resolver_module":"gramlot_page_[0-9a-f]{16}"/);
    assert.equal(payloads(javascript), payloads(python));
});

test('the page module name is the same for the Python and JavaScript files of a page, and differs between folders', async () => {
    const root = await mkdtemp(join(tmpdir(), 'gramlot-page-module-'));
    try {
        for (const folder of ['a', 'b']) {
            await mkdir(join(root, folder));
            for (const name of ['index.py', 'index.js']) await writeFile(join(root, folder, name), '');
        }
        const name = file => pageModuleName(join(root, file));
        assert.match(name('a/index.js'), /^gramlot_page_[0-9a-f]{16}$/);
        assert.equal(name('a/index.js'), name('a/index.py'));
        assert.notEqual(name('a/index.js'), name('b/index.js'));
        const python = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c',
            'import sys; from gramlot.server import page_module_name; print(page_module_name(sys.argv[1]), end="")',
            join(root, 'a/index.py')], {env: {...process.env, PYTHONPATH: fileURLToPath(new URL('../../src', import.meta.url))},
            encoding: 'utf8'});
        assert.equal(python, name('a/index.js'));
    } finally {
        await rm(root, {recursive: true, force: true});
    }
});

test('a Bag result is the block of the fixture bag.jsonl, as in tests/test_documents.py', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    const bag = new Bag();
    bag.setItem('a', 1);
    const answer = await server.call(toTytx({id: '3', pageId, contentType: 'data', name: 'check_endpoint', params: {value: bag}}));
    assert.equal(answer, readFileSync(new URL('./fixtures/jsonl/bag.jsonl', import.meta.url), 'utf8'));
});

test('JS Source is readable by Python using the same Bag wire contract', () => {
    const builder = new GramlotBuilder();
    const source = builder.root;
    const panel = source.div('homer', {class_: 'family', data_name: 'simpson'});
    panel.span('bart');
    const ref = builder.reference(panel);
    assert.deepEqual(builder.reference(panel), {$gramlotRef: ref.$gramlotRef, kind: 'node'});
    assert.throws(() => builder.reference(source), /requires an element/);
    const result = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c',
        'import sys,json; import gramlot; from genro_builders.builder import SourceBag; from genro_tytx import from_tytx; b=from_tytx(sys.stdin.read()); assert isinstance(b,SourceBag); ' +
        'n=b.nodes[0]; print(json.dumps([n.attr, n.value.nodes[0].value]))'],
        {input: builder.toTytx(), encoding: 'utf8'});
    const [attrs, child] = JSON.parse(result);
    assert.equal(attrs.__ref, ref.$gramlotRef);
    assert.equal(attrs.class_, 'family');
    assert.equal(attrs.data_name, 'simpson');
    assert.equal(child, 'bart');
    assert.equal(source.div('x', {color: 'red'}).attr.color, 'red');
    assert.throws(() => source.br().span('x'), /child|void|allowed/i);
});

test('a Source node given as an attribute value becomes a reference at serialization (#241)', () => {
    const builder = new GramlotBuilder();
    const panel = sourceTarget(builder.root.div('homer'));
    const created = sourceTarget(builder.root.button('Created', {target: panel}));
    const later = sourceTarget(builder.root.button('Later'));
    later.setAttr({target: panel});
    assert.equal(created.getAttr('target'), panel);
    assert.equal(later.getAttr('target'), panel);
    const restored = fromTytx(builder.toTytx());
    const descriptor = {$gramlotRef: panel.getAttr('__ref'), kind: 'node'};
    assert.deepEqual(created.getAttr('target'), descriptor);
    assert.deepEqual(later.getAttr('target'), descriptor);
    assert.equal(restored.getNodes()[0].getAttr('__ref'), descriptor.$gramlotRef);
    assert.deepEqual(restored.getNodes().slice(1).map(node => node.getAttr('target')), [descriptor, descriptor]);
});

test('a Source node given as an attribute value becomes a reference at static render (#241)', () => {
    const builder = new GramlotBuilder();
    const panel = sourceTarget(builder.root.div('homer', {id: 'panel'}));
    const later = sourceTarget(builder.root.button('Later'));
    later.setAttr({target: panel});
    const html = builder.renderer_html.render(later);
    assert.deepEqual(later.getAttr('target'), {$gramlotRef: panel.getAttr('__ref'), kind: 'node'});
    assert.equal(html.includes('target'), false);
});

test('#126: the starting HTML holds the page with the theme mode and background', async () => {
    // The same text as tests/test_gramlot_server.py, byte for byte.
    class ThemePage extends Page { main() {} }
    class MemoryServer extends GramlotServer {
        async resolvePage() { return ThemePage; }
        async resolveResources() { return {css: [], js: []}; }
    }
    const {html,nonce} = await new MemoryServer().openPage('/');
    assert.ok(html.includes('<html data-gramlot-library-source="cdn" data-gramlot-theme-root="/themes/" ' +
        'data-gramlot-loading="hidden"><head><meta charset="utf-8"/>' +
        '<meta name="viewport" content="width=device-width,initial-scale=1"/>' +
        `<style>${pageLoadingStyle}</style>` +
        `<script nonce="${nonce}">${loadingThemeScript}</script>` +
        `<style>${themeBackgroundStyles['gramlot-base']}</style><title>`), html.slice(0, 400));
    ThemePage.themeGroup = 'shared';
    const grouped = await new MemoryServer().openPage('/');
    assert.ok(grouped.html.includes(`<script nonce="${grouped.nonce}" data-theme-group="shared">`));
    for (const theme of [false, 'gramlot-index']) {
        ThemePage.css_theme = theme;
        const {html} = await new MemoryServer().openPage('/');
        assert.ok(html.includes(`<style>${pageLoadingStyle}</style><title>`));
        assert.ok(!html.includes('color-scheme'));
    }
});

test('page isolation, expiration, capacity and bootstrap escaping', async () => {
    class CustomPage extends Page {
        static title = '</title><script>bad</script>';
        main(root) { root.div('ok'); }
    }
    class MemoryServer extends GramlotServer {
        async resolvePage() { return CustomPage; }
        async resolveResources() { return {css: ['/x" onload="bad'], js: []}; }
    }
    const server = new MemoryServer({maxPages: 1, runtimeUrl: '/x</script>.js'});
    const {pageId, html} = await server.openPage('/');
    assert.ok(!html.includes('<script>bad'));
    assert.ok(!html.includes('/x</script>'));
    assert.ok(html.includes('&lt;/title&gt;'));
    // The CSS URLs are JSON inside the module script (S07, D9): no attribute to break out of.
    assert.ok(!html.includes('<link'));
    const css = ['/themes/gramlot-base/theme.css', ...collectionStyles(), '/x" onload="bad'];
    assert.ok(html.includes('"css":' + JSON.stringify(css)));
    await assert.rejects(server.openPage('/'), ServerCapacity);
    server.pages.get(pageId).expires = 0;
    assert.equal(await code(main(server, pageId)), 'page_expired');
    await server.openPage('/');
    const other = new MemoryServer();
    assert.equal(other.pages.size, 0);
});

test('server rejects non-expiring TTL and invalid registry capacity', () => {
    for (const pageTtl of [Infinity, NaN, 1e308, '30', 0]) {
        assert.throws(() => new GramlotServer({pageTtl}), TypeError);
    }
    for (const maxPages of [Infinity, 1.5, '2', 0]) {
        assert.throws(() => new GramlotServer({maxPages}), TypeError);
    }
});

test('file loader rejects traversal, missing pages, symlink escapes and invalid classes', async () => {
    const server = new GramlotFileServer(pages);
    for (const path of ['/../index', '/index.js', '/missing', '/a//b', '/index_aux']) {
        await assert.rejects(server.openPage(path), PageNotFound);
    }
    const directory = await mkdtemp(join(tmpdir(), 'gramlot-server-'));
    try {
        await writeFile(join(directory, 'package.json'), '{"type":"module"}');
        await writeFile(join(directory, 'index.js'), 'export class Page {}');
        await symlink(join(pages, 'index.js'), join(directory, 'escape.js'));
        const temporary = new GramlotFileServer(directory);
        await assert.rejects(temporary.openPage('/escape'), PageNotFound);
        await assert.rejects(temporary.openPage('/'), /subclass/);
    } finally { await rm(directory, {recursive: true, force: true}); }
});

test('call: main and fragments build their Source; unknown names are not_found', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    const response = await main(server, pageId);
    assert.deepEqual(Object.keys(response), ['id', 'contentType', 'value']);
    assert.equal(response.id, 'r1');
    assert.equal(response.contentType, 'source');
    assert.equal(response.value.getNodes()[0].attr._text, 'homer');
    for (const params of [{}, {text: 'other'}]) {
        const fragment = (await call(server, pageId, 'source', 'check_fragment', params)).value;
        assert.equal(fragment.getNodes()[0].value, params.text ?? 'check');
    }
    for (const [contentType, name, errorName] of [['source', 'nope', 'SourceNotFound'], ['source', 'check_endpoint', 'SourceNotFound'],
        ['data', 'nope', 'EndpointNotFound'], ['data', 'main', 'EndpointNotFound'], ['data', 'check_fragment', 'EndpointNotFound']]) {
        const {error} = await call(server, pageId, contentType, name);
        assert.equal(error.code, 'not_found');
        assert.equal(error.name, errorName);
    }
    assert.deepEqual((await call(server, pageId, 'data', 'nope')).error,
        {code: 'not_found', name: 'EndpointNotFound', message: 'Unknown endpoint: nope'});
});

test('call: endpoints return typed values through the envelope', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/', {owner: 'one'});
    // The date crosses the envelope typed (::D) and comes back as the same typed value.
    for (const value of [3, 'x', new Date(Date.UTC(2020, 0, 1))]) {
        const response = await call(server, pageId, 'data', 'check_endpoint', {value}, {owner: 'one'});
        assert.deepEqual(response, {id: 'r1', contentType: 'data', value});
    }
    assert.equal(await code(call(server, pageId, 'data', 'check_endpoint', {value: 3}, {owner: 'two'})), 'page_expired');
    server.closePage(pageId, {owner: 'one'});
    assert.equal(await code(call(server, pageId, 'data', 'check_endpoint', {value: 3}, {owner: 'one'})), 'page_expired');
});

test('call: a server resolver in an answer is signed for its page and runs with the resolver request', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    const {pageId: otherId} = await server.openPage('/');
    // The browser keeps a signed token as a ServerSideResolver and sends back its exact payload.
    let payload = (await call(server, pageId, 'data', 'check_resolver')).value.getNode('level').resolver.payload;
    assert.match(payload, /^::RSLV:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+$/);
    for (const depth of [1, 2]) {
        const level = (await call(server, pageId, 'resolver', 'load', {payload})).value;
        assert.equal(level.getItem('depth', true), depth);
        payload = level.getNode('next').resolver.payload;
        assert.match(payload, /^::RSLV:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+$/);
    }
    const loaded = await call(server, pageId, 'resolver', 'load', {payload, kwargs: {depth: 5}});
    assert.equal(loaded.value.getItem('depth', true), 5);
    const body = payload.slice('::RSLV:'.length);
    const unsigned = '::RSLV:{"resolver_module": "gramlot.conformance", "resolver_class": "CheckResolver", "args": [], "kwargs": {"depth": 9}}';
    const changed = '::RSLV:' + (body[0] === 'A' ? 'B' : 'A') + body.slice(1);
    for (const refused of [changed, unsigned, 'x', undefined]) {
        assert.equal(await code(call(server, pageId, 'resolver', 'load', {payload: refused})), 'not_authorized');
    }
    assert.equal(await code(call(server, otherId, 'resolver', 'load', {payload})), 'not_authorized');
    assert.equal(await code(call(server, pageId, 'resolver', 'other', {payload})), 'not_found');
});

test('call: auth is closed by default and evaluateAuth decides', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    assert.deepEqual((await call(server, pageId, 'data', 'check_endpoint_auth')).error,
        {code: 'not_authenticated', name: 'NotAuthenticated', message: 'Access refused: check_endpoint_auth'});
    assert.equal((await call(server, pageId, 'data', 'check_endpoint', {value: 1})).value, 1);
    for (const [outcome, expected] of [[null, {value: 'allowed'}], ['not_authorized', 'not_authorized']]) {
        const rules = [];
        const custom = new (class extends GramlotFileServer {
            evaluateAuth(rule, {owner, identity}) { rules.push([rule, owner, identity]); return outcome; }
        })(pages);
        const opened = await custom.openPage('/', {owner: 'one'});
        const response = await call(custom, opened.pageId, 'data', 'check_endpoint_auth', {},
            {owner: 'one', identity: 'avatar'});
        if (outcome === null) assert.equal(response.value, 'allowed');
        else assert.equal(response.error.code, expected);
        assert.deepEqual(rules, [['admin', 'one', 'avatar']]);
        // A call without identity passes null: the server keeps nothing of an earlier call.
        await call(custom, (await custom.openPage('/', {owner: 'one'})).pageId, 'data', 'check_endpoint_auth', {},
            {owner: 'one'});
        assert.deepEqual(rules.at(-1), ['admin', 'one', null]);
    }
});

test('call: evaluateAuth outside its three outcomes is application_error', async () => {
    const server = new (class extends GramlotFileServer {
        evaluateAuth() { return 'maybe'; }
    })(pages);
    const {pageId} = await server.openPage('/');
    assert.deepEqual((await call(server, pageId, 'data', 'check_endpoint_auth')).error,
        {code: 'application_error', name: 'TypeError',
            message: "evaluateAuth must return null, 'not_authenticated' or 'not_authorized'"});
});

class ElementAuthPage extends Page {
    main(root) {
        root.p('public');
        root.div(null, {auth: 'admin'}).span('nested');
    }
}

test('call: an element whose auth rule is refused never reaches the client', async () => {
    const server = memoryServer(ElementAuthPage);
    const value = (await main(server, (await server.openPage('/')).pageId)).value;
    assert.deepEqual(value.getNodes().map(node => [node.nodeTag, node.value]), [['p', 'public']]);
    const fileServer = new GramlotFileServer(pages);
    const fragment = (await call(fileServer, (await fileServer.openPage('/')).pageId, 'source', 'check_fragment_auth')).value;
    assert.deepEqual(fragment.getNodes().map(node => [node.nodeTag, node.value]), [['span', 'check-public']]);
});

test('call: an evaluator that allows keeps every element', async () => {
    const rules = [];
    const server = new (class extends GramlotServer {
        async resolvePage() { return ElementAuthPage; }
        async resolveResources() { return {css: [], js: []}; }
        evaluateAuth(rule, {owner}) { rules.push([rule, owner]); return null; }
    })();
    const {pageId} = await server.openPage('/', {owner: 'one'});
    const value = (await main(server, pageId, {owner: 'one'})).value;
    assert.deepEqual(value.getNodes().map(node => node.nodeTag), ['p', 'div']);
    assert.equal(value.getNodes()[1].attr.auth, undefined);
    assert.equal(value.getNodes()[1].value.getNodes()[0].value, 'nested');
    assert.deepEqual(rules, [[null, 'one'], ['admin', 'one']]);
});

test('call: a non-string auth attribute is application_error', async () => {
    class NumberAuthPage extends Page {
        main(root) { root.p('number', {auth: 3}); }
    }
    const server = memoryServer(NumberAuthPage);
    assert.deepEqual((await main(server, (await server.openPage('/')).pageId)).error,
        {code: 'application_error', name: 'TypeError', message: "p 'p_0': 'auth' must be a string rule, not number"});
});

test('GramlotBuilder.toTytx leaves out the refused elements during serialization; without evaluator it keeps all', () => {
    const authored = options => {
        const builder = new GramlotBuilder('main', options);
        builder.root.p('public');
        builder.root.div(null, {auth: 'admin'}).span('nested');
        builder.root.svg({width: 10}).circle({r: 3, auth: 'admin'});
        return builder;
    };
    const plain = authored();
    assert.equal(plain.auth, null);
    assert.equal(plain.toTytx(), toTytx(plain.source));
    const allowing = authored({auth: () => null});
    const kept = fromTytx(allowing.toTytx());
    assert.deepEqual(kept.getNodes().map(node => node.nodeTag), ['p', 'div', 'svg']);
    assert.equal(kept.getNodes()[1].attr.auth, undefined);
    assert.equal(kept.getNodes()[2].value.getNodes()[0].attr.auth, undefined);
    assert.equal(allowing.source.getNodes()[1].attr.auth, 'admin');
    const rules = [];
    const refusing = authored({auth: rule => { rules.push(rule); return 'not_authorized'; }});
    const wire = sourceBagFromTytx(refusing.toTytx(), new GramlotBuilder());
    assert.equal(wire.constructor.name, 'GramlotBuilderBag');
    assert.deepEqual(wire.getNodes().map(node => node.nodeTag), ['p', 'svg']);
    assert.equal(wire.getNodes()[1].value.getNodes().length, 0);
    assert.deepEqual(rules, ['admin', 'admin']);
    assert.deepEqual(refusing.source.getNodes().map(node => node.nodeTag), ['p', 'div', 'svg']);
    assert.equal(refusing.source.getNodes()[2].value.getNodes().length, 1);
    const listed = new GramlotBuilder('main', {auth: () => null});
    listed.root.p('number', {auth: ['admin']});
    assert.throws(() => listed.toTytx(), {name: 'TypeError', message: "p 'p_0': 'auth' must be a string rule, not object"});
});

test('call: a value TYTX cannot serialise and a thrown null are application_error', async () => {
    class OddPage extends EmptyPage {
        big() { return 1n; }
        nothing() { throw null; }
    }
    OddPage.registerEndpoint('big');
    OddPage.registerEndpoint('nothing');
    const server = memoryServer(OddPage);
    const {pageId} = await server.openPage('/');
    const big = (await call(server, pageId, 'data', 'big')).error;
    assert.equal(big.code, 'application_error');
    assert.equal(big.name, 'TypeError');
    assert.deepEqual((await call(server, pageId, 'data', 'nothing')).error,
        {code: 'application_error', name: 'Error', message: 'null'});
});

test('call: a failing method is application_error, with details only under GRAMLOT_DEV=DEBUG', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    const saved = process.env.GRAMLOT_DEV;
    try {
        delete process.env.GRAMLOT_DEV;
        assert.deepEqual((await call(server, pageId, 'data', 'check_endpoint_raise')).error,
            {code: 'application_error', name: 'Error', message: 'check'});
        process.env.GRAMLOT_DEV = 'DEBUG';
        const {error} = await call(server, pageId, 'data', 'check_endpoint_raise');
        assert.equal(error.code, 'application_error');
        assert.match(error.details, /check/);
    } finally {
        if (saved === undefined) delete process.env.GRAMLOT_DEV;
        else process.env.GRAMLOT_DEV = saved;
    }
});

test('call: InvalidRequest is the only error it throws', async () => {
    const server = new GramlotFileServer(pages);
    const {pageId} = await server.openPage('/');
    const valid = {id: 'r1', pageId, contentType: 'data', name: 'check_endpoint', params: {value: 1}};
    const invalid = ['not json', '[1,2]', '"x"', 'null', ...[
        {id: undefined}, {pageId: 1}, {contentType: 'other'}, {name: null},
        {params: undefined}, {params: null}, {params: [1]}, {params: 'x'},
    ].map(change => toTytx({...valid, ...change}))];
    for (const text of invalid) {
        await assert.rejects(server.call(text), error => error instanceof InvalidRequest && error.name === 'InvalidRequest', text);
    }
});

test('main cannot be declared; a name is a Source method or an endpoint, not both', () => {
    class Declared extends EmptyPage {
        both(root) {}
    }
    assert.throws(() => Declared.registerSource('main'), {name: 'TypeError', message: 'registerSource cannot declare main'});
    assert.throws(() => Declared.registerEndpoint('main'), {name: 'TypeError', message: 'registerEndpoint cannot declare main'});
    Declared.registerSource('both');
    assert.throws(() => Declared.registerEndpoint('both'),
        {name: 'TypeError', message: 'both is declared both as Source method and endpoint'});
});

test('a marked method cannot use the name of a member of a base class', () => {
    class Colliding extends EmptyPage {
        manifest() {}
        get storage() { return null; }
        application() {}
        toString() { return ''; }
        title() {}
    }
    assert.throws(() => Colliding.registerEndpoint('manifest'),
        {name: 'TypeError', message: 'registerEndpoint manifest uses the name of an attribute of Page'});
    assert.throws(() => Colliding.registerSource('application'),
        {name: 'TypeError', message: 'registerSource application uses the name of an attribute of Page'});
    assert.throws(() => Colliding.registerEndpoint('toString'),
        {name: 'TypeError', message: 'registerEndpoint toString uses the name of an attribute of Object'});
    assert.throws(() => Colliding.registerEndpoint('storage'), {name: 'TypeError', message: /requires an own method/});
    // A static attribute is not a member of the instance: no collision.
    Colliding.registerEndpoint('title');
    class Base extends EmptyPage { rows() { return 1; } }
    Base.registerEndpoint('rows');
    class Derived extends Base { rows() { return 2; } }
    Derived.registerEndpoint('rows');
});

// Phase 18 (Fable M3): the namespace URIs and the name-segment rule are defined in one place in js/src.
test('Fable M3: HTML_NS/SVG_NS and SEGMENT are each defined once in js/src', async () => {
    const {readdir, readFile} = await import('node:fs/promises');
    const root = fileURLToPath(new URL('../src/', import.meta.url));
    const files = (await readdir(root, {recursive: true})).filter(name => name.endsWith('.js'));
    const count = async pattern => {
        let total = 0;
        for (const name of files) total += ((await readFile(join(root, name), 'utf8')).match(pattern) ?? []).length;
        return total;
    };
    assert.equal(await count(/['"]http:\/\/www\.w3\.org\/1999\/xhtml['"]/g), 1);
    assert.equal(await count(/['"]http:\/\/www\.w3\.org\/2000\/svg['"]/g), 1);
    assert.equal(await count(/\/\^\[A-Za-z0-9_-\]\+\$\//g), 1);
});

// 0.2.12: the GramlotServer functionality shared with Python (tests/test_source_server.py AlignmentTests).
class EmptyPage extends Page {
    main(root) {}
}

const memoryServer = (PageClass, options) => new (class extends GramlotServer {
    async resolvePage() { return PageClass; }
    async resolveResources() { return {css: [], js: []}; }
})(options);

test('the root Builder holds the current Page at every level', async () => {
    const builds = [];
    class Owner extends Page {
        main(root) {
            const nested = root.div().div();
            const circle = root.svg().circle();
            builds.push([this, root.rootBuilder.page, nested.rootBuilder.page, circle.rootBuilder.page, circle.builder]);
        }
        fragment(root) { this.main(root); }
    }
    Owner.registerSource('fragment');
    const server = memoryServer(Owner);
    const {pageId} = await server.openPage('/');
    for (const name of ['main', 'fragment']) {
        const response = await call(server, pageId, 'source', name);
        assert.equal(response.error, undefined);
        const [page, rootPage, nestedPage, svgPage, dialect] = builds.at(-1);
        assert.equal(rootPage, page);
        assert.equal(nestedPage, page);
        assert.equal(svgPage, page);
        assert.ok(!(dialect instanceof GramlotBuilder));
    }
    assert.notEqual(builds[0][0], builds[1][0]);
    assert.equal(new GramlotBuilder().page, null);
});

test('Page menu slots expand before transport in main and remote fragments', async () => {
    class Base extends Page {
        slot_actions(bar) { bar.menuline({caption: 'Actions'}).menu({slots: 'item', item_value: 'nested'}); }
    }
    class Owner extends Base {
        main(root) {
            this.label = 'main';
            root.menu({presentation: 'bar', slots: 'actions, 10, *, |, item', item_value: '01', item_suffix: '!'}).menuline('last');
        }
        fragment(root) {
            this.label = 'remote';
            root.div().menu({slots: 'item', item_value: '02'});
        }
        slot_item(bar, {value, suffix = ''}) { bar.menuline(`${this.label}:${value}${suffix}`); }
    }
    Owner.registerSource('fragment');
    const server = memoryServer(Owner);
    const {pageId} = await server.openPage('/');
    const menu = (await main(server, pageId)).value.getNodes()[0];
    assert.deepEqual(['slots', 'item_value', 'item_suffix'].filter(name => Object.hasOwn(menu.attr, name)), []);
    const [actions, gap, flex, divider, item, last] = menu.value.getNodes();
    assert.equal(actions.value.getNodes()[0].value.getNodes()[0].attr.command, 'main:nested');
    assert.deepEqual([gap.nodeTag, gap.attr.size], ['spacer', 10]);
    assert.deepEqual([flex.nodeTag, flex.attr.flex], ['spacer', 1]);
    assert.deepEqual([divider.nodeTag, divider.value], ['menuline', '-']);
    assert.deepEqual([item.attr.command, last.attr.command], ['main:01!', 'last']);
    const div = (await call(server, pageId, 'source', 'fragment')).value.getNodes()[0];
    assert.equal(div.value.getNodes()[0].value.getNodes()[0].attr.command, 'remote:02');
});

test('menu slots without a Page and invalid declarations', () => {
    const root = new GramlotBuilder().root;
    assert.equal(root.menu({slots: '0,*,|'}).value.getNodes().length, 3);
    assert.throws(() => root.menu({slots: 'unknown'}), /requires a Page/);
    const builder = new GramlotBuilder(null, {page: new Page()});
    assert.throws(() => builder.root.menu({slots: 'unknown'}), /slot_unknown/);
    assert.throws(() => root.menu({slots: 'bad.name'}), /Invalid menu slot/);
    assert.throws(() => builder.root.menu({slots: 'item@01'}), /Invalid menu slot: 'item@01'/);
    assert.throws(() => builder.root.menu({slots: 'save_all'}), /Invalid menu slot: 'save_all'/);
    assert.throws(() => root.menu({slots: ['*']}), /must be a string/);
});

test('menu slot parameters come from prefixed menu attributes', () => {
    const calls = [];
    class Owner extends Page {
        slot_save(bar, parameters) { calls.push(['save', parameters]); }
        slot_details(bar, parameters) { calls.push(['details', parameters]); }
    }
    const builder = new GramlotBuilder(null, {page: new Owner()});
    const menu = builder.root.menu({presentation: 'bar', slots: 'save,10,|,*,details',
        save_mode: 'draft', save_count: 2, other_mode: 'kept'});
    assert.deepEqual(calls, [['save', {mode: 'draft', count: 2}], ['details', {}]]);
    assert.deepEqual(['presentation', 'slots', 'save_mode', 'save_count', 'other_mode'].map(name => menu.attr[name]),
        ['bar', undefined, undefined, undefined, 'kept']);
});

test('pageAuthTags is the default for main, endpoints and fragments on each direct call', async () => {
    const executed = [];
    class Warehouse extends Exposed {
        stock() { executed.push('stock'); return 12; }
        reasons(root) { executed.push('reasons'); root.p('Inventory count'); }
    }
    Warehouse.registerEndpoint('stock');
    Warehouse.registerSource('reasons', {auth: 'RETTIFICA'});
    class MyPage extends Page {
        warehouse = new Warehouse();
        pageAuthTags() { return 'WAREHOUSE'; }
        main(root) { executed.push('main'); root.p('Warehouse'); }
        inventory(root) { executed.push('inventory'); root.p('Stock'); }
        adjustments() { executed.push('adjustments'); return ['count']; }
    }
    MyPage.registerSource('inventory');
    MyPage.registerEndpoint('adjustments', {auth: 'RETTIFICA'});
    const server = memoryServer(MyPage);
    server.evaluateAuth = (rule, {identity}) => {
        if (rule === null || rule === identity) return null;
        return identity === null ? 'not_authenticated' : 'not_authorized';
    };
    const {pageId} = await server.openPage('/');
    for (const [kind, name, rule] of [
        ['data', 'warehouse.stock', 'WAREHOUSE'], ['source', 'warehouse.reasons', 'RETTIFICA'],
        ['data', 'adjustments', 'RETTIFICA'], ['source', 'inventory', 'WAREHOUSE'],
        ['source', 'main', 'WAREHOUSE'],
    ]) {
        const other = rule === 'RETTIFICA' ? 'WAREHOUSE' : 'RETTIFICA';
        executed.length = 0;
        for (const [identity, expected] of [[null, 'not_authenticated'], [other, 'not_authorized']]) {
            assert.equal(await code(call(server, pageId, kind, name, {}, {identity})), expected, name);
        }
        assert.deepEqual(executed, []);
        assert.ok('value' in await call(server, pageId, kind, name, {}, {identity: rule}));
        assert.deepEqual(executed, [name.split('.').at(-1)]);
    }
});

test('closeAll empties the registry', async () => {
    const server = memoryServer(EmptyPage);
    const {pageId} = await server.openPage('/', {owner: 'one'});
    await server.openPage('/', {owner: 'two'});
    assert.equal(server.closeAll(), undefined);
    assert.equal(server.pages.size, 0);
    assert.equal(await code(main(server, pageId, {owner: 'one'})), 'page_expired');
});

test('the base Page and non-Page classes are rejected', async () => {
    for (const PageClass of [Page, Object, 'index']) {
        const server = memoryServer(PageClass);
        await assert.rejects(server.openPage('/'), {name: 'TypeError', message: 'Page modules must export a subclass of Page'});
        assert.equal(server.pages.size, 0);
    }
});

test('a missing or unregistered Source method is not_found', async () => {
    class PlainPage extends EmptyPage {
        plain(root) { root.p('plain'); }
    }
    PlainPage.prototype.flag = 1;
    const server = memoryServer(PlainPage);
    const {pageId} = await server.openPage('/');
    for (const method of ['plain', 'flag', 'missing', '_x']) {
        assert.deepEqual((await call(server, pageId, 'source', method)).error,
            {code: 'not_found', name: 'SourceNotFound', message: `Unknown Source method: ${method}`});
    }
});

test('the Source builder is named after the method', async () => {
    const names = [];
    class RecordingBuilder extends GramlotBuilder {
        constructor(name = null, options) {
            super(name, options);
            names.push(this.name);
        }
    }
    class RecordingPage extends EmptyPage {
        static sourceBuilder = RecordingBuilder;
        details(root) {}
    }
    RecordingPage.registerSource('details');
    const server = memoryServer(RecordingPage);
    const {pageId} = await server.openPage('/');
    await main(server, pageId);
    await call(server, pageId, 'source', 'details');
    assert.deepEqual(names, ['main', 'details']);
});

test('the inherited attributes of a remote reach the fragment root', async () => {
    const seen = [];
    class InheritingPage extends EmptyPage {
        details(root, params) {
            const node = sourceTarget(root.div());
            seen.push([params, node.getInheritedAttributes()]);
        }
    }
    InheritingPage.registerSource('details');
    const server = memoryServer(InheritingPage);
    const {pageId} = await server.openPage('/');
    await main(server, pageId);
    await call(server, pageId, 'source', 'details', {id: 1, _inheritedAttributes: {table: 'orders'}});
    await call(server, pageId, 'source', 'details', {id: 2});
    assert.deepEqual(seen, [[{id: 1}, {table: 'orders'}], [{id: 2}, {}]]);
});

test('every error class carries its own name', () => {
    for (const ErrorClass of [PageExpired, PageNotFound, SourceNotFound, EndpointNotFound, NotAuthenticated, NotAuthorized,
        InvalidRequest, ServerCapacity, InvalidResourceName]) {
        const error = new ErrorClass('x');
        assert.ok(error instanceof Error);
        assert.equal(error.name, ErrorClass.name);
    }
});

test('registerSource marks an own method once; an unregistered override hides the parent one', async () => {
    class Parent extends EmptyPage {
        hidden(root) { root.p('base'); }
        shared(root) { root.p('shared'); }
    }
    Parent.registerSource('hidden');
    Parent.registerSource('shared');
    class Child extends Parent {
        hidden(root) { root.p('override'); }
        local(root) {}
        static staticMethod() {}
    }
    Child.prototype.flag = 1;
    for (const name of ['shared', 'missing', 'flag', 'staticMethod']) {
        assert.throws(() => Child.registerSource(name), {name: 'TypeError', message: `registerSource requires an own method of Child: ${name}`});
    }
    Child.registerSource('local');
    assert.throws(() => Child.registerSource('local'), {name: 'TypeError', message: 'Source method already registered: local'});
    const server = memoryServer(Child);
    const {pageId} = await server.openPage('/');
    assert.equal(await code(call(server, pageId, 'source', 'hidden')), 'not_found');
    assert.equal((await call(server, pageId, 'source', 'shared')).value.getNodes()[0].value, 'shared');
});

test('a Source method that returns a value is an application_error', async () => {
    class BadPage extends EmptyPage {
        bad(root) { return root.div('bad'); }
    }
    BadPage.registerSource('bad');
    const server = memoryServer(BadPage);
    const {pageId} = await server.openPage('/');
    assert.deepEqual((await call(server, pageId, 'source', 'bad')).error,
        {code: 'application_error', name: 'TypeError', message: 'Source methods populate root and return no value'});
});

test('registerPage registers a page without writing its HTML', async () => {
    class TitledPage extends EmptyPage {
        static title = 'Titled';
    }
    const server = memoryServer(TitledPage);
    const registered = await server.registerPage('/', {owner: 'one'});
    assert.deepEqual(Object.keys(registered).sort(), ['nameSyntax', 'pageId', 'resources', 'title']);
    assert.match(registered.pageId, /^Z[0-9A-Za-z]{21}$/);
    assert.equal(registered.title, 'Titled');
    assert.deepEqual(registered.resources.collections.map(item=>item.name), server.collections.map(item=>item.name));
    assert.ok(registered.resources.collections.some(item=>item.name === 'audio'));
    assert.ok(registered.resources.css.includes('/themes/gramlot-base/theme.css'));
    assert.deepEqual(registered.resources.js, []);
    assert.deepEqual(registered.nameSyntax, NAME_SYNTAX.toJSON());
    assert.equal(server.pages.get(registered.pageId).owner, 'one');
    assert.equal((await main(server, registered.pageId, {owner: 'one'})).value.getNodes().length, 0);
});

test('no page is registered when the bootstrap fails', async () => {
    const server = memoryServer(EmptyPage, {runtimeUrl: {}});
    await assert.rejects(server.openPage('/'), TypeError);
    assert.equal(server.pages.size, 0);
});

test('configured URLs, root id and capabilities reach the bootstrap', async () => {
    const server = memoryServer(EmptyPage, {rpcUrl: '/r', closeUrl: '/c', rootId: 'here'});
    const {pageId, html} = await server.openPage('/', {prefix: '/app'});
    assert.ok(html.includes(`"config":{"pageId":"${pageId}","rpcUrl":"/app/r","closeUrl":"/app/c","rootId":"here","capabilities":[],`
        + `"nameSyntax":${JSON.stringify(NAME_SYNTAX)}}`));
    assert.ok(html.includes('<div id="here">'));
    assert.deepEqual(new GramlotServer().capabilities, []);
    assert.equal(new GramlotServer().rpcUrl, '/gramlot/rpc');
});

// The same tables as AlignmentTests in tests/test_source_server.py.
test('configuration outside the contract is a TypeError, a ValueError in Python', () => {
    for (const pageTtl of [Infinity, NaN, '30', 0, -1, true]) {
        assert.throws(() => new GramlotServer({pageTtl}), TypeError, String(pageTtl));
    }
    for (const maxPages of [Infinity, 1.5, '2', 0, -1, true]) {
        assert.throws(() => new GramlotServer({maxPages}), TypeError, String(maxPages));
    }
    for (const [pageTtl, maxPages] of [[1800, 1000], [0.5, 1]]) {
        const server = new GramlotServer({pageTtl, maxPages});
        assert.deepEqual([server.pageTtl, server.maxPages], [pageTtl, maxPages]);
    }
});

test('a manifest that is not JSON is a TypeError, as in Python', async () => {
    const installable = value => class extends EmptyPage {
        static installable = true;
        manifest() { return value; }
    };
    const cycle = {};
    cycle.self = cycle;
    for (const manifest of [{n: NaN}, {n: Infinity}, {when: new Date(2026, 9, 19)}, {item: new (class Item {})()},
        cycle, ['name']]) {
        await assert.rejects(memoryServer(installable(manifest)).pageManifest(),
            {name: 'TypeError', message: 'Page.manifest must return a JSON object'});
    }
    const valid = {name: 'x', n: 1.5, items: [1, 'a', null, true]};
    assert.deepEqual(await memoryServer(installable(valid)).pageManifest(), valid);
});

test('the page is registered before the bootstrap is written, as in Python', async () => {
    class CountingServer extends GramlotServer {
        failing = false;
        async resolvePage() { return EmptyPage; }
        async resolveResources() { return {css: [], js: []}; }
        get capabilities() {
            if (this.failing) throw new Error('no capabilities');
            return [`pages:${this.pages.size}`];
        }
    }
    const server = new CountingServer();
    const opened = await server.openPage('/');
    assert.ok(opened.html.includes('"capabilities":["pages:1"]'));
    server.failing = true;
    await assert.rejects(server.openPage('/'), {message: 'no capabilities'});
    assert.deepEqual([...server.pages.keys()], [opened.pageId]);
});

test('pagesDir is the absolute pages folder', () => {
    assert.equal(new GramlotFileServer('pages').pagesDir, resolve('pages'));
});

// Constitution 11.85: a method name is a method of the page or a path of public attributes from the page.
test('a dotted name reaches a method of an Exposed object read from the page; its explicit marker rule applies', async () => {
    const reads = [];
    class Orders extends Exposed {
        constructor(prefix) { super(); this.prefix = prefix; this.archive = new Archive(); }
        list(root, {id}) { root.p(`${this.prefix}:${id}`); }
        total({items}) { return `${this.prefix}:${items}`; }
        guarded() { return 'secret'; }
        plain() { return 'plain'; }
    }
    Orders.registerSource('list');
    Orders.registerEndpoint('total');
    Orders.registerEndpoint('guarded', {auth: 'admin'});
    class Archive extends Exposed {
        size() { return 3; }
    }
    Archive.registerEndpoint('size');
    class PathPage extends EmptyPage {
        loose = {total: Orders.prototype.total};
        get orders() { reads.push('orders'); return new Orders('o'); }
        get _hidden() { reads.push('_hidden'); return new Orders('h'); }
    }
    const server = memoryServer(PathPage);
    const {pageId} = await server.openPage('/');
    assert.equal((await call(server, pageId, 'source', 'orders.list', {id: 7})).value.getNodes()[0].value, 'o:7');
    assert.equal((await call(server, pageId, 'data', 'orders.total', {items: 2})).value, 'o:2');
    assert.equal((await call(server, pageId, 'data', 'orders.archive.size')).value, 3);
    assert.equal(await code(call(server, pageId, 'data', 'orders.guarded')), 'not_authenticated');
    assert.deepEqual(reads, ['orders', 'orders', 'orders', 'orders']);
    for (const [contentType, name] of [['data', 'orders.plain'], ['data', 'orders.list'], ['source', 'orders.total'],
        ['data', 'orders.missing'], ['data', 'missing.total'], ['data', '_hidden.total'], ['data', 'orders._total'],
        ['data', 'loose.total'], ['data', 'orders.prefix.length'], ['data', 'orders..total'], ['data', 'orders.'],
        ['data', '.orders'], ['data', ''], ['data', 'orders.tot\u00e0l']]) {
        assert.equal(await code(call(server, pageId, contentType, name)), 'not_found', name);
    }
    assert.deepEqual(reads, ['orders', 'orders', 'orders', 'orders', 'orders', 'orders', 'orders', 'orders', 'orders']);
});

test('an inherited member such as constructor never leads to a callable method', async () => {
    class Parent extends EmptyPage {
        shared(root) { root.p('shared'); }
        value() { return 'value'; }
    }
    Parent.registerSource('shared');
    Parent.registerEndpoint('value');
    class Child extends Parent {}
    const server = memoryServer(Child);
    const {pageId} = await server.openPage('/');
    assert.equal((await call(server, pageId, 'data', 'value')).value, 'value');
    for (const [contentType, name] of [['data', 'constructor'], ['data', 'constructor.prototype.value'],
        ['source', 'constructor.prototype.shared'], ['data', 'constructor.registerEndpoint'], ['data', 'toString'],
        ['data', 'hasOwnProperty'], ['data', 'valueOf'], ['data', 'value.call'], ['data', 'constructor.name.length'],
        ['source', 'constructor.prototype.constructor.prototype.shared']]) {
        assert.deepEqual((await call(server, pageId, contentType, name)).error.code, 'not_found', name);
    }
});

test('Page extends Exposed; the markers belong to Exposed and refuse main', () => {
    assert.ok(Page.prototype instanceof Exposed);
    assert.equal(Page.registerSource, Exposed.registerSource);
    assert.equal(Page.registerEndpoint, Exposed.registerEndpoint);
    class Orders extends Exposed {
        main() {}
        list() {}
    }
    assert.throws(() => Orders.registerSource('main'), {name: 'TypeError', message: 'registerSource cannot declare main'});
    assert.throws(() => Orders.registerEndpoint('missing'), {name: 'TypeError', message: 'registerEndpoint requires an own method of Orders: missing'});
    Orders.registerEndpoint('list');
    assert.throws(() => Orders.registerSource('list'), {name: 'TypeError', message: 'list is declared both as Source method and endpoint'});
});

/** The clock of the server, `performance.now()`, replaced by one the test moves, so no test waits. The Python
 * counterpart is `PageExpiryTests` in tests/test_source_server.py, with the same inputs and outcomes. */
function pageExpiryServer(t) {
    const clock = {now: 5000};
    t.mock.method(performance, 'now', () => clock.now);
    const gate = {};
    gate.started = new Promise(resolve => { gate.start = resolve; });
    gate.released = new Promise(resolve => { gate.release = resolve; });
    class UsedPage extends EmptyPage {
        fails() { throw new Error('fails'); }
        closed() { return 'closed'; }
        async waits() { gate.start(); await gate.released; return 'done'; }
    }
    UsedPage.registerEndpoint('fails');
    UsedPage.registerEndpoint('closed', {auth: 'admin'});
    UsedPage.registerEndpoint('waits');
    const TTL = 100;
    return {clock, TTL, gate, server: memoryServer(UsedPage, {pageTtl: TTL}),
        open: async (server, owner = 'one') => (await server.openPage('/', {owner})).pageId};
}
const expired = response => response.error?.code === 'page_expired';

test('page expiry: a call after half the TTL renews the page', async t => {
    const {clock, TTL, server, open} = pageExpiryServer(t);
    const pageId = await open(server);
    for (let i = 0; i < 4; i++) {
        clock.now += TTL * 1000 / 2;
        assert.equal((await main(server, pageId, {owner: 'one'})).error, undefined);
    }
    // Twice the TTL after the opening, half a TTL after the last call.
    assert.equal((await main(server, pageId, {owner: 'one'})).error, undefined);
});

test('page expiry: a page idle for longer than the TTL answers page_expired', async t => {
    const {clock, TTL, server, open} = pageExpiryServer(t);
    const pageId = await open(server);
    clock.now += TTL * 1000 / 2;
    assert.equal((await main(server, pageId, {owner: 'one'})).error, undefined);
    clock.now += (TTL - 1) * 1000;
    assert.equal((await main(server, pageId, {owner: 'one'})).error, undefined);
    clock.now += (TTL + 1) * 1000;
    assert.ok(expired(await main(server, pageId, {owner: 'one'})));
    assert.equal(server.pages.size, 0);
});

test('page expiry: a page that is never called expires TTL seconds after it was opened', async t => {
    const {clock, TTL, server, open} = pageExpiryServer(t);
    const pageId = await open(server);
    clock.now += (TTL - 1) * 1000;
    assert.deepEqual([...server.pages.keys()], [pageId]);
    clock.now += 2000;
    assert.ok(expired(await main(server, pageId, {owner: 'one'})));
});

test('page expiry: every outcome of a call to a page of its owner renews it', async t => {
    const {clock, TTL, server, open} = pageExpiryServer(t);
    const pageId = await open(server);
    for (const [contentType, name, outcome] of [['source', 'main', undefined], ['source', 'missing', 'not_found'],
        ['data', 'fails', 'application_error'], ['data', 'closed', 'not_authenticated']]) {
        clock.now += (TTL - 1) * 1000;
        const response = await call(server, pageId, contentType, name, {}, {owner: 'one'});
        assert.equal(response.error?.code, outcome, name);
    }
    clock.now += (TTL - 1) * 1000;
    assert.equal((await main(server, pageId, {owner: 'one'})).error, undefined);
});

test('page expiry: a call that is not accepted renews nothing', async t => {
    const {clock, TTL, server, open} = pageExpiryServer(t);
    const pageId = await open(server);
    clock.now += (TTL - 1) * 1000;
    assert.ok(expired(await main(server, pageId, {owner: 'two'})));
    assert.ok(expired(await main(server, pageId)));
    assert.ok(expired(await main(server, 'unknown', {owner: 'one'})));
    await assert.rejects(server.call(toTytx({id: 'r1', pageId, contentType: 'other', name: 'main', params: {}}), {owner: 'one'}),
        InvalidRequest);
    server.close(JSON.stringify({pageId}), {owner: 'two'});
    clock.now += 2000;
    assert.ok(expired(await main(server, pageId, {owner: 'one'})));
});

test('page expiry: a call renews only the page it names', async t => {
    const {clock, TTL, server, open} = pageExpiryServer(t);
    const first = await open(server);
    const second = await open(server);
    clock.now += (TTL - 1) * 1000;
    assert.equal((await main(server, first, {owner: 'one'})).error, undefined);
    clock.now += 2000;
    assert.equal((await main(server, first, {owner: 'one'})).error, undefined);
    assert.ok(expired(await main(server, second, {owner: 'one'})));
});

test('page expiry: a page with a call in progress does not expire', async t => {
    const {clock, TTL, gate, server, open} = pageExpiryServer(t);
    const pageId = await open(server);
    const running = call(server, pageId, 'data', 'waits', {}, {owner: 'one'});
    await gate.started;
    clock.now += 3 * TTL * 1000;
    // Opening another page removes the expired pages; the page of the running call stays.
    await open(server);
    assert.ok(server.pages.has(pageId));
    gate.release();
    assert.equal((await running).value, 'done');
    // The expiry counts from the end of the call.
    clock.now += (TTL - 1) * 1000;
    await open(server);
    assert.ok(server.pages.has(pageId));
    clock.now += 2000;
    assert.ok(expired(await main(server, pageId, {owner: 'one'})));
});


test('ordinary pages receive standard component grammars without page declarations', async () => {
    class StandardPage extends EmptyPage {
        main(root) { root.textbox({value:'Ada'}); root.audioAnalyser({running:false}); }
    }
    const server = memoryServer(StandardPage);
    const {pageId} = await server.openPage('/');
    const result = await main(server,pageId);
    assert.equal(result.error, undefined);
    assert.equal(result.value.getNodes().length,2);
    assert.equal(Object.hasOwn(StandardPage,'gramlots'),false);
    assert.ok(!server.collections.some(item=>item.name==='selection_trial'));
});

test('typst is outside the standard set: a page declares it in Page.gramlots (#84)', async () => {
    const {default: typst} = await import('@gramlot/gramlot/collections/typst');
    class TypstPage extends EmptyPage {
        static gramlots = [typst];
        main(root) { root.typstPreview({value:'^source'}); }
    }
    class DerivedPage extends TypstPage {}
    const server = memoryServer(TypstPage);
    assert.ok(!server.collections.some(item=>item.name==='typst'));
    assert.deepEqual(server.pageCollections(DerivedPage).filter(item=>item.name==='typst'), [typst]);
    const {pageId, html} = await server.openPage('/');
    // The page module imports the descriptor for gramlots; in the browser the specifier names the collection module.
    const imports = JSON.parse(html.match(/<script type="importmap"[^>]*>(.*?)<\/script>/s)[1]).imports;
    assert.equal(imports['@gramlot/gramlot/collections/typst'], imports['@gramlot/collections/typst']);
    assert.equal(imports['@gramlot/gramlot/collections/inputs'], undefined);
    const result = await main(server,pageId);
    assert.equal(result.error, undefined);
    assert.equal(result.value.getNodes()[0].nodeTag, 'typstPreview');
    const {collectionAssets} = await import('../src/server/index.js');
    const asset = collectionAssets().find(entry => entry.url === typst.module);
    assert.ok(asset.file.pathname.endsWith('/dist/components/typst/assets/index.js'));
});

test('qrCode is standard, barCode and its local library belong to the declared barcodes collection', async () => {
    const {default: barcodes} = await import('@gramlot/gramlot/collections/barcodes');
    class Labels extends EmptyPage {
        static gramlots = [barcodes];
        main(root) {
            root.qrCode({value: '^url', size: 200});
            root.barCode({value: '^number', format: 'EAN13'});
        }
    }
    const server = memoryServer(Labels);
    assert.ok(!server.collections.some(item => item.name === 'barcodes'));
    const {pageId, html} = await server.openPage('/');
    const imports = JSON.parse(html.match(/<script type="importmap"[^>]*>(.*?)<\/script>/s)[1]).imports;
    assert.equal(imports['@gramlot/libraries/jsBarcode'], barcodes.libraries.jsBarcode);
    assert.equal(imports['@gramlot/gramlot/collections/barcodes'], barcodes.module);
    const result = await main(server, pageId);
    assert.deepEqual(result.value.getNodes().map(node => node.nodeTag), ['qrCode', 'barCode']);
});

test('Source RPC localizes button and prepared Grid signatures', async () => {
    class TranslatedBuilder extends GramlotBuilder {
        constructor(name, options) { super(name, {...options, sourceLanguage:'en'}); }
        wireSource() {
            const translations = {'Save::[en]':'Salva','Price::[en]':'Prezzo','Cost::[en]':'Costo','Unit::[en]':'Unità'};
            return super.wireSource(key => translations[key]);
        }
    }
    class TranslatedPage extends Page {
        static sourceBuilder = TranslatedBuilder;
        main(root) {
            root.button('Save', {aria_label:'Save'});
            const group = root.grid({storepath:'rows', rowMode:'values'}).struct().colgroup({code:'cost',name:'Cost'});
            group.column({field:'price',name:'Price',title:'Unit'});
        }
    }
    const server = memoryServer(TranslatedPage);
    const result = await main(server, (await server.openPage('/')).pageId);
    assert.equal(result.error, undefined);
    const [button, grid] = result.value.nodes;
    assert.equal(button.value, 'Salva');
    assert.equal(button.getAttr('aria_label'), 'Salva');
    const group = grid.value.nodes[0].value.nodes[0];
    assert.equal(group.getAttr('name'), 'Costo');
    const column = group.value.nodes[0];
    assert.deepEqual(['field','name','title'].map(key => column.getAttr(key)), ['price','Prezzo','Unità']);
});

test('languageSelector is inherited and each Source request has its own language', async () => {
    class Owner extends Page {
        main(root) {
            root.menu({slots:'languageSelector', languageSelector_languages:'it,ar'});
            root.button('Save');
        }
    }
    const server = memoryServer(Owner);
    server.constructor.sourceLanguage = 'en';
    server.constructor.localizer = language => marked => marked === 'Save::[en]' ? {it:'Salva', ar:'حفظ'}[language] : null;
    const {pageId} = await server.openPage('/');
    await Promise.all(['it','ar'].map(async language => {
        const {value} = decodeAnswer(await server.call(toTytx({id:language, pageId, contentType:'source', name:'main', params:{}, language})));
        const [bar, button] = value.getNodes();
        const [line] = bar.value.getNodes();
        assert.equal(line.attr.icon, 'globe');
        const choices = line.value.getNodes()[0].value.getNodes();
        assert.deepEqual(choices.filter(node => node.nodeTag === 'menuline').map(node => node.attr.caption), ['Italiano','العربية']);
        assert.equal(button.value, language === 'it' ? 'Salva' : 'حفظ');
    }));
});

test('localized Data and RPC answers are request scoped', async () => {
    const data = new Bag();
    data.setItem('e01', 'Save::[en]', {key:'frame|/page', trail:['Save::[en]', 'Save']});
    const original = data.toTytx();
    class Owner extends Page {
        main(root) { root.dataSetter({destination_path:'.index', value:data}); }
        rows() { return data; }
        items() { return {'Save::[en]':['Save::[en]', 'Save', '^.name', 3, null]}; }
    }
    Owner.registerEndpoint('rows');
    Owner.registerEndpoint('items');
    const server = memoryServer(Owner);
    server.constructor.sourceLanguage = 'en';
    const seen = [];
    server.constructor.localizer = lang => key => {
        seen.push([lang,key]);
        return {it:'Salva', zh:'保存'}[lang];
    };
    const {pageId} = await server.openPage('/');
    for (const [language, label] of [['zh','保存'], ['it','Salva']]) {
        for (const name of ['main','rows','items']) {
            seen.length = 0;
            const contentType = name === 'main' ? 'source' : 'data';
            const {value} = decodeAnswer(await server.call(toTytx({id:'1', pageId, name, params:{}, language, contentType})));
            if (name === 'items') assert.deepEqual(value, {'Save::[en]':[label,'Save','^.name',3,null]});
            else {
                const bag = name === 'main' ? value.nodes[0].attr.value : value;
                const [row] = bag.nodes;
                assert.deepEqual([row.label,row.value], ['e01',label]);
                assert.deepEqual(row.attr, {key:'frame|/page',trail:[label,'Save']});
            }
            assert.deepEqual(seen, [[language,'Save::[en]']]);
            assert.equal(data.toTytx(), original);
        }
    }
});

test('localized data requests carry the current language outside author parameters', async () => {
    const {RpcHandler} = await import('../src/handlers/rpc-handler.js');
    const {answerText} = await import('./helpers/rpc-answer.js');
    const languageSelector = {sourceLanguage:'en', current:'zh'};
    const app = {pageId:'page', languageSelector, abort:new AbortController()};
    const sent = [];
    const rpc = new RpcHandler(app, {transport:{async call(text) {
        const request = fromTytx(text);
        sent.push(request);
        return answerText({id:request.id, contentType:request.contentType, value:42});
    }}});
    for (const language of ['zh','it']) {
        languageSelector.current = language;
        await rpc.call('data','rows',{language:'author'});
        assert.equal(sent.at(-1).language, language);
        assert.equal(sent.at(-1).params.language, 'author');
    }
    languageSelector.sourceLanguage = null;
    await rpc.call('data','rows');
    assert.ok(!Object.hasOwn(sent.at(-1), 'language'));
});

test('authorization precedes localization when the identity changes during a call', {timeout:5000}, async () => {
    let release, started;
    const pending = new Promise(resolve => { release = resolve; });
    const ready = new Promise(resolve => { started = resolve; });
    class Owner extends Page {
        async rows() {
            started();
            if (this.language === 'it') await pending;
            return {errors:'Save::[en]', name:'Save', count:2};
        }
    }
    Owner.registerEndpoint('rows', {auth:'editor'});
    const server = memoryServer(Owner);
    server.evaluateAuth = (rule, {identity}) => identity === rule ? null :
        identity === null ? 'not_authenticated' : 'not_authorized';
    server.constructor.sourceLanguage = 'en';
    const seen = [];
    server.constructor.localizer = language => key => {
        seen.push([language,key]);
        return {it:'Salva',zh:'保存'}[language];
    };
    const {pageId} = await server.openPage('/', {owner:'one'});
    const request = async (id, identity, language) => decodeAnswer(await server.call(
        toTytx({id, pageId, language, contentType:'data', name:'rows', params:{}}), {identity, owner:'one'}));
    const first = request('1', 'editor', 'it');
    await ready;
    assert.equal((await request('2', 'reader', 'zh')).error.code, 'not_authorized');
    assert.equal((await request('3', null, 'zh')).error.code, 'not_authenticated');
    assert.deepEqual(seen, []);
    release();
    assert.deepEqual((await first).value, {errors:'Salva', name:'Save', count:2});
    assert.deepEqual((await request('4', 'editor', 'zh')).value, {errors:'保存', name:'Save', count:2});
    assert.deepEqual(seen, [['it','Save::[en]'], ['zh','Save::[en]']]);
});

test('localized RPC templates are rendered once, independently of plain literal caching', async () => {
    const template = '{name} saved {#} file::[en/save]';
    class Owner extends Page {
        save({name, count}) {
            return {code:'saved', count, ordinary:'Save::[en]',
                messages:[1,count].map(n => this.localizer(template, {name, count:n}))};
        }
        items() {
            const bag = new Bag();
            bag.setItem('row', this.localizer(template, {name:'Save::[en]', count:2}));
            return bag;
        }
        invalid() { return this.localizer('unmarked', {}); }
    }
    for (const name of ['save','items','invalid']) Owner.registerEndpoint(name);
    const server = memoryServer(Owner);
    server.constructor.sourceLanguage = 'en';
    server.constructor.localizer = language => (key, values) => {
        if (values === undefined) {
            assert.equal(key, 'Save::[en]');
            return '保存';
        }
        assert.equal(key, template);
        return values.count + ' 个文件，操作人：' + values.name;
    };
    const {pageId} = await server.openPage('/');
    const name = '{#} {name} Save::[en]';
    const result = await call(server, pageId, 'data', 'save', {name, count:2});
    assert.deepEqual(result.value, {code:'saved', count:2, ordinary:'保存',
        messages:[1,2].map(n => n + ' 个文件，操作人：' + name)});
    const items = await call(server, pageId, 'data', 'items');
    assert.equal(items.value.getItem('row'), '2 个文件，操作人：Save::[en]');
    assert.equal((await call(server, pageId, 'data', 'invalid')).error.code, 'application_error');
});
