import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import {assertFieldMapsByAddress} from './helpers/editing-session-addresses.js';

const tick = () => new Promise(resolve => setTimeout(resolve,0));
function fixture(t, extra = () => {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    for (const name of ['showPopover','hidePopover','scrollIntoView']) window.HTMLElement.prototype[name] = function() {};
    const app = new Gramlot({document:window.document,transport:false,collections:[inputs],locale:'en-GB'});
    app.data.setItem('record',new Bag({name:'Mario',amount:12,date:new Date('2026-10-29T00:00:00Z')}));
    const builder = new GramlotBuilder(null,{collections:[inputs]});
    const form = builder.root.div({node_label:'form',form:true,datapath:'record'});
    form.textbox({node_label:'name',id:'name',value:'^.name',validate_notnull:true});
    form.numberTextBox({node_label:'amount',id:'amount',value:'^.amount',validate_min:0});
    form.dateTextBox({node_label:'date',id:'date',value:'^.date'});
    extra(form,app,builder.root);
    app.src.startSource(builder.toTytx());
    t.after(() => { app.dispose(); window.close(); });
    const owner = app.src.builder.source.getNode('main.form');
    const host = id => window.document.getElementById(id);
    const fire = (control,type) => control.dispatchEvent(new window.Event(type,{bubbles:true}));
    const edit = (id,value,commit=true) => { const control=host(id).control; control.focus();control.value=value;fire(control,'input');if(commit)fire(control,'change'); };
    return {app,owner,state:owner.formState,host,edit,fire,window};
}

test('form baseline, previous values, invalid current Data and return to clean',async t => {
    const f=fixture(t); await tick();
    assert.equal(f.state.status.status,'ok');
    f.edit('name','Luigi'); assert.equal(f.app.data.getItem('record.name'),'Luigi');
    assert.equal(f.state.status.status,'changed');
    assert.equal(f.state.registers.getItem('changes.name.previous'),'Mario');
    f.edit('name','Mario'); assert.equal(f.state.status.status,'ok');
    f.edit('name',''); assert.equal(f.app.data.getItem('record.name'),'');
    assert.equal(f.state.status.status,'error'); assert.equal(f.state.accept(),false);
    f.edit('name','Ada'); assert.equal(f.state.accept(),true);
    assert.equal(f.state.registers.getItem('baseline.name'),'Ada'); assert.equal(f.state.status.status,'ok');
});

test('unparseable number/date drafts live on Source; typed invalid numbers live in Data',async t => {
    const f=fixture(t); await tick();
    const input=f.host('amount');
    f.edit('amount','-'); assert.equal(f.owner.value.getNode('amount')._internal.formDraft,'-');
    assert.equal(f.app.data.getItem('record.amount'),12); assert.equal(f.state.accept(),false);
    f.edit('amount','-3'); assert.equal(f.app.data.getItem('record.amount'),-3);
    assert.equal(f.state.status.valid,false); assert.equal(Object.hasOwn(f.owner.value.getNode('amount')._internal,'formDraft'),false);
    f.edit('amount','15'); f.edit('date','not a date');
    assert.equal(f.owner.value.getNode('date')._internal.formDraft,'not a date'); assert.equal(f.state.accept(),false);
    f.state.restore(); await tick();
    assert.equal(f.app.data.getItem('record.amount'),12); assert.equal(f.state.status.status,'ok');
    assert.equal(f.host('amount'),input); assert.equal(f.host('amount').control.value,'12');
});

test('pending validations block acceptance and late answers cannot replace newer edits',async t => {
    let answer;
    const f=fixture(t,(form,app) => {
        form.editingStatus({id:'reports'});
        form.textbox({node_label:'remote',id:'remote',value:'^.remote',validate_remote:'check'});
        app.data.setItem('record.remote','ready');
        app.rpc.call=(_kind,_method,{value}) => value==='slow' ? new Promise(resolve => {answer=resolve;}) : Promise.resolve({value});
    }); await tick();
    f.edit('remote','slow'); assert.equal(f.app.data.getItem('record.remote'),'slow');
    assert.equal(f.state.status.pending,true); assert.equal(f.state.accept(),false);
    await tick();
    assert.equal(f.host('reports').shadowRoot.querySelector('[data-kind=semaphore]').dataset.status,'pending');
    f.edit('remote','new'); await tick(); answer({value:'STALE'}); await tick();
    assert.equal(f.app.data.getItem('record.remote'),'new'); assert.equal(f.state.status.pending,false);
    assert.equal(f.state.accept(),true);
});

test('external edits, removal and separate scopes preserve registers and instances',async t => {
    const f=fixture(t,(_form,app,root) => {
        app.data.setItem('other',new Bag({name:'Other'}));
        root.div({node_label:'other',form:true,datapath:'other'}).textbox({id:'other-name',value:'^.name',validate_notnull:true});
    });await tick();
    const other=f.app.src.builder.source.getNode('main.other').formState;
    f.edit('name',''); assert.equal(other.status.status,'ok');
    f.owner.value.popNode('name'); await tick(); assert.equal(f.state.status.valid,true);
    f.app.data.setItem('record.amount',23);await tick();assert.equal(f.state.status.dirty,true);
    const node=f.owner.value.getNode('amount'),host=f.host('amount');
    const mount=host.parentNode;host.remove();mount.append(host);await tick();
    assert.equal(f.host('amount'),host);assert.equal(f.state.fields.has(node.fullpath),true);
    f.state.restore();await tick();assert.equal(f.state.status.status,'ok');
});


test('initial errors and dynamic validation rules gate acceptance without recreating fields',async t => {
    const f=fixture(t,(form,app) => { app.data.setItem('required',false); app.data.setItem('record.extra','');
        form.textbox({id:'extra',value:'^.extra',validate_notnull:'^required'}); });
    await tick();const host=f.host('extra');
    f.app.data.setItem('required',true);assert.equal(f.state.accept(),false);await tick();
    assert.equal(f.state.status.valid,false);assert.equal(f.host('extra'),host);
    f.app.data.setItem('required',false);await tick();assert.equal(f.state.status.valid,true);
});

test('accept flushes an uncommitted editor and restore retains typed dates and nested Bag snapshots',async t => {
    const f=fixture(t);await tick();
    f.edit('name','Luigi',false);assert.equal(f.app.data.getItem('record.name'),'Mario');
    assert.equal(f.state.accept(),true);assert.equal(f.app.data.getItem('record.name'),'Luigi');
    f.app.data.setItem('record.date',new Date('2026-10-29T00:00:00Z'));await tick();
    assert.equal(f.state.status.dirty,false);
    f.app.data.setItem('record.nested',new Bag({a:1}));await tick();
    assert.equal(f.state.registers.getItem('changes.nested.existed'),false);
    f.state.restore();await tick();assert.equal(f.app.data.getNode('record.nested'),null);
    assert.equal(f.app.data.getItem('record.date').toISOString(),'2026-10-29T00:00:00.000Z');
});

test('form scope relocation follows relative paths and preserves controls',async t => {
    const f=fixture(t);await tick();const host=f.host('name');
    f.app.data.setItem('moved',f.app.data.getItem('record').deepcopy());
    f.owner.setAttr({datapath:'moved'});await tick();
    f.edit('name','Moved');assert.equal(f.app.data.getItem('moved.name'),'Moved');
    assert.equal(f.app.data.getItem('record.name'),'Mario');assert.equal(f.host('name'),host);
    f.state.restore();await tick();assert.equal(f.app.data.getItem('moved.name'),'Mario');
});

test('async field removal clears pending/error registers and does not revive on completion',async t => {
    let answer;
    const f=fixture(t,(form,app) => {
        form.textbox({node_label:'remote',id:'remote',value:'^.remote',validate_remote:'check'});
        app.data.setItem('record.remote','ready');
        app.rpc.call=() => new Promise(resolve => { answer=resolve; });
    });await tick();assert.equal(f.state.status.pending,true);
    f.owner.value.popNode('remote');assert.equal(f.state.status.pending,false);
    answer({errorcode:'bad',message:'Late error'});await tick();assert.equal(f.state.status.valid,true);
});

test('form records are not stored on Logic and pending validation survives DOM relocation',async t => {
    const answers=[];
    const f=fixture(t,(form,app) => {
        form.textbox({node_label:'remote',id:'remote',value:'^.remote',validate_remote:'check'});
        app.data.setItem('record.remote','ready');
        app.rpc.call=() => new Promise(resolve => answers.push(resolve));
    });await tick();const host=f.host('remote'),mount=host.parentNode;
    host.remove();mount.append(host);assert.equal(f.state.accept(),false);await tick();
    answers.at(-1)({errorcode:'bad',message:'Rejected'});await tick();
    assert.equal(f.state.status.valid,false);assert.equal(f.host('remote'),host);
    assert.equal(f.owner.value.getNode('remote').formState,f.state);
});


test('selected identity resolution and hard-condition errors block a form',async t => {
    const f=fixture(t,(form,app) => {
        app.data.setItem('record.customer',1);app.data.setItem('state','NSW');
        form.dbSelect({id:'customer',value:'^.customer',table:'customer',condition:'$state = :state',condition_state:'^state'});
        app.rpc.call=async (_kind,_method,params) => ({rows:[{id:1,name:'Mario'}],identifier:'id',caption:'name',
            ...(params.state==='VIC' ? {errors:'Customer belongs to another state.'} : {})});
    });await tick();await tick();
    assert.equal(f.state.status.status,'ok');assert.equal(f.host('customer').control.value,'Mario');
    f.app.data.setItem('state','VIC');assert.equal(f.state.accept(),false);await tick();await tick();
    assert.equal(f.app.data.getItem('record.customer'),1);assert.equal(f.state.status.valid,false);
    assert.equal(f.state.accept(),false);
    f.app.data.setItem('state','NSW');await tick();await tick();assert.equal(f.state.status.valid,true);
});

test('restoring a rejected text draft and typed zero does not recreate or lose the baseline',async t => {
    const f=fixture(t);await tick();const host=f.host('name');
    f.edit('name','');f.edit('amount','0');assert.equal(f.app.data.getItem('record.amount'),0);
    f.state.restore();await tick();assert.equal(f.host('name'),host);assert.equal(host.control.value,'Mario');
    assert.equal(f.state.status.status,'ok');
});


test('required dbSelect candidate lookup gates acceptance until the unique candidate is validated', async t => {
    let answer;
    const f=fixture(t,(form,app) => {
        app.data.setItem('record.customer',1);app.data.setItem('state','NSW');
        form.dbSelect({id:'customer',value:'^.customer',table:'customer',validate_notnull:true,
            condition:'$state = :state',condition_state:'^state'});
        app.rpc.call=async (_kind,_method,params) => {
            if (params.state === 'VIC' && Object.hasOwn(params,'select_qs')) {
                return new Promise(resolve => {answer=resolve;});
            }
            return {rows:[{id:params.select_id ?? 1,name:'Customer'}],identifier:'id',caption:'name'};
        };
    });await tick();await tick();
    f.app.data.setItem('state','VIC');assert.equal(f.state.accept(),false);
    answer({rows:[{id:2,name:'Victoria customer'}],identifier:'id',caption:'name'});
    await tick();await tick();
    assert.equal(f.app.data.getItem('record.customer'),2);assert.equal(f.state.status.pending,false);
    assert.equal(f.state.accept(),true);
});


test('restore clears incomplete editor text even when the typed Data never changed',async t => {
    const f=fixture(t);await tick();
    f.edit('amount','-');f.edit('date','31/');
    assert.equal(f.app.data.getItem('record.amount'),12);
    f.state.restore();await tick();
    assert.equal(f.host('amount').control.value,'12');
    assert.notEqual(f.host('date').control.value,'31/');
    assert.equal(f.state.status.status,'ok');
    assert.equal(f.state.registers.getItem('drafts').length,0);
});

test('two controls on one Data field keep independent validation contributions',async t=>{
    const f=fixture(t,(form)=>{form.textbox({node_label:'mirror',id:'mirror',value:'^.name'});});await tick();
    f.edit('name','');await tick();
    f.edit('mirror','');await tick();
    assert.equal(f.state.status.valid,false,'a permissive mirror must not erase the required error');
    f.owner.value.popNode('mirror');await tick();
    assert.equal(f.state.status.valid,false,'disposing the mirror must not erase another control error');
    f.edit('name','Ada');await tick();assert.equal(f.state.status.valid,true);
});

test('form field maps reference Source nodes by fullpath, also with two fields on one Data path',async t=>{
    const f=fixture(t,(form)=>{form.textbox({node_label:'mirror',id:'mirror',value:'^.name',validate_len:'3:'});});await tick();
    assertFieldMapsByAddress(f.state);
    const name=f.owner.value.getNode('name'),mirror=f.owner.value.getNode('mirror');
    assert.equal(f.state.fieldNode(name.fullpath),name);assert.equal(f.state.fieldNode(mirror.fullpath),mirror);
    assert.equal(f.state.validations.get(name.fullpath).path,f.state.validations.get(mirror.fullpath).path);
    f.edit('mirror','Al');await tick();
    assert.equal(f.state.status.valid,false);assertFieldMapsByAddress(f.state);
    f.edit('amount','-');assertFieldMapsByAddress(f.state);
    f.edit('amount','5');f.edit('name','Alice');await tick();
    assert.equal(f.state.status.valid,true);assert.equal(f.state.accept(),true);
    const mirrorPath=mirror.fullpath;f.owner.value.popNode('mirror');await tick();
    assert.equal(f.state.validations.has(mirrorPath),false);
    assert.throws(()=>f.state.fieldNode(mirrorPath),/missing from the Source/);
    assertFieldMapsByAddress(f.state);
});


test('form validation survives renderer unmount and completes without a replacement control',async t=>{
    let resolve,signal,calls=0;
    const f=fixture(t,(form,app)=>{
        app.data.setItem('record.remote','ready');
        form.textbox({node_label:'remote',id:'remote',value:'^.remote',validate_remote:'check'});
        app.rpc.call=(_kind,_method,_params,options)=>{calls++;signal=options.signal;return new Promise(answer=>{resolve=answer;});};
    });await tick();
    const node=f.owner.value.getNode('remote');f.app.src.builder.binding.renderer.unmountView(node);
    assert.equal(f.host('remote'),null);assert.equal(signal.aborted,false);
    resolve({value:'READY'});await tick();assert.equal(f.app.data.getItem('record.remote'),'READY');
    assert.equal(f.state.status.pending,false);assert.equal(f.state.accept(),true);
    f.app.src.builder.binding.renderer.mountView(node);await tick();
    assert.equal(calls,1);assert.equal(f.host('remote').control.value,'READY');
});
test('two form controls on the same value revalidate their independent rules after a candidate',async t=>{
    const f=fixture(t,form=>form.textbox({id:'long-name',value:'^.name',validate_len:'4:'}));await tick();
    f.edit('name','Al');await tick();assert.equal(f.state.status.valid,false);
    f.edit('name','Alice');await tick();assert.equal(f.state.status.valid,true);
});

test('shared reports project form errors and outstanding changes without a second journal',async t => {
    const f=fixture(t,form=>form.editingStatus({id:'reports'})); await tick();
    f.edit('name','Luigi'); await tick();
    assert.deepEqual(f.state.changeEntries,[{path:'record.name',previous:'Mario',current:'Luigi',existed:true,exists:true}]);
    f.edit('name','Ada'); await tick();
    assert.equal(f.state.changeEntries.length,1);
    assert.equal(f.state.changeEntries[0].previous,'Mario');
    assert.equal(f.state.changeEntries[0].current,'Ada');
    f.edit('amount','-'); await tick();
    assert.equal(f.state.errorEntries[0].path,'record.amount');
    assert.ok(f.state.errorEntries[0].message.length);
    const reports=f.host('reports');
    assert.equal(reports.shadowRoot.querySelector('[data-kind=errors] .count').textContent,'1');
    assert.equal(reports.shadowRoot.querySelector('[data-kind=changes] .count').textContent,'1');
    assert.equal(f.state.focusField('record.name'),true);
    assert.equal(f.host('name').shadowRoot.activeElement,f.host('name').control);
    assert.equal(f.state.focusField('record.missing'),false);
    f.edit('amount','12');f.edit('name','Mario');await tick();
    assert.equal(f.state.errorEntries.length,0);assert.equal(f.state.changeEntries.length,0);
    f.edit('name','Ada');f.state.accept();await tick();assert.equal(f.state.changeEntries.length,0);
    f.edit('name','Eva');f.state.restore();await tick();assert.equal(f.state.changeEntries.length,0);
    const count=f.state.listeners.size;
    const parent=reports.parentNode;reports.remove();assert.equal(f.state.listeners.size,count-1);
    parent.append(reports);await tick();assert.equal(f.state.listeners.size,count);
});

test('checkBoxText description drafts block saving and restore/commit keep the code contract', async t => {
    const f=fixture(t,(form,app)=>{
        app.data.setItem('record.cities','MI');
        form.checkBoxText({node_label:'cities',id:'cities',value:'^.cities',values:'MI:Milano,PV:Pavia',popup:true});
    });await tick();
    const host=f.host('cities');
    host.summary.value='pa';f.fire(host.summary,'input');
    assert.equal(f.state.accept(),false);assert.equal(f.app.data.getItem('record.cities'),'MI');
    f.state.restore();await tick();assert.equal(host.summary.value,'Milano');
    host.summary.value='Milano,Pavia';f.fire(host.summary,'input');f.fire(host.summary,'change');await tick();
    assert.equal(f.app.data.getItem('record.cities'),'MI,PV');assert.equal(f.state.accept(),true);
});

test('a _dv_ caption written on load is derived; a user edit still makes the form changed',async t => {
    const f=fixture(t,(form,app) => {
        app.data.setItem('record.tags','a');
        form.checkBoxText({node_label:'tags',id:'tags',value:'^.tags',values:'a:Alpha,b:Beta'});
    });
    await tick();
    assert.equal(f.app.data.getItem('record.tags?_dv_displayedValue'),'Alpha');
    assert.equal(f.state.status.status,'ok');
    assert.equal(f.state.changeEntries.length,0);
    assert.equal(f.state.isDerived('tags?_dv_other'),true);
    assert.equal(f.state.isDerived('tags?caption'),false);
    f.host('tags').control.querySelector('input[value=b]').click(); await tick();
    assert.equal(f.app.data.getItem('record.tags'),'a,b');
    assert.equal(f.app.data.getItem('record.tags?_dv_displayedValue'),'Alpha,Beta');
    assert.equal(f.state.status.status,'changed');
    assert.deepEqual(f.state.changeEntries.map(entry => entry.path),['record.tags']);
});

test('browser exit warning includes unparseable drafts and releases on restore and disposal', async t => {
    const f = fixture(t); await tick();
    const warned = () => !f.window.dispatchEvent(new f.window.Event('beforeunload', {cancelable:true}));
    assert.equal(warned(), false);
    f.edit('amount','-');
    assert.equal(f.state.status.dirty, false);
    assert.equal(warned(), true);
    f.state.restore();
    assert.equal(warned(), false);
    f.edit('name','Anna');
    assert.equal(warned(), true);
    f.state.dispose();
    assert.equal(warned(), false);
});

test('sub-Bag Form participates in validation, rollback, focus and snapshot acknowledgement',async t=>{
    const f=fixture(t,(form,app)=>{
        app.data.setItem('record.address',new Bag({city:'Rome'}));
        form.div({form:true,node_label:'address',datapath:'.address'})
            .textbox({value:'^.city',id:'city',lbl:'City',validate_notnull:true});
    });
    await tick();
    const child=f.owner.value.getNode('address').formState;
    f.edit('city','');
    assert.equal(await f.state.validate(),false);
    assert.equal(f.state.status.status,'error');
    assert.equal(f.state.errorEntries[0].path,'record.address.city');
    assert.equal(f.state.fieldLabel('record.address.city'),'City');
    assert.equal(f.state.focusField('record.address.city'),true);
    assert.equal(f.state.accept(),false);
    f.state.restore(); await tick();
    assert.equal(child.data.getItem('city'),'Rome');
    assert.equal(child.hasUnsavedChanges,false);
    f.edit('city','Milan');
    assert.equal(await f.state.validate(),true);
    assert.equal(f.state.status.canSave,true);
    f.state.acknowledge(f.state.data);
    assert.equal(child.hasUnsavedChanges,false);
    f.edit('city','Paris');
    child.restore();
    assert.equal(f.state.hasUnsavedChanges,false);
});

test('parent waits for asynchronous child validation and reloads a missing sub-Bag cleanly',async t=>{
    let answer;
    const f=fixture(t,(form,app)=>{
        app.rpc.call=(_kind,_method,{value})=>value==='slow'?new Promise(resolve=>{answer=resolve;}):Promise.resolve({value});
        form.div({form:true,node_label:'address',datapath:'.address'})
            .textbox({value:'^.city',id:'city',validate_remote:'check'});
    });
    await tick();
    assert.equal(f.state.hasUnsavedChanges,false);
    f.edit('city','slow');
    assert.equal(f.state.children.size,1);
    const checking=f.state.validate();
    await tick();
    assert.equal(f.state.status.pending,true);
    assert.equal(f.state.accept(),false);
    answer({errorcode:'invalid',message:'Unknown city'});
    assert.equal(await checking,false);
    assert.equal(f.state.status.valid,false);
    f.state.load(new Bag({name:'Other'}));
    await tick();
    assert.equal(f.state.hasUnsavedChanges,false);
    assert.equal(f.state.errorEntries.length,0);
    assert.equal(f.state.data.getItem('address').length,0);
});
