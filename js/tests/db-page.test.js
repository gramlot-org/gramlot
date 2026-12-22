import test from 'node:test';
import assert from 'node:assert/strict';
import {DbPage} from '@gramlot/gramlot/db';
import {Page, PageStore, dbCapabilities, storageCapabilities} from '@gramlot/gramlot/page';
import {GramlotServer, PageNotFound} from '@gramlot/gramlot/server';

class Database {
    calls = [];
    pkey() { return 'id'; }
    captionField() { return 'name'; }
    async query(table, columns, where, orderBy, limit) {
        this.calls.push([table, columns, where, orderBy, limit]);
        const fields = {
            id:['id','invc.customer.id',null,null],
            name:['name','invc.customer.name','Customer',null],
            code:['code',null,null,null],
            '@state.name':['_state_name','invc.state.name','State name','State'],
        };
        const descriptors = columns.filter(field => field !== '_state_name').map(field => {
            const [name,source,name_long,name_short] = fields[field];
            return {name,source,name_long,name_short,dtype:null};
        });
        return {columns:descriptors, async fetch() {
            if (where.some(([name, op, value]) => name === 'state' || op === 'istartswith' || value === 'absent')) return [];
            const row = {id:0,name:'Rome',code:'RM',_state_name:null};
            return [Object.fromEntries(descriptors.map(({name}) => [name,row[name]]))];
        }};
    }
}

test('the default endpoint uses only the base contract', async () => {
    const page = new DbPage(), db = new Database();
    page.application = {db};
    const result = await page.dbSelect({table:'invc.customer', select_qs:'om', condition:'$state=:state',
        state:'MI', weakCondition:true, auxColumns:'@state.name', hiddenColumns:'code'});
    assert.deepEqual(result.rows, [{id:0, name:'Rome', _state_name:null, code:'RM'}]);
    assert.deepEqual(result.headers, ['Customer','State']);
    assert.deepEqual(result.columns, ['name','_state_name']);
    assert.deepEqual(db.calls[0][2], [['state','exact','MI'],['name','istartswith','om']]);
    assert.deepEqual(db.calls.at(-1), ['invc.customer',['id','name','@state.name','code'],
        [['name','icontains','om']],['name','id'],10]);
    const identity = await page.dbSelect({table:'invc.customer',select_id:0,condition:'$state=:state',state:'MI'});
    assert.equal(identity.errors, 'Current value does not fit condition.');
    assert.deepEqual(db.calls.at(-1).slice(2), [[['id','exact',0]],['name','id'],1]);
    await page.dbSelect({table:'invc.customer',select_qs:'',caption_field:'code',order_by:'-code',limit:null});
    assert.deepEqual(db.calls.at(-1), ['invc.customer',['id','code'],[],['-code'],null]);
});

test('visible result metadata survives empty and nullable rows', async () => {
    const page = new DbPage(), db = new Database();
    page.application = {db};
    for (const lookup of [{select_qs:''}, {select_id:0}, {select_qs:'absent'}, {select_id:'absent'}]) {
        const result = await page.dbSelect({table:'invc.customer', columns:'name,code', auxColumns:'@state.name',
            hiddenColumns:'_state_name', ...lookup});
        assert.deepEqual(db.calls.at(-1)[1], ['id','name','code','@state.name','_state_name']);
        assert.deepEqual(result.columns, ['name','code','_state_name']);
        assert.deepEqual(result.headers, ['Customer','code','State']);
        assert.deepEqual(result.rows, Object.values(lookup).includes('absent') ? []
            : [{id:0,name:'Rome',code:'RM',_state_name:null}]);
    }
});

for (const [name_short, name_long] of [['', 'State name'], [null, '']]) {
    const label = name_short === null ? 'name_long' : 'name_short';
    test(`selector preserves empty ${label}`, async () => {
        class EmptyLabelDatabase extends Database {
            async query(...args) {
                const query = await super.query(...args);
                Object.assign(query.columns.at(-1), {name_short, name_long});
                return query;
            }
        }
        const page = new DbPage();
        page.application = {db:new EmptyLabelDatabase()};
        const result = await page.dbSelect({table:'invc.customer', select_qs:'absent', auxColumns:'@state.name'});
        assert.deepEqual(result.rows, []);
        assert.deepEqual(result.headers, ['Customer','']);
    });
}

test('a hidden physical collision propagates the provider error', async () => {
    class Collision extends Database {
        query(table, columns) {
            assert.deepEqual(columns, ['id','name','@state.name','_state_name']);
            throw new Error('Ambiguous projection');
        }
    }
    const page = new DbPage();
    page.application = {db:new Collision()};
    await assert.rejects(page.dbSelect({table:'invc.customer', select_qs:'Rome', auxColumns:'@state.name',
        hiddenColumns:'_state_name'}), /Ambiguous projection/);
});

test('reject unbound or non-model parameters', async () => {
    const page = new DbPage(), db = new Database();
    page.application = {db};
    for (const extra of [{where:'sql'},{condition:'$state=:state OR 1=1',state:'MI'},{select_qs:'a'},
        {select_more:0},{columns:'$code AS name'},{order_by:'$state DESC'},{_querystring:'a'}]) {
        await assert.rejects(page.dbSelect({table:'invc.customer',select_id:1,...extra}));
    }
    assert.deepEqual(db.calls, []);
});

test('requirements accumulate and block registration before a page ID exists', async t => {
    class Invoice extends DbPage {
        static requires = {db:['extended.table'],storage:['base.node'],server:['upload']};
    }
    class Server extends GramlotServer {
        async resolvePage() { return Invoice; }
    }
    const server = new Server({uploadsEnabled:true});
    t.after(() => server.closeAll());
    assert.equal(server.supportsPage(Invoice), false);
    await assert.rejects(server.openPage('/'), PageNotFound);
    assert.equal(server.pages.size, 0);
    const app = {dbCapabilities:dbCapabilities({extended:['table']}),storage:{capabilities:storageCapabilities({base:true})}};
    server.application = app;
    assert.equal(server.supportsPage(Invoice), false);
    app.dbCapabilities = dbCapabilities({base:true,extended:['table']});
    assert.equal(server.supportsPage(Invoice), true);
    app.storage.capabilities = storageCapabilities();
    assert.equal(server.supportsPage(Invoice), false);
});

test('unbound pages and stores declare their services unsupported', () => {
    for (const page of [new Page(), new PageStore()]) {
        for (const service of [page.db, page.asyncDb, page.storage]) {
            assert.equal(Object.values(service.capabilities).flatMap(Object.values).some(Boolean), false);
        }
        assert.throws(() => page.db.pkey('table'), /unsupported/);
        assert.throws(() => page.getDb('named'), /unsupported/);
        assert.throws(() => page.getAsyncDb('named'), /unsupported/);
        assert.throws(() => page.storage.node('root:sample'), /unsupported/);
    }
});

test('record helpers forward only flat values and preserve zero as a record key',async()=>{
    const {Bag}=await import('@genrojs/bag');
    const page=new DbPage(), db=new Database();
    page.application={db};
    const table='invc.customer';
    const data=await page._getRecord({table,pkey:0,columns:['name']});
    assert.equal(data.getItem('name'),'Rome');
    db.saveRecord=async (name,key,fields)=>{
        assert.deepEqual([name,key,fields],[table,0,{name:'Rome'}]);
        return key;
    };
    db.deleteRecord=(name,key)=>Number(name===table && key===0);
    db.deleteSelection=(name,keys)=>keys.length;
    assert.deepEqual(await page._saveRecord({table,pkey:0,data}),{pkey:0});
    data.setItem('children',new Bag());
    await assert.rejects(page._saveRecord({table,pkey:0,data}),/flat/);
    assert.deepEqual(await page._deleteRecord({table,pkey:0}),{deleted:1});
    assert.deepEqual(await page._deleteSelection({table,pkeys:[0,1]}),{deleted:2});
});
