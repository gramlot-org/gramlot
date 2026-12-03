/** Real browser check of #184: markdownEditor toolbar commands, input rules, list keys, Markdown paste and the link and image forms. */
import {absentPackagePlugin} from '../js/src/build-plugins.js';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Usage: node scripts/verify_markdown_editor_browser.mjs PLAYWRIGHT_ENTRY [ENGINE...]');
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
    gramlot.data.setItem('markdown',value);
    b.root.markdownEditor({canvas_id:'markdown',value:'^markdown',height:'300px'});
    gramlot.src.startSource(b.toTytx());
    await document.getElementById('markdown').ready;
};
window.line=path=>{
    const canvas=gramlot.src.renderer.getBaseSourceNode(document.getElementById('markdown'));
    return canvas.parentNode.parentNode.staticValue.getNode(path);
};
window.press=path=>gramlot.src.renderer.getDomNode(window.line(path)).control.dispatchEvent(new MouseEvent('click',{bubbles:true,composed:true}));
window.anchor=path=>{const box=gramlot.src.renderer.getDomNode(window.line(path)).getBoundingClientRect();return {left:box.left,bottom:box.bottom};};
window.form=()=>{
    const form=document.getElementById('markdown').shadowRoot.querySelector('.markdown-editor-form');
    const box=form.getBoundingClientRect();
    return {open:form.matches(':popover-open'),left:box.left,top:box.top,error:form.querySelector('[role=alert]')?.textContent??''};
};
/** Select the word in the editor; with collapse, place the caret after it. WebKit on macOS has no Home or End line keys. */
window.selectWord=(word,collapse=false)=>{
    const content=document.getElementById('markdown').shadowRoot.querySelector('.ProseMirror');
    const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT);
    let node=walker.nextNode();while(node&&!node.data.includes(word))node=walker.nextNode();
    const start=node.data.indexOf(word);
    const end=start+word.length;
    getSelection().setBaseAndExtent(node,collapse ? end : start,node,end);
};
window.paste=text=>{
    const data=new DataTransfer();data.setData('text/plain',text);
    const event=new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true});
    document.getElementById('markdown').shadowRoot.querySelector('.ProseMirror').dispatchEvent(event);
    return event.defaultPrevented;
};
`}, bundle:true,write:false,format:'esm',platform:'browser',target:'es2022',loader:{'.css':'text'}});
const server=createServer((req,res)=>{
    res.setHeader('Content-Type',req.url==='/app.js'?'text/javascript':'text/html');
    res.end(req.url==='/app.js'?bundle.outputFiles[0].text:'<!doctype html><main id="gramlot-root"></main><script type="module" src="/app.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
try {
 for(const engine of engines.length?engines:['chromium','webkit']) {
  const browser=await playwright[engine].launch({headless:true, executablePath:process.env[engine.toUpperCase()]});
  try {
   const page=await browser.newPage(),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   const open=async value=>{
    await page.goto(`http://127.0.0.1:${server.address().port}`);
    await page.waitForFunction(()=>window.start);
    await page.evaluate(value=>window.start(value),value);
    await page.locator('#markdown .ProseMirror').click();
   };
   const data=()=>page.evaluate(()=>gramlot.data.getItem('markdown'));
   const pause=()=>page.waitForTimeout(100);
   // Input rules and list keys with real typing.
   await open('');
   await page.keyboard.type('## Title');await page.keyboard.press('Enter');
   await page.keyboard.type('> Quote');await page.keyboard.press('Enter');await page.keyboard.press('Enter');
   await page.keyboard.type('- one');await page.keyboard.press('Enter');await page.keyboard.type('two');
   await page.keyboard.press('Tab');await pause();
   assert.equal(await data(),'## Title\n\n> Quote\n\n* one\n  * two',`${engine}: heading, quote, list and Tab`);
   await page.keyboard.press('Shift+Tab');await page.keyboard.press('Enter');await page.keyboard.press('Enter');
   await page.keyboard.type('1. first');await page.keyboard.press('Enter');await page.keyboard.type('second');
   await page.keyboard.press('Enter');await page.keyboard.press('Enter');await page.keyboard.type('```');await page.keyboard.type('code');await pause();
   assert.equal(await data(),'## Title\n\n> Quote\n\n* one\n* two\n\n1. first\n2. second\n\n```\ncode\n```',`${engine}: Shift-Tab, numbered list and code block`);
   // Markdown paste.
   await open('');
   assert.ok(await page.evaluate(()=>window.paste('# Pasted\n\n- **one**\n- [two](https://example.com)\n')),`${engine}: the editor handles the paste`);
   await pause();
   assert.equal(await data(),'# Pasted\n\n* **one**\n* [two](https://example.com)',`${engine}: pasted Markdown is rich content`);
   // Toolbar commands and their state.
   await open('Plain words\n');
   await page.evaluate(()=>window.selectWord('Plain'));
   // ProseMirror reads the DOM selection on selectionchange.
   await pause();
   await page.evaluate(()=>window.press('top.bar.bold'));await pause();
   assert.equal(await data(),'**Plain** words',`${engine}: toolbar Bold`);
   assert.equal(await page.evaluate(()=>window.line('top.bar.bold').getAttr('checked')),true,`${engine}: Bold is checked`);
   assert.equal(await page.evaluate(()=>window.line('top.bar.undo').getAttr('disabled')),false,`${engine}: Undo is enabled`);
   await page.evaluate(()=>window.press('top.bar.paragraph.menu_0.h2'));await pause();
   assert.equal(await data(),'## **Plain** words',`${engine}: toolbar heading`);
   assert.equal(await page.evaluate(()=>window.line('top.bar.paragraph.menu_0.h2').getAttr('checked')),true,`${engine}: Heading 2 is checked`);
   // The link form opens at its menuline, refuses an unsafe URL and links the selection.
   await page.evaluate(()=>window.press('top.bar.link'));await pause();
   const [form,anchor]=await page.evaluate(()=>[window.form(),window.anchor('top.bar.link')]);
   assert.ok(form.open,`${engine}: Link opens its form`);
   assert.ok(Math.abs(form.top-anchor.bottom)<40&&Math.abs(form.left-anchor.left)<200,`${engine}: the form opens at the menuline ${JSON.stringify({form,anchor})}`);
   await page.keyboard.type('javascript:alert(1)');await page.keyboard.press('Enter');await pause();
   assert.equal((await page.evaluate(()=>window.form())).error,'This URL is not allowed.',`${engine}: unsafe URL refused`);
   await page.keyboard.press('ControlOrMeta+a');await page.keyboard.type('https://example.com');await page.keyboard.press('Enter');await pause();
   assert.equal((await page.evaluate(()=>window.form())).open,false,`${engine}: Apply closes the form`);
   assert.equal(await data(),'## **[Plain](https://example.com)** words',`${engine}: toolbar Link`);
   assert.equal(await page.evaluate(()=>window.line('top.bar.link').getAttr('checked')),true,`${engine}: Link is checked`);
   // A caret inside the link edits the whole link: the form shows its URL and Remove unlinks it.
   await page.evaluate(()=>window.selectWord('Plai',true));await pause();
   await page.evaluate(()=>window.press('top.bar.link'));await pause();
   assert.equal(await page.evaluate(()=>document.getElementById('markdown').shadowRoot.querySelector('.markdown-editor-form input').value),'https://example.com',`${engine}: the form shows the link URL`);
   await page.evaluate(()=>[...document.getElementById('markdown').shadowRoot.querySelectorAll('.markdown-editor-form button')].find(button=>button.textContent==='Remove').click());await pause();
   assert.equal(await data(),'## **Plain** words',`${engine}: Remove unlinks the whole link`);
   // The image form inserts an image at the cursor.
   await page.evaluate(()=>window.selectWord('words',true));await pause();
   await page.evaluate(()=>window.press('top.bar.image'));await pause();
   await page.keyboard.type(PNG);await page.keyboard.press('Tab');await page.keyboard.type('Dot');await page.keyboard.press('Enter');await pause();
   assert.equal(await data(),`## **Plain** words![Dot](${PNG})`,`${engine}: toolbar Image`);
   await page.evaluate(()=>gramlot.dispose());
   assert.deepEqual(errors,[],`${engine}: no page error`);
   await page.close();
   console.log(`${engine}: PASS markdownEditor commands, input rules, list keys, paste and forms`);
  } finally {await browser.close();}
 }
} finally {await new Promise(resolve=>server.close(resolve));}
