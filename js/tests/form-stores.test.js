// PORT-0031 form stores: Item memory, Collection memory and the document handler over a stub page RPC.
import test from 'node:test';
import {sourceBagFromTytx} from '@genrojs/builders';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder, ItemFormStore, CollectionFormStore} from '../src/index.js';
import {NEWRECORD, NORECORD, LOADITEM, FormStoreLogic} from '../src/form-store.js';
import inputs from '../src/components/inputs.js';
import grid from '../src/components/grid.js';
import {layoutWindow} from './helpers/layout-window.js';

const tick = () => new Promise(resolve => setTimeout(resolve, 0));
const deferred = () => { let resolve, reject; const promise = new Promise((ok, ko) => { resolve = ok; reject = ko; }); return {promise, resolve, reject}; };

/** A page with the form root `frm` (record pane `record`, form=true) and, optionally, the grid `g1` at `list.rows`. */
async function fixture(t, {rows = null, rowMode = 'values'} = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const layout = layoutWindow(window);
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const app = new Gramlot({document:window.document, transport:false, collections:[inputs, grid], locale:'en-GB'});
    app.data.setItem('frm', new Bag({record:new Bag(), controller:new Bag(), pkey:null}));
    if (rows) app.data.setItem('list', new Bag({rows}));
    const builder = new GramlotBuilder(null, {collections:[inputs, grid]});
    const root = builder.root.div({node_label:'frm', nodeId:'frm', datapath:'frm'});
    root.div({node_label:'record', childname:'record', form:true, datapath:'.record'}).textbox({id:'name', value:'^.name'});
    if (rows) {
        const g = builder.root.div({node_label:'list', datapath:'list'})
            .grid({node_label:'grid', id:'grid', nodeId:'g1', storepath:'.rows', rowMode});
        g.struct().column({field:'name'});
    }
    app.src.startSource(builder.toTytx()); await tick(); layout.flush(); await tick();
    const calls = [];
    const answers = {};
    app.rpc.call = (kind, method, params) => {
        calls.push({kind, method, params});
        const answer = answers[method];
        if (!answer) throw new Error(`unexpected rpc ${method}`);
        return Promise.resolve().then(() => answer(params));
    };
    const stores = [];
    t.after(() => { for (const store of stores) store.dispose(); app.dispose(); window.close(); });
    const formRoot = app.src.source.getNode('main.frm');
    const make = (StoreClass, options) => { const store = new StoreClass(app, formRoot, options); stores.push(store); return store; };
    const ctrl = path => app.data.getItem(`frm.controller.${path}`);
    return {app, formRoot, make, calls, answers, ctrl, record:() => app.data.getItem('frm.record')};
}

// ---------- Item memory ----------

test('Item memory loads a copy of the location and saves the changes back', async t => {
    const f = await fixture(t);
    f.app.data.setItem('source.item', new Bag({name:'Ada', city:'Rome'}), {caption:'Ada'});
    const store = f.make(ItemFormStore, {handler:'memory', locationpath:'source.item'});
    assert.equal(await store.load(), true);
    assert.equal(store.getCurrentPkey(), LOADITEM);
    assert.equal(f.record().getItem('name'), 'Ada');
    assert.notEqual(f.record(), f.app.data.getItem('source.item'));
    assert.equal(f.ctrl('caption'), 'Ada');
    assert.equal(f.ctrl('open'), true);
    assert.equal(await store.save(), false);
    assert.equal(f.ctrl('save_failed'), 'nochange');
    f.app.data.setItem('frm.record.name', 'Bea'); await tick();
    assert.equal(f.app.data.getItem('source.item.name'), 'Ada');
    assert.equal(store.session.status.dirty, true);
    assert.equal(await store.save(), true);
    assert.equal(f.app.data.getItem('source.item.name'), 'Bea');
    assert.equal(f.app.data.getItem('source.item.city'), 'Rome');
    assert.equal(store.session.status.dirty, false);
    assert.equal(f.ctrl('save_failed'), null);
});

test('Item memory: a dirty form refuses another key until the changes are discarded', async t => {
    const f = await fixture(t);
    f.app.data.setItem('source.item', new Bag({name:'Ada'}));
    const store = f.make(ItemFormStore, {handler:'memory', locationpath:'source.item'});
    await store.load();
    f.app.data.setItem('frm.record.name', 'Bea'); await tick();
    assert.equal(await store.norecord(), false);
    assert.equal(f.ctrl('pendingChanges'), NORECORD);
    assert.equal(f.record().getItem('name'), 'Bea');
    assert.equal(await store.dismiss(), false);
    assert.equal(f.ctrl('pendingChanges'), '*dismiss*');
    assert.equal(await store.discardChanges(), true);
    assert.equal(store.getCurrentPkey(), null);
    assert.equal(f.ctrl('open'), false);
    assert.equal(f.ctrl('pendingChanges'), null);
    assert.equal(f.app.data.getItem('source.item.name'), 'Ada');
});

test('Item memory: a protected record refuses save and keeps the location', async t => {
    const f = await fixture(t);
    f.app.data.setItem('source.item', new Bag({name:'Ada'}), {_protect_write:true, _protect_delete:true});
    const store = f.make(ItemFormStore, {handler:'memory', locationpath:'source.item'});
    await store.load();
    assert.equal(f.ctrl('protect_write'), true);
    assert.equal(f.ctrl('protect_delete'), true);
    f.app.data.setItem('frm.record.name', 'Bea'); await tick();
    assert.equal(await store.save(), false);
    assert.equal(f.ctrl('save_failed'), 'protected');
    assert.equal(f.app.data.getItem('source.item.name'), 'Ada');
    assert.equal(await store.deleteItem(), false);
    assert.equal(f.app.data.getItem('source.item.name'), 'Ada');
});

test('Item memory: an empty location loads an empty record', async t => {
    const f = await fixture(t);
    const store = f.make(ItemFormStore, {handler:'memory', locationpath:'source.item'});
    assert.equal(await store.load(), true);
    assert.equal(f.record().length, 0);
    f.app.data.setItem('frm.record.name', 'New'); await tick();
    assert.equal(await store.save(), true);
    assert.equal(f.app.data.getItem('source.item.name'), 'New');
});

// ---------- Collection memory ----------

const memoryRows = () => {
    const rows = new Bag();
    rows.setItem('r0', new Bag({name:'Ada'}));
    rows.setItem('r1', new Bag({name:'Bea'}), {caption:'Bea'});
    rows.setItem('r2', new Bag({name:'Cleo'}), {_protect_write:true, _protect_delete:true});
    return rows;
};

test('Collection memory loads a row by label, navigates in view order and saves into the row', async t => {
    const f = await fixture(t, {rows:memoryRows()});
    const store = f.make(CollectionFormStore, {handler:'memory', parentStore:'g1', identifier:'nodelabel'});
    assert.equal(await store.goToRecord('r0'), true);
    assert.equal(f.record().getItem('name'), 'Ada');
    assert.equal(f.ctrl('navigation.first'), true);
    assert.equal(f.ctrl('navigation.last'), false);
    assert.equal(await store.navigationEvent('next'), true);
    assert.equal(store.getCurrentPkey(), 'r1');
    assert.equal(f.ctrl('caption'), 'Bea');
    assert.equal(await store.navigationEvent('last'), true);
    assert.equal(store.getCurrentPkey(), 'r2');
    assert.equal(f.ctrl('navigation.last'), true);
    assert.equal(await store.navigationEvent('next'), false);
    await store.goToRecord('r1');
    f.app.data.setItem('frm.record.name', 'Bianca'); await tick();
    assert.equal(f.app.data.getItem('list.rows.r1.name'), 'Bea');
    assert.equal(await store.save(), true);
    assert.equal(f.app.data.getItem('list.rows.r1.name'), 'Bianca');
    assert.equal(store.getCurrentPkey(), 'r1');
    assert.equal(store.session.status.dirty, false);
});

test('Collection memory: a new record becomes the row r_<count>; delete removes the row and dismisses', async t => {
    const f = await fixture(t, {rows:memoryRows()});
    const store = f.make(CollectionFormStore, {handler:'memory', parentStore:'g1', identifier:'nodelabel'});
    assert.equal(await store.newrecord(), true);
    assert.equal(f.ctrl('is_newrecord'), true);
    assert.equal(f.ctrl('protect_delete'), true);
    assert.equal(await store.deleteItem(), false);
    f.app.data.setItem('frm.record.name', 'Dora'); await tick();
    assert.equal(await store.save(), true);
    assert.equal(store.getCurrentPkey(), 'r_3');
    assert.equal(f.app.data.getItem('list.rows.r_3.name'), 'Dora');
    assert.equal(f.ctrl('is_newrecord'), false);
    await store.goToRecord('r0');
    assert.equal(await store.deleteItem(), true);
    assert.equal(f.app.data.getNode('list.rows.r0'), null);
    assert.equal(store.getCurrentPkey(), null);
    assert.equal(f.ctrl('open'), false);
});

test('Collection memory: inserting after a delete takes the next free label and keeps the existing rows', async t => {
    const rows = new Bag();
    for (const [label, name] of [['r_0', 'Ada'], ['r_1', 'Bea'], ['r_2', 'Cleo']]) rows.setItem(label, new Bag({name}));
    const f = await fixture(t, {rows});
    const store = f.make(CollectionFormStore, {handler:'memory', parentStore:'g1', identifier:'nodelabel'});
    const stored = () => f.app.data.getItem('list.rows').getNodes().map(row => [row.label, row.staticValue.getItem('name')]);
    const remove = async key => {
        assert.equal(await store.goToRecord(key), true);
        assert.equal(await store.deleteItem(), true);
    };
    const insert = async name => {
        assert.equal(await store.newrecord(), true);
        f.app.data.setItem('frm.record.name', name); await tick();
        assert.equal(await store.save(), true);
        assert.equal(f.ctrl('error'), null);
        return store.getCurrentPkey();
    };
    // Two rows left: r_2 is taken.
    await remove('r_0');
    assert.equal(await insert('Dora'), 'r_3');
    assert.deepEqual(stored(), [['r_1', 'Bea'], ['r_2', 'Cleo'], ['r_3', 'Dora']]);
    // Two rows left again: r_2 and r_3 are both taken.
    await remove('r_1');
    assert.equal(await insert('Eva'), 'r_4');
    assert.deepEqual(stored(), [['r_2', 'Cleo'], ['r_3', 'Dora'], ['r_4', 'Eva']]);
});

test('Collection memory: protected rows refuse save and delete; a missing row is a load error', async t => {
    const f = await fixture(t, {rows:memoryRows()});
    const store = f.make(CollectionFormStore, {handler:'memory', parentStore:'g1', identifier:'nodelabel'});
    await store.goToRecord('r2');
    assert.equal(f.ctrl('protect_write'), true);
    assert.equal(f.ctrl('protect_delete'), true);
    f.app.data.setItem('frm.record.name', 'Clara'); await tick();
    assert.equal(await store.save(), false);
    assert.equal(f.ctrl('save_failed'), 'protected');
    assert.equal(await store.deleteItem(), false);
    assert.equal(f.app.data.getItem('list.rows.r2.name'), 'Cleo');
    assert.equal(await store.load({destPkey:'missing', discardChanges:true}), false);
    assert.equal(f.ctrl('loading'), false);
    assert.match(f.ctrl('error'), /Missing data for missing/);
});

// ---------- document ----------

const documentRows = () => {
    const rows = new Bag();
    rows.setItem('r_0', null, {_pkey:'docs/a.xml', file_name:'a.xml', caption:'A'});
    rows.setItem('r_1', null, {_pkey:'docs/b.xml', file_name:'b.xml'});
    return rows;
};
const siteDocument = (content, revision, writable = true) => new Bag({content, revision, writable});

test('document: getSiteDocument content is the record; save and delete carry the current revision', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    f.answers.getSiteDocument = ({path}) => siteDocument(new Bag({title:`Title ${path}`}), 'rev-1');
    f.answers.saveSiteDocument = ({path}) => ({path, savedPkey:path, revision:'rev-2'});
    f.answers.deleteFileRows = () => null;
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    assert.equal(await store.goToRecord('docs/a.xml'), true);
    assert.deepEqual(f.calls.map(call => [call.method, call.params.path]), [['getSiteDocument', 'docs/a.xml']]);
    assert.equal(f.record().getItem('title'), 'Title docs/a.xml');
    assert.equal(f.ctrl('caption'), 'A');
    assert.equal(f.ctrl('protect_write'), false);
    f.app.data.setItem('frm.record.title', 'Changed'); await tick();
    assert.equal(await store.save(), true);
    const save = f.calls.at(-1);
    assert.equal(save.method, 'saveSiteDocument');
    assert.equal(save.params.path, 'docs/a.xml');
    assert.equal(save.params.revision, 'rev-1');
    assert.ok(save.params.data instanceof Bag);
    assert.equal(save.params.data.getItem('title'), 'Changed');
    assert.notEqual(save.params.data, f.record());
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(store.session.status.dirty, false);
    assert.equal(await store.deleteItem(), true);
    const del = f.calls.at(-1);
    assert.equal(del.method, 'deleteFileRows');
    assert.equal(Object.hasOwn(del.params, 'files'), true);
    assert.equal(Object.hasOwn(del.params, 'revision'), true);
    assert.equal(del.params.files, 'docs/a.xml');
    assert.equal(del.params.revision, 'rev-2');
    assert.equal(store.getCurrentPkey(), null);
});

test('document: a document that is not writable is protected; no save reaches the host', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    f.answers.getSiteDocument = () => siteDocument(new Bag({title:'Read only'}), 'rev-1', false);
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    await store.goToRecord('docs/b.xml');
    assert.equal(f.ctrl('protect_write'), true);
    f.app.data.setItem('frm.record.title', 'Changed'); await tick();
    assert.equal(await store.save(), false);
    assert.equal(f.ctrl('save_failed'), 'protected');
    assert.deepEqual(f.calls.map(call => call.method), ['getSiteDocument']);
    assert.equal(f.record().getItem('title'), 'Changed');
});

test('document: a failed save keeps Data, changes and revision; the next save sends the same revision', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    f.answers.getSiteDocument = () => siteDocument(new Bag({title:'A'}), 'rev-1');
    let fail = true;
    f.answers.saveSiteDocument = ({path}) => {
        if (fail) throw new Error('PermissionError: docs/a.xml is read-only');
        return {path, savedPkey:path, revision:'rev-2'};
    };
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    await store.goToRecord('docs/a.xml');
    f.app.data.setItem('frm.record.title', 'Changed'); await tick();
    assert.equal(await store.save(), false);
    assert.equal(f.ctrl('save_failed'), 'error');
    assert.match(f.ctrl('error'), /read-only/);
    assert.equal(f.ctrl('saving'), false);
    assert.equal(store.opStatus, null);
    assert.equal(store.session.status.dirty, true);
    assert.equal(f.record().getItem('title'), 'Changed');
    fail = false;
    assert.equal(await store.save(), true);
    assert.equal(f.calls.at(-1).params.revision, 'rev-1');
    assert.equal(f.ctrl('error'), null);
    assert.equal(f.ctrl('save_failed'), null);
});

test('document: a failed delete keeps the record and reports the host message', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    f.answers.getSiteDocument = () => siteDocument(new Bag({title:'A'}), 'rev-1');
    f.answers.deleteFileRows = () => { throw new Error('PermissionError: docs/a.xml is read-only'); };
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    await store.goToRecord('docs/a.xml');
    assert.equal(await store.deleteItem(), false);
    assert.match(f.ctrl('error'), /read-only/);
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(f.record().getItem('title'), 'A');
    assert.equal(store.opStatus, null);
    assert.equal(f.calls.at(-1).params.revision, 'rev-1');
});

test('document: a pending load is replaced by a newer load; its late answer is ignored', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const slow = deferred();
    f.answers.getSiteDocument = ({path}) => path === 'docs/a.xml' ? slow.promise : siteDocument(new Bag({title:'B'}), 'rev-b');
    f.answers.saveSiteDocument = ({path}) => ({path, savedPkey:path, revision:'rev-b2'});
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    const first = store.goToRecord('docs/a.xml');
    await tick();
    assert.equal(f.ctrl('loading'), true);
    assert.equal(await store.goToRecord('docs/b.xml'), true);
    slow.resolve(siteDocument(new Bag({title:'A'}), 'rev-a'));
    assert.equal(await first, false);
    assert.equal(store.getCurrentPkey(), 'docs/b.xml');
    assert.equal(f.record().getItem('title'), 'B');
    assert.equal(f.ctrl('loading'), false);
    f.app.data.setItem('frm.record.title', 'B2'); await tick();
    assert.equal(await store.save(), true);
    assert.equal(f.calls.at(-1).params.revision, 'rev-b');
});

test('document: a pending save refuses a second save, a load and a delete', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const slow = deferred();
    f.answers.getSiteDocument = () => siteDocument(new Bag({title:'A'}), 'rev-1');
    f.answers.saveSiteDocument = () => slow.promise;
    f.answers.deleteFileRows = () => null;
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    await store.goToRecord('docs/a.xml');
    f.app.data.setItem('frm.record.title', 'Changed'); await tick();
    const saving = store.save();
    await tick();
    assert.equal(store.opStatus, 'saving');
    assert.equal(f.ctrl('saving'), true);
    assert.equal(await store.save(), false);
    assert.equal(await store.goToRecord('docs/b.xml'), false);
    assert.equal(await store.deleteItem(), false);
    f.app.data.setItem('frm.record.title', 'Typed during save'); await tick();
    slow.resolve({path:'docs/a.xml', savedPkey:'docs/a.xml', revision:'rev-2'});
    assert.equal(await saving, true);
    assert.equal(store.opStatus, null);
    assert.equal(f.ctrl('saving'), false);
    assert.deepEqual(f.calls.map(call => call.method), ['getSiteDocument', 'saveSiteDocument']);
    assert.equal(f.record().getItem('title'), 'Typed during save');
    assert.equal(store.session.status.dirty, true);
});

test('document: a failed load reports the error; a host answer that is not a Bag is refused', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    f.answers.getSiteDocument = ({path}) => {
        if (path === 'docs/a.xml') throw new Error('ValueError: docs/a.xml: bad XML');
        return {content:new Bag({title:'B'}), revision:'rev-b', writable:true};
    };
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    assert.equal(await store.goToRecord('docs/a.xml'), false);
    assert.match(f.ctrl('error'), /bad XML/);
    assert.equal(f.ctrl('loading'), false);
    assert.equal(await store.goToRecord('docs/b.xml'), false);
    assert.match(f.ctrl('error'), /getSiteDocument must return a Bag/);
});

test('document: a new document without newPath fails the save and sends nothing', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    assert.equal(await store.newrecord(), true);
    assert.equal(store.getCurrentPkey(), NEWRECORD);
    assert.equal(f.calls.length, 0);
    f.app.data.setItem('frm.record.title', 'New'); await tick();
    assert.equal(await store.save(), false);
    assert.equal(f.ctrl('save_failed'), 'error');
    assert.match(f.ctrl('error'), /newPath/);
    assert.equal(f.calls.length, 0);
});

test('document: a failed load preserves the key and revision of the displayed record', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    f.answers.getSiteDocument = () => siteDocument(new Bag({name:'Anna'}), 'rev-a');
    assert.equal(await store.goToRecord('docs/a.xml'), true);
    f.answers.getSiteDocument = () => { throw new Error('Unavailable'); };
    assert.equal(await store.goToRecord('docs/b.xml'), false);
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    f.app.data.setItem('frm.record.name', 'Ann');
    f.answers.saveSiteDocument = ({path}) => ({path, revision:'rev-new'});
    assert.equal(await store.save(), true);
    assert.equal(f.calls.at(-1).params.path, 'docs/a.xml');
    assert.equal(f.calls.at(-1).params.revision, 'rev-a');
});

function assertThemeToolbar(wire) {
    const source = sourceBagFromTytx(wire, new GramlotBuilder());
    const toolbar = source.getNodeByAttr('aria_label','Form toolbar');
    assert.ok(toolbar);
    assert.equal(toolbar.attr.style, undefined);
    const icons = toolbar.value.getNodes().filter(n => n.nodeTag === 'menuline')
        .flatMap(n => n.value.getNodes()).filter(n => n.nodeTag === 'button');
    assert.equal(icons.length, 8);
    for (const {attr:attrs} of icons) {
        assert.ok(attrs.icon && attrs.title && attrs.aria_label);
        assert.equal(attrs.icon_size, undefined);
        assert.equal(attrs.style, undefined);
    }
}

test('JS linked form inherits toolbar icon geometry from the theme', async () => {
    const {default:layout} = await import('../src/components/layout.js');
    const builder = new GramlotBuilder(null, {collections:[inputs,grid,layout]});
    const pane = builder.root.div({datapath:'pilot'});
    const frame = pane.frameGrid({datapath:'.view',storepath:'.rows',rowMode:'values'});
    frame.grid.struct().column({field:'name'});
    frame.grid.linkedForm({frameCode:'F_test', datapath:'.form', store:'memory', attachTo:pane});
    assertThemeToolbar(builder.toTytx());
});

test('Python document page mounts the store and opens a Grid row on double click', async t => {
    const {execFileSync} = await import('node:child_process');
    const {fileURLToPath} = await import('node:url');
    const {sourceTarget} = await import('@genrojs/builders');
    const {default:layout} = await import('../src/components/layout.js');
    const {Logic} = await import('./fixtures/form-stores/document_path.js');
    const file = fileURLToPath(new URL('./fixtures/form-stores/formdocumentstore.py', import.meta.url));
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', [file], {encoding:'utf8'}).trim();
    assertThemeToolbar(wire);
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const frames = layoutWindow(window);
    for (const name of ['showPopover','hidePopover','scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    window.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
    window.HTMLDialogElement.prototype.close = function() { this.open = false; };
    const app = new Gramlot({document:window.document, transport:false, collections:[inputs, grid, layout]});
    t.after(() => { app.dispose(); window.close(); });
    grid.registerCommands(app);
    app.src.logicRegistry.register(Logic, {group:'document_path', resource:'document_path'});
    const errors = [];
    t.mock.method(app.src.binding, 'reportError', error => errors.push(error.message));
    app.rpc.call = async (kind, method, params) => {
        if (method === 'getFileSystemSelection') {
            assert.equal(params.folders, 'docstore');
            assert.equal(params.columns, 'name,description,date');
            assert.equal(Object.hasOwn(params, 'childname'), false);
            return documentRows();
        }
        assert.equal(method, 'getSiteDocument');
        return siteDocument(new Bag({name:'Anna'}), 'rev-a');
    };
    app.src.startSource(wire);
    const settle = async () => { await tick(); frames.flush(); await tick(); };
    await settle();
    const byId = id => sourceTarget(app.src.builder.nodeById(id));
    const table = app.dom.getDomNode(byId('F_documents_form_grid'));
    const cell = table.shadowRoot.querySelector('tr[data-row] td');
    assert.ok(cell);
    cell.dispatchEvent(new window.MouseEvent('dblclick', {bubbles:true, composed:true}));
    await settle();
    const store = byId('F_documents_form')._internal.formStore;
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(store.session.data.getItem('name'), 'Anna');
    const dialog = app.dom.getDomNode(byId('F_documents_form').parentNode);
    const lamp = window.document.querySelector('gramlot-editing-status').shadowRoot.querySelector('[data-kind=semaphore]');
    const status = lamp.getRootNode().host;
    assert.ok(status.closest('gramlot-menu'));
    assert.ok(status.control.hasAttribute('data-semaphore-only'));
    assert.equal(lamp.dataset.status, 'ok');
    app.data.setItem('test3.form.record.name','Edited');
    await settle();
    assert.equal(lamp.dataset.status, 'changed');
    const closing = dialog.requestClose('close');
    await settle();
    const ask = () => window.document.querySelector('dialog.gramlot-ask');
    assert.ok(ask(), dialog.status.textContent);
    ask().dispatchEvent(new window.Event('cancel', {cancelable:true}));
    assert.equal(await closing, false);
    assert.equal(dialog.opened, true);
    assert.equal(store.session.data.getItem('name'), 'Edited');
    app.data.setItem('test3.form.record.name','');
    await settle();
    const invalid = dialog.requestClose('escape');
    await settle();
    ask().querySelector('button[type=submit]').click();
    assert.equal(await invalid, false);
    await settle();
    assert.equal(lamp.dataset.status, 'error');
    assert.equal(store.session.fieldLabel(store.session.errorEntries[0].path), 'Code');
    assert.equal(dialog.opened, true);
    const discard = dialog.requestClose('escape');
    await settle();
    ask().querySelector('button').click();
    assert.equal(await discard, true);
    await settle();
    assert.equal(dialog.opened, false);
    assert.equal(store.getCurrentPkey(), null);
    assert.equal(lamp.dataset.status, 'noItem');
    assert.deepEqual(errors, []);
});

test('pending changes dialog cancels, keeps failed saves, saves before navigation and discards on exit', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const doc = f.app.src.renderer.destination.ownerDocument, w = doc.defaultView;
    w.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    f.answers.getSiteDocument = ({path}) => siteDocument(new Bag({name:path}), 'rev-a');
    const unload = () => !w.dispatchEvent(new w.Event('beforeunload', {cancelable:true}));
    const answer = async label => {
        await tick();
        const dialog = doc.querySelector('dialog.gramlot-ask');
        assert.ok(dialog);
        const buttons = [...dialog.querySelectorAll('button')];
        assert.deepEqual(buttons.map(b => b.textContent), ['Discard changes','Cancel','Save']);
        buttons.find(b => b.textContent === label).click();
    };
    await store.goToRecord('docs/a.xml');
    assert.equal(unload(), false);
    f.app.data.setItem('frm.record.name','Ada'); await tick();
    assert.equal(unload(), true);
    let attempt = store.requestLoad('docs/b.xml');
    assert.equal(await store.requestLoad('*dismiss*'), false);
    await answer('Cancel');
    assert.equal(await attempt, false);
    assert.equal(f.record().getItem('name'), 'Ada');
    assert.equal(f.ctrl('pendingChanges'), null);
    f.answers.saveSiteDocument = () => { throw new Error('Conflict'); };
    attempt = store.requestLoad('docs/b.xml');
    await answer('Save');
    assert.equal(await attempt, false);
    assert.equal(f.ctrl('error'), 'Conflict');
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(unload(), true);
    f.answers.saveSiteDocument = ({path}) => ({path,revision:'rev-b'});
    attempt = store.requestLoad('docs/b.xml');
    await answer('Save');
    assert.equal(await attempt, true);
    assert.equal(store.getCurrentPkey(), 'docs/b.xml');
    assert.equal(unload(), false);
    f.app.data.setItem('frm.record.name','Bob'); await tick();
    attempt = store.requestLoad('*dismiss*');
    await answer('Discard changes');
    assert.equal(await attempt, true);
    assert.equal(f.ctrl('open'), false);
    assert.equal(unload(), false);
    assert.equal(f.calls.filter(c=>c.method==='saveSiteDocument').length, 2);
});

test('discard applies to the submitted edits only, not text typed during a slow load', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    f.answers.getSiteDocument = () => siteDocument(new Bag({name:'Anna'}), 'rev-a');
    await store.goToRecord('docs/a.xml');
    f.app.data.setItem('frm.record.name','Abandoned');
    const slow = deferred();
    f.answers.getSiteDocument = () => slow.promise;
    const loading = store.load({destPkey:'docs/b.xml',discardChanges:true});
    f.app.data.setItem('frm.record.name','New edit');
    slow.resolve(siteDocument(new Bag({name:'B'}), 'rev-b'));
    assert.equal(await loading, false);
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(f.record().getItem('name'), 'New edit');
});

async function frameFixture(t,author) {
    const {sourceTarget}=await import('@genrojs/builders');
    const {default:layout}=await import('../src/components/layout.js');
    const {window}=new JSDOM('<main id="gramlot-root"></main>');
    const frames=layoutWindow(window);
    // JSDOM lacks native inert reflection.
    Object.defineProperty(window.HTMLElement.prototype,'inert',{
        get(){return this.hasAttribute('inert');},set(value){this.toggleAttribute('inert',value);}
    });
    for(const name of ['showPopover','hidePopover','scrollIntoView']) window.HTMLElement.prototype[name]=function(){};
    const collections=[inputs,grid,layout];
    const app=new Gramlot({document:window.document,transport:false,collections});
    t.after(()=>{app.dispose();window.close();});
    grid.registerCommands(app);
    const errors=[];
    t.mock.method(app.src.binding,'reportError',error=>errors.push(error.message));
    const builder=new GramlotBuilder(null,{collections});
    author(builder.root.div({datapath:'pilot'}),app);
    const settle=async()=>{await tick();frames.flush();await tick();assert.deepEqual(errors,[]);};
    app.src.startSource(builder.toTytx());
    await settle();
    const byId=id=>sourceTarget(app.src.builder.nodeById(id));
    return {app,window,settle,byId,store:byId('test_form')._internal.formStore};
}

test('standalone memory frameForm locks editing and saves only when unlocked',async t=>{
    const f=await frameFixture(t,(pane,app)=>{
        app.data.setItem('pilot.frm.data',new Bag({name:'Anna'}));
        pane.frameForm({frameCode:'test',datapath:'.frm',store:'memory'}).record.textbox({value:'^.name',id:'name'});
    });
    const {store,app}=f;
    assert.equal(store.session.data.getItem('name'),'Anna');
    const guard=f.window.document.getElementById('name');
    assert.equal(Boolean(guard.closest('[inert]')),false);
    app.data.setItem('pilot.frm.record.name','Ada');
    store.setLocked(true);await f.settle();
    assert.equal(Boolean(guard.closest('[inert]')),true);
    assert.equal(store.status,'readOnly');
    assert.equal(await store.save(),false);
    assert.equal(await store.newrecord(),false);
    assert.equal(app.data.getItem('pilot.frm.data.name'),'Anna');
    store.setLocked('toggle');await f.settle();
    assert.equal(Boolean(guard.closest('[inert]')),false);
    assert.equal(await store.save(),true);
    assert.equal(app.data.getItem('pilot.frm.data.name'),'Ada');
});

test('panel selection loads a linkedForm without a dialog and respects protected rows',async t=>{
    const f=await frameFixture(t,(pane,app)=>{
        const rows=new Bag();
        rows.setItem('r1',new Bag({name:'Ada'}),{_protect_write:true});
        rows.setItem('r2',new Bag({name:'Ben'}));
        app.data.setItem('pilot.view.rows',rows);
        const frame=pane.frameGrid({datapath:'.view',storepath:'.rows',rowMode:'values'});
        frame.grid.struct().column({field:'name'});
        frame.grid.linkedForm({frameCode:'test',datapath:'.frm',store:'memory',identifier:'nodelabel',
            formRoot:pane.div(),loadEvent:'onSelected'}).record.textbox({value:'^.name'});
    });
    const {store}=f;
    assert.equal(store.isDisabled(),true);
    const gridNode=f.byId('test_form_grid');
    gridNode.publish('onSelectedRow',{selectedId:'r1'});await f.settle();
    assert.equal(store.session.data.getItem('name'),'Ada');
    store.setLocked(false);
    assert.equal(store.isDisabled(),true);
    assert.equal(await store.deleteItem(),false);
    gridNode.publish('onSelectedRow',{selectedId:'r2'});await f.settle();
    assert.equal(store.isDisabled(),false);
    assert.equal(store.session.data.getItem('name'),'Ben');
    const table=f.app.dom.getDomNode(gridNode);
    const selected=()=>table.shadowRoot.querySelector('tr[aria-selected=true]')?.dataset.row;
    assert.equal(selected(),'r2');
    await store.goToRecord('r1');await f.settle();
    assert.equal(selected(),'r1');
    await store.goToRecord('r2');
    f.app.data.setItem('pilot.frm.record.name','Ed');
    t.mock.method(f.app.src.binding.askDialog,'pendingChanges',async()=> 'cancel');
    table.shadowRoot.querySelector('tr[data-row=r1] td').dispatchEvent(new f.window.MouseEvent('click',{bubbles:true,composed:true}));
    await f.settle();
    assert.equal(selected(),'r2');
    assert.equal(store.session.data.getItem('name'),'Ed');
    assert.equal(f.window.document.querySelector('dialog'),null);
});

test('record inserts a flat Bag and uses the returned identity on the next save',async t=>{
    const f=await fixture(t);
    const store=f.make(ItemFormStore,{handler:'record',table:'app.note'});
    assert.equal(await store.load(),true);
    assert.equal(store.isNewRecord(),true);
    f.answers.saveRecord=({table,pkey,data})=>{
        assert.equal(table,'app.note');
        assert.equal(pkey,f.calls.length===1 ? NEWRECORD : 0);
        assert.ok(data instanceof Bag);
        assert.equal(data.getItem('name'),f.calls.length===1 ? 'First' : 'Second');
        return {pkey:0};
    };
    f.app.data.setItem('frm.record.name','First');
    assert.equal(await store.save(),true);
    assert.equal(store.getCurrentPkey(),0);
    assert.equal(f.ctrl('deleteDisabled'),false);
    f.app.data.setItem('frm.record.name','Second');
    assert.equal(await store.save(),true);
    assert.equal(f.calls.length,2);
});

test('record retains edits on errors and refuses relation payloads',async t=>{
    const f=await fixture(t);
    const store=f.make(ItemFormStore,{handler:'record',table:'app.note',startKey:12});
    f.answers.getRecord=({table,pkey})=>{
        assert.equal(table,'app.note');
        assert.equal(pkey,12);
        return new Bag({name:'Existing'});
    };
    assert.equal(await store.load(),true);
    f.app.data.setItem('frm.record.name','Edited');
    f.answers.saveRecord=()=>{throw new Error('Rejected');};
    assert.equal(await store.save(),false);
    assert.equal(f.ctrl('error'),'Rejected');
    f.answers.saveRecord=()=>({pkey:NEWRECORD});
    assert.equal(await store.save(),false);
    assert.equal(store.getCurrentPkey(),12);
    f.app.data.setItem('frm.record.children',new Bag({a:1}));
    assert.equal(await store.save(),false);
    assert.equal(f.calls.length,3);
    assert.equal(store.session.hasUnsavedChanges,true);
    assert.equal(f.record().getItem('name'),'Edited');
});

test('frameForm mounts the record handler with its declared table',async t=>{
    const f=await frameFixture(t,pane=>{
        pane.frameForm({frameCode:'test',datapath:'.frm',store:'record',table:'app.note'})
            .record.textbox({value:'^.name',id:'name'});
    });
    assert.equal(f.store.isNewRecord(),true);
    assert.equal(f.store.table,'app.note');
    assert.equal(f.store.getControllerData('deleteDisabled'),true);
});

test('record deletes only after confirmation and preserves the open row on failure',async t=>{
    const f=await fixture(t);
    const store=f.make(ItemFormStore,{handler:'record',table:'app.note',startKey:0});
    f.answers.getRecord=()=>new Bag({name:'Existing'});
    await store.load();
    f.answers.deleteRecord=()=>({deleted:0});
    assert.equal(await store.deleteItem(),false);
    assert.equal(store.getCurrentPkey(),0);
    f.answers.deleteRecord=({pkey,table})=>({deleted:Number(pkey===0 && table==='app.note')});
    assert.equal(await store.deleteItem(),true);
    assert.equal(store.getCurrentPkey(),null);
});

test('record selection resolves labels, rejects protected rows and preserves dirty edits',async t=>{
    const rows=memoryRows();
    for(const [index,row] of rows.getNodes().entries()) row.setAttr({_pkey:index});
    const f=await fixture(t,{rows});
    const store=f.make(CollectionFormStore,{handler:'record',table:'app.note',parentStore:'g1'});
    f.answers.getRecord=()=>new Bag({name:'Ada'});
    await store.goToRecord(0);
    for(const list of [[],['missing'],['r1','r1'],['r1','r2']]) assert.equal(await store.deleteSelection(list),false);
    f.app.data.setItem('frm.record.name','Ed');
    assert.equal(await store.deleteSelection(['r0']),false);
    store.session.restore();
    assert.equal(f.calls.length,1);
    f.answers.deleteSelection=()=>{throw new Error('Rejected');};
    assert.equal(await store.deleteSelection(['r0','r1']),false);
    assert.equal(store.getCurrentPkey(),0);
    f.answers.deleteSelection=()=>({deleted:2});
    assert.equal(await store.deleteSelection(['r0','r1']),true);
    assert.deepEqual(f.calls.at(-1).params,{table:'app.note',pkeys:[0,1]});
    assert.equal(store.getCurrentPkey(),null);
});

test('Shift navigation saves before moving and retains failed or newer edits', async t => {
    const f = await fixture(t, {rows:documentRows(), rowMode:'attributes'});
    const store = f.make(CollectionFormStore, {handler:'document', parentStore:'g1'});
    f.formRoot._internal.formStore = store;
    const logic = new FormStoreLogic();
    const next = () => logic.formStoreNavigation(f.formRoot, {command:'next', button_shift:true});
    f.answers.getSiteDocument = ({path}) => siteDocument(new Bag({name:path}), 'rev-a');
    const ask = t.mock.method(f.app.src.binding.askDialog, 'pendingChanges', async () => 'cancel');
    await store.goToRecord('docs/a.xml');
    f.app.data.setItem('frm.record.name','First edit');
    f.answers.saveSiteDocument = () => { throw new Error('Conflict'); };
    assert.equal(await next(), false);
    assert.equal(store.status, 'error');
    assert.equal(store.saveError, 'Conflict');
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(f.record().getItem('name'), 'First edit');
    const slow = deferred();
    f.answers.saveSiteDocument = () => slow.promise;
    const moving = next();
    await tick();
    assert.equal(await next(), false);
    f.app.data.setItem('frm.record.name','Second edit');
    slow.resolve({path:'docs/a.xml',revision:'rev-b'});
    assert.equal(await moving, false);
    assert.equal(store.getCurrentPkey(), 'docs/a.xml');
    assert.equal(f.record().getItem('name'), 'Second edit');
    f.answers.saveSiteDocument = ({path}) => ({path,revision:'rev-c'});
    assert.equal(await next(), true);
    assert.equal(store.getCurrentPkey(), 'docs/b.xml');
    assert.equal(store.saveError, null);
    assert.equal(ask.mock.callCount(), 0);
});

test('Shift Save opens another blank record only when inserting', async t => {
    const f = await fixture(t, {rows:memoryRows()});
    const store = f.make(CollectionFormStore, {handler:'memory', parentStore:'g1', identifier:'nodelabel'});
    f.formRoot._internal.formStore = store;
    const logic = new FormStoreLogic();
    await store.newrecord();
    f.app.data.setItem('frm.record.name', 'One');
    assert.equal(await logic.formStoreSave(f.formRoot, {button_shift:true}), true);
    assert.equal(f.app.data.getItem('list.rows.r_3.name'), 'One');
    assert.equal(store.isNewRecord(), true);
    assert.equal(f.record().length, 0);
    f.app.data.setItem('frm.record.name', 'Two');
    assert.equal(await logic.formStoreSave(f.formRoot), true);
    assert.equal(store.getCurrentPkey(), 'r_4');
    f.app.data.setItem('frm.record.name', 'Edited');
    assert.equal(await logic.formStoreSave(f.formRoot, {button_shift:true}), true);
    assert.equal(store.getCurrentPkey(), 'r_4');
    assert.equal(f.app.data.getItem('list.rows.r_4.name'), 'Edited');
});

const rpcMethods = {loadMethod:'record_values', saveMethod:'save_record', deleteMethod:'delete_record'};

test('linked RPC form edits a detail Bag independently of the summary and refreshes the list', async t => {
    const f = await frameFixture(t, (pane, app) => {
        app.data.setItem('pilot.view.rows', new Bag({r1:new Bag({name:'summary'})}));
        const frame = pane.frameGrid({datapath:'.view', storepath:'.rows', rowMode:'values'});
        frame.grid.struct().column({field:'name'});
        frame.grid.linkedForm({frameCode:'test', datapath:'.frm', store:'rpc', identifier:'nodelabel',
            formRoot:pane.div(), loadEvent:'onSelected', ...rpcMethods}).record.textbox({value:'^.name'});
    });
    const {store, app} = f;
    const calls = [];
    app.rpc.call = async (kind, method, params, options) => {
        calls.push(method);
        assert.equal(kind, 'data');
        assert.equal(params.pkey, 'r1');
        assert.ok(!('table' in params));
        if (method === 'record_values') {
            assert.ok(options.signal);
            return new Bag({name:'detail', nested:new Bag({ttl:300})});
        }
        if (method === 'save_record') {
            assert.equal(params.data.getItem('nested.ttl'), 600);
            return {pkey:'r1'};
        }
        return {deleted:1};
    };
    const reload = t.mock.method(store.grid, 'FIRE');
    f.byId('test_form_grid').publish('onSelectedRow', {selectedId:'r1'});
    await f.settle();
    assert.equal(store.session.data.getItem('name'), 'detail');
    store.session.data.setItem('nested.ttl', 600);
    assert.equal(await store.save(), true);
    assert.equal(await store.deleteItem(), true);
    assert.deepEqual(calls, ['record_values', 'save_record', 'delete_record']);
    assert.deepEqual(reload.mock.calls.map(c=>c.arguments[0]), ['.reload', '.reload']);
});

test('RPC collection requires confirmed writes, preserves drafts and accepts key zero', async t => {
    const f = await fixture(t, {rows:memoryRows()});
    const options = {handler:'rpc', parentStore:'g1', ...rpcMethods};
    assert.throws(()=>f.make(CollectionFormStore, {...options, loadMethod:''}), /loadMethod/);
    const store = f.make(CollectionFormStore, options);
    await store.newrecord();
    f.app.data.setItem('frm.record.name','draft');
    f.answers.save_record = () => ({});
    assert.equal(await store.save(), false);
    assert.equal(f.record().getItem('name'), 'draft');
    f.answers.save_record = ({pkey}) => {
        assert.equal(pkey, NEWRECORD);
        return {pkey:0};
    };
    assert.equal(await store.save(), true);
    assert.equal(store.getCurrentPkey(), 0);
    f.answers.delete_record = () => ({deleted:0});
    assert.equal(await store.deleteItem(), false);
    assert.equal(store.getCurrentPkey(), 0);
    f.answers.record_values = () => ({name:'wrong type'});
    assert.equal(await store.reload(), false);
    assert.equal(f.record().getItem('name'), 'draft');
});

test('Page Form slots compose commands, respect overrides and reject another frame', async () => {
    const {Page} = await import('../src/server/page-base.js');
    const {default:layout} = await import('../src/components/layout.js');
    class Owner extends Page {
        slot_save(bar) { bar.button('Custom save', {node_label:'custom'}); }
    }
    const builder = new GramlotBuilder(null, {page:new Owner(), collections:[inputs, grid, layout]});
    const pane = builder.root.div({datapath:'demo'});
    const frame = pane.frameGrid({storepath:'.rows', rowMode:'values'});
    const form = frame.grid.linkedForm({frameCode:'ticket', datapath:'.form', store:'memory',
        toolbar:'navigation,*,semaphore,|,formcommands,locker'});
    const bar = form.toolbar.value;
    const members = name => bar.getNode(name).value.getNodes().map(n => n.label);
    assert.deepEqual(members('navigation'), ['first','prev','next','last']);
    assert.deepEqual(members('formcommands'), ['delete','add','revert','custom']);
    assert.equal(bar.getNode('formcommands.delete').value.getNodes()[0].attr._ask, 'Delete this record?');
    const other = form.bottom.menu({presentation:'bar', slots:'dismiss,first,prev,10,next,last,discard'});
    assert.equal(other.value.getNode('dismiss.button').value.getNodes()[0].attr.func, 'gramlot_form.formStoreDismiss');
    assert.equal(other.value.getNode('prev.button').value.getNodes()[0].attr.command, 'prev');
    assert.throws(() => frame.bottom.menu({presentation:'bar', slots:'navigation'}), /requires a Form/);
    const item = pane.frameForm({frameCode:'item', datapath:'.item', store:'memory', toolbar:''});
    item.top.menu({presentation:'bar', slots:'locker,*,semaphore,discard,revert'});
    assert.throws(() => item.bottom.menu({presentation:'bar', slots:'next'}), /collection Form/);
    assert.throws(() => item.bottom.menu({presentation:'bar', slots:'delete'}), /store with deletion/);
});

test('Page Form slots dispatch to their own store when two Forms share a Page', async t => {
    const {Page} = await import('../src/server/page-base.js');
    const {default:layout} = await import('../src/components/layout.js');
    const {sourceTarget} = await import('@genrojs/builders');
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const frames = layoutWindow(window);
    for (const name of ['showPopover','hidePopover','scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const collections = [inputs, grid, layout];
    const app = new Gramlot({document:window.document, transport:false, collections});
    t.after(() => { app.dispose(); window.close(); });
    const builder = new GramlotBuilder(null, {page:new Page(), collections});
    const pane = builder.root.div({datapath:'demo'});
    for (const id of ['left','right']) {
        const form = pane.frameForm({frameCode:id, datapath:'.' + id, store:'memory', toolbar:'locker,*,save'});
        form.record.textbox({value:'^.name'});
    }
    app.src.startSource(builder.toTytx());
    const settle = async () => { await tick(); frames.flush(); await tick(); };
    await settle();
    const frame = id => sourceTarget(app.src.builder.nodeById(id + '_form'));
    const left = frame('left'), right = frame('right');
    const lock = app.dom.getDomNode(right.value.getNode('top.bar.locker.button'));
    lock.click();
    await settle();
    assert.equal(right._internal.formStore.locked, true);
    assert.equal(left._internal.formStore.locked, false);
});

test('linkedForm palette loads a collection record and dismisses through the store',async t=>{
    const f=await frameFixture(t,(pane,app)=>{
        app.data.setItem('pilot.view.rows',new Bag({r1:new Bag({name:'Ada'})}));
        const frame=pane.frameGrid({datapath:'.view',storepath:'.rows',rowMode:'values'});
        frame.grid.struct().column({field:'name'});
        const options={frameCode:'test',datapath:'.frm',store:'memory',identifier:'nodelabel',
            attachTo:pane,handlerType:'palette',toolbar:''};
        assert.throws(()=>frame.grid.linkedForm({...options,dialog_title:'wrong'}),/dialog_title/);
        assert.throws(()=>frame.grid.linkedForm({...options,palette_open:true}),/palette_open/);
        frame.grid.linkedForm({...options,palette_title:'Edit row'}).record.textbox({value:'^.name'});
    });
    const proto=f.window.HTMLDialogElement.prototype;
    proto.show=function(){this.open=true;};
    proto.close=function(){this.open=false;};
    const palette=f.app.dom.getDomNode(f.byId('test_form').parentNode);
    assert.equal(palette.localName,'gramlot-floating-pane');
    await f.store.requestLoad('r1');
    await f.settle();
    assert.equal(palette.shell.open,true);
    assert.equal(f.store.session.data.getItem('name'),'Ada');
    await palette.requestClose();
    await f.settle();
    assert.equal(palette.shell.open,false);
});
