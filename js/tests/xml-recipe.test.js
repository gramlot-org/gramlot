import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Bag} from '@genrojs/bag';
import {Gramlot} from '../src/gramlot.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import uploads from '../src/components/uploads.js';
import catalog from '../src/components/catalog.js';
import editors from '../src/components/editors.js';
import {VisualEditor, codeMirrorWithOptions} from '../src/server/page.js';
import tree from '../src/components/tree.js';
import grid from '../src/components/grid.js';
import {Logic} from './fixtures/logic/avvio-logic.js';
import {GramlotBuilder} from '../src/index.js';
import {readXmlRecipe, readXmlRecipeDocument} from '../src/builder/xml-recipe.js';
import {layoutWindow} from './helpers/layout-window.js';

const avvio = readFileSync(new URL('./fixtures/logic/avvio.grmt.xml', import.meta.url), 'utf8');
const recipe = body => `<gramlot><main>${body}</main></gramlot>`;

function page(t, answer, {collections = [], initialData} = {}) {
    const {window} = new JSDOM('<div id="gramlot-root"></div>', {pretendToBeVisual:true});
    const transport = {
        async call(text) {
            const {id, contentType, name} = fromTytx(text);
            const response = {id, contentType, sourceFormat:'xml', value:answer(name)};
            if (name === 'main' && initialData) response.data = initialData;
            return toTytx(response);
        },
        close() {}, dispose() {},
    };
    const app = new Gramlot({document:window.document, transport, collections, pageId:'test'});
    app.src.logicRegistry.register(Logic, {group:null, resource:'avvio-logic.js'});
    t.after(() => { app.dispose(); window.close(); });
    return {app, document:window.document};
}

test('main and remote XML use the page grammar, shared Data and ordered typed Source', async t => {
    let remote = recipe('<section datapath="customer" color="^.aa.bb?xyz"><span node_label="name">^.name</span><span x="34::L" title="34">34</span></section>');
    const {app, document} = page(t, name => name === 'main' ? avvio : remote);
    await app.start();
    assert.equal(document.querySelector('#pronto').textContent, 'ok: init');
    const host = app.src.source.getItem('main').getNodes()[0];
    await app.src.remoteSource(host, 'details');
    const section = host.value.getNodes()[0];
    const [name, number] = section.value.getNodes();
    assert.equal(name.label, 'name');
    assert.equal(number.getAttr('x'), 34);
    assert.equal(number.getAttr('title'), '34');
    assert.equal(number.value, '34');
    assert.equal(section.getAttr('color'), '^.aa.bb?xyz');
    app.data.setItem('customer.name', 'Ada');
    app.data.setItem('customer.aa.bb', 'value', {xyz:'red'});
    assert.equal(document.querySelector('section').style.color, 'red');
    assert.equal(document.querySelector('span').textContent, 'Ada');
    app.data.getNode('customer.aa.bb').setAttr({xyz:'blue'});
    assert.equal(document.querySelector('section').style.color, 'blue');

    const previous = host.value;
    for (const invalid of [recipe('<div/><missingElement/>'), '<gramlot><main></gramlot>',
            '<gramlot><main/><main/></gramlot>', recipe('<div><span/>invalid tail</div>')]) {
        remote = invalid;
        await assert.rejects(app.src.remoteSource(host, 'details'));
        assert.equal(host.value, previous);
        assert.equal(document.querySelector('span').textContent, 'Ada');
    }
    remote = recipe('');
    await app.src.remoteSource(host, 'details');
    assert.equal(host.value.length, 0);
});

test('document metadata stays outside Source and nested HTML main remains an element', async t => {
    const xml = '<gramlot><resources><main><bogus/></main></resources><main><main><p>A &amp; B</p></main></main></gramlot>';
    const {app, document} = page(t, () => xml);
    await app.start();
    assert.equal(document.querySelector('main > p').textContent, 'A & B');
    assert.equal(app.src.source.getItem('main').length, 1);
});

test('the XML page uses the selected collections and initial Data of its envelope', async t => {
    const customers = new Bag();
    customers.setItem('name', 'Ada');
    customers.setItem('files', new Bag());
    customers.setItem('rows', new Bag());
    const initialData = new Bag();
    initialData.setItem('customer', customers);
    const xml = recipe('<groupBox datapath="customer"><textbox lbl="Name" value="^.name"/>' +
        '<tree storepath=".files"/><grid storepath=".rows" rowMode="values"><struct>' +
        '<column field="name" name="Name"/><column field="city" name="City"/></struct></grid></groupBox>');
    const {app, document} = page(t, () => xml, {collections:[tree, inputs, layout, grid], initialData});
    document.defaultView.ResizeObserver = class { observe() {} disconnect() {} };
    await app.start();
    const [group] = app.src.source.getItem('main').getNodes();
    const [field, fileTree, table] = group.value.getNodes();
    assert.equal(field.getAttr('lbl'), 'Name');
    assert.equal(document.querySelector('gramlot-textbox').control.value, 'Ada');
    assert.equal(fileTree.nodeTag, 'tree');
    const columns = app.data.getItem(table.getAttr('structpath')).getItem('view_0.rows_0');
    assert.deepEqual(columns.getNodes().map(column => column.getAttr('field')), ['name','city']);
});

test('a builder container such as frameGrid runs in the browser; its children name accessors', async t => {
    const north = new Bag();
    north.setItem('region', 'North');
    const rows = new Bag();
    rows.setItem('north', north);
    const report = new Bag();
    report.setItem('rows', rows);
    const initialData = new Bag();
    initialData.setItem('report', report);
    const xml = recipe('<frameGrid datapath="report" storepath=".rows" rowMode="values" searchOn="true::B" height="300px">' +
        '<grid><struct><column field="region" name="Region"/></struct></grid>' +
        '<bottom><menu presentation="bar"><menuline group="true::B"><span>Read only</span></menuline></menu></bottom>' +
        '</frameGrid>');
    const {app, document} = page(t, () => xml, {collections:[inputs, layout, grid], initialData});
    layoutWindow(document.defaultView);
    await app.start();
    const [frame] = app.src.source.getItem('main').getNodes();
    assert.equal(frame.nodeTag, 'framePane');
    const table = frame.value.getNode('center.grid');
    assert.equal(table.nodeTag, 'grid');
    assert.equal(table.getAttr('frameTarget'), true);
    const columns = app.data.getItem(table.getAttr('structpath')).getItem('view_0.rows_0');
    assert.deepEqual(columns.getNodes().map(column => column.getAttr('field')), ['region']);
    assert.equal(frame.value.getNode('top.bar.search').nodeTag, 'menuline');
    assert.match(document.body.textContent, /Read only/);
});

test('editor recipes yield the same SourceBag as direct JS composition', t => {
    const {window} = new JSDOM();
    t.after(() => window.close());
    const collections = [inputs, layout, tree, catalog, uploads, editors];
    const direct = new GramlotBuilder(null, {collections});
    codeMirrorWithOptions(direct.root, {datapath:'.doc', value:'^.draft'});
    new VisualEditor(direct.root, {height:'100dvh'});
    const reader = new GramlotBuilder(null, {collections});
    const xml = recipe('<codeMirrorWithOptions datapath=".doc" value="^.draft"/><VisualEditor height="100dvh"/>');
    assert.equal(readXmlRecipe(xml, reader, window.DOMParser).toTytx(), direct.source.toTytx());
    const composed = new GramlotBuilder(null, {collections});
    const editor = new VisualEditor(composed.root, {});
    editor.rail.menuline({group:true});
    editor.pane.dataBinder({destination_path:'.assistant', server_path:'editing'});
    const withChat = recipe('<VisualEditor><rail><menuline group="true::B"/></rail><pane><dataBinder destination_path=".assistant" server_path="editing"/></pane></VisualEditor>');
    assert.equal(readXmlRecipe(withChat, reader, window.DOMParser).toTytx(), composed.source.toTytx());
});

test('the children of a container name accessors only', () => {
    const {window} = new JSDOM('');
    const builder = new GramlotBuilder(null, {collections:[layout, grid]});
    const frame = body => recipe(`<frameGrid storepath="rows" rowMode="values">${body}</frameGrid>`);
    assert.throws(() => readXmlRecipe(frame('<missing/>'), builder, window.DOMParser), /no accessor <missing>/);
    assert.throws(() => readXmlRecipe(frame('<div/>'), builder, window.DOMParser), /no accessor <div>/);
    assert.throws(() => readXmlRecipe(frame('<grid id="x"/>'), builder, window.DOMParser), /takes no attributes/);
    assert.throws(() => readXmlRecipe(frame('text'), builder, window.DOMParser), /Unexpected text/);
    assert.throws(() => readXmlRecipe(recipe('<notAContainer/>'), builder, window.DOMParser), /Unknown recipe element/);
    window.close();
});


test('XML initial Data is typed and page-local; remote fragments cannot reinstall it', async t => {
    const xml = '<gramlot><data><customer><age unit="years" active="true::B">34::L</age></customer></data><main><span>^customer.age</span></main></gramlot>';
    const {app, document} = page(t, () => xml);
    await app.start();
    assert.equal(app.data.getItem('customer.age'), 34);
    assert.equal(app.data.getNode('customer.age').getAttr('active'), true);
    app.data.setItem('customer.age', 35);
    const target = app.src.source.getItem('main').getNodes()[0];
    await app.src.remoteSource(target, 'details');
    assert.equal(app.data.getItem('customer.age'), 35);
    assert.equal(document.querySelector('span span').textContent, '35');
});



test('the XML reader hydrates compound values and preserves explicitly literal text', () => {
    const {window} = new JSDOM();
    try {
        const builder = new GramlotBuilder(null);
        const xml = recipe(`<div options='{"fields":[{"name":"draft","required":true}],"count":0}::JS'
            choices='["sample::L::T",null,false]::JS' literal="literal::JS::T"/>`);
        const reopened = readXmlRecipe(xml, builder, window.DOMParser).getNodes()[0];
        assert.deepEqual(reopened.getAttr('options'), {fields:[{name:'draft', required:true}], count:0});
        assert.deepEqual(reopened.getAttr('choices'), ['sample::L', null, false]);
        assert.equal(reopened.getAttr('literal'), 'literal::JS');
        for (const invalid of ['wrong::JS', '42::JS', 'null::JS']) {
            assert.throws(() => readXmlRecipe(recipe(`<div options="${invalid}"/>`), builder, window.DOMParser), /object or array/);
        }
    } finally {
        window.close();
    }
});

test('later siblings retain their grammar parent during XML authoring', () => {
    const {window} = new JSDOM();
    try {
        const builder = new GramlotBuilder(null);
        const xml = recipe('<figure><img src="a.png"/><figcaption>Caption</figcaption></figure>');
        const source = readXmlRecipe(xml, builder, window.DOMParser);
        const figure = source.getNodes()[0];
        assert.equal(figure.value.getNode('figcaption').parentNode, figure);
        assert.throws(() => readXmlRecipe(xml.replace('</figure>', '<figcaption>Again</figcaption></figure>'), builder, window.DOMParser));
    } finally {
        window.close();
    }
});

test('recipe Data and Source share compound decoding and preserve literal suffixes', t => {
    const {window} = new JSDOM();
    t.after(() => window.close());
    const read = text => readXmlRecipeDocument(text, new GramlotBuilder(null), window.DOMParser);
    const {data, source} = read(`<gramlot><data><edit>
        <topics title="a &amp; b" opts='{"active":true}::JS'>["html","data","2::L::T"]::JS</topics>
        <literal>literal::JS::T</literal><empty _T="BAG"/><zero>0::L</zero>
    </edit></data><main><div topics='["html","data","2::L::T"]::JS'/></main></gramlot>`);
    const topics = data.getNode('edit.topics');
    assert.deepEqual(topics.value, ['html', 'data', '2::L']);
    assert.deepEqual(topics.value, source.node(0).getAttr('topics'));
    assert.equal(topics.getAttr('title'), 'a & b');
    assert.deepEqual(topics.getAttr('opts'), {active:true});
    assert.equal(data.getItem('edit.literal'), 'literal::JS');
    assert.equal(data.getItem('edit.zero'), 0);
    assert.ok(data.getItem('edit.empty') instanceof Bag);
    assert.throws(() => read('<gramlot><data><bad>42::JS</bad></data><main/></gramlot>'), /object or array/);
});
