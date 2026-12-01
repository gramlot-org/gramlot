/** Real browser check of #147: select() on an unfocused typed editor selects the whole editing text. Tab and click keep their caret. */
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Usage: node scripts/verify_typed_editor_select_browser.mjs PLAYWRIGHT_ENTRY [ENGINE...]');
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({plugins: [absentPackagePlugin, libraryPlugin], stdin:{resolveDir:root, contents:`
import {Gramlot, GramlotBuilder} from './js/src/index.js';
import inputs from './js/src/components/inputs.js';
window.gramlot=new Gramlot({document,transport:false,collections:[inputs],locale:'it-IT',timeZone:'Europe/Rome'});
const b=new GramlotBuilder(null,{collections:[inputs]});
gramlot.data.setItem('n',25);gramlot.data.setItem('m',1234.5);
gramlot.data.setItem('d',new Date('2026-10-16T00:00:00Z'));gramlot.data.setItem('t',new Date('1970-01-01T09:30:00Z'));
// A plain input before each editor gives a Tab start point.
b.root.input({id:'before_n'});b.root.numberTextBox({id:'n',value:'^n'});
b.root.input({id:'before_m'});b.root.numberTextBox({id:'m',value:'^m',format:'#,##0.00'});
b.root.input({id:'before_d'});b.root.dateTextBox({id:'d',value:'^d'});
b.root.input({id:'before_t'});b.root.timeTextBox({id:'t',value:'^t',format:'medium'});
b.root.input({id:'after'});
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
   const open=async()=>{await page.goto(`http://127.0.0.1:${server.address().port}`);await page.waitForFunction(()=>gramlot.state==='started');};
   // Each evaluate is a separate script, so the focus work of the editor is complete when the next one reads the state.
   const state=id=>page.evaluate(id=>{const c=document.getElementById(id).control;return {start:c.selectionStart,end:c.selectionEnd,text:c.value};},id);
   const value=id=>page.evaluate(id=>gramlot.data.getItem(id),id);
   const editing={};
   for(const id of ['n','m','d','t']) {
    await open();
    await page.locator(`#before_${id}`).focus();await page.keyboard.press('Tab');
    const tab=await state(id);editing[id]=tab.text;
    assert.deepEqual(tab,{start:0,end:tab.text.length,text:tab.text},`${engine} ${id}: Tab selects the editing text`);
    await open();
    await page.evaluate(id=>document.getElementById(id).control.select(),id);
    assert.deepEqual(await state(id),tab,`${engine} ${id}: select() selects the editing text`);
    await open();
    const box=await page.locator(`#${id} input`).boundingBox();
    await page.mouse.click(box.x+4,box.y+box.height/2);
    assert.deepEqual(await state(id),{start:0,end:0,text:tab.text},`${engine} ${id}: click puts the caret at the click point`);
   }
   assert.equal(editing.n,'25');assert.equal(editing.m,'1234,5');
   await open();
   const number=page.locator('#n input');
   await number.fill('');await page.locator('#after').focus();
   assert.equal(await value('n'),null,`${engine}: fill("") on 25 empties the value`);
   await number.fill('7');await page.locator('#after').focus();
   assert.equal(await value('n'),7,`${engine}: fill("7") writes 7`);
   await page.locator('#m input').fill('');await page.locator('#after').focus();
   assert.equal(await value('m'),null,`${engine}: fill("") on a formatted number empties the value`);
   await page.evaluate(()=>gramlot.dispose());assert.deepEqual(errors,[]);
   console.log(`${engine}: PASS select(), Tab, click and fill() on numberTextBox, dateTextBox and timeTextBox`);
  } finally {await browser.close();}
 }
} finally {await new Promise(resolve=>server.close(resolve));}
