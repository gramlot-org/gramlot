import {JSDOM} from 'jsdom';
import {Bag,Gramlot,GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import assert from 'node:assert/strict';
import test from 'node:test';

const tick = () => new Promise(resolve => setTimeout(resolve,5));

async function setup(t, withButtons = false) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    for (const name of ['showPopover','hidePopover','scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const collections = [inputs,layout];
    const app = new Gramlot({document:window.document,transport:false,collections});
    t.after(() => {app.dispose();window.close();});
    const names = ['Template','General','Images','README'];
    const calls = [];
    let finish, check;
    class Logic {
        createApp(source,{data}) { calls.push(data); return new Promise(resolve => {finish = resolve;}); }
        cancel() { calls.push('cancel'); }
    }
    app.src.logicRegistry.register(Logic,{group:null,resource:'/wizard-test.js'});
    const pending = new Promise(resolve => {check = resolve;});
    app.rpc.call = (_kind,_method,{value}) => value === 'slow' ? pending : Promise.resolve({value});
    app.data.setItem('record',new Bag(Object.fromEntries(names.map(n => [n,new Bag({value:n==='General'?'':'ok'})]))));
    const b = new GramlotBuilder(null,{collections});
    const stack = b.root.stackContainer({id:'wizard',node_label:'wizard',variant:'wizard',form:true,
        datapath:'record',selectedPage:'^currentStep',onFinish:'createApp',finishLabel:'Create',onCancel:'cancel'});
    for (const name of names) {
        const pane = stack.contentPane({pageName:name,title:name,datapath:'.'+name});
        pane.textbox({id:name,value:'^.value',...name==='General'?{validate_notnull:true,validate_remote:'check'}:{}});
    }
    if (withButtons) b.root.stackButtons({stack});
    app.src.startSource(b.toTytx());
    await tick();
    const shadow = window.document.getElementById('wizard').shadowRoot;
    const field = window.document.getElementById('General').control;
    const change = async value => {
        field.focus();
        field.value = value;
        for (const type of ['input','change']) field.dispatchEvent(new window.Event(type,{bubbles:true}));
        await tick();
    };
    const [cancel,back,next] = shadow.querySelectorAll('.actions button');
    return {app,calls,field,change,buttons:window.document.querySelector("gramlot-stack-buttons"),finish:value=>finish(value),check:value=>check({value}),
        current:()=>app.data.getItem('currentStep'),steps:shadow.querySelectorAll('.steps button'),
        cancel,back,next,click:async button=>{button.click();await tick();}};
}

test('Wizard gates navigation, retains values and submits a single validated Bag', async t => {
    const w = await setup(t);
    const {click,next,back,steps,current} = w;
    assert.equal(current(),'Template');
    assert.ok(steps[2].disabled);
    w.app.data.setItem('currentStep','Images');
    await tick();
    assert.equal(current(),'Template');
    await click(next);
    assert.equal(current(),'General');
    await click(next);
    assert.equal(current(),'General');
    assert.equal(w.field.getRootNode().activeElement,w.field);
    await w.change('slow');
    await click(next);
    assert.ok(next.disabled);
    w.check('slow');
    await tick();
    assert.equal(current(),'Images');
    await click(back);
    assert.equal(w.field.value,'slow');
    await click(steps[0]);
    assert.equal(current(),'Template');
    await click(next);
    await click(next);
    await click(next);
    assert.equal(next.textContent,'Create');
    await click(next);
    await click(next);
    assert.equal(w.calls.length,1);
    assert.equal(w.calls[0].getItem('General.value'),'slow');
    w.finish(true);
    await tick();
    assert.ok(next.disabled);
});

test('Wizard cancel restores the original record and ignores late validation', async t => {
    const w = await setup(t);
    await w.click(w.next);
    await w.change('slow');
    await w.click(w.cancel);
    w.check('stale');
    await tick();
    assert.equal(w.current(),'Template');
    assert.equal(w.app.data.getItem('record.General.value'),'');
    assert.deepEqual(w.calls,['cancel']);
});

test('Finish revisits invalid earlier steps and allows retry after a refused submission', async t => {
    const w = await setup(t);
    await w.click(w.next);
    await w.change('demo');
    await w.click(w.next);
    await w.click(w.next);
    w.app.data.setItem('record.General.value','');
    await w.click(w.next);
    assert.equal(w.current(),'General');
    assert.equal(w.calls.length,0);
    await w.change('fixed');
    await w.click(w.next);
    await w.click(w.next);
    await w.click(w.next);
    w.finish(false);
    await tick();
    assert.equal(w.current(),'README');
    assert.equal(w.next.disabled,false);
    await w.click(w.next);
    assert.equal(w.calls.length,2);
    w.finish(true);
    await tick();
});

test('External Stack buttons can only revisit completed Wizard steps', async t => {
    const w = await setup(t,true);
    const buttons = w.buttons.shadowRoot.querySelectorAll('button[aria-pressed]');
    assert.equal(buttons.length,4);
    assert.ok(buttons[2].disabled);
    await w.click(buttons[2]);
    assert.equal(w.current(),'Template');
    await w.click(w.next);
    assert.equal(w.current(),'General');
    assert.equal(buttons[0].disabled,false);
    await w.click(buttons[0]);
    assert.equal(w.current(),'Template');
});
