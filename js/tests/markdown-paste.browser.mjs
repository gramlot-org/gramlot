import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

// gramlot-org/gramlot#348: a paste of inline HTML in an empty markdownEditor keeps a text cursor,
// and the next key types after the pasted text.
const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot,GramlotBuilder} from './index.js';
import layout from './components/layout.js';
import editors from './components/editors.js';
const collections=[layout,editors];
const app=new Gramlot({document,transport:false,collections});
editors.registerCommands(app);
const builder=new GramlotBuilder(null,{collections});
app.data.setItem('source','');
builder.root.markdownEditor({canvas_id:'editor',value:'^source',height:'300px'});
app.src.startSource(builder.toTytx());
await document.getElementById('editor').ready;
window.testMarkdown={app};
`}});
const browser=await chromium.launch();
try {
    const page=await browser.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('https://markdown.test/**',route=>route.fulfill(route.request().url().endsWith('/app.js')
        ? {contentType:'text/javascript',body:bundle.outputFiles[0].text}
        : {contentType:'text/html',body:'<main id="gramlot-root"></main><script type="module" src="/app.js"></script>'}));
    await page.goto('https://markdown.test/');
    page.setDefaultTimeout(4000);
    await page.waitForFunction(()=>window.testMarkdown!==undefined,null,{timeout:6000}).catch(error=>{throw errors.length?new Error(errors.join('\n')):error;});
    const editor=page.locator('#editor .ProseMirror');
    await editor.click();
    const ranges=await editor.evaluate(element=>{
        const data=new DataTransfer();
        data.setData('text/plain','<b>x</b>');
        element.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
        return document.getSelection().rangeCount;
    });
    await page.keyboard.type('!');
    const source=await page.evaluate(()=>window.testMarkdown.app.data.getItem('source'));
    assert.deepEqual(errors,[]);
    assert.equal(ranges,1,'the selection keeps one range after the paste');
    assert.equal(source,'<b>x</b>!');
    assert.equal(await editor.locator('.markdown-html-inline').count(),2);
} finally {
    await browser.close();
}
