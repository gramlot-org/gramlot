/** Real cascade of disabled toolbar icons (#426): `node js/tests/menu-disabled-icon.browser.mjs`. */
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const script = (await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/', import.meta.url)),
    contents:`
import {Gramlot, GramlotBuilder} from './index.js';
import layout from './components/layout.js';
const collections = [layout];
const artwork = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="red"/></svg>');
window.app = new Gramlot({document, transport:false, collections});
window.app.data.setItem('locked', true);
const builder = new GramlotBuilder(null, {collections});
const bar = builder.root.menu({presentation:'bar', id:'bar'});
bar.menuline({id:'caption', caption:'Remove', disabled:true});
bar.menuline({id:'icon', icon:'save', tooltip:'Remove', disabled:'^locked'});
bar.menuline({id:'enabled', icon:'save', tooltip:'Add'});
bar.menuline({id:'checked', icon:'save', tooltip:'Pinned', checked:true});
bar.menuline({id:'artwork', icon:artwork, tooltip:'Brand', disabled:'^locked'});
bar.menuline({id:'artwork-enabled', icon:artwork, tooltip:'Brand'});
window.app.src.startSource(builder.toTytx());`}})).outputFiles[0].text;

const styles = `:root{--gramlot-ink:rgb(217,217,217);--gramlot-color-text:rgb(217,217,217);
    --gramlot-comp-toolbar-selected-color:rgb(1,2,3);--gramlot-sys-state-disabled-state-layer-opacity:.4}`;

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({viewport:{width:1280, height:800}});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.setDefaultTimeout(4000);
        await page.route('https://menu.test/**', route => route.fulfill({
            contentType:'text/html', body:'<!doctype html><main id="gramlot-root"></main>'}));
        await page.goto('https://menu.test/');
        await page.addStyleTag({content:styles});
        await page.addScriptTag({type:'module', content:script});
        await page.locator('#icon button.toolbar-button.icon-only').waitFor();

        const paint = id => page.evaluate(id => {
            const {control, icon} = document.getElementById(id);
            const image = icon.querySelector('img'), tint = image?.nextElementSibling;
            return {
                iconOnly:control.matches('.toolbar-button.icon-only'),
                color:getComputedStyle(control).color,
                tint:tint && getComputedStyle(tint).backgroundColor,
                tintOpacity:tint && getComputedStyle(tint).opacity,
                imageOpacity:image && getComputedStyle(image).opacity
            };
        }, id);

        const caption = await paint('caption'), enabled = await paint('enabled');
        const disabled = await paint('icon');
        assert.ok(disabled.iconOnly && enabled.iconOnly && !caption.iconOnly);
        assert.equal(enabled.color, 'rgb(217, 217, 217)');
        assert.notEqual(disabled.color, enabled.color);
        assert.equal(disabled.color, caption.color, 'a disabled icon matches a disabled caption');
        assert.equal(disabled.tint, caption.color, 'the registry icon follows the text color');
        assert.equal(disabled.tintOpacity, '1', 'the registry icon is not dimmed twice');
        assert.equal((await paint('checked')).color, 'rgb(1, 2, 3)', 'a checked icon keeps its selected color');

        assert.equal((await paint('artwork')).imageOpacity, '0.4');
        assert.equal((await paint('artwork-enabled')).imageOpacity, '1');

        // The state follows its binding in both directions.
        await page.evaluate(() => window.app.data.setItem('locked', false));
        assert.equal((await paint('icon')).color, enabled.color);
        assert.equal((await paint('artwork')).imageOpacity, '1');
        await page.evaluate(() => window.app.data.setItem('locked', true));
        assert.equal((await paint('icon')).color, caption.color);
        assert.equal((await paint('artwork')).imageOpacity, '0.4');
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'passed');
    } finally { await browser.close(); }
}
