/** A frame can navigate away without a new Gramlot session taking its place. */
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/', import.meta.url)),
    contents:`
import {Gramlot, GramlotBuilder} from './index.js';
const app = window.app = new Gramlot({document, transport:false});
const b = new GramlotBuilder();
if (window === window.parent) {
    b.root.iframe({id:'tool', src:'/editor', lazy:false});
    b.root.dataController({func:'gramlot_hosted.host', _onStart:true, iframe:'tool', path:'editor',
        commands:'save', preferences:'wrap'});
    b.root.div({id:'settings', hidden:'^editor.accepted:=!{}'});
} else {
    app.data.setItem('wrap', true);
    b.root.dataController({func:'gramlot_hosted.offer', _onStart:true, accepted_path:'hosted',
        commands:{save:{action:'editor.save'}}, preferences:{wrap:'wrap'}});
    b.root.div({id:'local', hidden:'^hosted'});
}
app.src.startSource(b.toTytx());`
}});
for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', e => { errors.push(e.message); console.error(e.message); });
        page.setDefaultTimeout(5000);
        await page.route('https://host.test/**', route => {
            if (route.request().url().endsWith('/app.js')) return route.fulfill({
                contentType:'text/javascript', body:bundle.outputFiles[0].text});
            return route.fulfill({contentType:'text/html', body:'<!doctype html><main id="gramlot-root"></main>' +
                (route.request().url().endsWith('/plain') ? '' : '<script type="module" src="/app.js"></script>')});
        });
        await page.goto('https://host.test/');
        const connected = () => page.waitForFunction(() => window.app?.data.getItem('editor.accepted') &&
            document.querySelector('#tool').contentDocument?.querySelector('#local')?.hidden);
        await connected();
        for (const target of ['about:blank','/plain']) {
            await page.locator('#tool').evaluate((frame, url) => { frame.src = url; }, target);
            await page.waitForFunction(() => window.app.data.getItem('editor.accepted') === false);
            assert.deepEqual(await page.evaluate(() => [document.querySelector('#settings').hidden,
                app.data.getItem('editor.commands.save.hidden'), app.data.getItem('editor.preferences.wrap')]),
                [true,true,null]);
            await page.locator('#tool').evaluate(frame => { frame.src = '/editor'; });
            await connected();
        }
        assert.deepEqual(errors, []);
        console.log(engine.name(), 'detached and reconnected');
    } finally { await browser.close(); }
}
