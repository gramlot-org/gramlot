import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot,GramlotBuilder} from '../src/index.js';
import {Page} from '../src/server/page-base.js';
import layout from '../src/components/layout.js';
import inputs from '../src/components/inputs.js';
import {layoutWindow} from './helpers/layout-window.js';

const settle = () => new Promise(resolve => setTimeout(resolve, 0));
async function mount(t, build) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const frames = layoutWindow(window);
    for (const name of ['showPopover','hidePopover','scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    window.HTMLDialogElement.prototype.showModal = function() { this.open = true; };
    window.HTMLDialogElement.prototype.close = function() { this.open = false; };
    const collections = [layout,inputs];
    const app = new Gramlot({document:window.document, transport:false, collections});
    t.after(() => { app.dispose(); window.close(); });
    const errors = [];
    t.mock.method(app.src.binding, 'reportError', err => errors.push(err.message));
    const b = new GramlotBuilder(null,{collections,page:new Page()});
    build(b.root, app);
    app.src.startSource(b.toTytx());
    await settle(); frames.flush(); await settle();
    const bars = [...window.document.querySelectorAll('gramlot-stack-buttons')];
    const buttons = bar => [...bar.shadowRoot.querySelectorAll('[aria-pressed]')];
    return {window, app, bars, buttons, errors};
}

test('Frame, ancestor, id and reference controls follow the same live Stack', async t => {
    const {bars,buttons,app,errors} = await mount(t, (root,app) => {
        app.data.setItem('caption','Beta');
        const frame = root.framePane();
        frame.top.menu({presentation:'bar',slots:'stackButtons'});
        const stack = frame.center.stackContainer({nodeId:'pages',node_label:'pages',selectedPage:'^page'});
        const a = stack.contentPane({title:'Alpha',pageName:'a',node_label:'a'});
        a.menu({presentation:'bar',slots:'parentStackButtons'});
        stack.contentPane({title:'^caption',pageName:'b',node_label:'b',stackbutton_color:'red'});
        stack.contentPane({pageName:'noTitle'});
        frame.bottom.stackButtons({stackNodeId:'pages'});
        frame.bottom.menu({presentation:'bar',slots:'stackButtons',stackButtons_stackNode:stack});
    });
    assert.deepEqual(errors,[]);
    assert.equal(bars.length,4);
    for (const bar of bars) assert.deepEqual(buttons(bar).map(b=>b.title),['Alpha','Beta']);
    buttons(bars[0])[1].click(); await settle();
    assert.equal(app.data.getItem('page'),'b');
    app.data.setItem('caption','Updated');await settle();
    for (const bar of bars) {
        const b = buttons(bar)[1];
        assert.equal(b.getAttribute('aria-pressed'),'true');
        assert.equal(b.title,'Updated');
        assert.equal(b.lastChild.style.color,'red');
    }
    const pages = app.src.binding.nodeIds.get('pages');
    pages.value.getNode('b').setAttr({disabled:true}); await settle();
    assert.equal(app.data.getItem('page'),'noTitle'); // An untitled page still participates in Stack selection.
    assert.ok(buttons(bars[0])[1].disabled);
    pages.value.getNode('b').setAttr({hidden:true}); await settle();
    assert.ok(buttons(bars[0])[1].parentNode.hidden);
    pages.value.popNode('b');await settle();
    for (const bar of bars) assert.equal(buttons(bar).length,1);
    assert.deepEqual(errors,[]);
});

test('Stack veto, cancel, confirm and previous page preserve Data', async t => {
    const {app,window,bars,buttons,errors} = await mount(t, (root,app) => {
        app.data.setItem('page','b');
        app.data.setItem('draft','Keep');
        const stack = root.stackContainer({nodeId:'pages',selectedPage:'^page'});
        stack.contentPane({title:'Alpha',pageName:'a',closable:true,onClose:'return false'});
        stack.contentPane({title:'Beta',pageName:'b',closable:true,onClose:'return "Discard page?"'}).textbox({value:'^draft'});
        stack.contentPane({title:'Gamma',pageName:'c',closable:true});
        root.stackButtons({stack});
    });
    const bar = bars[0];
    const close = title => bar.shadowRoot.querySelector('[aria-label="Close '+title+'"]').click();
    close('Alpha');await settle();
    assert.equal(buttons(bar).length,3);
    const dialog = () => window.document.querySelector('dialog.gramlot-ask');
    close('Beta');close('Beta');await settle();
    assert.equal(window.document.querySelectorAll('dialog.gramlot-ask').length,1, errors.join());
    assert.match(dialog().textContent,/Discard page/);
    dialog().dispatchEvent(new window.Event('cancel',{cancelable:true}));await settle();
    assert.equal(buttons(bar).length,3);
    close('Beta');await settle();
    dialog().querySelector('button[type=submit]').click();await settle();
    assert.deepEqual(buttons(bar).map(b=>b.title),['Alpha','Gamma']);
    assert.equal(app.data.getItem('page'),'a');
    assert.equal(app.data.getItem('draft'),'Keep');
    close('Gamma');await settle();
    assert.equal(buttons(bar).length,1);
    assert.deepEqual(errors,[]);
});

test('Two Stacks, dynamic panels, icon caption and control removal',async t=>{
    const {app,bars,buttons,errors} = await mount(t, root => {
        for(const id of ['one','two']){
            const stack = root.stackContainer({nodeId:id,selectedPage:'^'+id});
            stack.contentPane({title:'First',pageName:'first',iconTitle:'settings'});
            root.stackButtons({stackNodeId:id,node_label:id+'Bar'});
        }
    });
    const node=app.src.binding.nodeIds.get('two');
    app.src.builder.wrapSource(node).contentPane({title:'Second',pageName:'second'});
    await settle();
    assert.equal(buttons(bars[0]).length,1);
    assert.equal(buttons(bars[1]).length,2);
    assert.equal(buttons(bars[0])[0].getAttribute('aria-label'),'First');
    assert.equal(buttons(bars[0])[0].lastChild.textContent,'');
    buttons(bars[1])[1].click();await settle();
    assert.equal(app.data.getItem('one'),'first');
    assert.equal(app.data.getItem('two'),'second');
    node.parentBag.popNode('twoBar');await settle();
    app.data.setItem('two','first');await settle();
    assert.equal(buttons(bars[1]).length,0);
    assert.deepEqual(errors,[]);
});

test('An ambiguous central Stack does not receive clicks',async t=>{
    const {bars,buttons,errors} = await mount(t, root => {
        const frame = root.framePane();
        frame.top.stackButtons();
        frame.center.stackContainer().contentPane({title:'One'});
        frame.center.stackContainer().contentPane({title:'Two'});
    });
    assert.equal(buttons(bars[0]).length,0);
    assert.match(errors.join(),/one central Stack/);
});

test('Switching the target by Data releases the old Stack',async t=>{
    const {app,bars,buttons,errors} = await mount(t, (root,app) => {
        app.data.setItem('target','left');
        root.stackButtons({stackNodeId:'^target'});
        for (const name of ['left','right']) {
            const stack = root.stackContainer({nodeId:name});
            stack.contentPane({title:name,node_label:'item'});
        }
    });
    assert.equal(buttons(bars[0])[0].title,'left');
    app.data.setItem('target','right');await settle();
    app.src.binding.nodeIds.get('left').value.getNode('item').setAttr({title:'Changed'});
    await settle();
    assert.equal(buttons(bars[0])[0].title,'right');
    assert.deepEqual(errors,[]);
});
