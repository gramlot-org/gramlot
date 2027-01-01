import {controlMessages} from '../src/components/control-messages.js';
import {gridText} from '../src/components/grid-messages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import {BagResolver} from '@genrojs/bag';
import grid from '../src/components/grid.js';
import inputs from '../src/components/inputs.js';
import layoutComponents from '../src/components/layout.js';
import {BagCollectionStore} from '../src/stores/bag-collection-store.js';
import {GridRows} from '../src/components/grid-rows.js';
import {GridStructure} from '../src/components/grid-structure.js';
import {layoutWindow} from './helpers/layout-window.js';
import {gridStyles} from '../src/components/grid-styles.js';

function emptyStruct() {
    const bag = new Bag();
    bag.setItem('view_0', new Bag(), {tag:'view'});
    bag.getItem('view_0').setItem('rows_0', new Bag(), {tag:'rows'});
    bag.setItem('info', new Bag());
    bag.getItem('info').setItem('columnsets', new Bag());
    return bag;
}
function struct() {
    const bag = emptyStruct(), columns = bag.getItem('view_0.rows_0');
    columns.setItem('code', null, {tag:'cell',field:'code',name:'Code'});
    columns.setItem('amount', null, {tag:'cell',field:'amount',name:'Amount',dtype:'N',format:'0.00',width:'120px',columnset:'numbers'});
    bag.getItem('info.columnsets').setItem('numbers', null, {tag:'columnset',code:'numbers',name:'Numbers'});
    return bag;
}

function fixture(t, {mode = 'attributes', inline = false, address=false, amountAttrs = {}, two = false, empty = false, hierarchical, rowHeaders = false, rowResize = false, selfDragRows = false, locale = 'en-US', language = null, attrs = {}} = {}) {
    t.mock.timers.enable({apis:['setTimeout']});
    const flush = () => t.mock.timers.tick(0);
    const {window} = new JSDOM('<main id="gramlot-root"></main>',
        language ? {url:'https://example.test/?lang=' + language} : {});
    const layout = layoutWindow(window);
    const app = new Gramlot({document: window.document, transport: false, sourceLanguage: language ? 'en' : null, collections: [inputs, layoutComponents, grid], locale});
    t.after(() => {app.dispose(); window.close();});
    const rows = new Bag();
    if (!empty) rows.setItem('r1', mode === 'values' ? new Bag({code: address ? {city:'Rome'} : 'A', amount: 12.5}) : null,
        mode === 'attributes' ? {code: 'A', amount: 12.5} : {});
    app.data.setItem('model.rows', rows); app.data.setItem('model.structure', struct());
    const b = new GramlotBuilder(null, {collections: [inputs, layoutComponents, grid]});
    const pane = b.root.div({datapath: 'model', node_label: 'pane'});
    const add = id => {
        const g = pane.grid({id, node_label: id, storepath: '.rows', rowMode: mode, rowHeaders, rowResize, selfDragRows, ...attrs, ...(inline ? {} : {structpath: '.structure'})});
        if (inline) {
            const s = g.struct();
            if (address) s.subBagCell({field:'code',name:'Address'}).textbox({value:'^.city',lbl:'City'});
            else s.column({field: 'code', name: 'Code', ...(hierarchical ? {hierarchical} : {})});
            s.colgroup({code: 'numbers', name: 'Numbers'}).column({field: 'amount', name: 'Amount', title: 'Total amount', dtype: 'N', format: '0.00', width: '120px', ...amountAttrs});
        }
    };
    add('first'); if (two) add('second');
    app.src.startSource(b.toTytx());
    flush();
    const host = window.document.getElementById('first');
    return {app, window, rows, host, layout, flush, source: app.src.source.getNode('main.pane.first'),
        cells: () => [...host.shadowRoot.querySelectorAll('tbody td')].map(td => td.textContent)};
}

for (const mode of ['values','attributes']) test(`${mode}: row invalidations coalesce and pull only affected rows`, t => {
    const f = fixture(t, {mode,two:true});
    f.rows.setItem('r2', mode === 'values' ? new Bag({code:'B',amount:8}) : null,
        mode === 'attributes' ? {code:'B',amount:8} : {});
    f.flush();
    const store = f.app.src.binding.collectionStore('model.rows',mode);
    const value = store.value.bind(store), reads = [];
    t.mock.method(store,'value',(node,field) => { reads.push(node); return value(node,field); });
    const timer = t.mock.method(f.window,'setTimeout');
    const notices=[]; const release=store.subscribe(change=>notices.push(change));
    const row=f.rows.getNode('r1');
    for (const amount of [20,30,40]) {
        if (mode === 'values') row.staticValue.setItem('amount',amount);
        else row.setAttr({amount});
    }
    assert.deepEqual(f.cells(),['A','12.50','B','8.00'], 'Data delivery does not render');
    assert.equal(reads.length,0);
    assert.equal(timer.mock.callCount(),2,'one timer per grid, not per notification');
    assert.ok(notices.every(change=>!change.full && change.rows.length===1 && change.rows[0]===row));
    f.flush();
    assert.deepEqual(f.cells(),['A','40.00','B','8.00']);
    assert.equal(reads.length,4,'two columns read once in each of two grids');
    assert.ok(reads.every(node=>node===row));
    assert.equal(timer.mock.callCount(),2,'there is no polling');
    release();
});

test('cell values and padding reject native text selection outside the editing layer', t => {
    const {host, window} = fixture(t);
    const start = node => node.dispatchEvent(new window.Event('selectstart', {bubbles:true, cancelable:true}));
    const cell = host.shadowRoot.querySelector('tbody td');
    assert.equal(start(cell), false);
    assert.equal(start(cell.querySelector('.cell-text').firstChild), false);
    assert.equal(start(host.shadowRoot.querySelector('.cell-editor')), true);
    assert.doesNotMatch(gridStyles, /user-select:[^;}]*text/);
});

test('Grid delegates selection, keyboard focus and hover to the theme without resizing the editor', () => {
    const selected = /tbody tr\[aria-selected=true\] \{([^}]+)\}/.exec(gridStyles)[1];
    assert.match(selected, /--gramlot-grid-selected-background, var\(--gramlot-state-selected-background, .*--gramlot-color-fill-secondary/);
    assert.match(selected, /--gramlot-state-selected-text, .*--gramlot-grid-color, .*--gramlot-color-text/);
    assert.doesNotMatch(selected, /outline/);
    assert.doesNotMatch(gridStyles, /:focus-within[^{}]*aria-selected/);
    assert.doesNotMatch(/\.control-box \{([^}]+)\}/.exec(gridStyles)[1], /\bborder\s*:/);
    assert.match(gridStyles, /\.body-viewport:focus-visible, td\[data-field\]:focus-visible \{[^}]*--gramlot-focus-outline/);
    assert.match(gridStyles, /tbody tr:hover \{[^}]*--gramlot-grid-row-hover-background[^}]*--gramlot-sys-state-hover-state-layer-opacity/);
    assert.match(gridStyles, /@media \(forced-colors: active\)[^}]*background: Highlight; color: HighlightText/);
    const editor = /\.cell-editor\{([^}]+)\}/.exec(gridStyles)[1];
    assert.match(editor, /--gramlot-field-radius:0px/);
    assert.match(editor, /--gramlot-field-block-size:min\(var\(--grid-editor-height\)/);
    assert.doesNotMatch(editor, /--gramlot-field-font-size:/);
});

test('full invalidation absorbs pending row changes and pulls the final order once', t => {
    const f = fixture(t);
    f.rows.setItem('r2',null,{code:'B',amount:8}); f.flush();
    const store=f.app.src.binding.collectionStore('model.rows','attributes');
    const value=store.value.bind(store), reads=[];
    t.mock.method(store,'value',(node,field)=>{ reads.push(node); return value(node,field); });
    const timer=t.mock.method(f.window,'setTimeout');
    f.rows.getNode('r1').setAttr({code:'Changed'});
    f.source._internal.gridCollectionView.moveRow(f.rows.getNode('r2').label,f.rows.getNode('r1').label);
    f.rows.getNode('r2').setAttr({amount:9});
    assert.deepEqual(f.cells(),['A','12.50','B','8.00']);
    assert.equal(timer.mock.callCount(),1);
    f.flush();
    assert.deepEqual(f.cells(),['B','9.00','Changed','12.50']);
    assert.equal(reads.length,4);
});

test('render errors are isolated per grid and a later valid change recovers', t => {
    const f=fixture(t,{two:true});
    const onlyCode=emptyStruct();
    onlyCode.getItem('view_0.rows_0').setItem('code',null,{tag:'cell',field:'code'});
    f.app.data.setItem('onlyCode',onlyCode);
    f.app.src.source.getNode('main.pane.second').setAttr({structpath:'onlyCode'});
    f.flush();
    const errors=[];
    t.mock.method(f.app.src.binding,'reportError',(error,title)=>errors.push({error,title}));
    assert.doesNotThrow(()=>f.rows.getNode('r1').setAttr({code:'Next',amount:'invalid'}));
    f.flush();
    assert.deepEqual(f.cells(),['A','12.50']);
    assert.equal(f.window.document.getElementById('second').shadowRoot.querySelector('td').textContent,'Next');
    assert.equal(errors.length,1); assert.equal(errors[0].title,'Grid refresh');
    f.flush(); assert.equal(errors.length,1,'no retry loop');
    f.rows.getNode('r1').setAttr({amount:42}); f.flush();
    assert.deepEqual(f.cells(),['Next','42.00']);
    // Invalid structure is also a deferred view error, not an error in Data delivery.
    assert.doesNotThrow(()=>f.app.data.getItem('model.structure.view_0.rows_0').getNode('code').setAttr({dtype:'invalid'}));
    f.flush(); assert.equal(errors.length,2);
    f.app.data.getItem('model.structure.view_0.rows_0').getNode('code').setAttr({dtype:null});
    f.flush(); assert.deepEqual(f.cells(),['Next','42.00']);
});

test('removal cancels the pending pull and releases the store subscription', t => {
    const f=fixture(t);
    const store=f.app.src.binding.collectionStore('model.rows','attributes');
    const value=t.mock.method(store,'value');
    const timer=t.mock.method(f.window,'setTimeout');
    const cancel=t.mock.method(f.window,'clearTimeout');
    f.rows.getNode('r1').setAttr({amount:23});
    assert.equal(timer.mock.callCount(),1);
    f.source.parentBag.popNode(f.source.label);
    assert.equal(cancel.mock.callCount(),1);
    f.rows.getNode('r1').setAttr({amount:24}); f.flush();
    assert.equal(timer.mock.callCount(),1);
    assert.equal(value.mock.callCount(),0);
});

test('business rowidx attributes cannot reorder a grid view', t => {
    const f=fixture(t);
    f.rows.setItem('r2',null,{code:'B',amount:8}); f.flush();
    f.rows.getNode('r1').setAttr({rowidx:1,code:'Changed'});
    f.rows.getNode('r2').setAttr({rowidx:0});
    f.flush();
    assert.deepEqual(f.cells(),['Changed','12.50','B','8.00']);
});

test('retargeting discards queued identities and detaches the old store listener', t => {
    const f=fixture(t);
    const old=f.app.src.binding.collectionStore('model.rows','attributes');
    f.rows.getNode('r1').setAttr({amount:23});
    const replacement=new Bag(); replacement.setItem('new',null,{code:'New',amount:9});
    f.app.data.setItem('replacement',replacement);
    f.source.setAttr({storepath:'replacement'});
    old.receiveData({},f.rows.getNode('r1'));
    f.flush();
    assert.deepEqual(f.cells(),['New','9.00']);
    const timer=t.mock.method(f.window,'setTimeout');
    old.receiveData({});
    assert.equal(timer.mock.callCount(),0);
});

test('sort defers subtree projection and row edits never rebuild the struct', t => {
    const f = fixture(t, {two:true, empty:true});
    const rows = new Bag();
    for (let i = 0; i < 500; i++) rows.setItem(`r${i}`, null, {code:`R${i}`, amount:500-i});
    f.app.data.setItem('model.rows', rows);
    const hosts = [f.host, f.window.document.getElementById('second')];
    let structures = 0, projections = 0;
    // The grid reads its structure at the structpath address, without resolvers, when it rebuilds it.
    const getItem = f.app.data.getItem.bind(f.app.data);
    f.app.data.getItem = (path, ...rest) => { if (path === 'model.structure' && rest[1] === true) structures++; return getItem(path, ...rest); };
    t.after(() => { delete f.app.data.getItem; });
    for (const host of hosts) {
        const project = host.projectAttributes.bind(host);
        host.projectAttributes = (...args) => { projections++; return project(...args); };
    }
    const store = f.source._internal.gridCollectionView;
    store.sort('amount:a');
    f.flush();
    assert.equal(structures, 0);
    assert.equal(projections, 0, 'completion projects rows directly, not component attributes');
    assert.equal(hosts[0].shadowRoot.querySelector('tbody td').textContent,'R499');
    assert.equal(hosts[1].shadowRoot.querySelector('tbody td').textContent,'R0');
    rows.getNode('r499').setAttr({code:'Updated'});
    f.flush();
    assert.equal(structures, 0);
    assert.equal(hosts[0].shadowRoot.querySelector('tbody td').textContent,'Updated');
    assert.equal(hosts[1].shadowRoot.querySelector('tbody tr[data-row=r499]'), null, 'offscreen data does not create DOM');
    f.app.data.getItem('model.structure.view_0.rows_0').getNode('code').setAttr({name:'Renamed'});
    f.flush();
    assert.equal(structures, 2, 'a struct event rebuilds each consumer once');
    for (const host of hosts) assert.equal(host.shadowRoot.querySelector('th[data-field="code"]').textContent, 'Renamed');
});

test('ancestor replacement, emptying and disposal preserve binding ownership', t => {
    const f = fixture(t, {two:true});
    const second = f.window.document.getElementById('second');
    const rows = new Bag(); rows.setItem('new', null, {code:'New',amount:9});
    const model = new Bag(); model.setItem('rows',rows); model.setItem('structure',struct());
    f.app.data.setItem('model',model);
    f.flush();
    assert.deepEqual(f.cells(), ['New','9.00']);
    assert.equal(second.shadowRoot.querySelector('tbody td').textContent,'New');
    rows.clear();
    f.flush();
    assert.deepEqual(f.cells(), ['No rows']);
    const store = f.app.src.binding.collectionStore('model.rows','attributes');
    f.source.parentBag.popNode(f.source.label);
    rows.setItem('later',null,{code:'Later',amount:8});
    f.app.src.source.getNode('main.pane.second')._internal.gridCollectionView.sort('amount:d');
    f.flush();
    assert.deepEqual(f.cells(), ['No rows'], 'detached grid no longer receives store completion');
    assert.equal(second.shadowRoot.querySelector('tbody td').textContent,'Later');
});

test('views are Source-owned and share only the parent collection resource',t=>{
    const f=fixture(t,{two:true});
    const second=f.app.src.source.getNode('main.pane.second');
    assert.notEqual(f.source._internal.gridCollectionView,second._internal.gridCollectionView);
    assert.ok(f.source._internal.gridCollectionView, 'the view is in the node _internal object');
    assert.equal(Object.hasOwn(f.source,'gridCollectionView'), false, 'the view is not an own property of the node');
    assert.equal(f.source._internal.gridCollectionView.path,second._internal.gridCollectionView.path);
    assert.equal(f.app.src.binding.collectionView(f.source,'model.rows','attributes'),f.source._internal.gridCollectionView);
    assert.equal(f.rows.getNode('r1').getAttr('rowidx'),null);
});

for (const mode of ['values', 'attributes']) test(`${mode}: read-only Bag cells update without replacing rows`, t => {
    const f = fixture(t, {mode});
    assert.deepEqual(f.cells(), ['A', '12.50']);
    const original = f.host.shadowRoot.querySelector('tbody tr');
    if (mode === 'values') f.rows.getItem('r1').setItem('amount', 23);
    else f.rows.getNode('r1').setAttr({amount: 23});
    f.flush();
    assert.deepEqual(f.cells(), ['A', '23.00']);
    assert.equal(f.host.shadowRoot.querySelector('tbody tr'), original);
    assert.equal(f.host.shadowRoot.querySelector('input,[contenteditable]'), null);
});

test('sorting preserves accessible column titles and restores them when criteria change', t => {
    const f = fixture(t, {inline:true, rowHeaders:true, attrs:{columnFilters:true}});
    const header = field => f.host.shadowRoot.querySelector(`th[data-field="${field}"]`);
    const labels = () => ['code', 'amount'].map(field => header(field).getAttribute('aria-label'));
    const sort = (field, shiftKey = false) => {
        header(field).dispatchEvent(new f.window.MouseEvent('click', {bubbles:true, shiftKey}));
        f.flush();
    };
    assert.deepEqual(labels(), ['Code', 'Total amount']);
    sort('amount');
    assert.deepEqual(labels(), ['Code', 'Total amount, sort 1, ascending']);
    sort('amount');
    assert.deepEqual(labels(), ['Code', 'Total amount, sort 1, descending']);
    sort('code');
    assert.deepEqual(labels(), ['Code, sort 1, ascending', 'Total amount']);
    sort('amount', true);
    assert.deepEqual(labels(), ['Code, sort 1, ascending', 'Total amount, sort 2, ascending']);
    assert.equal(header('code').getAttribute('aria-sort'), 'ascending');
    assert.equal(header('amount').getAttribute('aria-sort'), null);
    assert.equal(header('amount').querySelector('.column-caption').textContent, 'Amount');
});

test('nested struct is installed as ordinary Data before the component renders', t => {
    const f = fixture(t, {inline: true, two: true, attrs:{columnFilters:true}});
    const header = f.host.shadowRoot.querySelector('th[data-field="amount"]');
    assert.equal(header.querySelector('.column-caption').textContent, 'Amount');
    assert.equal(header.querySelector('.column-filter').getAttribute('aria-label'), 'Filter Total amount');
    assert.equal(f.host.shadowRoot.querySelector('th[scope="colgroup"]').textContent, 'Numbers');
    assert.deepEqual(f.cells(), ['A', '12.50']);
    const path = f.source.getAttr('structpath');
    const second = f.app.src.source.getNode('main.pane.second').getAttr('structpath');
    f.flush();
    assert.notEqual(path, second);
    // The structure lives in the private area of its grid, named from the grid node: the same page gets the same path.
    assert.equal(path, `${f.source.workspaceDatapath}.struct`);
    assert.match(path, /^_gramlot\.workspace\.grid_\d+\.struct$/);
    const data = f.app.data.getItem(path);
    f.flush();
    assert.equal(data.constructor, Bag);
    assert.equal(data.getNodes()[1].staticValue.constructor, Bag);
    assert.equal(f.source.staticValue.getNodes().length, 0);
    data.getItem('view_0.rows_0').getNodes()[0].setAttr({name: 'Updated'});
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('th[data-field]').textContent, 'Updated');
    assert.equal(f.window.document.getElementById('second').shadowRoot.querySelector('th[data-field]').textContent, 'Code');
});

test('the nested struct path derives from the grid node: two pages built from the same Source use the same path', async t => {
    const paths = [];
    for (const page of [1, 2]) await t.test(`page ${page}`, st => { paths.push(fixture(st, {inline: true}).source.getAttr('structpath')); });
    assert.equal(paths[0], paths[1]);
});

test('insert, delete, replace store and retarget path follow the existing binding lifecycle', t => {
    const f = fixture(t);
    f.rows.setItem('r2', null, {code: 'B', amount: 7});
    f.flush();
    assert.deepEqual(f.cells(), ['A', '12.50', 'B', '7.00']);
    f.rows.popNode('r1');
    f.flush();
    assert.deepEqual(f.cells(), ['B', '7.00']);
    const replacement = new Bag(); replacement.setItem('r3', null, {code: 'C', amount: 0});
    f.app.data.setItem('model.rows', replacement);
    f.flush();
    assert.deepEqual(f.cells(), ['C', '0.00']);
    f.rows.setItem('stale', null, {code: 'Old', amount: 2});
    f.flush();
    assert.deepEqual(f.cells(), ['C', '0.00']);
    const other = new Bag(); other.setItem('r4', null, {code: 'D', amount: 5});
    f.app.data.setItem('other', other); f.source.setAttr({storepath: 'other'});
    f.flush();
    assert.deepEqual(f.cells(), ['D', '5.00']);
    const size = f.app.src.binding.router.size;
    f.source.parentBag.popNode(f.source.label);
    f.flush();
    assert.ok(f.app.src.binding.router.size < size);
    other.getNode('r4').setAttr({code: 'Changed'});
    f.flush();
    assert.deepEqual(f.cells(), ['D', '5.00']);
});

test('external struct changes and replacement update all sharing grids', t => {
    const f = fixture(t, {two: true});
    const s = f.app.data.getItem('model.structure');
    s.getNode('view_0.rows_0.code').setAttr({name: 'Identity'});
    f.flush();
    for (const id of ['first', 'second']) assert.equal(f.window.document.getElementById(id).shadowRoot.querySelector('th[data-field]').textContent, 'Identity');
    const next = emptyStruct(); next.getItem('view_0.rows_0').setItem('amount', null, {tag: 'cell', field: 'amount'});
    f.app.data.setItem('model.structure', next);
    f.flush();
    assert.deepEqual(f.cells(), ['12.5']);
});

test('the header is outside the rows viewport and both layouts expose one logical table', t => {
    const f = fixture(t);
    const root = f.host.shadowRoot, viewport = root.querySelector('.body-viewport');
    f.flush();
    assert.equal(viewport.contains(root.querySelector('thead')), false);
    assert.equal(viewport.contains(root.querySelector('tbody')), true);
    assert.equal(root.querySelectorAll('[role=table]').length, 1);
    assert.equal(root.querySelectorAll('table[role=presentation]').length, 2);
    assert.equal(root.querySelector('[role=table]').getAttribute('aria-colcount'), '2');
    assert.equal(root.querySelector('[role=table]').getAttribute('aria-rowcount'), '3');
    assert.equal(root.querySelector('tbody tr').getAttribute('aria-rowindex'), '3');
    assert.equal(root.querySelector('th[scope=colgroup]').getAttribute('aria-colindex'), '2');
    const widths = [...root.querySelectorAll('table')].map(table => [...table.querySelectorAll('col')].map(col => col.style.width));
    f.flush();
    assert.deepEqual(widths[0], widths[1]);
});

test('scroll/gutter synchronization has one geometry observer and releases pending work', t => {
    const f = fixture(t);
    const root = f.host.shadowRoot, body = root.querySelector('.body-viewport'), header = root.querySelector('.header-viewport');
    Object.defineProperties(body, {offsetWidth: {get: () => 320}, clientWidth: {get: () => 304}});
    body.getBoundingClientRect = () => ({width:319.5, height:200, top:0, left:0, right:319.5, bottom:200});
    f.layout.flush();
    f.flush();
    assert.equal(f.host.control.style.getPropertyValue('--grid-scrollbar-width'), '16px');
    assert.equal(f.host.control.style.getPropertyValue('--grid-viewport-width'), '303px', 'fractional width rounds down');
    body.scrollLeft = 74; body.dispatchEvent(new f.window.Event('scroll'));
    f.flush();
    assert.equal(header.scrollLeft, 74);
    const [observer] = f.layout.observers;
    f.flush();
    assert.equal(observer.targets.size, 2);
    observer.callback(); observer.callback();
    f.flush();
    assert.equal(f.layout.frames.size, 1);
    f.source.parentBag.popNode(f.source.label);
    f.flush();
    assert.equal(observer.targets.size, 0);
    assert.equal(f.layout.frames.size, 0);
    body.scrollLeft = 100; body.dispatchEvent(new f.window.Event('scroll'));
    f.flush();
    assert.equal(header.scrollLeft, 74);
});

test('rendering is read-only and a Source rebuild reuses the installed Data struct', t => {
    const f = fixture(t, {inline: true});
    let writes = 0;
    f.app.data.subscribe('grid-read-only-check', {any: () => writes++});
    const path = f.source.getAttr('structpath');
    f.source.setAttr({title: 'Read-only projection'});
    f.flush();
    assert.equal(writes, 0);
    f.app.src.renderer.freeze(f.source);
    f.rows.getNode('r1').setAttr({amount: 45});
    // Source freeze does not suspend Data projections.
    f.flush();
    assert.deepEqual(f.cells(), ['A', '45.00']);
    f.app.src.renderer.unfreeze(f.source);
    f.flush();
    assert.deepEqual([...f.window.document.getElementById('first').shadowRoot.querySelectorAll('tbody td')].map(td => td.textContent), ['A', '45.00']);
    assert.equal(f.source.getAttr('structpath'), path);
    assert.equal(writes, 1);
    f.app.data.unsubscribe('grid-read-only-check');
});

for (const empty of [false, true]) test(`nested struct (empty=${empty}) and external structpath conflict before Data installation`, t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const layout = layoutWindow(window);
    const app = new Gramlot({document: window.document, transport: false, collections: [inputs, layoutComponents, grid]});
    t.after(() => {app.dispose(); window.close();});
    const b = new GramlotBuilder(null, {collections: [inputs, layoutComponents, grid]});
    b.root.dataSetter({destination_path: 'sentinel', value: true});
    const s = b.root.grid({storepath: 'rows', structpath: 'columns', rowMode: 'values'}).struct();
    if (!empty) s.column({field: 'code'});
    assert.throws(() => app.src.startSource(b.toTytx()), /not both/);
    assert.equal(app.data.getNode('sentinel'), null);
});

test('empty rows, false, zero and HTML-like text remain distinct and inert', t => {
    const f = fixture(t, {empty: true});
    assert.deepEqual(f.cells(), ['No rows']);
    f.rows.setItem('r1', null, {code: '<img src=x onerror=alert(1)>', amount: 0});
    f.flush();
    assert.deepEqual(f.cells(), ['<img src=x onerror=alert(1)>', '0.00']);
    assert.equal(f.host.shadowRoot.querySelector('img'), null);
    const next = emptyStruct(); next.getItem('view_0.rows_0').setItem('flag', null, {tag: 'cell', field: 'flag', dtype: 'B'});
    f.rows.getNode('r1').setAttr({flag: false}); f.app.data.setItem('model.structure', next);
    f.flush();
    assert.deepEqual(f.cells(), ['false']);
});

test('wrong representations and resolvers fail without reads or writes', () => {
    let loads = 0;
    class Lazy extends BagResolver { load() { loads++; return 'loaded'; } }
    const rows = new Bag(); const data = new Bag(); data.setItem('rows', rows); data.setBackref(); rows.setItem('r1', new Lazy());
    assert.throws(() => new GridRows(new BagCollectionStore(data,'rows','attributes')).read([{field: 'code'}]), /loaded rows/);
    rows.popNode('r1');
    rows.setItem('r1', new Bag()); rows.getItem('r1').setItem('code', new Lazy());
    assert.throws(() => new GridRows(new BagCollectionStore(data,'rows','values')).read([{field: 'code'}]), /loaded cells/);
    assert.equal(loads, 0);
    assert.throws(() => new BagCollectionStore({}, 'rows', 'values'), /Bag/);
    assert.throws(() => new BagCollectionStore(data, '', 'values'), /Data path/);
    assert.throws(() => new BagCollectionStore(data,'rows',undefined), /rowMode/);
    rows.setItem('r1', 'bad');
    assert.throws(() => new GridRows(new BagCollectionStore(data,'rows','values')).read([]), /contain a Bag/);
});

test('struct rejects unknown attributes, duplicate fields and nested groups', () => {
    const bag = struct();
    bag.getNode('view_0.rows_0.code').setAttr({sum: true});
    assert.throws(() => new GridStructure(bag), /Unsupported.*sum/);
    const duplicate = struct(); duplicate.getItem('view_0.rows_0').setItem('again', null, {tag: 'cell', field: 'code'});
    assert.throws(() => new GridStructure(duplicate), /Duplicate grid field/);
    const nested = struct(); nested.getItem('view_0.rows_0').setItem('bad', struct(), {tag: 'colgroup', code: 'bad'});
    assert.throws(() => new GridStructure(nested), /Unsupported|scalar declaration/);
});

test('a Bag among the edit options is accepted only without a parent', () => {
    const independent = new Bag({a:'Alpha', b:'Beta'});
    const accepted = struct(); accepted.getNode('view_0.rows_0.code').setAttr({edit:{tag:'filteringSelect', values:independent}});
    const structure = new GridStructure(accepted);
    assert.equal(structure.columns.find(column => column.field === 'code').edit.values, independent);
    // Page Data keeps back references, so a sub Bag knows its parent.
    const data = new Bag({choices:new Bag({a:'Alpha'})}); data.setBackref(); const sub = data.getItem('choices');
    const owned = struct(); owned.getNode('view_0.rows_0.code').setAttr({edit:{tag:'filteringSelect', values:sub}});
    assert.throws(() => new GridStructure(owned), /edit option values holds a Bag with a parent; pass its path/);
    const nested = struct(); nested.getNode('view_0.rows_0.code').setAttr({edit:{config:{list:[sub]}}});
    assert.throws(() => new GridStructure(nested), /edit option config\.list\[0\] holds a Bag with a parent/);
});

test('invalid inline structure is rejected before preceding Data setters run', t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const layout = layoutWindow(window);
    const app = new Gramlot({document: window.document, transport: false, collections: [inputs, layoutComponents, grid]});
    t.after(() => {app.dispose(); window.close();});
    const b = new GramlotBuilder(null, {collections: [inputs, layoutComponents, grid]});
    b.root.dataSetter({destination_path: 'shouldNotExist', value: true});
    const g = b.root.grid({storepath: 'model.rows', rowMode: 'attributes'});
    const s = g.struct(); s.column({field: 'code'}); s.column({field: 'code'});
    assert.throws(() => app.src.startSource(b.toTytx()), /Duplicate grid field/);
    assert.equal(app.data.getNode('shouldNotExist'), null);
});


test('resizing writes the existing struct column and preserves both sharing grids and rows', t => {
    const f = fixture(t, {two: true});
    const bag = f.app.data.getItem('model.structure');
    f.flush();
    const row = f.host.shadowRoot.querySelector('tbody tr');
    const cell = row.cells[1];
    const node = bag.getNode('view_0.rows_0.amount');
    new GridStructure(bag, {data:f.app.data, path:'model.structure'}).setColumnWidth('amount', 211);
    f.flush();
    assert.equal(bag.getNode('view_0.rows_0.amount'), node);
    assert.equal(node.getAttr('width'), '211px');
    for (const id of ['first', 'second']) {
    f.flush();
        const root = f.window.document.getElementById(id).shadowRoot;
    f.flush();
        assert.equal(root.querySelectorAll('table')[0].querySelectorAll('col')[1].style.width, '211px');
        assert.equal(root.querySelectorAll('table')[1].querySelectorAll('col')[1].style.width, '211px');
    }
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('tbody tr'), row);
    assert.equal(row.cells[1], cell);
});

test('column movement changes Bag order and projects all sharing grids without replacing rows', t => {
    const f = fixture(t, {two:true});
    const bag = f.app.data.getItem('model.structure');
    const group = bag.getItem('view_0.rows_0');
    group.setItem('quantity', null, {tag:'cell',field:'quantity',name:'Quantity',width:'60px'});
    f.rows.getNode('r1').setAttr({quantity:3});
    const node = group.getNode('amount');
    f.flush();
    const row = f.host.shadowRoot.querySelector('tbody tr');
    new GridStructure(bag, {data:f.app.data, path:'model.structure'}).moveColumn('amount', 'quantity', true);
    f.flush();
    assert.deepEqual(group.getNodes().map(n => n.label), ['code','quantity','amount']);
    assert.equal(group.getNode('amount'), node);
    for (const id of ['first', 'second']) {
    f.flush();
        const root = f.window.document.getElementById(id).shadowRoot;
    f.flush();
        assert.deepEqual([...root.querySelectorAll('tbody td')].map(td=>td.textContent), ['A','3','12.50']);
    }
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('tbody tr'), row);
});


test('moving across a columnset preserves membership and splits/joins contiguous header bands', t => {
    const f = fixture(t);
    const bag = f.app.data.getItem('model.structure'), cells = bag.getItem('view_0.rows_0');
    cells.setItem('quantity', null, {tag:'cell',field:'quantity',columnset:'numbers'});
    const amount = cells.getNode('amount'), definitions = bag.getItem('info.columnsets');
    new GridStructure(bag, {data:f.app.data, path:'model.structure'}).moveColumn('code', 'amount', true);
    f.flush();
    assert.deepEqual(cells.getNodes().map(node=>node.getAttr('field')), ['amount','code','quantity']);
    assert.equal(cells.getNode('amount'), amount);
    assert.equal(amount.getAttr('columnset'), 'numbers');
    assert.equal(bag.getItem('info.columnsets'), definitions);
    assert.deepEqual([...f.host.shadowRoot.querySelectorAll('th[scope=colgroup]')].map(th=>th.textContent), ['Numbers','Numbers']);
    new GridStructure(bag, {data:f.app.data, path:'model.structure'}).moveColumn('code', 'quantity', true);
    f.flush();
    assert.equal(f.host.shadowRoot.querySelectorAll('th[scope=colgroup]').length, 1);
    assert.equal(f.host.shadowRoot.querySelector('th[scope=colgroup]').colSpan, 2);
});


test('built-in texts stay English with it-IT and emptyText replaces the empty text', t => {
    const f = fixture(t, {empty:true, locale:'it-IT', rowHeaders:true, rowResize:true});
    const root = f.host.shadowRoot;
    assert.deepEqual(f.cells(), ['No rows']);
    assert.match(root.querySelector('th[data-field=code]').title, /^Click: ascending \/ descending/);
    assert.equal(root.querySelector('th[data-field=code] .column-resize').title, 'Drag to resize · Arrow keys adjust width');
    assert.equal(root.querySelector('.row-heading .column-resize').title, 'Drag to resize · Arrow keys adjust width');
    f.rows.setItem('r1', null, {code:'A', amount:1}); f.flush();
    assert.equal(root.querySelector('tbody .row-height-handle').title, 'Drag to resize row · Double-click or Home resets · Arrow keys adjust height');
    f.source.setAttr({emptyText:'Nessuna anomalia'}); f.rows.clear(); f.flush();
    assert.deepEqual(f.cells(), ['Nessuna anomalia']);
});

test('emptyText overrides the English default with fr-FR', t => {
    const f = fixture(t, {empty:true, locale:'fr-FR', attrs:{emptyText:'Aucune ligne'}});
    assert.deepEqual(f.cells(), ['Aucune ligne']);
    f.source.setAttr({emptyText:null}); f.flush();
    assert.deepEqual(f.cells(), ['No rows']);
    assert.match(f.host.shadowRoot.querySelector('th[data-field=code]').title, /^Click: ascending/);
});

// Issue #110: autoHeight gives the grid the height of its rows; a max_height style or the enclosing pane caps it.
test('autoHeight marks the host and its style lets the rows give the height', t => {
    const f = fixture(t, {attrs:{autoHeight:true, max_height:'12em'}});
    assert.equal(f.host.hasAttribute('data-auto-height'), true);
    assert.equal(f.host.style.maxHeight, '12em');
    assert.match(gridStyles, /:host\(\[data-auto-height\]\) \{ display: flex; flex-direction: column; block-size: auto !important; max-block-size: 100%; \}/);
    assert.match(gridStyles, /:host\(\[data-auto-height\]\) \.body-viewport \{ min-block-size: var\(--gramlot-grid-row-height, 2rem\); \}/);
    f.source.setAttr({autoHeight:false}); f.flush();
    assert.equal(f.host.hasAttribute('data-auto-height'), false);
});

test('autoHeight hands vertical scrolling to the page only when the rows fit', t => {
    const f = fixture(t, {attrs:{autoHeight:true, max_height:'12em'}});
    const body = f.host.shadowRoot.querySelector('.body-viewport');
    Object.defineProperty(body, 'clientHeight', {value:160});
    f.layout.flush();
    assert.equal(body.style.overscrollBehaviorY, 'auto');
    for (let i=0; i<20; i++) f.rows.setItem('extra'+i, null, {code:'More', amount:i});
    f.flush();
    f.layout.flush();
    assert.equal(body.style.overscrollBehaviorY, '');
});

test('the empty text has the visible width and stays at the start edge', t => {
    const f = fixture(t, {empty:true});
    const text = f.host.shadowRoot.querySelector('td.empty > .empty-text');
    assert.equal(text.textContent, 'No rows');
    assert.match(gridStyles, /\.empty-text \{[^}]*position: sticky;[^}]*inline-size: var\(--grid-viewport-width, 100%\);/);
    assert.match(gridStyles, /\.empty \{[^}]*overflow: visible;/);
});

test('the body reserves no scrollbar gutter and has its own empty background token', () => {
    const viewport = /\.body-viewport \{[^}]*\}/.exec(gridStyles)[0];
    assert.doesNotMatch(viewport, /scrollbar-gutter/);
    assert.match(viewport, /background: var\(--gramlot-grid-empty-background, var\(--gramlot-surface-subtle, Canvas\)\);/);
});

test('legacy group colors and cell white_space project from struct Data', t => {
    const f = fixture(t), bag = f.app.data.getItem('model.structure');
    const row = f.host.shadowRoot.querySelector('tbody tr');
    bag.getNode('info.columnsets.numbers').setAttr({background:'rgb(20, 90, 60)',color:'white'});
    bag.getNode('view_0.rows_0.amount').setAttr({white_space:'pre-wrap'});
    f.flush();
    const band = f.host.shadowRoot.querySelector('th[scope=colgroup]');
    f.flush();
    assert.equal(band.style.background, 'rgb(20, 90, 60)');
    assert.equal(band.style.color, 'white');
    assert.equal(row.cells[1].style.whiteSpace, 'pre-wrap');
    assert.equal(row.cells[1].style.overflowWrap, 'break-word', 'wrap at break opportunities, not inside words');
    bag.getNode('view_0.rows_0.amount').setAttr({white_space:'normal'}); f.flush();
    assert.equal(row.cells[1].style.overflowWrap, 'break-word');
    bag.getNode('view_0.rows_0.amount').setAttr({white_space:'nowrap'}); f.flush();
    assert.equal(row.cells[1].style.overflowWrap, '');
    assert.equal(f.host.shadowRoot.querySelector('tbody tr'), row);
});

for (const mode of ['values', 'attributes']) test(`${mode}: row headers are generated ordinals and follow store indices`, t => {
    const f = fixture(t, {mode, rowHeaders:true});
    const headings = () => [...f.host.shadowRoot.querySelectorAll('tbody th[scope=row]')].map(cell => cell.textContent);
    const content = mode === 'values' ? new Bag({code:'B',amount:7}) : null;
    f.rows.setItem('r2', content, mode === 'attributes' ? {code:'B',amount:7} : {});
    f.flush();
    assert.deepEqual(headings(), ['1','2']);
    assert.deepEqual(f.cells(), ['A','12.50','B','7.00']);
    assert.equal(f.host.control.getAttribute('aria-colcount'), '3');
    assert.equal(f.host.shadowRoot.querySelector('tbody td').getAttribute('aria-colindex'), '2');
    const corner = f.host.shadowRoot.querySelector('thead .row-heading');
    f.flush();
    assert.equal(corner.rowSpan, 2);
    assert.equal(corner.querySelector('.column-resize').getAttribute('aria-label'), 'Resize row numbers');
    assert.equal(f.host.shadowRoot.querySelectorAll('col').length, 6);
    f.source._internal.gridCollectionView.moveRow(f.rows.getNode('r2').label,f.rows.getNode('r1').label);
    f.flush();
    assert.deepEqual(headings(), ['1','2']);
    assert.deepEqual(f.cells(), ['B','7.00','A','12.50']);
    f.rows.popNode('r1');
    f.flush();
    assert.deepEqual(headings(), ['1']);
    assert.deepEqual(f.cells(), ['B','7.00']);
    assert.equal(f.rows.getNode('r2').getAttr('rowHeight'), null);
    f.source.setAttr({rowHeaders:false});
    f.flush();
    assert.deepEqual(headings(), []);
    assert.deepEqual(f.cells(), ['B','7.00']);
    assert.equal(f.host.control.getAttribute('aria-colcount'), '2');
    f.source.setAttr({rowHeaders:true});
    f.flush();
    assert.deepEqual(headings(), ['1']);
    assert.deepEqual(f.cells(), ['B','7.00']);
});


function rowGesture(f) {
    const body = f.host.shadowRoot.querySelector('tbody');
    const row = body.querySelector('tr');
    const handle = row.querySelector('.row-height-handle');
    row.getBoundingClientRect = () => ({height:Math.max(32, Number.parseFloat(row.style.height) || 0)});
    const captured = new Set();
    handle.setPointerCapture = id => captured.add(id);
    handle.hasPointerCapture = id => captured.has(id);
    handle.releasePointerCapture = id => captured.delete(id);
    const pointer = (type, y, target = body) => {
        const event = new f.window.MouseEvent(type, {bubbles:true,button:0,clientY:y});
        Object.defineProperty(event, 'pointerId', {value:1});
        target.dispatchEvent(event);
    };
    const key = value => handle.dispatchEvent(new f.window.KeyboardEvent('keydown', {bubbles:true,key:value}));
    return {body,row,handle,captured,pointer,key};
}

for (const mode of ['values','attributes']) test(`${mode}: row heights belong to each Source grid, not shared Data`, t => {
    const f = fixture(t, {mode,two:true,rowResize:true});
    const g = rowGesture(f), node = f.rows.getNode('r1');
    const otherSource = f.app.src.source.getNode('main.pane.second');
    f.flush();
    const second = f.window.document.getElementById('second').shadowRoot.querySelector('tbody tr');
    f.flush();
    assert.notEqual(f.source._internal.gridRowLayout, otherSource._internal.gridRowLayout);
    assert.ok(f.source._internal.gridRowLayout, 'the row layout is in the node _internal object');
    assert.equal(Object.hasOwn(f.source, 'gridRowLayout'), false, 'the row layout is not an own property of the node');
    const originalData = JSON.stringify(f.rows.getNodes().map(node => [node.label, node.attr, node.staticValue instanceof Bag ? node.staticValue.getNodes().map(cell => [cell.label,cell.staticValue]) : node.staticValue]));
    g.pointer('pointerdown', 32, g.handle); g.pointer('pointermove', 82);
    f.flush();
    assert.equal(g.row.style.height, '82px');
    assert.equal(f.source._internal.gridRowLayout.height(node.label), null, 'preview is not committed');
    assert.equal(second.style.height, '');
    g.pointer('pointerup', 82);
    f.flush();
    assert.equal(f.source._internal.gridRowLayout.height(node.label), 82);
    assert.equal(otherSource._internal.gridRowLayout.height(node.label), null);
    assert.equal(JSON.stringify(f.rows.getNodes().map(node => [node.label, node.attr, node.staticValue instanceof Bag ? node.staticValue.getNodes().map(cell => [cell.label,cell.staticValue]) : node.staticValue])), originalData);
    g.pointer('pointerdown', 82, g.handle); g.pointer('pointermove', 120); g.key('Escape');
    assert.equal(g.row.style.height, '82px');
    assert.equal(g.captured.size, 0);
    g.pointer('pointerdown', 82, g.handle); g.pointer('pointermove', 120); g.pointer('pointercancel', 120);
    assert.equal(g.row.style.height, '82px');
    assert.equal(g.captured.size, 0);
    g.key('ArrowDown');
    f.flush();
    assert.equal(g.row.style.height, '92px');
    g.key('ArrowUp');
    f.flush();
    assert.equal(g.row.style.height, '82px');
    g.key('Home');
    f.flush();
    assert.equal(g.row.style.height, '');
    g.pointer('pointerdown', 32, g.handle); g.pointer('pointerup', 10);
    f.flush();
    assert.equal(g.row.getBoundingClientRect().height, 32, 'content is the minimum');
    assert.equal(f.source._internal.gridRowLayout.height(node.label), null, 'a gesture with no size change keeps automatic height');
    g.handle.dispatchEvent(new f.window.MouseEvent('dblclick', {bubbles:true}));
    f.flush();
    assert.equal(f.source._internal.gridRowLayout.height(node.label), null);
});

test('row heights survive updates, DOM moves and a replacement keeping the key; removal clears their state', t => {
    const f = fixture(t, {rowResize:true});
    const g = rowGesture(f), node = f.rows.getNode('r1'), layout = f.source._internal.gridRowLayout;
    g.pointer('pointerdown', 32, g.handle); g.pointer('pointerup', 80);
    f.rows.getNode('r1').setAttr({amount:17});
    f.flush();
    assert.equal(g.row.style.height, '80px');
    f.app.data.getItem('model.structure').getNode('view_0.rows_0.code').setAttr({name:'Identity'});
    f.flush();
    assert.equal(g.row.style.height, '80px');
    const parent = f.host.parentElement;
    g.pointer('pointerdown', 80, g.handle); g.pointer('pointermove', 120);
    f.host.remove();
    assert.equal(g.captured.size, 0);
    assert.equal(g.row.style.height, '80px');
    parent.append(f.host);
    f.flush();
    assert.equal(f.source._internal.gridRowLayout, layout);
    assert.equal(g.row.style.height, '80px');
    g.pointer('pointerdown', 80, g.handle); g.pointer('pointermove', 100);
    f.rows.popNode('r1');
    f.flush();
    assert.equal(g.captured.size, 0);
    assert.equal(layout.height(node.label), null);
    f.rows.setItem('r1', null, {code:'New',amount:1});
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').style.height, '');
    const newNode = f.rows.getNode('r1'); layout.setHeight(newNode.label, 90);
    const replacement = new Bag(); replacement.setItem('r1', null, {code:'Replacement',amount:2});
    f.app.data.setItem('model.rows', replacement);
    f.flush();
    assert.equal(layout.height(replacement.getNode('r1').label), 90, 'the row key keeps its height across a replacement');
    const other = new Bag(); other.setItem('r2', null, {code:'Other',amount:3});
    f.app.data.setItem('model.rows', other);
    f.flush();
    assert.equal(layout.height(newNode.label), null);
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').style.height, '');
});


function rowDrag(f) {
    const dataTransfer = {effectAllowed:'none',dropEffect:'none',setData() {}};
    return (target, type, clientY = 0) => {
        const event = new f.window.Event(type, {bubbles:true,cancelable:true});
        Object.defineProperties(event, {dataTransfer:{value:dataTransfer},clientY:{value:clientY},relatedTarget:{value:null}});
        target.dispatchEvent(event);
        return event;
    };
}
for (const mode of ['values','attributes']) test(`${mode}: selfDragRows changes indices only, retaining rows and individual heights`, t => {
    const f = fixture(t, {mode,two:true,rowHeaders:true,rowResize:true,selfDragRows:true});
    for (const [label,code] of [['r2','B'],['r3','C']]) f.rows.setItem(label,
        mode === 'values' ? new Bag({code,amount:2}) : null, mode === 'attributes' ? {code,amount:2} : {});
    f.flush();
    const nodes = f.rows.getNodes(), rows = [...f.host.shadowRoot.querySelectorAll('tbody tr')];
    const layout = f.source._internal.gridRowLayout;
    layout.setHeight(nodes[0].label, 91);
    f.source.setAttr({rowHeaders:true});
    const drag = rowDrag(f);
    drag(rows[0], 'dragstart');
    drag(rows[2], 'dragover', 1);
    f.flush();
    assert.equal(rows[2].dataset.rowDrop, 'after');
    drag(rows[2], 'drop', 1);
    f.flush();
    assert.deepEqual(f.rows.getNodes(), nodes, 'physical Bag order is unchanged');
    assert.deepEqual(nodes.map(node => node.getAttr('rowidx')), [null,null,null]);
    assert.equal(f.host.shadowRoot.querySelector('tbody tr:last-child'), rows[0]);
    assert.equal(rows[0].style.height, '91px');
    assert.deepEqual([...f.host.shadowRoot.querySelectorAll('.row-number')].map(n=>n.textContent), ['1','2','3']);
    const other = f.window.document.getElementById('second').shadowRoot;
    f.flush();
    assert.equal(other.querySelector('tbody tr:last-child').dataset.row, 'r3');
    assert.equal(other.querySelector('tbody tr:last-child').style.height, '');
    assert.equal(f.host.shadowRoot.querySelector('[data-row-drop],.row-dragging'), null);
    drag(rows[0], 'dragstart'); drag(rows[1], 'drop', -1);
    f.flush();
    assert.deepEqual(f.rows.getNodes(), nodes);
    assert.deepEqual(nodes.map(node => node.getAttr('rowidx')), [null,null,null], 'drag does not write business metadata');
    drag(rows[0], 'dragstart'); drag(rows[0], 'drop', 1); drag(rows[0], 'dragend');
    f.flush();
    assert.deepEqual(f.rows.getNodes(), nodes, 'self drop is a no-op');
});

test('selfDragRows is opt-in, rejects foreign-grid drops and cancels when disabled or retargeted', t => {
    const f = fixture(t, {two:true,rowResize:true});
    f.rows.setItem('r2', null, {code:'B',amount:2});
    f.flush();
    const rows = [...f.host.shadowRoot.querySelectorAll('tbody tr')], nodes = f.rows.getNodes(), drag=rowDrag(f);
    f.flush();
    assert.equal(rows[0].draggable, false);
    assert.equal(drag(rows[0], 'dragstart').defaultPrevented, true);
    f.source.setAttr({selfDragRows:true});
    f.flush();
    assert.equal(rows[0].draggable, true);
    drag(rows[0], 'dragstart');
    f.flush();
    const other = f.window.document.getElementById('second').shadowRoot.querySelector('tbody tr:last-child');
    f.flush();
    assert.equal(drag(other, 'dragover', 1).defaultPrevented, false);
    drag(other, 'drop', 1);
    f.flush();
    assert.deepEqual(f.rows.getNodes(), nodes);
    f.source.setAttr({selfDragRows:false});
    drag(rows[1], 'drop', 1);
    f.flush();
    assert.deepEqual(f.rows.getNodes(), nodes);
    assert.equal(f.host.shadowRoot.querySelector('.row-dragging'), null);
    f.source.setAttr({selfDragRows:true});
    f.flush();
    assert.equal(drag(rows[0].querySelector('.row-height-handle'), 'dragstart').defaultPrevented, true);
    drag(rows[0], 'dragstart'); drag(rows[1], 'dragover', 1);
    const replacement = new Bag(); replacement.setItem('fresh', null, {code:'Fresh',amount:1});
    f.app.data.setItem('model.rows', replacement);
    f.flush();
    drag(f.host.shadowRoot.querySelector('tbody tr'), 'drop', 1);
    f.flush();
    assert.deepEqual(f.rows.getNodes(), nodes);
    assert.deepEqual(replacement.getNodes().map(n=>n.label), ['fresh']);
});


for (const mode of ['values', 'attributes']) test(`${mode}: multicolumn headers share typed store order and drag switches to manual`, t => {
    const f = fixture(t, {mode,two:true,selfDragRows:true,rowResize:true});
    for (const [label, code, amount] of [['r2','B',2],['r3','A',100],['r4','A',2]]) {
        f.rows.setItem(label, mode === 'values' ? new Bag({code,amount}) : null,
            mode === 'attributes' ? {code,amount} : {});
    }
    const physical = f.rows.getNodes();
    f.flush();
    const original = [...f.host.shadowRoot.querySelectorAll('tbody tr')];
    f.flush();
    const labels = host => [...host.shadowRoot.querySelectorAll('tbody tr')].map(row => row.dataset.row);
    f.flush();
    const header = field => f.host.shadowRoot.querySelector(`th[data-field=${field}]`);
    const click = (field, shiftKey = false) => header(field).dispatchEvent(new f.window.MouseEvent('click', {bubbles:true,shiftKey}));
    click('code'); click('amount', true);
    f.flush();
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'code:a,amount:a');
    assert.deepEqual(labels(f.host), ['r4','r1','r3','r2']);
    assert.deepEqual(labels(f.window.document.getElementById('second')), ['r1','r2','r3','r4']);
    assert.equal(header('code').getAttribute('aria-sort'), 'ascending');
    assert.equal(header('amount').dataset.sortPriority, '2');
    assert.equal(header('amount').getAttribute('aria-sort'), null);
    click('amount', true);
    f.flush();
    assert.deepEqual(labels(f.host), ['r3','r1','r4','r2']);
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'code:a,amount:d');
    // Values are live; numbers are compared before their displayed 0.00 formatting.
    if (mode === 'values') f.rows.getItem('r1').setItem('amount', 200);
    else f.rows.getNode('r1').setAttr({amount:200});
    f.flush();
    assert.deepEqual(labels(f.host), ['r1','r3','r4','r2']);
    const drag = rowDrag(f);
    drag(original[0], 'dragstart'); drag(original[1], 'drop', 1);
    f.flush();
    assert.deepEqual(labels(f.host), ['r3','r4','r2','r1']);
    assert.equal(f.source._internal.gridCollectionView.sortedBy, '');
    assert.equal(f.host.shadowRoot.querySelector('[data-sort-priority]'), null);
    assert.equal(f.window.document.getElementById('second').shadowRoot.querySelector('[data-sort-priority]'), null);
    assert.deepEqual(f.rows.getNodes(), physical);
    assert.equal(f.host.shadowRoot.querySelector('tbody tr:last-child'), original[0]);
    header('amount').dispatchEvent(new f.window.KeyboardEvent('keydown', {key:'Enter',bubbles:true}));
    f.flush();
    assert.deepEqual(labels(f.host), ['r4','r2','r3','r1']);
    header('amount').dispatchEvent(new f.window.KeyboardEvent('keydown', {key:' ',bubbles:true}));
    f.flush();
    assert.deepEqual(labels(f.host), ['r1','r3','r4','r2']);
});

test('view sort survives detach, struct changes and store replacement; resize does not sort', t => {
    const f = fixture(t, {selfDragRows:true});
    f.rows.setItem('r2', null, {code:'B',amount:2});
    f.flush();
    const header = f.host.shadowRoot.querySelector('th[data-field=amount]');
    header.click();
    const parent = f.host.parentElement;
    f.host.remove();
    f.source._internal.gridCollectionView.sort('code:d');
    parent.append(f.host);
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('th[data-field=code]').getAttribute('aria-sort'), 'descending');
    f.app.data.getItem('model.structure').getNode('view_0.rows_0.code').setAttr({name:'Identity'});
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('th[data-field=code]').getAttribute('aria-sort'), 'descending');
    f.host.shadowRoot.querySelector('.column-resize').click();
    f.flush();
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'code:d');
    const replacement = new Bag(); replacement.setItem('x', null, {code:'X',amount:1});
    f.app.data.setItem('model.fresh', replacement);
    f.source.setAttr({storepath:'.fresh'});
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('th[data-field=code]').dataset.sortDirection,'descending');
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').dataset.row, 'x');
    f.source._internal.gridCollectionView.sort('code:a');
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').dataset.row, 'x');
});


test('two grids keep independent filters and both react to shared values',t=>{
    const f=fixture(t,{two:true});f.rows.setItem('r2',null,{code:'B',amount:2});f.flush();
    const second=f.window.document.getElementById('second');
    const other=f.app.src.source.getNode('main.pane.second')._internal.gridCollectionView;
    f.source._internal.gridCollectionView.applyFilter({value:'A',columns:['code'],dtype:'T',locale:'en-GB'});
    other.applyFilter({value:'^B$',columns:['code'],dtype:'T',locale:'en-GB'});
    f.flush();assert.deepEqual(f.cells(),['A','12.50']);
    assert.equal(second.shadowRoot.querySelector('tbody td').textContent,'B');
    f.rows.getNode('r2').setAttr({code:'AA'});f.flush();
    assert.equal(f.host.shadowRoot.querySelectorAll('tbody tr[data-row]').length,2);
    assert.equal(second.shadowRoot.querySelectorAll('tbody tr[data-row]').length,0);
    assert.equal(other.filter.value,'^B$');
    assert.equal(f.rows.parentNode.getAttr('filter'),null);
});


test('resident viewport bounds DOM work, reads offscreen edits on entry and preserves independent views', t => {
    const f = fixture(t, {empty:true, two:true, rowHeaders:true, rowResize:true});
    const rows = new Bag();
    for (let i=0;i<1000;i++) rows.setItem(`r${i}`,null,{code:`R${i}`,amount:i});
    f.app.data.setItem('model.rows',rows); f.flush();
    const body = f.host.shadowRoot.querySelector('.body-viewport');
    Object.defineProperty(body,'clientHeight',{value:320});
    Object.defineProperty(body,'scrollHeight',{get:()=>f.source._internal.gridRowLayout.totalHeight});
    f.layout.flush();
    assert.ok(f.host.shadowRoot.querySelectorAll('tbody tr').length < 40);
    assert.equal(f.host.control.getAttribute('aria-rowcount'),'1002');
    const layout = f.source._internal.gridRowLayout;
    layout.setHeight(rows.getNode('r500').label,96);
    rows.getNode('r500').setAttr({code:'Offscreen update'}); f.flush();
    body.scrollTop=layout.offset(500); body.dispatchEvent(new f.window.Event('scroll')); f.layout.flush();
    const row=f.host.shadowRoot.querySelector('tr[data-row=r500]');
    assert.equal(row.querySelector('td').textContent,'Offscreen update');
    assert.equal(row.style.height,'96px');
    assert.equal(row.getAttribute('aria-rowindex'),'503');
    assert.equal(row.querySelector('.row-number').textContent,'501');
    assert.equal(f.host.shadowRoot.querySelector('tr[data-row=r0]'),null);
    const second=f.window.document.getElementById('second');
    assert.equal(second.shadowRoot.querySelector('tbody tr').dataset.row,'r0');
    f.source._internal.gridCollectionView.applyFilter({value:'= 500',columns:['amount'],dtype:'N',locale:'en-US'}); f.flush();
    assert.equal(f.host.shadowRoot.querySelectorAll('tbody tr').length,1);
    assert.equal(body.scrollTop,0);
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').dataset.row,'r500');
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').style.height,'96px');
    assert.equal(second.control.getAttribute('aria-rowcount'),'1002');
    f.source._internal.gridCollectionView.applyFilter(null); f.source._internal.gridCollectionView.sort('amount:d'); f.flush();
    assert.equal(f.host.shadowRoot.querySelector('tbody tr').dataset.row,'r999');
    assert.equal(rows.getNodes()[0].label,'r0');
    body.scrollTop=layout.totalHeight; body.dispatchEvent(new f.window.Event('scroll')); f.layout.flush();
    assert.ok(f.host.shadowRoot.querySelector('tr[data-row=r0]'));
    assert.ok(f.host.shadowRoot.querySelectorAll('tbody tr').length < 40);
    f.source.parentBag.popNode(f.source.label);
    assert.equal(f.layout.frames.size,0,'unmount cancels pending viewport work');
});


test('row number width is local geometry, survives view changes and shares resize gestures', t => {
    const f = fixture(t, {two:true,rowHeaders:true});
    const head = f.host.shadowRoot.querySelector('thead');
    const header = head.querySelector('.row-heading');
    const handle = header.querySelector('.column-resize');
    header.getBoundingClientRect = () => ({width:60});
    header.querySelector('.row-number-measure').getBoundingClientRect = () => ({width:58});
    handle.dispatchEvent(new f.window.KeyboardEvent('keydown', {key:'ArrowRight',bubbles:true}));
    assert.equal(f.source._internal.gridRowLayout.headerWidth, 70);
    assert.equal(f.app.src.source.getNode('main.pane.second')._internal.gridRowLayout.headerWidth, null);
    handle.dispatchEvent(new f.window.KeyboardEvent('keydown', {key:'ArrowLeft',bubbles:true}));
    assert.equal(f.source._internal.gridRowLayout.headerWidth, 58, 'cannot clip the measured ordinal');
    const captured = new Set();
    head.setPointerCapture = id => captured.add(id);
    head.hasPointerCapture = id => captured.has(id);
    head.releasePointerCapture = id => captured.delete(id);
    const pointer = (type,x,target=head) => {
        const event = new f.window.MouseEvent(type, {bubbles:true,clientX:x,button:0});
        Object.defineProperty(event,'pointerId',{value:1}); target.dispatchEvent(event);
    };
    pointer('pointerdown',60,handle); pointer('pointermove',100);
    assert.equal(f.source._internal.gridRowLayout.headerWidth,58,'preview does not commit');
    pointer('pointercancel',100);
    assert.equal(f.source._internal.gridRowLayout.headerWidth,58);
    pointer('pointerdown',60,handle); pointer('pointerup',100);
    assert.equal(f.source._internal.gridRowLayout.headerWidth,100);
    f.source.setAttr({sortedBy:'code:d'}); f.flush();
    assert.equal(f.source._internal.gridRowLayout.headerWidth,100);
    assert.equal(f.app.data.getItem('model.structure').getItem('view_0.rows_0').getNodes().length,2);
});


test('server windows request missing ranges, render global ordinals and delegate multi-sort', t => {
    const f = fixture(t, {empty:true, rowHeaders:true});
    const rows = start => {
        const bag = new Bag();
        for (let i=start; i<start+200; i++) bag.setItem(`r${i}`, null, {code:`R${i}`, amount:i});
        return bag;
    };
    f.app.data.setItem('model.window', new Bag({start:0, total:500000, revision:1, sortedBy:''}));
    f.source.setAttr({windowInfo:'^.window', viewport:'^.viewport', sortRequest:'^.sortRequest'});
    f.app.data.setItem('model.rows', rows(0));
    f.flush();
    const body = f.host.shadowRoot.querySelector('.body-viewport');
    Object.defineProperty(body, 'clientHeight', {value:320});
    Object.defineProperty(body, 'scrollHeight', {get:()=>f.source._internal.gridRowLayout.totalHeight});
    f.layout.flush();
    body.dispatchEvent(new f.window.KeyboardEvent('keydown', {key:'End', bubbles:true}));
    f.layout.flush();
    assert.deepEqual(f.app.data.getItem('model.viewport'), {start:499800, count:200});
    assert.equal(f.host.control.getAttribute('aria-busy'), 'true');
    assert.equal(f.host.shadowRoot.querySelector('.loading-status').hidden, false);
    assert.equal(f.host.shadowRoot.querySelector('.empty'), null, 'an unloaded window is not an empty result');
    f.app.data.setItem('model.window', new Bag({start:499800,total:500000,revision:1,sortedBy:''}));
    f.app.data.setItem('model.rows', rows(499800));
    f.flush(); f.layout.flush();
    assert.ok(f.host.shadowRoot.querySelector('tr[data-row=r499999]'));
    assert.equal(f.host.shadowRoot.querySelector('tr[data-row=r499999] .row-number').textContent, '500000');
    assert.equal(f.host.control.getAttribute('aria-busy'), null);
    assert.equal(f.host.shadowRoot.querySelector('.loading-status').hidden, true);
    body.dispatchEvent(new f.window.KeyboardEvent('keydown', {key:'Home', bubbles:true}));
    f.layout.flush();
    assert.equal(f.host.shadowRoot.querySelector('.loading-status').hidden, false, 'backward scrolling also shows loading');
    assert.equal(f.host.shadowRoot.querySelector('.empty'), null);
    assert.ok(f.host.shadowRoot.querySelectorAll('tbody tr').length < 40);
    const header = field => f.host.shadowRoot.querySelector(`th[data-field=${field}]`);
    header('amount').dispatchEvent(new f.window.MouseEvent('click', {bubbles:true}));
    assert.equal(f.app.data.getItem('model.sortRequest'), 'amount:a');
    assert.equal(f.source._internal.gridCollectionView.sortedBy, '', 'loaded rows are never locally sorted');
    f.app.data.setItem('model.window', new Bag({start:0,total:500000,revision:2,sortedBy:'amount:a'}));
    f.app.data.setItem('model.rows', rows(0)); f.flush(); f.layout.flush();
    assert.equal(body.scrollTop, 0);
    header('code').dispatchEvent(new f.window.MouseEvent('click', {bubbles:true,shiftKey:true}));
    assert.equal(f.app.data.getItem('model.sortRequest'), 'amount:a,code:a');
    header('amount').dispatchEvent(new f.window.MouseEvent('click', {bubbles:true,shiftKey:true}));
    assert.equal(f.app.data.getItem('model.sortRequest'), 'amount:d');
});


test('missing first windows, empty results and return to resident data have distinct feedback', t => {
    const f = fixture(t, {empty:true});
    const status = f.host.shadowRoot.querySelector('[role=status]');
    f.app.data.setItem('model.window', new Bag({start:0,total:1000,revision:1,sortedBy:''}));
    f.source.setAttr({windowInfo:'^.window',viewport:'^.viewport'});
    f.flush(); f.layout.flush();
    assert.equal(status.hidden, false);
    assert.equal(status.getAttribute('aria-label'), 'Loading…');
    assert.equal(status.querySelector('svg').getAttribute('aria-hidden'), 'true');
    assert.equal(f.host.shadowRoot.querySelector('.empty'), null);
    assert.equal(f.host.shadowRoot.querySelectorAll('tbody tr').length, 0, 'loading creates no fake data row');
    f.app.data.setItem('model.window', new Bag({start:0,total:0,revision:2,sortedBy:''}));
    f.flush(); f.layout.flush();
    assert.equal(status.hidden, true);
    assert.deepEqual(f.cells(), ['No rows']);
    assert.equal(f.host.control.hasAttribute('aria-busy'), false);
    f.app.data.setItem('model.window', new Bag({start:0,total:1000,revision:3,sortedBy:''}));
    f.flush(); f.layout.flush();
    assert.equal(status.hidden, false);
    f.app.data.setItem('model.window', null);
    f.rows.setItem('r1',null,{code:'Ready',amount:1});
    f.flush(); f.layout.flush();
    assert.equal(status.hidden, true);
    assert.equal(f.host.control.hasAttribute('aria-busy'), false);
    assert.deepEqual(f.cells(), ['Ready','1.00']);
});


test('windowInfo is read at its address: a change inside the Bag and a replacement redraw the grid', t => {
    const f = fixture(t, {empty:true});
    const status = f.host.shadowRoot.querySelector('[role=status]');
    const first = new Bag({start:0,total:1000,revision:1,sortedBy:''});
    f.app.data.setItem('model.window', first);
    f.source.setAttr({windowInfo:'^.window',viewport:'^.viewport'});
    f.flush(); f.layout.flush();
    assert.equal(status.hidden, false);
    first.setItem('total', 0); f.flush(); f.layout.flush();
    assert.equal(status.hidden, true, 'a change inside the window Bag reaches the grid');
    assert.deepEqual(f.cells(), ['No rows']);
    f.app.data.setItem('model.window', new Bag({start:0,total:1000,revision:2,sortedBy:''}));
    f.flush(); f.layout.flush();
    assert.equal(status.hidden, false, 'a replacement at the address reaches the grid');
    first.setItem('total', 0); f.flush(); f.layout.flush();
    assert.equal(status.hidden, false, 'the replaced Bag is not read');
    // A silent replacement (no Data event) is read by the next window draw: its new revision asks again.
    f.app.data.setItem('model.viewport', null); f.flush(); f.layout.flush();
    assert.equal(f.app.data.getItem('model.viewport'), null);
    f.app.data.setItem('model.window', new Bag({start:0,total:1000,revision:3,sortedBy:''}), null, '>', false, true, null, false, false);
    f.host.shadowRoot.querySelector('.body-viewport').dispatchEvent(new f.window.Event('scroll')); f.flush(); f.layout.flush();
    assert.equal(f.app.data.getItem('model.viewport').start, 0);
    assert.throws(() => f.source.setAttr({windowInfo:new Bag({start:0,total:1,revision:1,sortedBy:''})}), /is not a Data path/);
});


test('external loading and missing windows share one indicator without clearing each other', t => {
    const f=fixture(t,{empty:true});
    f.app.data.setItem('model.loading',true);
    f.app.data.setItem('model.window',new Bag({start:0,total:1000,revision:1,sortedBy:''}));
    f.source.setAttr({loading:'^.loading',windowInfo:'^.window',viewport:'^.viewport'});
    f.flush();f.layout.flush();
    f.app.data.setItem('model.loading',false);f.flush();
    assert.equal(f.host.control.getAttribute('aria-busy'),'true','missing window is still pending');
    f.app.data.setItem('model.loading',true);
    f.app.data.setItem('model.window',null);f.flush();
    assert.equal(f.host.control.getAttribute('aria-busy'),'true','resident producer is still pending');
    assert.equal(f.host.shadowRoot.querySelectorAll('.loading-status').length,1);
    assert.equal(f.host.shadowRoot.querySelector('.empty'),null);
    f.app.data.setItem('model.loading',false);f.flush();
    assert.equal(f.host.control.hasAttribute('aria-busy'),false);
    assert.deepEqual(f.cells(),['No rows']);
});


test('max_height limits cell content from struct Data without replacing its scroll viewport',t=>{
    const f=fixture(t),bag=f.app.data.getItem('model.structure');
    const column=bag.getNode('view_0.rows_0.code');
    column.setAttr({white_space:'pre-wrap',max_height:'96px'});f.flush();
    const td=f.host.shadowRoot.querySelector('td[data-field=code]'),content=td.firstElementChild;
    assert.equal(td.style.getPropertyValue('--grid-cell-max-height'),'96px');
    assert.ok(content.classList.contains('cell-scroll'));assert.equal(content.tabIndex,0);
    content.scrollTop=20;
    f.rows.getNode('r1').setAttr({amount:25});f.flush();
    assert.equal(td.firstElementChild,content);assert.equal(content.scrollTop,20);
    f.rows.getNode('r1').setAttr({code:'First\nSecond'});f.flush();
    assert.equal(td.firstElementChild,content);assert.equal(content.textContent,'First\nSecond');
    column.setAttr({max_height:null});f.flush();
    assert.equal(td.style.getPropertyValue('--grid-cell-max-height'),'');
    assert.equal(content.classList.contains('cell-scroll'),false);
    assert.equal(content.hasAttribute('tabindex'),false);
    for (const max_height of ['-1px','50%','auto','calc(2rem)',12]) {
        column.setAttr({max_height});
        assert.throws(()=>new GridStructure(bag),/max_height/);
    }
});

for (const mode of ['values','attributes']) test(`${mode}: dynamic external check sets preserve records and synchronize views`, t => {
    const f = fixture(t,{mode,two:true});
    const columns = f.app.data.getItem('model.structure.view_0.rows_0');
    const originalRow = f.host.shadowRoot.querySelector('tr[data-row="r1"]');
    f.app.data.setItem('model.sets',new Bag({john:'',mark:'',fred:''}));
    const recordBefore = f.rows.toTytx();
    for (const seller of ['john','mark','fred']) columns.setItem(seller,null,
        {tag:'cell',field:seller,name:seller,check:'multiple',checked:`^.sets.${seller}`,checkedField:'code'});
    f.flush();
    assert.equal(f.host.shadowRoot.querySelector('tr[data-row="r1"]'),originalRow);
    const checkbox = (host,seller) => host.shadowRoot.querySelector(`td[data-field="${seller}"] input`);
    const john = checkbox(f.host,'john'); john.click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'A');
    assert(checkbox(f.window.document.getElementById('second'),'john').checked);
    checkbox(f.host,'fred').click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.fred'),'A');
    f.app.data.setItem('model.sets.john','AA'); f.flush(); assert.equal(john.checked,false);
    f.app.data.setItem('model.sets.john','A,AA'); f.flush(); assert.equal(john.checked,true);
    john.click(); f.flush(); assert.equal(f.app.data.getItem('model.sets.john'),'AA');
    f.app.data.setItem('model.sets.john','A'); f.flush();john.click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'');
    assert.equal(f.rows.toTytx(),recordBefore);
    columns.popNode('fred');f.flush();assert.equal(checkbox(f.host,'fred'),null);
    assert.equal(f.app.data.getItem('model.sets.fred'),'A');
    f.host.remove(); f.app.data.setItem('model.sets.john','A');
    f.window.document.getElementById('gramlot-root').append(f.host);f.flush();
    assert.equal(checkbox(f.host,'john').checked,true);
});

// Issue #93: the header checkbox of a multiple column checks or unchecks every row of the current view.
test('the header checkbox of a multiple column checks the view rows and shows the partial state', t => {
    const f = fixture(t);
    f.rows.setItem('r2',null,{code:'B',amount:1}); f.rows.setItem('r3',null,{code:'C',amount:2});
    f.app.data.setItem('model.sets',new Bag({john:'',mark:'A,B',solo:''}));
    const columns = f.app.data.getItem('model.structure.view_0.rows_0');
    for (const seller of ['john','mark']) columns.setItem(seller,null,
        {tag:'cell',field:seller,name:seller,check:'multiple',checked:`^.sets.${seller}`,checkedField:'code'});
    columns.setItem('solo',null,{tag:'cell',field:'solo',name:'solo',check:'single',checked:'^.sets.solo',checkedField:'code'});
    f.flush();
    const header = seller => f.host.shadowRoot.querySelector(`th[data-field="${seller}"] input.grid-set-check-all`);
    const state = seller => [header(seller).checked, header(seller).indeterminate];
    assert.equal(header('solo'),null);
    assert.equal(header('john').getAttribute('aria-label'),'john: Check or uncheck all rows');
    assert.deepEqual(state('john'),[false,false]);
    assert.deepEqual(state('mark'),[false,true]);
    header('john').click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'A,B,C');
    assert.deepEqual(state('john'),[true,false]);
    assert.equal(f.host.shadowRoot.querySelector('th[data-field="john"]').hasAttribute('data-sort-direction'),false);
    f.app.data.setItem('model.sets.john','A'); f.flush();
    assert.deepEqual(state('john'),[false,true]);
    header('john').click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'A,B,C');
    header('john').click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'');
    // Only the rows of the view change: IDs outside it stay in the set.
    f.app.data.setItem('model.sets.john','C'); f.source.setAttr({setFilter:'mark'}); f.flush();
    assert.deepEqual(state('john'),[false,false]);
    header('john').click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'C,A,B');
    assert.deepEqual(state('john'),[true,false]);
    header('john').click(); f.flush();
    assert.equal(f.app.data.getItem('model.sets.john'),'C');
});

test('a windowed grid hides the header checkbox: it does not know every ID', t => {
    const f = fixture(t, {empty:true});
    f.app.data.setItem('model.sets',new Bag({john:''}));
    f.app.data.getItem('model.structure.view_0.rows_0').setItem('john',null,
        {tag:'cell',field:'john',name:'john',check:'multiple',checked:'^.sets.john',checkedField:'code'});
    f.flush();
    const header = () => f.host.shadowRoot.querySelector('th[data-field="john"] input.grid-set-check-all');
    assert.equal(header().hidden,false);
    f.app.data.setItem('model.window', new Bag({start:0,total:1000,revision:1,sortedBy:''}));
    f.source.setAttr({windowInfo:'^.window',viewport:'^.viewport'});
    f.flush(); f.layout.flush();
    assert.equal(header().hidden,true);
});

test('a checkbox toggles its set without moving the selected row or detail', t => {
    const f = fixture(t, {attrs:{selectionMode:'single', selectedId:'^.id', selectedRowData:'^.detail'}});
    f.rows.setItem('r2', null, {code:'B', amount:8});
    f.app.data.setItem('model.members', '');
    f.app.data.getItem('model.structure.view_0.rows_0').setItem('member', null,
        {tag:'cell', field:'member', check:'multiple', checked:'^.members', checkedField:'code'});
    f.flush();
    const cell = row => f.host.shadowRoot.querySelector('tr[data-row="' + row + '"] td[data-field="code"]');
    cell('r1').click();
    f.flush();
    const detail = f.app.data.getItem('model.detail');
    assert.equal(f.app.data.getItem('model.id'), 'r1');
    for (const expected of ['B', '']) {
        f.host.shadowRoot.querySelector('tr[data-row="r2"] input.grid-set-check').click();
        f.flush();
        assert.equal(f.app.data.getItem('model.members'), expected);
        assert.equal(f.app.data.getItem('model.id'), 'r1');
        assert.equal(f.app.data.getItem('model.detail'), detail);
        assert.equal(cell('r1').parentElement.getAttribute('aria-selected'), 'true');
    }
    cell('r2').click();
    f.flush();
    assert.equal(f.app.data.getItem('model.id'), 'r2');
});

test('external checks use literal IDs, not regex, and react to replacing their Data branch', t => {
    const f=fixture(t), columns=f.app.data.getItem('model.structure.view_0.rows_0');
    f.rows.getNode('r1').setAttr({code:'a.b'});
    f.app.data.setItem('model.sets',new Bag({john:'axb'}));
    columns.setItem('john',null,{tag:'cell',field:'john',check:'multiple',checked:'^.sets.john',checkedField:'code'});f.flush();
    const input=f.host.shadowRoot.querySelector('input.grid-set-check');assert.equal(input.checked,false);
    input.click();f.flush();assert.equal(f.app.data.getItem('model.sets.john'),'axb,a.b');
    f.app.data.setItem('model.sets',new Bag({john:''}));f.flush();assert.equal(input.checked,false);
});

test('inline checkbox declarations keep the binding literal and reject ambiguous columns', t => {
    t.mock.timers.enable({apis:['setTimeout']});
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    const app = new Gramlot({document:window.document,transport:false,collections:[grid]});
    t.after(()=>{app.dispose();window.close();});
    const f = {app,window,flush:()=>t.mock.timers.tick(0)};
    const rows = new Bag(); rows.setItem('r1',null,{code:'A'});
    app.data.setItem('model.rows',rows);
    app.data.setItem('model.john','A');
    const builder = new GramlotBuilder(null,{collections:[grid]});
    const host = builder.root.grid({id:'inline-checks',datapath:'model',storepath:'.rows',rowMode:'attributes'});
    host.struct().column({field:'john',check:'multiple',checked:'^.john',checkedField:'code'});
    f.app.src.startSource(builder.toTytx()); f.flush();
    const input = f.window.document.getElementById('inline-checks').shadowRoot.querySelector('input.grid-set-check');
    assert.equal(input.checked,true);
    input.click(); assert.equal(f.app.data.getItem('model.john'),'');
    for (const attributes of [
        {check:'unknown',checked:'^john',checkedField:'code'},
        {check:'multiple',checked:'john',checkedField:'code'},
        {check:'multiple',checked:'^john'},
        {check:'multiple',checked:'^john',checkedField:'code',edit:true}
    ]) {
        const definition = emptyStruct();
        definition.getItem('view_0.rows_0').setItem('john',null,{tag:'cell',field:'john',...attributes});
        assert.throws(()=>new GridStructure(definition),TypeError);
    }
});

for (const mode of ['values','attributes']) test(`${mode}: set filters react to toggles, external writes and preserve base filters`,t=>{
    const f=fixture(t,{mode,two:true});
    f.rows.setItem('r2',mode==='values'?new Bag({code:'B',amount:20}):null,mode==='attributes'?{code:'B',amount:20}:{});
    f.rows.setItem('r3',mode==='values'?new Bag({code:'C',amount:30}):null,mode==='attributes'?{code:'C',amount:30}:{});
    f.app.data.setItem('model.sets',new Bag({john:'A,B',fred:'B,C'}));
    const columns=f.app.data.getItem('model.structure.view_0.rows_0');
    for(const [field,title] of [['john','John'],['fred','Fred']]) columns.setItem(field,null,
        {tag:'cell',field,name:title[0],title,check:'multiple',checked:`^.sets.${field}`,checkedField:'code'});
    f.source.setAttr({setFilter:'john',filter:{value:'> 15',columns:['amount'],dtype:'L'}});f.flush();
    const labels=()=>[...f.host.shadowRoot.querySelectorAll('tr[data-row]')].map(row=>row.dataset.row);
    assert.deepEqual(labels(),['r2']);
    f.source.setAttr({setFilter:'john,fred'});f.flush();assert.deepEqual(labels(),['r2']);
    f.host.shadowRoot.querySelector('input[aria-label="John: B"]').click();f.flush();
    assert.deepEqual(labels(),[]);assert.equal(f.app.data.getItem('model.sets.john'),'A');
    f.source.setAttr({setFilter:''});f.flush();assert.deepEqual(labels(),['r2','r3']);
    f.source.setAttr({setFilter:'john'});f.flush();
    f.app.data.setItem('model.sets.john','C');f.flush();assert.deepEqual(labels(),['r3']);
    assert.equal(f.window.document.getElementById('second').shadowRoot.querySelectorAll('tr[data-row]').length,3);
    assert.equal(f.rows.getNodes().length,3);
    f.app.data.setItem('model.window',new Bag({start:0,count:3,total:20,revision:1,sortedBy:''}));
    assert.throws(()=>f.source.setAttr({windowInfo:'^.window'}),/complete resident store/);
});

test('column popup uses a shared grid, isolated literal search and preserved selections',t=>{
    const f=fixture(t);
    f.window.HTMLElement.prototype.showPopover=function(){this.style.display='block';this.setAttribute('data-open','true');};
    f.window.HTMLElement.prototype.hidePopover=function(){this.style.display='';this.removeAttribute('data-open');};
    f.rows.setItem('r2',null,{code:'B',amount:12.5});f.rows.setItem('r3',null,{code:'C',amount:20});
    f.source.setAttr({columnFilters:true});f.flush();
    const root=f.host.shadowRoot;
    root.querySelector('.column-filter[data-field="code"]').click();f.flush();
    const panel=root.querySelector('.column-filter-panel'),inner=f.host.querySelector('gramlot-grid');
    assert.equal(f.host,f.window.document.getElementById('first'));
    // The popup Data and the popup grid structure live in private areas, under the outer grid's.
    const area=f.source.workspaceDatapath;
    assert.ok(f.app.data.getItem(`${area}.columnFilter.rows`) instanceof Bag);
    const innerPath=f.source.staticValue.getNodes().flatMap(function walk(node){
        return [node,...(node.staticValue?.getNodes?.() ?? []).flatMap(walk)];
    }).find(node=>node.nodeTag==='grid').getAttr('structpath');
    assert.match(innerPath,/^_gramlot\.workspace\.grid_\d+\.struct$/);
    assert.notEqual(innerPath,`${area}.struct`);
    assert.ok(inner,'the popup reuses the grid component');
    // The popup Source nodes are reached by childname from the grid Source node; the controller lives in
    // `_internal` of its action bar and keeps no child Source node.
    const pane=f.source.getChild('columnFilter');
    assert.equal(pane.getChild('frame').nodeTag,'framePane');
    assert.equal(f.source.getChild('columnFilter/frame/search').nodeTag,'searchBox');
    assert.equal(f.source.getChild('search'),null,'the named pane hides its descendants');
    assert.equal(pane.getChild('frame').getAttr('height'),`${76+28*3}px`,'the frame height follows the entries');
    const bar=pane.staticValue.getNodes().find(node=>node.nodeTag==='menu');
    const controller=bar._internal.gridColumnFilters;
    assert.equal(typeof controller.reset,'function');
    assert.equal(Object.hasOwn(bar,'gridColumnFilters'),false);
    assert.equal('gridColumnFilters' in bar,false);
    for(const value of Object.values(controller))assert.equal(value instanceof Bag || value?.constructor?.name?.includes('BagNode'),false);
    const options=()=>[...inner.shadowRoot.querySelectorAll('tr[data-row]')];
    const text=()=>options().map(row=>row.textContent);
    assert.equal(f.source._internal.gridCollectionView.sortedBy,'');
    assert.deepEqual(text(),['A1','B1','C1']);
    const input=options()[0].querySelector('input');input.focus();input.click();f.flush();
    assert.equal(inner.shadowRoot.activeElement,input);
    assert.deepEqual(f.source._internal.gridCollectionView.columnFilter('code'),['B','C']);
    assert.equal(text()[0],'A1');
    const searchHost=f.host.querySelector('gramlot-search-box');
    const search=searchHost.shadowRoot.querySelector('input');
    assert.ok(searchHost.shadowRoot.querySelector('.search-lens'));
    const searchEvent=()=>{search.dispatchEvent(new f.window.Event('input',{bubbles:true}));t.mock.timers.tick(100);};
    search.value='B';searchEvent();f.flush();
    assert.deepEqual(text(),['B1']);
    assert.deepEqual(f.source._internal.gridCollectionView.columnFilter('code'),['B','C']);
    options()[0].querySelector('input').click();f.flush();
    assert.deepEqual(f.source._internal.gridCollectionView.columnFilter('code'),['C']);
    search.value='[';searchEvent();f.flush();assert.equal(options().length,0);
    search.value='';searchEvent();f.flush();assert.equal(options()[2].querySelector('input').checked,true);
    f.source._internal.gridCollectionView.applyColumnFilter('amount',[12.5]);f.flush();assert.deepEqual(text(),['A1','B1','C0']);
    f.rows.getNode('r1').setAttr({amount:20});f.flush();assert.equal(text()[0],'A0');
    const toolbar=f.host.querySelector('[aria-label="Column filter actions"]');
    const command=text=>[...toolbar.querySelectorAll('[role="menuitem"]')].find(item=>item.control.getAttribute('aria-label')===text).control.click();
    command('None');f.flush();assert.equal(f.source._internal.gridCollectionView.getRows().length,0);
    command('Reset');f.flush();assert.deepEqual(f.source._internal.gridCollectionView.getRows(),[f.rows.getNode('r2')]);
    assert.equal(f.source._internal.gridCollectionView.columnFilter('code'),null);
    assert.deepEqual(f.source._internal.gridCollectionView.columnFilter('amount'),[12.5]);
    search.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,composed:true}));
    assert.equal(panel.hasAttribute('data-open'),false);
    assert.equal(root.activeElement,root.querySelector('.column-filter[data-field="code"]'));
    search.value='B';
    root.querySelector('.column-filter[data-field="code"]').click();f.flush();assert.equal(f.host.querySelector('gramlot-grid'),inner);
    assert.equal(search.value,'','reopening clears the search box reached by childname');
    assert.equal(searchHost.shadowRoot.activeElement,search,'reopening focuses the search box');
    f.app.data.setItem('model.window',new Bag({start:0,count:3,total:30,revision:1,sortedBy:''}));
    assert.throws(()=>f.source.setAttr({windowInfo:'^.window'}),/complete resident store/);
});

test('date popup applies periods atomically, preserves invalid drafts and resets without rebuilding',async t=>{
    const f=fixture(t,{empty:true});
    f.window.HTMLElement.prototype.showPopover=function(){this.style.display='block';this.setAttribute('data-open','true');};
    f.window.HTMLElement.prototype.hidePopover=function(){this.style.display='';this.removeAttribute('data-open');};
    const date=text=>new Date(text+'T00:00:00Z');
    for(const [id,day] of [['a','2026-03-05'],['b','2026-03-14'],['c','2026-04-02']])f.rows.setItem(id,null,{day:date(day),code:id});
    f.app.data.getItem('model.structure.view_0.rows_0').setItem('day',null,{tag:'cell',field:'day',name:'Date',dtype:'D'});
    f.source.setAttr({columnFilters:true});f.flush();
    f.host.shadowRoot.querySelector('.column-filter[data-field="day"]').click();f.flush();
    const [from,to]=f.host.querySelectorAll('gramlot-date-text-box'),inner=f.host.querySelector('gramlot-grid');
    // The date fields restored on open and on Reset are the nodes named `from` and `to`.
    const renderer=f.source.rootBuilder.binding.renderer;
    assert.equal(renderer.getDomNode(f.source.getChild('columnFilter/from')),from);
    assert.equal(renderer.getDomNode(f.source.getChild('columnFilter/to')),to);
    const view=f.source._internal.gridCollectionView;
    const edit=async(host,text)=>{host.control.focus();host.control.value=text;
        for(const type of ['input','change'])host.control.dispatchEvent(new f.window.Event(type,{bubbles:true}));
        await Promise.resolve();f.flush();};
    await edit(from,'March 2026');assert.equal(view.getRows().length,2);
    assert.equal(view.columnRange('day').to.toISOString(),'2026-03-31T00:00:00.000Z');
    assert.equal(view.columnFilter('day'),null);
    const checks=()=>[...inner.shadowRoot.querySelectorAll('tr[data-row] input[type=checkbox]')];
    checks()[1].click();f.flush();assert.equal(view.getRows().length,1);
    checks()[1].click();f.flush();assert.equal(view.columnFilter('day'),null);
    checks()[1].click();f.flush();
    await edit(from,'');assert.equal(view.columnRange('day'),null);
    assert.equal(to.readControlValue(),null);assert.equal(view.getRows().length,1);
    await edit(from,'March 2026');assert.equal(view.getRows().length,2);
    await edit(to,'02/01/2026');assert.equal(view.getRows().length,2);
    assert.match(f.host.textContent,/From must not be after To/);
    await edit(to,'03/31/2026');
    await edit(from,'not a date');assert.equal(view.getRows().length,2);
    assert.equal(from.control.getAttribute('aria-invalid'),'true');
    const reset=[...f.host.querySelectorAll('[role=menuitem]')].find(item=>item.control.getAttribute('aria-label')==='Reset');
    reset.control.click();f.flush();assert.equal(view.columnRange('day'),null);assert.equal(view.getRows().length,3);
    assert.equal(from.control.value,'');assert.equal(from.control.getAttribute('aria-invalid'),'false');
    assert.equal(f.host,f.window.document.getElementById('first'));assert.equal(inner,f.host.querySelector('gramlot-grid'));
});

for (const mode of ['values','attributes']) test(`${mode}: external radio writes the parent ID and survives filtering and partial windows`,t=>{
 const f=fixture(t,{mode,two:true});
 f.rows.setItem('r2',mode==='values'?new Bag({code:'B',amount:7}):null,mode==='attributes'?{code:'B',amount:7}:{});
 f.app.data.setItem('product.primary_supplier_id','A');
 const before=f.rows.toTytx();
 f.app.data.getItem('model.structure.view_0.rows_0').setItem('primary',null,
  {tag:'cell',field:'primary',name:'',title:'Primary supplier',check:'single',checked:'^product.primary_supplier_id',checkedField:'code'});
 f.flush();
 const radios=host=>[...host.shadowRoot.querySelectorAll('input[type=radio]')];
 assert.deepEqual(radios(f.host).map(r=>r.checked),[true,false]);
 const row=f.host.shadowRoot.querySelector('tr[data-row=r1]');
 radios(f.host)[1].click();f.flush();
 assert.equal(f.app.data.getItem('product.primary_supplier_id'),'B');
 assert.deepEqual(radios(f.window.document.getElementById('second')).map(r=>r.checked),[false,true]);
 radios(f.host)[1].click();assert.equal(f.app.data.getItem('product.primary_supplier_id'),'B');
 assert.equal(f.rows.toTytx(),before);assert.equal(f.host.shadowRoot.querySelector('tr[data-row=r1]'),row);
 f.source._internal.gridCollectionView.applyFilter({value:'^A$',columns:['code'],dtype:'T'});f.flush();
 assert.equal(radios(f.host).length,1);assert.equal(radios(f.host)[0].checked,false);
 assert.equal(f.app.data.getItem('product.primary_supplier_id'),'B');
 f.source._internal.gridCollectionView.applyFilter(null);f.flush();assert.equal(radios(f.host)[1].checked,true);
 f.app.data.setItem('product.primary_supplier_id',null);f.flush();assert.ok(radios(f.host).every(r=>!r.checked));
 f.app.data.setItem('model.window',new Bag({start:0,count:2,total:20,revision:1,sortedBy:''}));f.source.setAttr({windowInfo:'^.window'});f.flush();
 f.app.data.setItem('product.primary_supplier_id','OFFSCREEN');f.flush();assert.ok(radios(f.host).every(r=>!r.checked));
 radios(f.host)[0].click();assert.equal(f.app.data.getItem('product.primary_supplier_id'),'A');
});

test('external radio preserves numeric ID types',t=>{
 const f=fixture(t);f.rows.getNode('r1').setAttr({code:12});
 f.app.data.setItem('product.primary_supplier_id','12');
 f.app.data.getItem('model.structure.view_0.rows_0').setItem('primary',null,
  {tag:'cell',field:'primary',check:'single',checked:'^product.primary_supplier_id',checkedField:'code'});
 f.flush();const radio=f.host.shadowRoot.querySelector('input[type=radio]');assert.equal(radio.checked,false);
 radio.click();assert.equal(f.app.data.getItem('product.primary_supplier_id'),12);
});

for (const check of ['single', 'multiple']) test(`${check}: narrow check cells contain only the control and reset when changed to text`, t => {
 const f=fixture(t);
 f.app.data.setItem('selection','A');
 const columns=f.app.data.getItem('model.structure.view_0.rows_0');
 columns.setItem('code',null,{tag:'cell',field:'code',width:'24px',check,checked:'^selection',checkedField:'code'});
 f.flush();
 const cell=f.host.shadowRoot.querySelector('td[data-field=code]');
 assert.equal(cell.classList.contains('check-cell'),true);
 assert.equal(cell.textContent,'');
 assert.equal(cell.querySelectorAll('input').length,1);
 assert.equal(cell.querySelector('input').type,check==='single'?'radio':'checkbox');
 assert.ok(cell.querySelector('input').getAttribute('aria-label'));
 columns.setItem('code',null,{tag:'cell',field:'code',width:'24px'});
 f.flush();
 const textCell=f.host.shadowRoot.querySelector('td[data-field=code]');
 assert.equal(textCell.classList.contains('check-cell'),false);
 assert.equal(textCell.textContent,'A');
});

for (const mode of ['values', 'attributes']) test(`hierarchical first column projects real and virtual branches in ${mode} mode`, t => {
    const {host, rows, flush, app} = fixture(t, {mode, empty:true, inline:true, hierarchical:'/', attrs:{selectionMode:'single', selectedId:'^.id'}});
    const add = (label, code, amount) => rows.setItem(label, mode === 'values' ? new Bag({code,amount}) : null,
        mode === 'attributes' ? {code,amount} : {});
    add('r1','Colors/Surface/Primary',12);
    add('r2','Colors/Surface',5);
    add('r3','Shape/Radius',8);
    flush();
    const root = host.shadowRoot;
    const toggle = name => [...root.querySelectorAll('button.tree-cell')].find(item => item.textContent === name).click();
    const captions = () => [...root.querySelectorAll('tbody .tree-cell')].map(item => item.textContent);
    assert.deepEqual(captions(), ['Colors','Shape']);
    toggle('Colors'); toggle('Surface');
    assert.deepEqual(captions(), ['Colors','Surface','Primary','Shape']);
    assert.equal(root.querySelector('tr[data-row="r1"] td[data-field="amount"]').textContent,'12.00');
    root.querySelector('tr[data-row="r1"]').click();
    assert.equal(app.data.getItem('model.id'),'r1');
    toggle('Colors');
    assert.equal(app.data.getItem('model.id'),null);
    toggle('Colors');
    assert.deepEqual(captions(), ['Colors','Surface','Primary','Shape']);
    add('r1','Shape/Radius/Small',6);
    flush();
    assert.deepEqual(captions(), ['Colors','Surface','Shape']);
    assert.deepEqual(rows.keys(), ['r1','r2','r3']);
});

test('hierarchical search reveals filtered rows and preserves browsing expansion', t => {
    const f = fixture(t, {inline:true, empty:true, hierarchical:'>'});
    for (const [label,code,amount] of [['one','A>Group>First',1],['two','B>Group>Second',1],['three','B>Group>Third',2]]) {
        f.rows.setItem(label,null,{code,amount});
    }
    f.flush();
    const root = f.host.shadowRoot;
    const branch = path => root.querySelector(`.tree-cell[data-path="${path}"]`);
    const visible = () => [...root.querySelectorAll('tbody .tree-cell')].map(cell => cell.textContent);
    const filter = value => {
        f.source._internal.gridCollectionView.applyFilter(value ? {value,columns:['amount'],dtype:'N'} : null);
        f.flush();
    };
    branch('A').click();
    assert.deepEqual(visible(),['A','Group','B']);
    filter('=1');
    assert.deepEqual(visible(),['A','Group','First','B','Group','Second']);
    branch('B>Group').click();
    assert.deepEqual(visible(),['A','Group','First','B','Group']);
    filter('=9');
    assert.deepEqual(visible(),[]);
    filter('=2');
    assert.deepEqual(visible(),['B','Group','Third']);
    filter(null);
    assert.deepEqual(visible(),['A','Group','B']);
    assert.equal(branch('A>Group').getAttribute('aria-expanded'),'false');
    assert.equal(branch('B').getAttribute('aria-expanded'),'false');
});

for (const explicit of [false, true]) test(`hierarchical metadata uses ${explicit ? 'the explicit' : 'the sibling'} Data path`, t => {
    const f = fixture(t, {inline:true, empty:true, hierarchical:'.',
        attrs:explicit ? {store_meta_path:'.presentation'} : {}});
    const path = explicit ? 'model.presentation' : 'model.rows_meta';
    const tree = () => [...f.host.shadowRoot.querySelectorAll('.tree-cell')];
    f.rows.setItem('first', null, {code:'aa.nn', amount:1});
    f.rows.setItem('second', null, {code:'bb', amount:2});
    f.flush();
    tree()[0].click();
    assert.deepEqual(tree().map(item => item.textContent), ['aa', 'nn', 'bb']);

    if (explicit) f.app.data.setItem('model.rows_meta', new Bag({bb:{caption:'Ignored'}}));
    const meta = new Bag({aa:{caption:'Zed', icon:'folder', background:'var(--section)'}, 'aa.nn':{caption:'Normal size', color:'red', fontWeight:700}});
    f.app.data.setItem(path, meta);
    f.flush();
    assert.deepEqual(tree().map(item => item.textContent), ['Zed', 'Normal size', 'bb']);
    assert.equal(tree()[0].dataset.path, 'aa');
    assert.equal(tree()[0].closest('tr').style.getPropertyValue('--grid-hierarchy-background'),'var(--section)');
    assert.ok(tree()[0].querySelector('[iconslot]'));
    assert.equal(tree()[1].style.color, 'red');
    assert.equal(tree()[1].style.fontWeight, '700');
    meta.getNode(['aa.nn']).staticValue.setItem('caption', 'Renamed');
    f.flush();
    assert.equal(tree()[1].textContent, 'Renamed');
    f.app.data.popNode(path);
    f.flush();
    assert.deepEqual(tree().map(item => item.textContent), ['aa', 'nn', 'bb']);
    assert.equal(tree()[0].getAttribute('aria-expanded'), 'true');
    assert.equal(tree()[0].querySelector('[iconslot]'), null);
    assert.equal(tree()[0].closest('tr').style.getPropertyValue('--grid-hierarchy-background'),'');
    assert.equal(tree()[1].style.color, '');
});

for (const mode of ['values','attributes']) test(`hierarchical ${mode} uses numeric path_order when supplied by the store`, t => {
    const f = fixture(t, {inline:true, empty:true, mode, hierarchical:'>'});
    const rows = new Bag();
    const add = (bag, label, fields) => mode === 'values'
        ? bag.setItem(label, new Bag(fields)) : bag.setItem(label, null, fields);
    add(rows, 'oct', {code:'mesi>ottobre', path_order:'01>10'});
    add(rows, 'feb', {code:'mesi>febbraio', path_order:'01>2'});
    add(rows, 'jan', {code:'mesi>gennaio', path_order:'01>1'});
    add(rows, 'other', {code:'altro', path_order:'02'});
    f.app.data.setItem('model.rows_meta', new Bag({'mesi>gennaio':{caption:'January'}}));
    f.app.data.setItem('model.rows', rows);
    f.flush();
    const tree = () => [...f.host.shadowRoot.querySelectorAll('.tree-cell')];
    const labels = () => tree().map(item => item.textContent);
    assert.deepEqual(labels(), ['mesi','altro']);
    tree()[0].click();
    assert.deepEqual(labels(), ['mesi','January','febbraio','ottobre','altro']);
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'path_order:a');
    add(rows, 'oct', {code:'mesi>ottobre', path_order:'01>0'});
    f.flush();
    assert.deepEqual(labels(), ['mesi','ottobre','January','febbraio','altro']);

    const plain = new Bag();
    add(plain, 'jan', {code:'mesi>gennaio'});
    add(plain, 'feb', {code:'mesi>febbraio'});
    f.app.data.setItem('model.rows', plain);
    f.flush();
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'code:a');
    assert.deepEqual(labels(), ['mesi','febbraio','January']);
    add(plain, 'jan', {code:'mesi>gennaio', path_order:'01>1'});
    f.flush();
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'code:a');
    add(plain, 'feb', {code:'mesi>febbraio', path_order:'01>2'});
    f.flush();
    assert.deepEqual(labels(), ['mesi','January','febbraio']);
    assert.equal(f.host.shadowRoot.querySelectorAll('[data-field=path_order]').length, 0);
});

test('order prefixes sort siblings while metadata and expansion follow the clean path', t => {
    const f = fixture(t, {inline:true, empty:true, hierarchical:'>'});
    f.app.data.setItem('model.rows_meta', new Bag({'months>gennaio':{icon:'folder'}}));
    const setMonth = rank => f.rows.setItem('jan', null, {code:`months>[[${rank}]]gennaio>[[01]]alfa`});
    f.rows.setItem('feb', null, {code:'months>[[02]]febbraio'});
    setMonth('01');
    f.flush();
    const cell = path => f.host.shadowRoot.querySelector(`button.tree-cell[data-path="${path}"]`);
    const labels = () => [...f.host.shadowRoot.querySelectorAll('.tree-cell')].map(el => el.textContent);
    cell('months').click();
    cell('months>gennaio').click();
    assert.deepEqual(labels(), ['months','gennaio','alfa','febbraio']);
    assert.ok(cell('months>gennaio').querySelector('[iconslot]'));
    setMonth('03');
    f.flush();
    assert.deepEqual(labels(), ['months','febbraio','gennaio','alfa']);
    assert.equal(cell('months>gennaio').getAttribute('aria-expanded'), 'true');
    assert.ok(cell('months>gennaio').querySelector('[iconslot]'));
    assert.equal(f.rows.getNode('jan').getAttr('code'), 'months>[[03]]gennaio>[[01]]alfa');
});

test('hierarchical requires a separator on the first declared column', () => {
    for (const [field, separator] of [['amount','/'], ['code',''], ['code',true]]) {
        const data = struct();
        data.getNode('view_0.rows_0.' + field).setAttr({hierarchical:separator});
        assert.throws(() => new GridStructure(data), /hierarchical/);
    }
});

test('hierarchical grids keep a fixed path order for loaded and replaced stores without mutating shared records', t => {
    const f = fixture(t, {empty:true, attrs:{selfDragRows:true, sortedBy:'amount:a'}});
    const rows = new Bag();
    rows.setItem('z',null,{code:'Z/B',amount:1});
    rows.setItem('a2',null,{code:'A/Y',amount:2});
    rows.setItem('a1',null,{code:'A/C',amount:3});
    f.app.data.setItem('model.rows',rows);
    f.flush();
    const cell = f.app.data.getNode('model.structure.view_0.rows_0.code');
    cell.setAttr({hierarchical:'/'});
    f.flush();
    const root = f.host.shadowRoot, view = f.source._internal.gridCollectionView;
    const captions = () => [...root.querySelectorAll('tbody .tree-cell')].map(el => el.textContent);
    assert.deepEqual(captions(), ['A','Z']);
    root.querySelector('button.tree-cell').click();
    assert.deepEqual(captions(), ['A','C','Y','Z']);
    assert.equal(view.sortedBy,'code:a');
    for (const header of root.querySelectorAll('th[data-field]')) {
        header.click();
        header.dispatchEvent(new f.window.KeyboardEvent('keydown',{key:'Enter',shiftKey:true,bubbles:true}));
        assert.doesNotMatch(header.title,/ascending|descending/i);
    }
    f.source.setAttr({sortedBy:'amount:d'});
    f.flush();
    assert.equal(view.sortedBy,'code:a');
    assert.equal(root.querySelector('.sort-indicator, [aria-sort], tbody tr[draggable=true]'),null);
    assert.deepEqual(captions(), ['A','C','Y','Z']);
    const replacement = new Bag();
    replacement.setItem('r1',null,{code:'D/P',amount:1});
    replacement.setItem('r2',null,{code:'B/P',amount:2});
    f.app.data.setItem('model.rows',replacement);
    f.flush();
    assert.deepEqual(captions(), ['B','D']);
    assert.deepEqual(replacement.keys(), ['r1','r2']);
    cell.setAttr({hierarchical:null});
    f.flush();
    assert.equal(view.sortedBy,'amount:d');
});

test('declared branch opens before rows arrive and publishes both transitions', t => {
    const f = fixture(t, {inline:true, empty:true, hierarchical:'/',
        attrs:{selfsubscribe_onToggleBranch:"this.SET('toggle',p_0.path+':'+p_0.opened)"}});
    f.rows.setItem('first', null, {code:'p', amount:1});
    f.app.data.setItem('model.rows_meta', new Bag({p:{hasChildren:true}}));
    f.flush();
    const tree = () => [...f.host.shadowRoot.querySelectorAll('.tree-cell')];
    tree()[0].click();
    f.flush();
    assert.equal(f.app.data.getItem('toggle'), 'p:true');
    f.rows.setItem('second', null, {code:'p/q', amount:1});
    f.flush();
    assert.deepEqual(tree().map(item => item.textContent), ['p','q']);
    tree()[0].click();
    f.flush();
    assert.equal(f.app.data.getItem('toggle'), 'p:false');
    assert.equal(tree().length, 1);
});

test('field_getter displays the caption and keeps the key, including a null caption', t => {
    const {host, rows, flush, app} = fixture(t);
    const cells = app.data.getItem('model.structure.view_0.rows_0');
    cells.getNodes().find(n=>n.attr.field==='code').setAttr({field_getter:'customer_name'});
    const row=rows.getNode('r1');
    row.setAttr({code:'C001', customer_name:'Jane'});
    flush();
    const text=()=>host.shadowRoot.querySelector('tbody td[data-field="code"]').textContent;
    assert.equal(text(),'Jane');
    assert.equal(row.attr.code,'C001');
    row.setAttr({customer_name:null});
    flush();
    assert.equal(text(),'');
    assert.equal(row.attr.code,'C001');
});

test('Grid accepts a column on a data cell without making the cell a drag source', t => {
    const {host}=fixture(t);
    const cell=host.shadowRoot.querySelector('tbody td[data-field="code"]');
    const event={type:'drop',clientX:1,composedPath:()=>[cell,host]};
    t.mock.method(cell,'getBoundingClientRect',()=>({left:0,width:80}));
    assert.equal(host.getDragContext(event).path,'code');
    assert.equal(host.getDragContext(event).placement,'before');
    assert.equal(host.getDragContext({...event,clientX:75}).placement,'after');
    assert.equal(host.getDragContext({...event,type:'dragstart'}),null);
});

test('the fields tree can remove the last column and repopulate the same Grid', t => {
    const f = fixture(t, {attrs:{onDrag:'gridFields.header', draggable:true}});
    const errors = [];
    t.mock.method(f.app.src.binding, 'reportError', error => errors.push(error));
    f.app.data.setItem('model.structure', emptyStruct());
    f.flush(); f.layout.flush();
    assert.deepEqual(f.cells(), []);
    assert.deepEqual(errors, []);
    f.app.data.setItem('model.structure', struct());
    f.flush(); f.layout.flush();
    assert.deepEqual(f.cells(), ['A','12.50']);
    assert.deepEqual(errors, []);
});

test('a rejected column shows a temporary warning and keeps the selected structure', t => {
    const f = fixture(t, {attrs:{onDrag:'gridFields.header', draggable:true}});
    f.window.HTMLElement.prototype.showPopover = function() {};
    const before = f.cells();
    f.app.publish('selection_column_error', {field:'Invoice.Customer',reason:'Several values per row.'});
    f.flush();
    const warning = () => f.window.document.querySelector('.gramlot-toast');
    assert.equal(warning().textContent, 'Invoice.Customer — Several values per row.');
    assert.deepEqual(f.cells(), before);
    t.mock.timers.tick(5500);
    assert.equal(warning(), null);
});

test('declarative ranges compile in order and follow only their own field', t=>{
    const f=fixture(t,{inline:true,amountAttrs:{
        range_low:'value<1000',range_low_color:'red',range_low_width:'25px',
        range_sale_item_condition:"value > 0 && code == 'A'",range_sale_item_font_weight:'bold',
        range_sale_item_color:'green'
    }});
    const model=f.source._internal.gridColumnPalette.structure;
    assert.equal(model.ranges.length,2);
    assert.equal(model.ranges[0].css,'tbody tr.range_easy_0 td[data-field="amount"]{color:red}');
    assert.match(model.ranges[1].css,/color:green;font-weight:bold/);
    const tr=f.host.shadowRoot.querySelector('tbody tr');
    assert.ok(tr.classList.contains('range_easy_1'));
    f.rows.getNodes()[0].setAttr({code:'B'});f.flush();
    assert.ok(!tr.classList.contains('range_easy_1'));
    assert.ok(tr.classList.contains('range_easy_0'));
});

test('a standard Grid opens the clicked row sub-Bag and refreshes its summary',t=>{
    const f=fixture(t,{mode:'values',inline:true,address:true});
    f.window.HTMLElement.prototype.showPopover=function(){};
    f.window.HTMLElement.prototype.hidePopover=function(){};
    f.rows.setItem('r2',new Bag({code:{city:'Milan'},amount:31}));
    f.flush();
    const buttons=()=>[...f.host.shadowRoot.querySelectorAll('.sub-bag-summary')];
    assert.deepEqual(buttons().map(b=>b.textContent),['City: Rome','City: Milan']);
    buttons()[1].click();f.flush();
    const input=f.host.querySelector('gramlot-textbox').control;
    assert.equal(input.value,'Milan');
    input.value='Genoa';
    input.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    input.dispatchEvent(new f.window.Event('change',{bubbles:true}));
    f.flush();
    assert.equal(f.rows.getItem('r2.code.city'),'Genoa');
    assert.deepEqual(buttons().map(b=>b.textContent),['City: Rome','City: Genoa']);
});

test('subBagCell opens a missing field without writing to other rows or the root',t=>{
    const f=fixture(t,{mode:'values',inline:true,address:true,empty:true});
    f.window.HTMLElement.prototype.showPopover=function(){};
    f.rows.setItem('new',new Bag({amount:1}));
    f.flush();
    const button=f.host.shadowRoot.querySelector('.sub-bag-summary');
    assert.equal(button.textContent,'…');
    button.click();f.flush();
    const input=f.host.querySelector('gramlot-textbox').control;
    input.value='Sydney';
    input.dispatchEvent(new f.window.Event('input',{bubbles:true}));
    input.dispatchEvent(new f.window.Event('change',{bubbles:true}));
    f.flush();
    assert.equal(f.rows.getItem('new.code.city'),'Sydney');
    assert.equal(f.app.data.getNode('city'),null);
    assert.equal(button.textContent,'City: Sydney');
});

test('grid language localizes sort and filter labels once, leaving column titles, sort tokens and values intact', t => {
    const title = 'Total {direction} <b> & {column}';
    const f = fixture(t, {inline:true, language:'it', amountAttrs:{title}, attrs:{columnFilters:true}});
    const root = f.host.shadowRoot;
    const header = root.querySelector('th[data-field="amount"]');
    assert.equal(header.querySelector('.column-filter').getAttribute('aria-label'), 'Filtra ' + title);
    header.dispatchEvent(new f.window.MouseEvent('click', {bubbles:true}));
    f.flush();
    assert.equal(header.getAttribute('aria-sort'), 'ascending');
    assert.equal(header.getAttribute('aria-label'), title + ', ordinamento 1, crescente');
    assert.equal(f.source._internal.gridCollectionView.sortedBy, 'amount:a');
    assert.deepEqual(f.cells(), ['A', '12.50']);
    assert.equal(f.rows.getNode('r1').getAttr('amount'), 12.5);
    f.window.HTMLElement.prototype.showPopover = function () {};
    f.window.HTMLElement.prototype.hidePopover = function () {};
    root.querySelector('.column-filter[data-field="code"]').click(); f.flush();
    const inner = f.host.querySelector('gramlot-grid');
    assert.ok(inner.shadowRoot.querySelector('th[data-field="caption"]'));
    assert.equal(inner.shadowRoot.querySelector('td[data-field="caption"]').textContent,'A');
    assert.match(f.app.data.getItem(f.source.workspaceDatapath + '.columnFilter.summary'), /^Valori selezionati/);
});

test('grid localizes the empty state and preserves an explicit emptyText', t => {
    const f = fixture(t, {language:'zh', empty:true});
    assert.deepEqual(f.cells(), ['没有行']);
    f.source.setAttr({emptyText:'No rows'}); f.flush();
    assert.deepEqual(f.cells(), ['No rows']);
});

test('counts select a fresh category in each language and interpolate only once', () => {
    const doc = {documentElement:{lang:'pl'}};
    for (const [count, expected] of [[1,'1 pole'], [2,'2 pola'], [5,'5 pól'], [22,'22 pola']])
        assert.equal(gridText(doc, '{#} field', {count}), expected);
    const key = '{#} field: {name}';
    const text = controlMessages({[key]:{pl_few:'', pl_other:'wrong', en_one:key, en_other:'{#} fields: {name}'}});
    assert.equal(text(doc, key, {count:2, name:'{#} {name}'}), '2 fields: {#} {name}');
    assert.equal(text(doc, key, {count:1, name:'A'}), '1 field: A');
    assert.throws(() => text(doc, key, {count:-1}), TypeError);
    doc.documentElement.lang = 'it';
    assert.equal(gridText(doc, '{#} field', {count:1234}), '1.234 campi');
    doc.documentElement.lang = 'zh';
    assert.equal(gridText(doc, '{#} field', {count:1}), '1 个字段');
});

test('DB drops carry the Shift modifier to a named column handler',t=>{
    const f=fixture(t,{attrs:{onDrag:'gridFields.header',draggable:true,onDroppedColumn:'invoice.column'}});
    const seen=[];
    class Invoice { column(node,context){seen.push(context);} }
    f.app.src.logicRegistry.register(Invoice,{group:'invoice',resource:'test:invoice'});
    const {group,method}=f.app.src.logicRegistry.resolve('gridFields.place',f.source);
    const data={fieldpath:'state',dtype:'T',fieldcellattr:{name:'Province',dtype:'T'}};
    const source={sourcePath:f.source.fullpath};
    for(const shiftKey of [true,false]){
        method.call(group,f.source,{dropValues:{nodeattr:data},source,shiftKey,path:'code',placement:'after'});
        const context=seen.at(-1);
        assert.equal(context.column,'code');
        assert.equal(context.data,data);
        assert.equal(context.shiftKey,shiftKey);
        assert.ok(context.treeNode===f.source,source.sourcePath);
        assert.equal(context.fieldcellattr,shiftKey?data.fieldcellattr:null);
    }
});

test('field tree drags expose simple columns to grouped grids without changing the regular drop',t=>{
    const f=fixture(t,{attrs:{onDrop:'gridFields.group',dropTarget:true,dropTypes:'groupfield'}});
    const {group,method}=f.app.src.logicRegistry.resolve('gridFields.field',f.source);
    const column={node_kind:'column',fieldpath:'state',fullcaption:'Province',dtype:'T'};
    for (const extra of [{},{many_path:'rows'},{node_kind:'relation'},{node_kind:'group'}]) {
        const attr={...column,...extra}, dragValues={nodeattr:attr};
        const result=method.call(group,f.source,{item:{attr},dragValues});
        assert.equal(dragValues.nodeattr,attr);
        if(attr.node_kind==='group') assert.equal(result,false);
        else assert.equal(dragValues['text/plain'],'state');
        assert.deepEqual(dragValues.groupfield,Object.keys(extra).length ? undefined :
            {field:'state',caption:'Province',dtype:'T'});
    }
});

test('the generated Grid dictionary includes context actions in every supported language', () => {
    const labels = ['Copy cell', 'Copy selected rows', 'Paste rows', 'Search…'];
    for (const lang of ['en','it','es','fr','de','ar','zh','pl','pt']) {
        const doc = {documentElement:{lang}};
        for (const label of labels) {
            const text = gridText(doc, label);
            assert.ok(text.trim());
            if (lang === 'en') assert.equal(text, label);
            else assert.notEqual(text, label, lang + ': ' + label);
        }
    }
});

test('#414 a new store with the same window revision requests its own missing rows',t=>{
    const f=fixture(t,{empty:true});
    f.app.data.setItem('model.window',new Bag({start:0,total:1000,revision:1,sortedBy:''}));
    f.source.setAttr({windowInfo:'^.window',viewport:'^.viewport'});
    f.flush(); f.layout.flush();
    assert.deepEqual(f.app.data.getItem('model.viewport'),{start:0,count:200});
    f.app.data.setItem('model.other',new Bag());
    f.source.setAttr({storepath:'.other',viewport:'^.otherViewport'});
    f.flush(); f.layout.flush();
    assert.deepEqual(f.app.data.getItem('model.otherViewport'),{start:0,count:200});
});

test('#414 independent structure and store changes preserve view criteria without affecting siblings', t=>{
    const f=fixture(t,{two:true});
    const rows = suffix => {
        const bag=new Bag();
        for (const [label,amount] of [['a',5],['b',10],['c',20]])
            bag.setItem(label,null,{code:label+suffix,amount});
        return bag;
    };
    f.app.data.setItem('model.rows',rows('1'));
    f.flush();
    const second=f.app.src.source.getNode('main.pane.second')._internal.gridCollectionView;
    const view=f.source._internal.gridCollectionView;
    view.sort('amount:d');
    view.applyColumnFilter('amount',[5,10]);
    f.flush();
    const onlyCode=emptyStruct();
    onlyCode.getItem('view_0.rows_0').setItem('code',null,{tag:'cell',field:'code'});
    f.app.data.setItem('model.compact',onlyCode);
    f.source.setAttr({structpath:'.compact'});
    f.flush();
    assert.equal(f.source._internal.gridCollectionView,view);
    assert.deepEqual(f.cells(),['b1','a1']);
    f.app.data.setItem('model.other',rows('2'));
    f.source.setAttr({storepath:'.other'});
    f.flush();
    assert.deepEqual(f.cells(),['b2','a2']);
    f.app.data.setItem('model.rows',rows('3'));
    f.flush();
    assert.deepEqual(f.cells(),['b2','a2']);
    assert.deepEqual(second.getRows().map(n=>n.getAttr('code')),['a3','b3','c3']);
});

for (const language of ['en','it','es','fr','de','ar','zh','pl','pt']) {
    test(`#413 ${language} grid accessible headers, totals and empty rows`, t => {
        const f = fixture(t, {language,inline:true,amountAttrs:{totalize:true},attrs:{footer:true,columnFilters:true}});
        const root = f.host.shadowRoot, doc = f.window.document;
        assert.equal(doc.documentElement.lang, language);
        const header = root.querySelector('th[data-field="amount"]');
        assert.equal(header.querySelector('.column-filter').getAttribute('aria-label'),
            gridText(doc,'Filter {column}',{column:'Total amount'}));
        header.dispatchEvent(new f.window.MouseEvent('click',{bubbles:true}));
        f.flush();
        assert.equal(header.getAttribute('aria-label'),gridText(doc,'{label}, sort {priority}, {direction}',
            {label:'Total amount',priority:1,direction:gridText(doc,'ascending')}));
        assert.equal(root.querySelector('.footer-frame td[data-field="code"]').textContent,gridText(doc,'Total'));
        f.app.data.setItem('model.rows',new Bag());
        f.flush();
        assert.deepEqual(f.cells(), [gridText(doc,'No rows')]);
    });
}
