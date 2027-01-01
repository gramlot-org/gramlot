import {gridText} from '../src/components/grid-messages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JSDOM, VirtualConsole} from 'jsdom';
import {fromTytx} from '@genrojs/tytx';
import {strFromU8, unzipSync} from 'fflate';
import {SourceBag} from '@genrojs/builders';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import grid from '../src/components/grid.js';
import {Page} from '../src/server/page-base.js';
import {exportFileName} from '../src/components/grid-tools.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import {layoutWindow} from './helpers/layout-window.js';

const collections = [inputs, layout, grid];
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

function valueRows(records) {
    const rows = new Bag();
    records.forEach((record, index) => rows.setItem(`r${index + 1}`, new Bag(record)));
    return rows;
}

async function mount(t, {tools, bindStructure=false, customMenu=false, rpc=null, language = null, page = null, editable = true, mode = 'values', hierarchical = null, records = [{name:'Beta', quantity:2, price:3}, {name:'Alpha', quantity:1, price:5}, {name:'Gamma', quantity:4, price:1}]}) {
    const printed = [];
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('jsdomError', error => printed.push(error.message));
    const {window} = new JSDOM('<main id="gramlot-root"></main>', {virtualConsole, url:'https://example.test/?lang=' + (language ?? 'en')});
    const layoutFrames = layoutWindow(window);
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    // jsdom lacks native dialog presentation; browser qualification exercises showModal itself.
    window.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
    window.HTMLDialogElement.prototype.show = function() { this.open = true; };
    window.HTMLDialogElement.prototype.close = function() { this.open = false; };
    const app = new Gramlot({document:window.document, transport:false, collections, sourceLanguage:language ? 'en' : null, locale:'en-US'});
    grid.registerCommands(app);
    if (rpc) t.mock.method(app.rpc,'call',rpc);
    const errors = [];
    t.mock.method(app.src.binding, 'reportError', error => errors.push(error.message));
    t.after(() => { app.dispose(); window.close(); });
    const rows = mode === 'values' ? valueRows(records) : new Bag();
    if (mode === 'attributes') records.forEach((record, index) => rows.setItem(`r${index + 1}`, null, record));
    app.data.setItem('model', new Bag({rows}));
    const builder = new GramlotBuilder(null, {collections, page});
    const frame = builder.root.frameGrid({node_label:'orders', datapath:'model', storepath:'.rows', rowMode:mode, ...tools});
    if (customMenu) frame.grid.menu().menuline({caption:'Only custom',node_label:'own'});
    if (bindStructure) {
        const cells=new Bag();
        cells.setItem('first',null,{tag:'cell',field:'name',name:'Name',dtype:'T'});
        app.data.setItem('model.structure',new Bag({view_0:new Bag({rows_0:cells}),info:new Bag({columnsets:new Bag()})}));
        builder.root.dataBinder({destination_path:'model.structure',server_path:'columns',connection:'invoice'});
    } else {
        const struct = frame.grid.struct();
        struct.column({field:'name', name:'Name', ...(editable ? {edit:true} : {}), ...(hierarchical ? {hierarchical} : {})});
        struct.column({field:'quantity', name:'Qty', dtype:'L', ...(editable ? {edit:true} : {})});
        struct.column({field:'price', name:'Price', dtype:'L'});
        struct.column({field:'total', name:'Total', dtype:'L', formula:'quantity * price', calculated:true, totalize:true});
    }
    app.src.startSource(builder.toTytx());
    await tick(); layoutFrames.flush(); await tick();
    const source = app.src.source.getNode('main.orders');
    const gridNode = source.value.getNode('center').value.getNode('grid');
    const find = (node, label) => {
        if (node.label === label && node.nodeTag === 'menuline') return node;
        for (const child of node.value instanceof SourceBag ? node.value.getNodes() : []) {
            const found = find(child, label);
            if (found) return found;
        }
        return null;
    };
    const click = async (label, modifiers = {}) => {
        app.dom.getDomNode(find(source, label)).control.dispatchEvent(new window.MouseEvent('click', {bubbles:true, composed:true, ...modifiers}));
        await tick(); layoutFrames.flush(); await tick();
    };
    const dialog = () => window.document.querySelector('dialog.gramlot-ask');
    // Set the dialog fields of `values`, then confirm it, or cancel it.
    const answer = async (values = {}, {cancel = false} = {}) => {
        assert.ok(dialog(), 'the dialog is open');
        for (const [name, value] of Object.entries(values)) {
            const control = dialog().querySelector(`[id$="_${name}"]`);
            if (control.type === 'checkbox') control.checked = value;
            else control.value = value;
            for (const type of ['input', 'change']) control.dispatchEvent(new window.Event(type, {bubbles:true}));
        }
        if (cancel) dialog().querySelector('button[type=button]').click();
        else dialog().querySelector('form').dispatchEvent(new window.Event('submit', {bubbles:true, cancelable:true}));
        await tick(); layoutFrames.flush(); await tick();
    };
    const choices = name => [...dialog().querySelector(`[id$="_${name}"]`).options].map(option => [option.value, option.textContent]);
    const saved = [];
    t.mock.method(app.utl.inout, 'saveText', (content, filename, type) => saved.push({content, filename, type}));
    const view = gridNode._internal.gridCollectionView;
    const select = async (...labels) => {
        labels.forEach((label, index) => app.dom.getDomNode(gridNode).shadowRoot.querySelector(`tr[data-row="${label}"]`)
            .dispatchEvent(new window.MouseEvent('click', {bubbles:true, composed:true, ctrlKey:index > 0})));
        await tick();
    };
    return {flush:()=>layoutFrames.flush(), app, window, rows, source, gridNode, view, find, click, dialog, answer, choices, saved, select, errors, printed,
        element:app.dom.getDomNode(gridNode)};
}

/** The grid sorted by name and filtered to quantity 1 and 2: Alpha and Beta are visible, Gamma is not. */
async function filtered(t, options = {}) {
    const f = await mount(t, {tools:{export:true}, ...options});
    f.view.sort('name:a');
    f.view.applyColumnFilter('quantity', [1, 2]);
    await tick();
    return f;
}

async function saveOne(t, f) {
    await t.waitFor(() => assert.ok(f.saved.length > 0 || f.errors.length > 0), {timeout: 5000});
    assert.deepEqual(f.errors, []);
    assert.equal(f.saved.length, 1);
    return f.saved[0];
}

async function exported(t, format, mode = 'values') {
    const f = await filtered(t, {mode});
    await f.click('export');
    await f.answer({format});
    return saveOne(t, f);
}

test('export CSV: visible rows in view order, captions and shown values', async t => {
    assert.deepEqual(await exported(t, 'csv'), {filename:'grid.csv', type:'text/csv',
        content:'Name,Qty,Price,Total\r\nAlpha,1,5,5\r\nBeta,2,3,6\r\n'});
});

test('export JSON: an array of objects keyed by field with raw values', async t => {
    const saved = await exported(t, 'json');
    assert.equal(saved.filename, 'grid.json');
    assert.deepEqual(JSON.parse(saved.content), [{name:'Alpha', quantity:1, price:5, total:5}, {name:'Beta', quantity:2, price:3, total:6}]);
});

for (const mode of ['values', 'attributes']) test(`${mode}: export TYTX and XML round-trip the visible rows shaped like the store`, async t => {
    const tytx = await exported(t, 'tytx', mode);
    assert.equal(tytx.filename, 'grid.tytx');
    const rows = fromTytx(tytx.content);
    assert.deepEqual(rows.getNodes().map(node => node.label), ['r2', 'r1']);
    const read = (bag, label, field) => mode === 'values' ? bag.getItem(`${label}.${field}`) : bag.getNode(label).getAttr(field);
    assert.equal(read(rows, 'r1', 'quantity'), 2, 'typed values');
    const xml = await exported(t, 'xml', mode);
    assert.equal(xml.filename, 'grid.xml');
    assert.match(xml.content, /^<\?xml version='1.0' encoding='UTF-8'\?>/);
    const parsed = Bag.fromXml(xml.content);
    assert.deepEqual(parsed.getNodes().map(node => node.label), ['r2', 'r1']);
    assert.equal(String(read(parsed, 'r2', 'name')), 'Alpha');
    assert.equal(String(read(parsed, 'r1', 'total')), '6');
});

test('export Excel: an XLSX workbook with captions and typed cells, loaded on first use', async t => {
    const saved = await exported(t, 'xlsx');
    assert.equal(saved.filename, 'grid.xlsx');
    assert.equal(saved.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const files = unzipSync(new Uint8Array(await saved.content.arrayBuffer()));
    const text = name => strFromU8(files[name]);
    const sheet = text('xl/worksheets/sheet1.xml');
    const strings = files['xl/sharedStrings.xml'] ? text('xl/sharedStrings.xml') : sheet;
    for (const caption of ['Name', 'Qty', 'Price', 'Total', 'Alpha', 'Beta']) assert.ok(strings.includes(caption), caption);
    assert.ok(!strings.includes('Gamma'), 'filtered rows are not exported');
    assert.match(sheet, /<c r="B2"[^>]*><v>1<\/v><\/c>/, 'numbers are numeric cells');
});

const printedCells = f => [...f.window.document.querySelector('iframe.gramlot-grid-print').contentDocument.querySelectorAll('tr')]
    .map(row => [...row.children].map(cell => cell.textContent));

test('printRows prints the visible rows as a plain table', async t => {
    const f = await mount(t, {tools:{printRows:true}, records:[{name:'A "quoted", name', quantity:1, price:2}]});
    await f.click('printRows');
    assert.deepEqual(f.choices('orientation'), [['V', 'Vertical'], ['H', 'Horizontal']]);
    await f.answer();
    assert.deepEqual(printedCells(f), [['Name', 'Qty', 'Price', 'Total'], ['A "quoted", name', '1', '2', '2']]);
    assert.ok(f.printed.some(message => /print/.test(message)), 'the frame print was requested');
});

test('print dialog: title, orientation and scope', async t => {
    const f = await filtered(t, {tools:{printRows:true}});
    await f.click('printRows');
    await f.answer({print_title:'Orders', orientation:'H', scope:'all'});
    const page = f.window.document.querySelector('iframe.gramlot-grid-print').contentDocument;
    assert.equal(page.querySelector('h1').textContent, 'Orders');
    assert.match(page.querySelector('style').textContent, /@page\{size:landscape\}/);
    assert.deepEqual(printedCells(f).map(row => row[0]), ['Name', 'Alpha', 'Beta', 'Gamma']);
});

test('export dialog: fields, formats of the export switch, scope choices and defaults', async t => {
    const f = await filtered(t, {tools:{export:'csv,json'}});
    await f.click('export');
    const fields = [...f.dialog().querySelectorAll('[id^="ask_"]:is(input, select)')].map(control => control.id.replace(/^ask_[0-9a-f]+_/, ''));
    assert.deepEqual(fields, ['downloadAs', 'format', 'csv_colseparator', 'scope']);
    assert.equal(f.dialog().querySelector('[id$="_downloadAs"]').value, 'grid');
    assert.deepEqual(f.choices('format'), [['csv', 'CSV'], ['json', 'JSON']]);
    assert.deepEqual(f.choices('scope'), [['all', 'All rows'], ['visible', 'Visible rows']], 'no selected rows: no selected choice');
    assert.equal(f.dialog().querySelector('[id$="_scope"]').value, 'visible');
    await f.answer({}, {cancel:true});
    assert.equal(f.dialog(), null);
    assert.deepEqual(f.saved, [], 'a cancelled dialog saves nothing');
    await f.select('r2');
    await f.click('export');
    assert.deepEqual(f.choices('scope'), [['all', 'All rows'], ['visible', 'Visible rows'], ['selected', 'Selected rows']]);
    assert.equal(f.dialog().querySelector('[id$="_scope"]').value, 'selected', 'legacy default: the selection when one exists');
    await f.answer();
    assert.deepEqual(await saveOne(t, f), {filename:'grid.csv', type:'text/csv', content:'Name,Qty,Price,Total\r\nAlpha,1,5,5\r\n'});
});

for (const [scope, names] of [['all', ['Alpha', 'Beta', 'Gamma']], ['visible', ['Alpha', 'Beta']], ['selected', ['Alpha', 'Gamma']]]) {
    test(`export scope ${scope}: the rows of the scope in view order`, async t => {
        const f = await filtered(t);
        if (scope === 'selected') { f.view.applyColumnFilter('quantity', null); await tick(); await f.select('r3', 'r2'); }
        await f.click('export');
        await f.answer({format:'json', scope});
        assert.deepEqual(JSON.parse((await saveOne(t, f)).content).map(row => row.name), names);
    });
}

test('export file name and CSV separator: the name is cleaned as legacy, the extension added once', async t => {
    const f = await filtered(t);
    await f.click('export');
    await f.answer({downloadAs:'Q4 report/v1.2.csv', csv_colseparator:';'});
    assert.deepEqual(await saveOne(t, f), {filename:'Q4_report_v1_2.csv', type:'text/csv',
        content:'Name;Qty;Price;Total\r\nAlpha;1;5;5\r\nBeta;2;3;6\r\n'});
    assert.equal(exportFileName('città', 'json'), 'citt.json', 'ASCII only');
    assert.equal(exportFileName('a'.repeat(80), 'csv'), `${'a'.repeat(64)}.csv`, 'at most 64 characters');
});

test('Shift and ask=false export at once with the defaults (legacy skipOn Shift)', async t => {
    const f = await filtered(t);
    await f.click('export', {shiftKey:true});
    assert.equal(f.dialog(), null);
    assert.equal((await saveOne(t, f)).filename, 'grid.csv');
    f.gridNode.publish('export', {parameters:{ask:false, format:'json', scope:'all'}, modifiers:{}});
    await t.waitFor(() => assert.equal(f.saved.length, 2), {timeout: 5000});
    assert.deepEqual(JSON.parse(f.saved[1].content).map(row => row.name), ['Alpha', 'Beta', 'Gamma']);
});

test('invalid export and print parameters are explicit errors and save nothing', async t => {
    const f = await mount(t, {tools:{export:true, printRows:true}});
    const cases = [
        ['export', {formats:['csv', 'pdf']}, /grid export formats must list formats of csv, json, tytx, xml, xlsx/],
        ['export', {formats:[]}, /grid export formats must list formats/],
        ['export', {ask:false, format:'pdf'}, /grid export format must be one of csv, json, tytx, xml, xlsx/],
        ['export', {ask:false, csv_colseparator:''}, /grid export csv_colseparator requires a text/],
        ['export', {ask:false, scope:'page'}, /grid rows scope must be one of all, visible, selected/],
        ['printRows', {ask:false, orientation:'L'}, /grid print orientation must be H or V/],
    ];
    for (const [topic, parameters, message] of cases) {
        f.errors.length = 0;
        f.gridNode.publish(topic, {parameters, modifiers:{}});
        await t.waitFor(() => assert.ok(f.errors.length > 0), {timeout: 5000});
        assert.match(f.errors[0], message);
    }
    assert.equal(f.dialog(), null);
    assert.deepEqual(f.saved, []);
});

test('hierarchical: the dialog offers closed branches; virtual branch rows are never exported', async t => {
    const records = [{name:'Colors/Surface/Primary', quantity:1, price:1}, {name:'Colors/Surface', quantity:2, price:1}, {name:'Shape/Radius', quantity:3, price:1}];
    const f = await mount(t, {tools:{export:true, printRows:true}, hierarchical:'/', records});
    await f.click('export');
    assert.equal(f.dialog().querySelector('[id$="_closedBranches"]').checked, false);
    await f.answer({format:'json'});
    assert.deepEqual(JSON.parse((await saveOne(t, f)).content), [], 'all branches closed: only virtual rows are on screen');
    await f.click('export');
    await f.answer({format:'json', closedBranches:true});
    await t.waitFor(() => assert.equal(f.saved.length, 2), {timeout: 5000});
    assert.deepEqual(JSON.parse(f.saved[1].content).map(row => row.name), ['Colors/Surface', 'Colors/Surface/Primary', 'Shape/Radius']);
    await f.click('printRows');
    await f.answer({closedBranches:true});
    assert.equal(printedCells(f).length, 4);
});

test('advancedTools toggles the row numbers and lists export and print', async t => {
    const f = await mount(t, {tools:{advancedTools:true, export:true, printRows:true}});
    const menu = f.find(f.source, 'advancedTools').value.getNodes()[0].value.getNodes();
    assert.deepEqual(menu.map(node => node.getAttr('command')), ['grid:lineNumbers', 'grid:export', 'grid:printRows']);
    assert.deepEqual(menu[1].getAttr('parameters'), {formats:['csv', 'json', 'tytx', 'xml', 'xlsx']});
    assert.equal(f.element.shadowRoot.querySelectorAll('tbody th[scope=row]').length, 0);
    await f.click('lineNumbers');
    assert.deepEqual(f.errors, []);
    assert.equal(f.gridNode.getAttr('rowHeaders'), true);
    assert.deepEqual([...f.element.shadowRoot.querySelectorAll('tbody th[scope=row]')].map(cell => cell.textContent), ['1', '2', '3']);
    await f.click('lineNumbers');
    assert.equal(f.element.shadowRoot.querySelectorAll('tbody th[scope=row]').length, 0);
});

test('addrow appends a row with its defaults; formulas, totals and the editing session react', async t => {
    const f = await mount(t, {tools:{addrow:true, addrow_defaults:{name:'New', quantity:3, price:7}, gridsemaphore:true}});
    assert.equal(f.app.data.getItem('model.totalize.total'), 15);
    await f.click('addrow');
    assert.deepEqual(f.errors, []);
    const added = f.rows.getNodes().at(-1);
    assert.match(added.label, /^r_[0-9a-f]{32}$/);
    assert.equal(added.value.getItem('name'), 'New');
    assert.equal(added.value.getItem('total'), 21, 'the formula computes on the new row');
    assert.equal(f.app.data.getItem('model.totalize.total'), 36, 'the total includes the new row');
    const session = f.source.formState;
    assert.equal(f.gridNode.formState, session, 'the grid edits within the frame session');
    const changes = session.registers.getItem('changes').getNodes().map(node => node.value);
    assert.deepEqual(changes.map(change => [change.getItem('path'), change.getItem('existed'), change.getItem('exists')]),
        [[`rows.${added.label}`, false, true]], 'the new row is the only change; formula results and totals are derived');
    const status = f.window.document.querySelector('gramlot-editing-status');
    assert.equal(status.shadowRoot.querySelector('[data-kind=changes] .count').textContent, String(changes.length));
});

test('an edit tool on a grid without editable columns is an explicit error', async t => {
    const f = await mount(t, {tools:{addrow:true}, editable:false});
    assert.ok(f.errors.some(message => /grid tool 'grid:addrow' requires an editable column/.test(message)), f.errors.join('; '));
    const g = await mount(t, {tools:{gridsemaphore:true}, editable:false});
    assert.ok(g.errors.some(message => /grid editing status requires an editable column/.test(message)), g.errors.join('; '));
});

test('frameGrid tool switches are checked during authoring', () => {
    const b = new GramlotBuilder(null, {collections});
    assert.throws(() => b.root.frameGrid({storepath:'rows', rowMode:'values', export:'csv,yes'}), /export format 'yes' is not one of csv, json, tytx, xml, xlsx/);
    assert.throws(() => b.root.frameGrid({storepath:'rows', rowMode:'values', export:1}), /export requires a boolean or a list of formats/);
    const restricted = b.root.frameGrid({storepath:'rows', rowMode:'values', export:'csv,json'});
    assert.deepEqual(restricted.value.getNode('top').value.getNode('bar').value.getNode('export').getAttr('parameters'), {formats:['csv', 'json']});
    assert.throws(() => b.root.frameGrid({storepath:'rows', rowMode:'values', addrow_defaults:{a:1}}), /addrow_defaults requires addrow/);
    assert.throws(() => b.root.frameGrid({storepath:'rows', rowMode:'values', gridsemaphore:true}), /gridsemaphore frameGrid requires its own datapath/);
});

const TOOLS = {node_label:'orders', datapath:'model', storepath:'.rows', rowMode:'values', searchOn:true, export:true, printRows:true,
    advancedTools:true, addrow:true, addrow_defaults:{quantity:1}, gridsemaphore:true};

for (const [kind, options] of [
    ['standard', TOOLS],
    ['preset', {...TOOLS, toolbar:'addrow,duprow,delrow,|,*,searchOn,export,printRows,advancedTools,gridsemaphore',
        addrow_defaults:[['One',{quantity:1}], ['Box',{quantity:12}]]}]
]) test(`Python and JS frameGrid compose the same ${kind} toolbar tools`, () => {
    const root = new URL('../../', import.meta.url).pathname;
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? `${root}.venv/bin/python`, ['-c', `
from gramlot import GramlotBuilder
from importlib.resources import files
import json
b=GramlotBuilder(collections=[json.loads(files('gramlot').joinpath('collections/'+name+'.json').read_text()) for name in ['inputs','layout','grid']])
b.root.frameGrid(**json.loads(${JSON.stringify(JSON.stringify(options))}))
print(b.to_tytx())
`], {encoding:'utf8'}).trim();
    const b = new GramlotBuilder(null, {collections});
    b.root.frameGrid({...options});
    const shape = bag => bag.getNodes().map(node => ({label:node.label, tag:node.nodeTag,
        attrs:node.getAttr(), children:node.staticValue instanceof SourceBag ? shape(node.staticValue) : node.staticValue}));
    assert.deepEqual(shape(fromTytx(wire)), shape(b.source));
});

const changePaths = session => session.registers.getItem('changes').getNodes().map(node => node.value.getItem('path'));

for (const mode of ['values', 'attributes']) test(`${mode}: formula results and totals are derived values, never session changes`, async t => {
    const f = await mount(t, {mode, tools:{gridsemaphore:true}});
    const session = f.source.formState;
    const read = (label, field) => mode === 'values' ? f.rows.getItem(`${label}.${field}`) : f.rows.getNode(label).getAttr(field);
    assert.equal(read('r1', 'total'), 6);
    assert.equal(f.app.data.getItem('model.totalize.total'), 15);
    assert.deepEqual(changePaths(session), [], 'a grid with formulas and totals loads clean');
    assert.equal(session.status.dirty, false);

    if (mode === 'values') f.rows.getItem('r1').setItem('quantity', 5);
    else f.rows.getNode('r1').setAttr({quantity:5});
    await tick(); await tick();
    assert.equal(read('r1', 'total'), 15);
    assert.equal(f.app.data.getItem('model.totalize.total'), 24);
    assert.deepEqual(changePaths(session), [mode === 'values' ? 'rows.r1.quantity' : 'rows.r1'], 'one change on the source field');
    if (mode === 'attributes') {
        assert.deepEqual(Object.keys(session.registers.getItem('changes').getNodes()[0].value.getItem('currentAttributes').asDict()).toSorted(),
            ['name', 'price', 'quantity'], 'derived attributes are not part of the change');
    }

    session.restore();
    await tick(); await tick(); await tick();
    const rows = f.app.data.getItem('model.rows');
    assert.equal(mode === 'values' ? rows.getItem('r1.quantity') : rows.getNode('r1').getAttr('quantity'), 2, 'restore brings back the source value');
    assert.equal(mode === 'values' ? rows.getItem('r1.total') : rows.getNode('r1').getAttr('total'), 6, 'the formula recomputes');
    assert.equal(f.app.data.getItem('model.totalize.total'), 15, 'the total recomputes');
    assert.deepEqual(changePaths(session), []);
    assert.equal(session.status.dirty, false);
});

for (const mode of ['values','attributes']) test(`${mode}: opening presets inserts nothing and choosing adds one row`, async t => {
    const f = await mount(t, {mode, page:new Page(), tools:{toolbar:'addrow,duprow,delrow,*,searchOn',
        addrow_defaults:[['Standard',{name:'One',quantity:1,price:3}], ['Bulk',{name:'Pack',quantity:10,price:2}]]}});
    const size = () => f.rows.getNodes().length;
    await f.click('addrow');
    assert.equal(size(), 3);
    await f.click('preset1');
    assert.equal(size(), 4);
    const last = field => {
        const node = f.rows.getNodes().at(-1);
        return mode === 'values' ? node.value.getItem(field) : node.getAttr(field);
    };
    assert.equal(last('name'), 'Pack');
    assert.equal(last('quantity'), 10);
    assert.equal(last('total'), 20);
    await f.click('addrow');
    await f.click('preset0');
    assert.equal(size(), 5);
    assert.equal(last('name'), 'One');
    assert.deepEqual(f.errors, []);
});

test('Grid rejects malformed presets before constructing the frame', () => {
    const b = new GramlotBuilder(null, {collections});
    for (const bad of [[], [['Missing']], [[' ',{}]], [['Wrong',3]], 'x']) {
        assert.throws(() => b.root.frameGrid({storepath:'rows', rowMode:'values', toolbar:'addrow',
            addrow_defaults:bad}), /addrow_defaults/);
    }
    assert.equal(b.root.getNodes().length, 0);
});

test('Grid slots require a central grid and unambiguous commands', () => {
    const b = new GramlotBuilder(null, {collections, page:new Page()});
    assert.throws(() => b.root.framePane().top.menu({presentation:'bar', slots:'addrow'}), /requires a Grid toolbar/);
    const options = {storepath:'rows', rowMode:'values'};
    assert.throws(() => b.root.frameGrid({...options, toolbar:'addrow,*,addrow'}), /Duplicate/);
    assert.throws(() => b.root.frameGrid({...options, toolbar:'delrow', delrow:'row'}), /row deletion/);
});

for (const options of [{configurable:true}, {toolbar:'*,configurable'}]) {
    test('configurable shows, hides and restores columns ' + JSON.stringify(options), async t => {
        const f = await mount(t, {tools:options, page:new Page()});
        const fields = () => [...f.element.shadowRoot.querySelectorAll('th[data-field]')].map(th => th.dataset.field);
        assert.deepEqual(fields(), ['name','quantity','price','total']);
        await f.click('configurable');
        assert.equal(f.dialog().querySelectorAll('input[type=checkbox]').length, 5);
        await f.answer({column_2:false});
        assert.deepEqual(fields(), ['name','quantity','total']);
        await f.click('configurable');
        await f.answer({column_2:true}, {cancel:true});
        assert.deepEqual(fields(), ['name','quantity','total']);
        await f.click('configurable');
        await f.answer({column_2:true});
        assert.deepEqual(fields(), ['name','quantity','price','total']);
        await f.click('configurable');
        await f.answer({column_0:false, column_1:false, column_2:false, column_3:false});
        assert.equal(fields().length, 4);
        await f.click('configurable');
        await f.answer({column_0:false});
        await f.click('configurable');
        await f.answer({reset:true});
        assert.deepEqual(fields(), ['name','quantity','price','total']);
        assert.deepEqual(f.errors, []);
    });
}

test('configurable refuses a filtered column and leaves the other choices untouched', async t => {
    const f = await mount(t, {tools:{configurable:true}});
    f.view.applyColumnFilter('price', [3]);
    await tick();
    await f.click('configurable');
    await f.answer({column_0:false, column_2:false});
    assert.ok(f.element.shadowRoot.querySelector('th[data-field="name"]'));
    assert.ok(f.element.shadowRoot.querySelector('th[data-field="price"]'));
    assert.deepEqual(f.view.columnFilter('price'), [3]);
    assert.deepEqual(f.errors, []);
});

test('configurable keeps an editable column when row tools require one', async t => {
    const f = await mount(t, {tools:{toolbar:'addrow,*,configurable'}});
    await f.click('configurable');
    await f.answer({column_0:false, column_1:false});
    assert.ok(f.element.shadowRoot.querySelector('th[data-field="name"]'));
    assert.ok(f.element.shadowRoot.querySelector('th[data-field="quantity"]'));
    assert.deepEqual(f.errors, []);
});

test('configuratorPalette updates validated columns immediately',async t=>{
    const f=await mount(t,{tools:{toolbar:'configuratorPalette,configurable'}});
    const path=f.gridNode.getAttr('structpath');
    const original=f.app.data.getItem(path);
    await f.click('configuratorPalette');
    await f.click('edit');
    assert.deepEqual(f.errors,[]);
    const dialog=f.window.document.querySelector('gramlot-floating-pane.gramlot-grid-configurator');
    assert.equal(dialog.parameters.movable,true); assert.equal(dialog.parameters.resizable,true);
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const row=f.app.data.getItem(id+'.rows').getNodes()[0].staticValue;
    row.setItem('name','Product');
    row.setItem('width','oops');
    await tick();
    assert.equal(f.app.data.getItem(path),original);
    assert.match(f.app.data.getItem(id+'.error'),/width/);
    row.setItem('width','15em');
    row.setItem('sort',-1);
    await tick();
    assert.equal(f.app.data.getItem(path+'.view_0.rows_0').getNodes()[0].getAttr('name'),'Product');
    assert.ok(f.app.data.getNode(id));
    assert.equal(f.view.sortedBy,'name:d');
    assert.deepEqual(f.errors,[]);
});

test('configurator rejects invalid formats before sorting or replacing the grid',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    const path=f.gridNode.getAttr('structpath'), original=f.app.data.getItem(path);
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const row=f.app.data.getItem(id+'.rows').getNodes()[1].staticValue;
    row.setItem('sort',1);
    row.setItem('format','0.00;bad');
    await tick();
    assert.equal(f.app.data.getItem(path),original);
    assert.ok(!f.view.sortedBy);
    assert.match(f.app.data.getItem(id+'.error'),/Invalid format for Qty/);
    row.setItem('format','#,###.00');
    await tick();
    assert.equal(f.app.data.getItem(id+'.error'),'');
    assert.equal(f.view.sortedBy,'quantity:a');
    assert.equal(f.app.data.getItem(path+'.view_0.rows_0').getNodes()[1].getAttr('format'),'#,###.00');
    assert.deepEqual(f.errors,[]);
});

test('configurator requests global ordering without sorting the resident window',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true},editable:false});
    f.app.data.setItem('model.window',new Bag({start:0,total:300,revision:1,sortedBy:'name:d'}));
    f.gridNode.setAttr({windowInfo:'^.window',viewport:'^.viewport',sortRequest:'^.sortRequest'});
    await tick();
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const rows=f.app.data.getItem(id+'.rows').getNodes().map(node=>node.staticValue);
    assert.equal(rows[0].getItem('sort'),-1);
    assert.equal(rows[3].getItem('unsortable'),true);
    rows[1].setItem('sort',2);
    await tick();
    assert.equal(f.app.data.getItem('model.sortRequest'),'name:d,quantity:a');
    assert.ok(!f.view.sortedBy);
    assert.deepEqual(f.errors,[]);
});

test('configuratorPalette guards filtered columns',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    f.view.applyColumnFilter('quantity',[1,2]);
    const path=f.gridNode.getAttr('structpath');
    const original=f.app.data.getItem(path);
    await f.click('configuratorPalette');
    await f.click('edit');
    const dialog=f.window.document.querySelector('gramlot-floating-pane.gramlot-grid-configurator');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const rows=f.app.data.getItem(id+'.rows').getNodes();
    rows[1].staticValue.setItem('visible',false);
    await tick();
    assert.match(f.app.data.getItem(id+'.error'),/filter/);
    rows[1].staticValue.setItem('visible',true);
    rows[3].staticValue.setItem('formula','quantity()');
    await tick();
    assert.ok(f.app.data.getItem(id+'.error'));
    await dialog.requestClose();
    await tick();
    assert.equal(f.app.data.getItem(path),original);
    assert.equal(f.app.data.getNode(id),null);
    assert.deepEqual(f.errors,[]);
});

test('configurator palette uses row controls and reserves double click for inline edits',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    await f.click('configuratorPalette');
    await f.click('edit');
    const palette=f.window.document.querySelector('gramlot-floating-pane.gramlot-grid-configurator');
    const grid=palette.querySelector('gramlot-grid');
    const row=grid.shadowRoot.querySelector('tbody tr[data-row]');
    assert.equal(grid.shadowRoot.querySelector('th[data-field=formula] .column-caption').textContent,'Formula');
    const formulas=grid.shadowRoot.querySelectorAll('tbody td[data-field=formula]');
    assert.equal(formulas[0].textContent,'');
    assert.equal(formulas[3].textContent,'quantity * price');
    formulas[0].dispatchEvent(new f.window.MouseEvent('dblclick',{bubbles:true,composed:true}));
    await tick();
    assert.equal(grid.querySelector('gramlot-textbox'),null);
    assert.ok(row.querySelector('button.column-edit'));
    assert.equal(row.querySelector('[data-field=totalize] input').disabled,true);
    const check=row.querySelector('[data-field=visible] input');
    assert.equal(check.checked,true);
    const hidden=()=>f.app.data.getItem(f.gridNode.getAttr('structpath')+'.view_0.rows_0').getNodes()[0].getAttr('hidden');
    check.click();await tick();
    assert.equal(hidden(),true);
    check.click();await tick();
    assert.equal(hidden(),false);
    row.querySelector('[data-field=name]').dispatchEvent(new f.window.MouseEvent('dblclick',{bubbles:true,composed:true}));
    await tick();
    assert.ok(grid.querySelector('gramlot-textbox'));
    assert.equal(palette.querySelector('gramlot-dialog').shell.open,false);
    assert.deepEqual(f.errors,[]);
});

test('configurator mirrors header gestures and applies row order without losing widths',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const path=f.gridNode.getAttr('structpath'), original=f.app.data.getItem(path);
    const palette=f.gridNode._internal.gridColumnPalette;
    const rows=f.app.data.getItem(id+'.rows').getNodes();
    const [first,second]=rows;
    const field=n=>n.staticValue.getItem('field');
    const width=()=>first.staticValue.getItem('width'), initial=width();
    const settle=async()=>{await tick();f.flush();await tick();};
    palette.previewWidth(field(first),'156px');
    await settle();
    assert.equal(width(),'156px');
    assert.equal(f.app.data.getItem(path),original);
    palette.previewWidth(field(first),null);
    assert.equal(width(),initial);
    palette.structure.setColumnWidth(field(first),172);
    await settle();
    assert.equal(width(),'172px');
    palette.structure.moveColumn(field(second),field(first));
    await settle();
    const view=f.app.src.binding.nodeIds.get(id+'_cells')._internal.gridCollectionView;
    assert.equal(view.getRows(false)[0].label,second.label);
    assert.equal(f.app.data.getItem(path),original);
    view.moveRow(first.label,second.label);
    await settle();
    const cells=f.app.data.getItem(path+'.view_0.rows_0').getNodes();
    assert.equal(cells[0].label,first.label);
    assert.equal(cells[0].getAttr('width'),'172px');
    assert.deepEqual(f.errors,[]);
});

test('configurator keeps set choices, cell colors and removal in sync',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const draft=f.app.data.getItem(id), sets=draft.getItem('headers.sets');
    const rows=draft.getItem('rows').getNodes().map(node=>node.staticValue);
    const settle=async()=>{await tick();f.flush();await tick();};
    const columns=()=>f.gridNode._internal.gridColumnPalette.structure.columns;
    sets.setItem('sales',new Bag({code:'sales',name:'Sales',styles_columnset:{color:'#223344',
        background:'#eeeeee'},styles_cells:{color:'#445566',background:'#ffffff'}}));
    await settle();
    assert.equal(draft.getItem('headers.choices'),'sales');
    rows[0].setItem('columnset','sales');
    rows[1].setItem('columnset','sales');
    rows[1].setItem('styles_cells.color','#113355');
    await settle();
    assert.equal(columns()[0].color,'#445566');
    assert.equal(columns()[0].background,'#ffffff');
    assert.equal(columns()[1].color,'#113355');
    sets.popNode('sales');
    await settle();
    assert.equal(draft.getItem('headers.choices'),'');
    assert.equal(rows[0].getItem('columnset'),null);
    assert.equal(columns()[0].color,undefined);
    assert.equal(columns()[1].color,'#113355');
    assert.equal(draft.getItem('error'),'');
    assert.deepEqual(f.errors,[]);
});

for (const language of ['en','it','es','fr','de','ar','zh','pl','pt']) test(`#413 ${language} grid configuration preserves authored headings and field names`, async t => {
    const f = await mount(t, {language, tools:{toolbar:'configuratorPalette,configurable'}});
    await f.click('configuratorPalette');
    await f.click('edit');
    assert.deepEqual(f.errors, []);
    const dialog = f.window.document.querySelector('gramlot-floating-pane.gramlot-grid-configurator');
    const tr = key => gridText(f.window.document,key);
    assert.equal(dialog.parameters.title,tr('Grid configurator'));
    if (language === 'it') {
        assert.equal(dialog.parameters.title,'Configuratore griglia');
        assert.match(dialog.textContent,/Intestazione/);
        assert.equal(tr('Advanced'),'Avanzate');
    }
    assert.ok(dialog.textContent.includes(tr('Heading')));
    assert.ok([...dialog.querySelectorAll('gramlot-tab-container')].some(tabs => tabs.shadowRoot.textContent.includes(tr('Advanced'))));
    const id = f.app.data.keys().find(key => key.startsWith('columns_'));
    const row = f.app.data.getItem(id + '.rows').getNodes()[0].staticValue;
    assert.equal(row.getItem('field'), 'name');
    row.setItem('name', '');
    await tick();
    assert.equal(f.app.data.getItem(id + '.error'), tr('Enter a position and heading for each column.'));
    row.setItem('name', 'Total {#} ::[en]');
    await tick();
    assert.equal(f.app.data.getItem(f.gridNode.getAttr('structpath') + '.view_0.rows_0').getNodes()[0].getAttr('name'), 'Total {#} ::[en]');
});

test('Italian export captions preserve scope codes, format and file content', async t => {
    const f = await filtered(t, {language:'it', tools:{export:'csv,json'}});
    await f.click('export');
    assert.deepEqual(f.choices('scope'), [['all','Tutte le righe'], ['visible','Righe visibili']]);
    assert.deepEqual(f.choices('format'), [['csv','CSV'], ['json','JSON']]);
    assert.match(f.dialog().textContent, /Annulla/);
    await f.answer({scope:'visible', format:'csv'});
    const file = await saveOne(t, f);
    assert.deepEqual(file, await exported(t, 'csv'));
});

for (const mode of ['attributes','values']) test('picker rechecks resident keys at insertion · ' + mode, async t => {
    const f = await mount(t, {mode,records:[],tools:{toolbar:'picker,addrow',picker:'key',
        picker_storepath:'.catalog',picker_identifier:'id',picker_columns:'title,price',
        picker_filter:{columns:['title'],dtype:'T',value:'^A'},picker_mapping:{title:'name',price:'price'},
        picker_defaults:{quantity:2}}});
    const catalog = valueRows([{id:1,title:'Alpha',price:3},{id:2,title:'Amber',price:4},{id:3,title:'Blue',price:7}]);
    f.app.data.setItem('model.catalog',catalog);
    await f.click('picker');
    assert.deepEqual(f.errors,[]);
    const id = f.app.data.getNodes().find(n=>n.label.startsWith('picker_')).label;
    const draft = f.app.data.getItem(id);
    assert.equal(draft.getItem('rows').length,2);
    draft.setItem('checked','r_0,r_1');
    if (mode === 'values') f.rows.setItem('other',new Bag({key:1}));
    else f.rows.setItem('other',null,{key:1});
    const line = f.app.src.source.getItem(id).getNodeByAttr('action','gridPicker.confirm');
    f.app.dom.getDomNode(line).control.click();
    await tick(); f.flush(); await tick();
    assert.deepEqual(f.errors,[]);
    assert.equal(f.rows.length,2);
    const node = f.rows.getNodes()[1];
    const record = mode === 'values' ? node.staticValue.asDict() : node.getAttr();
    assert.equal(record.key,2);
    assert.equal(record.name,'Amber');
    assert.equal(record.quantity,2);
    assert.equal(record.total,8);
    assert.equal(f.app.data.getNode(id),null);
});

test('picker stays open across consecutive drops and closes on confirmation', async t => {
    const f = await mount(t, {mode:'attributes', records:[], tools:{
        toolbar:'picker,addrow', picker:'key', picker_storepath:'.catalog',
        picker_identifier:'id', picker_columns:'title', picker_mapping:{title:'name'}
    }});
    f.app.data.setItem('model.catalog', valueRows([{id:1,title:'Alpha'}, {id:2,title:'Beta'}, {id:3,title:'Gamma'}]));
    await f.click('picker');
    const id = f.app.data.getNodes().find(n => n.label.startsWith('picker_')).label;
    const draft = f.app.data.getItem(id);
    const {group, method} = f.app.src.logicRegistry.resolve('gridPicker.drop', f.gridNode);
    for (const key of [1, 2]) {
        method.call(group, f.gridNode, {dropValues:{picker:[key]}});
        await tick(); f.flush(); await tick();
        assert.equal(f.app.data.getItem(id), draft);
        assert.equal(draft.getItem('rows').length, 3 - key);
        assert.equal(f.rows.length, key);
    }
    draft.setItem('checked', draft.getItem('rows').getNodes()[0].label);
    const confirm = f.app.src.source.getItem(id).getNodeByAttr('action','gridPicker.confirm');
    f.app.dom.getDomNode(confirm).control.click();
    await tick(); f.flush(); await tick();
    assert.equal(f.rows.length, 3);
    assert.ok(!f.app.data.getNode(id));
    assert.deepEqual(f.errors, []);
});

test('viewStore restores defaults across documents without reading or writing local views',async t=>{
    const stores=new Map(), actions=[];
    const mountUser=async (user,language)=>mount(t,{language,tools:{configuratorPalette:true,viewStore:'views'},rpc:async(kind,method,params)=>{
        assert.equal(kind,'data');
        assert.equal(method,'views');
        const {grid,action,name,layout,enabled}=params;
        assert.ok(grid);
        assert.equal('user' in params,false);
        actions.push(action);
        const key=JSON.stringify([user,grid]);
        if (!stores.has(key)) stores.set(key,new Map());
        const views=stores.get(key);
        if (action==='list') return JSON.stringify([...views.values()].map(({name,favorite,default:base})=>({name,favorite,default:base})));
        if (action==='load') return views.get(name).layout;
        if (action==='save') views.set(name,{name,layout});
        else if (action==='delete') views.delete(name);
        else views.get(name)[action]=enabled;
        return true;
    }});
    const f=await mountUser('alice');
    const heading=f=>f.app.data.getItem(f.gridNode.getAttr('structpath')+'.view_0.rows_0').getNodes()[0].getAttr('name');
    await f.click('configuratorPalette');await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    f.app.data.getItem(id+'.rows').getNodes()[0].staticValue.setItem('name','Private');
    await tick();
    for (const action of ['save','favorite','default']) {
        await f.click('configuratorPalette');await f.click(action==='save'?'save':'load');
        await f.answer(action==='save'?{view:'My view'}:{operation:action});
    }
    const second=await mountUser('alice');
    assert.equal(heading(second),'Private');
    const other=await mountUser('bob');
    assert.equal(heading(other),'Name');
    assert.deepEqual(actions,['list','list','save','list','favorite','list','default','list','load','list']);
    for (const lang of ['it','es','fr','de','ar','zh','pl','pt']) {
        const translated=await mountUser('alice',lang);
        assert.equal(heading(translated),'Private');
        assert.deepEqual(translated.errors,[]);
    }
    assert.equal(f.window.localStorage.length,0);
    await second.click('configuratorPalette');await second.click('delete');await second.answer();
    assert.equal(heading(await mountUser('alice')),'Name');
    assert.deepEqual([...f.errors,...second.errors,...other.errors],[]);
});

test('open configurator follows a replaced projection and keeps column edits', async t => {
    const f = await mount(t,{tools:{configuratorPalette:true}});
    await f.click('configuratorPalette');
    await f.click('edit');
    const id = f.app.data.keys().find(key => key.startsWith('columns_'));
    const path = f.gridNode.getAttr('structpath');
    const initial = f.app.data.getItem(path).deepcopy();
    const draft = f.app.data.getItem(id);
    const settle = async () => { await tick(); f.flush(); await tick(); };
    const field = name => draft.getItem('rows').getNodes().find(n=>n.staticValue.getItem('field')===name);
    const price = field('price');
    f.gridNode._internal.gridColumnPalette.structure.moveColumn('quantity','name');
    await settle();
    draft.setItem('headers.sets.sales',new Bag({code:'sales',name:'Sales'}));
    f.app.dom.getDomNode(f.app.src.binding.nodeIds.get(id+'_cells')).selectRow(price.label);
    field('total').staticValue.setItem('formula','quantity * price * 2');
    price.staticValue.setItem('styles_cells.color','#113355');
    price.staticValue.setItem('columnset','sales');
    price.staticValue.setItem('name','Amount');
    price.staticValue.setItem('width','172px');
    await settle();
    assert.equal(draft.getItem('error'),'');
    const incoming = initial.deepcopy();
    incoming.getItem('view_0.rows_0').setItem('province',null,{tag:'cell',field:'province',name:'Province',dtype:'T'});
    f.app.data.setItem(path,incoming);
    await settle();
    assert.equal(draft.getItem('selected'),field('price').label);
    field('price').staticValue.setItem('name','Net amount');
    await settle();
    assert.equal(draft.getItem('error'),'');
    assert.ok(field('province'));
    const cells = f.app.data.getItem(path+'.view_0.rows_0');
    assert.deepEqual(cells.getNodes().map(n=>n.getAttr('field')),['quantity','name','price','total','province']);
    assert.equal(cells.getNode(price.label).getAttr('color'),'#113355');
    assert.equal(cells.getNode(price.label).getAttr('columnset'),'sales');
    assert.equal(f.app.data.getNode(path+'.info.columnsets.sales').getAttr('name'),'Sales');
    assert.equal(cells.getNode(field('total').label).getAttr('formula'),'quantity * price * 2');
    assert.equal(cells.getNode(price.label).getAttr('name'),'Net amount');
    assert.equal(cells.getNode(price.label).getAttr('width'),'172px');
    assert.equal(cells.getNode('province').getAttr('field'),'province');
    assert.deepEqual(f.errors,[]);
});

test('open configurator drops withdrawn fields and does not transfer edits to recycled labels', async t => {
    const f=await mount(t,{tools:{configuratorPalette:true}});
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const path=f.gridNode.getAttr('structpath'), draft=f.app.data.getItem(id);
    const incoming=f.app.data.getItem(path).deepcopy();
    const [,,price,total]=draft.getItem('rows').getNodes();
    const settle=async()=>{await tick();f.flush();await tick();};
    f.app.dom.getDomNode(f.app.src.binding.nodeIds.get(id+'_cells')).selectRow(price.label);
    price.staticValue.setItem('name','Amount');
    await settle();
    const cells=incoming.getItem('view_0.rows_0');
    cells.popNode(total.label);
    cells.popNode(price.label);
    cells.setItem(price.label,null,{tag:'cell',field:'province',name:'Province',dtype:'T'});
    f.app.data.setItem(path,incoming);
    await settle();
    assert.deepEqual(draft.getItem('rows').getNodes().map(n=>n.staticValue.getItem('field')),['name','quantity','province']);
    assert.equal(draft.getItem('selected'),null);
    assert.equal(draft.getItem('rows.'+price.label+'.name'),'Province');
    draft.setItem('rows.'+price.label+'.name','Region');
    await settle();
    assert.equal(draft.getItem('error'),'');
    assert.deepEqual(f.gridNode._internal.gridColumnPalette.structure.columns.map(c=>c.field),['name','quantity','province']);
    assert.deepEqual(f.errors,[]);
});

test('open configurator waits for the group plan before matching recycled measure names', async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    const path=f.gridNode.getAttr('structpath');
    f.gridNode.setAttr({onDrop:'gridFields.group'});
    const settle=async()=>{await tick();f.flush();await tick();};
    function project(fields,revision) {
        const cells=new Bag();
        const plan=fields.map((field,i)=>{
            const alias=i?'m'+(i-1):'d0';
            cells.setItem(alias,null,{tag:'cell',field:alias,name:field,dtype:i?'N':'T'});
            return {field,mode:i?'sum':'break'};
        });
        const incoming=f.app.data.getItem(path).deepcopy();
        incoming.setItem('view_0.rows_0',cells);
        f.app.data.setItem(path,incoming);
        return ()=>f.app.data.setItem('model.state',new Bag({plan:JSON.stringify(plan),revision}));
    }
    project(['customer','net','vat'],1)();
    await settle();
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const draft=f.app.data.getItem(id);
    draft.setItem('rows.m0.name','Amount');
    const editor=f.app.dom.getDomNode(f.app.src.binding.nodeIds.get(id+'_cells'));
    editor.selectRow('m0');
    await settle();
    const publish=project(['customer','vat','net'],2);
    await settle();
    assert.equal(f.app.data.getNode(path+'.view_0.rows_0.m0').getAttr('name'),'vat');
    publish();
    await settle();
    assert.equal(draft.getItem('rows.m0.name'),'vat');
    assert.equal(draft.getItem('rows.m1.name'),'Amount');
    assert.equal(draft.getItem('selected'),'m1');
    assert.equal(editor.shadowRoot.querySelector('tr[aria-selected=true]')?.dataset.row,'m1');
    assert.deepEqual(f.errors,[]);
});

test('open configurator keeps only rules and local formulas with available operands', async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true}});
    await f.click('configuratorPalette');
    await f.click('edit');
    const id=f.app.data.keys().find(key=>key.startsWith('columns_'));
    const path=f.gridNode.getAttr('structpath'), draft=f.app.data.getItem(id);
    const incoming=f.app.data.getItem(path).deepcopy();
    const [,,price,total]=draft.getItem('rows').getNodes();
    const settle=async()=>{await tick();f.flush();await tick();};
    const rules=price.staticValue.getItem('ranges');
    for (const [code,condition] of [['low','value<1000'],['other','quantity>0']])
        rules.setItem(code,new Bag({code,condition,styles_cells:{color:'red'}}));
    for (const [field,formula] of [['net','price * 2'],['gross','net + quantity']]) {
        const row=total.staticValue.deepcopy();
        row.setItem('field',field);
        row.setItem('formula',formula);
        draft.getItem('rows').setItem('calc_'+field,row);
    }
    await settle();
    assert.equal(draft.getItem('error'),'');
    const cells=incoming.getItem('view_0.rows_0');
    cells.popNode(total.label);
    cells.popNode(cells.getNodes()[1].label);
    f.app.data.setItem(path,incoming);
    await settle();
    assert.equal(draft.getItem('error'),'');
    assert.deepEqual(f.gridNode._internal.gridColumnPalette.structure.fields,['name','price','net']);
    const kept=draft.getItem('rows.'+price.label+'.ranges').getNodes();
    assert.deepEqual(kept.map(n=>n.staticValue.getItem('condition')),['value<1000']);
    assert.deepEqual(f.errors,[]);
});

test('standard grid menu follows the target and preserves toolbar export restrictions', async t => {
    const f = await mount(t, {tools:{configuratorPalette:true,export:'csv,json', searchOn:true},editable:false});
    const line = code => f.find(f.gridNode, 'context_' + code);
    const open = tag => {
        const cell = f.element.shadowRoot.querySelector(tag + '[data-field]');
        cell.dispatchEvent(new f.window.MouseEvent('contextmenu', {bubbles:true, composed:true, cancelable:true}));
    };
    open('th');
    assert.equal(line('copyCell').getAttr('disabled'),true);
    assert.equal(line('copyRows').getAttr('disabled'),true);
    assert.equal(line('pasteRows').getAttr('hidden'),true);
    assert.equal(line('search'),null);
    assert.equal(line('configuratorPalette').getAttr('command'),'grid:configuratorPalette');
    assert.deepEqual(line('export').getAttr('parameters').formats,['csv','json']);
    await f.click('context_lineNumbers');
    await f.select('r1');
    open('td');
    assert.equal(line('lineNumbers').getAttr('checked'),true);
    assert.equal(line('copyCell').getAttr('disabled'),false);
    assert.equal(line('copyRows').getAttr('disabled'),false);
    assert.deepEqual(f.errors,[]);
});

for (const mode of ['attributes','values']) test('grid clipboard preserves types and pastes only editable fields · '+mode, async t => {
    const f = await mount(t,{mode,tools:{addrow:true},records:[{name:'Zero',quantity:0,price:8}]});
    let text;
    Object.defineProperty(f.window.navigator,'clipboard',{value:{writeText(value){text=value;},readText(){return text;}}});
    await f.select('r1');
    await f.click('context_copyRows');
    await f.click('context_pasteRows');
    await t.waitFor(()=>assert.equal(f.rows.getNodes().length,2),{timeout:1000});
    const row=f.rows.getNodes()[1];
    const record=mode==='attributes'?row.getAttr():row.staticValue.asDict();
    assert.equal(record.quantity,0);
    assert.equal(record.name,'Zero');
    assert.equal(record.price,undefined);
    assert.deepEqual(f.errors,[]);
});

test('explicit grid menu replaces the standard popup', async t => {
    const f = await mount(t,{tools:{},customMenu:true});
    assert.ok(f.find(f.gridNode,'own'));
    assert.equal(f.find(f.gridNode,'context_lineNumbers'),null);
});

test('header drops hide only outside the grid and the menu restores the same declared field', async t => {
    const f = await mount(t, {tools:{},editable:false});
    const {window, element, gridNode} = f;
    const palette = gridNode._internal.gridColumnPalette;
    const fields = () => palette.structure.columns.map(c => c.field);
    const head = field => element.shadowRoot.querySelector('th[data-field="'+field+'"]');
    const transfer = {setData() {}};
    function drag(type, target) {
        const event = new window.MouseEvent(type, {bubbles:true, composed:true, cancelable:true});
        Object.defineProperty(event, 'dataTransfer', {value:transfer});
        target.dispatchEvent(event);
        return event.defaultPrevented;
    }
    const original = palette.structure.columnLayout();
    drag('dragstart', head('quantity'));
    drag('dragover', window.document.body);
    drag('dragend', head('quantity'));
    drag('drop', window.document.body);
    drag('dragstart', head('quantity'));
    drag('drop', element.shadowRoot.querySelector('td[data-field]'));
    drag('dragend', head('quantity'));
    await tick();
    assert.deepEqual(palette.structure.columnLayout(), original);
    drag('dragstart', head('quantity'));
    assert.equal(drag('drop', window.document.body), true);
    await tick(); await tick();
    assert.deepEqual(fields(), ['name','price','total']);
    assert.equal(palette.structure.columnLayout()[1].hidden,true);
    drag('contextmenu', head('name'));
    assert.equal(f.find(gridNode,'show_0').getAttr('caption'),'Qty');
    await f.click('show_0');
    assert.deepEqual(palette.structure.columnLayout(), original);
    palette.setColumnHidden('price',true); await tick();
    drag('contextmenu', head('name'));
    const line = f.app.dom.getDomNode(f.find(gridNode,'show_0'));
    drag('dragstart', line);
    drag('drop', head('name'));
    await tick();
    assert.deepEqual(fields(), ['price','name','quantity','total']);
    head('price').dispatchEvent(new window.KeyboardEvent('keydown', {bubbles:true,altKey:true,key:'ArrowRight'}));
    await tick();
    assert.deepEqual(fields(), ['name','price','quantity','total']);
    assert.deepEqual(f.errors, []);
});

test('viewStore denial at startup and logout during Save never use browser views',async t=>{
    let authorized=false;
    const actions=[];
    const f=await mount(t,{tools:{configuratorPalette:true,viewStore:'views'},rpc:async(kind,method,params)=>{
        actions.push(params.action);
        assert.equal('user' in params || 'page' in params,false);
        if (!authorized) throw new Error('View access denied');
        return '[]';
    }});
    assert.deepEqual(f.errors,['View access denied']);
    const storage=f.window.Storage.prototype;
    const read=t.mock.method(storage,'getItem');
    const write=t.mock.method(storage,'setItem');
    authorized=true;
    await f.click('configuratorPalette');await f.click('save');
    authorized=false;
    await f.answer({view:'Private'});
    await f.click('configuratorPalette');await f.click('load');
    assert.deepEqual(actions,['list','list','save','list']);
    assert.deepEqual(f.errors,Array(3).fill('View access denied'));
    assert.equal(f.dialog(),null);
    assert.equal(read.mock.callCount(),0);
    assert.equal(write.mock.callCount(),0);
});

test('missing source columns reject a saved default without partially applying its layout',async t=>{
    const f=await mount(t,{tools:{configuratorPalette:true,viewStore:'views'},rpc:async(kind,method,{action})=>
        action==='list' ? JSON.stringify([{name:'Old',default:true}]) :
            JSON.stringify({sets:[],cells:[{field:'name',name:'Old heading',position:1,visible:true},
                {field:'retired',name:'Retired',position:2,visible:true}]})});
    assert.deepEqual(f.errors,['Missing source column: retired']);
    const model=f.gridNode._internal.gridColumnPalette.structure;
    assert.deepEqual(model.fields,['name','quantity','price','total']);
    assert.equal(model.columns[0].name,'Name');
    assert.equal(f.window.localStorage.length,0);
});

test('viewStore waits for the bound structure before requesting the initial layout',async t=>{
    const actions=[];
    const f=await mount(t,{tools:{structpath:'.structure',configuratorPalette:true,viewStore:'views'},bindStructure:true,
        rpc:async(kind,method,{action})=>{actions.push(action);return '[]';}});
    assert.deepEqual(actions,[]);
    const [binder]=f.app.rpc.connection('invoice').binders.values();
    const snapshot=f.app.data.getItem(binder.clientPath).deepcopy();
    binder.apply({op:'snapshot',exists:true,value:snapshot});
    await tick();
    assert.deepEqual(actions,['list']);
    binder.apply({op:'snapshot',exists:true,value:snapshot.deepcopy()});
    await tick();
    assert.deepEqual(actions,['list']);
    assert.deepEqual(f.errors,[]);
});
