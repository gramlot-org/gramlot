import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {readFileSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {runtimeOptions} from './runtime-options.mjs';
import * as styles from '../src/index-page-styles.js';
const inventory=JSON.parse(readFileSync('../result/inventory.json'));
const pageOptions=runtimeOptions['gramlot.min.js'];
const plugin={name:'page-inventory',setup(b){
 b.onLoad({filter:/[/\\]standard-modules\.js$/},()=>({contents:'export const standardModules = {}; export const pageInventory = ' + JSON.stringify(inventory)}));
}};
const blank=map=>Object.fromEntries(Object.keys(map).map(k=>[k,'']));
const stats={}, raw = data=>Buffer.byteLength(data);
const sizes=bytes=>({raw:raw(bytes),gzip:gzipSync(bytes,{level:6}).length,hash:createHash('sha256').update(bytes).digest('hex')});
const base=readFileSync('dist/gramlot-page.js');
const run=async(name,flags)=>{
const trial={name:'counterfactual',setup(b){
 b.onLoad({filter:/\.json$/},({path})=>{
   if((flags.includes('weights')&&path.endsWith('/phosphor-icon-weights.json'))||(flags.includes('regular')&&path.endsWith('/gramlot-index/icons.json')))return {loader:'json',contents:'{}'};
   if(flags.includes('messages')&&path.endsWith('-messages.json')){
     const obj=JSON.parse(readFileSync(path));
     for(const key in obj) obj[key]=Object.fromEntries(Object.entries(obj[key]).filter(([lang])=>/^en(_|$)/.test(lang)||(flags.includes('it')&&/^it(_|$)/.test(lang))));
     return {loader:'json',contents:JSON.stringify(obj)};
   }
 });
 b.onLoad({filter:/index-page-styles\.js$/},({path})=>{
   if(!flags.includes('styles')&&!flags.includes('showcase'))return;
   const code=readFileSync(path,'utf8').split('\n').map(l=>{
     const k=l.match(/^export const (\w+) = /)?.[1];
     if(k==='showcaseStyles'||(flags.includes('styles')&&['paletteStyles','appearanceStyles'].includes(k)))return 'export const '+k+' = '+JSON.stringify(blank(styles[k]))+';';
     return l;
   }).join('\n');
   return {contents:code};
 });
 if(flags.includes('shared'))b.onLoad({filter:/shared-modules\.js$/},()=>({contents:'export const sharedModules={};'}));
 if(flags.includes('api'))b.onLoad({filter:/\/src\/index\.js$/},({path})=>{
   if(path!==new URL('../src/index.js',import.meta.url).pathname)return;
   return {contents:readFileSync(path,'utf8').split('\n').filter(l=>!l.startsWith('export ')||/bootstrap\.js|shared-modules\.js|components\/index\.js/.test(l)).join('\n')};
 });
}};
const result=await build({...pageOptions,plugins:[...pageOptions.plugins,plugin,trial],metafile:true,write:false,outfile:'dist/gramlot-page.js'});
const bytes=result.outputFiles[0].contents;
stats[name]=sizes(bytes);writeFileSync('../result/stats.json',JSON.stringify(stats));
if(!flags.length){
 if(!base.equals(bytes))throw Error('Different baseline');
 writeFileSync('../result/meta.json',JSON.stringify(result.metafile));
}
};
const icons=['weights','regular'], themes=[...icons,'styles'], common=[...themes,'messages'];
for(const [name,flags] of Object.entries({original:[],weights:['weights'],regular:['regular'],icons,showcase:['showcase'],styles:['styles'],messages:['messages'],italian:['messages','it'],iconsStyles:themes,english:common,italianCombined:[...common,'it'],api:['api'],withoutApi:[...common,'api'],shared:['shared'],bootstrapOnly:[...common,'api','shared']}))await run(name,flags);
writeFileSync('../result/results.json',JSON.stringify({stats,styles:Object.fromEntries(Object.entries(styles).map(([k,v])=>[k,[raw(JSON.stringify(v)),typeof v==='string'?1:Object.keys(v).length]]))}));
