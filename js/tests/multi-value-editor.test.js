import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {createDecimal, isDecimal, toTytx} from '@genrojs/tytx';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import systools from '../src/components/systools.js';
import inputs from '../src/components/inputs.js';
import {layoutWindow} from './helpers/layout-window.js';

const settle = () => new Promise(resolve => setTimeout(resolve, 0));

async function fixture(t, author) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    // jsdom has no top layer or scrolling layout for the choice controls.
    window.HTMLElement.prototype.showPopover = function () {};
    window.HTMLElement.prototype.hidePopover = function () {};
    window.HTMLElement.prototype.scrollIntoView = function () {};
    const app = new Gramlot({document:window.document, transport:false, collections:[inputs,systools], locale:'it-IT'});
    t.after(() => {app.dispose(); window.close();});
    const builder = new GramlotBuilder(null, {collections:[inputs,systools]});
    author(builder.root, app.data);
    app.src.startSource(builder.toTytx());
    await settle();
    const host = id => window.document.getElementById(id);
    return {data:app.data, host};
}

function row(editor, name) {
    return [...editor.querySelectorAll('.multi-value-row')].find(item =>
        item.querySelector('.multi-value-name').textContent === name);
}

function field(editor, name) {
    const item = row(editor, name);
    assert.ok(item, 'missing row ' + name);
    return item.querySelector('.multi-value-control');
}

function edit(widget, value, commit = true) {
    const input = widget.control;
    const {Event} = input.ownerDocument.defaultView;
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', {bubbles:true}));
    if (commit) input.dispatchEvent(new Event('change', {bubbles:true}));
    return input;
}

async function insert(editor, name, dtype) {
    const draft = editor.querySelector('.multi-value-add');
    edit(draft.querySelector('gramlot-combo-box'), name);
    if (dtype) {
        const picker = draft.querySelector('select');
        picker.value = dtype;
        picker.dispatchEvent(new picker.ownerDocument.defaultView.Event('change',{bubbles:true}));
    }
    await settle();
}

for (const mode of ['values', 'attributes']) {
    test(mode + ' mode edits only its own relative store and follows external changes', async t => {
        const {data, host} = await fixture(t, (root, data) => {
            for (const id of ['left', 'right']) {
                const props = {title:id, enabled:false};
                const pane = root.div({datapath:id});
                if (mode === 'values') {
                    data.setItem(id + '.props', new Bag(props), {marker:'keep'});
                    pane.multiValueEditor({id, storepath:'.props'});
                } else {
                    data.setItem(id + '.props', 'keep', props);
                    pane.multiValueEditor({id, storepath:'.props', rowMode:'attributes'});
                }
            }
        });
        const left = host('left'), right = host('right');
        const node = data.getNode('left.props');
        assert.equal(left.querySelector('.multi-value-heading span').textContent,'Properties');
        assert.equal(left.querySelector('.multi-value-add').hidden,false);
        const value = key => mode === 'values' ? node.value.getItem(key) : node.getAttr(key);
        assert.equal(field(left, 'title').control.value, 'left');
        edit(field(left, 'title'), 'Edited');
        field(left, 'enabled').control.click();
        await settle();
        assert.equal(value('title'), 'Edited');
        assert.equal(value('enabled'), true);
        assert.equal(field(right, 'title').control.value, 'right');
        assert.equal(field(right, 'enabled').control.checked, false);
        if (mode === 'values') {
            assert.equal(node.getAttr('marker'), 'keep');
            node.value.setItem('title', 'External');
            node.value.setItem('extra', 'Added');
            node.value.popNode('enabled');
        } else {
            assert.equal(row(left, 'value'), undefined);
            assert.equal(node.value, 'keep');
            node.setAttr({title:'External', extra:'Added', enabled:null});
        }
        await settle();
        assert.equal(host('left'), left);
        assert.equal(field(left, 'title').control.value, 'External');
        assert.equal(field(left, 'extra').control.value, 'Added');
        assert.equal(row(left, 'enabled'), undefined);
        assert.equal(row(right, 'extra'), undefined);
        await insert(left, 'newName');
        assert.equal(row(left,'newName'),undefined);
        await insert(left, 'newName','L');
        assert.equal(value('newName'),0);
        assert.equal(row(left,'newName').querySelector('.multi-value-badge').textContent,'L');
        assert.ok(row(left,'newName').querySelector('.multi-value-steps'));
        assert.equal(field(left,'newName').control.matches(':focus'),true);
        assert.equal(left.querySelector('.multi-value-add gramlot-combo-box').control.value,'');
        edit(field(left, 'newName'), '17');
        await settle();
        assert.equal(value('newName'),17);
        assert.equal(row(right, 'newName'), undefined);
        row(left, 'newName').querySelector('.multi-value-remove').control.click();
        await settle();
        assert.equal(row(left, 'newName'), undefined);
        if (mode === 'values') assert.equal(node.value.getNode('newName'), null);
        else assert.equal(Object.hasOwn(node.getAttr(), 'newName'), false);
        assert.equal(value('title'), 'External');
    });
}

test('attribute editor keeps an inferred numeric field when its value is cleared', async t => {
    const {host,data} = await fixture(t,(root,data) => {
        data.setItem('props','Payload',{count:5,quantity:3});
        data.setItem('ordinary','Payload',{count:5});
        root.multiValueEditor({id:'editor',storepath:'props',rowMode:'attributes'});
        root.numberTextBox({id:'ordinary',value:'^ordinary?count',dtype:'L'});
    });
    const target = data.getNode('props');
    const editor = host('editor');
    edit(field(editor,'count'),'');
    await settle();
    assert.equal(target.hasAttr('count'),true);
    assert.equal(target.getAttr('count'),null);
    assert.equal(field(editor,'count').localName,'gramlot-number-text-box');
    assert.equal(row(editor,'count').querySelector('.multi-value-badge').textContent,'L');

    edit(field(editor,'quantity'),'7');
    assert.deepEqual(target.getAttr(),{count:null,quantity:7});
    assert.equal(target.staticValue,'Payload');
    edit(field(editor,'count'),'9');
    assert.equal(target.getAttr('count'),9);

    edit(host('ordinary'),'');
    assert.equal(data.getNode('ordinary').hasAttr('count'),false);
});

test('first name in an absent store creates one property and keeps a blank name row', async t => {
    const {host,data} = await fixture(t, root => {
        root.multiValueEditor({id:'empty',storepath:'properties'});
    });
    const editor = host('empty');
    assert.equal(data.getNode('properties'),null);
    await insert(editor,'start');
    assert.equal(data.getNode('properties'),null);
    const picker = editor.querySelector('.multi-value-add select');
    assert.deepEqual([...picker.options].map(option=>option.value),['','T','L','R','N','B','D','H']);
    picker.value = 'H';
    picker.dispatchEvent(new picker.ownerDocument.defaultView.Event('change',{bubbles:true}));
    await settle();
    assert.equal(field(editor,'start').localName,'gramlot-time-text-box');
    assert.equal(data.getItem('properties.start'),null);
    assert.equal(editor.querySelectorAll('.multi-value-add').length,1);
});

test('fields select typed editors, preserve exact values and write choice codes', async t => {
    const {data, host} = await fixture(t, (root, data) => {
        const fields = new Bag();
        const props = new Bag();
        for (const [name, dtype, initial] of [
            ['title', 'T', 'Example'], ['enabled', 'B', false], ['count', 'L', 2], ['ratio', 'R', 1.5],
            ['amount', 'N', createDecimal('9007199254740993.25')], ['day', 'D', new Date('2026-10-16T00:00:00Z')],
            ['start', 'H', new Date('1970-01-01T09:30:00Z')]
        ]) {
            fields.setItem(name, null, {dtype});
            props.setItem(name, initial);
        }
        fields.setItem('ink', null, {widget:'colorpicker', dtype:'T', label:'Ink color'});
        fields.setItem('style', null, {widget:'filteringSelect', dtype:'T', values:'s:Solid,d:Dashed'});
        props.setItem('ink', '#123456');
        props.setItem('style', 's');
        data.setItem('item.props', props);
        data.setItem('item.fields', fields);
        root.div({datapath:'item'}).multiValueEditor({id:'editor', storepath:'.props', fields:'^.fields'});
    });
    const editor = host('editor'), props = data.getItem('item.props');
    const widget = name => field(editor, name);
    assert.equal(widget('title').localName, 'gramlot-textbox');
    assert.equal(widget('enabled').localName, 'gramlot-checkbox');
    assert.equal(widget('Ink color').localName, 'gramlot-colorpicker');
    assert.equal(widget('style').localName, 'gramlot-filtering-select');
    assert.equal(widget('style').control.value, 'Solid');
    assert.ok(row(editor,'count').querySelector('.multi-value-steps'));
    for (const name of ['ratio','amount']) assert.equal(row(editor,name).querySelector('.multi-value-steps'),null);
    row(editor,'count').querySelector('[aria-label="Increase count"]').click();
    assert.equal(props.getItem('count'),3);
    const count = widget('count').control;
    count.dispatchEvent(new count.ownerDocument.defaultView.KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,composed:true}));
    assert.equal(props.getItem('count'),2);
    edit(widget('count'), '7');
    edit(widget('ratio'), '2,75');
    edit(widget('amount'), '9007199254740993,75');
    edit(widget('day'), '18/10/2026');
    edit(widget('start'), '23:45');
    edit(widget('Ink color'), '#654321');
    const input = edit(widget('style'), 'Das', false);
    await settle();
    input.dispatchEvent(new input.ownerDocument.defaultView.KeyboardEvent('keydown', {key:'Enter', bubbles:true}));
    await settle();
    assert.equal(props.getItem('count'), 7);
    assert.equal(props.getItem('ratio'), 2.75);
    assert.ok(isDecimal(props.getItem('amount')));
    assert.equal(props.getItem('amount').toString(), '9007199254740993.75');
    assert.equal(props.getItem('day').toISOString(), '2026-10-18T00:00:00.000Z');
    assert.equal(props.getItem('start').toISOString(), '1970-01-01T23:45:00.000Z');
    assert.equal(props.getItem('ink'), '#654321');
    assert.equal(props.getItem('style'), 'd');
    edit(widget('count'), '3,5');
    assert.equal(props.getItem('count'), 7);
});

test('metadata updates and additions use the declared editors without changing the model', async t => {
    const fields = new Bag();
    fields.setItem('color', null, {dtype:'T', label:'Color'});
    fields.setItem('enabled', null, {dtype:'B'});
    const {data, host} = await fixture(t, (root, data) => {
        data.setItem('item.props', null, {color:'#123456'});
        data.setItem('item.fields', fields);
        root.div({datapath:'item'}).multiValueEditor({id:'editor', rowMode:'attributes', storepath:'.props', fields:'^.fields'});
    });
    const editor = host('editor'), node = data.getNode('item.props');
    assert.equal(field(editor, 'Color').localName, 'gramlot-textbox');
    assert.equal(row(editor, 'enabled'), undefined);
    fields.getNode('color').setAttr({label:'Accent', widget:'colorpicker'});
    await settle();
    assert.equal(field(editor, 'Accent').localName, 'gramlot-colorpicker');
    assert.equal(field(editor, 'Accent').control.value, '#123456');
    await insert(editor, 'enabled');
    assert.equal(field(editor, 'enabled').localName, 'gramlot-checkbox');
    assert.equal(node.getAttr('enabled'), false);
    field(editor, 'enabled').control.click();
    await settle();
    assert.deepEqual(node.getAttr(), {color:'#123456', enabled:true});
    assert.equal(node.value, null);
});

test('unrelated edits preserve the active draft and nested data remains outside the flat editor', async t => {
    const props = new Bag({title:'Original', other:'Second', nested:new Bag({key:'Untouched'})});
    const {host, data} = await fixture(t, (root, data) => {
        data.setItem('item.props', props);
        root.div({datapath:'item'}).multiValueEditor({id:'editor', storepath:'.props'});
    });
    const editor = host('editor');
    assert.equal(row(editor, 'nested'), undefined);
    const input = edit(field(editor, 'title'), 'Draft', false);
    input.setSelectionRange(1, 3);
    props.setItem('other', 'Externally edited');
    await settle();
    assert.equal(field(editor, 'other').control.value, 'Externally edited');
    assert.equal(field(editor, 'title').control, input);
    assert.equal(input.getRootNode().activeElement, input);
    assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['Draft', 1, 3]);
    assert.equal(props.getItem('nested.key'), 'Untouched');
    data.setItem('item.props', new Bag({replacement:'New store'}));
    await settle();
    assert.equal(row(editor, 'title'), undefined);
    assert.equal(field(editor, 'replacement').control.value, 'New store');
    props.setItem('stale', 'Old store');
    await settle();
    assert.equal(row(editor, 'stale'), undefined);
});

test('attribute keys are data, never paths, and an insertion cannot overwrite an existing key', async t => {
    const attrs = {quantity:0, title:'Keep', value:'Attribute', 'nested.key':'Literal', 'bad?key':'Other', record:{key:'Object'}};
    const {host, data} = await fixture(t, (root, data) => {
        data.setItem('item.props', 'Payload', attrs);
        root.div({datapath:'item'}).multiValueEditor({id:'editor', storepath:'.props', rowMode:'attributes'});
    });
    const editor = host('editor');
    assert.equal(row(editor, 'nested.key'), undefined);
    assert.equal(row(editor, 'bad?key'), undefined);
    assert.equal(row(editor, 'record'), undefined);
    await insert(editor, 'title','T');
    await insert(editor, 'new.key','B');
    const node = data.getNode('item.props');
    row(editor,'quantity').querySelector('[aria-label="Decrease quantity"]').click();
    assert.equal(node.getAttr('quantity'),-1);
    row(editor,'quantity').querySelector('[aria-label="Increase quantity"]').click();
    assert.equal(node.value, 'Payload');
    assert.deepEqual(node.getAttr(), attrs);
    edit(field(editor, 'value'), 'Updated attribute');
    await settle();
    assert.equal(node.getAttr('value'), 'Updated attribute');
    assert.equal(node.value, 'Payload');
    assert.equal(field(editor, 'title').control.value, 'Keep');
});

for (const rowMode of ['attributes','values']) {
    test(rowMode + ' autinsert keeps drafts outside Data and commits once', async t => {
        const {host,data} = await fixture(t,(root,data)=>{
            data.setItem('export.props',rowMode==='values' ? new Bag({taken:'keep'}) : 'keep',{taken:'keep'});
            root.multiValueEditor({id:'edit',storepath:'export.props',rowMode});
        });
        const editor = host('edit'), draft = editor.querySelector('.multi-value-add');
        const picker = draft.querySelector('select');
        const {KeyboardEvent,Event} = picker.ownerDocument.defaultView;
        const before = toTytx(data.getItem('export'));
        for (const name of ['taken','constructor','prototype','__proto__','bad.key','bad?path','pending']) {
            await insert(editor,name,name==='pending' ? undefined : 'B');
            assert.equal(toTytx(data.getItem('export')),before);
            if (name!=='pending') assert.match(editor.querySelector('.multi-value-error').textContent,/unused/);
            picker.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
            await settle();
            assert.equal(picker.value,'');
            assert.equal(draft.querySelector('gramlot-combo-box').control.value,'');
            assert.equal(toTytx(data.getItem('export')),before);
        }
        for (const [name,dtype,value] of [['flag','B',false],['count','L',0]]) {
            await insert(editor,name,dtype);
            picker.dispatchEvent(new Event('change',{bubbles:true}));
            picker.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',repeat:true,bubbles:true}));
            await settle();
            assert.equal(rowMode==='values' ? data.getItem('export.props.'+name) : data.getNode('export.props').getAttr(name),value);
            assert.equal(editor.querySelectorAll('.multi-value-add').length,1);
            assert.equal(picker.value,'');
        }
        assert.equal(editor.querySelectorAll('.multi-value-row').length,3);
    });
}
