const {chromium,webkit}=require('playwright'),assert=require('node:assert/strict');
const esbuild=require(process.cwd()+'/js/node_modules/esbuild');
const code=esbuild.buildSync({stdin:{resolveDir:process.cwd()+'/js',contents:`
import {Gramlot,GramlotBuilder} from './src/index.js';
import layout from './src/components/layout.js';
import inputs from './src/components/inputs.js';
const app=new Gramlot({document,transport:false,collections:[inputs,layout]});
const builder=new GramlotBuilder(null,{collections:[inputs,layout]});
const bc=builder.root.borderContainer({id:'bc',width:'800px',height:'400px'});
for (const region of ['left','right']) bc.contentPane({region,width:'120px',splitter:true,drawer:true}).div('اختبار');
bc.contentPane({region:'center'}).div('Gramlot');
app.src.startSource(builder.toTytx());
`},write:false,loader:{'.css':'text'},bundle:true,format:'esm',logLevel:'silent'}).outputFiles[0].text;
(async()=>{for(const browser of [chromium,webkit]){const b=await browser.launch();try{
const p=await b.newPage();p.on('pageerror',e=>console.log(e.message.slice(0,200)));
await p.route('**/*',r=>r.fulfill({contentType:'text/html',body:'<main id="gramlot-root"></main>'}));await p.goto('https://example.test/');await p.addScriptTag({type:'module',content:code});
await p.waitForSelector('#bc',{timeout:3500});
for(const dir of ['ltr','rtl']){
const result=await p.evaluate(async dir=>{
document.documentElement.dir=dir;
await new Promise(r=>setTimeout(r,350));
const box=document.querySelector('#bc').shadowRoot;
return ['left','right'].map(side=>{
const sep=box.querySelector('.separator[data-side='+side+']'), viewport=box.querySelector('#region-'+side);
const s=sep.getBoundingClientRect(),v=viewport.getBoundingClientRect();
return [s.x,v.x,v.right,getComputedStyle(sep.querySelector('.drawer')).transformOrigin];
});
},dir);
console.log(browser.name(),dir,result);
assert.equal(result[0][0]>result[1][0],dir==='rtl');
for (const [i,[x,l,r]] of result.entries())assert.ok(Math.abs(x-((dir==='rtl')===(i===0)?l:r))<4);
}
}finally{await b.close()}}})().catch(e=>{console.error(e.message.slice(0,350));process.exitCode=1});
