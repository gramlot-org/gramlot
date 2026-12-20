import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot, GramlotBuilder} from './index.js';
import {Bag} from '@genrojs/bag';
import drawing from './components/drawing.js';
import tree from './components/tree.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
const collections = [tree,inputs,layout,drawing];
const app = window.app = new Gramlot({document,transport:false,collections});
const builder = new GramlotBuilder(null,{collections});
for (const name of ['first','second']) {
    const pane = builder.root.div({id:name,datapath:name,width:'400px',height:'240px',overflow:'auto'});
    const svg = pane.svg({width:800,height:480,viewBox:'0 0 800 480',movable:true,
        ...(name === 'first' ? {zoom:'^.zoom',moveOffsets:'^.offsets'} : {})});
    svg.line({moveFrom:'A',moveTo:'B',x1:80,y1:60,x2:140,y2:60,stroke:'blue'});
    svg.path({moveFrom:'B',moveTo:'C',d:'M180 60 C210 60 210 100 240 100',stroke:'red',fill:'none'});
    for (const [moveId,moveParent,x,y] of [['A',null,60,60],['B','A',160,60],['C','B',260,100]]) {
        svg.g({movable:true,moveId,moveParent,transform:'translate('+x+' '+y+')'})
            .rect({x:-20,y:-20,width:40,height:40});
    }
}
builder.root.div({id:'plain',width:'300px',height:'120px',overflow:'auto'})
    .svg({width:600,height:240,movable:true}).circle({cx:60,cy:60,r:12});
for (const id of ['leftCanvas','rightCanvas']) {
    if (id === 'leftCanvas') builder.root.dataSetter({destination_path:'leftCanvas.step',value:10});
    const canvas = builder.root.canvasSvg({id,width:'480px',height:'260px',datapath:id,
        ...(id === 'leftCanvas' ? {gridStep:'^.step'} : {})});
    const svg = canvas.svg({movable:true,width:800,height:400,viewBox:'0 0 400 200',
        ...(id === 'leftCanvas' ? {moveOffsets:'^.offsets',zoom:'^.zoom'} : {})});
    svg.line({moveFrom:'A',moveTo:'B',x1:43,y1:51,x2:124,y2:63,stroke:'blue'});
    svg.g({movable:true,moveId:'A',transform:'translate(43 51)'}).circle({r:10});
    svg.g({movable:true,moveId:'B',moveParent:'A',transform:'translate(124 63)'}).circle({r:10});
}
app.src.startSource(builder.toTytx());
window.reset = () => app.data.setItem('first.offsets',new Bag());
`}});
const browser = await chromium.launch();
try {
    const page = await browser.newPage({hasTouch:true});
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('https://svg.test/**', route => route.fulfill(route.request().url().endsWith('/app.js')
        ? {contentType:'text/javascript',body:bundle.outputFiles[0].text}
        : {contentType:'text/html',body:'<style>body{margin:0}</style><main id="gramlot-root"></main><script type="module" src="/app.js"></script>'}));
    await page.goto('https://svg.test/');
    assert.deepEqual(errors,[]);
    const check = () => assert.deepEqual(errors,[]);
    const groups = (name='first') => page.locator('#'+name+' g').evaluateAll(nodes => nodes.map(n => n.getAttribute('transform')));
    const drag = async (x,y,u,v) => {
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.mouse.move(u,v,{steps:4});
        await page.mouse.up();
        check();
    };
    const original = await groups();
    await page.evaluate(() => {
        window.clicks = 0;
        document.querySelector('#first g').addEventListener('click',() => window.clicks++);
    });
    await drag(60,60,62,60);
    assert.equal(await page.evaluate(() => window.clicks),1);
    await drag(60,60,90,80);
    assert.equal(await page.evaluate(() => window.clicks),1);
    assert.deepEqual(await groups(),['translate(30 20) translate(60 60)',...original.slice(1)]);
    assert.equal(await page.locator('#first line').getAttribute('x1'),'110');
    await page.keyboard.down('Shift');
    await drag(160,60,180,90);
    await page.keyboard.up('Shift');
    assert.equal(await page.locator('#first path').getAttribute('d'),'M200 90 C230 90 230 130 260 130');
    assert.equal(await page.locator('#first line').getAttribute('x2'),'160');
    assert.deepEqual(await groups('second'),original);
    await page.evaluate(() => window.reset());
    assert.deepEqual(await groups(),original);
    await page.evaluate(() => app.data.setItem('first.zoom',200));
    await drag(120,120,160,140);
    assert.equal(await page.evaluate(() => app.data.getItem('first.offsets.A.dx')),20);
    await drag(350,200,250,150);
    assert.deepEqual(await page.evaluate(() => [first.scrollLeft,first.scrollTop]),[100,50]);
    await drag(60,90,100,110);
    assert.equal(await page.evaluate(() => app.data.getItem('first.offsets.A.dx')),40);
    await page.evaluate(() => {
        reset();
        app.data.setItem('first.zoom',100);
        first.scrollTo(0,0);
    });
    const cdp = await page.context().newCDPSession(page);
    const touch = (type,...points) => cdp.send('Input.dispatchTouchEvent',{type:'touch'+type,
        touchPoints:points.map(([x,y],id) => ({x,y,id}))});
    await touch('Start',[60,60]);
    await touch('Move',[100,80]);
    await touch('Cancel');
    assert.deepEqual(await groups(),original);
    await touch('Start',[60,60]);
    await page.waitForTimeout(550);
    await touch('Move',[90,80]);
    await touch('End');
    check();
    assert.equal((await groups())[2],'translate(30 20) translate(260 100)');
    await page.evaluate(() => reset());
    const underPointer = (x,y) => page.locator('#first svg').evaluate((svg,[x,y]) => {
        const point = new DOMPoint(x,y).matrixTransform(svg.getScreenCTM().inverse());
        return [point.x,point.y];
    },[x,y]);
    // Chromium exposes trackpad pinch as a wheel event with Ctrl, Safari as GestureEvent.
    const wheel = (deltaY,ctrlKey=true) => page.locator('#first svg').evaluate((svg,init) =>
        !svg.dispatchEvent(new WheelEvent('wheel',{...init,bubbles:true,cancelable:true})),
        {clientX:150,clientY:80,ctrlKey,deltaY});
    const gesture = (type,scale) => page.locator('#first svg').evaluate((svg,{type,scale}) => {
        const e = new MouseEvent(type,{bubbles:true,cancelable:true,clientX:150,clientY:80});
        Object.defineProperty(e,'scale',{value:scale});
        return !svg.dispatchEvent(e);
    },{type,scale});
    const zoom = () => page.evaluate(() => app.data.getItem('first.zoom'));
    const anchor = await underPointer(150,80);
    assert.equal(await wheel(-10,false),false);
    assert.equal(await wheel(-40),true);
    assert.ok(await zoom() > 100);
    const focus = await underPointer(150,80);
    assert.ok(focus.every((value,i) => Math.abs(value-anchor[i]) < 1));
    await wheel(40);
    assert.ok(Math.abs(await zoom()-100) < 0.01);
    const slowPinch = deltaY => page.locator('#first svg').evaluate((svg,deltaY) => {
        for (let i=0;i<80;i++) svg.dispatchEvent(new WheelEvent('wheel',{
            ctrlKey:true,cancelable:true,clientX:150,clientY:80,deltaY
        }));
    },deltaY);
    await slowPinch(-0.2);
    const slowFocus = await underPointer(150,80);
    assert.ok(slowFocus.every((value,i) => Math.abs(value-anchor[i]) < 1));
    await slowPinch(0.2);
    assert.equal(await zoom(),100);
    assert.equal(await gesture('gesturestart',1),true);
    await gesture('gesturechange',1.5);
    await wheel(-20);
    assert.ok(Math.abs(await zoom()-150) < 0.01);
    await gesture('gesturechange',1);
    await gesture('gestureend',1);
    assert.ok(Math.abs(await zoom()-100) < 0.01);
    await page.evaluate(() => { app.data.setItem('first.zoom',100); first.scrollTo(0,0); });
    await touch('Start',[60,60]);
    await touch('Move',[100,80]);
    await touch('Start',[100,80],[200,80]);
    await touch('Move',[100,80],[300,80]);
    check();
    assert.deepEqual(await groups(),original);
    await page.waitForFunction(() => app.data.getItem('first.zoom') === 200,null,{timeout:2500});
    assert.deepEqual(await underPointer(200,80),anchor);
    assert.equal(await page.evaluate(() => app.data.getItem('first.zoom')),200);
    await touch('Move',[100,80],[200,80]);
    await page.waitForFunction(() => app.data.getItem('first.zoom') === 100,null,{timeout:2500});
    await touch('End');
    assert.equal(await page.evaluate(() => app.data.getItem('first.zoom')),100);
    await page.evaluate(() => {
        reset();
        app.data.setItem('first.zoom',30);
    });
    await drag(192,119,150,95);
    assert.deepEqual(await page.evaluate(() => [first.scrollLeft,first.scrollTop]),[0,0]);
    const small = await page.locator('#first rect').first().boundingBox();
    const cx = small.x + small.width/2, cy = small.y + small.height/2;
    await drag(cx,cy,cx+30,cy+15);
    assert.ok(Math.abs(await page.evaluate(() => app.data.getItem('first.offsets.A.dx'))-100) < 0.01);
    await page.evaluate(() => {
        reset();
        app.data.setItem('first.zoom',100);
    });
    await touch('Start',[60,60]);
    await touch('Move',[100,80]);
    await touch('End');
    assert.deepEqual(await groups(),['translate(40 20) translate(60 60)',...original.slice(1)]);
    await drag(60,300,90,310);
    await drag(90,310,100,320);
    assert.deepEqual(await groups('second'),['translate(40 20) translate(60 60)',...original.slice(1)]);
    const plain = page.locator('#plain svg');
    const box = await plain.boundingBox();
    await drag(box.x+220,box.y+100,box.x+150,box.y+60);
    assert.deepEqual(await page.evaluate(() => [plain.scrollLeft,plain.scrollTop]),[70,40]);
    // Removing only the moving group must discard the preview on its descendants.
    await page.keyboard.down('Shift');
    await page.mouse.move(100,80);
    await page.mouse.down();
    await page.mouse.move(130,100);
    assert.equal((await groups())[2],'translate(30 20) translate(260 100)');
    await page.evaluate(() => {
        const node = app.src.renderer.elements.get(first.querySelector('g')).node;
        node.parentBag.popNode(node.label);
    });
    await page.mouse.up();
    await page.keyboard.up('Shift');
    assert.deepEqual(await groups(),original.slice(1));
    assert.equal(await page.evaluate(() => app.data.getItem('first.offsets.A.dx')),40);
    // A non-unit viewBox and off-grid origins reveal snapping the delta instead of the group.
    await page.evaluate(() => leftCanvas.scrollIntoView());
    const tools = page.locator('#leftCanvas gramlot-menu-line');
    const surface = page.locator('#leftCanvas > svg');
    const viewport = page.locator('#leftCanvas .viewport');
    const background = () => viewport.evaluate(el => getComputedStyle(el).backgroundImage);
    assert.equal(await background(),'none');
    await tools.first().click();
    assert.match(await background(),/linear-gradient/);
    assert.equal(await viewport.evaluate(el => getComputedStyle(el).backgroundSize),'20px 20px');
    // Inspect the painted pixels beyond the SVG and after panning by a non-grid amount.
    const gridPixel = async (x,y) => {
        const png = await viewport.screenshot();
        return page.evaluate(async ({png,x,y}) => {
            const image = await createImageBitmap(new Blob([new Uint8Array(png)],{type:'image/png'}));
            const ctx = new OffscreenCanvas(image.width,image.height).getContext('2d');
            ctx.drawImage(image,0,0);
            return ctx.getImageData(x,y,1,1).data[0];
        },{png:[...png],x,y});
    };
    await page.evaluate(() => app.data.setItem('leftCanvas.zoom',40));
    assert.equal(await viewport.evaluate(el => getComputedStyle(el).backgroundSize),'8px 8px');
    assert.ok((await surface.boundingBox()).width < 400);
    assert.ok(await gridPixel(440,203) < await gridPixel(443,203));
    await page.evaluate(() => app.data.setItem('leftCanvas.zoom',100));
    await viewport.evaluate(el => el.scrollTo(37,23));
    assert.ok(await gridPixel(423,168) < await gridPixel(428,168));
    await viewport.evaluate(el => el.scrollTo(0,0));
    const input = page.locator('#leftCanvas gramlot-horizontal-slider input');
    await input.press('ArrowRight');
    await input.press('Tab');
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.step')),11);
    assert.equal(await viewport.evaluate(el => getComputedStyle(el).backgroundSize),'22px 22px');
    await page.evaluate(() => app.data.setItem('leftCanvas.step',10));
    assert.equal(await input.inputValue(),'10');
    assert.equal(await page.evaluate(() => rightCanvas.snapStep),0);
    assert.equal(await page.locator('#rightCanvas .viewport').evaluate(el => getComputedStyle(el).backgroundImage),'none');
    await tools.nth(1).click();
    await tools.first().click();
    assert.equal(await background(),'none');
    assert.equal(await page.evaluate(() => leftCanvas.snapStep),10);
    await page.evaluate(() => app.data.setItem('leftCanvas.zoom',150));
    const pos = await surface.locator('circle').first().boundingBox();
    const x = pos.x+pos.width/2, y = pos.y+pos.height/2;
    await page.keyboard.down('Shift');
    await drag(x,y,x+44,y+30);
    await page.keyboard.up('Shift');
    assert.deepEqual(await groups('leftCanvas'),[
        'translate(17 9) translate(43 51)','translate(17 9) translate(124 63)']);
    assert.equal(await surface.locator('line').getAttribute('x2'),'141');
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets.A.dx')),17);
    const undo = tools.nth(5).locator('button');
    const redo = tools.nth(6).locator('button');
    const command = async (button,canvas = '#leftCanvas') => {
        // Visibility changes trigger toolbar overflow layout on the next frame.
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (!await button.isVisible())
            await page.locator(canvas+' .toolbar-more').click({timeout:5000});
        await button.click({timeout:3000});
    };
    // The toolbar may place available actions in the overflow menu.
    const history = () => page.locator('#leftCanvas gramlot-menu').evaluate(menu =>
        menu.visibleItems.map(item => item.entryCaption).filter(name => name === 'Undo' || name === 'Redo'));
    assert.deepEqual(await history(),['Undo']);
    const branch = await groups('leftCanvas');
    await command(undo);
    assert.deepEqual(await groups('leftCanvas'),['translate(43 51)','translate(124 63)']);
    assert.equal(await surface.locator('line').getAttribute('x2'),'124');
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets')),null);
    assert.deepEqual(await history(),['Redo']);
    await command(redo);
    assert.deepEqual(await groups('leftCanvas'),branch);
    assert.equal(await surface.locator('line').getAttribute('x2'),'141');
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets.B.dy')),9);
    assert.equal(await page.evaluate(() => rightCanvas.snapStep),0);
    await tools.nth(1).click();
    assert.equal(await page.evaluate(() => leftCanvas.snapStep),0);
    const center = await surface.locator('circle').first().boundingBox();
    await drag(center.x+15,center.y+15,center.x+27,center.y+21);
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets.A.dx')),21);
    await command(undo);
    assert.deepEqual(await groups('leftCanvas'),branch);
    assert.deepEqual(await history(),['Undo','Redo']);
    await drag(center.x+15,center.y+15,center.x+33,center.y+21);
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets.A.dx')),23);
    assert.deepEqual(await history(),['Undo']);
    await command(undo);
    await command(undo);
    assert.deepEqual(await history(),['Redo']);
    await command(redo);
    await command(redo);
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets.A.dx')),23);
    const label = page.locator('#leftCanvas gramlot-menu');
    const scroll = () => surface.evaluate(svg => {
        const view = svg.assignedSlot.parentElement;
        return [view.scrollLeft,view.scrollTop];
    });
    assert.match(await label.innerText(),/150%/);
    await tools.first().click();
    await tools.nth(1).click();
    await tools.nth(4).click();
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.zoom')),187.5);
    assert.match(await label.innerText(),/187.5%/);
    const beforeReset = await scroll();
    assert.ok(beforeReset[0] > 0);
    await command(undo);
    assert.deepEqual(await scroll(),beforeReset);
    assert.deepEqual(await history(),['Undo','Redo']);
    await command(tools.nth(7).locator('button'));
    assert.deepEqual(await history(),[]);
    assert.deepEqual(await groups('leftCanvas'),['translate(43 51)','translate(124 63)']);
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.offsets')),null);
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.zoom')),187.5);
    assert.deepEqual(await scroll(),beforeReset);
    assert.match(await background(),/linear-gradient/);
    assert.equal(await page.evaluate(() => leftCanvas.snapStep),10);
    await tools.nth(3).click();
    assert.equal(await page.evaluate(() => app.data.getItem('leftCanvas.zoom')),150);
    // The toolbar must also control the private state of an unbound canvas.
    const right = page.locator('#rightCanvas > svg');
    const otherTools = page.locator('#rightCanvas gramlot-menu-line');
    const spot = await right.locator('circle').first().boundingBox();
    await drag(spot.x+20,spot.y+20,spot.x+44,spot.y+28);
    assert.equal((await groups('rightCanvas'))[0],'translate(12 4) translate(43 51)');
    const privateStep = page.locator('#rightCanvas gramlot-horizontal-slider input');
    await privateStep.press('End');
    await privateStep.press('Tab');
    await otherTools.nth(1).click();
    assert.equal(await page.evaluate(() => rightCanvas.snapStep),100);
    await otherTools.nth(4).click();
    assert.equal(await page.evaluate(() => rightCanvas.snapStep),100);
    await command(otherTools.nth(5).locator('button'),'#rightCanvas');
    assert.equal((await groups('rightCanvas'))[0],'translate(43 51)');
    assert.deepEqual(await history(),[]);
    await command(otherTools.nth(6).locator('button'),'#rightCanvas');
    assert.equal((await groups('rightCanvas'))[0],'translate(12 4) translate(43 51)');
    await command(otherTools.nth(7).locator('button'),'#rightCanvas');
    assert.equal((await groups('rightCanvas'))[0],'translate(43 51)');
    assert.equal(await right.evaluate(svg => svg.style.zoom),'1.25');
    assert.match(await label.innerText(),/150%/);
    await page.evaluate(() => window.scrollTo(0,0));
    await page.mouse.move(100,320);
    await page.mouse.down();
    await page.mouse.move(140,310);
    await page.evaluate(() => app.src.source.popNode('main'));
    await page.mouse.up();
    assert.equal(await page.locator('svg').count(),0);
    check();
    console.log('SVG mouse, touch, pinch, zoom, pan, reset, isolation and disposal passed');
} finally {
    await browser.close();
}
