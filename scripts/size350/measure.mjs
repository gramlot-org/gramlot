import {chromium} from '../../js/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {readFileSync,writeFileSync} from 'node:fs';
import {gzipSync,brotliCompressSync,constants} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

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
            const item={path,group,hash,...sizes(b)};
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
        const chart=name==='minimal'||await page.locator('canvas, gramlot-chart-bar svg').first().waitFor({timeout:12000}).then(()=>true,()=>false);
        await page.waitForLoadState('networkidle');
        await page.waitForTimeout(1000);
        const coverage=await page.coverage.stopJSCoverage();
        await Promise.all(pending);
        for(const entry of coverage){
            const item=requests.find(r=>r.hash===sha(entry.text));
            if(item) item.used=entry.ranges.reduce((n,r)=>n+Buffer.byteLength(entry.text.slice(r.start,r.end)),0);
        }
        const status={ready,chart,errors,requests};
        save(name,status);
        console.log(name,ready,chart,errors.slice(0,3),requests.length,requests.reduce((n,r)=>n+r.gz,0));
        if(!ready||!chart)console.log((await page.locator('body').innerText()).slice(0,500));
        await page.close();
        if(!ready||!chart||errors.length||requests.filter(r=>r.group==='runtime').length!==1)process.exitCode=1;
    }
} finally {server.kill();await browser?.close();}
