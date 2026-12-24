import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import layoutComponents from '../src/components/layout.js';
import grid from '../src/components/grid.js';
import {gridColumnPalette} from '../src/components/grid-column-palette.js';
import {layoutWindow} from './helpers/layout-window.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));

async function fixture(t, {hierarchical = false} = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const layout = layoutWindow(window);
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const failures = [];
    window.addEventListener('error', event => { failures.push(event.error); });
    const collections = [inputs, layoutComponents, grid];
    const app = new Gramlot({document:window.document, transport:false, collections, locale:'en-GB'});
    const rows = new Bag();
    rows.setItem('r0', new Bag({code:'A', amount:10, qty:2}));
    rows.setItem('r1', new Bag({code:'B', amount:5, qty:4}));
    app.data.setItem('model', new Bag({rows}));
    const builder = new GramlotBuilder(null, {collections});
    const pane = builder.root.div({node_label:'pane', datapath:'model'});
    const s = pane.grid({node_label:'grid', id:'grid', storepath:'.rows', rowMode:'values'}).struct();
    s.column({field:'code', name:'Code', ...(hierarchical ? {hierarchical:'/'} : {})});
    const numbers = s.colgroup({code:'numbers', name:'Numbers', background:'#eef'});
    numbers.column({field:'amount', name:'Amount', title:'Total amount', dtype:'L', width:'120px', edit:true});
    numbers.column({field:'qty', name:'Quantity', dtype:'L'});
    s.column({field:'total', name:'Total', dtype:'L', formula:'amount * qty', calculated:true, hidden:true});
    app.src.startSource(builder.toTytx()); await tick(); layout.flush();
    t.after(() => { app.dispose(); window.close(); assert.deepEqual(failures, []); });
    const host = window.document.getElementById('grid'), source = app.src.source.getNode('main.pane.grid');
    const struct = () => app.data.getItem(source.getAttr('structpath'));
    const cells = () => struct().getItem('view_0.rows_0');
    return {window, app, host, source, rows, struct, cells, layout, palette:gridColumnPalette(source),
        headers:() => [...host.shadowRoot.querySelectorAll('thead th[data-field]')].map(th => th.dataset.field),
        row:label => host.shadowRoot.querySelector(`tbody tr[data-row="${label}"]`),
        cell:(label, field) => host.shadowRoot.querySelector(`tbody tr[data-row="${label}"] td[data-field="${field}"]`)};
}

const ORIGINAL_TREE = [
    {field:'code', name:'Code', title:null, dtype:null, hidden:false},
    {code:'numbers', name:'Numbers', background:'#eef', color:null, columns:[
        {field:'amount', name:'Amount', title:'Total amount', dtype:'L', hidden:false},
        {field:'qty', name:'Quantity', title:null, dtype:'L', hidden:false}]},
    {field:'total', name:'Total', title:null, dtype:'L', hidden:true},
];
const withHidden = (tree, hidden) => tree.map(entry => entry.columns
    ? {...entry, columns:entry.columns.map(column => ({...column, hidden:hidden.includes(column.field)}))}
    : {...entry, hidden:hidden.includes(entry.field)});

test('the palette keeps captions, dtypes, groups and original order of the real structure', async t => {
    const f = await fixture(t);
    assert.deepEqual(f.palette.tree, ORIGINAL_TREE);
    assert.ok(Object.isFrozen(f.palette.tree) && Object.isFrozen(f.palette.tree[1].columns));
    f.palette.structure.moveColumn('code', 'qty', true); await tick();
    assert.deepEqual(f.headers(), ['amount', 'qty', 'code']);
    assert.deepEqual(f.palette.tree, ORIGINAL_TREE, 'moving displayed columns does not reorder the palette');
});

test('hiding and showing is reversible in the same struct Bag without remounting the grid', async t => {
    const f = await fixture(t);
    const host = f.host, row = f.row('r0'), struct = f.struct(), node = f.cells().getNode('cell_qty');
    const attrs = {...node.getAttr()}, notices = [];
    const release = f.palette.subscribe(() => notices.push(f.palette.tree));
    f.palette.setColumnHidden('qty', true); await tick();
    assert.deepEqual(f.headers(), ['code', 'amount']);
    assert.equal(f.cell('r0', 'qty'), null);
    assert.deepEqual(f.palette.tree, withHidden(ORIGINAL_TREE, ['qty', 'total']));
    assert.equal(notices.length, 1);
    f.palette.setColumnHidden('qty', false); await tick();
    assert.deepEqual(f.headers(), ['code', 'amount', 'qty']);
    assert.equal(f.cell('r0', 'qty').textContent, '2');
    assert.equal(f.window.document.getElementById('grid'), host);
    assert.equal(f.row('r0'), row, 'row elements are kept');
    assert.equal(f.struct(), struct);
    assert.equal(f.cells().getNode('cell_qty'), node);
    assert.deepEqual(node.getAttr(), {...attrs, hidden:false}, 'properties and group membership are kept');
    assert.deepEqual(f.palette.tree, ORIGINAL_TREE);
    f.palette.setColumnHidden('qty', false); await tick();
    assert.deepEqual(f.cells().keys(), ['cell_code', 'cell_amount', 'cell_qty', 'cell_total'], 'showing again never duplicates');
    assert.deepEqual(f.rows.getItem('r0').asDict(), {code:'A', amount:10, qty:2, total:20}, 'row data is untouched');
    release();
});

test('a declared hidden column is offered and shown in place, with its group header', async t => {
    const f = await fixture(t);
    f.palette.setColumnHidden('amount', true); await tick();
    assert.equal(f.host.shadowRoot.querySelector('th[scope=colgroup]').colSpan, 1);
    f.palette.setColumnHidden('total', false); await tick();
    assert.deepEqual(f.headers(), ['code', 'qty', 'total']);
    assert.equal(f.cell('r1', 'total').textContent, '20');
    f.palette.setColumnHidden('amount', false); await tick();
    assert.deepEqual(f.headers(), ['code', 'amount', 'qty', 'total']);
    assert.equal(f.host.shadowRoot.querySelector('th[scope=colgroup]').colSpan, 2);
});

test('the last displayed column, unknown fields and the hierarchical column are refused', async t => {
    const f = await fixture(t);
    f.palette.setColumnHidden('code', true); f.palette.setColumnHidden('amount', true); await tick();
    assert.throws(() => f.palette.setColumnHidden('qty', true), /at least one column visible/);
    assert.throws(() => f.palette.setColumnHidden('missing', true), /Unknown grid palette field/);
    assert.throws(() => f.palette.setColumnHidden('qty', 'yes'), /boolean/);
    await tick();
    assert.deepEqual(f.headers(), ['qty']);
    const h = await fixture(t, {hierarchical:true});
    assert.throws(() => h.palette.setColumnHidden('code', true), /hierarchical/);
});

test('restore writes back the original order, widths and hidden flags through the struct', async t => {
    const f = await fixture(t);
    const row = f.row('r0'), nodes = f.cells().getNodes();
    f.palette.structure.moveColumn('code', 'qty', true);
    f.palette.structure.setColumnWidth('code', 200);
    f.palette.structure.setColumnWidth('amount', 90);
    f.palette.setColumnHidden('qty', true); await tick();
    f.palette.setColumnHidden('total', false); await tick();
    assert.deepEqual(f.headers(), ['amount', 'code', 'total']);
    f.palette.restoreColumns(); await tick();
    assert.deepEqual(f.cells().keys(), ['cell_code', 'cell_amount', 'cell_qty', 'cell_total']);
    assert.deepEqual(f.cells().getNodes().map(node => [node.getAttr('width') ?? null, Boolean(node.getAttr('hidden'))]),
        [[null, false], ['120px', false], [null, false], [null, true]]);
    assert.deepEqual(new Set(f.cells().getNodes()), new Set(nodes), 'cell nodes are moved, not replaced');
    assert.equal(f.cells().getNode('cell_amount').getAttr('columnset'), 'numbers');
    assert.deepEqual(f.headers(), ['code', 'amount', 'qty']);
    assert.equal(f.row('r0'), row);
    assert.deepEqual(f.palette.tree, ORIGINAL_TREE);
});

test('a hidden formula column keeps calculating from row changes', async t => {
    const f = await fixture(t);
    f.palette.setColumnHidden('qty', true); await tick();
    f.rows.setItem('r0.amount', 3); f.rows.setItem('r0.qty', 5); await tick();
    assert.equal(f.rows.getItem('r0.total'), 15);
    f.palette.setColumnHidden('qty', false); await tick();
    assert.equal(f.cell('r0', 'qty').textContent, '5');
});

test('a column holding editing state is not hidden; other columns change around the open editor', async t => {
    const f = await fixture(t);
    f.cell('r0', 'amount').dispatchEvent(new f.window.MouseEvent('dblclick', {bubbles:true})); await tick();
    const editor = f.host.querySelector('[slot=cell-editor] gramlot-number-text-box');
    editor.control.value = '7'; editor.control.dispatchEvent(new f.window.Event('input', {bubbles:true}));
    assert.throws(() => f.palette.setColumnHidden('amount', true), /editing state/);
    f.palette.setColumnHidden('qty', true); await tick();
    assert.deepEqual(f.headers(), ['code', 'amount']);
    assert.equal(f.host.querySelector('[slot=cell-editor] gramlot-number-text-box'), editor, 'the open editor is kept');
    assert.equal(editor.control.value, '7');
    f.palette.restoreColumns(); await tick();
    assert.deepEqual(f.headers(), ['code', 'amount', 'qty']);
    assert.equal(editor.control.value, '7');
});

test('a replaced struct Bag starts a new original; a disconnected grid detaches the palette', async t => {
    const f = await fixture(t);
    const replacement = new Bag();
    replacement.setItem('view_0', new Bag(), {tag:'view'});
    replacement.getItem('view_0').setItem('rows_0', new Bag(), {tag:'rows'});
    replacement.setItem('info', new Bag());
    replacement.getItem('info').setItem('columnsets', new Bag());
    replacement.getItem('view_0.rows_0').setItem('cell_qty', null, {tag:'cell', field:'qty', name:'Qty', dtype:'L'});
    replacement.getItem('view_0.rows_0').setItem('cell_code', null, {tag:'cell', field:'code'});
    f.app.data.setItem(f.source.getAttr('structpath'), replacement); await tick();
    assert.deepEqual(f.palette.tree, [{field:'qty', name:'Qty', title:null, dtype:'L', hidden:false},
        {field:'code', name:'code', title:null, dtype:null, hidden:false}]);
    f.host.remove();
    assert.deepEqual(f.palette.tree, []);
    assert.throws(() => f.palette.restoreColumns(), /requires a displayed grid/);
});
