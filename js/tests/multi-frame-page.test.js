import './fixtures/standard-collection-imports.mjs';
// MultiFramePage (src/gramlot/page/multi_frame_page.py) through the Python file server and the real browser
// bootstrap in jsdom: the bar of icons, the frames, the settings and the proxy `gramlot.frameManager`.
//
// The server gives the URL `/gramlot/requires/gramlot.page.multi_frame_page/multi_frame_page.js` to the file
// beside the Python class. The test uses a folder as the mount prefix and copies the file to that path there.
import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile, copyFile, mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {PageBootstrap} from '../src/index.js';
import {layoutWindow} from './helpers/layout-window.js';

const PAGE_FOLDER = fileURLToPath(new URL('../../src/gramlot/page/', import.meta.url));
const REQUIRES = 'gramlot/requires/gramlot.page.multi_frame_page';

const PAGE = `from gramlot import MultiFramePage
class Page(MultiFramePage):
    menubar = "one,two,*,settings"

    def slot_one(self, bar):
        self.openframe(bar, caption="One", icon="play", url="/one/")

    def slot_two(self, bar):
        self.openframe(bar, caption="Two", icon="home", url="/two/")
`;

const PYTHON_HOST = `
import asyncio, json, sys
from genro_tytx import to_tytx
from gramlot.documents import read_answer
from gramlot.server import GramlotFileServer
async def run():
    server = GramlotFileServer(sys.argv[1])
    opened = await server.open_page("/", prefix=sys.argv[1])
    response, blocks = read_answer(await server.call(to_tytx(
        {"id": "r1", "pageId": opened.page_id, "contentType": "source", "name": "main", "params": {}})))
    return {"html": opened.html, "wire": to_tytx(blocks[0])}
print(json.dumps(asyncio.run(run())))
`;
import {answerText} from './helpers/rpc-answer.js';

function bootstrapArguments(html) {
    const match = html.match(/import \{PageBootstrap\} from "[^"]*";await new PageBootstrap\((.*)\)\.run\(\);<\/script>/s);
    assert.ok(match, 'the bootstrap script calls PageBootstrap');
    return JSON.parse(match[1]);
}

/** Mount the Python page in jsdom; `gramlot` of the JS file and of its methods is the page of the test. */
async function mounted(run, page = PAGE) {
    const root = await mkdtemp(join(tmpdir(), 'gramlot-multiframe-'));
    const original = globalThis.fetch;
    let app;
    try {
        await writeFile(join(root, 'package.json'), '{"type":"module"}');
        await writeFile(join(root, 'index.py'), page);
        await mkdir(join(root, REQUIRES), {recursive: true});
        await copyFile(join(PAGE_FOLDER, 'multi_frame_page.js'), join(root, REQUIRES, 'multi_frame_page.js'));
        const {html, wire} = JSON.parse(execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3',
            ['-c', PYTHON_HOST, root], {encoding: 'utf8'}));
        const resources = bootstrapArguments(html).resources;
        const version = createHash('sha256').update(await readFile(join(PAGE_FOLDER, 'multi_frame_page.js'))).digest('hex').slice(0, 16);
        assert.deepEqual(resources.js, [{url: `${root}/${REQUIRES}/multi_frame_page.js?v=${version}`, group: 'multi_frame_page'}]);
        assert.equal(resources.css.at(-1), `${root}/${REQUIRES}/multi_frame_page.css`);
        const {window} = new JSDOM(html, {url: pathToFileURL(`${root}/`).href});
        Object.defineProperty(window.screen, 'width', {value:375});
        const layoutTest = layoutWindow(window);
        window.HTMLElement.prototype.showPopover = function() {this.style.display='block';};
        const append = window.document.head.append.bind(window.document.head);
        window.document.head.append = (...nodes) => {
            append(...nodes);
            for (const node of nodes) if (node.rel === 'stylesheet') queueMicrotask(() => node.dispatchEvent(new window.Event('load')));
        };
        window.navigator.sendBeacon = () => true;
        globalThis.fetch = async (url, options) => {
            const {id, contentType} = fromTytx(options.body);
            return {ok: true, status: 200, text: async () => answerText({id, contentType, value: wire})};
        };
        Object.defineProperty(globalThis, 'gramlot', {get: () => window.gramlot, configurable: true});
        app = await new PageBootstrap({...bootstrapArguments(html), document: window.document}).run();
        await run(app, window, layoutTest);
    } finally {
        app?.dispose();
        delete globalThis.gramlot;
        globalThis.fetch = original;
        await rm(root, {recursive: true, force: true});
    }
}

const settle = () => new Promise(resolve => setTimeout(resolve, 20));

test('MultiFramePage: the icons show the frames and each frame loads at its first show', () => mounted(async (app, window, layoutTest) => {
    assert.equal(app.state, 'started');
    assert.deepEqual(Object.keys(app.frameManager).sort(), ['choose', 'frameSelected', 'framesClass', 'mount', 'open', 'toggleSettings']);
    await settle();
    const read = name => app.data.getItem(`multiframe.${name}`);
    const document = window.document;
    const frame = code => document.getElementById(`multiframe-${code}-iframe`);
    const icon = code => document.getElementById(`multiframe-${code}`);
    // The first frame is active at start; the second frame has no page.
    assert.equal(read('active'), 'frame_0');
    assert.equal(read('opened.frame_0'), '/one/');
    assert.equal(read('opened.frame_1'), null);
    layoutTest.resize(frame('frame_0'), 640, 480);
    assert.equal(frame('frame_0').getAttribute('src'), '/one/');
    assert.ok(!frame('frame_1').getAttribute('src'));
    assert.equal(icon('frame_0').getAttribute('aria-checked'), 'true');
    assert.equal(icon('frame_1').getAttribute('aria-checked'), 'false');
    // The icon of the second frame shows it and loads its page.
    const node = app.dom.getBaseSourceNode(icon('frame_1'));
    assert.equal(node.getAttr('action'), 'gramlot.frameManager.open');
    const {group, method} = app.src.logicRegistry.resolve(node.getAttr('action'), node);
    assert.equal(group, app.frameManager);
    method.call(group, node, {});
    await settle();
    assert.equal(read('active'), 'frame_1');
    assert.equal(read('opened.frame_1'), '/two/');
    layoutTest.resize(frame('frame_1'), 640, 480);
    assert.equal(frame('frame_1').getAttribute('src'), '/two/');
    assert.equal(frame('frame_0').getAttribute('src'), '/one/');
    assert.equal(icon('frame_0').getAttribute('aria-checked'), 'false');
    assert.equal(icon('frame_1').getAttribute('aria-checked'), 'true');
    // The tabs of the container select the frame too: the Data is the same.
    const tabs = document.querySelector('gramlot-tab-container');
    assert.deepEqual([...tabs.shadowRoot.querySelectorAll('[role=tab] .caption')].map(caption => caption.textContent), ['One', 'Two']);
    app.data.setItem('multiframe.active', 'frame_0');
    await settle();
    assert.equal(icon('frame_0').getAttribute('aria-checked'), 'true');
}));

test('MultiFramePage: the settings panel, the theme fields and the tabs field', () => mounted(async (app, window) => {
    await settle();
    const read = name => app.data.getItem(`multiframe.${name}`);
    const document = window.document;
    // The settings icon opens and closes the panel.
    const button = app.dom.getBaseSourceNode(document.getElementById('multiframe-settings-button'));
    const toggle = () => { const {group, method} = app.src.logicRegistry.resolve(button.getAttr('action'), button); method.call(group, button, {}); };
    assert.equal(read('settingsOpen'), false);
    toggle();
    assert.equal(read('settingsOpen'), true);
    toggle();
    assert.equal(read('settingsOpen'), false);
    // The fields that every page has, then the field of the tabs.
    for (const name of ['baseTheme', 'density', 'palette', 'labelPosition', 'showTabs']) assert.ok(document.getElementById(`multiframe-${name}`), name);
    // mount connected the theme: the Data has the values and a change reaches the document.
    // The fixture uses a phone screen.
    assert.deepEqual([read('theme'), read('appearance'), read('density'), read('palette')], ['auto', 'tonal', 0, 'default']);
    const slider = document.getElementById('multiframe-density').control;
    const selected = () => [...slider.querySelectorAll('input')].map(input=>input.valueAsNumber);
    assert.deepEqual(selected(),[0,0]);
    slider.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
    await settle();
    assert.equal(read('style.spacing.x'),0.1);
    assert.deepEqual(selected(),[0.1,0]);
    slider.dispatchEvent(new window.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true}));
    await settle();
    assert.deepEqual(selected(),[0.1,-0.1]);
    assert.equal(read('spacingY'),0.1);
    app.data.setItem('multiframe.style.reset',true);
    await settle();
    assert.deepEqual(selected(),[0,0]);
    app.data.setItem('multiframe.theme', 'dark');
    await settle();
    assert.equal(document.documentElement.getAttribute('data-theme'), 'dark');
    // The tabs field hides the tabs with a class of the container.
    const tabs = document.querySelector('gramlot-tab-container');
    assert.equal(read('showTabs'), true);
    assert.ok(!tabs.classList.contains('gramlot-multiframe-no-tabs'));
    app.data.setItem('multiframe.showTabs', false);
    await settle();
    assert.ok(tabs.classList.contains('gramlot-multiframe-no-tabs'));
}));

test('MultiFramePage: the settings go to the page of each frame with copy_paths', () => mounted(async (app, window) => {
    await settle();
    const frame = window.document.getElementById('multiframe-frame_0-iframe');
    const sent = [];
    frame.contentWindow.postMessage = message => sent.push(message);
    app.data.setItem('_gramlot.settings.lbl_position', 'TC');
    const receive = message => window.dispatchEvent(new window.MessageEvent('message', {source: frame.contentWindow, origin: 'null',
        data: {type: 'gramlot:message', session: 'child-session', ready: true, channels: {},
            pageId: 'child-page', recipient: sent[0]?.session, ...message}}));
    // The page in the frame connects: it receives the whole branch, to write at the same path.
    receive({kind: 'hello'});
    receive({kind: 'ready'});
    const published = () => sent.filter(message => message.channel === 'publish').map(message => fromTytx(message.wire));
    assert.equal(published().length, 1);
    assert.deepEqual({topic: published()[0].topic, copy: published()[0].copy, path: published()[0].payload.path},
        {topic: 'ext_data_change', copy: ['_gramlot.settings'], path: '_gramlot.settings'});
    assert.equal(published()[0].payload.value.getItem('lbl_position'), 'TC');
    app.data.setItem('_gramlot.settings.lbl_position', 'L');
    assert.deepEqual(published().at(-1).payload,
        {path: '_gramlot.settings.lbl_position', evt: 'upd_value', value: 'L', attr: {}, index: null});
}));

test('frame selection loads only catalog URLs and retains a visited frame across Home and unknown keys', () => mounted(async (app, window, layoutTest) => {
    await settle();
    const frame = window.document.getElementById('multiframe-frame_0-iframe');
    layoutTest.resize(frame, 640, 480);
    const page = frame.contentWindow;
    assert.ok(page);
    const opened = app.data.getItem('multiframe.opened');
    for (const key of ['home', 'unlisted', 'frame_1', 'frame_0']) {
        app.data.setItem('multiframe.active',key);
        await settle();
    }
    assert.equal(opened.getNode('home'), null);
    assert.equal(opened.getNode('unlisted'), null);
    assert.equal(opened.getItem('frame_1'), '/two/');
    assert.equal(frame.contentWindow, page);
    assert.equal(frame.getAttribute('src'), '/one/');
}));

test('AppSwitcher starts at Home and keeps an app mounted after changing the active key', () => mounted(async (app, window, layout) => {
    const read = key => app.data.getItem('multiframe.' + key);
    assert.equal(read('active'), 'home');
    const frame = window.document.getElementById('multiframe-editor-iframe');
    assert.ok(!frame.getAttribute('src'));
    assert.equal(window.document.querySelectorAll('gramlot-navigation-list').length,1);
    await settle();
    const rows = window.document.querySelector('gramlot-navigation-list').shadowRoot.querySelectorAll('button');
    assert.equal(rows.length,2);
    rows[0].click();
    await settle();
    assert.equal(read('active'),'editor');
    layout.resize(frame,640,480);
    await settle();
    assert.equal(frame.getAttribute('src'),'/editor/');
    const original = frame.contentWindow;
    for (const key of ['tools','editor']) {
        app.data.setItem('multiframe.active',key);
        await settle();
    }
    assert.equal(frame.contentWindow,original);
    assert.equal(read('opened.tools'),'/tools/');
}, `from gramlot import AppSwitcher
from genro_bag import Bag
class Page(AppSwitcher):
    def apps(self):
        apps = Bag()
        for key in ('editor', 'tools'):
            apps.set_item(key, None, title=key, icon='code', description='Open', url='/'+key+'/')
        return apps
    def home(self, pane):
        pane.welcomePane()
`));
