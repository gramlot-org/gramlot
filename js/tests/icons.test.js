import {defineComponent, defineCollection} from '../src/components/registry.js';
import {Container} from '../src/components/container.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {readFileSync, readdirSync} from 'node:fs';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {IconRegistry} from '../src/icons.js';
import {Page, GramlotServer} from '../src/server/index.js';
import {fromTytx, toTytx} from '@genrojs/tytx';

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
        const response = fromTytx(await server.call(toTytx({id:name,pageId,contentType:'source',name,params:{}})));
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

test('the offline registry embeds local Rounded symbols with adaptive ink', () => {
    const directory = new URL('../../assets/icons/', import.meta.url);
    const registry = new IconRegistry();
    const files = readdirSync(directory).filter(name => name.endsWith('.svg'));
    assert.ok(files.includes('save.svg') && files.includes('folder.svg'));
    for (const file of files) {
        const name = file.slice(0, -4);
        const svg = readFileSync(new URL(file, directory), 'utf8');
        assert.match(svg, /Google Material Symbols Rounded:/, name);
        assert.match(svg, /fill="ButtonText"/, name);
        assert.doesNotMatch(svg, /<(?:script|use|image)\b/, name);
        assert.equal(registry.resolve(name), 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'), name);
    }
});
