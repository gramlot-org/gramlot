/** Real keyboard, layout and color checks of the two documented examples: `node js/tests/navigation-list.browser.mjs`. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const examples = fileURLToPath(new URL('../../docs/public/examples/navigation/', import.meta.url));
const wire = name => execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
import json, sys
from importlib.resources import files
from runpy import run_path
from gramlot import GramlotBuilder
Page = run_path(sys.argv[1])["Page"]
b = GramlotBuilder(page=Page(), collections=[json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
                                             for name in ("layout", "inputs")])
Page().main(b.root)
print(b.to_tytx())
`, examples + name], {encoding:'utf8'}).trim();

const bundle = async name => (await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/', import.meta.url)),
    contents:`
import {Gramlot} from './index.js';
import layout from './components/layout.js';
import inputs from './components/inputs.js';
window.app = new Gramlot({document, transport:false, collections:[layout, inputs]});
window.app.src.startSource(${JSON.stringify(wire(name))});`}})).outputFiles[0].text;
const launcher = await bundle('tool_launcher.py'), settings = await bundle('settings_chooser.py');
const theme = fileURLToPath(new URL('../../themes/gramlot-base/theme.css', import.meta.url));

for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        for (const [width, colorScheme] of [[1280, 'light'], [320, 'dark']]) {
            const errors = [];
            const open = async script => {
                const page = await browser.newPage({viewport:{width, height:800}, colorScheme});
                page.on('pageerror', error => errors.push(error.message));
                page.setDefaultTimeout(4000);
                await page.route('https://list.test/**', route => route.fulfill({
                    contentType:'text/html', body:'<!doctype html><main id="gramlot-root"></main>'}));
                await page.goto('https://list.test/');
                await page.addStyleTag({path:theme});
                await page.addScriptTag({type:'module', content:script});
                await page.locator('gramlot-navigation-list button').first().waitFor();
                return page;
            };
            const read = (page, path) => page.evaluate(path => window.app.data.getItem(path), path);

            const page = await open(launcher);
            const rows = page.locator('gramlot-navigation-list button');
            assert.equal(await rows.count(), 3);
            for (const key of ['Enter', 'Space']) {
                const before = await read(page, 'launcher.count');
                await rows.nth(1).focus();
                await page.keyboard.press(key);
                assert.equal(await read(page, 'launcher.count'), before + 1, key);
            }
            // A second `down` of a pressed key is a repeated keydown.
            const before = await read(page, 'launcher.count');
            for (let n = 0; n < 4; n++) await page.keyboard.down('Enter');
            await page.keyboard.up('Enter');
            assert.equal(await read(page, 'launcher.count'), before + 1, 'held Enter');
            await rows.first().click();
            assert.equal(await read(page, 'launcher.opened'), 'Page editor');

            const geometry = await page.evaluate(() => {
                const list = document.querySelector('gramlot-navigation-list');
                const box = node => node.getBoundingClientRect();
                const last = list.shadowRoot.querySelector('li:last-child'), row = last.querySelector('button');
                return {host:box(list).width, row:box(row).width, scroll:document.documentElement.scrollWidth,
                    separator:parseFloat(getComputedStyle(last, '::before').insetInlineStart),
                    text:box(last.querySelector('.text')).left - box(last).left,
                    tile:box(last.querySelector('.tile')).right <= box(last.querySelector('.text')).left,
                    chevron:box(last.querySelector('.chevron')).left >= box(last.querySelector('.text')).right,
                    tint:getComputedStyle(last.querySelector('.tile')).backgroundColor};
            });
            assert.equal(geometry.row, geometry.host, 'the row fills the list');
            assert.ok(geometry.scroll <= width, 'long text wraps');
            assert.ok(Math.abs(geometry.separator - geometry.text) < 1, 'the separator starts at the text');
            assert.ok(geometry.tile && geometry.chevron);
            assert.notEqual(geometry.tint, 'rgba(0, 0, 0, 0)');
            await page.close();

            const chooser = await open(settings);
            await chooser.locator('gramlot-navigation-list button').nth(2).click();
            assert.equal(await read(chooser, 'settings.section'), 'about');
            await chooser.getByText('The settings of this example stay in the page.').waitFor();
            assert.equal(await chooser.locator('gramlot-navigation-list button[aria-current=true]').count(), 1);
            await chooser.close();
            assert.deepEqual(errors, []);
            console.log(engine.name(), width, colorScheme, 'passed');
        }
    } finally { await browser.close(); }
}
