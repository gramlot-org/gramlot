import {collectionStyles} from './helpers/collection-styles.js';
import {layoutWindow} from './helpers/layout-window.js';
import inputs from '../src/components/inputs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder, IndexPage, IndexLogic, Bag} from '../src/index.js';
import {GramlotServer, PageNotFound} from '../src/server/gramlot-server.js';
class App extends IndexPage {
    static installable = true;
    static appIcon = '/icon.png';
    static navigation = new Bag();
}
class Server extends GramlotServer {
    async resolvePage() { return App; }
    async resolveResources() { return {css:[],js:[]}; }
}
test('index chrome loads after the host theme', async () => {
    class Listing extends Server { async resolveResources(path, PageClass) { return {css:[...PageClass.css],js:[]}; } }
    const links = async server => JSON.parse(/"css":(\[.*?\])/.exec((await server.openPage('/')).html)[1]);
    const indexCss = '/themes/gramlot-index/theme.css';
    assert.deepEqual(IndexPage.css, [indexCss]);
    assert.deepEqual(await links(new Listing()), ['/themes/gramlot-base/theme.css', ...collectionStyles(), indexCss]);
    assert.deepEqual(await links(new Listing({cssTheme:'fixture-theme'})), ['/themes/fixture-theme/theme.css', ...collectionStyles(), indexCss]);
    assert.deepEqual(await links(new Listing({cssTheme:false})), [...collectionStyles(), indexCss]);
});
test('root manifest has mount-scoped URLs, no session; child does not advertise it', async () => {
    const server = new Server();
    const manifest = await server.pageManifest({prefix:'/demo'});
    assert.equal(manifest.start_url,'/demo/');
    assert.equal(manifest.icons[0].src,'/demo/icon.png');
    assert.equal(server.pages.size,0);
    const html = (await server.openPage('/',{prefix:'/demo'})).html;
    assert.match(html,/href="\/demo\/app.webmanifest"/);
    assert.ok(html.includes('data-gramlot-theme-root="/demo/themes/"'));
    assert.doesNotMatch((await server.openPage('/child')).html,/rel="manifest"/);
    const old=App.installable; App.installable=false;
    await assert.rejects(server.pageManifest(), PageNotFound); App.installable=old;
});

test('container index creates Source on demand, deduplicates pending requests and retains loaded panels', async t => {
    const {default: layout} = await import('../src/components/layout.js');
    const {default: tree} = await import('../src/components/tree.js');
    const {mountIndexPage} = await import('../src/index-page-runtime.js');
    const document = new JSDOM('<main id="gramlot-root"></main>', {url: 'https://index.test/'}).window.document;
    layoutWindow(document.defaultView);
    document.defaultView.ResizeObserver = class {observe() {} unobserve() {} disconnect() {}};
    document.defaultView.HTMLElement.prototype.scrollIntoView = function () {};
    const navigation = new Bag();
    for (const key of ['one', 'two']) navigation.setItem(key, null, {title:key, url:'/'+key});
    class Listing extends IndexPage {static navigation = navigation; behavior() {}}
    const builder = new GramlotBuilder(null, {collections: [layout, tree, inputs]});
    new Listing().main(builder.root);
    const app = new Gramlot({document, transport:false, collections:[layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(() => {app.dispose(); document.defaultView.close();});
    const renderer = app.src.renderer;
    const root = renderer.elements.get(document.getElementById('index')).node;
    const calls = [], gates = new Map();
    const state = app.data.getItem('index');
    mountIndexPage(renderer, root, () => {}, () => {}, {state:'index',
        async createEntry({url, pane}) {
            calls.push(url);
            await new Promise(resolve => gates.set(url, resolve));
            app.src.builder.wrapSource(pane).iframe({id: 'frame-'+url.slice(1)});
        },
    });
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    state.setItem('navigationSelection', 'one'); state.setItem('navigationSelection', 'one');
    state.setItem('navigationSelection', 'two'); await settle();
    assert.deepEqual(calls, ['/one', '/two']);
    gates.get('/two')(); await settle();
    assert.equal(state.getItem('active'), '/two');
    gates.get('/one')(); await settle();
    assert.equal(state.getItem('active'), '/two');
    const frame = document.getElementById('frame-one');
    state.setItem('navigationSelection','one'); await settle();
    assert.equal(state.getItem('active'), '/one');
    assert.equal(document.getElementById('frame-one'), frame);
    assert.deepEqual(calls, ['/one', '/two']);
});

test('index page tabs close, release their entry, and reopen from navigation', async t => {
    const {mountIndexPage} = await import('../src/index-page-runtime.js');
    const {default:layout} = await import('../src/components/layout.js');
    const {default:tree} = await import('../src/components/tree.js');
    const {document}=new JSDOM('<main id="gramlot-root"></main>',{url:'https://index.test/'}).window;
    layoutWindow(document.defaultView);
    document.defaultView.ResizeObserver=class {observe(){}unobserve(){}disconnect(){}};
    document.defaultView.HTMLElement.prototype.scrollIntoView=function(){};
    const navigation=new Bag();for(const key of ['one','two'])navigation.setItem(key,null,{title:key,url:'/'+key});
    class Listing extends IndexPage {static navigation=navigation;behavior(){}}
    const builder=new GramlotBuilder(null,{collections:[layout, tree, inputs]});new Listing().main(builder.root);
    const app = new Gramlot({document,transport:false,collections:[layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(()=>{app.dispose();document.defaultView.close();});
    const renderer=app.src.renderer, root=renderer.elements.get(document.getElementById('index')).node,state=app.data.getItem('index');
    const calls=[];
    const index=mountIndexPage(renderer,root,()=>{},()=>{},{state:'index',async createEntry({url,pane}){
        calls.push(url);app.src.builder.wrapSource(pane).div({id:'content-'+url.slice(1)});
    }});
    const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
    state.setItem('navigationSelection','one');await settle();
    state.setItem('navigationSelection','two');await settle();
    const tabs=document.querySelector('gramlot-tab-container');
    tabs.shadowRoot.querySelector('[aria-label="Close two"]').click();await settle();
    assert.equal(index.entries.has('/two'),false);assert.equal(document.getElementById('content-two'),null);
    assert.equal(state.getItem('active'),'/one');assert.equal(state.getItem('opened').length,1);
    state.setItem('navigationSelection','two');await settle();assert.deepEqual(calls,['/one','/two','/two']);
    tabs.shadowRoot.querySelector('[aria-label="Close one"]').click();await settle();
    assert.equal(state.getItem('active'),'/two');
    tabs.shadowRoot.querySelector('[aria-label="Close two"]').click();await settle();
    assert.equal(state.getItem('active'),null);assert.equal(state.getItem('navigationSelection'),null);
    assert.equal(index.entries.size,0);assert.equal(state.getItem('opened').length,0);
});

test('IndexLogic.indexMount forwards its options to mountIndexPage', async t => {
    const {default:layout} = await import('../src/components/layout.js');
    const {default:tree} = await import('../src/components/tree.js');
    const {document}=new JSDOM('<main id="gramlot-root"></main>',{url:'https://index.test/'}).window;
    layoutWindow(document.defaultView);
    document.defaultView.ResizeObserver=class {observe(){}unobserve(){}disconnect(){}};
    document.defaultView.HTMLElement.prototype.scrollIntoView=function(){};
    const navigation=new Bag();navigation.setItem('one',null,{title:'one',url:'/one'});
    class Listing extends IndexPage {static navigation=navigation;behavior(){}}
    const builder=new GramlotBuilder(null,{collections:[layout, tree, inputs]});new Listing().main(builder.root);
    const app = new Gramlot({document,transport:false,collections:[layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(()=>{app.dispose();document.defaultView.close();});
    const renderer=app.src.renderer, root=renderer.elements.get(document.getElementById('index')).node;
    const calls=[], selections=[], prepared=[], loads=[];
    new IndexLogic().indexMount.call({page:app}, {parentNode:root}, {state:'index', onSelection:(entries, active)=>selections.push(active),
        prepareEntry:entry=>prepared.push(entry.url), onLoad:(url,status)=>loads.push(status),
        async createEntry({url,pane}){calls.push(url);app.src.builder.wrapSource(pane).div({id:'content-one'});}});
    app.data.getItem('index').setItem('navigationSelection','one');
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.deepEqual(calls,['/one']);
    assert.deepEqual(prepared,['/one']);
    assert.ok(selections.length>0);
    assert.ok(loads.includes('ready'));
});

test('invalid navigation and failed loads notify, clean up and allow a retry',async t=>{
    const {default:layout}=await import('../src/components/layout.js');
    const {default:tree}=await import('../src/components/tree.js');
    const {mountIndexPage}=await import('../src/index-page-runtime.js');
    const {window}=new JSDOM('<main id="gramlot-root"></main>',{url:'https://index.test/'});
    layoutWindow(window);
    const {document}=window;
    window.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
    window.HTMLElement.prototype.showPopover=function(){};
    const navigation=new Bag();navigation.setItem('one',null,{title:'One',url:'/one'});navigation.setItem('bad',null,{url:42});
    class Listing extends IndexPage {static navigation=navigation;behavior(){}}
    const builder=new GramlotBuilder(null,{collections:[layout, tree, inputs]});new Listing().main(builder.root);
    const app = new Gramlot({document,transport:false,collections:[layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(()=>{app.dispose();window.close();});
    const root=app.src.renderer.elements.get(document.getElementById('index')).node,state=app.data.getItem('index');
    let failing=true;
    const index=mountIndexPage(app.src.renderer,root,()=>{},()=>{},{state:'index',async createEntry(){if(failing)throw Error('Load failed');}});
    const settle=()=>new Promise(resolve=>setImmediate(resolve));
    for(const path of ['absent','bad','one']){state.setItem('navigationSelection',path);await settle();}
    const messages=document.querySelector('.gramlot-error-notifications').textContent;
    assert.match(messages,/Unknown index navigation path/);assert.match(messages,/URL must be nonempty text/);assert.match(messages,/Load failed/);
    assert.equal(index.entries.size,0);assert.equal(state.getItem('opened').length,0);assert.equal(state.getItem('active'),null);
    failing=false;state.setItem('navigationSelection','one');await settle();
    assert.equal(index.entries.size,1);assert.equal(state.getItem('active'),'/one');
});

test('a closed pending tab cannot report failure or delete a reopened replacement',async t=>{
    const {default:layout}=await import('../src/components/layout.js');
    const {default:tree}=await import('../src/components/tree.js');
    const {mountIndexPage}=await import('../src/index-page-runtime.js');
    const {window}=new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    window.ResizeObserver=class{observe(){}unobserve(){}disconnect(){}};
    window.HTMLElement.prototype.showPopover=function(){};
    const navigation=new Bag();navigation.setItem('one',null,{title:'One',url:'/one'});
    class Listing extends IndexPage {static navigation=navigation;behavior(){}}
    const builder=new GramlotBuilder(null,{collections:[layout, tree, inputs]});new Listing().main(builder.root);
    const app = new Gramlot({document:window.document,transport:false,collections:[layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(()=>{app.dispose();window.close();});
    const state=app.data.getItem('index'),root=app.src.renderer.elements.get(window.document.getElementById('index')).node;
    const pending=[];
    const index=mountIndexPage(app.src.renderer,root,()=>{},()=>{},{state:'index',createEntry:()=>new Promise((resolve,reject)=>pending.push({resolve,reject}))});
    const settle=()=>new Promise(resolve=>setImmediate(resolve));
    state.setItem('navigationSelection','one');await settle();
    const old=index.entries.get('/one');old.pane.parentBag.popNode(old.pane.label);
    state.setItem('navigationSelection','one');await settle();const replacement=index.entries.get('/one');
    assert.notEqual(replacement,old);pending[0].reject(Error('Old request failed'));await settle();
    assert.equal(index.entries.get('/one'),replacement);assert.equal(window.document.querySelector('[role=alert]'),null);
    pending[1].resolve();await settle();assert.equal(state.getItem('active'),'/one');assert.equal(state.getItem('opened').length,1);
});

test('the index coordinator reads its state at the Data path and keeps no Bag or node in its entries', async t => {
    const {mountIndexPage} = await import('../src/index-page-runtime.js');
    const {default:layout} = await import('../src/components/layout.js');
    const {default:tree} = await import('../src/components/tree.js');
    const {BagNode} = await import('@genrojs/bag');
    const {document} = new JSDOM('<main id="gramlot-root"></main>', {url:'https://index.test/'}).window;
    layoutWindow(document.defaultView);
    document.defaultView.ResizeObserver = class {observe(){}unobserve(){}disconnect(){}};
    document.defaultView.HTMLElement.prototype.scrollIntoView = function(){};
    const navigation = new Bag(); navigation.setItem('one', null, {title:'one', url:'/one'});
    class Listing extends IndexPage {static navigation = navigation; behavior(){}}
    const builder = new GramlotBuilder(null, {collections:[layout, tree, inputs]}); new Listing().main(builder.root);
    const app = new Gramlot({document, transport:false, collections:[layout, tree, inputs]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(() => {app.dispose(); document.defaultView.close();});
    const renderer = app.src.renderer, root = renderer.elements.get(document.getElementById('index')).node;
    const router = renderer.binding.router, before = router.size;
    assert.throws(() => mountIndexPage(renderer, root, () => {}, () => {}, {state:app.data.getItem('index')}),
        /IndexPage state must be a Data path/);
    const register = t.mock.method(router, 'register');
    const index = mountIndexPage(renderer, root, () => {}, () => {}, {async createEntry({pane}) {
        app.src.builder.wrapSource(pane).div('content');
    }});
    const paths = [
        'navigationSelection', 'active', 'themeName', 'theme', 'brightness', 'tint', 'appearance', 'density', 'palette',
        'focusRing', 'outline.width', 'outline.style', 'outline.color', 'outline.offset',
        'styling.weight', 'styling.iconWeight', 'styling.roundness', 'styling.elevation', 'styling.transparency',
        'styling.contrast', 'styling.saturation', 'styling.borders',
        'baseTheme', 'fontSize', 'labelPosition', 'motion', 'spacingX', 'spacingY',
        'bevel','iconSize','iconBoxPadding','iconBoxRadius',
        'style.bevel','style.iconSize','style.iconBoxPadding','style.iconBoxRadius',
        'style.name', 'style.reset', 'style.roundness', 'style.density', 'style.fontSize',
        'style.labelPosition', 'style.motion', 'style.palette', 'style.spacing'
    ].map(key => `index.${key}`);
    paths.push('_gramlot.settings.lbl_position', '_gramlot.settings.widgets');
    assert.deepEqual(register.mock.calls.map(call => call.arguments[0].path).sort(), paths.sort());
    register.mock.restore();
    assert.equal(router.size, before + paths.length);
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    // A navigation Bag replaced at its address is the one the next selection reads.
    const replaced = new Bag(); replaced.setItem('two', null, {title:'Two', url:'/two'});
    app.data.setItem('index.navigation', replaced);
    app.data.setItem('index.navigationSelection', 'two'); await settle();
    const entry = index.entries.get('/two');
    assert.equal(app.data.getItem('index.active'), '/two');
    for (const {value} of Object.values(Object.getOwnPropertyDescriptors(entry))) assert.equal(value instanceof Bag || value instanceof BagNode, false);
    assert.equal(entry.node, replaced.getNode('two'));
    const tabs = root.value.getNode('frame.center.tabs');
    assert.equal(entry.pane, tabs.value.getNode(entry.paneLabel));
    // A panel removed from the tabs by the application closes its entry, matched by label.
    tabs.value.popNode(entry.paneLabel); await settle();
    assert.equal(index.entries.has('/two'), false);
    assert.equal(app.data.getItem('index.active'), null);
    index.dispose();
    assert.equal(router.size, before);
});

test('IndexPage selects and orders its sidebar commands, including an empty rail', async () => {
    const {default: layout} = await import('../src/components/layout.js');
    const {default: tree} = await import('../src/components/tree.js');
    class Listing extends App {
        static sidebarTools = ['settings', {caption:'Project notes', publish:'showNotes'}];
    }
    function render() {
        const builder = new GramlotBuilder(null, {collections:[layout, tree, inputs]});
        new Listing().main(builder.root);
        return builder.toTytx();
    }
    const source = render();
    assert.match(source, /index-settings-button[\s\S]*Project notes/);
    assert.doesNotMatch(source, /index-navigation-button/);
    Listing.sidebarTools = [];
    assert.doesNotMatch(render(), /index-rail-region/);
});

test('IndexPage runs its core logic with a page Logic that delegates nothing', async t => {
    const {default: layout} = await import('../src/components/layout.js');
    const {default: tree} = await import('../src/components/tree.js');
    const {default: buttons} = await import('../src/components/buttons.js');
    const document = new JSDOM('<main id="gramlot-root"></main>', {url: 'https://index.test/'}).window.document;
    layoutWindow(document.defaultView);
    document.defaultView.ResizeObserver = class {observe() {} unobserve() {} disconnect() {}};
    document.defaultView.HTMLElement.prototype.scrollIntoView = function () {};
    class Listing extends IndexPage {static navigation = new Bag(); behavior() {}}
    const collections = [layout, tree, inputs, buttons];
    const builder = new GramlotBuilder(null, {collections});
    new Listing().main(builder.root);
    const app = new Gramlot({document, transport:false, collections});
    class Logic { authorTool() {} }
    app.src.logicRegistry.register(Logic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(builder.source);
    t.after(() => {app.dispose(); document.defaultView.close();});
    const state = app.data.getItem('index');
    assert.equal(state.getItem('navigationOpen'), true);
    assert.equal(state.getItem('navigationDrawer'), true);
    document.getElementById('index-navigation-button').click();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(state.getItem('navigationOpen'), false);
    assert.equal(state.getItem('navigationDrawer'), 'close');
});

test('IndexPage without a navigation drawer opens navigation only from the rail and sets a flush tab inset', async t => {
    const {default: layout} = await import('../src/components/layout.js');
    const {default: tree} = await import('../src/components/tree.js');
    const {default: buttons} = await import('../src/components/buttons.js');
    const document = new JSDOM('<main id="gramlot-root"></main>', {url: 'https://index.test/'}).window.document;
    layoutWindow(document.defaultView);
    document.defaultView.ResizeObserver = class {observe() {} unobserve() {} disconnect() {}};
    document.defaultView.HTMLElement.prototype.scrollIntoView = function () {};
    class Listing extends IndexPage {static navigation = new Bag(); static navigationDrawer = false; behavior() {}}
    const collections = [layout, tree, inputs, buttons];
    const builder = new GramlotBuilder(null, {collections});
    new Listing().main(builder.root);
    const left = builder.source.getNodeByAttr('nodeId', 'indexNavigation');
    assert.equal(left.getAttr('drawer'), null);
    assert.equal(left.getAttr('hidden'), '^.navigationHidden');
    assert.equal(left.getAttr('splitter'), true);
    const app = new Gramlot({document, transport:false, collections});
    app.src.startSource(builder.source);
    t.after(() => {app.dispose(); document.defaultView.close();});
    const state = app.data.getItem('index');
    assert.equal(document.getElementById('index-frame').style.getPropertyValue('--gramlot-tab-inset'), '0px');
    assert.equal(state.getItem('navigationHidden'), false);
    document.getElementById('index-navigation-button').click();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(state.getItem('navigationOpen'), false);
    assert.equal(state.getItem('navigationHidden'), true);
    assert.equal(state.getItem('navigationDrawer'), null);
});

test('IndexPage without a navigation drawer needs the navigation sidebar tool', () => {
    class Listing extends IndexPage {
        static navigation = new Bag(); static navigationDrawer = false; static sidebarTools = ['settings'];
    }
    const builder = new GramlotBuilder(null, {collections:[inputs]});
    assert.throws(() => new Listing().main(builder.root), /navigationDrawer=false needs the navigation sidebar tool/);
    Listing.navigationDrawer = 'no';
    assert.throws(() => new Listing().main(new GramlotBuilder(null, {collections:[inputs]}).root), /navigationDrawer must be a boolean/);
});
