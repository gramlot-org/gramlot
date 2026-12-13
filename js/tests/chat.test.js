import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder, Bag, chatRender, chatComposerState, chatSend, chatDraftKey, chatCompleted, chatReset, chatResize, chatPickAttachments} from '../src/index.js';
import chat from '../src/components/chat.js';
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function fixture() {
    const {window}=new JSDOM('<main id="gramlot-root"></main>');
    const app=new Gramlot({document:window.document,transport:false,collections:[chat]});
    class Logic {
        render(node,params){chatRender(this.page,node,params);}
        increment(node){node.SET('.count',node.getRelativeData('.count')+1);}
    }
    app.src.logicRegistry.register(Logic,{resource:'chat-test'});
    const builder=new GramlotBuilder(null,{collections:[chat]});
    const root=builder.root.div({datapath:'chat'});
    root.dataSetter({value:new Bag(),destination_path:'.attachments'});root.dataSetter({value:new Bag(),destination_path:'.messages'});root.dataSetter({value:new Bag(),destination_path:'.messageData'});
    const log=root.chatMessages({node_label:'log',id:'log'});
    log.dataController({func:'render',messages:'^.messages',_onBuilt:true});
    app.src.startSource(builder.toTytx());
    return {app,window,log:window.document.getElementById('log'),messages:app.data.getItem('chat.messages')};
}
function fragment() {
    const b=new GramlotBuilder();
    b.root.dataSetter({value:0,destination_path:'.count'});
    b.root.button('Increment').dataController({func:'increment'});
    b.root.span('^.count',{'data-count':'yes'});
    b.root.input({value:'^.note','aria-label':'Note'});
    return b.source;
}
test('Source messages have independent data, Page controllers and stable DOM on append',async()=>{
    const {app,window,log,messages}=fixture();
    messages.setItem('m_a',fragment(),{role:'assistant',author:'Assistant'});
    const first=log.querySelector('article');
    assert.ok(first,window.document.body.textContent);first.querySelector('gramlot-button').control.click();
    assert.equal(first.querySelector('[data-count]').textContent,'1');
    messages.setItem('m_b',fragment(),{role:'assistant',author:'Assistant'});
    assert.equal(log.querySelector('article'),first);
    assert.deepEqual([...log.querySelectorAll('[data-count]')].map(n=>n.textContent),['1','0']);
    assert.equal(app.data.getItem('chat.messageData.m_a.count'),1);
    assert.equal(app.data.getItem('chat.messageData.m_b.count'),0);
    messages.popNode('m_a');
    assert.equal(app.data.getNode('chat.messageData.m_a'),null);
    assert.equal(log.querySelectorAll('article').length,1);
    app.data.setItem('chat.messages',new Bag());
    assert.equal(log.querySelectorAll('article').length,0);
    assert.equal(app.data.getItem('chat.messageData').getNodes().length,0);
    await tick();app.dispose();
});
test('strings remain literal, incoming Source stays in Data and removal releases bindings',()=>{
    const {app,log,messages}=fixture();
    messages.setItem('m_a','^secret <img src=x>',{role:'user',author:'You'});
    assert.ok(log.textContent.includes('^secret <img src=x>'));assert.equal(log.querySelector('img'),null);
    const source=fragment();messages.setItem('m_b',source,{role:'assistant',author:'Assistant'});
    assert.equal(messages.getItem('m_b'),source);
    const button=log.querySelector('gramlot-button');
    app.src.source.popNode('main');
    assert.equal(app.data.getItem('chat.messageData').getNodes().length,0);
    button.control.click();assert.equal(app.data.getNode('chat.messageData.m_b'),null);
    app.dispose();
});
test('a message Source changed in place renders again; an unchanged one keeps its DOM',()=>{
    const {app,log,messages}=fixture();
    messages.setItem('m_a',fragment(),{role:'assistant',author:'Assistant'});
    messages.setItem('m_b','two',{role:'user',author:'You'});
    const [first,second]=log.querySelectorAll('article');
    const source=messages.getItem('m_a');
    source.getNodes().find(node=>node.attr['data-count']).setValue('changed in place');
    const articles=log.querySelectorAll('article');
    assert.notEqual(articles[0],first);assert.equal(articles[1],second);
    assert.equal(articles[0].querySelector('[data-count]').textContent,'changed in place');
    assert.equal(messages.getItem('m_a'),source);
    app.dispose();
});
test('requests use Data only; completion correlates IDs and preserves a newer draft',()=>{
    const {app}=fixture();
    const node=app.src.source.getNode('main').value.getNodes()[0];
    app.data.setItem('chat.conversation',new Bag({ready:true,response:null,request:null,feedback:''}));
    app.data.setItem('chat.draft','first');app.data.setItem('chat.pending',false);
    app.publish=()=>{throw new Error('Chat must use its binder');};
    chatSend(app,node);
    const request=app.data.getItem('chat.conversation.request');
    assert.equal(request.getItem('text'),'first');assert.equal(request.getItem('action'),'send');
    assert.equal(request.getItem('model'),null);
    chatSend(app,node);assert.equal(app.data.getItem('chat.conversation.request'),request);
    app.data.setItem('chat.draft','newer');
    chatCompleted(app,node,{response:new Bag({id:'old',accepted:true,submitted:'first',error:''})});
    assert.equal(app.data.getItem('chat.pending'),true);
    chatCompleted(app,node,{response:new Bag({id:request.getItem('id'),accepted:true,submitted:'first',error:''})});
    assert.equal(app.data.getItem('chat.pending'),false);assert.equal(app.data.getItem('chat.draft'),'newer');
    app.data.setItem('chat.model','sonnet');
    chatReset(app,node);const reset=app.data.getItem('chat.conversation.request');
    assert.equal(reset.getItem('model'),'sonnet');
    assert.equal(reset.getItem('action'),'reset');assert.notEqual(reset.getItem('id'),request.getItem('id'));
    app.dispose();
});
test('failed response retains draft; success clears only submitted text; unready does not send',()=>{
    const {app}=fixture();const node=app.src.source.getNode('main').value.getNodes()[0];
    app.data.setItem('chat.conversation',new Bag({ready:false,response:null,request:null,feedback:''}));
    app.data.setItem('chat.draft','retry');chatSend(app,node);
    assert.equal(app.data.getItem('chat.conversation.request'),null);
    app.data.setItem('chat.conversation.ready',true);chatSend(app,node);
    chatCompleted(app,node,{response:new Bag({id:app.data.getItem('chat.requestId'),accepted:false,submitted:'retry',error:'Failed'})});
    assert.equal(app.data.getItem('chat.draft'),'retry');assert.equal(app.data.getItem('chat.pending'),false);
    chatSend(app,node);
    chatCompleted(app,node,{response:new Bag({id:app.data.getItem('chat.requestId'),accepted:true,submitted:'retry',error:''})});
    assert.equal(app.data.getItem('chat.draft'),'');app.dispose();
});
test('feedback replaces a bound status without rebuilding messages or scrolling',async()=>{
    const {app,log,messages}=fixture();
    const parent=app.src.source.getNode('main');
    app.data.setItem('chat.conversation',new Bag({feedback:''}));
    app.src.builder.setChild(parent.value,'div','^.conversation.feedback',{node_label:'feedback',datapath:'chat',role:'status'});
    messages.setItem('m_a',fragment(),{role:'assistant',author:'Assistant'});await tick();
    const article=log.querySelector('article');log.scrollTop=25;
    app.data.setItem('chat.conversation.feedback','Working');
    app.data.setItem('chat.conversation.feedback','Finishing');await tick();
    assert.equal(log.ownerDocument.querySelector('[role="status"]').textContent,'Finishing');
    assert.equal(log.querySelector('article'),article);assert.equal(log.scrollTop,25);
    app.data.setItem('chat.conversation.feedback','');await tick();
    assert.equal(log.ownerDocument.querySelector('[role="status"]').textContent,'');
    app.dispose();
});
test('scroll follows a reply only when already at the bottom',async()=>{
    const {app,log,messages}=fixture();
    Object.defineProperty(log,'clientHeight',{value:100});Object.defineProperty(log,'scrollHeight',{value:500});
    log.scrollTop=400;messages.setItem('m_a','one',{role:'assistant',author:'Assistant'});await tick();
    assert.equal(log.scrollTop,500);
    log.scrollTop=25;messages.setItem('m_b','two',{role:'assistant',author:'Assistant'});await tick();
    assert.equal(log.scrollTop,25);app.dispose();
});
test('scroll follows a new user message and its reply from any position',async()=>{
    const {app,log,messages}=fixture();
    Object.defineProperty(log,'clientHeight',{value:100});Object.defineProperty(log,'scrollHeight',{value:500});
    messages.setItem('m_a','one',{role:'assistant',author:'Assistant'});await tick();
    log.scrollTop=25;messages.setItem('m_b','question',{role:'user',author:'You'});await tick();
    assert.equal(log.scrollTop,500);
    messages.setItem('m_c','answer',{role:'assistant',author:'Assistant'});await tick();
    assert.equal(log.scrollTop,500);
    // A user message rendered again keeps the reading position.
    log.scrollTop=25;messages.setItem('m_b','question edited',{role:'user',author:'You'});await tick();
    assert.equal(log.scrollTop,25);app.dispose();
});

test('attachment-only requests snapshot data, retain failed drafts and clear accepted files',()=>{
    const {app}=fixture();const node=app.src.source.getNode('main').value.getNodes()[0];
    const files=new Bag({a_one:new Bag({name:'note.txt',mediaType:'text/plain',size:3,ref:'stored'})});
    app.data.setItem('chat.attachments',files);app.data.setItem('chat.draft','');
    app.data.setItem('chat.conversation',new Bag({ready:true,request:null}));
    app.data.setItem('chat.picking',true);chatSend(app,node);
    assert.equal(app.data.getItem('chat.conversation.request'),null);
    app.data.setItem('chat.picking',false);chatSend(app,node);
    const request=app.data.getItem('chat.conversation.request');
    assert.equal(request.getItem('text'),'');assert.notEqual(request.getItem('attachments'),files);
    assert.equal(request.getItem('attachments.a_one.ref'),'stored');
    chatCompleted(app,node,{response:new Bag({id:request.getItem('id'),accepted:false,submitted:'',error:'Failed'})});
    assert.equal(app.data.getItem('chat.attachments'),files);
    chatReset(app,node);
    chatCompleted(app,node,{response:new Bag({id:app.data.getItem('chat.requestId'),accepted:true,submitted:null,error:''})});
    assert.equal(app.data.getItem('chat.attachments'),files);
    chatSend(app,node);
    chatCompleted(app,node,{response:new Bag({id:app.data.getItem('chat.requestId'),accepted:true,submitted:'',error:''})});
    assert.equal(app.data.getItem('chat.attachments').length,0);app.dispose();
});

test('file chooser uses mounted Source lifecycle, validates text, handles cancel and disposal',async()=>{
    const {app,window}=fixture();
    const scope=app.src.source.getNode('main').value.getNodes()[0];
    const controller=scope.value.getNodes().find(n=>n.nodeTag==='chatMessages').value.getNodes()[0];
    let selected=[new window.File(['hello'],'note.txt',{type:'text/plain'})];
    let metadata;
    app.rpc.call = async (_, method, params) => {
        if(method === 'prepare') {
            metadata = params.metadata;
            return {transferId:'file',authorization:'grant'};
        }
        return {state:'unsaved'};
    };
    app.rpc.transport = {close(){},dispose(){},upload:async ({block,offset}) => {
        if(metadata.name === 'binary.txt') throw new Error('Invalid text');
        if(offset + block.byteLength < metadata.size) return {state:'pending',offset:offset+block.byteLength};
        return {state:'completed',result:{name:metadata.name,size:metadata.size,mediaType:metadata.mediaType,ref:'saved'}};
    }};
    window.HTMLInputElement.prototype.click=function(){
        Object.defineProperty(this,'files',{value:selected});
        this.dispatchEvent(new window.Event(selected.length?'change':'cancel'));
    };
    await chatPickAttachments(app,controller);
    const file=app.data.getItem('chat.attachments').getNodes()[0].staticValue;
    assert.equal(file.getItem('ref'),'saved');assert.equal(file.getNode('data'),null);assert.equal(file.getItem('size'),5);
    assert.equal(app.data.getItem('chat.picking'),false);
    selected=[];await chatPickAttachments(app,controller);
    assert.equal(app.data.getItem('chat.attachments').length,1);
    selected=[new window.File([new Uint8Array([255,0])],'binary.txt')];
    await chatPickAttachments(app,controller);
    assert.equal(app.data.getItem('chat.attachments').length,1);
    assert.ok(app.data.getItem('chat.error'));assert.equal(window.document.querySelector('input[type=file]'),null);
    selected=[new window.File([new Uint8Array(2*1024*1024+1)],'large.pdf')];
    await chatPickAttachments(app,controller);
    assert.equal(app.data.getItem('chat.attachments').length,2);
    selected=Array.from({length:5},()=>new window.File(['ok'],'note.txt'));
    await chatPickAttachments(app,controller);
    assert.match(app.data.getItem('chat.error'),/at most 5/);
    assert.equal(app.data.getItem('chat.attachments').length,2);
    window.HTMLInputElement.prototype.click=function(){};
    const waiting=chatPickAttachments(app,controller);app.src.source.popNode('main');await waiting;
    assert.equal(window.document.querySelector('input[type=file]'),null);app.dispose();
});

test('composer resize keeps its layout on the composer body, measures on change and releases its observer',async()=>{
    const {window}=new JSDOM('<main id="gramlot-root"></main>',{pretendToBeVisual:true});
    const observers=[];
    window.ResizeObserver=class {constructor(callback){this.callback=callback;this.observed=[];this.disconnected=false;observers.push(this);}
        observe(element){this.observed.push(element);} disconnect(){this.disconnected=true;}};
    const app=new Gramlot({document:window.document,transport:false,collections:[chat]});
    class Logic { resize(node){chatResize(this.page,node);} }
    app.src.logicRegistry.register(Logic,{resource:'chat-resize-test'});
    const builder=new GramlotBuilder(null,{collections:[chat]});
    const composer=builder.root.div({datapath:'chat','data-chat-composer':true});
    composer.div({'data-chat-top':true});
    const body=composer.div({node_label:'body',id:'body'});
    body.textarea({value:'^.draft'});
    body.dataController({func:'resize',draft:'^.draft',_onBuilt:true});
    composer.div({'data-chat-toolbar':true});
    app.src.startSource(builder.toTytx());
    const frame=()=>new Promise(resolve=>window.requestAnimationFrame(()=>resolve()));
    await frame();await frame();
    assert.equal(observers.length,1);
    assert.equal(observers[0].observed.length,3);
    assert.equal(typeof app.data.getItem('chat.composerHeight'),'number');
    app.data.setItem('chat.draft','more text');await frame();await frame();
    assert.equal(observers.length,1,'one layout per composer body');
    app.src.source.popNode('main');
    assert.equal(observers[0].disconnected,true);
    app.dispose();window.close();
});

test('Enter in the composer sends through the page Logic; Shift+Enter, refused sends and IME composition do not',()=>{
    const {window}=new JSDOM('<main id="gramlot-root"></main>');
    const app=new Gramlot({document:window.document,transport:false,collections:[chat]});
    const sent=[];
    class Logic {
        chatSend(node){sent.push(node.getRelativeData('.draft'));chatSend(this.page,node);}
        chatDraftKey(node,event){chatDraftKey(this.page,node,event);}
    }
    app.src.logicRegistry.register(Logic,{resource:'chat-key-test'});
    const builder=new GramlotBuilder(null,{collections:[chat]});
    const root=builder.root.div({datapath:'chat'});
    root.dataSetter({value:new Bag(),destination_path:'.attachments'});
    root.textarea({value:'^.draft',id:'editor',connect_onkeydown:'chatDraftKey'});
    app.src.startSource(builder.toTytx());
    app.data.setItem('chat.conversation',new Bag({ready:true,request:null}));
    app.data.setItem('chat.pending',false);app.data.setItem('chat.picking',false);
    const editor=window.document.getElementById('editor');
    const key=init=>{const event=new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,...init});editor.dispatchEvent(event);return event;};
    app.data.setItem('chat.draft','');
    assert.equal(key().defaultPrevented,true,'empty composer: Enter neither sends nor inserts a newline');
    assert.equal(app.data.getItem('chat.conversation.request'),null);
    app.data.setItem('chat.draft','hello');
    assert.equal(key({shiftKey:true}).defaultPrevented,false,'Shift+Enter keeps the newline');
    assert.equal(key({isComposing:true}).defaultPrevented,false,'Enter confirms an IME composition');
    assert.equal(key({key:'a'}).defaultPrevented,false);
    assert.equal(app.data.getItem('chat.conversation.request'),null);
    assert.deepEqual(sent,['']);
    assert.equal(key().defaultPrevented,true);
    const request=app.data.getItem('chat.conversation.request');
    assert.equal(request.getItem('text'),'hello');assert.equal(app.data.getItem('chat.pending'),true);
    assert.equal(key().defaultPrevented,true,'pending: Enter does not send again');
    assert.equal(app.data.getItem('chat.conversation.request'),request);
    app.data.setItem('chat.pending',false);app.data.setItem('chat.conversation.ready',false);
    key();assert.equal(app.data.getItem('chat.conversation.request'),request,'not ready: Enter does not send');
    app.dispose();
});
test('chatComposerState derives the status, its display, the error visibility and the disabled buttons', () => {
    const written = {};
    const node = {SET(path, value) { written[path] = value; }};
    const state = {pending:false, feedback:'Thinking', picking:false, ready:true, draft:'', attachments:new Bag(), error:''};
    chatComposerState(null, node, state);
    assert.deepEqual(written, {'.status':'Thinking', '.statusDisplay':'flex', '.errorHidden':true,
        '.attachDisabled':false, '.sendDisabled':true});
    chatComposerState(null, node, {...state, pending:true, feedback:'', draft:'hello', error:'Failed'});
    assert.deepEqual(written, {'.status':'Sending to the server…', '.statusDisplay':'flex', '.errorHidden':false,
        '.attachDisabled':true, '.sendDisabled':true});
    chatComposerState(null, node, {...state, feedback:'', draft:'hello'});
    assert.deepEqual(written, {'.status':'', '.statusDisplay':'none', '.errorHidden':true,
        '.attachDisabled':false, '.sendDisabled':false});
});

test('the composer state runs from the core chat group with a page Logic that delegates nothing', async () => {
    const {window}=new JSDOM('<main id="gramlot-root"></main>');
    const app=new Gramlot({document:window.document,transport:false,collections:[chat]});
    class Logic { authorTool() {} }
    app.src.logicRegistry.register(Logic,{resource:'chat-no-delegation-test'});
    const builder=new GramlotBuilder(null,{collections:[chat]});
    const root=builder.root.div({datapath:'chat'});
    root.dataSetter({value:new Bag(),destination_path:'.attachments'});
    root.dataController({func:'gramlot_chat.chatComposerState',pending:'^.pending',feedback:'^.feedback',picking:'^.picking',
        ready:'^.ready',draft:'^.draft',attachments:'^.attachments',error:'^.error',_init:true});
    app.data.setItem('chat.pending',false);app.data.setItem('chat.feedback','');app.data.setItem('chat.picking',false);
    app.data.setItem('chat.ready',true);app.data.setItem('chat.draft','hello');app.data.setItem('chat.error','');
    app.src.startSource(builder.toTytx());
    await tick();
    assert.equal(app.data.getItem('chat.sendDisabled'),false);
    app.data.setItem('chat.pending',true);
    await tick();
    assert.equal(app.data.getItem('chat.status'),'Sending to the server…');
    assert.equal(app.data.getItem('chat.sendDisabled'),true);
    app.dispose();window.close();
});
