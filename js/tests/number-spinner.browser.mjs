import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Bag,Gramlot,GramlotBuilder} from './index.js';
import inputs from './components/inputs.js';
import buttons from './components/buttons.js';
const collections = [inputs,buttons];
const app = new Gramlot({document,transport:false,collections,locale:'it-IT'});
const builder = new GramlotBuilder(null,{collections});
app.data.setItem('order',new Bag({price:1}));
const form = builder.root.div({form:true,datapath:'order'});
form.numberTextBox({lbl:'Price',value:'^.price',spinner:true,step:0.25});
const bar = builder.root.menu({presentation:'bar',datapath:'view'});
bar.numberTextBox({id:'zoom',width:'90px',value:'^.zoom',spinner:true,step:5,min:0,max:200});
app.src.startSource(builder.toTytx());
window.app = app;`}});

for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(4000);
        await page.route('https://spinner.test/**',route=>route.fulfill({
            contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
        await page.goto('https://spinner.test/');
        await page.addStyleTag({path:fileURLToPath(new URL('../themes/gramlot-base/theme.css',import.meta.url))});
        await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
        assert.deepEqual(errors,[]);
        const price = page.getByRole('spinbutton',{name:'Price'});
        const zoom = page.locator('#zoom input');
        for (const mode of ['light','dark']) {
            await page.evaluate(mode=>document.documentElement.dataset.theme=mode,mode);
            await price.fill('1.000,25');
            await page.getByRole('button',{name:'Increase'}).first().click();
            assert.equal(await price.inputValue(),'1000,5');
            assert.ok(await price.evaluate(input=>input.matches(':focus')));
            await price.press('ArrowDown');
            assert.equal(await page.evaluate(()=>window.app.data.getItem('order.price')),1000.25);
            await price.fill('1.2');
            await page.getByRole('button',{name:'Decrease'}).first().click();
            assert.equal(await price.inputValue(),'1.2');
            assert.equal(await page.evaluate(()=>window.app.data.getItem('order.price')),1000.25);
            await price.press('Escape');
            await zoom.fill('100');
            await page.locator('#zoom button').last().click();
            assert.equal(await zoom.inputValue(),'95');
            assert.ok(await zoom.evaluate(input=>input.matches(':focus')));
            await zoom.press('ArrowUp');
            assert.equal(await page.evaluate(()=>window.app.data.getItem('view.zoom')),100);
            const box = await zoom.boundingBox();
            for (const button of await page.locator('#zoom button').all()) {
                const b = await button.boundingBox();
                assert.ok(b.height>0 && b.width>0 && b.x>=box.x && b.x+b.width<=box.x+box.width);
            }
        }
        assert.deepEqual(errors,[]);
        console.log(engine.name(), 'light and dark passed');
    } finally { await browser.close(); }
}
