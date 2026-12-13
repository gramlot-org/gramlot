/** node scripts/verify_tab_bar_touch_browser.mjs /path/to/playwright/index.mjs [chromium|webkit] */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';

const [entry, ...engines] = process.argv.slice(2);
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const css = await readFile(new URL('../themes/gramlot-base/theme.css', import.meta.url), 'utf8');
const bundle = await build({
    plugins:[absentPackagePlugin, libraryPlugin], bundle:true, write:false, platform:'browser', format:'esm',
    stdin:{resolveDir:root, contents:`
        import {Gramlot, GramlotBuilder} from './js/src/index.js';
        import layout from './js/src/components/layout.js';
        const collections = [layout];
        const builder = new GramlotBuilder(null,{collections});
        window.app = new Gramlot({document,transport:false,collections});
        for (const closable of [false, true]) {
            const tabs = builder.root.tabContainer({id:closable ? 'documents' : 'sections', tabMode:'tabBar', width:'324px', height:'70px'});
            for (const title of ['Alpha','Beta','Gamma','Delta','Epsilon']) {
                tabs.contentPane({pageName:title, title, closable}).p(title);
            }
        }
        const notices = builder.root.tabContainer({id:'notices',tabMode:'tabBar',height:'70px'});
        const actions = builder.root.framePane({height:'70px'}).top.menu({presentation:'bar'});
        app.commands.registerGroup('document').register('save',{label:'Save',icon:'save',publish:'save'});
        for (const [title,color] of [['Light','#ffffff'],['Dark','#000000'],['Default',null]]) {
            const badge = {badge:3, ...(color ? {badge_color:color} : {})};
            notices.contentPane({title,pageName:title,...badge}).p(title);
            actions.menuline('document:save',{id:'save'+title,...badge});
        }
        app.src.startSource(builder.toTytx());
    `}
});

for (const name of engines.length ? engines : ['chromium','webkit']) {
    const browser = await playwright[name].launch({headless:true});
    try {
        const page = await browser.newPage({viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce'});
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.route('https://fixture.test/**', route => route.fulfill(route.request().url().endsWith('.js')
            ? {contentType:'text/javascript',body:bundle.outputFiles[0].text}
            : {contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><style>${css}</style>
                <main id="gramlot-root"></main><script type="module" src="/test.js"></script>`}));
        await page.goto('https://fixture.test/');
        for (const [id, count] of [['sections',3], ['documents',2]]) {
            const strip = page.locator('#' + id + ' gramlot-tab-bar');
            await strip.getByRole('button',{name:'More tabs'}).waitFor();
            const visible = strip.getByRole('tab');
            assert.equal(await visible.count(), count, id);
            for (const tab of await visible.all()) {
                const caption = tab.locator('.caption');
                assert.ok(await caption.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth), id + ' visible caption');
                assert.ok((await tab.boundingBox()).height >= 44, id + ' touch target');
            }
            if (id === 'documents') {
                const close = strip.getByRole('button',{name:'Close Alpha'});
                const bounds = await close.boundingBox();
                assert.ok(bounds.width >= 44 && bounds.height >= 44);
                assert.ok((await visible.first().locator('.caption').boundingBox()).x >= bounds.x + bounds.width);
            }
        }
        for (const [title,ink] of [['Light','rgb(0, 0, 0)'],['Dark','rgb(255, 255, 255)'],['Default','rgb(255, 255, 255)']]) {
            const badge = page.locator('#notices').getByRole('tab',{name:title+' 3'}).locator('.badge');
            const icon = page.locator('#save'+title+' .icon[data-badge]').first();
            for (const [element,pseudo] of [[badge,null],[icon,'::after']]) {
                const values = await element.evaluate((el,pseudo) => {
                    const style = getComputedStyle(el,pseudo);
                    return [style.color,style.minWidth,style.lineHeight,style.fontSize];
                },pseudo);
                assert.deepEqual(values,[ink,'16px','16px','11px'],title+' badge colors and metrics');
            }
        }
        const documents = page.locator('#documents gramlot-tab-bar');
        const duration = () => documents.evaluate(el => getComputedStyle(el).transitionDuration);
        assert.equal(await duration(),'0s');
        await documents.getByRole('button',{name:'Close Alpha'}).click();
        await documents.locator('.closing').waitFor({state:'detached'});
        await page.emulateMedia({reducedMotion:'no-preference'});
        await page.addStyleTag({content:':root { --md-sys-motion-duration-short4: 350ms; }'});
        assert.ok((await duration()).split(',').every(value => value.trim() === '0.35s'));
        await documents.getByRole('button',{name:'Close Beta'}).click();
        await documents.locator('.closing').waitFor({state:'attached'});
        await documents.locator('.closing').waitFor({state:'detached'});
        assert.deepEqual(errors, []);
        console.log('PASS', name, 'touch tab captions, overflow, 44px close targets, badges and reduced motion');
    } finally { await browser.close(); }
}
