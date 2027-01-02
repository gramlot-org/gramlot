import {chromium} from '../../js/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
import {createHash} from 'node:crypto';


const sha = b=>createHash('sha256').update(b).digest('hex');
const sizes = b=>({raw:Buffer.byteLength(b),gz:gzipSync(b,{level:6}).length,
    br:brotliCompressSync(b,{params:{[constants.BROTLI_PARAM_QUALITY]:5}}).length});
const runtime=readFileSync('js/dist/gramlot.min.js');
const digest=sha(runtime);
const save=(name,data)=>writeFileSync('result/'+name+'.json',JSON.stringify(data,null,2));
const server=spawn('python',['tests/http_server.py','scripts/size350/pages'],{stdio:['ignore','pipe','inherit']});
let browser;
try {
    const {value:url}=await createInterface({input:server.stdout})[Symbol.asyncIterator]().next();
    browser=await chromium.launch();
    save('runtime',{node:process.version,browser:browser.version(),sha:digest,...sizes(runtime),revision:process.env.GITHUB_SHA});
    for(const name of ['minimal','charts']) {
        const page=await browser.newPage();
        const errors=[],requests=[],pending=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('requestfailed',r=>errors.push(r.url()+' '+r.failure().errorText));
        page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,200));});
        page.on('response',r=>pending.push((async()=>{
            const path=new URL(r.url()).pathname;
            if(!r.ok()) errors.push(path+' '+r.status());
            const b=await r.body(), hash=sha(b);
            const group=hash===digest?'runtime':path.endsWith('.css')?'css':
                path.includes('/libraries/')?'engine':path.includes('/collections/')?'collection':
                r.request().method()==='POST'?'data':r.request().resourceType()==='document'?'html':'other';
            const item={method:r.request().method(),wireBody:(await r.request().sizes()).responseBodySize,
                encoding:r.headers()['content-encoding']||'identity',path,origin:new URL(r.url()).hostname,group,hash,...sizes(b)};
            if(path.endsWith('/theme.css')){
                const uris=[...b.toString().matchAll(/data:[^'"()\s]+/g)].map(m=>m[0]);
                const common=uris.filter(u=>runtime.includes(u));
                const clean=arr=>sizes(arr.reduce((s,u)=>s.replace(u,''),b.toString()));
                item.inline={count:uris.length,shared:common.length,withoutAll:clean(uris),withoutShared:clean(common)};
            }
            if(group==='data'||group==='html'||group==='runtime'||group==='collection'){
                const s=b.toString();
                item.markers=Object.fromEntries(['gramlot_component','render_tag','childParameters','qualification'].map(k=>[k,s.split(k).length-1]));
                if(group==='data') item.lines=s.split('\n').map(l=>({length:Buffer.byteLength(l),metadata:l.includes('gramlot_component')}));
            }
            requests.push(item);
        })().catch(e=>errors.push(e.message))));
        await page.coverage.startJSCoverage({resetOnNavigation:false});
        await page.goto(url+'/'+name);
        const ready=await page.locator('#ready').waitFor({timeout:15000}).then(()=>true,()=>false);
        const chart=name==='minimal'||await page.locator('#bars canvas, #bars svg').first().waitFor({timeout:12000}).then(()=>true,()=>false);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        const coverage=await page.coverage.stopJSCoverage();
        await Promise.all(pending);
        for(const entry of coverage){
            if(!entry.source)continue;
            const item=requests.find(r=>r.hash===sha(entry.source));
            if(item) item.functions=[entry.functions.filter(f=>f.ranges[0].count>0).length,entry.functions.length];
        }
        const resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>[new URL(e.name).pathname,Math.round(e.startTime),Math.round(e.responseEnd)]));
        save(name+'-timings',resources);
        const details=await page.locator('#bars').evaluateAll(nodes=>nodes.map(el=>[el.localName,el.shadowRoot.innerHTML.slice(-1500)]));
        const status={ready,chart,errors,requests,details};
        save(name,status);
        console.log(name,ready,chart,errors.slice(0,3),requests.length,requests.reduce((n,r)=>n+r.gz,0));
        if(!ready||!chart)console.log((await page.locator('body').innerText()).slice(0,500));
        await page.close();
        if(!ready||!chart||errors.length||requests.filter(r=>r.group==='runtime').length!==1)process.exitCode=1;
    }
} finally {server.kill();await browser?.close();}

const {standardGrammar}=await import('../../js/dist/standard-grammar.js');
const styles=await import('../../js/src/index-page-styles.js');
const read=p=>JSON.parse(readFileSync('js/'+p));
const inventory=read('src/components/catalog-widget-styles.json');
const weights=read('src/phosphor-icon-weights.json');
const icons=read('themes/gramlot-index/icons.json');
const compact=obj=>sizes(JSON.stringify(obj));
const leaves=obj=>typeof obj==='string'?[obj]:obj&&typeof obj==='object'?Object.values(obj).flatMap(leaves):[];
const dry=obj=>{
    const strings=[...new Set(leaves(obj).filter(x=>x.length>40))].sort((a,b)=>b.length-a.length);
    let s=runtime.toString(), hits=0;
    for(const text of strings){
        const encoded=JSON.stringify(text).slice(1,-1).replaceAll('\\"','"');
        const found=[text,encoded,JSON.stringify(text).slice(1,-1)].find(x=>s.includes(x));
        if(found){hits++;s=s.replace(found,'');}
    }
    const after=sizes(s);
    return {hits,total:strings.length,raw:runtime.length-after.raw,gz:sizes(runtime).gz-after.gz};
};
const strip=(obj,key)=>JSON.stringify(obj,(k,v)=>k===key?undefined:v);
const meta={};
const sources=Object.values(JSON.parse(readFileSync('result/meta.json')))[0].inputs;
const groups={};
for(const [file,entry] of Object.entries(sources)){
    const category=file.includes('node_modules/')?'dependency':file.includes('components/')?'components':'other';
    groups[category]=(groups[category]||0)+entry.bytesInOutput;
}
save('modules', {groups,top:Object.entries(sources).sort((a,b)=>b[1].bytesInOutput-a[1].bytesInOutput).slice(0,30)});
for(const key of ['_meta','gramlot_component','parameters','attributes','doc','examples']){
    meta[key]=sizes(strip(standardGrammar,key));
}
const stylesCount=Object.values(inventory).flat();
const optimized=Object.values(inventory).map(names=>names.map(name=>[...new Set(stylesCount)].indexOf(name)));
const keys=[...new Set(stylesCount)];
save('analysis',{grammar:compact(standardGrammar),fields:Object.keys(standardGrammar),meta,
    inventory:compact(inventory),inventoryIndexed:compact([keys,Object.keys(inventory),optimized]),
    weights:compact(weights),icons:compact(icons),weightsDry:dry(weights),iconsDry:dry(icons),
    styles:compact(styles),stylesDry:dry(styles),stylesUnique:compact([...new Set(leaves(styles))]),
    sharedIcons:leaves(icons).filter(s=>leaves(weights).includes(s)).length,
    styleGroups:Object.fromEntries(Object.entries(styles).map(([k,v])=>[k,compact(v)]))});
