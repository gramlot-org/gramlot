/** Real browser check of #293: the passwordbox reveal button shows and hides the text with keyboard and pointer. */
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Usage: node scripts/verify_passwordbox_reveal_browser.mjs PLAYWRIGHT_ENTRY [ENGINE...]');
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({plugins: [absentPackagePlugin, libraryPlugin], stdin:{resolveDir:root, contents:`
import {Gramlot, GramlotBuilder} from './js/src/index.js';
import inputs from './js/src/components/inputs.js';
window.gramlot=new Gramlot({document,transport:false,collections:[inputs]});
const b=new GramlotBuilder(null,{collections:[inputs]});
gramlot.data.setItem('secret','first');
b.root.input({id:'before'});
b.root.passwordbox({id:'secret',value:'^secret',lbl:'Password',live:true,reveal:true});
b.root.passwordbox({id:'plain',value:'^secret',lbl:'Plain'});
gramlot.src.startSource(b.toTytx());
`}, bundle:true,write:false,format:'esm',platform:'browser',target:'es2022'});
const server=createServer((req,res)=>{
    res.setHeader('Content-Type',req.url==='/app.js'?'text/javascript':'text/html');
    res.end(req.url==='/app.js'?bundle.outputFiles[0].text:'<!doctype html><main id="gramlot-root"></main><script type="module" src="/app.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
 for(const engine of engines.length?engines:['chromium','webkit']) {
  const browser=await playwright[engine].launch({headless:true, executablePath:process.env[engine.toUpperCase()]});
  try {
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(`http://127.0.0.1:${server.address().port}`);
   await page.waitForFunction(()=>gramlot.state==='started');
   const state=()=>page.evaluate(()=>{
       const host=document.getElementById('secret'),button=host.shadowRoot.querySelector('button.reveal');
       return {type:host.control.type,value:host.control.value,pressed:button.getAttribute('aria-pressed'),
           label:button.getAttribute('aria-label'),focus:host.shadowRoot.activeElement?.localName ?? null,data:gramlot.data.getItem('secret')};
   });
   assert.deepEqual(await state(),{type:'password',value:'first',pressed:'false',label:'Show password',focus:null,data:'first'},`${engine}: starts hidden`);
   assert.equal(await page.evaluate(()=>document.getElementById('plain').shadowRoot.querySelector('button.reveal')),null,`${engine}: no button without reveal`);
   const reveal=page.getByRole('button',{name:'Show password'});
   assert.equal(await reveal.count(),1,`${engine}: the button has an accessible name`);
   // Tab from the plain input reaches the field and then the button; Space and Enter toggle it.
   await page.locator('#before').focus();
   // WebKit on macOS moves the focus to buttons only with Alt+Tab, as in Safari.
   const tab=engine==='webkit' && process.platform==='darwin'?'Alt+Tab':'Tab';
   await page.keyboard.press(tab);await page.keyboard.press(tab);
   assert.equal((await state()).focus,'button',`${engine}: Tab reaches the button`);
   await page.keyboard.press('Space');
   assert.deepEqual(await state(),{type:'text',value:'first',pressed:'true',label:'Hide password',focus:'button',data:'first'},`${engine}: Space shows the text`);
   await page.keyboard.press('Enter');
   assert.equal((await state()).type,'password',`${engine}: Enter hides the text`);
   // A pointer click keeps the caret in the field, and typing still writes Data.
   await page.locator('#secret input').click();
   const box=await page.locator('#secret button.reveal').boundingBox();
   await page.mouse.click(box.x+box.width/2,box.y+box.height/2);
   assert.deepEqual(await state(),{type:'text',value:'first',pressed:'true',label:'Hide password',focus:'input',data:'first'},`${engine}: click shows the text`);
   await page.keyboard.press('End');await page.keyboard.type('!');
   assert.deepEqual(await state(),{type:'text',value:'first!',pressed:'true',label:'Hide password',focus:'input',data:'first!'},`${engine}: typing in clear writes Data`);
   await page.evaluate(()=>gramlot.data.setItem('secret','second'));
   assert.deepEqual(await state(),{type:'password',value:'second',pressed:'false',label:'Show password',focus:'input',data:'second'},`${engine}: a new Data value hides the text`);
   await page.evaluate(()=>gramlot.dispose());assert.deepEqual(errors,[]);
   console.log(`${engine}: PASS passwordbox reveal with Tab, Space, Enter, click, typing and a new Data value`);
  } finally {await browser.close();}
 }
} finally {await new Promise(resolve=>server.close(resolve));}
