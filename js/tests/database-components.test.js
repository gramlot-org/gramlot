import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';

const settle = () => new Promise(resolve => setTimeout(resolve, 0));
function fixture(t, author, remote, Logic = class {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    // jsdom does not implement browser top-layer/layout APIs.
    window.HTMLElement.prototype.showPopover = function () {};
    window.HTMLElement.prototype.hidePopover = function () {};
    window.HTMLElement.prototype.scrollIntoView = function () {};
    const app = new Gramlot({document: window.document, transport: false, collections: [inputs]});
    app.src.logicRegistry.register(Logic, {resource: 'test:choices'});
    const builder = new GramlotBuilder(null, {collections: [inputs]});
    app.rpc.call = (kind, method, parameters, options) => remote(method, parameters, options.signal);
    author(builder.root, app); app.src.startSource(builder.toTytx());
    t.after(() => {app.dispose(); window.close();});
    const host = id => window.document.getElementById(id);
    const event = (input, type) => input.dispatchEvent(new window.Event(type, {bubbles: true}));
    const type = (id, text) => {const input = host(id).control; input.focus(); input.value = text; event(input, 'input');};
    const key = (id, key) => host(id).control.dispatchEvent(new window.KeyboardEvent('keydown', {key, bubbles: true}));
    return {app, window, host, event, type, key};
}

const rows=[{id:0,name:'Zero',email:'zero@test'},{id:2,name:'Ada',email:'ada@test'}];
const reply=rows=>({rows,identifier:'id',caption:'name'});
const lookup=(method,kw)=>reply(rows.filter(r=>'select_id' in kw?r.id===kw.select_id:r.name.includes(kw.select_qs)));

test('typed zero, lookup, projected outputs, callback and rejected draft',async t=>{
    let observed;
    class Logic {picked(node,kw){observed={kw,email:node.getRelativeData('email')};}}
    const f=fixture(t,(r,a)=>{a.data.setItem('choice',0);r.dbSelect({id:'choice',value:'^choice',table:'customers',searchDelay:0,
        selectedCaption:'caption',selectedRecord:'record',selected_email:'email',selectedCb:'picked',hiddenColumns:'email'});},lookup,Logic);
    await settle();assert.equal(f.host('choice').control.value,'Zero');assert.equal(f.app.data.getItem('record.id'),0);
    f.type('choice','Ad');await settle();f.key('choice','Enter');assert.equal(f.app.data.getItem('choice'),2);
    assert.equal(observed.email,'ada@test');assert.equal(observed.kw.value,2);
    f.type('choice','invalid');await settle();f.event(f.host('choice').control,'change');
    assert.equal(f.app.data.getItem('choice'),2);assert.equal(f.host('choice').control.value,'invalid');
    f.type('choice','');f.event(f.host('choice').control,'change');assert.equal(f.app.data.getItem('choice'),null);
    assert.equal(f.app.data.getItem('record'),null);assert.equal(f.app.data.getItem('email'),null);
});
test('free text and clearing remove old selected outputs',async t=>{
    const f=fixture(t,r=>r.dbComboBox({id:'choice',value:'^choice',select_method:'dedicated',searchDelay:0,selected_email:'email'}),lookup);
    f.type('choice','Ad');await settle();f.key('choice','ArrowDown');f.key('choice','Enter');assert.equal(f.app.data.getItem('choice'),'Ada');assert.equal(f.app.data.getItem('email'),'ada@test');
    f.type('choice','New customer');await settle();f.event(f.host('choice').control,'change');
    assert.equal(f.app.data.getItem('choice'),'New customer');assert.equal(f.app.data.getItem('email'),null);
    f.type('choice','');f.event(f.host('choice').control,'change');assert.equal(f.app.data.getItem('choice'),null);
});
test('dedicated method, bound filters, cancellation, response races and removal',async t=>{
    const calls=[];
    const f=fixture(t,(r,a)=>{a.data.setItem('country','IT');r.dbSelect({id:'choice',node_label:'choice',value:'^choice',select_method:'customers',condition_country:'^country',searchDelay:0});},
        (method,kw,signal)=>new Promise(resolve=>calls.push({method,kw,signal,resolve})));
    f.type('choice','old');f.type('choice','new');assert.equal(calls[0].signal.aborted,true);
    assert.equal(calls[1].method,'customers');assert.equal(calls[1].kw.country,'IT');assert.equal('table' in calls[1].kw,false);
    calls[1].resolve(reply([rows[1]]));await settle();calls[0].resolve(reply([rows[0]]));await settle();assert.equal(f.host('choice').choices.textContent,'Clear selectionAda');
    f.type('choice','pending');f.app.data.setItem('country','GB');assert.equal(calls[2].signal.aborted,true);
    f.type('choice','remove');const host=f.host('choice');f.app.src.source.popNode('main.choice');assert.equal(calls[3].signal.aborted,true);
    calls[3].resolve(reply(rows));await settle();assert.equal(host.choices.hidden,true);
});
test('debounce, invalid response, external clear and sole candidate',async t=>{
    const calls=[];const f=fixture(t,r=>r.dbSelect({id:'choice',value:'^choice',table:'customers',searchDelay:20}),async(method,kw)=>{
        calls.push(kw);return reply(kw.select_qs==='duplicate'?[rows[0],rows[0]]:rows);});
    f.type('choice','a');f.type('choice','duplicate');assert.equal(calls.length,0);
    await new Promise(r=>setTimeout(r,40));assert.equal(calls.length,1);assert.match(f.host('choice').message.textContent,/duplicate/);
    f.type('choice','pending');f.app.data.setItem('choice',0);await settle();f.app.data.setItem('choice',null);
    await new Promise(r=>setTimeout(r,40));assert.equal(f.host('choice').control.value,'');
    const auto=fixture(t,r=>r.dbSelect({id:'auto',value:'^choice',table:'customers',autoSelect:true}),()=>reply([rows[0]]));
    await settle();await settle();assert.equal(auto.app.data.getItem('choice'),0);
});
test('autoSelect reacts to Data but never mistakes a limited result for a sole candidate',async t=>{
    const f=fixture(t,(r,a)=>{a.data.setItem('auto',false);r.dbSelect({id:'choice',value:'^choice',table:'customers',autoSelect:'^auto',limit:1});},
        (method,kw)=>reply(rows.slice(0,kw.limit)));
    f.app.data.setItem('auto',true);await settle();await settle();assert.equal(f.app.data.getItem('choice'),null);
    const sole=fixture(t,(r,a)=>{a.data.setItem('auto',false);r.dbSelect({id:'choice',value:'^choice',table:'customers',autoSelect:'^auto'});},()=>reply([rows[0]]));
    sole.app.data.setItem('auto',true);await settle();await settle();assert.equal(sole.app.data.getItem('choice'),0);
});
test('a changed filter cancels an asynchronous validation before it can commit an ineligible row',async t=>{
    let finish;
    class Logic {check(){return new Promise(resolve=>{finish=resolve;});}}
    const f=fixture(t,(r,a)=>{a.data.setItem('country','IT');r.dbSelect({id:'choice',value:'^choice',select_method:'eligible',
        condition_country:'^country',searchDelay:0,validate_call:'check'});},lookup,Logic);
    f.type('choice','Ad');await settle();f.key('choice','Enter');
    f.app.data.setItem('country','GB');finish(true);await settle();assert.equal(f.app.data.getItem('choice'),null);
});
test('string keys, visible columns, hidden fields and disabled autoSelect',async t=>{
    let requests=0;
    const f=fixture(t,r=>r.dbSelect({id:'choice',value:'^choice',select_method:'strings',searchDelay:0,columns:'name,country',hiddenColumns:'email'}),()=>{
        requests++;return reply([{id:'a',name:'Ada',country:'GB',email:'private@test'}]);});
    f.type('choice','Ada');await settle();assert.equal(f.host('choice').choices.textContent,'Clear selectionAdaGB');
    f.key('choice','Enter');assert.equal(f.app.data.getItem('choice'),'a');
    const locked=fixture(t,r=>r.dbSelect({id:'choice',value:'^choice',table:'customers',autoSelect:true,disabled:true,hasDownArrow:false}),()=>{throw Error('Disabled autoSelect requested data');});
    await settle();assert.equal(locked.app.data.getItem('choice'),null);assert.equal(locked.host('choice').toggle.hidden,true);
});

test('Asqueel conditions keep an ineligible identity readable and revalidate without replacing the widget', async t => {
    const calls=[];
    const f=fixture(t,(r,a)=>{
        a.data.setItem('choice',0); a.data.setItem('country','IT');
        r.dbSelect({id:'choice',value:'^choice',table:'customers',condition:'$country=:country',
            condition_country:'^country',selectedCaption:'caption'});
    },(method,kw)=>{
        calls.push(kw);
        return {...reply([rows[0]]), ...(kw.country==='FR'?{errors:'Current value does not fit condition.'}:{})};
    });
    await settle(); const host=f.host('choice');
    assert.equal(host.control.value,'Zero');
    f.app.data.setItem('country','FR'); await settle();
    assert.equal(f.app.data.getItem('choice'),0);
    assert.equal(f.app.data.getItem('caption'),'Zero');
    assert.equal(host.control.value,'Zero');
    assert.match(host.message.textContent,/does not fit/);
    assert.equal(host.validateSelection(0).errorcode,'condition');
    f.app.data.setItem('country','IT'); await settle();
    assert.equal(host.message.textContent,''); assert.equal(f.host('choice'),host);
    assert.equal(calls.at(-1).condition,'$country=:country');
    assert.equal(calls.at(-1).country,'IT');
});

test('required dbSelect replaces the previous key only for one condition candidate, despite display limit one', async t=>{
    const calls=[];
    const f=fixture(t,(r,a)=>{
        a.data.setItem('choice',2); a.data.setItem('country','all');
        r.dbSelect({id:'choice',value:'^choice',table:'customers',condition:'$country=:country',
            condition_country:'^country',validate_notnull:true,limit:1,selectedCaption:'caption'});
    },(method,kw)=>{
        calls.push(kw);
        return reply('select_id' in kw?rows.filter(r=>r.id===kw.select_id):kw.country==='sole'?[rows[0]]:rows.slice(0,kw.limit));
    });
    await settle(); f.app.data.setItem('country','multiple'); await settle(); await settle();
    assert.equal(f.app.data.getItem('choice'),2);
    assert.equal(calls.find(kw=>kw.select_qs==='').limit,2);
    f.app.data.setItem('country','sole'); await settle(); await settle();
    assert.equal(f.app.data.getItem('choice'),0); assert.equal(f.app.data.getItem('caption'),'Zero');
});

test('condition revalidation discards stale unique-candidate replies after a value change or removal',async t=>{
    const pending=[];
    const f=fixture(t,(r,a)=>{
        a.data.setItem('choice',2);a.data.setItem('country','IT');
        r.dbSelect({id:'choice',node_label:'choice',value:'^choice',table:'customers',condition_country:'^country',validate_notnull:true});
    },(method,kw,signal)=>'select_id' in kw?reply(rows.filter(r=>r.id===kw.select_id)):new Promise(resolve=>pending.push({resolve,signal})));
    await settle();f.app.data.setItem('country','FR');
    f.app.data.setItem('choice',0);pending[0].resolve(reply([rows[1]]));await settle();
    assert.equal(pending[0].signal.aborted,true);assert.equal(f.app.data.getItem('choice'),0);
    f.app.data.setItem('country','GB');f.app.src.source.popNode('main.choice');
    pending[1].resolve(reply([rows[1]]));await settle();assert.equal(f.app.data.getItem('choice'),0);
});

test('weakCondition is forwarded in both forms; missing records differ from literal eligibility errors',async t=>{
    const calls=[];
    const f=fixture(t,(r,a)=>{
        a.data.setItem('choice',0); a.data.setItem('weak',true);
        r.dbSelect({id:'choice',value:'^choice',condition:'$country=:country',condition_country:'IT',weakCondition:'^weak'});
    },(method,kw)=>{calls.push(kw);return kw.weakCondition===true?reply([rows[0]]):reply([]);});
    await settle();assert.equal(calls.at(-1).weakCondition,true);assert.equal(f.host('choice').message.textContent,'');
    f.app.data.setItem('weak','$preferred IS TRUE');await settle();
    assert.equal(calls.at(-1).weakCondition,'$preferred IS TRUE');
    assert.equal(f.app.data.getItem('choice'),0);assert.match(f.host('choice').message.textContent,/not in the list/);
    const literal=fixture(t,(r,a)=>{a.data.setItem('secret','DO NOT SHOW');a.data.setItem('choice',0);r.dbSelect({id:'literal',value:'^choice'});},
        ()=>({...reply([rows[0]]),errors:'^secret'}));
    await settle();assert.equal(literal.host('literal').message.textContent,'^secret');
});

test('dbComboBox condition changes preserve free text and never select a sole candidate',async t=>{
    let calls=0;
    const f=fixture(t,(r,a)=>{
        a.data.setItem('choice','My own text');a.data.setItem('country','IT');
        r.dbComboBox({id:'choice',value:'^choice',condition:'$country=:country',condition_country:'^country',validate_notnull:true});
    },()=>{calls++;return reply([rows[0]]);});
    await settle();f.app.data.setItem('country','FR');await settle();
    assert.equal(f.app.data.getItem('choice'),'My own text');assert.equal(calls,0);
});

test('remoteSelect resolves typed keys and commits only explicit choices or clearing', async t => {
    const places = [{id:0,name:'Zero'}, {id:'0',name:'Other'}];
    const calls = [];
    const f = fixture(t, (root, app) => {
        app.data.setItem('place', 0);
        root.remoteSelect({id:'town', value:'^place', select_method:'searchPlaces', searchDelay:0});
    }, (method, kw) => {
        calls.push({method, kw});
        if (kw.select_qs === 'error') throw new Error('private database details');
        return reply(places.filter(row => 'select_id' in kw
            ? row.id === kw.select_id : row.name.startsWith(kw.select_qs)));
    });
    const town = f.host('town');
    await settle();
    assert.equal(town.control.value, 'Zero');
    assert.deepEqual(calls[0], {method:'searchPlaces', kw:{select_id:0, limit:10, ignoreCase:true}});
    f.app.data.setItem('place','0');
    await settle();
    assert.equal(town.control.value,'Other');
    f.type('town','Zero');
    await settle();
    f.event(town.control,'change');
    assert.equal(f.app.data.getItem('place'),'0');
    f.type('town','missing');
    await settle();
    assert.equal(town.choices.querySelector('[role=option]').textContent,'Clear selection');
    assert.equal(town.choices.querySelector('[role=status]').textContent,'No results');
    f.type('town','error');
    await settle();
    assert.equal(town.message.textContent,'Search unavailable');
    assert.equal(f.app.data.getItem('place'),'0');
    f.type('town','Z');
    await settle();
    f.key('town','Enter');
    assert.equal(f.app.data.getItem('place'),0);
    f.type('town','');
    f.event(town.control,'change');
    assert.equal(f.app.data.getItem('place'),null);
});

test('remoteSelect ignores superseded searches and waits for composition', async t => {
    const calls = [];
    const f = fixture(t, root => root.remoteSelect({id:'town', value:'^place',
        select_method:'searchPlaces', searchDelay:0}), (method, kw, signal) =>
        new Promise(resolve => calls.push({kw, signal, resolve})));
    const town = f.host('town');
    town.control.focus();
    town.control.value = 'A';
    town.control.dispatchEvent(new f.window.InputEvent('input',{isComposing:true}));
    assert.equal(calls.length,0);
    f.event(town.control,'compositionend');
    f.type('town','Ad');
    assert.equal(calls[0].signal.aborted,true);
    calls[1].resolve(reply([rows[1]]));
    await settle();
    calls[0].resolve(reply(rows));
    await settle();
    assert.equal(town.choices.textContent,'Clear selectionAda');
});

test('remoteSelect requires a method before starting identity resolution', t => {
    const f = fixture(t, root => root.remoteSelect({id:'town', select_method:'searchPlaces'}),
        () => assert.fail('Unexpected lookup'));
    for (const select_method of [undefined, '  ']) {
        assert.throws(() => f.host('town').projectAttributes({select_method, value:1}), /requires select_method/);
    }
});

test('remoteSelect shares auxiliary columns and selected fields with dbSelect', async t => {
    const calls = [];
    const f = fixture(t, root => root.remoteSelect({id:'town', value:'^place',
        select_method:'searchPlaces', searchDelay:0, auxColumns:'region', selected_zone:'zone'}),
    (method, kw) => {
        calls.push(kw);
        return {...reply([{id:1, name:'Lake Hill', region:'North', zone:'N'}]),
            columns:['name','region'], headers:['Place','Region']};
    });
    f.type('town','Lake');
    await settle();
    assert.equal(calls[0].auxColumns,'region');
    assert.equal(calls[0].hiddenColumns,'zone');
    assert.match(f.host('town').choices.textContent,/RegionNorth/);
    f.key('town','Enter');
    assert.equal(f.app.data.getItem('zone'),'N');
});

test('database choices filter returned fields without changing provider conditions', async t => {
    class Logic { accept(node, {record, email}) { return record.email === email; } }
    for (const tag of ['dbSelect','dbComboBox']) {
        const calls = [];
        const f = fixture(t, r => {
            r[tag]({id:'choice',table:'customers',searchDelay:0,condition_country:'IT',
                filter:'accept',filter_email:'^email'});
            r.div({id:'styled',filter_blur:'2px'});
        }, (method,kw) => { calls.push(kw); return lookup(method,kw); }, Logic);
        f.app.data.setItem('email','zero@test');
        f.type('choice',''); await settle();
        const host = f.host('choice');
        assert.equal(host.style.filter,'');
        assert.equal(f.host('styled').style.filter,'blur(2px)');
        assert.match(host.choices.textContent,/Zero$/);
        f.app.data.setItem('email','ada@test');
        assert.match(host.choices.textContent,/Ada$/);
        assert.doesNotMatch(host.choices.textContent,/Zero/);
        assert.equal(calls.length,1);
        assert.equal(calls[0].country,'IT');
        assert.ok(!('email' in calls[0]));
    }
});
