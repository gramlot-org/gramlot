import {chromium} from '../../js/node_modules/playwright/index.mjs';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
const gz=s=>gzipSync(s,{level:6}).length;
const sizes=b=>({raw:Buffer.byteLength(b),gz:gz(b)});
const browser=await chromium.launch();
const result=[];
const save=()=>fs.writeFileSync('result/pages.json',JSON.stringify({browser:browser.version(),result}));
const selectors={minimal:'#ready',repeated:'gramlot-textbox',charts:'#bars canvas, #bars svg',grid:'#sales',form:'#customer',remote:'#later',bar:'#barcode canvas'};
try{
 for(const cache of ['no','yes']){
    const child=spawn('python',['scripts/size350/probe.py','scripts/size350/pages'],{stdio:['ignore','pipe','inherit'],env:{...process.env,CACHE:cache}});
    try{
      const {value:url}=await createInterface({input:child.stdout})[Symbol.asyncIterator]().next();
      if(!url)throw Error('server');
      for(const locale of (cache==='no'?['en','it']:['en']))
      for(const name of cache==='no'?[...Object.keys(selectors),'typst','barcodes','selection_trial']:['minimal','form','grid','charts']){
        const context=await browser.newContext();
        for(const pass of [1,2]){
          const page=await context.newPage();
          if(locale==='it') await page.addInitScript(()=>document.addEventListener('readystatechange',()=>{
              if(document.readyState==='interactive') document.documentElement.lang='it';
          }));
          const cdp=await context.newCDPSession(page);
          await cdp.send('Network.enable');
          const cached=new Set();
          cdp.on('Network.requestServedFromCache',e=>cached.add(e.requestId));
          const fromCache=new Set();
          cdp.on('Network.responseReceived',e=>{
            if(cached.has(e.requestId)||e.response.fromDiskCache)fromCache.add(new URL(e.response.url).pathname);
          });
          const log={locale,name,pass,cache,requests:[],errors:[]}, pending=[];
          result.push(log);
          page.on('pageerror',e=>log.errors.push(e.message));
          page.on('requestfailed',r=>log.errors.push(r.url()+' '+r.failure().errorText));
          page.on('response',r=>pending.push((async()=>{
              const path=new URL(r.url()).pathname,b=await r.body();
              const item={path,method:r.request().method(),status:r.status(),encoding:r.headers()['content-encoding'],...sizes(b),hash:createHash('sha256').update(b).digest('hex')};
              if (/authoring|catalog\.css/.test(path) || b.includes('Adjust a number') ||
                  b.includes('A bounded numeric range displayed horizontally.') || b.includes('SENTINEL_350')) log.errors.push(path+' authoring leak');
              if(!r.ok())log.errors.push(path+' '+r.status());
              if(item.method==='POST'||r.request().resourceType()==='document'){
                 const s=b.toString();
                 item.tally=Object.fromEntries(['_meta','gramlot_component','render_tag','parameters','gramlot/collections','buildId','qualification','examples','@gramlot/libraries/'].map(k=>[k,s.split(k).length-1]));
                 if(item.method==='POST'){
                    for(const k of ['_meta','gramlot_component','qualification','examples']){
                      const lines=s.split('\n').filter(Boolean).map(l=>JSON.parse(l));
                      const serialize=drop=>lines.map(o=>JSON.stringify(o,(key,v)=>key===drop?undefined:v)).join('\n');
                      const full=serialize(null),reduced=serialize(k);
                      item[k]={raw:Buffer.byteLength(full)-Buffer.byteLength(reduced),gz:gz(full)-gz(reduced)};
                    }
                 }else{
                    const im=s.match(/<script type="importmap"[^>]*>(.*?)<\/script>/s);
                    if(im)item.importmap=sizes(im[1]);
                 }
              }
              log.requests.push(item);
          })().catch(e=>log.errors.push(e.message))));
          try{
            await page.goto(url+'/'+name);
            await page.locator(selectors[name]||'#ready').first().waitFor({state:'attached',timeout:8500});
            if(name==='repeated'&&await page.locator('gramlot-textbox').count()!==20)throw Error('missing fields');
            if(name==='grid')await page.getByText('P1',{exact:true}).first().waitFor({timeout:4000});
            if(name==='form'){
               await page.locator('#customer input').fill('Ada',{timeout:3500});
               await page.getByText('Ada',{exact:true}).first().waitFor({timeout:3500});
            }
            if(locale==='it'){
                const translations=await page.evaluate(async()=>{
                    const {sharedModules:s}=await import('@gramlot/gramlot');
                    return [s['./components/navigation-messages.js'].navigationText(document,'Tree'),
                        s['./components/grid-messages.js'].gridText(document,'Advanced'),
                        s['./components/chart-messages.js'].chartMessages(document)('Funnel')];
                });
                log.translations=translations;
                if(translations[0]!=='Albero'||(name==='grid'&&translations[1]!=='Avanzate')||
                   (name==='charts'&&translations[2]!=='Imbuto'))throw Error('control translations '+translations);
            }
            log.ready=Math.round(await page.evaluate(()=>performance.now()));
            await page.waitForLoadState('networkidle',{timeout:6000});
            log.timings=await page.evaluate(()=>performance.getEntriesByType('resource').map(e=>({path:new URL(e.name).pathname,start:Math.round(e.startTime),end:Math.round(e.responseEnd),transfer:e.transferSize,body:e.encodedBodySize,local:e.name.startsWith(location.origin+'/')})));
            log.tags=await page.evaluate(()=>[...new Set([...document.querySelectorAll('*')].map(n=>n.localName).filter(n=>n.startsWith('gramlot-')))]);
          }catch(e){log.errors.push(e.message.slice(0,240));}
          await Promise.all(pending);
          log.cached=[...fromCache];
          save();
          console.log(name,cache,pass,log.ready,log.requests.length,log.errors.slice(0,2));
          if(log.errors.length||!log.ready)process.exitCode=1;
          await page.close();
        }
        await context.close();
      }
    }finally{child.kill();}
 }
}finally{await browser.close();}
