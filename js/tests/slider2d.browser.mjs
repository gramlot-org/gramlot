import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

// Native range thumbs must stay invisible even when shared disabled styles apply.
const bundle = await build({
    bundle:true, write:false, format:'esm', loader:{'.css':'text'},
    stdin:{resolveDir:fileURLToPath(new URL('../src/', import.meta.url)), contents:`
        import {Gramlot, GramlotBuilder} from './index.js';
        import inputs from './components/inputs.js';
        const app = new Gramlot({document, transport:false, collections:[inputs]});
        const builder = new GramlotBuilder(null, {collections:[inputs]});
        const pane = builder.root.div({datapath:'form'});
        pane.slider2d({point:'^.point', disabled:'^.locked'});
        pane.slider2d({point:'^.stick', variant:'joystick', disabled:'^.locked'});
        app.src.startSource(builder.toTytx());
        window.app = app;
    `}
});
for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({colorScheme:'dark'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('https://slider.test/**', route => route.fulfill({
            contentType:'text/html', body:'<main id="gramlot-root"></main>'}));
        await page.goto('https://slider.test/');
        await page.addScriptTag({type:'module', content:bundle.outputFiles[0].text});
        const axes = page.locator('gramlot-slider2d input[type=range]');
        await axes.first().waitFor({state:'attached', timeout:5000});
        for (const disabled of [false, true, false]) {
            await page.evaluate(value => { window.app.data.setItem('form.locked', value); }, disabled);
            const states = await axes.evaluateAll(nodes => nodes.map(node =>
                [node.disabled, getComputedStyle(node).opacity]));
            assert.deepEqual(states, Array(4).fill([disabled, '0']), engine.name());
        }
        assert.deepEqual(errors, []);
    } finally {
        await browser.close();
    }
}
