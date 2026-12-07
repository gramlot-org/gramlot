/** Exercise the built Gramlot runtime, local uPlot library and real Data bindings. */
import {chromium,webkit} from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const repo=new URL('../../../',import.meta.url);
const library=new URL('src/gramlot/collections/charts/assets/libraries/',repo);
for(const engine of [chromium,webkit]) {
    const browser=await engine.launch();
    try {
        const page=await browser.newPage();
        page.setDefaultTimeout(6000);
        const errors=[];
        page.on('pageerror',error=>errors.push(error.message));
        await page.route('http://chart.test/**',async route=>{
            const name=new URL(route.request().url()).pathname.slice(1);
            if(!name)return route.fulfill({contentType:'text/html',body:`<script type="importmap">
                {"imports":{"@gramlot/libraries/uplot":"/uplot.js","@gramlot/libraries/uplotStyle":"/uplotStyle.js"}}
                </script><main id="gramlot-root"></main>`});
            const file=name==='core.js'?new URL('js/dist/gramlot.js',repo):new URL(name,library);
            await route.fulfill({contentType:'text/javascript',body:await readFile(file)});
        });
        await page.goto('http://chart.test/');
        await page.evaluate(async()=>{
            const {Gramlot,GramlotBuilder,Bag,bundledCollections:collections}=await import('/core.js');
            const app=new Gramlot({document,transport:false,collections});
            const builder=new GramlotBuilder(null,{collections});
            window.app=app;
            app.data.setItem('samples',Array(16).fill(.75));
            app.data.setItem('styles.level',new Bag({axis:'left',color:'#ff0000'}));
            builder.root.chartView({id:'harmonics',engine:'uplot',chartType:'bar',rowMode:'samples',
                sampleStart:1,sampleStep:1,sampleMin:0,sampleMax:1,captionField:'n',valueFields:'level',
                storepath:'samples',seriesOptions:'^styles',legend:false,axes:false,width:'480px',height:'200px'});
            app.data.setItem('shared',new Bag({syncKey:'harmonics',focusProximity:10}));
            for(const id of ['one','two'])builder.root.chartView({id,engine:'uplot',chartType:'line',rowMode:'samples',
                sampleStart:1,sampleStep:1,sampleMin:0,sampleMax:1,captionField:'n',valueFields:'level',
                storepath:'samples',seriesOptions:'^styles',engineOptions:'^shared',axes:false,width:'480px',height:'120px'});
            const rows=new Bag();
            for(let i=0;i<16;i++)rows.setItem('r'+i,new Bag({name:'A'+i,x:i+1,z:i+.5,a:i===8?null:i+1,b:i+3}));
            app.data.setItem('rows',rows);
            app.data.setItem('group.a',new Bag({axis:'left',color:'#ff0000'}));
            app.data.setItem('group.b',new Bag({axis:'left',color:'#0000ff'}));
            builder.root.chartBar({id:'grouped',engine:'uplot',rowMode:'values',captionField:'name',measures:'a,b',
                storepath:'rows',seriesOptions:'^group',axes:false,legend:false,width:'480px',height:'120px'});
            app.data.setItem('config',new Bag({engine:'uplot',chartType:'bar',captionField:'name'}));
            builder.root.chartPane({id:'pane',storepath:'rows',configpath:'config',rowMode:'values',height:'340px'});
            app.src.startSource(builder.toTytx());
        });
        const canvas=page.locator('#harmonics canvas');
        const bitmap=element=>{
            const {width,height}=element;
            const pixels=element.getContext('2d').getImageData(0,0,width,height).data;
            const runs=[];
            let previous=false,count=0;
            for(let x=0;x<width;x++) {
                let ink=false;
                for(let y=0;y<height;y++)if(pixels[(y*width+x)*4+3]){ink=true;count++;}
                if(ink&&!previous)runs.push(0);
                if(ink)runs[runs.length-1]++;
                previous=ink;
            }
            return {runs,count};
        };
        const original=await canvas.elementHandle();
        const before=await original.evaluate(bitmap);
        assert.deepEqual(before.runs,Array(16).fill(18));
        assert.equal(before.count,16*18*150);
        for(const level of [.25,0]) {
            await page.evaluate(level=>window.app.data.setItem('samples',Array(16).fill(level)),level);
            await page.waitForFunction(level=>{
                const canvas=document.getElementById('harmonics').shadowRoot.querySelector('canvas');
                const ctx=canvas.getContext('2d');
                return !ctx.getImageData(12,100,1,1).data[3]&&!!ctx.getImageData(12,199,1,1).data[3]===!!level;
            },level);
            assert.equal(await original.evaluate(node=>node.isConnected),true);
            assert.equal((await original.evaluate(bitmap)).count,16*18*200*level);
        }
        const over=await page.locator('#one .u-over').boundingBox();
        await page.mouse.move(over.x+over.width*.6,over.y+20);
        await page.waitForFunction(()=>document.getElementById('two').shadowRoot.querySelector('.u-value').textContent.trim()==='10');
        // Each category occupies 30 px. Its two bars occupy 9 px each, with
        // 6 px of outer space. A missing first measure leaves its own slot empty.
        const colours=await page.locator('#grouped canvas').evaluate(node=>{
            const ctx=node.getContext('2d');
            return [0,6,14,15,23,24,246,255,456,465,474].map(x=>[...ctx.getImageData(x,119,1,1).data]);
        });
        const red=[255,0,0,255],blue=[0,0,255,255],blank=[0,0,0,0];
        assert.deepEqual(colours,[blank,red,red,blue,blue,blank,blank,blue,red,blue,blank]);
        const pane=page.locator('#pane-view');
        await pane.locator('canvas').waitFor();
        assert.equal(await page.evaluate(()=>app.data.getItem('config.seriesOptions.a.selected')),true);
        await page.locator('#pane').getByRole('button',{name:'Chart settings'}).click();
        const advanced=page.locator('#pane details').filter({hasText:'uPlot options'});
        await advanced.locator('summary').click();
        const zone=advanced.locator('gramlot-textbox input').first();
        await zone.fill('bad/zone');
        await zone.press('Tab');
        await pane.getByRole('alert').waitFor();
        assert.match(await pane.getByRole('alert').textContent(),/zone/i);
        await page.evaluate(()=>{
            const config=app.data.getItem('config');
            config.setItem('engineOptions.timeZone','Europe/Rome');
            config.setItem('captionField','x');
            config.setItem('seriesOptions.a.path','stepped');
            config.setItem('seriesOptions.b.path','spline');
            config.setItem('engineOptions.xFields.b','z');
            config.setItem('chartType','scatter');
        });
        await pane.locator('canvas').waitFor();
        for(const type of ['scatter','line','area']) {
            const old=await pane.locator('canvas').elementHandle();
            await page.evaluate(type=>app.data.setItem('config.chartType',type),type);
            if(type!=='scatter')await old.waitForElementState('hidden');
            await pane.locator('canvas').waitFor();
            assert.ok(await pane.locator('canvas').evaluate(node=>{
                const {width,height}=node;
                const pixels=node.getContext('2d').getImageData(0,0,width,height).data;
                return pixels.some((v,i)=>i%4===2&&v>160&&v>pixels[i-2]+50);
            }),type);
        }
        await page.evaluate(()=>{
            const config=app.data.getItem('config');
            config.setItem('chartType','line');
            config.popNode('engineOptions.xFields');
            config.setItem('seriesOptions.x.selected',false);
            config.setItem('seriesOptions.z.selected',false);
            config.setItem('seriesOptions.a.path','linear');
            config.setItem('seriesOptions.b.path','linear');
            config.setItem('engineOptions.bands.range.upper','b');
            config.setItem('engineOptions.bands.range.lower','a');
            config.setItem('engineOptions.bands.range.fill','#ff00ff');
        });
        await page.waitForFunction(()=>{
            const canvas=document.getElementById('pane-view').shadowRoot.querySelector('canvas');
            const px=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
            return px.some((v,i)=>i%4===0&&v===255&&px[i+1]===0&&px[i+2]===255);
        });
        await page.evaluate(()=>app.dispose());
        assert.deepEqual(errors,[]);
        console.log(engine.name()+': bars, gaps, fixed bounds, updates, cursor sync, independent series and bands passed');
    } finally { await browser.close(); }
}
