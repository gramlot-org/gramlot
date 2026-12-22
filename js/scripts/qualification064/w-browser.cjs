const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const esbuild=require(process.cwd()+'/js/node_modules/esbuild');
const code=esbuild.buildSync({stdin:{resolveDir:process.cwd()+'/js',contents:`
import {Gramlot,GramlotBuilder} from './src/index.js';
import layout from './src/components/layout.js';
import inputs from './src/components/inputs.js';
const app=new Gramlot({document,transport:false,collections:[inputs,layout]});
const builder=new GramlotBuilder(null,{collections:[inputs,layout]});
import {Bag} from './src/index.js';
const names=['Template','General','Images','README'];
app.data.setItem('record',new Bag(Object.fromEntries(names.map(n=>[n,new Bag({value:n==='General'?'':'ok'})]))));
window.count=0;
class Logic {createApp(){window.count++} cancel(){}}
app.src.logicRegistry.register(Logic,{group:null,resource:'/wizard-test.js'});
const stack=builder.root.stackContainer({id:'wizard',height:'300px',width:'100%',variant:'wizard',form:true,datapath:'record',onFinish:'createApp',onCancel:'cancel',finishLabel:'Create'});
for(const name of names){
const pane=stack.contentPane({title:name,pageName:name,datapath:'.'+name});
pane.textbox({id:name,value:'^.value',validate_notnull:name==='General'});
for(let i=0;i<30;i++)pane.p('Help '+i);
}
app.src.startSource(builder.toTytx());
`},write:false,loader:{'.css':'text'},bundle:true,format:'esm',logLevel:'silent'}).outputFiles[0].text;
(async()=>{for(const browser of [chromium,webkit]){const b=await browser.launch();try{
const p=await b.newPage();p.on('pageerror',e=>console.log(e.message.slice(0,200)));
await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<main id="gramlot-root"></main>'}));await p.goto('https://example.test/');await p.addScriptTag({type:'module',content:code});
p.setDefaultTimeout(2500);
for(const width of [Number(process.argv[2])]){
await p.setViewportSize({width,height:420});
const next=p.locator('.actions button').last();
await next.click();await next.click();
assert.equal(await p.locator('[aria-current=step]').textContent(),'2. General');
await p.locator('#General input').fill('Demo');
await next.click();await next.click();
const box=await next.boundingBox();assert.ok(box.y+box.height<420&&box.x+box.width<=width);
await next.press('Enter');await p.waitForFunction(()=>window.count===1);
console.log(browser.name(),width,box);
await p.locator('.actions button').first().click();await p.evaluate(()=>window.count=0);
}
}finally{await b.close()}}})().catch(e=>{console.error(e.stack.slice(0,480));process.exitCode=1});
