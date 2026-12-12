import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM, VirtualConsole} from 'jsdom';
import {fromTytx} from '@genrojs/tytx';
import {SourceBag} from '@genrojs/builders';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import grid from '../src/components/grid.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import {GridStructEditor} from '../src/components/grid-struct-editor.js';
import {layoutWindow} from './helpers/layout-window.js';

const collections = [inputs, layout, grid];
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function mount(t, {tools = {configurator:true}, logic = null} = {}) {
    const printed = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', error => printed.push(error.message));
    const {window} = new JSDOM('<main id="gramlot-root"></main>', {virtualConsole});
    const frames = layoutWindow(window);
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    for (const name of ['show', 'showModal', 'close']) window.HTMLDialogElement.prototype[name] = function() { this.open = name !== 'close'; };
    const app = new Gramlot({document:window.document, transport:false, collections, locale:'en-US'});
    if (logic) app.src.logicRegistry.register(logic, {group:null, resource:'/configurator.js'});
    grid.registerCommands(app);
    const errors = [];
    t.mock.method(app.src.binding, 'reportError', error => errors.push(error.message));
    t.after(() => { app.dispose(); window.close(); });
    const rows = new Bag();
    [{name:'Beta', quantity:2, price:3}, {name:'Alpha', quantity:1, price:5}].forEach((record, index) => rows.setItem(`r${index + 1}`, new Bag(record)));
    app.data.setItem('model', new Bag({rows}));
    const builder = new GramlotBuilder(null, {collections});
    const frame = builder.root.frameGrid({node_label:'orders', datapath:'model', storepath:'.rows', rowMode:'values', ...tools});
    const struct = frame.grid.struct();
    struct.column({field:'name', name:'Name', title:'Customer name', align:'start'});
    const money = struct.colgroup({code:'money', name:'Money'});
    money.column({field:'quantity', name:'Qty', dtype:'L'});
    money.column({field:'price', name:'Price', dtype:'L', white_space:'nowrap'});
    app.src.startSource(builder.toTytx());
    const settle = async () => { for (let i = 0; i < 4; i++) { await tick(); frames.flush(); } };
    await settle();
    const source = app.src.source.getNode('main.orders');
    const gridNode = source.value.getNode('center').value.getNode('grid');
    const element = app.dom.getDomNode(gridNode);
    const find = (node, label, tag = null) => {
        if (node.label === label && (tag === null || node.nodeTag === tag)) return node;
        for (const child of node.value instanceof SourceBag ? node.value.getNodes() : []) {
            const found = find(child, label, tag);
            if (found) return found;
        }
        return null;
    };
    const click = async (node, label) => {
        app.dom.getDomNode(find(node, label, 'menuline')).control.dispatchEvent(new window.MouseEvent('click', {bubbles:true, composed:true}));
        await settle();
    };
    const open = async () => {
        await click(source, 'configurator');
        const configurator = element.configurator;
        const root = find(gridNode, 'window', 'floatingPane');
        return {configurator, root, state:app.data.getItem(configurator.path), editor:configurator.editor};
    };
    const headers = () => [...element.shadowRoot.querySelectorAll('th[data-field]')].map(th => th.textContent);
    const cell = (row, field) => element.shadowRoot.querySelector(`tr[data-row=${row}] td[data-field=${field}]`);
    return {app, window, rows, source, gridNode, element, find, click, open, headers, cell, errors, printed, settle};
}

/** The configurator's list grid selects a row by a click, as a user. */
async function select(f, root, label, page = 'columns') {
    const list = f.find(f.find(root, `${page}Page`), 'grid', 'grid');
    const row = f.app.dom.getDomNode(list).shadowRoot.querySelector(`tr[data-row=${label}]`);
    row.querySelector('td').dispatchEvent(new f.window.MouseEvent('click', {bubbles:true, composed:true}));
    await f.settle();
}

test('grid:configurator opens the master-detail window on the live struct', async t => {
    const f = await mount(t);
    const {configurator, root, state} = await f.open();
    assert.deepEqual(f.errors, []);
    assert.equal(root.getAttr('title'), 'Configure view · orders');
    assert.equal(f.app.dom.getDomNode(root).opened, true);
    const list = f.app.dom.getDomNode(f.find(f.find(root, 'columnsPage'), 'grid', 'grid'));
    assert.deepEqual([...list.shadowRoot.querySelectorAll('tbody tr[data-row]')].map(tr => tr.dataset.row), ['cell_name', 'cell_quantity', 'cell_price']);
    assert.equal(state.getItem('visible'), 'name,quantity,price');
    assert.equal(state.getItem('noColumn'), true, 'no column selected yet');
    await select(f, root, 'cell_quantity');
    assert.equal(state.getItem('selected'), 'cell_quantity');
    assert.equal(state.getItem('columnPath'), `${configurator.editor.columnsPath}.cell_quantity`);
    assert.equal(state.getItem('totalizeDisabled'), false, 'L can be totalized');
    assert.equal(state.getItem('formulaDisabled'), true, 'formula is edited on calculated columns only');
    const form = f.find(f.find(root, 'columnsPage'), 'form', 'formlet');
    const caption = f.app.dom.getDomNode(form.value.getNodes().find(node => node.getAttr('lbl') === 'Caption'));
    assert.equal(caption.control.value, 'Qty');
});

test('form edits write the struct node attributes and the grid updates live', async t => {
    const f = await mount(t);
    const {root, state, editor} = await f.open();
    await select(f, root, 'cell_price');
    const path = state.getItem('columnPath');
    const form = f.find(f.find(root, 'columnsPage'), 'form', 'formlet');
    const caption = f.app.dom.getDomNode(form.value.getNodes().find(node => node.getAttr('lbl') === 'Caption'));
    caption.control.value = 'Cost';
    caption.control.dispatchEvent(new f.window.Event('change', {bubbles:true}));
    await f.settle();
    assert.equal(editor.column('cell_price').getAttr('name'), 'Cost', 'the form control writes the struct node');
    assert.ok(f.headers().includes('Cost'));
    f.app.data.setItem(`${path}?name`, 'Unit price');
    f.app.data.setItem(`${path}?width`, '90px');
    f.app.data.setItem(`${path}?background`, 'rgb(255, 238, 238)');
    f.app.data.setItem(`${path}?font_weight`, 'bold');
    await f.settle();
    assert.deepEqual(f.errors, []);
    assert.ok(f.headers().includes('Unit price'));
    const td = f.cell('r1', 'price');
    assert.equal(td.style.background, 'rgb(255, 238, 238)');
    assert.equal(td.style.fontWeight, 'bold');
    assert.equal(state.getItem('styleSummary'), 'background: rgb(255, 238, 238); font-weight: bold');
    const node = editor.column('cell_price');
    assert.equal(node.getAttr('white_space'), 'nowrap', 'attributes outside the form are preserved');
    assert.equal(node.getAttr('columnset'), 'money');
    f.app.data.setItem(`${path}?width`, '');
    await f.settle();
    assert.equal(Object.hasOwn(node.getAttr(), 'width'), false, 'an empty text removes the attribute');
    assert.equal(f.find(f.gridNode, 'cell_name') === null, true);
    assert.equal(editor.column('cell_name').getAttr('title'), 'Customer name');
});

test('format, totalize and hidden apply live; hide and show from the list', async t => {
    const f = await mount(t, {tools:{configurator:true, footer:true}});
    const {root, state, editor} = await f.open();
    await select(f, root, 'cell_quantity');
    const path = state.getItem('columnPath');
    f.app.data.setItem(`${path}?totalize`, true);
    f.app.data.setItem(`${path}?format`, '#,##0.00');
    await f.settle();
    assert.deepEqual(f.errors, []);
    assert.equal(f.app.data.getItem('model.totalize.quantity'), 3);
    assert.equal(f.cell('r1', 'quantity').textContent, '2.00');
    f.app.data.setItem(`${path}?hidden`, true);
    await f.settle();
    assert.deepEqual(f.headers(), ['Name', 'Price']);
    assert.equal(state.getItem('visible'), 'name,price', 'the list check set follows the struct');
    state.setItem('visible', 'quantity,price');
    await f.settle();
    assert.deepEqual(f.headers(), ['Qty', 'Price']);
    assert.equal(editor.column('cell_name').getAttr('hidden'), true);
    assert.equal(Object.hasOwn(editor.column('cell_quantity').getAttr(), 'hidden'), false);
    const list = f.app.dom.getDomNode(f.find(f.find(root, 'columnsPage'), 'grid', 'grid'));
    const check = list.shadowRoot.querySelector('tr[data-row=cell_name] input.grid-set-check');
    assert.equal(check.checked, false);
    check.checked = true;
    check.dispatchEvent(new f.window.Event('change', {bubbles:true}));
    await f.settle();
    assert.deepEqual(f.headers(), ['Name', 'Qty', 'Price']);
});

test('dragging a row of the list reorders the struct and the grid columns', async t => {
    const f = await mount(t);
    const {root, editor} = await f.open();
    const listNode = f.find(f.find(root, 'columnsPage'), 'grid', 'grid');
    const view = listNode.gridCollectionView;
    view.moveRow(editor.column('cell_price'), editor.column('cell_name'));
    await f.settle();
    assert.deepEqual(editor.columns.getNodes().map(node => node.label), ['cell_price', 'cell_name', 'cell_quantity']);
    assert.deepEqual(f.headers(), ['Price', 'Name', 'Qty']);
    view.sort('name:a');
    await f.settle();
    assert.deepEqual(editor.columns.getNodes().map(node => node.label), ['cell_price', 'cell_name', 'cell_quantity'], 'a header sort of the list does not reorder');
    assert.deepEqual(f.errors, []);
});

test('add a calculated column whose formula computes; formula errors are shown', async t => {
    const f = await mount(t);
    const {configurator, root, state, editor} = await f.open();
    await f.click(root, 'add');
    const draft = state.getItem('newColumn');
    assert.equal(draft.getItem('open'), true);
    draft.setItem('field', 'total'); draft.setItem('name', 'Total'); draft.setItem('dtype', 'L');
    configurator.addColumn();
    assert.equal(draft.getItem('error'), 'A calculated column requires a formula');
    draft.setItem('formula', 'quantity');
    await f.click(root.parentNode, 'confirm');
    assert.equal(draft.getItem('open'), false);
    const node = editor.column('cell_total');
    assert.deepEqual(node.getAttr(), {tag:'cell', field:'total', name:'Total', dtype:'L', formula:'quantity', calculated:true});
    assert.equal(f.rows.getItem('r1.total'), 2);
    await select(f, root, 'cell_total');
    assert.equal(state.getItem('formulaDisabled'), false);
    const menu = f.find(root, 'fields', 'menu');
    assert.deepEqual(menu.value.getNodes().map(line => line.label), ['name', 'quantity', 'price', 'total']);
    assert.match(menu.value.getNode('price').getAttr('action'), /insertField\("price"\)/);
    configurator.insertField('price');
    await f.settle();
    assert.equal(node.getAttr('formula'), 'quantity price');
    assert.match(state.getItem('status'), /^total: /, 'the grid formula error is surfaced');
    editor.update('cell_total', {formula:'quantity * price'});
    await f.settle();
    assert.equal(state.getItem('status'), '');
    assert.equal(f.rows.getItem('r1.total'), 6);
    assert.equal(f.cell('r2', 'total').textContent, '5');
    draft.setItem('field', 'total'); draft.setItem('formula', 'price');
    configurator.addColumn();
    assert.equal(draft.getItem('error'), 'Duplicate grid field: total');
    assert.deepEqual(f.errors, []);
    assert.deepEqual(f.printed, []);
});

test('columnsets view edits name, header style and member cell style', async t => {
    const f = await mount(t);
    const {configurator, root, state, editor} = await f.open();
    await f.click(root, 'columnsets');
    assert.equal(state.getItem('page'), 'columnsets');
    await select(f, root, 'money', 'columnsets');
    const path = state.getItem('columnsetPath');
    f.app.data.setItem(`${path}?name`, 'Amounts');
    f.app.data.setItem(`${path}?background`, 'rgb(0, 0, 255)');
    f.app.data.setItem(`${path}?cells_color`, 'rgb(0, 128, 0)');
    await f.settle();
    assert.deepEqual(f.errors, []);
    const band = f.element.shadowRoot.querySelector('th[scope=colgroup]');
    assert.equal(band.textContent, 'Amounts');
    assert.equal(band.style.background, 'rgb(0, 0, 255)');
    assert.equal(f.cell('r1', 'price').style.color, 'rgb(0, 128, 0)', 'member cell style');
    assert.equal(f.cell('r1', 'name').style.color, '');
    assert.equal(state.getItem('headerStyleSummary'), 'background: rgb(0, 0, 255)');
    assert.equal(state.getItem('cellsStyleSummary'), 'color: rgb(0, 128, 0)');
    await f.click(root, 'add');
    const draft = state.getItem('newColumnset');
    draft.setItem('code', 'extra'); draft.setItem('name', 'Extra');
    configurator.addColumnset();
    assert.equal(editor.columnset('extra').getAttr('name'), 'Extra');
    assert.equal(state.getItem('columnsetValues'), 'money:Amounts,extra:Extra');
});

test('copy structure, save view hook and reopening keep the state', async t => {
    const f = await mount(t);
    const {configurator, root, state} = await f.open();
    assert.equal(f.find(root, 'save', 'menuline'), null, 'Save view requires saveViewMethod');
    const copied = [];
    t.mock.method(f.app.utl.inout, 'copyText', async text => { copied.push(text); });
    await f.click(root, 'copy');
    assert.equal(copied.length, 1);
    const struct = fromTytx(copied[0]);
    assert.deepEqual(struct.getItem('view_0.rows_0').getNodes().map(node => node.getAttr('field')), ['name', 'quantity', 'price']);
    await select(f, root, 'cell_name');
    state.setItem('open', false);
    await f.settle();
    assert.equal(f.app.dom.getDomNode(root).opened, false);
    await f.click(f.source, 'configurator');
    assert.equal(f.element.configurator, configurator);
    assert.equal(state.getItem('open'), true);
    assert.equal(state.getItem('selected'), 'cell_name', 'reopening keeps the state');
});

test('saveViewMethod: Save view calls the page Logic with the live struct', async t => {
    const saved = [];
    class Logic { saveView(node, {struct}) { saved.push([node, struct]); } }
    const f = await mount(t, {tools:{configurator:true, saveViewMethod:'saveView'}, logic:Logic});
    const {root, editor} = await f.open();
    assert.equal(f.gridNode.getAttr('saveViewMethod'), 'saveView', 'frameGrid routes saveViewMethod to the grid');
    await f.click(root, 'save');
    assert.deepEqual(f.errors, []);
    assert.equal(saved.length, 1);
    assert.equal(saved[0][0], f.gridNode);
    assert.equal(saved[0][1], editor.struct);
});

test('GridStructEditor keeps one struct: order, visibility and validation', () => {
    const data = new Bag();
    const struct = new Bag();
    struct.setItem('view_0', new Bag(), {tag:'view'});
    struct.getItem('view_0').setItem('rows_0', new Bag(), {tag:'rows'});
    struct.setItem('info', new Bag());
    struct.getItem('info').setItem('columnsets', new Bag());
    const cells = struct.getItem('view_0.rows_0');
    cells.setItem('cell_a', null, {tag:'cell', field:'a', dtype:'L'});
    cells.setItem('cell_b', null, {tag:'cell', field:'b', dtype:'L', align:'end'});
    data.setItem('s', struct);
    const editor = new GridStructEditor(data, 's');
    editor.order(['cell_b', 'cell_a']);
    assert.deepEqual(cells.getNodes().map(node => node.label), ['cell_b', 'cell_a']);
    assert.throws(() => editor.order(['cell_b']), /every column once/);
    editor.setVisible('a');
    assert.equal(editor.visibleFields(), 'a');
    editor.update('cell_b', {name:'B', format:''});
    assert.deepEqual(cells.getNode('cell_b').getAttr(), {tag:'cell', field:'b', dtype:'L', align:'end', hidden:true, name:'B'});
    assert.throws(() => editor.addColumn({field:'c d', formula:'a'}), /simple field identifier/);
    assert.throws(() => editor.addColumn({field:'c', dtype:'X', formula:'a'}), /Unsupported grid dtype/);
    assert.equal(cells.getNode('cell_c'), null, 'an invalid column is not kept');
    editor.setVisible('');
    assert.match(editor.error().message, /at least one column/);
});
