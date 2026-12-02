/** Real browser check of #183: value changes in htmlPreview and markdownPreview add no session history entry. */
import {absentPackagePlugin} from '../js/src/build-plugins.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Usage: node scripts/verify_preview_history_browser.mjs PLAYWRIGHT_ENTRY [ENGINE...]');
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({plugins: [absentPackagePlugin], stdin:{resolveDir:root, contents:`
import {Gramlot, GramlotBuilder} from './js/src/index.js';
import layout from './js/src/components/layout.js';
import editors from './js/src/components/editors.js';
window.start=async name=>{
    window.gramlot=new Gramlot({document,transport:false,collections:[layout,editors]});
    const b=new GramlotBuilder(null,{collections:[layout,editors]});
    gramlot.data.setItem('source','First');
    b.root[name]({id:'preview',value:'^source',height:'200px'});
    gramlot.src.startSource(b.toTytx());
    await document.getElementById('preview').ready;
};
// Write the value and wait for the load of the iframe that shows it.
window.change=value=>{
    gramlot.data.setItem('source',value);
    const frame=document.getElementById('preview').shadowRoot.querySelector('iframe');
    return new Promise(resolve=>frame.addEventListener('load',()=>resolve(frame.srcdoc),{once:true}));
};
`}, bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',loader:{'.css':'text'}});
const server=createServer((req,res)=>{
    res.setHeader('Content-Type',req.url==='/app.js'?'text/javascript':'text/html');
    res.end(req.url==='/app.js'?bundle.outputFiles[0].text:'<!doctype html><main id="gramlot-root"></main><script type="module" src="/app.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
 for(const engine of engines.length?engines:['chromium','webkit']) {
  const browser=await playwright[engine].launch({headless:true, executablePath:process.env[engine.toUpperCase()]});
  try {
   for(const name of ['htmlPreview','markdownPreview']) {
    const page=await browser.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.waitForFunction(()=>window.start);
    const initial=await page.evaluate(()=>history.length);
    await page.evaluate(name=>window.start(name),name);
    await page.waitForTimeout(200);
    const label=`${engine} ${name}`;
    const before=await page.evaluate(()=>history.length);
    for(const value of ['Second','Third','Fourth']) {
     const text=await page.evaluate(value=>window.change(value),value);
     assert.match(text,new RegExp(value),`${label}: the preview shows ${value}`);
    }
    assert.equal(before,initial,`${label}: the first render adds no history entry`);
    assert.equal(await page.evaluate(()=>history.length),before,`${label}: value changes add no history entry`);
    assert.equal(await page.evaluate(()=>document.getElementById('preview').shadowRoot.querySelectorAll('iframe').length),1,`${label}: one iframe`);
    assert.deepEqual(errors,[],`${label}: no page error`);
    await page.close();
   }
   console.log(`${engine}: PASS htmlPreview and markdownPreview add no history entry`);
  } finally {await browser.close();}
 }
} finally {await new Promise(resolve=>server.close(resolve));}
