/** Real browser check of #169: Backspace and Delete in an empty htmlEditor document raise no page error. */
import {absentPackagePlugin} from '../js/src/build-plugins.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Usage: node scripts/verify_html_editor_delete_browser.mjs PLAYWRIGHT_ENTRY [ENGINE...]');
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({plugins: [absentPackagePlugin], stdin:{resolveDir:root, contents:`
import {Gramlot, GramlotBuilder} from './js/src/index.js';
import layout from './js/src/components/layout.js';
import editors from './js/src/components/editors.js';
window.start=async value=>{
    window.gramlot=new Gramlot({document,transport:false,collections:[layout,editors]});
    // The page bootstrap registers the collection commands; this check starts Gramlot directly.
    editors.registerCommands(gramlot);
    const b=new GramlotBuilder(null,{collections:[layout,editors]});
    gramlot.data.setItem('html',value);
    b.root.htmlEditor({canvas_id:'html',value:'^html',height:'260px'});
    gramlot.src.startSource(b.toTytx());
    await document.getElementById('html').ready;
};
window.body=()=>document.getElementById('html').control.querySelector('iframe').contentDocument.body;
`}, bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',loader:{'.css':'text'}});
const server=createServer((req,res)=>{
    res.setHeader('Content-Type',req.url==='/app.js'?'text/javascript':'text/html');
    res.end(req.url==='/app.js'?bundle.outputFiles[0].text:'<!doctype html><main id="gramlot-root"></main><script type="module" src="/app.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
// An empty document, a document with one empty paragraph and a document that becomes empty.
const documents=[['', ''], ['<p><br></p>', ''], ['<p>Hi</p>', 'Hi']];
try {
 for(const engine of engines.length?engines:['chromium','webkit']) {
  const browser=await playwright[engine].launch({headless:true, executablePath:process.env[engine.toUpperCase()]});
  try {
   for(const [value,text] of documents) for(const key of ['Backspace','Delete']) {
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.waitForFunction(()=>window.start);
    await page.evaluate(value=>window.start(value),value);
    await page.locator('#html iframe').contentFrame().locator('body').click();
    // The caret goes to the side of the text that the key removes.
    await page.keyboard.press(key==='Backspace'?'End':'Home');
    for(let index=0;index<text.length+3;index++)await page.keyboard.press(key);
    await page.waitForTimeout(100);
    const label=`${engine} ${JSON.stringify(value)} ${key}`;
    assert.deepEqual(errors,[],`${label}: no page error`);
    const first=await page.evaluate(()=>{const node=window.body().firstChild;return node?.nodeType===8&&node.data.startsWith('gramlot-document-');});
    assert.ok(first,`${label}: the history marker is the first body node`);
    await page.keyboard.type('New');
    await page.waitForTimeout(100);
    assert.match(await page.evaluate(()=>gramlot.data.getItem('html')),/New/,`${label}: typing after the keys writes Data`);
    await page.evaluate(()=>gramlot.dispose());
    assert.deepEqual(errors,[],`${label}: no page error after typing`);
    await page.close();
   }
   console.log(`${engine}: PASS Backspace and Delete in empty htmlEditor documents`);
  } finally {await browser.close();}
 }
} finally {await new Promise(resolve=>server.close(resolve));}
