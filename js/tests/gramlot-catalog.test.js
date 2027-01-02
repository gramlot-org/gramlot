import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import grid from '../src/components/grid.js';
import hostedIcons from '../themes/gramlot-index/phosphor/names.json' with {type:'json'};
import iconGroups from '../themes/gramlot-index/phosphor/base-groups.json' with {type:'json'};
import catalog from '../src/components/catalog.js';
import tree from '../src/components/tree.js';
import layout from '../src/components/layout.js';
import systools from '../src/components/systools.js';
import inputs from '../src/components/inputs.js';
import {defineCollection, defineComponent} from '../src/components/registry.js';
import {Container} from '../src/components/container.js';

const settle = () => new Promise(resolve => setTimeout(resolve,10));
async function until(check) {
    for (let i=0; i<200 && !check(); i++) await settle();
    assert.ok(check(), 'Catalog did not finish loading the selected material');
}
async function fixture(t, visible=true) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>',{pretendToBeVisual:true});
    Object.defineProperty(window.document, 'fonts', {value:new window.EventTarget()});
    window.matchMedia = () => new window.EventTarget();
    const observers = new Map();
    window.IntersectionObserver = class {
        constructor(callback) { this.callback = callback; }
        observe(target) {
            observers.set(target,this.callback);
            this.callback([{isIntersecting:visible}]);
        }
        disconnect() {}
    };
    window.ResizeObserver = class {observe() {} disconnect() {}};
    window.HTMLElement.prototype.showPopover = function() {};
    const extra = defineCollection({name:'demo',components:[defineComponent({
        name:'sampleControl',tag:'gramlot-sample-control',base:Container,
        css:':host{color:var(--demo-ink)}',variants:[{name:'customPreview',css:':host{background:var(--demo-background)}'}],
        implementation:Base => class extends Base { connectedCallback() { throw new Error('Untrusted preview'); } }
    })]});
    const collections = [layout,tree,inputs,grid,systools,catalog,extra];
    const app = new Gramlot({document:window.document,transport:false,collections});
    app._icons.add('customMark','/mark.svg');
    const builder = new GramlotBuilder(null,{collections});
    builder.root.gramlotCatalog({node_label:'a',datapath:'a',id:'a',draggable:true});
    builder.root.gramlotCatalog({node_label:'b',datapath:'b',id:'b'});
    app.src.startSource(builder.toTytx());
    t.after(() => {app.dispose();window.close();});
    // Loading the catalog replaces its Source and therefore the original host.
    if (!visible) return {window,app,observers};
    await until(() => window.document.querySelector('#b gramlot-tab-container'));
    return {window,app,host:window.document.querySelector('#a')};
}

test('live page inventory, lazy dialects and a safe custom selection',async t => {
    const {app,host} = await fixture(t);
    await settle();
    const store = app.data.getItem('a.components.store');
    assert.ok(store.getNode('demo').resolver);
    assert.equal(store.getNode('demo').staticValue,null);
    assert.equal(store.getNode('svg'), null);
    assert.equal(store.getNode('html'), null);
    assert.ok(store.getNode('buttons.button',false));
    assert.ok(store.getNode('catalog.gramlotCatalog',false));
    assert.equal(store.getNode('html.dataController',false),null);
    // A project supplies its own description outside the runtime descriptor.
    store.getNode('demo.sampleControl',false).attr.description = 'Registered on the page.';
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
    await until(() => host.querySelector('gramlot-button[data-catalog-sample]'));
    assert.equal(host.querySelector('gramlot-button').parameters.variant,null);
    assert.doesNotMatch(host.querySelector('pre').textContent,/variant=/);
    assert.ok(!app.data.getItem('b.components.selectedPath'));
});

test('one catalog tab scopes the current search and leaves other instances alone', async t => {
    const {app,host} = await fixture(t);
    await settle();
    const tabs = host.querySelector('gramlot-tab-container').shadowRoot;
    const buttons = [...tabs.querySelectorAll('[role=tab]')];
    assert.deepEqual(buttons.map(button => button.textContent.trim()), ['HTML','SVG','Gramlot','Icons']);
    const active = () => tabs.querySelector('[aria-selected=true]').textContent.trim();
    assert.equal(active(),'Gramlot');
    app.data.setItem('a.components.searchText','circle');
    const choose = async caption => {
        tabs.querySelectorAll('[role=tab]')[buttons.findIndex(button => button.textContent.trim() === caption)].click();
        await new Promise(resolve => setTimeout(resolve,300));
        assert.equal(active(), caption);
        assert.equal(app.data.getItem('a.components.searchText'),'circle');
        assert.equal(app.data.getItem('b.components.root'),'gramlot');
    };
    await choose('SVG');
    assert.ok(app.data.getItem('a.components.store').getNode('svg.circle',false));
    const tree = host.querySelector('gramlot-tree');
    assert.ok(tree.shadowRoot.querySelector('[data-path="svg.circle"]'));
    await choose('HTML');
    assert.equal(host.querySelector('gramlot-tree').shadowRoot.querySelector('[data-path="svg.circle"]'),null);
    assert.ok(app.data.getItem('a.components.store').getNode('html.html_button',false));
    assert.equal(app.data.getItem('a.components.store').getNode('html.dataController',false),null);
    await choose('HTML');
    await choose('Gramlot');
});

test('the tree and the preview use the same path for data writes, searches and clicks', async t => {
    const {app,host} = await fixture(t);
    const widgetTree = host.querySelector('gramlot-tree');
    await settle();
    assert.equal(app.data.getItem('a.components.store').getNode('inputs').staticValue,null);
    app.data.setItem('a.components.searchText','horizontalSlider');
    await new Promise(resolve => setTimeout(resolve,300));
    const item = widgetTree.shadowRoot.querySelector('[data-path="inputs.horizontalSlider"] .row');
    assert.ok(item);
    item.click();
    await until(() => host.textContent.includes('root.horizontalSlider'));
    assert.equal(app.data.getItem('a.components.selectedPath'),'inputs.horizontalSlider');
    assert.match(host.textContent,/root.horizontalSlider/);
    assert.ok(host.querySelector('gramlot-horizontal-slider[data-catalog-sample]'));
    app.data.setItem('a.components.selectedPath','svg.circle');
    await settle();
    assert.ok(host.querySelector('svg circle'));
    assert.equal(host.querySelector('gramlot-horizontal-slider[data-catalog-sample]'),null);
    app.data.setItem('a.components.selectedPath','inputs');
    await settle();
    assert.match(host.textContent,/typed values/);
    assert.ok(host.querySelector('gramlot-horizontal-slider[data-catalog-sample]'));
});

test('clearing one component search preserves the other catalog', async t => {
    const {app, host, window} = await fixture(t);
    await settle();
    const input = host.querySelector('input[placeholder="Search components"]');
    app.data.setItem('b.components.searchText', 'button');
    app.data.setItem('a.components.searchText', 'tree');
    const clear = input.parentElement.querySelector('.gramlot-search-clear');
    clear.focus();
    clear.click();
    assert.equal(window.document.activeElement, input);
    assert.equal(input.value, '');
    assert.equal(app.data.getItem('a.components.searchText'), '');
    assert.equal(app.data.getItem('b.components.searchText'), 'button');
});

test('icon grid uses registered names and both Phosphor styles with independent preview controls', async t => {
    const {window,app,host} = await fixture(t);
    app.data.setItem('a.selectedPage','icons');
    await settle();
    const rows = app.data.getItem('a.icons.rows');
    const baseRows = rows.getNodes().filter(row => row.attr.path.startsWith('base>'));
    assert.equal(baseRows.length,132);
    for (const [section,names] of Object.entries(iconGroups)) {
        for (const name of names) {
            assert.ok(Object.hasOwn(hostedIcons,name));
            assert.equal(rows.getNode(name).attr.path,'base>' + section + '>' + name);
        }
    }
    assert.equal(rows.getNode('assets>customMark').getAttr('path'), 'assets>customMark');
    assert.equal(rows.getNode('assets>customMark').getAttr('original'), 'customMark');
    assert.equal(rows.getNode('assets>customMark').attr.regular, undefined);
    const truck = rows.getNode('truck').attr.regular;
    for (const sector of ['transport','logistics']) {
        const record = rows.getNode('sectors>' + sector + '>truck');
        assert.equal(record.attr.regular,truck);
    }
    const folder = new URL('../../themes/gramlot-index/phosphor/', import.meta.url);
    for (const row of rows.getNodes().filter(row => row.attr.regular)) {
        for (const [style,suffix] of [['regular',''],['fill','-fill']]) {
            const file = row.attr.path.split('>').at(-1) + suffix + '.svg';
            assert.equal(row.attr[style], '/themes/gramlot-index/phosphor/' + file);
            assert.match(readFileSync(new URL(file,folder),'utf8'), /<svg [^>]+viewBox="0 0 256 256"/);
        }
    }
    const grid = host.querySelector('gramlot-grid');
    assert.equal(host.querySelector('gramlot-search-box').parameters.searchOn,'Name:path');
    const before = window.document.documentElement.getAttribute('style');
    const size = host.querySelector('gramlot-menu-line gramlot-horizontal-slider');
    assert.equal(size.parameters.min,10);
    assert.equal(size.parameters.max,48);
    assert.equal(size.parameters.step,1);
    Object.defineProperty(grid.shadowRoot.querySelector('.body-viewport'), 'clientHeight', {value:640});
    grid.shadowRoot.querySelector('.tree-cell[data-path="base"]').click();
    await settle();
    const branch = () => grid.shadowRoot.querySelector('.tree-cell[data-path="base>formatting"]');
    assert.equal(branch().getAttribute('aria-expanded'),'false');
    assert.equal(grid.shadowRoot.querySelector('tr[data-row="align-center"]'),null);
    branch().click();
    await settle();
    assert.equal(branch().getAttribute('aria-expanded'),'true');
    const leaf = grid.shadowRoot.querySelector('tr[data-row="align-left"]');
    assert.equal(leaf.querySelector('.tree-cell').textContent.trim(),'align-left');
    for (const field of ['regular','fill']) assert.ok(leaf.querySelector('[data-field='+field+'] [iconslot] img'));
    assert.equal(grid.shadowRoot.querySelector('tr[data-row="@group:base>formatting"] img'),null);
    const sections = [...host.querySelectorAll('details')].filter(panel => panel.querySelector('gramlot-formlet'));
    assert.deepEqual(sections.map(panel => panel.querySelector('summary').textContent),
        ['Icon','Icon box','Icon hover','Icon box hover','Icon selected','Icon box selected','Icon checked','Icon box checked']);
    assert.deepEqual(sections.map(panel => panel.open),[true,false,false,false,false,false,false,false]);
    app.data.setItem('a.icons.scheme','dark');
    app.data.setItem('a.icons.icon.size',47);
    app.data.setItem('a.icons.icon.opacity',0);
    app.data.setItem('a.icons.iconHover.color','primary');
    app.data.setItem('a.icons.iconHover.opacity',40);
    app.data.setItem('a.icons.boxHover.border',true);
    app.data.setItem('a.icons.boxHover.outline','border-secondary');
    app.data.setItem('a.icons.box.radius',17);
    app.data.setItem('a.icons.previewState','hover');
    await settle();
    const preview = name => grid.style.getPropertyValue('--catalog-preview-'+name);
    assert.equal(grid.closest('.gramlot-catalog-preview').getAttribute('data-preview-scheme'),'dark');
    assert.deepEqual(['ink','size','opacity','surface','outline','radius'].map(preview),
        ['var(--gramlot-color-primary)','47px','0.4','var(--gramlot-color-primary-bg)','var(--gramlot-color-border-secondary)','17px']);
    app.data.setItem('a.icons.previewState','normal');
    await settle();
    assert.deepEqual(['ink','size','opacity','surface','outline','radius'].map(preview),
        ['var(--gramlot-color-text)','47px','0','var(--gramlot-color-bg-container)','transparent','17px']);
    assert.equal(app.data.getItem('b.icons.icon.opacity'),100);
    assert.equal(window.document.documentElement.getAttribute('style'),before);
    assert.equal(app.data.getItem('b.icons.scheme'),'light');
});

test('widget drag is opt-in and uses the Visual Editor transfer contract',async t => {
    const {app,host,window} = await fixture(t);
    const tree = host.querySelector('gramlot-tree');
    assert.equal(tree.parameters.draggable,true);
    assert.equal(window.document.querySelector('#b gramlot-tree').parameters.draggable,false);
    app.data.setItem('a.components.selectedPath','inputs.checkbox');
    await settle();
    let path;
    tree.addEventListener('probe',event => { path = event.composedPath(); },{once:true});
    const row = tree.shadowRoot.querySelector('[data-path="inputs.checkbox"] .row');
    row.dispatchEvent(new window.Event('probe',{bubbles:true,composed:true}));
    const source = app.src.source.getNode('main.a.tabs.gramlot').value.getNode('#0').value.getNode('tree');
    const transfer = app.src.renderer.prepareDrag(source,{composedPath:() => path});
    assert.deepEqual(transfer.dragValues['app/widget'],{tag:'checkbox'});
});

test('a variant changes the same live widget and declaration and can return to Default',async t => {
    const {app,window,host} = await fixture(t);
    const store = app.data.getItem('a.components.store');
    for (const tag of ['button','toggleButton','dropDownButton']) {
        const {variants,parameters} = app.src.builder.schema[tag]._meta.gramlot_component;
        const path = 'buttons.' + tag;
        app.data.setItem('a.components.selectedPath', path);
        await until(() => host.querySelector(app.src.builder.schema[tag]._meta.render_tag));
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

test('CSS rows follow selection, variant and theme without constructing an untrusted widget', async t => {
    const {app,window,host} = await fixture(t);
    const rows = () => app.data.getItem('a.components.preview.cssRows');
    app.data.setItem('a.components.selectedPath','grid.grid');
    await until(() => rows()?.getNode('--gramlot-grid-row-height'));
    assert.ok(rows().getNode('--gramlot-grid-row-height'));
    app.data.setItem('a.components.selectedPath','demo.sampleControl');
    await settle();
    assert.ok(rows().getNode('--demo-ink'));
    assert.equal(rows().getNode('--gramlot-grid-row-height'),null);
    assert.equal(rows().getNode('--demo-background'),null);
    app.data.setItem('a.components.preview.choice','customPreview');
    await settle();
    assert.ok(rows().getNode('--demo-background'));
    assert.equal(host.querySelector('gramlot-sample-control'),null);
    app.data.setItem('a.components.selectedPath','buttons.button');
    await settle();
    const sample = host.querySelector('[data-catalog-sample]');
    sample.style.setProperty('--gramlot-button-height','36px');
    window.document.dispatchEvent(new window.Event('index:theme-applied'));
    await settle();
    assert.equal(rows().getNode('--gramlot-button-height').attr.value,'36px');
});

test('descriptor examples switch live fragments, share bound values and isolate catalogs', async t => {
    const {app,window,host} = await fixture(t);
    const selectComponent = (id, tag) => app.data.setItem(id + '.components.selectedPath', tag);
    selectComponent('a', 'systools.multiValueEditor');
    selectComponent('b', 'systools.multiValueEditor');
    await until(() => host.querySelector('gramlot-tab-container gramlot-tab-container'));
    const tabs = host.querySelector('gramlot-tab-container gramlot-tab-container');
    const pages = [...tabs.shadowRoot.querySelectorAll('[role=tab]')];
    assert.deepEqual(pages.map(page => page.textContent.trim()), ['Reference','Examples','Test']);
    assert.equal(host.querySelector('gramlot-multi-value-editor'),null);
    const openExamples = async id => {
        app.data.setItem(id+'.components.preview.detailPage','examples');
        await settle();
    };
    await openExamples('b');
    pages[1].click();
    await settle();
    assert.equal(app.data.getItem('a.components.preview.detailPage'),'examples');
    const select = host.querySelector('select[aria-label="Example"]');
    assert.deepEqual([...select.options].map(option => option.textContent), ['Edit button attributes', 'Edit counter values']);
    const button = root => [...root.querySelectorAll('gramlot-button')].find(item => item.textContent === 'Add a book');
    const other = window.document.querySelector('#b');
    assert.equal(host.querySelector('gramlot-multi-value-editor gramlot-textbox.multi-value-control').control.value, 'Add to the reading list');
    assert.equal(button(host).control.disabled, false);
    host.querySelector('gramlot-multi-value-editor gramlot-checkbox').control.click();
    await settle();
    assert.equal(button(host).control.disabled, true);
    assert.equal(button(other).control.disabled, false);
    select.value = '1';
    select.dispatchEvent(new window.Event('change', {bubbles:true}));
    await settle();
    assert.equal(button(host), undefined);
    const counters = host.querySelectorAll('gramlot-number-text-box');
    assert.equal(counters.length, 2);
    assert.equal(counters[0].control.value, '12');
    counters[1].control.focus();
    counters[1].control.value = '23';
    counters[1].control.dispatchEvent(new window.Event('input', {bubbles:true}));
    counters[1].control.dispatchEvent(new window.Event('change', {bubbles:true}));
    await settle();
    assert.equal(counters[0].control.value, '23');
    assert.match([...host.querySelectorAll('details')].find(item => item.firstElementChild?.textContent === 'JavaScript').querySelector('pre').textContent, /pane\.multiValueEditor/);
    selectComponent('a', 'inputs.checkbox');
    await settle();
    await openExamples('a');
    assert.equal(host.querySelector('gramlot-multi-value-editor'), null);
    assert.match([...host.querySelectorAll('details')].find(item => item.firstElementChild?.textContent === 'JavaScript').querySelector('pre').textContent, /pane\.checkbox/);
    const previous = host.querySelector('gramlot-tab-container gramlot-tab-container');
    selectComponent('a', 'inputs.horizontalSlider');
    await until(() => !previous.isConnected);
    await openExamples('a');
    await until(() => [...host.querySelectorAll('pre')].some(item => item.textContent.includes('pane.horizontalSlider')));
    assert.match([...host.querySelectorAll('details')].find(item => item.firstElementChild?.textContent === 'JavaScript').querySelector('pre').textContent, /pane\.horizontalSlider/);
});

test('the widget test edits property groups and keeps the reference sample separate', async t => {
    const {app,window,host} = await fixture(t);
    app.data.setItem('a.components.selectedPath','systools.multiValueEditor');
    await until(() => host.textContent.includes('Properties'));
    const sections = [...host.querySelectorAll('summary')].map(node => node.textContent);
    for (const name of ['Description','Preview','Properties','CSS variables']) assert.ok(sections.includes(name));
    assert.ok(!sections.includes('Examples'));
    app.data.setItem('a.components.preview.detailPage','test');
    await settle();
    const group = host.querySelector('select[aria-label="Property group"]');
    assert.deepEqual([...group.options].map(option => option.textContent),['General','Styles']);
    const panel = group.closest('gramlot-content-pane');
    const editors = panel.querySelectorAll('gramlot-multi-value-editor');
    assert.equal(editors.length,2);
    const row = (editor,name) => [...editor.querySelectorAll('.multi-value-row')].find(item =>
        item.querySelector('.multi-value-name').textContent === name);
    assert.ok(row(editors[0],'storepath'));
    assert.ok(row(editors[1],'disabled'));
    group.value = 'styles';
    group.dispatchEvent(new window.Event('change',{bubbles:true}));
    await settle();
    const width = row(editors[0],'width').querySelector('.multi-value-control').control;
    width.value = '135px';
    width.dispatchEvent(new window.Event('input',{bubbles:true}));
    width.dispatchEvent(new window.Event('change',{bubbles:true}));
    await settle();
    assert.equal(panel.querySelectorAll('gramlot-multi-value-editor')[1].style.width,'135px');
    assert.equal(host.querySelector('gramlot-multi-value-editor').style.width,'');
    app.data.setItem('a.components.selectedPath','inputs.checkbox');
    await settle();
    const choice = host.querySelector('select[aria-label="Property group"]');
    choice.value = 'behaviour';
    choice.dispatchEvent(new window.Event('change',{bubbles:true}));
    await settle();
    const active = choice.closest('gramlot-content-pane');
    row(active.querySelector('gramlot-multi-value-editor'),'disabled').querySelector('.multi-value-control').control.click();
    await settle();
    assert.equal([...active.querySelectorAll('gramlot-checkbox')].find(item => item.parameters.label === 'Disable button').parameters.disabled,true);
    app.data.setItem('a.components.selectedPath','systools.multiValueEditor');
    await settle();
    const restored = host.querySelector('select[aria-label="Property group"]').closest('gramlot-content-pane');
    assert.equal(restored.querySelectorAll('gramlot-multi-value-editor')[1].style.width,'135px');
});

test('picking site icons updates custom rows, sector states and the copied configuration', async t => {
    const {app,window,host} = await fixture(t);
    app.data.setItem('a.selectedPage','icons');
    await settle();
    const grid = host.querySelector('gramlot-grid').shadowRoot;
    Object.defineProperty(grid.querySelector('.body-viewport'),'clientHeight',{value:1200});
    const branch = path => grid.querySelector('.tree-cell[data-path="' + path + '"]');
    const toggle = async path => { branch(path).click(); await settle(); };
    const check = id => grid.querySelector('tr[data-row="' + id + '"] input.grid-set-check');
    const custom = name => app.data.getItem('a.icons.rows').getNode('custom>' + name);
    await toggle('sectors');
    await toggle('sectors>transport');
    assert.equal(check('sectors>transport>truck').disabled,true);
    assert.equal(check('sectors>transport>truck').checked,true);
    check('sectors>transport>bus').click();
    await settle();
    assert.ok(custom('bus'));
    assert.equal(app.data.getItem('a.icons.rows_meta.custom.caption'),'custom (1)');
    assert.equal(check('sectors>transport').indeterminate,true);
    assert.equal(app.data.getItem('b.icons.rows').getNode('custom>bus'),null);
    check('sectors>transport').click();
    await settle();
    assert.equal(check('sectors>transport').checked,true);
    assert.ok(custom('train'));
    assert.deepEqual(app.data.getItem('a.icons.draft').getItem('sets'),['transport']);
    await toggle('custom');
    check('custom>train').click();
    await settle();
    assert.equal(custom('train'),null);
    assert.equal(check('sectors>transport').indeterminate,true);
    assert.equal(check('sectors>transport>train').checked,false);
    let copied;
    app.utl.inout.copyText = async text => { copied = text; };
    const copyButton = [...host.querySelectorAll('gramlot-menu-line')].map(line => line.control)
        .find(control => control.getAttribute('aria-label') === 'Copy site_icons');
    assert.ok(copyButton);
    copyButton.click();
    await settle();
    assert.ok(copied.startsWith('site_icons = '));
    const config = JSON.parse(copied.slice('site_icons = '.length));
    assert.deepEqual(config.sets,[]);
    assert.ok(config.names.includes('bus') && !config.names.includes('train') && !config.names.includes('truck'));
    assert.equal(app.data.getItem('a.icons.copyStatus'),'Copied');
});

test('the icon draft preserves configured asset URLs and reports denied copy access', async t => {
    const {IconRegistry} = await import('../src/icons.js');
    const {initialIconDraft,iconDraftText} = await import('../src/components/catalog-icon-selection.js');
    const doc = new JSDOM('<html data-gramlot-theme-root="/club/themes/">',{url:'https://test.local/club/team'}).window.document;
    const registry = new IconRegistry({sets:['sport'],names:['bus'],assets:{crest:'assets/crest.svg'}},doc);
    registry.add('pageOnly','/page-only.svg');
    const value = initialIconDraft(registry);
    assert.deepEqual(JSON.parse(iconDraftText(value,registry,doc).slice('site_icons = '.length)),
        {sets:['sport'],names:['bus'],assets:{crest:'assets/crest.svg'}});
    doc.defaultView.close();
    const {app,host} = await fixture(t);
    app.data.setItem('a.selectedPage','icons');
    await settle();
    app.utl.inout.copyText = async () => { throw new Error('Permission denied'); };
    [...host.querySelectorAll('gramlot-menu-line')].map(line => line.control)
        .find(control => control.getAttribute('aria-label') === 'Copy site_icons').click();
    await settle();
    assert.equal(app.data.getItem('a.icons.copyStatus'),'Copy failed');
});

test('a closed catalog waits for its own first visible frame', async t => {
    const {window,observers} = await fixture(t,false);
    const doc = window.document;
    assert.equal(observers.size,2);
    assert.equal(doc.querySelector('gramlot-tab-container'),null);
    assert.equal(doc.querySelector('link[href$="catalog.css"]'),null);
    observers.get(doc.querySelector('#a'))([{isIntersecting:true}]);
    await until(() => doc.querySelector('#a gramlot-tab-container'));
    assert.equal(doc.querySelector('#b gramlot-tab-container'),null);
    assert.equal(doc.querySelectorAll('link[href$="catalog.css"]').length,1);
});
