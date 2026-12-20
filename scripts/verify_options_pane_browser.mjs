/** Run from the repository root with the project Python environment active. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {chromium, webkit} from '../js/node_modules/playwright/index.mjs';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';

const wire = execFileSync('python', ['tests/test_options_pane.py'], {encoding:'utf8'}).trim();
const toolbar = execFileSync('python', ['tests/test_options_pane.py', 'toolbar'], {encoding:'utf8'}).trim();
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
        assert.equal(await panes.locator('.gramlot-options-toolbar').count(), 0);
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
            const divider = first.getByRole('separator');
            const colors = await first.locator('nav,gramlot-stack-container').evaluateAll(
                nodes => nodes.map(node => getComputedStyle(node).backgroundColor));
            assert.notEqual(colors[0], colors[1]);
            if (width > 500) {
                const other = await second.locator('nav').boundingBox();
                const box = await divider.boundingBox();
                const x = box.x + box.width / 2, y = box.y + box.height / 2;
                await page.mouse.move(x, y);
                await page.mouse.down();
                await page.mouse.move(x + 50, y, {steps:5});
                await page.mouse.up();
                const resized = (await first.locator('nav').boundingBox()).width;
                assert.ok(resized > nav.width + 40);
                await divider.press('ArrowLeft');
                assert.ok((await first.locator('nav').boundingBox()).width < resized);
                assert.equal((await second.locator('nav').boundingBox()).width, other.width);
            } else assert.equal(await divider.count(), 0);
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
        await render(toolbar);
        const search = first.getByRole('searchbox');
        await first.getByRole('region', {name:'General'}).locator('input').fill('my draft');
        await first.getByRole('separator').press('Home');
        await search.fill('proxy');
        await first.getByRole('treeitem', {name:'General'}).waitFor({state:'hidden'});
        assert.ok(await second.getByRole('treeitem', {name:'General'}).isVisible());
        assert.equal(await second.getByRole('searchbox').inputValue(), '');
        await first.getByRole('treeitem', {name:'Proxy'}).click();
        await first.getByRole('button', {name:'Clear search'}).click();
        await first.getByRole('treeitem', {name:'General'}).click();
        assert.equal(await first.getByRole('region', {name:'General'}).locator('input').inputValue(), 'my draft');
        await render(shell);
        const settings = page.getByRole('menuitemcheckbox', {name:'Settings'});
        const details = page.getByRole('menuitemcheckbox', {name:'Details'});
        const panel = page.getByText('Open Settings to edit the display name.', {exact:true});
        const prefs = page.getByRole('navigation', {name:'Settings'});
        for (const [step, width] of [1280, 390, 1280].entries()) {
            await page.setViewportSize({width, height:800});
            await settings.waitFor();
            await details.waitFor();
            const [gear, opener] = await Promise.all([settings.boundingBox(), details.boundingBox()]);
            assert.ok(gear.x + gear.width <= opener.x && opener.x + opener.width <= width);
            assert.equal(await page.getByRole('menuitemcheckbox').count(), 2);
            await settings.locator('button').press('Enter');
            await prefs.waitFor();
            assert.equal(await panel.isVisible(), false);
            if (step === 0) {
                const general = page.getByRole('region', {name:'General'});
                assert.ok((await prefs.boundingBox()).x < (await general.boundingBox()).x);
            }
            await settings.click();
            await prefs.waitFor({state:'hidden'});
            await details.click();
            await panel.waitFor();
            await settings.click();
            await prefs.waitFor();
            assert.ok(await panel.isVisible());
            await settings.locator('button').press('Enter');
            await prefs.waitFor({state:'hidden'});
            assert.ok(await panel.isVisible());
            await details.click();
            await panel.waitFor({state:'hidden'});
        }
        await settings.click();
        // Floating windows retain their last fitted size. Expand the actual pane
        // before testing the wide layout after a narrow viewport.
        const resize = await page.getByRole('button', {name:'Resize window'}).boundingBox();
        await page.mouse.move(resize.x + resize.width / 2, resize.y + resize.height / 2);
        await page.mouse.down();
        await page.mouse.move(resize.x + 300, resize.y + resize.height / 2, {steps:5});
        await page.mouse.up();
        await page.getByText('Appearance', {exact:true}).first().click();
        await page.getByRole('navigation', {name:'Settings'}).getByRole('treeitem', {name:'Theme'}).click();
        await page.locator('#index-theme').waitFor();
        const navigation = page.getByRole('navigation', {name:'Settings'});
        const editor = page.getByRole('region', {name:'Theme'});
        assert.ok((await navigation.boundingBox()).x < (await editor.boundingBox()).x);
        await page.setViewportSize({width:360,height:800});
        await page.waitForFunction(() => document.querySelector('.gramlot-options-pane').clientWidth < 360);
        assert.ok((await navigation.boundingBox()).y < (await editor.boundingBox()).y);
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'passed');
    } finally { await browser.close(); }
}
