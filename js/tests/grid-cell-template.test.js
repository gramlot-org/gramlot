import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import grid from '../src/components/grid.js';
import {gridStyles} from '../src/components/grid-styles.js';
import {gridListStyles} from '../src/components/grid-list-styles.js';
import {layoutWindow} from './helpers/layout-window.js';

const MODES = ['values', 'attributes'];
const tick = () => new Promise(resolve => setTimeout(resolve, 0));
/** A pointer to a field of the row, in the given row representation. */
const at = (mode, field) => mode === 'values' ? `^.${field}` : `^.?${field}`;
const person = i => ({name:`Name ${i}`, handle:`@user${i}`, seats:i + 1});

function personTemplate(column, mode) {
    const cell = column.cellTemplate({fields:'handle'});
    cell.strong(at(mode, 'name'), {class_:'person-name'});
    cell.span(at(mode, 'handle'), {class_:'person-handle'});
    cell.button('Open', {class_:'person-open', action:`this.SET('page.opened', (this.GET('page.opened') || 0) + 1)`});
}

async function fixture(t, {mode = 'values', count = 3, attrs = {}, nameColumn = {}, template = personTemplate} = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const layout = layoutWindow(window), failures = [];
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    window.addEventListener('error', event => failures.push(event.error));
    const app = new Gramlot({document:window.document, transport:false, collections:[inputs, grid], locale:'en-GB'});
    const addRow = (rows, i, record = person(i)) => rows.setItem(`r${i}`, mode === 'values' ? new Bag(record) : null, mode === 'values' ? {} : record);
    const rows = new Bag();
    for (let i = 0; i < count; i++) addRow(rows, i);
    app.data.setItem('page', new Bag({rows, variant:null}));
    const builder = new GramlotBuilder(null, {collections:[inputs, grid]});
    const pane = builder.root.div({node_label:'pane', datapath:'page'});
    const struct = pane.grid({node_label:'grid', id:'grid', storepath:'.rows', rowMode:mode, variant:'^.variant', ...attrs}).struct();
    template(struct.column({field:'name', name:'Person', ...nameColumn}), mode);
    struct.column({field:'seats', name:'Seats', dtype:'L'});
    app.src.startSource(builder.toTytx()); await tick(); layout.flush();
    const host = window.document.getElementById('grid'), source = app.src.source.getNode('main.pane.grid');
    const body = host.shadowRoot.querySelector('.body-viewport');
    Object.defineProperty(body, "scrollHeight", {get:() => source._internal.gridRowLayout.totalHeight});
    Object.defineProperty(body, 'clientHeight', {value:320}); layout.flush(); await tick();
    t.after(() => { app.dispose(); window.close(); assert.deepEqual(failures, []); });
    const settle = async () => { await tick(); layout.flush(); await tick(); };
    const cell = (row, field = 'name') => host.shadowRoot.querySelector(`tr[data-row="${row}"] td[data-field="${field}"]`);
    /** The light DOM instance that the slot of a cell projects. */
    const instance = row => {
        const slot = cell(row)?.querySelector('slot.cell-template');
        return slot ? [...host.children].find(child => child.slot === slot.name) ?? null : null;
    };
    const part = (row, name) => instance(row).querySelector(`.person-${name}`);
    const set = (row, field, value) => {
        const current = app.data.getItem('page.rows');
        if (mode === 'values') current.setItem(`${row}.${field}`, value);
        else current.getNode(row).setAttr({[field]:value});
    };
    const scroll = async index => {
        body.scrollTop = source._internal.gridRowLayout.offset(index);
        body.dispatchEvent(new window.Event('scroll')); layout.flush(); await settle();
    };
    const click = target => target.dispatchEvent(new window.MouseEvent('click', {bubbles:true, composed:true}));
    const labels = () => [...host.shadowRoot.querySelectorAll('tbody tr[data-row]')].map(tr => tr.dataset.row);
    return {window, app, host, source, rows, layout, settle, cell, instance, part, set, scroll, click, labels, addRow,
        view:source._internal.gridCollectionView,
        instances:() => [...host.children].filter(child => child.slot.startsWith('cell_template_')),
        opened:() => app.data.getItem('page.opened') ?? 0};
}

for (const mode of MODES) {
    test(`${mode}: a template reads several fields and follows a field without a column`, async t => {
        const f = await fixture(t, {mode});
        assert.equal(f.part('r1', 'name').textContent, 'Name 1');
        assert.equal(f.part('r1', 'handle').textContent, '@user1');
        const before = f.instance('r1');
        f.set('r1', 'handle', '@changed'); await f.settle();
        assert.equal(f.part('r1', 'handle').textContent, '@changed');
        assert.equal(f.part('r0', 'handle').textContent, '@user0');
        assert.equal(f.instance('r1'), before, 'an update keeps the instance');
    });

    test(`${mode}: scroll releases the instances and gives each row its own values`, async t => {
        const f = await fixture(t, {mode, count:500});
        const mounted = f.instances().length;
        assert.ok(mounted < 60);
        for (const index of [250, 450, 0, 250]) {
            await f.scroll(index);
            const labels = f.labels();
            assert.ok(labels.includes(`r${index}`));
            assert.equal(f.instances().length, labels.length, 'one instance for each rendered row');
            for (const label of labels) assert.equal(f.part(label, 'handle').textContent, `@user${label.slice(1)}`);
        }
        f.click(f.part('r250', 'open').control); await f.settle();
        assert.equal(f.opened(), 1, 'an action fires once after the cell was mounted again');
    });

    test(`${mode}: sort and filter use the column field and keep the row identity`, async t => {
        const f = await fixture(t, {mode});
        const kept = f.instance('r2');
        f.view.sort('name:d'); await f.settle();
        assert.deepEqual(f.labels(), ['r2', 'r1', 'r0']);
        assert.equal(f.instance('r2'), kept);
        assert.equal(f.part('r2', 'handle').textContent, '@user2');
        f.view.applyColumnFilter('name', ['Name 1']); await f.settle();
        assert.deepEqual(f.labels(), ['r1']);
        assert.equal(f.instances().length, 1);
        f.view.applyColumnFilter('name', null); await f.settle();
        assert.equal(f.part('r2', 'handle').textContent, '@user2');
    });

    test(`${mode}: a replaced rows Bag and a deleted row leave no stale binding`, async t => {
        const f = await fixture(t, {mode});
        const rows = new Bag();
        f.addRow(rows, 1, {name:'Other', handle:'@other', seats:9});
        f.app.data.setItem('page.rows', rows); await f.settle();
        assert.deepEqual(f.labels(), ['r1']);
        assert.equal(f.part('r1', 'handle').textContent, '@other');
        if (mode === 'values') f.rows.setItem('r1.handle', '@stale'); else f.rows.getNode('r1').setAttr({handle:'@stale'});
        await f.settle();
        assert.equal(f.part('r1', 'handle').textContent, '@other');
        rows.popNode('r1'); await f.settle();
        assert.equal(f.instances().length, 0);
    });
}

test('template text selects the row and an action does not', async t => {
    const f = await fixture(t);
    f.click(f.part('r1', 'open').control); await f.settle();
    assert.equal(f.opened(), 1);
    assert.equal(f.host.shadowRoot.querySelector('tr[aria-selected=true]'), null);
    f.click(f.part('r1', 'name')); await f.settle();
    assert.equal(f.host.shadowRoot.querySelector('tr[aria-selected=true]').dataset.row, 'r1');
    assert.equal(f.opened(), 1);
});

test('the editor of a templated column works on its field; a template action does not open it', async t => {
    const f = await fixture(t, {nameColumn:{edit:true}});
    const open = target => target.dispatchEvent(new f.window.MouseEvent('dblclick', {bubbles:true, composed:true}));
    const editor = () => f.host.querySelector('[slot=cell-editor] gramlot-textbox');
    open(f.part('r1', 'open').control); await f.settle();
    assert.equal(editor(), null);
    open(f.part('r1', 'name')); await f.settle();
    assert.equal(editor().control.value, 'Name 1');
    editor().control.value = 'Renamed';
    editor().control.dispatchEvent(new f.window.Event('input', {bubbles:true}));
    editor().control.dispatchEvent(new f.window.Event('change', {bubbles:true})); await f.settle();
    assert.equal(f.rows.getItem('r1.name'), 'Renamed');
    assert.equal(f.part('r1', 'name').textContent, 'Renamed');
});

test('the list variant changes no element, no instance and no selection', async t => {
    const f = await fixture(t);
    f.click(f.part('r1', 'name')); await f.settle();
    const instance = f.instance('r1');
    f.app.data.setItem('page.variant', 'list'); await f.settle();
    assert.equal(f.window.document.getElementById('grid'), f.host);
    assert.equal(f.host.dataset.variant, 'list');
    assert.equal(f.instance('r1'), instance);
    assert.equal(f.host.shadowRoot.querySelector('tr[aria-selected=true]').dataset.row, 'r1');
    f.app.data.setItem('page.variant', null); await f.settle();
    assert.equal(f.host.dataset.variant, undefined);
    assert.equal(f.instance('r1'), instance);
});

test('the list variant sets tokens only and keeps the default grid rules', () => {
    assert.doesNotMatch(gridStyles, /--gramlot-grid-list-/);
    for (const name of ['row-height', 'cell-padding', 'row-border-color', 'header-background', 'header-color', 'header-weight'])
        assert.match(gridListStyles, new RegExp(`--gramlot-grid-${name}: var\\(--gramlot-grid-list-${name},`));
    assert.match(gridListStyles, /border-inline: 0/);
    assert.doesNotMatch(gridListStyles, /selected|hover|focus/);
    assert.doesNotMatch(gridListStyles, /#[0-9a-f]{3,8}\b/i);
});

test('an invalid template is rejected before the grid renders', () => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    const cases = [
        [cell => cell.span('^.handle'), {}, /reads 'handle': declare it in fields/],
        [cell => cell.span('^.name', {id:'one'}), {}, /attribute 'id'/],
        [cell => cell.span('^.name', {nodeId:'one'}), {}, /attribute 'nodeId'/],
        [cell => cell.textbox({value:'^.name', default:'x'}), {}, /attribute 'default'/],
        [() => {}, {}, /requires Source content/],
        [cell => cell.span('^.name'), {fields:'a b'}, /simple field identifiers/],
    ];
    for (const [fill, attrs, message] of cases) {
        const app = new Gramlot({document:window.document, transport:false, collections:[inputs, grid]});
        app.data.setItem('rows', new Bag({r0:new Bag(person(0))}));
        const builder = new GramlotBuilder(null, {collections:[inputs, grid]});
        const column = builder.root.grid({storepath:'rows', rowMode:'values'}).struct().column({field:'name'});
        fill(column.cellTemplate(attrs));
        assert.throws(() => app.src.startSource(builder.toTytx()), message);
        app.dispose();
    }
    window.close();
});
