import {layoutWindow} from './helpers/layout-window.js';
import inputs from '../src/components/inputs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder, Bag, FramePage, SettingsPane, IndexPage, IndexLogic, mountIndexPage} from '../src/index.js';
import layout from '../src/components/layout.js';
import tree from '../src/components/tree.js';
const settle = () => new Promise(resolve => setTimeout(resolve, 0));

test('FramePage creates only implemented regions, including inherited hooks', () => {
    class Base extends FramePage { top(pane) { pane.p('Title'); } }
    class App extends Base { right(pane) { pane.setAttr({drawer: 'close', width: '220px'}); pane.p('Tools'); } }
    const b = new GramlotBuilder(null, {collections: [layout]});
    new App().main(b.root);
    const shell = b.source.getNodes()[0];
    const regions = shell.value.getNode('frame').value.getNodes();
    assert.deepEqual(regions.map(n => n.getAttr('region')), ['top', 'right', 'center']);
    assert.equal(regions[1].getAttr('drawer'), 'close');
});

// Mirror of test_openframe_adds_the_frame_of_a_page_with_the_settings in tests/test_installable_index.py.
test('openframe adds the frame of a page with the settings', () => {
    class Root extends IndexPage { static navigation = new Bag(); }
    const b = new GramlotBuilder();
    new Root().openframe(b.root, {caption: 'One', url: '/one', id: 'one-frame'});
    const frame = b.source.getNodes()[0];
    assert.deepEqual([frame.getAttr('src'), frame.getAttr('title'), frame.getAttr('id')], ['/one', 'One', 'one-frame']);
    assert.equal(frame.getAttr('copy_paths'), '_gramlot.settings');
    assert.throws(() => new Root().openframe(b.root, {caption: 'One'}),
        {name: 'TypeError', message: 'IndexPage.openframe needs the url of the page'});
});

test('FramePage writes the fields of the settings that every page has', () => {
    class App extends FramePage { static datapath = 'app'; static settingsId = 'app'; static locale = 'it-IT'; }
    const b = new GramlotBuilder(null, {collections: [layout, inputs, tree]});
    new SettingsPane(b.root, {page:new App()});
    const variant = b.source.getNodeByAttr('id','app-widget-variant');
    assert.equal(variant.nodeTag,'radioButtonText');
    assert.equal(variant.getAttr('value'),'^.widgets.variant');
    for (const key of ['radius','shadow']) {
        const node = b.source.getNodeByAttr('id', 'app-widget-' + key);
        assert.equal(node.nodeTag, 'horizontalSlider');
        assert.equal(node.getAttr('thin'),true);
        assert.equal(node.getAttr('value'), '^.' + key + 'Step');
    }
    assert.equal(b.source.getNodeByAttr('id', 'app-widget-preview').getAttr('lbl'), 'Nome');
    for (const key of ['baseTheme','palette','labelPosition']) {
        assert.equal(b.source.getNodeByAttr('id','app-'+key).getAttr('width'),'min(100%, 12rem)');
    }
    const fields = {baseTheme:'name', palette:'palette',roundness:'roundness',fontSize:'fontSize',motion:'motion'};
    for (const [field,path] of Object.entries(fields)) {
        const node = b.source.getNodeByAttr('id','app-'+field);
        assert.equal(node.getAttr('value'),'^.'+path);
        if (field !== 'baseTheme') assert.equal(node.getAttr('hidden'),'^.locked.'+field);
        if (['roundness','fontSize'].includes(field)) {
            assert.equal(node.nodeTag,'horizontalSlider');
            assert.equal(node.getAttr('width'),'min(100%, 10rem)');
            assert.equal(node.parentNode.getAttr('lbl_position'),'L');
            assert.deepEqual(['min','max','step','live'].map(key=>node.getAttr(key)),['^.min.'+field,'^.max.'+field,1,true]);
        }
    }
    for (const [name,tag] of Object.entries({width:'numberTextBox',style:'filteringSelect',color:'colorpicker',offset:'numberTextBox'})) {
        const node = b.source.getNodeByAttr('id', 'app-outline-' + name);
        assert.equal(node.nodeTag, tag);
        assert.equal(node.getAttr('value'), '^.' + name);
        assert.equal(node.parentNode.getAttr('datapath'), '.outline');
    }
});

function fixture(t, createEntry) {
    const window = new JSDOM('<main id="gramlot-root"></main>', {url:'https://index.test/'}).window;
    layoutWindow(window);
    window.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
    window.HTMLElement.prototype.showPopover = function() {};
    const nav = new Bag();
    nav.setItem('folder', new Bag());
    nav.setItem('one', null, {url: '/one', title: 'One'});
    nav.setItem('alias', null, {url: '/one', title: 'Alias'});
    nav.setItem('two', null, {url: '/two', title: 'Two'});
    class App extends IndexPage { static navigation = nav; behavior() {} }
    const b = new GramlotBuilder(null, {collections: [layout, tree, inputs]}); new App().main(b.root);
    const app = new Gramlot({document: window.document, transport: false, collections: [layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group: null, resource: '/index_aux.js'});
    app.src.startSource(b.source);
    const renderer = app.src.renderer;
    const root = renderer.elements.get(window.document.getElementById('index')).node;
    const state = app.data.getItem('index');
    const mount = () => mountIndexPage(renderer, root, () => {}, () => {}, {createEntry});
    const behavior = mount();
    t.after(() => {app.dispose(); window.close();});
    return {app, state, root, behavior, mount, window};
}

test('URL identity retains a single panel; folder without URL does not open a tab', async t => {
    let calls = 0;
    const f = fixture(t, async entry => { calls++; entry.pane.builder.wrapSource(entry.pane).div({node_label:'content'}).input({value:'^draft'}); });
    f.state.setItem('navigationSelection', 'folder'); await settle(); assert.equal(calls, 0);
    f.state.setItem('navigationSelection', 'one'); await settle();
    const pane = f.behavior.entries.get('/one').pane;
    assert.equal(pane.getAttr('detachable'),true);
    f.state.getItem('navigation').getNode('two').setAttr({detachable:false});
    f.app.data.setItem('draft', 'Saved');
    f.state.setItem('navigationSelection', 'two'); await settle();
    assert.equal(f.behavior.entries.get('/two').pane.getAttr('detachable'),false);
    f.state.setItem('navigationSelection', 'alias'); await settle();
    assert.equal(calls, 2); assert.equal(f.state.getItem('active'), '/one');
    assert.equal(f.behavior.entries.get('/one').pane, pane);
    assert.equal(f.app.data.getItem('draft'), 'Saved');
    f.state.setItem('active', '/two'); assert.equal(f.state.getItem('navigationSelection'), 'two');
    f.behavior.dispose(); const next = f.mount();
    assert.equal(next.entries.size, 2); assert.equal(calls, 2); next.dispose();
});

test('pending selection, failed retry and disposal retain Source lifecycle ownership', async t => {
    const gates = new Map(); let fail = true;
    const f = fixture(t, entry => new Promise((resolve, reject) => gates.set(entry.url, () => {
        if (entry.url === '/one' && fail) { fail = false; reject(new Error('Retry')); }
        else { entry.pane.builder.wrapSource(entry.pane).p(entry.url); resolve(); }
    })));
    f.state.setItem('navigationSelection','one'); f.state.setItem('navigationSelection','two');
    gates.get('/two')(); await settle(); gates.get('/one')(); await settle();
    assert.equal(f.state.getItem('active'), '/two'); assert.equal(f.behavior.entries.size, 1);
    assert.equal(f.window.document.querySelectorAll('[role=alert]').length, 1);
    assert.match(f.window.document.querySelector('[role=alert]').textContent, /Retry/);
    f.state.setItem('navigationSelection', 'one'); gates.get('/one')(); await settle();
    assert.equal(f.state.getItem('active'), '/one');
    f.behavior.dispose(); f.state.setItem('navigationSelection','two');
    assert.equal(f.state.getItem('active'), '/one');
});

test('ordinary IndexLogic opens an ordinary URL locally and retains its iframe', async t => {
    const window = new JSDOM('<main id="gramlot-root"></main>', {url:'https://index.test/'}).window;
    const layoutTest = layoutWindow(window);
    const navigation = new Bag();
    navigation.setItem('hello', null, {title:'Hello', url:'/hello'});
    navigation.setItem('again', null, {title:'Same page', url:'/hello'});
    class App extends IndexPage {static navigation = navigation;}
    const calls = [];
    const transport = {async close() {}, dispose() {}, async call(text) {
        calls.push(text);
        throw new Error('Selecting a URL must not call the server');
    }};
    const app = new Gramlot({document:window.document, transport, collections:[layout, tree, inputs]});
    t.after(()=>{app.dispose();window.close();});
    app.src.logicRegistry.register(IndexLogic, {resource:'/index_aux.js'});
    const builder = new GramlotBuilder(null, {collections:[layout, tree, inputs]});
    new App().main(builder.root);
    app.src.startSource(builder.source);
    const state = app.data.getItem('index');
    state.setItem('navigationSelection','hello'); await settle();
    const iframe = window.document.querySelector('iframe');
    layoutTest.resize(iframe, 640, 480);
    assert.equal(iframe.getAttribute('src'), '/hello');
    state.setItem('navigationSelection','again'); await settle();
    assert.deepEqual(calls, []);
    assert.equal(iframe.title, 'Hello');
    assert.equal(app.src.renderer.elements.get(iframe).node.getAttr('copy_paths'), '_gramlot.settings');
    assert.equal(window.document.querySelector('iframe'), iframe);
    assert.equal(state.getItem('active'), '/hello');
});

test('open pages with equal navigation titles keep unique tab labels and distinct URLs', async t => {
    const f = fixture(t, async () => {});
    f.state.getItem('navigation').setItem('another', null, {url: '/another', title: 'One'});
    for (const path of ['one', 'another', 'alias']) {
        f.state.setItem('navigationSelection', path);
        await settle();
    }
    assert.equal(f.state.getItem('active'), '/one');
    assert.deepEqual([...f.behavior.entries.values()].map(entry => entry.pane.getAttr('title')), ['One','One (1)']);
});

test('the search field above the tree writes the search text of the tree', async t => {
    const f = fixture(t);
    const field = f.window.document.getElementById('index-navigation-search');
    assert.equal(field.getAttribute('type'), 'search');
    assert.equal(field.getAttribute('placeholder'), 'Search');
    field.value = 'two'; field.dispatchEvent(new f.window.Event('input', {bubbles: true})); await settle();
    assert.equal(f.state.getItem('navigationSearch'), 'two');
    const tree = f.app.dom.getBaseSourceNode(f.window.document.querySelector('gramlot-tree'));
    assert.equal(tree.getAttr('searchText'), '^.navigationSearch');
    const wrapper = field.closest('.gramlot-search-field.gramlot-index-search-field');
    const clear = wrapper.querySelector('button.gramlot-search-clear');
    assert.equal(clear.title, 'Clear search');
    assert.equal(clear.getAttribute('aria-label'), clear.title);
    clear.focus();
    clear.click();
    assert.equal(f.state.getItem('navigationSearch'), '');
    assert.equal(field.value, '');
    assert.equal(f.window.document.activeElement, field);
    const press = (key, isComposing = false) => field.dispatchEvent(new f.window.KeyboardEvent('keydown',
        {key, isComposing, bubbles:true, cancelable:true}));
    f.state.setItem('navigationSearch', 'one');
    assert.equal(press('Enter'), true);
    assert.equal(press('Escape', true), true);
    assert.equal(field.value, 'one');
    assert.equal(press('Escape'), false);
    assert.equal(f.state.getItem('navigationSearch'), '');
    assert.equal(field.value, '');
    assert.equal(f.window.document.activeElement, field);
    assert.equal(press('Escape'), true, 'An empty search leaves Escape to the enclosing window');
});

test('indexUrl fills the center while no page is open', async t => {
    const window = new JSDOM('<main id="gramlot-root"></main>', {url:'https://index.test/'}).window;
    const layoutTest = layoutWindow(window);
    window.HTMLElement.prototype.showPopover = function() {};
    const nav = new Bag();
    nav.setItem('one', null, {url: '/one', title: 'One'});
    class App extends IndexPage {
        static title = 'Catalog'; static navigation = nav; static indexUrl = '/welcome';
        behavior() {}
    }
    const b = new GramlotBuilder(null, {collections: [layout, tree, inputs]}); new App().main(b.root);
    const app = new Gramlot({document: window.document, transport: false, collections: [layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group: null, resource: '/index_aux.js'});
    app.src.startSource(b.source);
    const renderer = app.src.renderer;
    const root = renderer.elements.get(window.document.getElementById('index')).node;
    const state = app.data.getItem('index');
    const behavior = mountIndexPage(renderer, root, () => {}, () => {}, {createEntry: async () => {}});
    t.after(() => {app.dispose(); window.close();});
    await settle();
    const frame = window.document.getElementById('index-index');
    // The renderer makes the element of the tabs again when the first page opens: read it at each check.
    const tabs = () => window.document.querySelector('gramlot-tab-container');
    assert.equal(frame.tagName, 'IFRAME');
    layoutTest.resize(frame, 640, 480);
    assert.equal(frame.getAttribute('src'), '/welcome');
    assert.equal(frame.getAttribute('title'), 'Catalog');
    // The page in the frame receives the settings, as each frame of `openframe` of the Python `IndexPage`.
    assert.equal(app.dom.getBaseSourceNode(frame).getAttr('copy_paths'), '_gramlot.settings');
    assert.equal(frame.parentElement, tabs().parentElement);
    // No page is open: the frame shows, the tabs do not.
    assert.deepEqual([frame.hidden, tabs().hidden], [false, true]);
    state.setItem('navigationSelection', 'one'); await settle();
    assert.equal(state.getItem('active'), '/one');
    assert.deepEqual([frame.hidden, tabs().hidden], [true, false]);
    // The user closes the tab: its panel leaves the tabs.
    const pane = behavior.entries.get('/one').pane;
    pane.parentBag.popNode(pane.label); await settle();
    assert.equal(state.getItem('active'), null);
    assert.deepEqual([frame.hidden, tabs().hidden], [false, true]);
    // The frame is the same element: its page does not load again.
    assert.equal(window.document.getElementById('index-index'), frame);
});

test('with no indexUrl the center has only the tabs', t => {
    const f = fixture(t);
    assert.equal(IndexPage.indexUrl, null);
    assert.equal(f.window.document.getElementById('index-index'), null);
    assert.equal(f.window.document.querySelector('gramlot-tab-container').hasAttribute('hidden'), false);
});
