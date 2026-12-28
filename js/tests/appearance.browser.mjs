import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const theme = fileURLToPath(new URL('../../themes/gramlot-base/theme.css',import.meta.url));
const bundle = await build({bundle:true,write:false,format:'esm',loader:{'.css':'text'},stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot,GramlotBuilder,FramePage,SettingsPane} from './index.js';
import tree from './components/tree.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
const collections = [tree,inputs,layout];
class App extends FramePage { static datapath = 'app'; static settingsId = 'app'; }
const app = new Gramlot({document,transport:false,collections});
const builder = new GramlotBuilder(null,{collections});
new SettingsPane(builder.root,{page:new App()});
app.src.startSource(builder.toTytx());
app.dom.mountIndexTheme('app');
window.app = app;
`}});

for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(5000);
        await page.route('https://appearance.test/**',route => route.fulfill({
            contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
        await page.goto('https://appearance.test/');
        await page.addStyleTag({path:theme});
        await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
        assert.deepEqual(errors,[]);

        const slider = page.locator('#app-brightness input');
        await slider.waitFor();
        const color = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        const scheme = mode => page.evaluate(mode => window.app.data.setItem('app.theme',mode),mode);
        await page.emulateMedia({colorScheme:'light'});
        assert.equal(await color(),'rgb(245, 245, 245)');
        await page.emulateMedia({colorScheme:'dark'});
        assert.equal(await color(),'rgb(20, 20, 20)');
        const tint = page.locator('#app-tint input');
        await tint.fill('#ff8000');
        assert.equal(await color(),'rgb(30, 20, 10)');
        await scheme('light');
        assert.equal(await color(),'rgb(250, 245, 240)');
        for (const mode of ['light','dark']) {
            await scheme(mode);
            await slider.press('Home');
            let previous = -1;
            for (let step = -4; step <= 4; step++) {
                if (step > -4) await slider.press('ArrowRight');
                const [r,g,b] = (await color()).match(/\d+/g).map(Number);
                assert.ok(r > g && g > b, mode + ' keeps the orange tint at ' + step);
                assert.ok(g > previous, mode + ' gets lighter at ' + step);
                previous = g;
            }
        }
        await page.reload();
        await page.addStyleTag({path:theme});
        await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
        await slider.waitFor();
        assert.equal(await slider.inputValue(),'4');
        assert.equal(await tint.inputValue(),'#ff8000');
        await page.evaluate(() => window.app.data.setItem('app.style.name','Portolano'));
        assert.equal(await page.evaluate(() => window.app.data.getItem('app.style.locked.palette')),true);
        const primary = () => page.evaluate(() =>
            getComputedStyle(document.body).getPropertyValue('--gramlot-color-primary').trim());
        const brand = await primary();
        assert.ok(brand);
        assert.equal(await color(),'rgb(54, 36, 18)');
        for (let i=0;i<4;i++) await slider.press('ArrowLeft');
        assert.equal(await color(),'rgb(30, 20, 10)');
        await tint.fill('#cccccc');
        assert.equal(await color(),'rgb(20, 20, 20)');
        assert.equal(await primary(),brand);
        await slider.press('End');
        assert.equal(await color(),'rgb(36, 36, 36)');
        assert.deepEqual(errors,[]);
        console.log(engine.name(),'passed');
    } finally { await browser.close(); }
}
