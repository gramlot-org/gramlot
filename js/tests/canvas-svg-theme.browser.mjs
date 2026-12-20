import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const theme = fileURLToPath(new URL('../themes/gramlot-base/theme.css',import.meta.url));
const bundle = await build({bundle:true,write:false,format:'esm',loader:{'.css':'text'},stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot,GramlotBuilder} from './index.js';
import tree from './components/tree.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
import drawing from './components/drawing.js';
const collections = [tree,inputs,layout,drawing];
const app = new Gramlot({document,transport:false,collections});
const builder = new GramlotBuilder(null,{collections});
const panel = builder.root.div({width:'640px'});
const canvas = panel.canvasSvg({width:'100%',height:'350px'});
const svg = canvas.svg({movable:true,width:600,height:280,viewBox:'0 0 600 280'});
svg.g({movable:true,moveId:'A',transform:'translate(260 80)'}).circle({r:18});
panel.div({width:'300px'}).svg({id:'ordinary',width:600,height:100});
app.src.startSource(builder.toTytx());
`}});

for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(5000);
        await page.route('https://svg.test/**',route => route.fulfill({
            contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
        await page.goto('https://svg.test/');
        await page.addStyleTag({path:theme});
        await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
        assert.deepEqual(errors,[]);
        const svg = page.locator('gramlot-canvas-svg > svg');
        const view = page.locator('gramlot-canvas-svg .viewport');
        const tools = page.locator('gramlot-menu-line');
        const width = async locator => (await locator.boundingBox()).width;
        const scroll = () => view.evaluate(el => el.scrollLeft);
        const drag = async (x,y,dx,dy) => {
            await page.mouse.move(x,y);
            await page.mouse.down();
            await page.mouse.move(x+dx,y+dy,{steps:4});
            await page.mouse.up();
        };
        assert.equal(await width(page.locator('#ordinary')),300);
        assert.equal(await width(svg),600);
        const slider = page.locator('gramlot-horizontal-slider');
        assert.deepEqual(await slider.evaluate(el => [el.parameters.thin,el.parameters.live,el.parameters.showValue]),
            [true,true,true]);
        const input = slider.locator('input');
        await input.press('ArrowRight');
        await input.press('Tab');
        assert.equal(await page.locator('gramlot-menu').innerText().then(text => text.split(/\s+/)[0]),'11');
        await input.press('ArrowLeft');
        assert.ok(await tools.nth(5).isHidden() && await tools.nth(6).isHidden());
        await tools.first().click();
        await tools.nth(1).click();
        await tools.nth(4).click();
        const dimensions = await view.evaluate(el => [el.clientWidth,el.scrollWidth]);
        console.log(engine.name(), '125%',await width(svg),dimensions);
        assert.equal(await width(svg),750);
        assert.equal(dimensions[1],750);
        const before = await scroll();
        const box = await view.boundingBox();
        await drag(box.x+400,box.y+160,-30,0);
        assert.equal(await scroll(),before+30);
        assert.equal(await view.evaluate(el => getComputedStyle(el).backgroundSize),'12.5px 12.5px');
        const dot = await svg.locator('circle').boundingBox();
        await drag(dot.x+dot.width/2,dot.y+dot.height/2,36,23);
        const group = svg.locator('g');
        assert.equal(await group.getAttribute('transform'),'translate(30 20) translate(260 80)');
        const undo = tools.nth(5).locator('button');
        const redo = tools.nth(6).locator('button');
        assert.equal(await undo.getAttribute('aria-label'),'Undo');
        assert.equal(await redo.getAttribute('aria-label'),'Redo');
        assert.ok(await undo.isVisible() && await redo.isHidden());
        await undo.click();
        assert.equal(await group.getAttribute('transform'),'translate(260 80)');
        assert.ok(await undo.isHidden() && await redo.isVisible());
        await redo.click();
        assert.equal(await group.getAttribute('transform'),'translate(30 20) translate(260 80)');
        assert.ok(await undo.isVisible() && await redo.isHidden());
        await tools.nth(7).click();
        assert.ok(await undo.isHidden() && await redo.isHidden());
        assert.equal(await group.getAttribute('transform'),'translate(260 80)');
        assert.equal(await scroll(),before+30);
        assert.equal(await width(svg),750);
        await tools.nth(3).click();
        await tools.nth(3).click();
        assert.equal(await width(svg),480);
        assert.equal(await scroll(),0);
        assert.equal(await view.evaluate(el => getComputedStyle(el).backgroundSize),'8px 8px');
        assert.match(await view.evaluate(el => getComputedStyle(el).backgroundImage),/linear-gradient/);
        assert.equal(await width(page.locator('#ordinary')),300);
        assert.deepEqual(errors,[]);
    } finally { await browser.close(); }
}
