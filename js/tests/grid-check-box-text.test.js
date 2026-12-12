import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {SourceBag} from '@genrojs/builders';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import grid from '../src/components/grid.js';
import {layoutWindow} from './helpers/layout-window.js';

const collections = [inputs, layout, grid];
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

/** A frameGrid whose `channels` column stores comma-separated codes edited by checkBoxText in a popup. */
async function fixture(t, {values = 'email:Email,sms:SMS,post:Post', edit = {}, channels = ['email,sms', null, 'sms,fax'], data = {}} = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const frames = layoutWindow(window);
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const failures = [];
    window.addEventListener('error', event => failures.push(event.error));
    const app = new Gramlot({document:window.document, transport:false, collections, locale:'en-GB'});
    grid.registerCommands(app);
    const errors = [];
    t.mock.method(app.src.binding, 'reportError', error => errors.push(error.message));
    const rows = new Bag();
    channels.forEach((value, index) => rows.setItem(`r${index}`, new Bag({name:`Item ${index}`, channels:value})));
    app.data.setItem('record', new Bag({rows, ...data}));
    const builder = new GramlotBuilder(null, {collections});
    const frame = builder.root.frameGrid({node_label:'orders', datapath:'record', storepath:'.rows', rowMode:'values', export:'csv'});
    const struct = frame.grid.struct();
    struct.column({field:'name', name:'Name', edit:true});
    struct.column({field:'channels', name:'Channels', edit:{tag:'checkBoxText', values, popup:true, ...edit}});
    app.src.startSource(builder.toTytx()); await tick(); frames.flush(); await tick();
    const source = app.src.source.getNode('main.orders');
    const gridNode = source.value.getNode('center').value.getNode('grid');
    const host = app.dom.getDomNode(gridNode);
    Object.defineProperty(host.shadowRoot.querySelector('.body-viewport'), 'clientHeight', {value:320}); frames.flush();
    t.after(() => { app.dispose(); window.close(); assert.deepEqual(failures, []); assert.deepEqual(errors, []); });
    const cell = (row, field = 'channels') => host.shadowRoot.querySelector(`tr[data-row="${row}"] td[data-field="${field}"]`);
    const editor = () => host.querySelector('[slot=cell-editor] gramlot-check-box-text');
    const open = async row => {
        cell(row).dispatchEvent(new window.MouseEvent('dblclick', {bubbles:true})); await tick();
        if (failures.length) throw failures[0];
        return editor();
    };
    const key = (element, name, options = {}) => {
        const event = new window.KeyboardEvent('keydown', {key:name, bubbles:true, composed:true, cancelable:true, ...options});
        element.dispatchEvent(event); return event;
    };
    const type = (element, text) => { element.summary.value = text; element.summary.dispatchEvent(new window.Event('input', {bubbles:true})); };
    const boxes = element => [...element.control.querySelectorAll('input')];
    const find = (node, label) => {
        if (node.label === label && node.nodeTag === 'menuline') return node;
        for (const child of node.value instanceof SourceBag ? node.value.getNodes() : []) {
            const found = find(child, label);
            if (found) return found;
        }
        return null;
    };
    const csv = async () => {
        const saved = [];
        t.mock.method(app.utl.inout, 'saveText', content => saved.push(content));
        app.dom.getDomNode(find(source, 'csv')).control.dispatchEvent(new window.MouseEvent('click', {bubbles:true, composed:true}));
        for (let i = 0; i < 20 && !saved.length; i++) await tick();
        return saved[0];
    };
    const settle = async () => { await tick(); await tick(); frames.flush(); };
    return {window, app, rows, host, cell, editor, open, key, type, boxes, csv, settle, session:() => gridNode.formState};
}

test('checkBoxText cells show the captions of the stored codes; an unknown code shows as itself', async t => {
    const f = await fixture(t);
    assert.equal(f.cell('r0').textContent, 'Email,SMS');
    assert.equal(f.cell('r1').textContent, '');
    assert.equal(f.cell('r2').textContent, 'SMS,fax');
    f.rows.setItem('r1.channels', 'post'); await f.settle();
    assert.equal(f.cell('r1').textContent, 'Post');
});

test('opening focuses the caption field; toggles in the popup commit the code string', async t => {
    const f = await fixture(t);
    const element = await f.open('r0');
    assert.equal(element.shadowRoot.activeElement, element.summary, 'the component focus, not its hidden option group');
    assert.equal(element.summary.value, 'Email,SMS');
    element.openChoices();
    assert.equal(element.summary.getAttribute('aria-expanded'), 'true');
    const [email, sms, post] = f.boxes(element);
    assert.deepEqual([email.checked, sms.checked, post.checked], [true, true, false]);
    post.click(); await tick();
    assert.equal(f.rows.getItem('r0.channels'), 'email,sms,post');
    email.click(); await tick();
    assert.equal(f.rows.getItem('r0.channels'), 'sms,post');
    assert.equal(f.session().registers.getItem('drafts').length, 0, 'a toggle is a commit, never a draft');
    await f.settle();
    assert.equal(f.cell('r0').textContent, 'SMS,Post');
});

test('arrows inside the popup move among the options and never leave the cell', async t => {
    const f = await fixture(t);
    const element = await f.open('r0');
    element.openChoices();
    const [email, sms] = f.boxes(element);
    email.focus();
    f.key(email, 'ArrowDown'); await tick();
    assert.equal(f.editor(), element);
    assert.equal(element.shadowRoot.activeElement, sms);
    for (const name of ['ArrowUp', 'ArrowLeft', 'ArrowRight']) { f.key(element.shadowRoot.activeElement, name); await tick(); }
    assert.equal(f.editor(), element);
    assert.equal(element.summary.getAttribute('aria-expanded'), 'true');
    f.key(element.summary, 'ArrowDown'); await tick();
    assert.equal(f.editor(), element, 'the caption field is part of the composite');
});

test('Escape closes the popup first, then the editor; committed toggles stay', async t => {
    const f = await fixture(t);
    const element = await f.open('r0');
    element.openChoices();
    const [, , post] = f.boxes(element);
    post.click(); post.focus(); await tick();
    f.key(post, 'Escape'); await tick();
    assert.equal(element.summary.getAttribute('aria-expanded'), 'false');
    assert.equal(f.editor(), element);
    assert.equal(element.shadowRoot.activeElement, element.summary);
    f.key(element.summary, 'Escape'); await tick();
    assert.equal(f.editor(), null);
    assert.equal(f.rows.getItem('r0.channels'), 'email,sms,post');
});

test('Enter commits typed captions as codes and closes; Escape discards typed text', async t => {
    const f = await fixture(t);
    let element = await f.open('r1');
    f.type(element, 'Post, Email');
    f.key(element.summary, 'Enter'); await f.settle();
    assert.equal(f.rows.getItem('r1.channels'), 'post,email');
    assert.equal(f.editor(), null);
    assert.equal(f.cell('r1').textContent, 'Post,Email');
    element = await f.open('r1');
    f.type(element, 'SMS');
    f.key(element.summary, 'Escape'); await tick();
    assert.equal(f.editor(), null);
    assert.equal(f.rows.getItem('r1.channels'), 'post,email');
    assert.equal(f.session().registers.getItem('drafts').length, 0);
});

test('Tab blurs the caption field, which commits its typed text, and moves to the next editable cell', async t => {
    const f = await fixture(t);
    const element = await f.open('r1');
    // Browsers fire change when an edited text field loses focus; jsdom does not.
    element.summary.addEventListener('blur', () => element.summary.dispatchEvent(new f.window.Event('change')));
    f.type(element, 'SMS');
    f.key(element.summary, 'Tab'); await f.settle();
    assert.equal(f.rows.getItem('r1.channels'), 'sms');
    assert.equal(f.host.querySelector('[slot=cell-editor] gramlot-textbox').control.value, 'Item 2');
});

test('unselecting every option stores null', async t => {
    const f = await fixture(t);
    const element = await f.open('r0');
    element.openChoices();
    const [email, sms] = f.boxes(element);
    email.click(); sms.click(); await f.settle();
    assert.equal(f.rows.getItem('r0.channels'), null);
    assert.equal(f.cell('r0').textContent, '');
});

test('Bag options bound with ^ give the editor choices and the cell captions, and follow Data', async t => {
    const options = () => {
        const bag = new Bag();
        bag.setItem('a', null, {code:'email', caption:'E-mail'});
        bag.setItem('b', null, {code:'sms', caption:'Text message'});
        return bag;
    };
    const f = await fixture(t, {values:'^.channelOptions', edit:{identifier:'code', labelAttribute:'caption'},
        channels:['email,sms'], data:{channelOptions:options()}});
    assert.equal(f.cell('r0').textContent, 'E-mail,Text message');
    const element = await f.open('r0');
    element.openChoices();
    assert.deepEqual(f.boxes(element).map(box => [box.value, box.checked]), [['email', true], ['sms', true]]);
    f.boxes(element)[1].click(); await f.settle();
    assert.equal(f.rows.getItem('r0.channels'), 'email');
    f.key(element.summary, 'Escape'); await tick();
    const changed = options(); changed.getNode('a').setAttr({caption:'Mail'});
    f.app.data.setItem('record.channelOptions', changed); await f.settle();
    assert.equal(f.cell('r0').textContent, 'Mail');
    changed.getNode('a').setAttr({caption:'Post mail'}); await f.settle();
    assert.equal(f.cell('r0').textContent, 'Post mail', 'a change inside the bound Bag re-renders the cells');
});

test('CSV export writes the captions shown by the cells', async t => {
    const f = await fixture(t);
    assert.equal(await f.csv(), 'Name,Channels\r\nItem 0,"Email,SMS"\r\nItem 1,\r\nItem 2,"SMS,fax"\r\n');
});

test('Python authors the checkBoxText column and JS shows its captions and edits its codes', async t => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? `${root}/.venv/bin/python`, ['-c', `
import json
from gramlot import GramlotBuilder
from genro_tytx import to_tytx
grammars = [json.load(open(f'src/gramlot/collections/{name}.json')) for name in ('inputs', 'grid')]
b = GramlotBuilder(collections=grammars)
g = b.root.div(datapath='record').grid(id='grid', storepath='.rows', rowMode='values')
s = g.struct()
s.column('channels', name='Channels', edit=dict(tag='checkBoxText', values='email:Email,sms:SMS,post:Post', popup=True))
print(to_tytx(b.source))
`], {cwd:root, encoding:'utf8'}).trim();
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const frames = layoutWindow(window);
    for (const name of ['showPopover', 'hidePopover', 'scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const app = new Gramlot({document:window.document, transport:false, collections:[inputs, grid], locale:'en-GB'});
    t.after(() => { app.dispose(); window.close(); });
    const rows = new Bag(); rows.setItem('r0', new Bag({channels:'sms,post'}));
    app.data.setItem('record', new Bag({rows}));
    app.src.startSource(wire); await tick(); frames.flush();
    const host = window.document.getElementById('grid');
    const cell = host.shadowRoot.querySelector('tr[data-row="r0"] td[data-field="channels"]');
    assert.equal(cell.textContent, 'SMS,Post');
    cell.dispatchEvent(new window.MouseEvent('dblclick', {bubbles:true})); await tick();
    const element = host.querySelector('[slot=cell-editor] gramlot-check-box-text');
    element.openChoices();
    element.control.querySelector('input[value=email]').click(); await tick();
    assert.equal(rows.getItem('r0.channels'), 'sms,post,email');
});
