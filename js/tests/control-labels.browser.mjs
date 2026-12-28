/** #390: UI language controls built-in captions, independently of number formatting. */
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/', import.meta.url)),
    contents:`
import {Bag, Gramlot, GramlotBuilder} from './index.js';
import {Page} from './server/page-base.js';
import layout from './components/layout.js';
import inputs from './components/inputs.js';
import grid from './components/grid.js';
const collections = [layout, inputs, grid];
const app = new Gramlot({document, transport:false, collections, locale:'it-IT', sourceLanguage:'en'});
const b = new GramlotBuilder(null, {collections, page:new Page()});
b.root.passwordbox({id:'secret', value:'^password', reveal:true});
app.data.setItem('rows', new Bag());
for (const searchOn of [true,'Custom:city+country']) {
    const frame = b.root.frameGrid({storepath:'rows', rowMode:'attributes', searchOn, height:'160px'});
    const struct = frame.grid.struct();
    struct.column({field:'city', name:'City'});
    struct.column({field:'country', name:'Country'});
}
app.src.startSource(b.toTytx());`
}});

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        for (const [lang, all, show, hide] of [['it','Tutte le colonne','Mostra password','Nascondi password'],
                                               ['en','All columns','Show password','Hide password']]) {
            const page = await browser.newPage();
            page.setDefaultTimeout(5000);
            const errors = [];
            page.on('pageerror', error => {errors.push(error.message); console.error(error.message);});
            await page.route('https://controls.test/**', route => route.fulfill({
                contentType:'text/html', body:'<!doctype html><main id="gramlot-root"></main>'}));
            await page.goto('https://controls.test/?lang=' + lang);
            await page.addScriptTag({type:'module', content:bundle.outputFiles[0].text});
            const boxes = page.locator('gramlot-search-box');
            // The search host attaches before its label menu has received the Grid columns.
            await page.waitForFunction(() => {
                const controls = [...document.querySelectorAll('gramlot-search-box')];
                return controls.length === 2 && controls.every(box => box.box?.labelbox?.menu?.menu?.items?.length);
            });
            assert.deepEqual(await boxes.evaluateAll(nodes => nodes.map(box =>
                box.box.labelbox.menu.menu.items.map(item => item.parameters.caption))),
                [[all,'City','Country'],['Custom']]);
            const button = page.locator('#secret button.reveal');
            for (const [label, pressed] of [[show,'false'],[hide,'true'],[show,'false']]) {
                assert.equal(await button.getAttribute('aria-label'), label);
                assert.equal(await button.getAttribute('title'), label);
                assert.equal(await button.getAttribute('aria-pressed'), pressed);
                await button.click();
            }
            assert.deepEqual(errors, []);
            console.log(engine.name(), lang, 'control labels passed');
            await page.close();
        }
    } finally { await browser.close(); }
}
