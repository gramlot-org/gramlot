/** Native field tree, frame and named Logic handler with a real drag gesture. */
import {chromium,webkit} from 'playwright';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const script=(await build({bundle:true,format:'esm',write:false,loader:{'.css':'text'},stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),contents:`
import {Gramlot,GramlotBuilder,Bag} from './index.js';
import {Page} from './server/page-base.js';
import grid from './components/grid.js';
import tree from './components/tree.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
const collections=[grid,tree,inputs,layout];
const app=new Gramlot({document,transport:false,collections,locale:'en-US'});
grid.registerCommands(app);
class Invoice extends Page {
 fieldsTree(parent,{table,datapath,treeAttributes}){
   const context=parent.div({datapath});
   const store=new Bag();
   store.setItem('state',null,{fieldpath:'state',node_kind:'column',dtype:'T',caption:'Province',fullcaption:'Invoice.Province',fieldcellattr:{name:'Province',dtype:'T'}});
   context.dataSetter({destination_path:'.store',value:store});
   return context.tree({storepath:'.store',labelAttribute:'caption',...treeAttributes});
 }
}
class Actions {
 column(node,{treeNode,fieldcellattr,column,shiftKey}){node.SET('.received',[treeNode.nodeTag,column,String(shiftKey),fieldcellattr?.name??'none'].join('/'));}
}
app.src.logicRegistry.register(Actions,{group:'invoice',resource:'test:invoice'});
const builder=new GramlotBuilder(null,{page:new Invoice(),collections});
const rows=new Bag();
rows.setItem('inv',null,{total:999});
builder.root.dataSetter({destination_path:'model.rows',value:rows});
const frame=builder.root.frameGrid({datapath:'model',rowMode:'attributes',storepath:'.rows',table:'billing.invoice',configurable:true,onDroppedColumn:'invoice.column',height:'500px'});
frame.grid.struct().column({field:'total',name:'Total',dtype:'N',totalize:true});
builder.root.span('^model.received');
app.src.startSource(builder.toTytx());`}})).outputFiles[0].text;

for (const engine of [chromium,webkit]) {
    const b=await engine.launch();
    try{
        const p=await b.newPage({hasTouch:engine===chromium});p.setDefaultTimeout(8000);
        const errors=[];p.on('pageerror',e=>errors.push(e.message));
        await p.route('https://drag.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
        await p.goto('https://drag.test/');
        await p.addStyleTag({path:fileURLToPath(new URL('../../themes/gramlot-base/theme.css',import.meta.url))});
        await p.addScriptTag({type:'module',content:script});
        await p.getByRole('button').first().click();
        const source=p.getByText('Province',{exact:true}), target=p.getByRole('columnheader',{name:'Total',exact:true});
        if (engine===chromium) {
            const client=await p.context().newCDPSession(p);
            const send=(type,x,y)=>client.send('Input.dispatchTouchEvent',{
                type,touchPoints:type==='touchEnd' ? [] : [{x,y,id:1}]
            });
            await source.waitFor();
            const from=await source.boundingBox(), to=await target.boundingBox();
            const x=from.x+from.width/2, y=from.y+from.height/2;
            const result=p.getByText('tree/total/false/none',{exact:true});
            // A swipe must not place a field. A held drag uses the same drop handler as a mouse.
            for (const hold of [false,true]) {
                await send('touchStart',x,y);
                if (hold) await p.waitForTimeout(650);
                for (let i=1;i<=26;i++) {
                    await send('touchMove',x+(to.x+20-x)*i/26,y+(to.y+12-y)*i/26);
                }
                await send('touchEnd');
                if (hold) await result.waitFor();
                else { await p.waitForTimeout(500); assert.equal(await result.count(),0); }
            }
        }
        for(const shift of [true,false]){
            // The modifier belongs to the drop. Start dragging before pressing Shift.
            await source.hover();await p.mouse.down();await target.hover();
            if(shift)await p.keyboard.down('Shift');
            await target.hover();await p.mouse.up();
            if(shift)await p.keyboard.up('Shift');
            await p.getByText(shift?'tree/total/true/Province':'tree/total/false/none',{exact:true}).waitFor();
        }
        assert.deepEqual(errors,[]);
        console.log(engine.name(),'native tree drop with and without Shift passed');
    }finally{await b.close()}
}
