import assert from 'node:assert/strict';
import test from 'node:test';
import {Bag} from '@genrojs/bag';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Page, PageStore} from '../src/server/page.js';
import {GramlotServer, PageExpired, InvalidRequest} from '../src/server/gramlot-server.js';
import {ChatPageStore} from '../src/server/chat.js';
import {GramlotFileServer} from '../src/server/gramlot-file-server.js';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {decodeAnswer} from './helpers/rpc-answer.js';

class OrderStore extends PageStore {
    main(root) {
        root.dataSetter({destination_path:'order',value:new Bag({qty:2, price:4})});
        root.dataFormula({datapath:'order',result_path:'.total',func:'total',qty:'^.qty',price:'=.price',_onStart:true});
        root.dataController({func:'lookup',subscribe_lookup:true});
    }
    total({qty, price}) { return qty * price; }
    lookup(node, {id, _subscription_metadata}) {
        node.SET('result', id);
        this.publish('loaded', {id}, {pageId:_subscription_metadata.pageId});
    }
}
const record = messages => text => messages.push(fromTytx(text));
const write = (path, value, attr={}) => ({path,evt:'upd_value',value,attr});

test('store binders receive a snapshot, mutations with origin, then derived values in order', () => {
    const store = new OrderStore(); store.start();
    const messages = [];
    store.subscribe('a','order',record(messages));
    store.subscribe('b','order',record(messages));
    assert.equal(messages[0].value.getItem('total'),8);
    store.change('a',write('price',8,{currency:'EUR',optional:null}));
    assert.equal(store.data.getItem('order.total'),8);
    assert.equal(messages[2].binderId,'b');
    assert.equal(messages[2].origin,'a');
    assert.deepEqual(messages[2].attr,{currency:'EUR',optional:null});
    messages.length = 0;
    store.change('a',write('qty',3));
    assert.deepEqual(messages.map(m=>[m.binderId,m.path,m.value]),[['b','qty',3],['a','total',24],['b','total',24]]);
    store.change('a',{path:'price',evt:'upd_attrs',attr:{currency:'USD'},value:0});
    assert.equal(store.data.getItem('order.price'),8);
    assert.deepEqual(store.data.getNode('order.price').attr,{currency:'USD'});
    assert.throws(()=>store.change('a',write('..other',1)));
    assert.throws(()=>store.change('a',{...write('qty',1),fired:true}));
    store.unsubscribe('a');
    assert.throws(()=>store.change('a',write('qty',1)));
    store.close();
    assert.throws(()=>store.publish('x'));
    assert.throws(()=>store.start());
});

test('ancestor replacement, indexed insertion, null attributes, deletion and reentrant writes retain their event order', () => {
    class Tree extends PageStore {
        main(root) {
            root.dataSetter({destination_path:'tree',value:new Bag({branch:new Bag({leaf:1})})});
            root.dataController({func:'replace',subscribe_replace:false});
        }
        replace() {
            const branch=new Bag({leaf:3});
            this.data.setItem('tree',new Bag({branch}));
            branch.setItem('leaf',5);
        }
    }
    const tree=new Tree();tree.start();
    const messages=[];
    tree.subscribe('leaf','tree.branch.leaf',record(messages));
    tree.publish('replace');
    assert.deepEqual(messages.map(m=>m.value),[1,3,5]);
    tree.data.popNode('tree');
    assert.equal(messages.at(-1).evt,'del');
    tree.data.setItem('tree.branch.leaf',4,{x:null},'>',false,false);
    assert.deepEqual(messages.at(-1).attr,{x:null});
    tree.subscribe('all','tree.branch',()=>{});
    tree.change('all',{path:'first',evt:'ins',index:0,value:'one',attr:{}});
    assert.deepEqual(tree.data.getItem('tree.branch').keys(),['first','leaf']);
    tree.close();
});

test('attribute and subtree triggers use the browser router, with literal controls and deferred recursive writes', () => {
    class Reactive extends PageStore {
        calls=[];
        main(r){
            r.dataSetter({destination_path:'branch',value:new Bag({value:1})});
            r.dataController({func:'watch',currency:'^branch.value?currency'});
            r.dataController({func:'watch',leaf:'^branch.value',_userChanges:true});
        }
        watch(node,args){ this.calls.push([args._reason, args._triggerpars.kw.path, args.currency ?? args.leaf]); }
    }
    const store=new Reactive();store.start();
    store.data.getNode('branch.value').setAttr({currency:'EUR'});
    store.data.setItem('branch.value',3);
    store.data.setItem('branch',new Bag({value:4}));
    assert.deepEqual(store.calls,[['node','branch.value','EUR'],['node','branch.value',3],['container','branch',undefined]]);
    class Invalid extends PageStore {main(r){r.dataController({func:'bad',_timing:2});} bad(){}}
    const invalid=new Invalid();
    assert.throws(()=>invalid.start(),/Unsupported/);
    assert.equal(invalid.closed,true);
    assert.throws(()=>store.sourceBuilder(),/opened/);
    store.close();
});

class TestPage extends Page {main(root){root.div('hello');}}
class Server extends GramlotServer {
    async resolvePage() { return TestPage; }
    async resolveResources() { return {css:[],js:[]}; }
    resolvePageStore(){return OrderStore;}
}
test('store gives channel identity and server application', async t=>{
    const server=new Server({websocketUrl:'/gramlot/store'});
    t.after(()=>server.closeAll());
    class Application {get storage(){return 'storage';}}
    const application=new Application();
    server.application=application;
    const {pageId}=await server.registerPage('/',{owner:'alice'});
    const store=server.pageStore(pageId,{owner:'alice'});
    assert.equal(store.application,application);
    assert.equal(store.requestIdentity,null);
    server.connectPageChannel(pageId,()=>{},{owner:'alice',identity:'avatar'});
    assert.equal(store.requestIdentity,'avatar');
    server.disconnectPageChannel(pageId,{owner:'bob'});
    assert.equal(store.requestIdentity,'avatar');
    server.disconnectPageChannel(pageId,{owner:'alice'});
    assert.equal(store.requestIdentity,null);
    server.application=null;
    assert.equal(store.application,null);
});
test('server owns stores and channels, validates both publication endpoints, and cleans up expiry and shutdown', async t=>{
    const server=new Server({websocketUrl:'/gramlot/store'});
    t.after(()=>server.closeAll());
    const alice={owner:'alice'}, bob={owner:'bob'};
    const first=await server.openPage('/',{...alice,prefix:'/site'});
    assert.match(first.html,/"websocketUrl":"\/site\/gramlot\/store"/);
    const second=await server.registerPage('/',alice);
    const foreign=await server.registerPage('/',bob);
    const owner=server.pageStore(first.pageId,alice), destination=server.pageStore(second.pageId,alice);
    assert.notEqual(owner,destination);
    assert.throws(()=>server.pageStore(first.pageId,bob),PageExpired);
    const fragment=owner.sourceBuilder();
    fragment.root.tabContainer().contentPane({title:'One'});
    const received=[];
    server.connectPageChannel(first.pageId,record(received),alice);
    assert.throws(()=>server.connectPageChannel(first.pageId,()=>{},alice));
    const publish=(fields,auth=alice)=>server.preparePublish(toTytx({id:'r1',op:'publish',topic:'lookup',
        pageId:first.pageId,targetPageId:second.pageId,payload:{id:3,_subscription_metadata:{pageId:foreign.pageId}},...fields}),auth);
    const [wire,dispatch]=publish({});
    assert.deepEqual(decodeAnswer(wire),{id:'r1',contentType:'data',value:'ok'});
    assert.equal(destination.data.getItem('result'),null);
    dispatch();
    assert.equal(destination.data.getItem('result'),3);
    assert.deepEqual(received,[{op:'publish',pageId:first.pageId,topic:'loaded',payload:{id:3},metadata:{pageId:second.pageId}}]);
    for(const fields of [{targetPageId:foreign.pageId},{pageId:foreign.pageId},{metadata:{}},{targetPageId:''}]) {
        const [rejection,action]=publish(fields);assert.ok(decodeAnswer(rejection).error);assert.equal(action,null);
    }
    assert.throws(()=>server.preparePublish('invalid',alice),InvalidRequest);
    server.disconnectPageChannel(first.pageId,bob);
    dispatch();
    server.disconnectPageChannel(first.pageId,alice);
    assert.throws(dispatch,PageExpired);
    assert.equal(server.pageStore(first.pageId,alice),owner);
    server.closePage(second.pageId,bob);assert.equal(destination.closed,false);
    server.pages.get(second.pageId).expires=0;
    assert.throws(()=>server.pageStore(second.pageId,alice),PageExpired);
    assert.equal(destination.closed,true);
    server.closeAll();assert.equal(owner.closed,true);
});

test('shared paths use a live authorization check, reject cycles and preserve the room when a client closes', async t=>{
    const server=new Server();t.after(()=>server.closeAll());
    const context={owner:'alice'};
    const {pageId}=await server.registerPage('/',context);
    const store=server.pageStore(pageId,context);
    const shared=store.sharedStore(['room','A'],()=>new OrderStore());
    assert.equal(store.sharedStore(['room','A'],()=>null),shared);
    let allowed=true;
    store.bindPath('view',shared,'order',{authorize:()=>allowed,writable:true});
    assert.equal(store.data.getItem('view.qty'),2);
    assert.throws(()=>shared.bindPath('back',store,'view',{authorize:()=>true}),/cycles/);
    store.subscribe('a','view',()=>{});
    store.change('a',write('qty',3));
    assert.equal(store.data.getItem('view.total'),12);
    allowed=false;
    shared.data.setItem('order.qty',4);
    assert.equal(store.isPathBound('view'),false);
    assert.equal(store.data.getNode('view'),null);
    store.bindPath('view',shared,'order',{authorize:()=>true});
    assert.throws(()=>store.change('a',write('qty',6)),/read-only/);
    server.closePage(pageId,context);
    assert.equal(shared.closed,false);
    shared.data.setItem('order.qty',8);
    assert.equal(store.data.getNode('view'),null);
    server.closeSharedStore(['room','A']);
    assert.equal(shared.closed,true);
});

test('file page store is the separate module export, starts without websocket and failed declarations leave no session', async t=>{
    const dir=await mkdtemp(join(tmpdir(),'gramlot-js-store-'));
    t.after(()=>rm(dir,{recursive:true,force:true}));
    const entry=new URL('../src/server/page.js',import.meta.url).href;
    await writeFile(join(dir,'package.json'),'{"type":"module"}');
    const page=`import {Page as BasePage, PageStore as BaseStore} from ${JSON.stringify(entry)}; export class Page extends BasePage {}`;
    await writeFile(join(dir,'index.js'),page+'; export class PageStore extends BaseStore { main(root){root.dataSetter({destination_path:"hello",value:42});} }');
    await writeFile(join(dir,'bad.js'),page+'; export const PageStore = null;');
    const server=new GramlotFileServer(dir);t.after(()=>server.closeAll());
    const first=await server.openPage('/',{owner:'alice'});
    assert.doesNotMatch(first.html,/websocketUrl/);
    assert.equal(server.pageStore(first.pageId,{owner:'alice'}).data.getItem('hello'),42);
    await assert.rejects(server.openPage('bad',{owner:'alice'}),/subclass/);
    assert.equal(server.pages.size,1);
});

test('a WebSocket server retains pages independently of file uploads', async t => {
    class Gallery extends GramlotServer {
        resolvePage() { return TestPage; }
        resolveResources() { return {css:[],js:[]}; }
    }
    const server = new Gallery();
    t.after(() => server.closeAll());
    assert.deepEqual(server.capabilities, []);
    server.websocketUrl = '/gramlot/store';
    const page = await server.openPage('/', {owner:'alice'});
    assert.deepEqual(server.capabilities, ['pageStoreReconnect']);
    assert.match(page.html, /"capabilities":\["pageStoreReconnect"\]/);
    const store = server.pageStore(page.pageId, {owner:'alice'});
    server.disconnectPageChannel(page.pageId, {owner:'alice'});
    assert.equal(server.pageStore(page.pageId, {owner:'alice'}), store);
});

test('one bootstrap server selects websocket per page and emits the configured upload endpoint', async t => {
    class Bootstrap extends GramlotServer {
        resolvePage() { return TestPage; }
        resolveResources() { return {css:[],js:[]}; }
    }
    const server=new Bootstrap({websocketUrl:'/normal', uploadUrl:'/gramlot/upload'});
    t.after(()=>server.closeAll());
    const first=await server.openPage('/', {owner:'alice', prefix:'/project', websocketUrl:'/special'});
    assert.match(first.html,/"websocketUrl":"\/project\/special"/);
    assert.match(first.html,/"uploadUrl":"\/project\/gramlot\/upload"/);
    assert.ok(server.pageStore(first.pageId,{owner:'alice'}) instanceof PageStore);
    const plain=await server.openPage('/', {owner:'alice',websocketUrl:null});
    assert.doesNotMatch(plain.html,/websocketUrl/);
    assert.throws(()=>server.pageStore(plain.pageId,{owner:'alice'}),PageExpired);
    const normal=await server.openPage('/', {owner:'alice'});
    assert.match(normal.html,/"websocketUrl":"\/normal"/);
});

test('openChatAttachment opens a committed chat image only for the page owner', async t => {
    class ChatServer extends Server { resolvePageStore() { return ChatPageStore; } }
    const server = new ChatServer();
    t.after(() => server.closeAll());
    const {pageId} = await server.registerPage('/', {owner:'alice'});
    const attachments = server.pageStore(pageId, {owner:'alice'}).attachments;
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const commit = async (name, mediaType, bytes) => {
        const file = await attachments.receive({name, mediaType, size:bytes.length});
        file.write(bytes);
        return file.finish().result.ref;
    };
    const image = await commit('a.png', 'image/png', png);
    const text = await commit('a.txt', 'text/plain', new TextEncoder().encode('plain'));
    const opened = await server.openChatAttachment(pageId, image, {owner:'alice'});
    assert.equal(opened.type, 'image/png');
    assert.deepEqual([...opened.bytes], [...png]);
    assert.equal(await server.openChatAttachment(pageId, text, {owner:'alice'}), null);
    assert.equal(await server.openChatAttachment(pageId, 'unknown', {owner:'alice'}), null);
    await assert.rejects(server.openChatAttachment(pageId, image, {owner:'bob'}), PageExpired);
    const plain = new Server({websocketUrl:'/gramlot/store'});
    t.after(() => plain.closeAll());
    const other = await plain.registerPage('/', {owner:'alice'});
    assert.equal(await plain.openChatAttachment(other.pageId, image, {owner:'alice'}), null);
});
