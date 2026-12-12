/** node scripts/verify_window_tabs_browser.mjs /path/to/playwright/index.mjs [chromium|webkit] */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {densityStyles} from '../js/src/density.js';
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
        const tools = builder.root.floatingPane({id:'tools',title:'Inspector',width:'395px',height:'245px',
            top:'15px',left:'15px',open:true,maximizable:true});
        const tabs = tools.frame.center.tabContainer({id:'pages',height:'100%',selectedPage:'^section'});
        tabs.contentPane({title:'Properties',pageName:'props'}).div('Current selection');
        tabs.contentPane({title:'Style',pageName:'style',closable:true}).div('Text and background');
        builder.root.floatingPane({id:'plain',title:'Catalog',width:'310px',height:'200px',
            top:'15px',left:'450px',open:true}).frame.center.div('Tools');
        builder.root.dialog({id:'sample',title:'Modal',open:'^modal'}).frame.center.div('Profile');
        app.data.setItem('section','props');
        app.src.startSource(builder.toTytx());
    `}
});

// Base uses Radix Gray 4 for the strip, 2 for the panel, 11 and 12 for inactive and selected text.
const base = {
    light:{strip:'#e8e8e8', panel:'#f9f9f9', inactive:'#646464', selected:'#202020'},
    dark:{strip:'#2a2a2a', panel:'#191919', inactive:'#b4b4b4', selected:'#eeeeee'}
};

function luminance(hex) {
    return hex.slice(1).match(/../g).map(pair => parseInt(pair,16) / 255)
        .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
        .reduce((sum,c,i) => sum + c * [.2126,.7152,.0722][i],0);
}

function checkContrast(ink, background, state) {
    const a = luminance(ink), b = luminance(background);
    const ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
    assert.ok(ratio >= 4.5,`${state}: ${ink} on ${background} has contrast ${ratio.toFixed(2)}:1`);
}

const colors = tab => tab.evaluate(el => {
    const shadow = el.getRootNode();
    const strip = getComputedStyle(shadow.querySelector('[role=tablist]')).backgroundColor;
    const panel = getComputedStyle(shadow.querySelector('.panels')).backgroundColor;
    const layer = [getComputedStyle(el).backgroundColor,getComputedStyle(el.parentElement).backgroundColor,strip]
        .find(color => color !== 'rgba(0, 0, 0, 0)');
    // color-mix() and plain tokens can serialize differently. Compare the rendered sRGB channels.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d');
    function hex(color) {
        context.clearRect(0,0,1,1);
        context.fillStyle = color;
        context.fillRect(0,0,1,1);
        const [r,g,b,a] = context.getImageData(0,0,1,1).data;
        if (a !== 255) throw new Error('Expected an opaque tab color, got ' + color);
        return '#' + [r,g,b].map(c => c.toString(16).padStart(2,'0')).join('');
    }
    return {strip:hex(strip),panel:hex(panel),background:hex(layer),ink:hex(getComputedStyle(el).color)};
});

for (const name of engines.length ? engines : ['chromium','webkit']) {
    const browser = await playwright[name].launch({headless:true});
    try {
        const page = await browser.newPage({viewport:{width:840,height:500}});
        await page.route('https://fixture.test/**', route => route.fulfill(route.request().url().endsWith('.js')
            ? {contentType:'text/javascript',body:bundle.outputFiles[0].text}
            : {contentType:'text/html',body:`<!doctype html><meta charset="utf-8"><style>${css}</style>
                <main id="gramlot-root"></main><script type="module" src="/test.js"></script>`}));
        await page.goto('https://fixture.test/');
        const tools = page.locator('#tools');
        const metrics = () => tools.evaluate(w => {
            const container = w.querySelector('#pages');
            const rect = element => element.getBoundingClientRect();
            const buttons = [w.collapseButton,w.maximizeButton,w.closeButton];
            return {height:rect(w.titlebar).height, strip:rect(container.tabStrip).height,
                targets:buttons.map(button => Math.min(rect(button).width,rect(button).height)),
                tabs:[...container.tabStrip.querySelectorAll('[role=tab]')].map(tab => rect(tab).height)};
        });
        const properties = page.getByRole('tab',{name:'Properties'});
        const style = page.getByRole('tab',{name:'Style'});
        for (const mode of ['light','dark']) {
            await page.evaluate(mode => document.documentElement.dataset.theme = mode, mode);
            await page.mouse.move(600,380);
            const desktop = await metrics();
            const plain = await page.locator('#plain').evaluate(w => ({
                height:w.titlebar.getBoundingClientRect().height, hidden:w.maximizeButton.hidden
            }));
            assert.deepEqual(plain,{height:desktop.height,hidden:true});
            assert.ok(desktop.height <= 26 && desktop.targets.every(size => size >= 24));
            const overlay=await page.addStyleTag({content:'/* Density */'});
            for (let density=-4;density<=4;density++) {
                const height=22+density;
                await overlay.evaluate((el,css)=>el.textContent=css,densityStyles[density]);
                const current = await metrics();
                assert.deepEqual(current.tabs,[height,height],name+' '+mode+' '+density+' tabs');
                // Top padding, the tab entry's top border and the strip's bottom border.
                assert.equal(current.strip,height+4+density/2,name+' '+mode+' '+density+' strip');
            }
            await overlay.evaluate(el=>el.remove());
            const normal = await colors(style);
            const selected = await colors(properties);
            const {strip,panel,inactive,selected:active} = base[mode];
            assert.deepEqual(normal,{strip,panel,background:strip,ink:inactive},mode + ' inactive tab');
            assert.deepEqual(selected,{strip,panel,background:panel,ink:active},mode + ' selected tab');
            checkContrast(normal.ink,normal.background,mode + ' inactive');
            checkContrast(selected.ink,selected.background,mode + ' selected');
            await style.hover();
            const hover = await colors(style);
            assert.notEqual(hover.background,normal.background);
            checkContrast(hover.ink,hover.background,mode + ' hover');
            await style.click();
            assert.equal(await style.getAttribute('aria-selected'),'true');
            await page.mouse.move(600,380);
            assert.deepEqual(await colors(style),selected);
            assert.deepEqual(await colors(properties),normal);
            await properties.click();
        }
        await page.evaluate(() => document.documentElement.dataset.gramlotTouch = 'on');
        const touch = await metrics();
        assert.ok([...touch.targets,...touch.tabs].every(size => size >= 44));
        await page.evaluate(() => {document.documentElement.dataset.gramlotTouch = 'off'; app.data.setItem('modal',true);});
        assert.ok(await page.locator('#sample').evaluate(dialog => dialog.titlebar.getBoundingClientRect().height >= 32 && dialog.maximizeButton.hidden));
        console.log('PASS', name, 'floating title commands, Base tab colors and contrast, light and dark, touch targets and modal size');
    } finally { await browser.close(); }
}
