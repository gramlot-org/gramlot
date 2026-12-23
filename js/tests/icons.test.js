import {defineComponent, defineCollection} from '../src/components/registry.js';
import {Container} from '../src/components/container.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {IconRegistry} from '../src/icons.js';
import {setHostedIconAssets} from '../src/index.js';
import {stylingDefaults, stylingStyles} from '../src/styling.js';
import {Page, GramlotServer} from '../src/server/index.js';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {decodeAnswer} from './helpers/rpc-answer.js';

test('names, assets, duplicate errors and page isolation', () => {
    const first = new IconRegistry(), second = new IconRegistry();
    first.add('brand', '/brand.svg');
    assert.equal(first.resolve('brand'), '/brand.svg');
    assert.match(first.resolve('save'), /^data:image\/svg/);
    for (const asset of ['/a.svg','./a.svg','a.svg','https://example.org/a.png','data:image/svg+xml,%3Csvg%2F%3E']) assert.equal(first.resolve(asset),asset);
    assert.throws(() => second.resolve('brand'), /Unknown icon/);
    assert.throws(() => first.add('brand','/b.svg'), /Duplicate icon/);
    assert.throws(() => first.add('save','/b.svg'), /Duplicate icon/);
    assert.throws(() => first.resolve('javascript:alert(1)'), /Invalid icon asset/);
    first.receive({brand:'/brand.svg'});
    assert.throws(() => first.receive({brand:'/b.svg'}), /Duplicate icon/);
});

test('icon and icon_ properties follow Data values and node attributes', () => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:window.document, transport:false});
    app._icons.add('brand','/brand.svg');
    app.data.setItem('demo.foo', null, {icnsz:20});
    app.data.setItem('choice','brand');
    app.data.setItem('color','gold');
    app.data.setItem('opacity',.8);
    const b = new GramlotBuilder();
    b.root.button('Save',{id:'save',datapath:'demo',icon:'^choice',icon_size:'^.foo?icnsz',icon_color:'^color',icon_opacity:'^opacity'});
    b.root.h1('Title',{id:'title',icon:'home',icon_size:24});
    app.src.startSource(b.toTytx());
    const button = window.document.getElementById('save');
    assert.equal(button.shadowRoot.querySelector('[iconslot] img').getAttribute('src'),'/brand.svg');
    assert.equal(button.style.getPropertyValue('--gramlot-icon-size'),'20px');
    assert.equal(button.style.getPropertyValue('--gramlot-icon-color'),'gold');
    app.data.getNode('demo.foo').setAttr({icnsz:32});
    app.data.setItem('choice','/other.svg');
    app.data.setItem('color',null);
    app.data.setItem('opacity',.4);
    assert.equal(button.style.getPropertyValue('--gramlot-icon-size'),'32px');
    assert.equal(button.style.getPropertyValue('--gramlot-icon-color'),'');
    assert.equal(button.style.getPropertyValue('--gramlot-icon-opacity'),'0.4');
    assert.equal(button.shadowRoot.querySelector('[iconslot] img').getAttribute('src'),'/other.svg');
    assert.ok(window.document.querySelector('#title [iconslot] img'));
    app.data.setItem('color','--gramlot-error');
    app.data.getNode('demo.foo').setAttr({icnsz:'--gramlot-toolbar-icon-size'});
    assert.equal(button.style.getPropertyValue('--gramlot-icon-color'),'var(--gramlot-error)');
    assert.equal(button.style.getPropertyValue('--gramlot-icon-size'),'var(--gramlot-toolbar-icon-size)');
    app.dispose(); window.close();
});

test('Page addIcon accompanies main and remote Source responses', async () => {
    class IconPage extends Page {
        main(root) { this.addIcon('brand','/brand.svg'); root.button('Brand',{icon:'brand'}); }
        detail(root) { this.addIcon('detail','/detail.svg'); root.button('Detail',{icon:'detail'}); }
    }
    IconPage.registerSource('detail');
    class Server extends GramlotServer {
        resolvePage() { return IconPage; }
        resolveResources() { return {css:[],js:[]}; }
    }
    const server = new Server();
    const {pageId} = await server.openPage('/');
    for (const [name,expected] of [['main',{brand:'/brand.svg'}],['detail',{detail:'/detail.svg'}]]) {
        const response = decodeAnswer(await server.call(toTytx({id:name,pageId,contentType:'source',name,params:{}})));
        assert.equal(response.error,undefined);
        assert.deepEqual(response.icons,expected);
    }
    server.closePage(pageId);
});


test('a widget needs only an iconslot; the framework projects names and bindings', () => {
    const Probe = defineComponent({name:'iconProbe',tag:'test-icon-probe',base:Container,
        implementation: Base => class extends Base {
            constructor() { super(); const slot=this.ownerDocument.createElement('div'); slot.setAttribute('iconslot',''); this.shadowRoot.append(slot); }
        }});
    const collection=defineCollection({name:'iconprobe',components:[Probe]});
    const {window}=new JSDOM('<main id="gramlot-root"></main>');
    const app=new Gramlot({document:window.document,transport:false,collections:[collection]});
    const b=new GramlotBuilder(null,{collections:[collection]});
    app.data.setItem('choice','save');
    b.root.iconProbe({id:'probe',icon:'^choice',icon_size:28});
    app.src.startSource(b.toTytx());
    const host=window.document.getElementById('probe');
    assert.equal(host.shadowRoot.querySelector('[iconslot] img').src,new IconRegistry().resolve('save'));
    app.data.setItem('choice','home');
    assert.equal(host.shadowRoot.querySelector('[iconslot] img').src,new IconRegistry().resolve('home'));
    assert.equal(host.style.getPropertyValue('--gramlot-icon-size'),'28px');
    app.dispose();window.close();
});

test('hosted icons use the mount root and every upstream drawing is packaged', () => {
    const {window} = new JSDOM('<html data-gramlot-theme-root="/nested/themes/"><main id="gramlot-root"></main></html>');
    const app = new Gramlot({document:window.document,transport:false});
    const b = new GramlotBuilder();
    app._icons.add('brand','/brand.svg');
    b.root.button('Save',{id:'save',icon:'^choice'});
    app.data.setItem('choice','save');
    app.src.startSource(b.toTytx());
    const img = window.document.querySelector('#save').shadowRoot.querySelector('[iconslot] img');
    assert.equal(img.getAttribute('src'),'/nested/themes/gramlot-index/phosphor/save.svg');
    app.data.setItem('choice','brand');
    assert.equal(img.getAttribute('src'),'/brand.svg');
    const root = new URL('../../themes/gramlot-index/phosphor/', import.meta.url);
    const names = JSON.parse(readFileSync(new URL('names.json',root),'utf8'));
    const groups = JSON.parse(readFileSync(new URL('base-groups.json', root),'utf8'));
    const base = Object.values(groups).flat();
    assert.equal(new Set(base).size, base.length);
    for (const [path, members] of Object.entries(groups)) {
        assert.match(path, /^[a-z-]+$/);
        assert.ok(members.length >= 2, path);
        for (const name of members) assert.ok(Object.hasOwn(names, name), name);
    }
    for (const [name, entry] of Object.entries(names)) assert.ok(base.includes(name) || entry.sectors?.length, name);
    assert.equal(base.length, 132);
    assert.ok(base.includes('globe'));
    assert.equal(names.grid.source,'grid-nine');
    for (const [name,{source}] of Object.entries(names)) {
        for (const weight of ['regular','fill','thin','light','bold']) {
            const suffix = weight === 'regular' ? '.svg' : '-' + weight + '.svg';
            const file = (['regular','fill'].includes(weight) ? '' : 'weights/') + name + suffix;
            assert.ok(readFileSync(new URL(file,root),'utf8').includes('assets/'+weight+'/'+source+suffix+'. MIT'),file);
        }
    }
    app.dispose(); window.close();
});

test('hosted weight settings use native Phosphor weights under the page mount', () => {
    const root = '/nested/themes/';
    for (const [step, style] of [[-4,'thin'],[-3,'thin'],[-2,'light'],[-1,'light'],[1,'bold'],[4,'bold']]) {
        const css = stylingStyles({...stylingDefaults, 'styling.iconWeight':step}, root);
        assert.ok(css.includes('--gramlot-comp-icon-image-save:url("/nested/themes/gramlot-index/phosphor/weights/save-' + style + '.svg")'));
    }
    assert.ok(!stylingStyles(stylingDefaults, root).includes('--gramlot-comp-icon-image-save'));
});

test('hosted icon assets of the host replace the files under the theme root, by name and weight', () => {
    const {window} = new JSDOM('<html data-gramlot-theme-root="/nested/themes/"><main id="gramlot-root"></main></html>');
    const document = window.document;
    const regular = 'data:image/svg+xml;base64,PHN2Zy8+', bold = 'data:image/svg+xml;base64,PHN2ZyBib2xkLz4=';
    setHostedIconAssets(document, {save:{regular, bold}});
    const app = new Gramlot({document, transport:false});
    const b = new GramlotBuilder();
    b.root.button('Save',{id:'save',icon:'save'});
    b.root.button('Home',{id:'home',icon:'home'});
    app.src.startSource(b.toTytx());
    const slot = id => document.querySelector('#' + id).shadowRoot.querySelector('[iconslot]');
    assert.equal(slot('save').querySelector('img').getAttribute('src'), regular);
    assert.match(slot('save').style.getPropertyValue('--gramlot-icon-image'), new RegExp(regular.replace(/[+/]/g, '\\$&')));
    // A name without an asset keeps its file under the theme root.
    assert.equal(slot('home').querySelector('img').getAttribute('src'), '/nested/themes/gramlot-index/phosphor/home.svg');
    const css = stylingStyles({...stylingDefaults, 'styling.iconWeight':1}, '/nested/themes/', document);
    assert.ok(css.includes('--gramlot-comp-icon-image-save:url(' + JSON.stringify(bold) + ')'));
    assert.ok(css.includes('--gramlot-comp-icon-image-home:url("/nested/themes/gramlot-index/phosphor/weights/home-bold.svg")'));
    // A weight without an asset keeps its file.
    assert.ok(stylingStyles({...stylingDefaults, 'styling.iconWeight':-4}, '/nested/themes/', document)
        .includes('--gramlot-comp-icon-image-save:url("/nested/themes/gramlot-index/phosphor/weights/save-thin.svg")'));
    // Another document is not changed.
    const other = new JSDOM('<html></html>').window.document;
    assert.ok(stylingStyles({...stylingDefaults, 'styling.iconWeight':1}, '/nested/themes/', other)
        .includes('--gramlot-comp-icon-image-save:url("/nested/themes/gramlot-index/phosphor/weights/save-bold.svg")'));
    assert.throws(() => setHostedIconAssets(document, {nothere:{regular}}), /Unknown hosted icon: nothere/);
    assert.throws(() => setHostedIconAssets(document, {save:{fill:regular}}), /Invalid hosted icon weights: save/);
    assert.throws(() => setHostedIconAssets(document, {save:{regular:'javascript:alert(1)'}}), /Invalid icon asset/);
    assert.throws(() => setHostedIconAssets(document, []), /Invalid hosted icon assets/);
    assert.throws(() => setHostedIconAssets(null, {}), /require a document/);
    app.dispose(); window.close();
});

test('without a theme root the registry embeds the Phosphor drawing of each base name, with adaptive ink', () => {
    const root = new URL('../../themes/gramlot-index/phosphor/', import.meta.url);
    const base = Object.values(JSON.parse(readFileSync(new URL('base-groups.json', root), 'utf8'))).flat().sort();
    const registry = new IconRegistry();
    assert.equal(base.length, 132);
    assert.ok(base.includes('globe'));
    for (const name of base) {
        const svg = readFileSync(new URL(name + '.svg', root), 'utf8');
        assert.match(svg, /Phosphor Icons 2\.1\.1: assets\/regular\//, name);
        assert.match(svg, /color:ButtonText/, name);
        assert.doesNotMatch(svg, /<(?:script|use|image)\b/, name);
        assert.ok(registry.isStandard(name, null), name);
        assert.equal(registry.resolve(name), 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'), name);
    }
    // A name of a base group is reserved also without a theme root (gramlot-org/gramlot#298).
    assert.throws(() => registry.add('truck', '/truck.svg'), /Duplicate icon: truck/);
    // A sector name is a hosted name: without a theme root it is not embedded.
    assert.ok(!registry.isStandard('bus', null));
    assert.throws(() => registry.resolve('bus'), /Unknown icon: bus/);
});

test('a page without a theme root shows eye-off and its weights from the embedded Phosphor drawings', () => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:window.document, transport:false});
    const b = new GramlotBuilder();
    b.root.button('Reveal', {id:'reveal', icon:'eye-off'});
    app.src.startSource(b.toTytx());
    const root = new URL('../../themes/gramlot-index/phosphor/', import.meta.url);
    const asset = file => 'data:image/svg+xml;base64,' + readFileSync(new URL(file, root)).toString('base64');
    const img = window.document.querySelector('#reveal').shadowRoot.querySelector('[iconslot] img');
    assert.equal(img.getAttribute('src'), asset('eye-off.svg'));
    for (const [step, style] of [[-4,'thin'],[-1,'light'],[2,'bold']]) {
        const css = stylingStyles({...stylingDefaults, 'styling.iconWeight':step}, null);
        assert.ok(css.includes('--gramlot-comp-icon-image-eye-off:url(' + JSON.stringify(asset('weights/eye-off-' + style + '.svg')) + ');'), style);
        assert.doesNotMatch(css, /viewBox=\\"0 -960 960 960|%3Csvg/, style);
    }
    assert.ok(!stylingStyles(stylingDefaults, null).includes('--gramlot-comp-icon-image-'));
    app.dispose(); window.close();
});

test('site icons travel through mounted pages and resolve for each site independently', async () => {
    class IconPage extends Page { main(root) { root.button('Travel',{icon:'bus'}); } }
    class Server extends GramlotServer {
        resolvePage() { return IconPage; }
        resolveResources() { return {css:[],js:[]}; }
    }
    const siteIcons = {sets:['sport'], names:['bus','truck'], assets:{crest:'assets/crest.svg'}};
    const server = new Server({siteIcons});
    for (const path of ['/', '/club/roster']) {
        const {pageId,html} = await server.openPage(path, {prefix:'/mounted'});
        const bootstrap = JSON.parse(html.match(/new PageBootstrap\((.+?)\)\.run\(/s)[1]);
        assert.deepEqual(bootstrap.config.siteIcons,siteIcons);
        const {window} = new JSDOM(html,{url:'https://test.local/mounted' + path});
        const app = new Gramlot({...bootstrap.config,document:window.document,transport:false});
        const registry = app._icons;
        for (const name of ['trophy','bus','truck','bank']) {
            assert.equal(registry.resolve(name,'/mounted/themes/'),'/mounted/themes/gramlot-index/phosphor/' + name + '.svg');
        }
        assert.equal(registry.resolve('crest','/mounted/themes/'),'https://test.local/mounted/assets/crest.svg');
        assert.throws(() => registry.resolve('train','/mounted/themes/'), /Unknown icon/);
        assert.throws(() => registry.add('bus','/other.svg'), /Duplicate icon/);
        assert.throws(() => registry.receive({crest:'https://test.local/mounted/assets/crest.svg'}), /Duplicate icon/);
        const b = new GramlotBuilder();
        b.root.button('Bus',{id:'bus', icon:'bus'});
        app.src.startSource(b.toTytx());
        assert.equal(window.document.querySelector('#bus').shadowRoot.querySelector('img').getAttribute('src'),
            '/mounted/themes/gramlot-index/phosphor/bus.svg');
        app.dispose(); window.close(); await server.closePage(pageId);
    }
    const other = new IconRegistry();
    assert.throws(() => other.resolve('bus','/themes/'), /Unknown icon/);
    assert.throws(() => other.resolve('crest','/themes/'), /Unknown icon/);
    assert.throws(() => new IconRegistry({sets:['unknown']}), /Unknown icon set/);
    assert.throws(() => new IconRegistry({names:['unknown']}), /Unknown site icon/);
    assert.throws(() => new IconRegistry({assets:{bank:'bank.svg'}}), /Duplicate icon/);
    assert.throws(() => new IconRegistry({sector:['sport']}), /Invalid site icon/);
});


test('site saves are permission checked, independent and visible to a newly opened page', async t => {
    const {mkdtemp, rm} = await import('node:fs/promises');
    const {tmpdir} = await import('node:os');
    const {join} = await import('node:path');
    const {GramlotFileServer} = await import('../src/server/gramlot-file-server.js');
    const {iconPresetContract} = await import('../src/icon-presets.js');
    const directory = await mkdtemp(join(tmpdir(),'gramlot-site-icons-'));
    t.after(() => rm(directory,{force:true,recursive:true}));
    const {fileURLToPath} = await import('node:url');
    const pages = fileURLToPath(new URL('./fixtures/pages/',import.meta.url));
    class Server extends GramlotFileServer {
        evaluateAuth(rule,{identity}) {return rule === null || identity === 'admin' ? null : 'not_authorized';}
    }
    const server = new Server(pages, {siteIconDirectory:directory});
    const {pageId} = await server.openPage('/',{owner:'first'});
    const rpc = async (name,params,identity) => decodeAnswer(await server.call(
        toTytx({id:'test',pageId,name,params,contentType:'data'}),{owner:'first',identity}));
    const selection = {sets:[],names:['bus'],assets:{}};
    const preset = structuredClone(iconPresetContract.defaults);
    preset.icon.color = 'primary';
    preset.icon.size = 10;
    preset.box.padding = 8;
    preset.box.radius = 0;
    assert.equal((await rpc('canSaveSiteIcons',{},'guest')).value,false);
    assert.equal((await rpc('saveSiteIcons',{selection},'guest')).error.code,'not_authorized');
    assert.equal((await rpc('saveSiteIcons',{selection},'admin')).error,undefined);
    assert.equal((await rpc('saveThemeIconPreset',{theme:'base',preset},'admin')).error,undefined);
    const tooSmall = {...preset,icon:{...preset.icon,size:9}};
    assert.ok((await rpc('saveThemeIconPreset',{theme:'base',preset:tooSmall},'admin')).error);
    const invalid = {...preset,boxSelected:{...preset.boxSelected,padding:8}};
    assert.ok((await rpc('saveThemeIconPreset',{theme:'base',preset:invalid},'admin')).error);
    assert.ok((await rpc('saveThemeIconPreset',{theme:'other',preset},'admin')).error);
    const reopened = new Server(pages, {siteIconDirectory:directory});
    const {html} = await reopened.openPage('/',{owner:'second',prefix:'/gallery'});
    const {config} = JSON.parse(html.match(/new PageBootstrap\((.+?)\)\.run\(/s)[1]);
    assert.deepEqual(config.siteIcons,selection);
    assert.deepEqual(config.siteIconPresets,{base:preset});
});

test('previous theme presets keep their colors and use zero box padding', async t => {
    const {mkdtemp, rm, writeFile} = await import('node:fs/promises');
    const {join} = await import('node:path');
    const {tmpdir} = await import('node:os');
    const {SiteIconSettings} = await import('../src/server/site-icon-settings.js');
    const {iconPresetContract} = await import('../src/icon-presets.js');
    const directory = await mkdtemp(join(tmpdir(), 'gramlot-legacy-icons-'));
    t.after(() => rm(directory, {force:true, recursive:true}));
    const preset = structuredClone(iconPresetContract.defaults);
    preset.icon.color = 'primary';
    delete preset.box.padding;
    preset.box.radius = 14;
    const boxes = ['boxHover', 'boxSelected', 'boxChecked'];
    for (const key of boxes) preset[key].radius = 3;
    preset.boxHover.padding = 7;
    await writeFile(join(directory, 'base.json'), JSON.stringify(preset));
    const {siteIconPresets} = await new SiteIconSettings(directory).bootstrap({});
    assert.equal(siteIconPresets.base.icon.color, 'primary');
    assert.equal(siteIconPresets.base.box.padding, 0);
    assert.equal(siteIconPresets.base.box.radius, 14);
    for (const key of boxes) assert.deepEqual(siteIconPresets.base[key],iconPresetContract.defaults[key]);
});

test('site icons share radius and padding across all states', async t => {
    const {iconPresetContract,SiteIconPresets} = await import('../src/icon-presets.js');
    const {window} = new JSDOM('',{url:'https://example.test/'});
    t.after(() => window.close());
    const preset = structuredClone(iconPresetContract.defaults);
    preset.box.radius = 12;
    preset.box.padding = 0;
    const site = new SiteIconPresets(window.document,{base:preset});
    assert.match(site.style.textContent,/--gramlot-site-icon-radius:12px/);
    assert.match(site.style.textContent,/--gramlot-site-icon-padding:0px/);
    for (const state of ['hover','selected','checked']) {
        assert.ok(site.style.textContent.includes('--gramlot-site-icon-'+state+'-color:'));
        assert.doesNotMatch(site.style.textContent,new RegExp('--gramlot-site-icon-'+state+'-(radius|padding)'));
    }
});

test('text and icon weights generate independent styling rules', () => {
    const text = stylingStyles({...stylingDefaults,'styling.weight':2},null);
    const icons = stylingStyles({...stylingDefaults,'styling.iconWeight':-2},null);
    assert.match(text,/--gramlot-sys-typescale-body-medium-weight:/);
    assert.doesNotMatch(text,/--gramlot-comp-icon-image-/);
    assert.match(icons,/--gramlot-comp-icon-image-settings:/);
    assert.doesNotMatch(icons,/--gramlot-sys-typescale-/);
});
