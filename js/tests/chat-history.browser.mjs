import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {GramlotBuilder} from '../src/index.js';
import {ChatPane} from '../src/server/chat.js';
import layout from '../src/components/layout.js';
import inputs from '../src/components/inputs.js';
import chat from '../src/components/chat.js';
const b=new GramlotBuilder(null,{collections:[layout,inputs,chat]});
const pane = new ChatPane(b.root,{datapath:'chat',height:'500px',history:true});
pane.history.div('Filtered orders by region');
pane.history.div('Region = North', {hidden:'^.hideDetails'});
pane.topTools.checkbox({value:'^.hideDetails',lbl:'Hide details'});
const python = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
import json
from pathlib import Path
import gramlot
from gramlot import ChatPane, GramlotBuilder
path = Path(gramlot.__file__).parent / 'collections'
b = GramlotBuilder(collections=[json.loads((path / (name+'.json')).read_text())
                                for name in ('layout','inputs','chat')])
pane = ChatPane(b.root, datapath='chat', height='500px', history=True)
pane.history.div('Filtered orders by region')
pane.history.div('Region = North', hidden='^.hideDetails')
pane.topTools.checkbox(value='^.hideDetails', lbl='Hide details')
print(b.to_tytx())
`], {encoding:'utf8'}).trim();

const bundle=await build({bundle:true,write:false,format:'esm',loader:{'.css':'text'},stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),contents:`
import {Gramlot,Bag} from './index.js';
import * as delegates from './chat.js';
import layout from './components/layout.js';
import inputs from './components/inputs.js';
import chat from './components/chat.js';
// Keep the binder local. The test supplies the conversation snapshot below.
window.WebSocket=class extends EventTarget { readyState=0;send(){}close(){} };
const app=new Gramlot({document,transport:false,pageId:'chat',websocketUrl:'/store',collections:[inputs,layout,chat]});
class Logic {
    chatRender(node, params){return delegates.chatRender(this.page,node,params)}
    chatResize(node){return delegates.chatResize(this.page,node)}
    chatRenderAttachments(node, params){return delegates.chatRenderAttachments(this.page,node,params)}
    chatCompleted(node, params){return delegates.chatCompleted(this.page,node,params)}
    chatDraftKey(node,event){return delegates.chatDraftKey(this.page,node,event)}
    chatPickAttachments(node){return delegates.chatPickAttachments(this.page,node)}
    chatSend(node){return delegates.chatSend(this.page,node)}
}
app.src.logicRegistry.register(Logic,{group:null,resource:'/chat_aux.js'});
app.src.startSource(window.source);
app.data.setItem('chat.conversation',new Bag({ready:true,feedback:'',messages:new Bag()}));
app.data.getItem('chat.conversation.messages').setItem('m_a','First message',{role:'user',author:'You'});
window.app=app;
`}});
const browser=await chromium.launch();
try {
    for (const [language, source] of [['Python',python], ['JavaScript',b.toTytx()]]) {
        const page = await browser.newPage({viewport:{width:375,height:650}});
        const errors = [];
        page.on('pageerror',error => errors.push(error.message));
        page.on('console',message => { if (message.type()==='error') errors.push(message.text()); });
        await page.route('https://chat.test/**',route => route.fulfill({
            contentType:'text/html',body:'<main id="gramlot-root"></main>'}));
        await page.goto('https://chat.test/');
        await page.evaluate(wire => { window.source = wire; }, source);
        await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
        page.setDefaultTimeout(4000);
        const draft = page.locator('textarea');
        const message = page.getByText('First message',{exact:true});
        const history = page.getByText('Filtered orders by region');
        const details = page.getByText('Region = North');
        const tools = page.getByRole('checkbox');
        const chatChoice = page.getByRole('radio',{name:'Chat'});
        const historyChoice = page.getByRole('radio',{name:'History'});
        await draft.fill('Draft');
        const originalEditor = await draft.elementHandle();
        await message.waitFor();
        assert.ok(await chatChoice.isChecked());
        assert.ok(await history.isHidden());
        await tools.check();
        await historyChoice.check();
        await history.waitFor();
        assert.ok(await draft.isHidden() && await message.isHidden());
        assert.ok(await tools.isChecked());
        assert.ok(await details.isHidden());
        await tools.uncheck();
        await details.waitFor();
        assert.equal(await page.evaluate(() => window.app.data.getItem('chat.hideDetails')),false);
        await chatChoice.check();
        await message.waitFor();
        assert.ok(await history.isHidden() && await tools.isVisible());
        assert.ok(await originalEditor.evaluate(editor => editor === document.querySelector('textarea')));
        assert.equal(await draft.inputValue(),'Draft');
        assert.equal(await page.evaluate(() => window.app.data.getItem('chat.draft')),'Draft');
        assert.deepEqual(errors,[]);
        console.log(language,'ChatPane history passed');
        await page.close();
    }
} finally { await browser.close(); }
