/** Run from the repository root with the project Python environment active. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {chromium, webkit} from '../js/node_modules/playwright/index.mjs';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';

const wire = execFileSync('python', ['tests/test_options_pane.py'], {encoding:'utf8'}).trim();
const shell = execFileSync('python', ['tests/test_options_pane.py', 'shell'], {encoding:'utf8'}).trim();
const bundle = await build({plugins:[absentPackagePlugin, libraryPlugin], stdin:{resolveDir:process.cwd(),
    contents:`import {Gramlot, IndexLogic} from './js/src/index.js';
    import inputs from './js/src/components/inputs.js';
    import tree from './js/src/components/tree.js';
    import layout from './js/src/components/layout.js';
    window.app = new Gramlot({document, transport:false, collections:[inputs,tree,layout]});
    app.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
    app.src.startSource(window.source);`},
    bundle:true, write:false, format:'esm', platform:'browser', target:'es2022'});
for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage({viewport:{width:1100,height:800}});
        page.setDefaultTimeout(4000);
        const errors = [];
        page.on('pageerror', e => { errors.push(e.message); console.error(e.stack); });
        await page.route('https://options.test/', route => route.fulfill({contentType:'text/html',
            body:'<!doctype html><main id="gramlot-root"></main>'}));
        async function render(source) {
            await page.goto('https://options.test/');
            await page.evaluate(value => window.source = value, source);
            await page.addStyleTag({path:'themes/gramlot-base/theme.css'});
            await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
        }
        await render(wire);
        const panes = page.locator('.gramlot-options-pane');
        const first = panes.first(), second = panes.last();
        const draft = first.locator('input').first();
        await draft.waitFor();
        assert.equal(await panes.count(), 2);
        for (const [width,scheme] of [[1100,'light'], [360,'dark']]) {
            await page.setViewportSize({width,height:800});
            await page.emulateMedia({colorScheme:scheme});
            const nav = await first.locator('nav').boundingBox();
            const stack = await first.locator('gramlot-stack-container').boundingBox();
            assert.ok(width > 500 ? nav.x + nav.width <= stack.x : nav.y + nav.height <= stack.y);
            assert.ok(stack.x + stack.width <= width && stack.height > 100);
            assert.equal(await first.getByRole('navigation', {name:'one'}).count(), 1);
            assert.equal(await first.getByRole('region', {name:'General'}).count(), 1);
            assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), scheme);
            await draft.fill(scheme);
            const selected = first.locator('[role=treeitem][aria-selected=true]');
            assert.equal(await selected.getAttribute('data-path'), 'general');
            await selected.focus();
            await page.keyboard.press('ArrowDown');
            assert.ok(await first.locator('[role=treeitem]:focus-visible').count());
            await page.keyboard.press('ArrowRight');
            await page.keyboard.press('ArrowRight');
            await page.keyboard.press('Enter');
            await first.getByText('Proxy host', {exact:true}).waitFor();
            assert.equal(await selected.getAttribute('data-path'), 'connections.proxy');
            assert.equal(await second.locator('[aria-selected=true][role=treeitem]').getAttribute('data-path'), 'general');
            assert.equal(await second.locator('input').first().inputValue(), '');
            await first.getByText('General',{exact:true}).click();
            await draft.waitFor();
            assert.equal(await draft.inputValue(),scheme);
        }
        await page.setViewportSize({width:1100,height:800});
        await render(shell);
        const settings = page.getByRole('menuitemcheckbox', {name:'Settings'});
        const details = page.getByRole('menuitemcheckbox', {name:'Details'});
        await settings.waitFor();
        assert.ok((await settings.boundingBox()).x < (await details.boundingBox()).x);
        await settings.click();
        await page.getByText('Appearance', {exact:true}).first().click();
        await page.locator('#index-theme').waitFor();
        const navigation = page.getByRole('navigation', {name:'Settings'});
        const editor = page.getByRole('region', {name:'Appearance'});
        assert.ok((await navigation.boundingBox()).x < (await editor.boundingBox()).x);
        await page.setViewportSize({width:360,height:800});
        await page.waitForFunction(() => document.querySelector('.gramlot-options-pane').clientWidth < 360);
        assert.ok((await navigation.boundingBox()).y < (await editor.boundingBox()).y);
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'passed');
    } finally { await browser.close(); }
}
