import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {densityStyles} from '../src/density.js';
import catalog from '../src/components/catalog.js';
import tree from '../src/components/tree.js';
import layout from '../src/components/layout.js';
import inputs from '../src/components/inputs.js';
import {defineCollection, defineComponent} from '../src/components/registry.js';
import {Container} from '../src/components/container.js';

const settle = () => new Promise(resolve => setTimeout(resolve,10));
function fixture(t) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>',{pretendToBeVisual:true});
    Object.defineProperty(window.document, 'fonts', {value:new window.EventTarget()});
    window.ResizeObserver = class {observe() {} disconnect() {}};
    window.HTMLElement.prototype.showPopover = function() {};
    const extra = defineCollection({name:'demo',components:[defineComponent({
        name:'sampleControl',tag:'gramlot-sample-control',doc:'Registered on the page.',base:Container,
        variants:[{name:'customPreview'}],
        implementation:Base => class extends Base { connectedCallback() { throw new Error('Untrusted preview'); } }
    })]});
    const collections = [layout,tree,inputs,catalog,extra];
    const app = new Gramlot({document:window.document,transport:false,collections});
    app._icons.add('customMark','/mark.svg');
    const builder = new GramlotBuilder(null,{collections});
    builder.root.gramlotCatalog({node_label:'a',datapath:'a',id:'a',draggable:true});
    builder.root.gramlotCatalog({node_label:'b',datapath:'b',id:'b'});
    app.src.startSource(builder.toTytx());
    t.after(() => {app.dispose();window.close();});
    return {window,app,host:window.document.querySelector('#a')};
}

test('live page inventory, lazy dialects and a safe custom selection',async t => {
    const {app,host} = fixture(t);
    await settle();
    const store = app.data.getItem('a.components.store');
    assert.ok(store.getNode('demo').resolver);
    assert.equal(store.getNode('demo').staticValue,null);
    assert.equal(store.getNode('svg'), null);
    assert.equal(store.getNode('html'), null);
    assert.ok(store.getNode('buttons.button',false));
    assert.ok(store.getNode('catalog.gramlotCatalog',false));
    assert.equal(store.getNode('html.dataController',false),null);
    app.data.setItem('a.components.selectedPath','demo.sampleControl');
    await settle();
    assert.match(host.textContent,/Registered on the page/);
    const select = host.querySelector('select[aria-label="Variant"]');
    assert.deepEqual([...select.options].map(item => item.value),['','customPreview']);
    app.data.setItem('a.components.preview.choice','customPreview');
    await settle();
    assert.match(host.querySelector('pre').textContent,/variant="customPreview"/);
    assert.ok(!host.querySelector('gramlot-sample-control'));
    app.data.setItem('a.components.selectedPath','buttons.button');
    await settle();
    assert.equal(host.querySelector('gramlot-button').parameters.variant,null);
    assert.doesNotMatch(host.querySelector('pre').textContent,/variant=/);
    assert.ok(!app.data.getItem('b.components.selectedPath'));
});

test('one toolbar root scopes the current search and leaves other instances alone', async t => {
    const {app,host} = fixture(t);
    await settle();
    const buttons = [...host.querySelectorAll('gramlot-menu-line')];
    const active = () => buttons.filter(line => line.parameters.checked).map(line => line.parameters.caption);
    assert.deepEqual(active(), ['Gramlot']);
    app.data.setItem('a.components.searchText','circle');
    const choose = async caption => {
        buttons.find(line => line.parameters.caption === caption).shadowRoot.querySelector('button').click();
        await new Promise(resolve => setTimeout(resolve,300));
        assert.deepEqual(active(), [caption]);
        assert.equal(app.data.getItem('a.components.searchText'),'circle');
        assert.equal(app.data.getItem('b.components.root'),'gramlot');
    };
    await choose('SVG');
    assert.ok(app.data.getItem('a.components.store').getNode('svg.circle',false));
    const tree = host.querySelector('gramlot-tree');
    assert.ok(tree.shadowRoot.querySelector('[data-path="svg.circle"]'));
    await choose('HTML');
    assert.equal(tree.shadowRoot.querySelector('[data-path="svg.circle"]'),null);
    assert.ok(app.data.getItem('a.components.store').getNode('html.html_button',false));
    assert.equal(app.data.getItem('a.components.store').getNode('html.dataController',false),null);
    await choose('HTML');
    await choose('Gramlot');
});

test('the tree and the preview use the same path for data writes, searches and clicks', async t => {
    const {app,host} = fixture(t);
    const widgetTree = host.querySelector('gramlot-tree');
    await settle();
    assert.equal(app.data.getItem('a.components.store').getNode('inputs').staticValue,null);
    app.data.setItem('a.components.searchText','horizontalSlider');
    await new Promise(resolve => setTimeout(resolve,300));
    const item = widgetTree.shadowRoot.querySelector('[data-path="inputs.horizontalSlider"] .row');
    assert.ok(item);
    item.click();
    await settle();
    assert.equal(app.data.getItem('a.components.selectedPath'),'inputs.horizontalSlider');
    assert.match(host.textContent,/root.horizontalSlider/);
    assert.ok(host.querySelector('gramlot-horizontal-slider'));
    app.data.setItem('a.components.selectedPath','svg.circle');
    await settle();
    assert.ok(host.querySelector('svg circle'));
    assert.equal(host.querySelector('gramlot-horizontal-slider'),null);
    app.data.setItem('a.components.selectedPath','inputs');
    await settle();
    assert.match(host.textContent,/typed values/);
    assert.ok(host.querySelector('gramlot-horizontal-slider'));
});

test('clearing one search preserves the other catalog and resource tab', async t => {
    const {app, host, window} = fixture(t);
    await settle();
    const input = host.querySelector('input[placeholder="Search components"]');
    app.data.setItem('b.components.searchText', 'button');
    app.data.setItem('a.resources.searchText', 'icons');
    app.data.setItem('a.components.searchText', 'tree');
    const clear = input.parentElement.querySelector('.gramlot-search-clear');
    clear.focus();
    clear.click();
    assert.equal(window.document.activeElement, input);
    assert.equal(input.value, '');
    assert.equal(app.data.getItem('a.components.searchText'), '');
    assert.equal(app.data.getItem('a.resources.searchText'), 'icons');
    assert.equal(app.data.getItem('b.components.searchText'), 'button');
});

test('resource samples show the selected density without restyling the host', async t => {
    const {window,app,host} = fixture(t);
    app.data.setItem('a.selectedPage','resources');
    await settle();
    const store = app.data.getItem('a.resources.store');
    assert.deepEqual(store.getNodes().slice(0,4).map(node => node.getAttr('caption')),
        ['Theme', 'Density', 'Palette', 'Mode']);
    assert.deepEqual(store.getItem('palettes').getNodes().map(row => row.getAttr('caption')).sort(),
        ['Blue', 'Green', 'Indigo', 'Neutral', 'Orange', 'Purple', 'Red', 'Teal']);
    const root = window.document.documentElement;
    const before = root.getAttribute('style');
    const styles = store.getItem('styles').getNodes().map(row => row.getAttr('resource'));
    assert.ok(styles.includes('--md-sys-color-primary'));
    assert.ok(styles.includes('--md-comp-search-bar-container-shape'));
    assert.ok(styles.includes('--gramlot-sys-color-success'));
    assert.ok(!styles.some(name => name.startsWith('--md-ref-')));
    const levels = store.getItem('densities').getNodes();
    assert.deepEqual(levels.map(node => node.getAttr('caption')), ['−4','−3','−2','−1','0','+1','+2','+3','+4']);
    const densities = levels.map(node => node.getAttr('resource'));
    assert.deepEqual(densities, [-4,-3,-2,-1,0,1,2,3,4]);
    for (const density of densities) {
        app.data.setItem('a.resources.selectedPath', 'densities.' + density);
        await settle();
        const frame = host.querySelector('iframe');
        assert.equal(frame.getAttribute('sandbox'), '');
        assert.match(frame.srcdoc, /min-height:var\(--gramlot-field-height\)/);
        if (density === 0) assert.ok(!frame.srcdoc.includes(densityStyles[-1]));
        else assert.ok(frame.srcdoc.includes(densityStyles[density]));
        assert.equal(host.querySelector('pre').textContent, `density=${density}`);
        assert.equal(root.getAttribute('style'), before);
    }
});

test('theme samples stay sandboxed and icon names come from this page',async t => {
    const {window,app,host} = fixture(t);
    const html = window.document.documentElement;
    html.dataset.theme = 'dark';
    app.data.setItem('a.selectedPage','resources');
    app.data.setItem('a.resources.selectedPath','themes.light');
    await settle();
    const frame = host.querySelector('iframe');
    assert.equal(frame.getAttribute('sandbox'),'');
    assert.match(frame.srcdoc,/data-theme="light"/);
    assert.equal(html.dataset.theme,'dark');
    app.data.setItem('a.resources.selectedPath','icons.customMark');
    await settle();
    assert.match(host.textContent,/icon="customMark"/);
    assert.ok(!host.querySelector('iframe'));
    assert.equal(html.dataset.theme,'dark');
});

test('widget drag is opt-in and uses the Visual Editor transfer contract',async t => {
    const {app,host,window} = fixture(t);
    const tree = host.querySelector('gramlot-tree');
    assert.equal(tree.parameters.draggable,true);
    assert.equal(window.document.querySelector('#b gramlot-tree').parameters.draggable,false);
    app.data.setItem('a.components.selectedPath','inputs.checkbox');
    await settle();
    let path;
    tree.addEventListener('probe',event => { path = event.composedPath(); },{once:true});
    const row = tree.shadowRoot.querySelector('[data-path="inputs.checkbox"] .row');
    row.dispatchEvent(new window.Event('probe',{bubbles:true,composed:true}));
    const source = app.src.source.getNode('main.a.tabs.components').value.getNode('#0').value.getNode('tree');
    const transfer = app.src.renderer.prepareDrag(source,{composedPath:() => path});
    assert.deepEqual(transfer.dragValues['app/widget'],{tag:'checkbox'});
});

test('a variant changes the same live widget and declaration and can return to Default',async t => {
    const {app,window,host} = fixture(t);
    const store = app.data.getItem('a.components.store');
    for (const tag of ['button','toggleButton','dropDownButton']) {
        const {variants,parameters} = app.src.builder.schema[tag]._meta.gramlot_component;
        const path = 'buttons.' + tag;
        app.data.setItem('a.components.selectedPath', path);
        await settle();
        const select = host.querySelector('select[aria-label="Variant"]');
        const live = host.querySelector(app.src.builder.schema[tag]._meta.render_tag);
        assert.ok(select);
        assert.ok(live);
        assert.equal(select.value,'');
        assert.equal(select.selectedOptions[0].textContent,'Default');
        assert.deepEqual([...select.options].map(item => item.value),['',...parameters.variant.enum]);
        assert.equal(store.getNode(path).staticValue,null);
        const initial = host.querySelector('pre').textContent;
        const label = {button:'Button',toggleButton:'Toggle',dropDownButton:'Actions'}[tag];
        assert.equal(live.caption.assignedNodes().map(node => node.textContent).join(''),label);
        assert.ok(initial.startsWith('root.' + tag + '(' + JSON.stringify(label)));
        assert.doesNotMatch(initial,/variant=/);
        if (tag === 'dropDownButton') assert.match(initial,/\.menu\(\)\.menuline\(/);
        for (const {name} of variants) {
            select.value = name;
            select.dispatchEvent(new window.Event('change',{bubbles:true}));
            await settle();
            assert.equal(app.data.getItem('a.components.selectedPath'),path);
            assert.equal(live.parameters.variant,name);
            assert.equal(live.controlBox.dataset.variant,name);
            assert.ok(host.querySelector('pre').textContent.includes('variant=' + JSON.stringify(name)));
            assert.equal(host.querySelector(app.src.builder.schema[tag]._meta.render_tag),live);
        }
        select.value = '';
        select.dispatchEvent(new window.Event('change',{bubbles:true}));
        await settle();
        assert.equal(live.parameters.variant,null);
        assert.equal(live.controlBox.dataset.variant,undefined);
        assert.equal(host.querySelector('pre').textContent,initial);
        assert.equal(host.querySelector(app.src.builder.schema[tag]._meta.render_tag),live);
    }
    app.data.setItem('a.components.selectedPath','inputs.checkbox');
    await settle();
    assert.equal(host.querySelector('select[aria-label="Variant"]'),null);
});
