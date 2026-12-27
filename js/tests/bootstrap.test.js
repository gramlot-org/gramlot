import {collectionStyles} from './helpers/collection-styles.js';
import './fixtures/standard-collection-imports.mjs';
// Phase S07: the browser bootstrap of a page (source plan §4.12; decisions D8, D9, C02, Q12.2)
// with real imports of logic files in jsdom. The §4.9 rules themselves are in named-logic.test.js.
//
// Root-relative URLs under a `file:` document resolve from the file system root, so the tests
// that go through a server use the fixture folder's absolute path as the mount prefix: the server
// adds it once to every `/…` URL (Q12.1) and the modules are imported from the fixture folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {dirname, join, resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {build} from 'esbuild';
import {SourceBag} from '@genrojs/builders';
import {Gramlot, GramlotBuilder, PageBootstrap} from '../src/index.js';
import {pageLoadingStyle} from '../src/bootstrap.js';
import {GramlotFileServer, parseRequires} from '../src/server/index.js';
import {mount} from './fixtures/mount.js';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {runtimeOptions} from '../scripts/runtime-options.mjs';
import {answerText, decodeAnswer} from './helpers/rpc-answer.js';

const LOGIC = fileURLToPath(new URL('./fixtures/logic/', import.meta.url)).replace(/\/$/, '');
const PAGE_MODULE = new URL('../src/server/page.js', import.meta.url).href;

/** The Source of a source call as TYTX text: the value the fake fetch of `withFetch` answers. */
async function sourceText(server, pageId, name = 'main', params = {}) {
    const response = decodeAnswer(await server.call(toTytx({id: 'r1', pageId, contentType: 'source', name, params})));
    if (response.error) throw new Error(response.error.message);
    return toTytx(response.value);
}

const CONFIG = {pageId: 'page', rpcUrl: '/gramlot/rpc', closeUrl: '/gramlot/close', rootId: 'gramlot-root',
    capabilities: []};
const EMPTY_PAGE = '<!doctype html><html><head></head><body><div id="gramlot-root"></div></body></html>';

async function folder(run) {
    const root = await mkdtemp(join(tmpdir(), 'gramlot-bootstrap-'));
    try {
        await writeFile(join(root, 'package.json'), '{"type":"module"}');
        await run(root);
    } finally { await rm(root, {recursive: true, force: true}); }
}

async function write(root, relative, text = '') {
    const filename = join(root, ...relative.split('/'));
    await mkdir(dirname(filename), {recursive: true});
    await writeFile(filename, text);
    return filename;
}

/** A logic module; `delay` ms of top-level await make its import finish later. */
const logic = (body, delay = 0) => (delay ? `await new Promise(done => setTimeout(done, ${delay}));\n` : '') +
    `export class Logic {\n${body}\n}\n`;

/** A jsdom window on `html` at `url`, recording its beacons. */
function browser(html, url) {
    const {window} = new JSDOM(html, {url});
    // jsdom does not fetch CSS: simulate successful loads for the pre-existing behavior tests.
    const append = window.document.head.append.bind(window.document.head);
    window.document.head.append = (...nodes) => {
        append(...nodes);
        for (const node of nodes) if(node.tagName==='LINK') queueMicrotask(()=>node.dispatchEvent(new window.Event('load')));
    };
    const beacons = [];
    window.navigator.sendBeacon = (target, body) => { beacons.push({url: target, body}); return true; };
    return {window, beacons};
}

/**
 * In a browser `window.gramlot` is the global `gramlot` of the JS files. Node imports the files of a test with
 * its own global object: give that object the `gramlot` of the jsdom `window` while `run` works.
 */
async function withGlobalGramlot(window, run) {
    Object.defineProperty(globalThis, 'gramlot', {get: () => window.gramlot, configurable: true});
    try { return await run(); } finally { delete globalThis.gramlot; }
}

/** The argument the server writes into `new PageBootstrap(…)`. */
function bootstrapArguments(html) {
    const match = html.match(/import \{PageBootstrap\} from "[^"]*";await new PageBootstrap\((.*)\)\.run\(\);<\/script>/s);
    assert.ok(match, 'the bootstrap script calls PageBootstrap');
    return JSON.parse(match[1]);
}

/** Replace the global fetch the Gramlot transport binds at construction; the `main` call answers `wire`. */
async function withFetch(wire, run, onMain = () => {}) {
    const original = globalThis.fetch;
    const requests = [];
    globalThis.fetch = async (url, options) => {
        requests.push(url);
        const request = fromTytx(options.body);
        onMain(url, request);
        const {id, contentType} = request;
        return {ok: true, status: 200, text: async () => answerText({id, contentType, value: wire})};
    };
    try { return await run(requests); } finally { globalThis.fetch = original; }
}

const emptyWire = () => new GramlotBuilder().toTytx();
const links = document => [...document.querySelectorAll('link[rel="stylesheet"]')].map(link => link.getAttribute('href'));

/** Every Source node of `bag`, depth first. */
function sourceNodes(bag) {
    return bag.getNodes().flatMap(node => [node, ...(node.value instanceof SourceBag ? sourceNodes(node.value) : [])]);
}

const jsPage = css => `import {Page as Base} from ${JSON.stringify(PAGE_MODULE)};
export class Page extends Base {
    static css = ${JSON.stringify(css)};
    main(root) { root.div('ok', {id: 'ok'}); }
}
`;

function versioned(path) {
    return path + '?v=' + createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16);
}

test('D9: PageBootstrap writes each CSS link once, in received order; the server HTML has none', () => folder(async root => {
    await write(root, 'index.js', jsPage(['/index.css', '/themes/a.css', '/themes/b.css', '/themes/a.css', 'theme.css']));
    await write(root, 'index.css');
    await write(root, 'index_aux.js', logic('ciao() { return this.page; }'));
    const server = new GramlotFileServer(root);
    const opened = await server.openPage('/', {prefix: root});
    assert.ok(!opened.html.includes('<link'));
    const {window} = browser(opened.html, pathToFileURL(`${root}/`).href);
    const app = await withFetch(await sourceText(server, opened.pageId), () =>
        new PageBootstrap({...bootstrapArguments(opened.html), document: window.document}).run());
    // The base theme of the server comes first.
    assert.deepEqual(links(window.document), [`${root}/themes/gramlot-base/theme.css`, ...collectionStyles(root), `${root}/themes/b.css`,
        `${root}/themes/a.css`, 'theme.css', `${root}/index.css`]);
    assert.equal(window.document.head.querySelectorAll('link[rel="stylesheet"]').length, 5 + collectionStyles().length);
    // The JS files are fetched early and run later, in order.
    assert.deepEqual([...window.document.head.querySelectorAll('link[rel="modulepreload"]')].map(link => link.getAttribute('href')),
        [versioned(`${root}/index_aux.js`)]);
    assert.equal(app.state, 'started');
    assert.equal(window.gramlot, app);
    assert.equal(window.document.getElementById('ok').textContent, 'ok');
    assert.equal(app.logic.ciao(), app);
    app.dispose();
}));

test('D8: JS URLs are resolved against the document, not against the runtime module', () => folder(async root => {
    await write(root, 'pages/logic/relative.js', logic('relative() { return "relative"; }'));
    await write(root, 'pages/dot.js', logic('dot() { return "dot"; }'));
    await write(root, 'rooted.js', logic('rooted() { return "rooted"; }'));
    await write(root, 'absolute.js', logic('absolute() { return "absolute"; }'));
    const {window} = browser(EMPTY_PAGE, pathToFileURL(`${root}/pages/calcolo`).href);
    const resources = {css: [], js: [
        {url: 'logic/relative.js', group: 'relative'}, {url: './dot.js', group: 'dot'},
        {url: `${root}/rooted.js`, group: 'rooted'}, {url: pathToFileURL(`${root}/absolute.js`).href, group: 'absolute'}]};
    const app = await withFetch(emptyWire(), () =>
        new PageBootstrap({config: CONFIG, resources, document: window.document}).run());
    assert.deepEqual(['relative', 'dot', 'rooted', 'absolute'].map(name => app.logic[name][name]()),
        ['relative', 'dot', 'rooted', 'absolute']);
    app.dispose();
}));

test('a modulepreload link takes the nonce of the bootstrap scripts, and has none without it', () => folder(async root => {
    await write(root, 'aux.js', logic('aux() { return "aux"; }'));
    const resources = {css: [], js: [{url: `${root}/aux.js`, group: null}]};
    const withNonce = '<!doctype html><html><head><script type="importmap" nonce="page-nonce">{"imports":{}}</script>' +
        '</head><body><div id="gramlot-root"></div></body></html>';
    for (const [html, nonce] of [[withNonce, 'page-nonce'], [EMPTY_PAGE, null]]) {
        const {window} = browser(html, pathToFileURL(`${root}/`).href);
        const app = await withFetch(emptyWire(), () =>
            new PageBootstrap({config: CONFIG, resources, document: window.document}).run());
        const links = [...window.document.head.querySelectorAll('link[rel="modulepreload"]')];
        assert.deepEqual(links.map(link => link.getAttribute('nonce')), [nonce]);
        app.dispose();
    }
}));

test('Q12.2: a Logic that breaks §4.9 fails check 2bis: no Gramlot, no mount, CSS kept, page closed', () => folder(async root => {
    await write(root, 'ok.js', logic('ok() {}'));
    await write(root, 'constructor.js', logic('constructor() { this.x = 1; }'));
    await write(root, 'page.js', logic('page() {}'));
    await write(root, 'group.js', logic('gui() {}'));
    await write(root, 'gui.js', logic('scroll() {}'));
    await write(root, 'nologic.js', 'export const value = 1;\n');
    await write(root, 'notclass.js', 'export function Logic() {}\n');
    await write(root, 'broken.js', 'export class Logic { oops( }\n');
    const cases = [
        [[{url: 'ok.js', group: null}, {url: 'constructor.js', group: 'calcoli'}], /constructor\.js: class Logic cannot declare a constructor/],
        [[{url: 'page.js', group: null}], /page\.js: a logic method cannot be named 'page'/],
        [[{url: 'group.js', group: null}, {url: 'gui.js', group: 'gui'}], /group\.js: the logic method 'gui' has the name of a child group/],
        [[{url: 'ok.js', group: 'page'}], /ok\.js: a logic group cannot be named 'page'/],
        [[{url: 'nologic.js', group: null}, {url: 'notclass.js', group: 'gui'}], /notclass\.js: the module exports no class Logic/],
        [[{url: 'ok.js', group: null}, {url: 'missing.js', group: 'gui'}], /Error: missing\.js: import failed/],
        [[{url: 'broken.js', group: null}], /Error: broken\.js: import failed/],
    ];
    for (const [js, message] of cases) {
        const {window, beacons} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
        await withFetch(emptyWire(), async requests => {
            await assert.rejects(new PageBootstrap({config: CONFIG, resources: {css: ['/a.css'], js},
                document: window.document}).run(), message);
            assert.deepEqual(requests, [], 'no main request');
        });
        assert.equal(window.gramlot, undefined, String(message));
        assert.equal(window.document.getElementById('gramlot-root').childNodes.length, 0);
        assert.deepEqual(links(window.document), ['/a.css']);
        assert.equal(beacons.length, 1);
        assert.equal(beacons[0].url, '/gramlot/close');
        assert.equal(await beacons[0].body.text(), '{"pageId":"page"}');
        window.dispatchEvent(new window.Event('pagehide'));
        assert.equal(beacons.length, 1, 'the bootstrap listener is removed');
    }
}));

test('d-logic: a logic module without the Logic export starts the page and adds no logic method', () => folder(async root => {
    await write(root, 'index.js', 'export const value = 1;\n');
    await write(root, 'tools.js', 'export const other = 2;\n');
    const {window} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
    const resources = {css: [], js: [{url: 'index.js', group: null}, {url: 'tools.js', group: 'tools'}]};
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources, document: window.document}).run());
    assert.equal(app.state, 'started');
    assert.deepEqual(Object.keys(app.logic), ['tools']);
    assert.deepEqual(Object.keys(app.logic.tools), []);
    assert.throws(() => app.src.logicRegistry.resolve('save', {nodeTag: 'div', label: 'probe'}),
        /named logic 'save' not found: the page logic has no method 'save' \(resources: .*index\.js\)/);
    app.dispose();
}));

test('the last received URL wins in the same group, whatever order the imports finish in', () => folder(async root => {
    await write(root, 'first.js', logic('calc() { return "first"; } keep() { return "kept"; }', 40));
    await write(root, 'second.js', logic('calc() { return "second"; }'));
    await write(root, 'common.js', logic('saluta() { return "common"; } base() { return "base"; }', 40));
    await write(root, 'index_aux.js', logic('saluta() { return "companion"; }'));
    const {window} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
    const resources = {css: [], js: [{url: 'first.js', group: 'calcoli'}, {url: 'second.js', group: 'calcoli'},
        {url: 'common.js', group: null}, {url: 'index_aux.js', group: null}]};
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources, document: window.document}).run());
    assert.equal(app.logic.calcoli.calc(), 'second');
    assert.equal(app.logic.calcoli.keep(), 'kept');
    // The companion (group null, loaded last) wins over a root-group file loaded before it.
    assert.equal(app.logic.saluta(), 'companion');
    assert.equal(app.logic.base(), 'base');
    app.dispose();
}));

test('the companion is registered before start(), and two pages are isolated', () => folder(async root => {
    await write(root, 'index_aux.js', logic('chi() { return this.page; } conta() { this.count = (this.count ?? 0) + 1; return this.count; }'));
    const resources = {css: [], js: [{url: 'index_aux.js', group: null}]};
    const seen = [];
    const run = async () => {
        const {window} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
        return withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources, document: window.document}).run(),
            () => seen.push({state: window.gramlot.state, companion: typeof window.gramlot.logic.chi}));
    };
    const one = await run();
    const two = await run();
    assert.deepEqual(seen, [{state: 'loading', companion: 'function'}, {state: 'loading', companion: 'function'}]);
    assert.notEqual(one.logic, two.logic);
    assert.equal(one.logic.chi(), one);
    assert.equal(two.logic.chi(), two);
    assert.equal(one.logic.conta(), 1);
    assert.equal(one.logic.conta(), 2);
    assert.equal(two.logic.conta(), 1);
    one.dispose();
    two.dispose();
}));

test('a JS file is free code: it finds gramlot and adds its methods with addProxy', () => folder(async root => {
    await write(root, 'base.js', `gramlot.addProxy('foo', {calcola(node, kwargs) { return ['base', this === gramlot.foo, kwargs.a]; },
        resta() { return 'kept'; }, totals: {somma(node, kwargs) { return kwargs.a + kwargs.b; }}});
gramlot.addProxy('old', {gone() {}});
gramlot.addProxy('logic', {salva(node, kwargs) { return ['salva', this === gramlot.logic, this.page === gramlot]; }, vecchio() {}});
`);
    await write(root, 'page.js', `gramlot.addProxy('foo', {calcola(node, kwargs) { return ['page', this === gramlot.foo, kwargs.a]; }});
gramlot.clearProxy('old');
gramlot.addProxy('old', {fresh() { return 'fresh'; }});
export class Logic { vecchio() { return 'Logic export'; } }
`);
    const {window} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
    const resources = {css: [], js: [{url: 'base.js', group: 'base'}, {url: 'page.js', group: null}]};
    const app = await withGlobalGramlot(window, () => withFetch(emptyWire(), () =>
        new PageBootstrap({config: CONFIG, resources, document: window.document}).run()));
    globalThis.gramlot = app;
    const node = {nodeTag: 'button', label: 'probe'};
    const call = (name, kwargs) => { const {group, method} = app.src.logicRegistry.resolve(name, node); return method.call(group, node, kwargs); };
    // The second addProxy replaces the method with the same name and keeps the others.
    assert.deepEqual(call('gramlot.foo.calcola', {a: 1}), ['page', true, 1]);
    assert.equal(call('gramlot.foo.resta'), 'kept');
    assert.equal(call('gramlot.foo.totals.somma', {a: 1, b: 2}), 3);
    // clearProxy and then addProxy replace the proxy completely.
    assert.deepEqual(Object.keys(app.old), ['fresh']);
    // The short name is the method of the page logic; the long form names the same method.
    assert.deepEqual(call('salva'), ['salva', true, true]);
    assert.deepEqual(call('gramlot.logic.salva'), ['salva', true, true]);
    // The Logic export of a file is registered after the code of every file.
    assert.equal(call('vecchio'), 'Logic export');
    for (const [name, message] of [
        ['gramlot.missing.calcola', /button 'probe': 'gramlot\.missing\.calcola' not found: gramlot has no proxy 'missing' that addProxy created/],
        ['gramlot.dom.getDomNode', /gramlot has no proxy 'dom' that addProxy created/],
        ['gramlot.foo', /the path names no method/],
        ['gramlot.foo.altro', /the proxy has no method 'altro'/],
        ['gramlot.foo.totals', /the proxy has no method 'totals'/],
        ['gramlot.foo.resta.x', /'resta' is not an object of the proxy/],
        ['gramlot.foo.toString', /the proxy has no method 'toString'/],
    ]) assert.throws(() => call(name), message, name);
    // The proxies and the other members of the framework are protected.
    for (const name of ['src', 'rpc', 'dom', 'utl', 'dvc', 'data', 'publish', 'addProxy', 'pageId']) {
        assert.throws(() => app.addProxy(name, {}), new RegExp(`gramlot\\.addProxy: '${name}' is a member of gramlot, not a proxy that addProxy created`));
        assert.throws(() => app.clearProxy(name), new RegExp(`gramlot\\.clearProxy: '${name}' is a member of gramlot`));
    }
    assert.throws(() => app.addProxy('a.b', {}), /invalid proxy name "a\.b"/);
    assert.throws(() => app.addProxy('bar', null), /the second argument is an object/);
    assert.throws(() => app.addProxy('logic', {page() {}}), /a logic method cannot be named 'page'/);
    assert.throws(() => app.addProxy('logic', {valore: 1}), /the member 'valore' of the proxy 'logic' is not a method/);
    // A proxy that does not exist has nothing to remove.
    app.clearProxy('nothing');
    // clearProxy('logic') removes the methods of the page logic and keeps its groups.
    assert.deepEqual(Object.keys(app.logic).sort(), ['base', 'salva', 'vecchio']);
    app.clearProxy('logic');
    assert.deepEqual(Object.keys(app.logic), ['base']);
    assert.throws(() => call('salva'), /named logic 'salva' not found/);
    app.dispose();
    delete globalThis.gramlot;
}));

test('a JS file that fails removes window.gramlot and closes the page', () => folder(async root => {
    await write(root, 'bad.js', `gramlot.addProxy('dom', {});\n`);
    const {window, beacons} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
    await withGlobalGramlot(window, () => withFetch(emptyWire(), async requests => {
        await assert.rejects(new PageBootstrap({config: CONFIG, resources: {css: [], js: [{url: 'bad.js', group: null}]},
            document: window.document}).run(), /bad\.js: import failed: gramlot\.addProxy: 'dom' is a member of gramlot/);
        assert.deepEqual(requests, [], 'no main request');
    }));
    assert.equal(window.gramlot, undefined);
    assert.equal(beacons.length, 1);
}));

test('a page closed during the imports mounts nothing and sends the close beacon', () => folder(async root => {
    await write(root, 'slow.js', logic('lento() {}', 40));
    const {window, beacons} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
    await withFetch(emptyWire(), async requests => {
        const running = new PageBootstrap({config: CONFIG, resources: {css: [], js: [{url: 'slow.js', group: null}]},
            document: window.document}).run();
        const retained = new window.Event('pagehide');
        Object.defineProperty(retained, 'persisted', {value: true});
        window.dispatchEvent(retained);
        assert.equal(beacons.length, 0, 'a page kept in the back-forward cache is not closed');
        window.dispatchEvent(new window.Event('pagehide'));
        assert.equal(beacons.length, 1);
        assert.equal(await running, null);
        assert.deepEqual(requests, []);
    });
    assert.equal(window.gramlot, undefined);
    assert.equal(window.document.getElementById('gramlot-root').childNodes.length, 0);
    assert.equal(beacons.length, 1);
    assert.equal(beacons[0].url, '/gramlot/close');
}));

/** The Python server of the fixture: GramlotFileServer pages, js_requires served as `/<name>.js` (GramlotFileServer refuses requires, Q10). */
const PYTHON_HOST = `
import asyncio, json, sys
from genro_tytx import to_tytx
from gramlot.documents import read_answer
from gramlot.server import GramlotFileServer, parse_requires
class LogicServer(GramlotFileServer):
    def resolve_resources(self, path, cls):
        return {"css": [], "js": [*({"url": f"/{name}.js", "group": name} for name in parse_requires(cls.js_requires)),
                                  {"url": "/calcolo_aux.js", "group": None}]}
async def source_text(server, page_id, name="main", params=None):
    response, blocks = read_answer(await server.call(to_tytx(
        {"id": "r1", "pageId": page_id, "contentType": "source", "name": name, "params": params or {}})))
    if "error" in response:
        raise LookupError(response["error"]["message"])
    return to_tytx(blocks[0])
async def run():
    server = LogicServer(sys.argv[1])
    opened = await server.open_page("/calcolo", prefix=sys.argv[1])
    return {"html": opened.html, "wire": await source_text(server, opened.page_id)}
print(json.dumps(asyncio.run(run())))
`;

/** The JavaScript twin of PYTHON_HOST. */
class LogicServer extends GramlotFileServer {
    async resolveResources(path, PageClass) {
        return {css: [], js: [...parseRequires(PageClass.js_requires).map(name => ({url: `/${name}.js`, group: name})),
            {url: '/calcolo_aux.js', group: null}]};
    }
}

/** Mount the fixture page through the real bootstrap and resolve every `func` of its Source. */
async function resolveEveryFunc({html, wire}) {
    const {window} = browser(html, pathToFileURL(`${LOGIC}/calcolo`).href);
    const app = await withFetch(wire, () => new PageBootstrap({...bootstrapArguments(html), document: window.document}).run());
    assert.equal(app.state, 'started');
    const nodes = sourceNodes(app.src.source).filter(node => node.attr.func);
    assert.deepEqual(nodes.map(node => node.attr.func),
        ['business.calcolaSconto', 'gui.scroll', 'somma', 'gnrcomponents.settingmanager.load']);
    const resolved = nodes.map(node => app.src.logicRegistry.resolve(node.attr.func, node));
    assert.deepEqual(resolved.map(({group}) => group),
        [app.logic.business, app.logic.gui, app.logic, app.logic.gnrcomponents.settingmanager]);
    const [sconto, scroll, somma, load] = resolved;
    assert.equal(sconto.method.call(sconto.group, {prezzo: 10}), 9);
    const scrolled = scroll.method.call(scroll.group, nodes[1], {x: 1});
    assert.equal(scrolled.group, app.logic.gui);
    assert.equal(scrolled.page, app);
    assert.equal(somma.method.call(somma.group, {a: 1, b: 2}), 3);
    assert.equal(load.method.call(load.group, nodes[3], {prezzo: 20}), 18);
    assert.equal(app.logic.azzera(nodes[1], {}).group, app.logic.gui);
    app.dispose();
}

test('a Source written in Python: every func resolves through the real bootstrap', async () => {
    const opened = JSON.parse(execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', PYTHON_HOST, LOGIC],
        {encoding: 'utf8'}));
    assert.deepEqual(bootstrapArguments(opened.html).resources.js.map(({url, group}) => [url, group]), [
        [versioned(`${LOGIC}/business.js`), 'business'], [versioned(`${LOGIC}/gui.js`), 'gui'],
        [versioned(`${LOGIC}/gnrcomponents/settingmanager.js`), 'gnrcomponents/settingmanager'], [versioned(`${LOGIC}/calcolo_aux.js`), null]]);
    await resolveEveryFunc(opened);
});

test('the same page written in JavaScript, with groups from js_requires given by a test server', async () => {
    const server = new LogicServer(LOGIC);
    const opened = await server.openPage('/calcolo', {prefix: LOGIC});
    await resolveEveryFunc({html: opened.html, wire: await sourceText(server, opened.pageId)});
});

/** Relative module imports reachable from `entry`, inside js/src. */
async function sourceGraph(entry, seen = new Set()) {
    if (seen.has(entry)) return seen;
    seen.add(entry);
    const text = await readFile(entry, 'utf8');
    for (const [, specifier] of text.matchAll(/(?:import|export)\s[^'"]*?from\s+['"](\.[^'"]+)['"]/g)) {
        await sourceGraph(resolve(dirname(entry), specifier), seen);
    }
    return seen;
}

const EVALUATION = [/\beval\s*\(/, /(?<![\w$.])Function\s*\(/, /\bset(?:Timeout|Interval)\s*\(\s*['"`]/];

test('CSP without unsafe-eval: the bootstrap and logic graph and the runtime bundle evaluate no strings, inline.js excepted', async () => {
    const source = fileURLToPath(new URL('../src/', import.meta.url));
    const inline = join(source, 'binding', 'inline.js');
    const graph = await sourceGraph(join(source, 'bootstrap.js'));
    assert.ok(graph.has(join(source, 'binding', 'logic.js')));
    assert.ok(graph.has(join(source, 'gramlot.js')));
    assert.ok(graph.has(inline));
    for (const filename of graph) {
        if (filename === inline) continue;
        const text = await readFile(filename, 'utf8');
        for (const pattern of EVALUATION) assert.doesNotMatch(text, pattern, `${filename}: ${pattern}`);
    }
    // The bundle as js/scripts/build-runtime.mjs builds it, dependencies included; esbuild opens the
    // code of each module with a `// <path>` line, so the section of inline.js is left out.
    const bundle = await build({...runtimeOptions['gramlot.js'], write: false, metafile: false, logLevel: 'silent'});
    const sections = bundle.outputFiles[0].text.split(/^(?=\/\/ \S+\.m?js$)/m);
    assert.equal(sections.filter(section =>  /^\/\/ (?:js\/)?src\/binding\/inline\.js\n/.test(section)).length, 1);
    const text = sections.filter(section => ! /^\/\/ (?:js\/)?src\/binding\/inline\.js\n/.test(section)).join('');
    assert.match(text, /PageBootstrap/);
    for (const pattern of EVALUATION) assert.doesNotMatch(text, pattern, `bundle: ${pattern}`);
});

test('CSP without unsafe-eval: a page with named logic only never calls the inline compiler', async () => {
    const opened = JSON.parse(execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', PYTHON_HOST, LOGIC],
        {encoding: 'utf8'}));
    const original = globalThis.Function;
    let calls = 0;
    globalThis.Function = new Proxy(original, {
        construct(target, args) { calls += 1; return Reflect.construct(target, args); },
        apply(target, self, args) { calls += 1; return Reflect.apply(target, self, args); },
    });
    try {
        const {window} = browser(opened.html, pathToFileURL(`${LOGIC}/calcolo`).href);
        const app = await withFetch(opened.wire, () => new PageBootstrap({...bootstrapArguments(opened.html), document: window.document}).run());
        app.data.setItem('ordine.prezzo', 10);
        app.data.setItem('ordine.a', 1);
        app.data.setItem('ordine.b', 2);
        assert.equal(app.data.getItem('ordine.sconto'), 9);
        assert.equal(app.data.getItem('ordine.totale'), 3);
        assert.equal(calls, 0);
        // The probe sees the compiler: one inline formula, received with the Source of a second page, is one call.
        const element = window.document.body.appendChild(window.document.createElement('section'));
        const probe = new Gramlot({document: window.document, element, transport: false});
        mount(probe, root => root.dataFormula({result_path: 'inline', formula: 'a * 2', a: '^a'}));
        probe.data.setItem('a', 4);
        assert.equal(probe.data.getItem('inline'), 8);
        assert.equal(calls, 1);
        probe.dispose();
        app.dispose();
    } finally {
        globalThis.Function = original;
    }
});

test('application collection grammar and browser module load before Source, including fragments', () => folder(async root => {
    const buildId='sha256:'+'a'.repeat(64);
    const registry = new URL('../src/components/registry.js', import.meta.url).href;
    const container = new URL('../src/components/container.js', import.meta.url).href;
    await write(root, 'trial.js', `import {defineCollection,defineComponent} from ${JSON.stringify(registry)};
import {Container} from ${JSON.stringify(container)};
export default defineCollection({name:'trial',components:[defineComponent({name:'trialPanel',tag:'gramlot-trial-panel',base:Container,subTags:'*',implementation:Base=>class extends Base {}})]});
export const buildId=${JSON.stringify(buildId)};`);
    const {default: trial} = await import(pathToFileURL(root+'/trial.js').href);
    await write(root, 'index.js', `import {Page as Base} from ${JSON.stringify(PAGE_MODULE)};
export class Page extends Base {
    main(root) { root.trialPanel().textbox({id:'customer', value:'^customer', lbl:'Customer'}); root.dataSetter({destination_path:'customer',value:'Ada'}); }
    more(root) { root.trialPanel().checkbox({value:false, lbl:'Contact'}); }
}
Page.registerSource('more');`);
    const server = new GramlotFileServer(root, {collections:[{name:'trial',grammar:trial.toDocument(), module:'/trial.js',buildId,css:[],dependencies:[]}]});
    const opened = await server.openPage('/', {prefix:root});
    const args = bootstrapArguments(opened.html);
    assert.deepEqual(args.resources.collections.find(item=>item.name==='trial'),{name:'trial',url:root+'/trial.js',buildId});
    assert.ok(args.resources.collections.some(item=>item.name==='inputs'));
    const wire = await sourceText(server, opened.pageId);
    assert.match(await sourceText(server, opened.pageId, 'more'), /gramlot-checkbox/);
    const {window} = browser(EMPTY_PAGE, pathToFileURL(root+'/index.html').href);
    await withFetch(wire, async () => {
        const app = await new PageBootstrap({...args, document:window.document}).run();
        const field = window.document.getElementById('customer');
        assert.equal(field.control.value,'Ada');
        field.control.value='Grace';
        field.control.dispatchEvent(new window.Event('change',{bubbles:true}));
        assert.equal(app.data.getItem('customer'),'Grace');
        app.dispose();
    });
}));

test('hosted browser modules can import the prepared layout collection', () => folder(async root => {
    await write(root, 'index.js', `import {Page as Base} from ${JSON.stringify(PAGE_MODULE)}; export class Page extends Base { main(root) { root.p('Hello'); } }`);
    const server = new GramlotFileServer(root);
    const opened = await server.openPage('/', {prefix:root});
    const match = opened.html.match(/<script type="importmap" nonce="[^"]+">(.*?)<\/script>/s);
    const imports = JSON.parse(match[1]).imports;
    assert.equal(imports['@gramlot/collections/layout'], root + server.collections.find(item=>item.name==='layout').module);
}));

test('a page imports no file of a standard collection: the runtime bundle carries them', () => folder(async root => {
    await write(root, 'index.js', `import {Page as Base} from ${JSON.stringify(PAGE_MODULE)};
export class Page extends Base {
    main(root) {
        const box = root.groupBox({title: 'Customer'});
        box.textbox({id: 'customer', value: '^customer', lbl: 'Customer'});
        root.chatMessages({id: 'messages', storepath: 'messages'});
    }
}`);
    const server = new GramlotFileServer(root);
    const opened = await server.openPage('/', {prefix: root});
    const args = bootstrapArguments(opened.html);
    assert.deepEqual(args.resources.collections.map(record => record.name).sort(),
        ['audio', 'catalog', 'charts', 'chat', 'drawing', 'editors', 'grid', 'grouplets', 'inputs', 'layout', 'systools', 'tree', 'uploads']);
    // An import of any record fails: the URLs name missing files.
    args.resources.collections = args.resources.collections.map(record =>
        ({...record, url: pathToFileURL(`${root}/missing/${record.name}.js`).href}));
    const wire = await sourceText(server, opened.pageId);
    const {window} = browser(EMPTY_PAGE, pathToFileURL(root + '/index.html').href);
    await withFetch(wire, async () => {
        const app = await new PageBootstrap({...args, document: window.document}).run();
        assert.equal(app.state, 'started');
        assert.ok(window.document.getElementById('customer').control);
        assert.equal(window.document.getElementById('messages').localName, 'gramlot-chat-messages');
        for (const record of args.resources.collections) assert.ok(app.getCollection(record.name), record.name);
        app.dispose();
    });
}));

test('only the wrapper selection reaches the main Source from the page URL', async () => {
    for (const [query, params] of [['?other=x', {}], ['?wrapper=data%2Cgallery&other=x#intro', {wrapper: 'data,gallery'}]]) {
        const {window} = browser(EMPTY_PAGE, 'https://example.org/' + query);
        const calls = [];
        await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources: {css: [], js: []}, document: window.document}).run(),
            (_, request) => calls.push([request.name, {...request.params}]));
        assert.deepEqual(calls, [['main', params]]);
        window.close();
    }
});

/** The values the marker `data-gramlot-loading` of `window` takes, in order, with the time from the call in ms. */
function loadingMarkers(window) {
    const start = Date.now(), values = [];
    const root = window.document.documentElement;
    const record = () => values.push([root.getAttribute('data-gramlot-loading'), Date.now() - start]);
    new window.MutationObserver(record).observe(root,
        {attributes: true, attributeFilter: ['data-gramlot-loading']});
    return values;
}
const pause = ms => new Promise(done => setTimeout(done, ms));
const holdStyle = document => [...document.head.querySelectorAll('style')].filter(style => style.textContent === pageLoadingStyle);

test('#126: the page stays hidden while it starts and shows after its calls stay quiet', async () => {
    const {window} = browser(EMPTY_PAGE, 'https://example.org/');
    const markers = loadingMarkers(window);
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources: {css: [], js: []},
        document: window.document}).run());
    assert.equal(app.state, 'started');
    assert.equal(window.document.documentElement.getAttribute('data-gramlot-loading'), 'hidden', 'run resolves before the reveal');
    assert.equal(holdStyle(window.document).length, 1);
    // A startup call in flight keeps the page hidden.
    app.rpc.remoteRequests.set('startup', new AbortController());
    await pause(350);
    assert.equal(window.document.documentElement.getAttribute('data-gramlot-loading'), 'waiting', 'the indicator after its delay');
    app.rpc.remoteRequests.delete('startup');
    await pause(200);
    assert.equal(window.document.documentElement.getAttribute('data-gramlot-loading'), 'revealing');
    await pause(450);
    assert.equal(window.document.documentElement.hasAttribute('data-gramlot-loading'), false);
    assert.equal(holdStyle(window.document).length, 0, 'the style of the hold is removed');
    await pause(0);
    assert.deepEqual(markers.map(([value]) => value), ['hidden', 'waiting', 'revealing', null]);
    const revealed = markers[2][1];
    assert.ok(revealed >= 420, `revealed after the call ended and the quiet time (${revealed} ms)`);
    app.dispose();
    window.close();
});

test('#126: the hold takes the style of the starting HTML of a server, and the theme background ends with it', async () => {
    const {html} = await new GramlotFileServer(LOGIC).openPage('/calcolo');
    const {window} = browser(html, 'https://example.org/');
    const document = window.document;
    assert.equal(document.documentElement.getAttribute('data-gramlot-loading'), 'hidden', 'held from the first frame');
    const [background] = [...document.head.children].filter(element => element.localName === 'style' && element.textContent.includes('color-scheme'));
    assert.equal(holdStyle(document).length, 1);
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources: {css: [], js: []}, document}).run());
    assert.equal(holdStyle(document).length, 1, 'no second style of the hold');
    await pause(600);
    assert.equal(document.documentElement.hasAttribute('data-gramlot-loading'), false);
    assert.equal(holdStyle(document).length, 0);
    // The style of the theme background applies only with the marker: it stays, without effect.
    assert.match(background.textContent, /^:root\[data-gramlot-loading\]\{color-scheme:light dark;background:light-dark\(#ffffff,#141414\);\}/);
    app.dispose();
    window.close();
});

test('#126: a fast page shows no loading indicator', async () => {
    const {window} = browser(EMPTY_PAGE, 'https://example.org/');
    const markers = loadingMarkers(window);
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources: {css: [], js: []},
        document: window.document}).run());
    await pause(700);
    assert.deepEqual(markers.map(([value]) => value), ['hidden', 'revealing', null]);
    app.dispose();
    window.close();
});

test('#126: a call that never ends keeps the page hidden only until the cap', async () => {
    const {window} = browser(EMPTY_PAGE, 'https://example.org/');
    const markers = loadingMarkers(window);
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources: {css: [], js: []},
        document: window.document}).run());
    app.rpc.remoteRequests.set('long-polling', new AbortController());
    await pause(2200);
    const [value, time] = markers.at(-1);
    assert.equal(value, 'revealing');
    assert.ok(time >= 1950, `revealed at the cap (${time} ms)`);
    app.dispose();
    window.close();
});

test('#126: a page disposed while held shows at once, with no fade', async () => {
    const {window} = browser(EMPTY_PAGE, 'https://example.org/');
    const app = await withFetch(emptyWire(), () => new PageBootstrap({config: CONFIG, resources: {css: [], js: []},
        document: window.document}).run());
    app.rpc.remoteRequests.set('startup', new AbortController());
    app.dispose();
    assert.equal(window.document.documentElement.hasAttribute('data-gramlot-loading'), false);
    assert.equal(holdStyle(window.document).length, 0);
    window.close();
});

test('#126: a failed start shows the page at once, with no fade, so the error stays visible', () => folder(async root => {
    await write(root, 'bad.js', `throw new Error('broken');\n`);
    const {window} = browser(EMPTY_PAGE, pathToFileURL(`${root}/index`).href);
    await withFetch(emptyWire(), async () => {
        await assert.rejects(new PageBootstrap({config: CONFIG, resources: {css: [], js: [{url: 'bad.js', group: null}]},
            document: window.document}).run(), /bad\.js: import failed: broken/);
    });
    assert.equal(window.document.documentElement.hasAttribute('data-gramlot-loading'), false, 'no fade');
    assert.equal(holdStyle(window.document).length, 0);
    window.close();
}));
