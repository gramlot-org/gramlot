import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot,GramlotBuilder} from './index.js';
import {codeMirrorWithOptions} from './components/editor-options.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
import editors from './components/editors.js';
import chat from './components/chat.js';
const collections=[inputs,layout,editors,chat];
const app=new Gramlot({document,transport:false,collections});
const builder=new GramlotBuilder(null,{collections});
const pane=builder.root.borderContainer({height:'680px'});
const side=pane.contentPane({region:'right',width:'300px'});
side.chatMessages({id:'chat',height:'200px'}).article('Conversation');
side.textBox({id:'draft',value:'^chat.draft'});
const center=pane.contentPane({region:'center'});
for(const id of ['first','second']){
    app.data.setItem(id+'.content','def example():\\n    return 42\\n'.repeat(120));
    codeMirrorWithOptions(center,{id,datapath:id,value:'^.content',language:'python',height:'320px'});
}
app.src.startSource(builder.toTytx());
const hosts=['first','second'].map(id=>document.getElementById(id));
await Promise.all(hosts.map(host=>host.ready));
window.testEditors={app,hosts,views:hosts.map(host=>host.editor.view)};
`}});
const browser=await chromium.launch();
try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.stack));
    await page.route('https://editor.test/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
        ? {contentType:'text/javascript',body:bundle.outputFiles[0].text}
        : {contentType:'text/html',body:'<main id="gramlot-root"></main><script type="module" src="/app.js"></script>'}));
    await page.goto('https://editor.test/');
    page.setDefaultTimeout(4000);
    await page.waitForFunction(()=>window.testEditors!==undefined,null,{timeout:6000}).catch(error=>{throw errors.length?new Error(errors.join('\n')):error;});
    const draft=page.locator('#draft input');
    await draft.fill('Pending reply');
    const chat=page.locator('#chat');
    const bounds=await chat.boundingBox();
    assert.ok(bounds.width>0);
    const buttons=page.locator('.gramlot-editor-options-button button');
    assert.equal(await buttons.count(),2);
    await page.evaluate(()=>{
        const {views:[view]}=window.testEditors;
        view.dispatch({changes:{from:0,insert:'# edit\n'},selection:{anchor:500,head:490}});
        view.scrollDOM.scrollTop=420;
    });
    await page.waitForFunction(()=>window.testEditors.views[0].scrollDOM.scrollTop>0);
    const snapshot=()=>page.evaluate(()=>window.testEditors.views.map(view=>({
        text:view.state.doc.toString(),selection:view.state.selection.toJSON(),top:view.scrollDOM.scrollTop
    })));

    const colors=()=>page.evaluate(()=>window.testEditors.views.map(view=>[
        getComputedStyle(view.dom).backgroundColor,
        getComputedStyle(view.dom.querySelector('.cm-gutters')).backgroundColor,
        getComputedStyle(Array.from(view.dom.querySelectorAll('.cm-line span')).find(span=>span.textContent==='def')).color,
        getComputedStyle(view.dom.querySelector('.cm-selectionBackground')).backgroundColor
    ]));
    // Keep an active selection in both editors while changing the first one.
    await page.evaluate(()=>window.testEditors.views[1].dispatch({selection:{anchor:500,head:490}}));
    await page.evaluate(()=>window.testEditors.views[1].scrollDOM.scrollTop=420);
    await page.waitForFunction(()=>window.testEditors.views.every(view=>view.dom.querySelector('.cm-selectionBackground')));
    const before=await snapshot();
    const original=await colors();
    await page.evaluate(()=>{
        const host=window.testEditors.hosts[0];
        host.style.setProperty('--gramlot-field-background','#101011');
        host.style.setProperty('--gramlot-surface-subtle','#202122');
        host.style.setProperty('--gramlot-editor-keyword','#c3c4c5');
        host.style.setProperty('--md-sys-color-surface-container-highest','#505152');
    });
    const changed=await colors();
    assert.deepEqual(changed[1],original[1]);
    assert.deepEqual(changed[0],['rgb(16, 16, 17)','rgb(32, 33, 34)','rgb(195, 196, 197)','rgb(80, 81, 82)']);
    await page.evaluate(()=>{
        const host=window.testEditors.hosts[0];
        for(const key of ['--gramlot-field-background','--gramlot-surface-subtle',
            '--gramlot-editor-keyword','--md-sys-color-surface-container-highest']) host.style.removeProperty(key);
    });
    assert.deepEqual(await colors(),original);
    await buttons.first().click();
    const dialog=page.locator('gramlot-dialog dialog[open]');
    await dialog.waitFor({timeout:3000});
    assert.deepEqual(await chat.boundingBox(),bounds);
    assert.deepEqual(await page.evaluate(()=>['first','second'].map(id=>window.testEditors.app.data.getItem(id+'.optionsOpen'))),[true,false]);
    const options=page.locator('gramlot-dialog').first();
    const field=options.getByPlaceholder('Follow application');
    const presets=[
        ['Light','light','#ffffff','#f6f8fa','#cf222e','#b6d7ff'],
        ['Dark','dark','#1e1e1e','#252526','#c586c0','#264f78'],
        ['One Dark','one-dark','#282c34','#21252b','#c678dd','#3e4c63'],
        ['Dracula','dracula','#282a36','#21222c','#ff79c6','#44475a'],
        ['Monokai','monokai','#272822','#20211c','#f92672','#49483e'],
        ['Solarized Dark','solarized','#002b36','#073642','#859900','#164b59']
    ];
    const rgb=hex=>'rgb('+hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)).join(', ')+')';
    for (const [caption,key,...expected] of presets) {
        await field.click();
        await options.getByRole('option',{name:caption,exact:true}).click();
        await page.waitForFunction(key=>window.testEditors.hosts[0].parameters.theme===key,key);
        assert.deepEqual(await colors(),[expected.map(rgb),original[1]]);
        assert.deepEqual(await snapshot(),before);
    }
    await options.getByRole('button',{name:'Clear search'}).click();
    await page.waitForFunction(()=>window.testEditors.hosts[0].parameters.theme===null);
    assert.deepEqual(await colors(),original);
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden',timeout:3000});
    await page.evaluate(()=>{
        const {app,views}=window.testEditors;
        app.data.setItem('first.settings.theme','one-dark');
        views[0].focus();
        document.documentElement.style.setProperty('--gramlot-field-background','#f1f2f3');
    });
    await page.waitForFunction(()=>window.testEditors.views[0].dom.classList.contains('cm-focused'));
    const focused=await colors();
    assert.equal(focused[0][0],rgb('#282c34'));
    assert.equal(focused[0][3],rgb('#3e4c63'));
    assert.equal(focused[1][0],rgb('#f1f2f3'));
    await page.evaluate(()=>window.testEditors.app.data.setItem('first.settings.theme',null));
    assert.equal((await colors())[0][0],rgb('#f1f2f3'));
    await draft.click();
    assert.equal(await draft.evaluate(input=>input.matches(':focus')),true);
    assert.equal(await draft.inputValue(),'Pending reply');
    assert.deepEqual(await chat.boundingBox(),bounds);
    assert.deepEqual(await snapshot(),before);
    assert.equal(await page.evaluate(()=>window.testEditors.hosts.every((host,i)=>host.editor.view===window.testEditors.views[i])),true);
    assert.equal(await page.evaluate(()=>window.testEditors.hosts[0].undo()),true);
    assert.equal((await snapshot())[0].text,before[1].text);
    assert.deepEqual(errors,[]);
    console.log('Editor options, independent editors, retained state, undo and chat passed');
} finally { await browser.close(); }
