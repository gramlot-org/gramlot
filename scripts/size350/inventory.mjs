import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {resolve,relative} from 'node:path';
import {bundledCollections} from '../../js/src/bundled-collections.js';
import {standardGrammar} from '../../js/dist/standard-grammar.js';
import {declaredCollections} from '../../js/dist/declared-collections.js';
const get=f=>JSON.parse(fs.readFileSync(f));
const put=(n,v)=>fs.writeFileSync('result/'+n+'.json',JSON.stringify(v));
const gz=s=>gzipSync(s,{level:6}).length;
const sizes=s=>({raw:Buffer.byteLength(s),gz:gz(s)});
const compact=o=>sizes(JSON.stringify(o));
const inputs=get('result/graph.json');
const output=(file,name)=>Object.entries(get('result/'+file+'.json')).find(([k])=>k.endsWith(name))[1].inputs;
const min=output('meta','gramlot.min.js'),raw=output('raw','gramlot.js');
const bundle=fs.readFileSync('js/dist/gramlot.min.js','utf8');
const map=get('js/dist/gramlot.min.js.map');
const sources=map.sources.map(k=>relative('js',resolve('js/dist',k)));
const names=bundledCollections.map(c=>c.name);
const roots=new Map(names.map(n=>['src/components/'+n+'.js',n]));
const owners={};
function visit(k,n){
    if(!inputs[k] || roots.has(k)&&roots.get(k)!==n)return;
    const set=owners[k]??=new Set();
    if(set.has(n))return;
    set.add(n);
    for(const i of inputs[k].imports)if(!i.external)visit(i.path,n);
}
visit('src/index.js','core');
for(const [k,n] of roots)visit(k,n);
const owner=k=>owners[k]?.size===1?[...owners[k]][0]:owners[k]?.size?'shared':'other';
const modules=Object.keys(min).map(k=>({path:k,group:owner(k),owners:[...owners[k]??[]],src:inputs[k]?.bytes,raw:raw[k]?.bytesInOutput||0,min:min[k].bytesInOutput}));
put('ownership',modules);
// External sourcemap. Attribute each mapped segment to its source up to the next segment on that line.
const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decode(s){
    let shift=0,num=0,a=[];
    for(const char of s){
        const code=alpha.indexOf(char);num+=(code&31)*2**shift;
        if(code&32)shift+=5;
        else{a.push(num&1?-(num>>1):num>>1);num=shift=0;if(a.length===2)break;}
    }
    return a;
}
const parts=[],lines=bundle.split('\n');
let index=0;
function add(key,s){
    if(!s)return;
    if(parts.at(-1)?.key===key)parts.at(-1).s+=s;
    else parts.push({key,s});
}
const mappings=map.mappings.split(';');
for(const [i,line] of lines.entries()){
    let prev=0,key='';
    for(const seg of (mappings[i]||'').split(',')){
        if(!seg)continue;
        const [dx,di]=decode(seg);
        add(key,line.slice(prev,prev+dx));prev+=dx;
        key=di===undefined?'':sources[index+=di];
    }
    add(key,line.slice(prev));if(i<lines.length-1)add('','\n');
}
if(parts.map(p=>p.s).join('')!==bundle)throw Error('map');
const allGz=gz(bundle);
const marginal=filter=>{
    const yes=[],no=[];
    for(const p of parts)(filter(p.key)?yes:no).push(p.s);
    return {...sizes(yes.join('')),delta:allGz-gz(no.join(''))};
};
const groups={};
for(const name of [...names,'shared','core','other']){
    const rows=modules.filter(m=>m.group===name);
    const total=k=>rows.reduce((n,m)=>n+m[k],0);
    groups[name]={files:rows.length,source:total('src'),raw:total('raw'),min:total('min'),mapped:marginal(k=>!!k&&owner(k)===name)};
}
for(const name of ['grid-messages','chart-messages','phosphor-icon-weights','catalog-widget-styles','standard-grammar','index-page-styles','icons.json']){
    groups[name]=marginal(k=>k.includes(name));
}
for(const ns of [['systools','catalog'],['charts','grid','systools','catalog'],['chat','uploads','drawing','audio','grouplets','editors'],names]){
    groups[ns.join('+')]=marginal(k=>ns.includes(owner(k)));
}
put('groups',groups);
const inventory=[];
for(const name of [...names,'typst','barcodes','selection_trial','buttons']){
    const uri=name==='selection_trial'?'experiments/selection-trial':'components/'+name;
    const c=(await import('../../js/src/'+uri+'.js')).default;
    const elements=c.toDocument().elements;
    const components=c.components.map(v=>{
        const el=elements[v.name];
        const entry=standardGrammar.document.elements[v.name];
        const match=modules.filter(m=>m.path.startsWith('src/')&&fs.existsSync('js/'+m.path)&&fs.readFileSync('js/'+m.path,'utf8').includes("'"+v.tag+"'")).map(m=>m.path);
        return {name:v.name,tag:v.tag,descriptor:compact(el),prepared:entry?compact(entry):null,metadata:compact(el._meta??{}),doc:compact(el.doc??null),examples:compact(el._meta?.gramlot_component?.examples??[]),match};
    });
    const base='js/dist/components/'+name+'/';
    const assets=fs.existsSync(base)?fs.readdirSync(base,{recursive:true}).filter(k=>fs.statSync(base+k).isFile()).map(k=>{
        const b=fs.readFileSync(base+k);
        return {k,...sizes(b),hash:createHash('sha256').update(b).digest('hex')};
    }):[];
    const doc=standardGrammar.document,kept=Object.fromEntries(Object.entries(doc.elements).filter(([k])=>!Object.hasOwn(elements,k)));
    const trimmed=compact({...standardGrammar,document:{...doc,elements:kept}});
    inventory.push({name,dependencies:c.dependencies.map(d=>d.name),components,assets,grammar:compact(elements),grammarDelta:compact(standardGrammar).gz-trimmed.gz});
}
put('inventory',inventory);
put('profile',{...sizes(bundle),sha:createHash('sha256').update(bundle).digest('hex'),grammar:compact(standardGrammar),fields:Object.keys(standardGrammar.document),declared:declaredCollections.map(c=>c.name)});
