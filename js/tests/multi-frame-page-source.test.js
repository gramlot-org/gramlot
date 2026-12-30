// The JavaScript MultiFramePage (src/server/multi-frame-page.js): the bar of icons, one panel for each
// frame, the settings and the files of the class. Mirror of tests/test_multi_frame_page.py.
import test from 'node:test';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Bag, GramlotBuilder, MultiFramePage, AppSwitcher} from '../src/index.js';
import {GramlotFileServer} from '../src/server/index.js';
import layout from '../src/components/layout.js';
import tree from '../src/components/tree.js';
import inputs from '../src/components/inputs.js';
import buttons from '../src/components/buttons.js';

class Frames extends MultiFramePage {
    menubar(bar) {
        this.openframe(bar, {caption: 'One', icon: 'play', url: '/one/'});
        this.openframe(bar, {caption: 'Two', icon: 'home', url: '/two/', tip: 'Second'});
        bar.spacer({flex: 1});
        this.opensettings(bar);
    }
}

function built(page) {
    const builder = new GramlotBuilder(null, {page, collections: [layout, tree, inputs, buttons]});
    page.main(builder.root);
    return builder;
}

/** Every node below `bag`, the nodes of the inner Bags included. */
function nodes(bag, found = []) {
    for (const node of bag.getNodes()) {
        found.push(node);
        if (node.value instanceof Bag) nodes(node.value, found);
    }
    return found;
}

const byId = builder => Object.fromEntries(nodes(builder.source).filter(node => node.getAttr('id'))
    .map(node => [node.getAttr('id'), node]));

/** The values that the page gives to its Data at start, by path. */
const startValues = every => Object.fromEntries(every.filter(node => node.getAttr('destination_path'))
    .map(node => [node.getAttr('destination_path'), node.getAttr('value')]));

test('a declared menubar builds the same frames and settings as the method', () => {
    class Declared extends MultiFramePage {
        static menubar = 'one,two,*,settings';
        slot_one(bar) { this.openframe(bar, {caption: 'One', icon: 'play', url: '/one/'}); }
        slot_two(bar) { this.openframe(bar, {caption: 'Two', icon: 'home', url: '/two/', tip: 'Second'}); }
    }
    assert.equal(built(new Declared()).toTytx(), built(new Frames()).toTytx());
});

test('settings only and unknown menu slot', () => {
    class SettingsOnly extends MultiFramePage { static menubar = '*,settings'; }
    const page = new SettingsOnly();
    const ids = byId(built(page));
    assert.deepEqual(page.frames, []);
    assert.equal(ids['multiframe-settings-button'].getAttr('action'), 'gramlot.frameManager.toggleSettings');
    class Unknown extends MultiFramePage { static menubar = 'unknown'; }
    assert.throws(() => built(new Unknown()), /slot_unknown/);
});

test('openframe adds one icon and one panel for each frame', () => {
    const page = new Frames();
    const ids = byId(built(page));
    assert.deepEqual(page.frames, [{code: 'frame_0', caption: 'One', url: '/one/'},
        {code: 'frame_1', caption: 'Two', url: '/two/'}]);
    const one = ids['multiframe-frame_0'], two = ids['multiframe-frame_1'];
    assert.equal(one.getAttr('action'), 'gramlot.frameManager.open');
    assert.equal(two.getAttr('action'), 'gramlot.frameManager.open');
    assert.deepEqual([one.getAttr('caption'), one.getAttr('icon'), one.getAttr('checked')],
        ['One', 'play', '^.selected.frame_0']);
    assert.deepEqual(one.getAttr('parameters'), {frame: 'frame_0'});
    // The other keys of openframe are attributes of the menuline.
    assert.equal(two.getAttr('tip'), 'Second');
    // The iframe has no page at start: the browser sets it at the first show of the panel.
    assert.equal(ids['multiframe-frame_0-iframe'].getAttr('src'), '^.opened.frame_0');
    assert.equal(ids['multiframe-frame_1-iframe'].getAttr('src'), '^.opened.frame_1');
    // The page of each frame receives the settings of this page in its own `_gramlot.settings`.
    assert.equal(ids['multiframe-frame_0-iframe'].getAttr('copy_paths'), '_gramlot.settings');
});

test('start values, settings and controllers', () => {
    const builder = built(new Frames());
    const every = nodes(builder.source);
    const values = startValues(every);
    assert.equal(values['.active'], 'frame_0');
    assert.equal(values['.showTabs'], true);
    assert.equal(values['.settingsOpen'], false);
    assert.deepEqual(values['.urls'].getNodes().map(node => [node.label, node.value]),
        [['frame_0', '/one/'], ['frame_1', '/two/']]);
    const ids = byId(builder);
    assert.equal(ids['multiframe-settings-button'].getAttr('action'), 'gramlot.frameManager.toggleSettings');
    // The fields of FramePage, then the field of the tabs.
    for (const name of ['baseTheme', 'density', 'palette', 'labelPosition', 'showTabs']) assert.ok(`multiframe-${name}` in ids, name);
    assert.equal(ids['multiframe-theme'].getAttr('value'), '^.theme');
    assert.equal(ids['multiframe-theme'].getAttr('values'), 'auto:System,light:Light,dark:Dark');
    assert.deepEqual(['min','max','step','curve'].map(k => ids['multiframe-density'].getAttr(k)),
        [-50,50,0.1,'quadratic']);
    assert.equal(ids['multiframe-density'].nodeTag, 'slider2d');
    assert.equal(ids['multiframe-density'].getAttr('point'), '^.spacing');
    assert.equal(ids['multiframe-showTabs'].getAttr('value'), '^.showTabs');
    const panels = every.filter(node => node.getAttr('pageName'));
    assert.deepEqual(panels.map(panel => panel.getAttr('pageName')), ['frame_0','frame_1','tabs','appearance.theme','appearance.style','appearance.widgets']);
    assert.deepEqual(panels.slice(0, 2).map(panel => [panel.getAttr('pageName'), panel.getAttr('title'), panel.getAttr('detachable')]),
        [['frame_0', 'One', true], ['frame_1', 'Two', true]]);
    const funcs = new Set(every.filter(node => node.getAttr('func')).map(node => node.getAttr('func')));
    assert.deepEqual(funcs, new Set(['gramlot.frameManager.mount', 'gramlot.frameManager.frameSelected',
        'gramlot.frameManager.framesClass','gramlot_index.indexWidgetStep',
        'gramlot_index.indexWidgetStepLabel','gramlot_index.indexSetWidgetStep']));
});

test('showTabs of the class is the start value', () => {
    class Hidden extends Frames { static showTabs = false; }
    assert.equal(startValues(nodes(built(new Hidden()).source))['.showTabs'], false);
});

test('a page without menubar and a frame without url are errors', () => {
    assert.throws(() => built(new MultiFramePage()), /defines menubar/);
    class NoUrl extends MultiFramePage {
        menubar(bar) { this.openframe(bar, {caption: 'One'}); }
    }
    assert.throws(() => built(new NoUrl()), {name: 'TypeError', message: /needs the url/});
});

test('the class says its file and the browser files beside it are the files of the Python class', () => {
    assert.equal(MultiFramePage.module_url, new URL('../src/server/multi-frame-page.js', import.meta.url).href);
    assert.equal(MultiFramePage.js_requires, 'multi_frame_page');
    assert.equal(MultiFramePage.css_requires, 'multi_frame_page');
    for (const suffix of ['js', 'css']) {
        const python = readFileSync(new URL(`../../src/gramlot/page/multi_frame_page.${suffix}`, import.meta.url));
        const javascript = readFileSync(new URL(`multi_frame_page.${suffix}`, MultiFramePage.module_url));
        assert.ok(python.equals(javascript), `multi_frame_page.${suffix}`);
    }
});

// Mirror of test_the_files_of_the_class_are_beside_it_and_the_server_serves_them in tests/test_multi_frame_page.py.
// The URL has the name of the class in place of the name of the Python module (amendment 11.131).
test('the files of the class are beside it and the server serves them', async () => {
    const root = await mkdtemp(join(tmpdir(), 'gramlot-multiframe-js-'));
    try {
        await writeFile(join(root, 'package.json'), '{"type":"module"}');
        await writeFile(join(root, 'index.js'),
            `import {MultiFramePage} from ${JSON.stringify(new URL('../src/server/page.js', import.meta.url).href)};
export class Page extends MultiFramePage {
    menubar(bar) {
        this.openframe(bar, {caption: 'One', icon: 'play', url: '/one/'});
        this.opensettings(bar);
    }
}
`);
        const server = new GramlotFileServer(root);
        const {html} = await server.openPage('/');
        const resources = JSON.parse(html.match(/"resources":(\{.*?\})\}\)/s)[1]);
        const folder = '/gramlot/requires/MultiFramePage';
        const version = createHash('sha256').update(readFileSync(new URL('../src/server/multi_frame_page.js', import.meta.url))).digest('hex').slice(0, 16);
        assert.deepEqual(resources.js, [{url: `${folder}/multi_frame_page.js?v=${version}`, group: 'multi_frame_page'}]);
        assert.equal(resources.css.at(-1), `${folder}/multi_frame_page.css`);
        for (const suffix of ['js', 'css']) {
            const served = await server.companionFile(`${folder}/multi_frame_page.${suffix}`);
            const beside = readFileSync(new URL(`../src/server/multi_frame_page.${suffix}`, import.meta.url));
            assert.ok(readFileSync(served).equals(beside), suffix);
        }
    } finally {
        await rm(root, {recursive: true, force: true});
    }
});

test('AppSwitcher builds authorized frames without sharing the settings branch', () => {
    const apps = new Bag();
    class Launcher extends AppSwitcher {
        apps() { return apps; }
    }
    const active = page => nodes(built(page).source).find(n => n.getAttr('destination_path') === '.active').getAttr('value');
    assert.equal(active(new Launcher()), null);
    apps.setItem('ide', null, {title:'IDE', url:'/ide/', icon:'code', description:'Edit'});
    assert.equal(active(new Launcher()),'ide');
    class Home extends Launcher { home(pane) { pane.welcomePane(); } }
    assert.equal(active(new Home()),'home');
    const frame = byId(built(new Home()))['multiframe-ide-iframe'];
    assert.equal(frame.getAttr('src'),'^.opened.ide');
    assert.ok(!frame.getAttr('copy_paths'));
    apps.setItem('home', null, {title:'Home', url:'/'});
    assert.throws(() => built(new Launcher()), /key/);
});
