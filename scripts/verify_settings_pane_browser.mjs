/** Compare the Python and JavaScript frame compositions using the same real browser interactions. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {chromium, webkit} from '../js/node_modules/playwright/index.mjs';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';
import {Bag, GramlotBuilder, IndexPage, MultiFramePage} from '../js/src/index.js';
import inputs from '../js/src/components/inputs.js';
import tree from '../js/src/components/tree.js';
import layout from '../js/src/components/layout.js';

class Plain extends IndexPage { static navigation = new Bag(); }
class Custom extends MultiFramePage {
    static menubar = '*,settings';
    settings(options) {
        options.section('network', 'Network').p('Network preferences');
        options.section('network.proxy', 'Proxy', {
            tools:bar => bar.menuline({caption:'Clear proxy', action:"this.SET('.proxy', '')"})
        }).textbox({value:'^.proxy'});
    }
}
const sources = {
    Python: JSON.parse(execFileSync('python', ['tests/test_settings_pane.py'], {encoding:'utf8'})),
    JavaScript: [new Plain(), new Custom()].map(page => {
        const builder = new GramlotBuilder(null, {page, collections:[layout,tree,inputs]});
        page.main(builder.root);
        return builder.toTytx();
    })
};
const runtime = await build({plugins:[absentPackagePlugin,libraryPlugin], bundle:true, write:false,
    format:'esm', platform:'browser', target:'es2022', stdin:{resolveDir:process.cwd(), contents:`
        import {Gramlot, IndexLogic} from './js/src/index.js';
        import inputs from './js/src/components/inputs.js';
        import tree from './js/src/components/tree.js';
        import layout from './js/src/components/layout.js';
        window.gramlot = new Gramlot({document, transport:false, collections:[inputs,tree,layout]});
        gramlot.src.logicRegistry.register(IndexLogic, {group:null, resource:'/index_aux.js'});
        ${readFileSync('src/gramlot/page/multi_frame_page.js', 'utf8')}
        gramlot.src.startSource(window.source);
    `}});
for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        for (const [language, [plain, custom]] of Object.entries(sources)) {
            const page = await browser.newPage({viewport:{width:1100,height:800}});
            const errors = [];
            page.setDefaultTimeout(6000);
            page.on('pageerror', e => {errors.push(e.message); console.error(e.message);});
            await page.route('https://settings.test/', route => route.fulfill({contentType:'text/html',
                body:'<!doctype html><main id="gramlot-root"></main>'}));
            const nav = page.getByRole('navigation', {name:'Settings'});
            const appearance = page.getByRole('region', {name:'Theme'});
            async function open(wire, shell) {
                await page.goto('https://settings.test/');
                await page.evaluate(source => window.source = source, wire);
                await page.addStyleTag({path:'themes/gramlot-base/theme.css'});
                await page.addScriptTag({type:'module', content:runtime.outputFiles[0].text});
                const gear = page.locator('#' + shell + '-settings-button button');
                await gear.click();
                await nav.waitFor();
                assert.equal(await page.locator('.gramlot-options-pane').count(), 1);
                assert.equal(await nav.getByText('Appearance', {exact:true}).count(), 1);
                return gear;
            }
            const checkBars = async (title, reset, narrow = false) => {
                const editor = page.getByRole('region', {name:title, exact:true});
                const left = nav.locator('.gramlot-options-toolbar');
                const right = editor.locator('.gramlot-options-toolbar');
                await right.locator('.gramlot-options-title').waitFor();
                assert.equal(await right.locator('.gramlot-options-title').textContent(), title);
                assert.equal(await page.locator('.gramlot-options-pane .gramlot-options-toolbar:visible').count(), 2);
                const [l,r,body] = await Promise.all([left.boundingBox(), right.boundingBox(),
                    editor.locator('.gramlot-options-body').boundingBox()]);
                assert.equal(l.height, r.height);
                assert.equal(r.y + r.height, body.y);
                const content = await editor.locator('.gramlot-settings-editor').boundingBox();
                assert.equal(content.y - body.y, 8);
                if (narrow) assert.ok(l.y < r.y);
                else assert.equal(l.y, r.y);
                assert.equal(await page.getByRole('button', {name:/^Reset (style|widgets)$/}).count(), reset ? 1 : 0);
                if (reset) {
                    const action = right.getByRole('button', {name:reset});
                    await action.waitFor();
                    const box = await action.boundingBox();
                    assert.ok(box.y >= r.y && box.y + box.height <= r.y + r.height);
                    assert.equal(await action.getAttribute('title'), reset);
                    assert.equal(await action.locator('.menu-caption').isVisible(), false);
                    const icon = action.locator('img');
                    await action.locator('.icon').waitFor();
                    assert.ok(await icon.evaluate(async img => {
                        await img.decode();
                        return img.naturalWidth > 0;
                    }));
                }
            };
            await open(plain, 'index');
            await appearance.waitFor();
            const paths = ['appearance','appearance.theme','appearance.style','appearance.widgets'];
            assert.deepEqual(await nav.locator('[role=treeitem]').evaluateAll(rows => rows.map(row => row.dataset.path)), paths);
            assert.equal(await page.locator('.gramlot-options-pane gramlot-tab-container').count(), 0);
            await checkBars('Theme');
            const search = nav.getByRole('searchbox', {name:'Search'});
            await search.fill('widg');
            await nav.getByRole('treeitem', {name:'Theme'}).waitFor({state:'hidden'});
            await nav.getByRole('treeitem', {name:'Widgets'}).waitFor();
            assert.ok(await appearance.isVisible());
            await search.press('Escape');
            await nav.getByRole('treeitem', {name:'Theme'}).waitFor();
            const group = nav.locator('[data-path=appearance]');
            await group.press('Enter');
            assert.equal(await group.getAttribute('aria-expanded'), 'false');
            assert.ok(await appearance.isVisible());
            await group.press('Enter');
            await nav.getByRole('treeitem', {name:'Widgets'}).click();
            await checkBars('Widgets', 'Reset widgets');
            await page.setViewportSize({width:390,height:800});
            await page.waitForFunction(() => document.querySelector('.gramlot-options-pane').clientWidth < 390);
            await checkBars('Widgets', 'Reset widgets', true);
            await nav.getByRole('treeitem', {name:'Theme'}).click();
            const scheme = appearance.locator('#index-theme');
            await scheme.locator('input').fill('Dark');
            await scheme.getByRole('option', {name:'Dark',exact:true}).click();
            await page.locator('html[data-theme=dark]').waitFor();
            await page.setViewportSize({width:1280,height:800});
            const gear = await open(custom, 'multiframe');
            await page.locator('html[data-theme=dark]').waitFor();
            assert.deepEqual(await nav.locator('[role=treeitem]').evaluateAll(rows => rows.map(row => row.dataset.path)),
                ['network','network.proxy','tabs',...paths]);
            const network = nav.locator('[data-path=network]');
            await network.focus();
            for (const key of ['ArrowRight','ArrowRight','Enter']) await page.keyboard.press(key);
            const draft = page.getByRole('region', {name:'Proxy'}).locator('input');
            await draft.fill('temporary');
            const clear = page.getByRole('button', {name:'Clear proxy'});
            await clear.click();
            assert.equal(await draft.inputValue(), '');
            await draft.fill('proxy.example.org');
            await nav.getByText('Tabs', {exact:true}).click();
            await page.locator('#multiframe-showTabs').click();
            await nav.getByText('Appearance', {exact:true}).click();
            await nav.getByRole('treeitem', {name:'Style'}).click();
            await checkBars('Style', 'Reset style');
            assert.equal(await clear.count(), 0);
            await gear.click();
            await nav.waitFor({state:'hidden'});
            await gear.click();
            await nav.getByRole('treeitem', {name:'Style',selected:true}).waitFor();
            await nav.getByText('Proxy', {exact:true}).click();
            assert.equal(await draft.inputValue(), 'proxy.example.org');
            assert.equal(await page.evaluate(() => gramlot.data.getItem('multiframe.showTabs')), false);
            assert.deepEqual(errors, []);
            await page.close();
            console.log(engine.name(), language, 'passed');
        }
    } finally { await browser.close(); }
}
