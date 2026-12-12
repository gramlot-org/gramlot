import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import tree from '../src/components/tree.js';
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
    const app = new Gramlot({document:window.document, transport:false, collections:[tree,inputs,systools], locale:'it-IT'});
    t.after(() => {app.dispose(); window.close();});
    const builder = new GramlotBuilder(null, {collections:[tree,inputs,systools]});
    author(builder.root, app.data);
    app.src.startSource(builder.toTytx());
    await settle();
    const host = id => window.document.getElementById(id);
    return {data:app.data, host};
}

test('bagNodeEditor follows relative selection for value and typed attribute edits', async t => {
    const properties = new Bag();
    properties.setItem('first','Title',{value:'Attribute',flag:false});
    properties.setItem('parent',new Bag({count:2}),{flag:true});
    const {host,data} = await fixture(t,(root,data)=>{
        data.setItem('demo.record',properties);
        data.setItem('demo.path','first');
        const fields = new Bag();
        fields.setItem('flag',null,{label:'Enabled',dtype:'B'});
        data.setItem('demo.fields',fields);
        root.div({datapath:'demo'}).bagNodeEditor({id:'detail',storepath:'.record',selectedPath:'^.path',fields:'^.fields'});
    });
    const detail = host('detail');
    const value = () => detail.querySelector('gramlot-textbox,gramlot-number-text-box').control;
    const write = (control,text) => {
        control.value=text;
        for (const type of ['input','change']) control.dispatchEvent(new control.ownerDocument.defaultView.Event(type,{bubbles:true}));
    };
    assert.equal(value().value,'Title');
    write(value(),'Updated');
    assert.equal(properties.getItem('first'),'Updated');
    assert.equal(properties.getNode('first').getAttr('value'),'Attribute');
    detail.querySelector('gramlot-multi-value-editor gramlot-checkbox').control.click();
    assert.equal(properties.getNode('first').getAttr('flag'),true);
    assert.ok([...detail.querySelectorAll('.multi-value-name')].some(el=>el.textContent==='Enabled'));
    data.setItem('demo.path','parent');
    await settle();
    assert.equal(detail.querySelector('gramlot-multi-value-editor')!==null,true);
    assert.equal(detail.querySelector('gramlot-number-text-box'),null);
    data.setItem('demo.path','parent.count');
    await settle();
    assert.equal(value().value,'2');
    detail.querySelector('.bag-node-value [aria-label="Increase Value"]').click();
    assert.equal(properties.getItem('parent.count'),3);
    write(value(),'7');
    assert.equal(properties.getItem('parent.count'),7);
    properties.setItem('parent.count',9);
    await settle();
    assert.equal(value().value,'9');
    data.setItem('demo.path',null);
    await settle();
    assert.equal(detail.querySelector('gramlot-multi-value-editor'),null);
});

test('bagEditor composes a Tree and detail with a shared or instance-local selection', async t=>{
    const {host,data} = await fixture(t,(root,data)=>{
        data.setItem('demo.record',new Bag({first:'One',second:'Two'}));
        data.setItem('demo.path','second');
        const pane = root.div({datapath:'demo'});
        pane.bagEditor({id:'local',storepath:'.record'});
        pane.bagEditor({id:'other',storepath:'.record'});
        pane.bagEditor({id:'shared',storepath:'.record',selectedPath:'^.path'});
    });
    const text = id => host(id).querySelector('gramlot-bag-node-editor gramlot-textbox')?.control.value;
    const pick = (id,path) => {
        const tree = host(id).querySelector('gramlot-tree');
        const row = [...tree.shadowRoot.querySelectorAll('[role=treeitem]')].find(row=>row.dataset.path===path);
        row.querySelector('.row').click();
    };
    assert.equal(text('local'),undefined);
    assert.equal(text('shared'),'Two');
    pick('local','first');
    await settle();
    assert.equal(text('local'),'One');
    assert.equal(text('other'),undefined);
    assert.equal(data.getItem('demo.path'),'second');
    pick('shared','first');
    await settle();
    assert.equal(data.getItem('demo.path'),'first');
    data.getItem('demo.record').popNode('first');
    await settle();
    assert.equal(text('shared'),undefined);
    assert.equal(text('local'),undefined);
});
