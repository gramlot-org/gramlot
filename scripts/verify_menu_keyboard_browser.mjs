/** Regression for #219. Use actual Tab navigation into and out of the slotted toolbar commands. */
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';
import {mountMenus} from '../js/tests/contrast/menus.mjs';
import {inspectMenuStyles} from '../js/tests/contrast/styles.mjs';

const [entry, ...engines] = process.argv.slice(2);
const playwright = await import(pathToFileURL(entry));
const root = new URL('../', import.meta.url);
const bundle = await build({
    plugins:[absentPackagePlugin, libraryPlugin], bundle:true, write:false, platform:'browser', format:'esm',
    stdin:{resolveDir:fileURLToPath(root), contents:`
        export {Gramlot, GramlotBuilder} from './js/src/index.js';
        export {applyFocusRing} from './js/src/focus-ring.js';
        import layout from './js/src/components/layout.js';
        export const bundledCollections = [layout];
    `}
});

async function verify(page, mode, neutral) {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('https://fixture.test/**', route => {
        const path = new URL(route.request().url()).pathname;
        if (path === '/gramlot.js') return route.fulfill({contentType:'text/javascript', body:bundle.outputFiles[0].text});
        if (path === '/') return route.fulfill({contentType:'text/html',body:`<!doctype html><html data-theme="${mode}">
            <link rel="stylesheet" href="/themes/gramlot-base/theme.css">
            ${neutral ? '<link rel="stylesheet" href="/themes/appearances/tonal.css"><link rel="stylesheet" href="/themes/palettes/neutral.css">' : ''}
            <main id="gramlot-root"></main></html>`});
        return route.fulfill({path:fileURLToPath(new URL(path.slice(1),root))});
    });
    await page.goto('https://fixture.test/');
    await mountMenus(page, 'gramlot-base');
    await page.mouse.move(0, page.viewportSize().height - 1);
    const key = name => page.keyboard.press(name);
    const button = id => page.locator('#' + id + ' button#control').first();
    const expectFocus = async id => assert.ok(await button(id).evaluate(el => el.matches(':focus-visible')), id);
    const ring = focusRing => page.evaluate(async focusRing => {
        const {applyFocusRing} = await import('/gramlot.js');
        applyFocusRing(document.documentElement, {focusRing, 'outline.style':'dotted', 'outline.width':3,
            'outline.offset':-4, 'outline.color':'#a82263'});
    },focusRing);
    async function selected(id, arrow) {
        const item = button(id);
        const idle = await item.evaluate(el => getComputedStyle(el).backgroundColor);
        await key(arrow);
        await expectFocus(id);
        assert.equal(await item.getAttribute('aria-checked'),'true');
        assert.notEqual(await item.evaluate(el => getComputedStyle(el).backgroundColor),idle,id + ' focus state layer');
        for (const [preset,style] of [['none','none'],['standard','solid'],['thin','solid'],['dashed','dashed'],['custom','dotted']]) {
            await ring(preset);
            await expectFocus(id);
            const outline = await item.evaluate(el => {
                const s = getComputedStyle(el);
                return [s.outlineStyle,s.outlineWidth,s.outlineOffset,s.outlineColor,s.color];
            });
            assert.equal(outline[0],style,id + ' ' + preset);
            if (preset === 'custom') assert.deepEqual(outline.slice(1,4),['3px','-4px','rgb(168, 34, 99)']);
            else if (preset !== 'none') {
                assert.equal(outline[3],outline[4],id + ' outline uses the selected foreground');
                const paint = (await inspectMenuStyles(page)).find(item => item.selector === '#' + id + ' button#control' && item.part === 'outline');
                assert.notEqual(paint.foreground,paint.background,id + ' outline disappeared');
            }
        }
        await ring('none');
    }
    await key('Tab');
    await expectFocus('bar-save');
    await selected('bar-checked','ArrowRight');
    await key('Tab');
    await expectFocus('rail-save');
    await selected('rail-checked','ArrowDown');
    await key('Shift+Tab');
    await expectFocus('bar-checked');
    await key('ArrowRight');
    await expectFocus('bar-more');
    await key('Enter');
    await button('bar-popup-save').waitFor();
    await expectFocus('bar-popup-save');
    await selected('bar-popup-checked','ArrowDown');
    await key('Escape');
    await expectFocus('bar-more');
    assert.deepEqual(errors,[]);
}

for (const name of engines.length ? engines : ['chromium','webkit']) {
    const browser = await playwright[name].launch();
    try {
        for (const mode of ['light','dark']) for (const neutral of [false,true]) {
            const page = await browser.newPage();
            page.setDefaultTimeout(5000);
            await verify(page,mode,neutral);
            await page.close();
        }
        console.log('PASS', name, 'keyboard entry, roving focus, checked menu focus and all focus preferences in light and dark');
    } finally { await browser.close(); }
}
