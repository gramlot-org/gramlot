/** Real browser check of PageTheme delivery to owned frames over HTTP and file URLs.
 * A file: page and its frames have an opaque origin. Some engines give location.origin as 'file://',
 * but MessageEvent.origin and parsed file URLs give 'null'. The owned frame must get the theme in both cases.
 * Over HTTP, a frame of another origin must not get the theme. No examples/host package dependency. */
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {mkdtemp, writeFile, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const [playwrightEntry, ...engines] = process.argv.slice(2);
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_theme_frames_browser.mjs PLAYWRIGHT_ENTRY [ENGINE …]');
const playwright = await import(pathToFileURL(playwrightEntry));
const root = fileURLToPath(new URL('..', import.meta.url));
const bundle = await build({plugins: [absentPackagePlugin, libraryPlugin], define: {'import.meta.url': 'document.baseURI'},
    entryPoints: [root + '/js/src/index.js'], bundle: true, format: 'iife', globalName: 'G', write: false, logLevel: 'silent'});
const dir = await mkdtemp('/tmp/gramlot-theme-frames-browser-');
const base = await readFile(root + '/themes/gramlot-base/theme.css', 'utf8');
const html = code => `<!doctype html><html><head><meta charset="utf-8"><style>${base}</style></head><body><main id="root"></main><script>`
    + bundle.outputFiles[0].text.replaceAll('</script', '<\\/script') + '\n' + code + '</script></body></html>';
const child = `const b=new G.GramlotBuilder(); b.root.input({id:'before'}); b.root.button('Child',{id:'probe'}); window.app=new G.Gramlot({rootId:'root',transport:false}); app.src.startSource(b.toTytx());`;
await writeFile(dir + '/child.html', html(child));
// The foreign frame address is set by the test: over HTTP it is the same file on another origin.
const parent = `const collections=G.bundledCollections;
const b=new G.GramlotBuilder(null,{collections}); const shell=b.root.div({datapath:'project'});
class Project extends G.FramePage { static datapath = 'project'; }
new G.SettingsPane(shell, {page:new Project()});
// Keep a dedicated icon sample even when the Settings actions are text-only.
shell.menu({presentation:'bar',aria_label:'Icon sample'}).menuline({caption:'Home',icon:'home'});
shell.iframe({id:'owned',src:'child.html'}); shell.iframe({id:'foreign',src:new URLSearchParams(location.search).get('foreign') || 'about:blank'});
window.app=new G.Gramlot({rootId:'root',transport:false,collections}); app.src.startSource(b.toTytx()); app.dom.mountIndexTheme('project');`;
await writeFile(dir + '/index.html', html(parent));
const server = createServer(async (req, res) => {
    try {
        res.setHeader('Content-Type', 'text/html');
        res.end(await readFile(dir + new URL(req.url, 'http://host').pathname));
    } catch { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const choose = async (page, field, caption) => {
    const host = page.locator('#frame-' + field);
    await host.locator('button.choice-toggle').click();
    await host.getByRole('option', {name:caption, exact:true}).click();
};
async function checkDensity(page, frame, density, height) {
    assert.equal(await page.evaluate(() => app.data.getItem('project.density')), density);
    assert.equal(await page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue('--gramlot-field-height').trim()),height);
    await frame.waitForFunction(value =>
        getComputedStyle(document.documentElement).getPropertyValue('--gramlot-field-height').trim() === value,
        height, {timeout:5000});
}
async function checkRing(page, frame, engine, mode, outline) {
    assert.equal(await page.evaluate(() => app.data.getItem('project.focusRing')), mode);
    const enabled = mode !== 'none';
    assert.equal(await page.evaluate(() => document.documentElement.classList.contains('gramlot-focus-ring')), enabled);
    // A second enabled preset keeps the same class. Wait for the new style to cross postMessage, too.
    const expected = await page.evaluate(() => {
        const css = getComputedStyle(document.documentElement);
        return ['--gramlot-focus-outline', '--gramlot-focus-custom-offset'].map(key => [key, css.getPropertyValue(key)]);
    });
    await frame.waitForFunction(({enabled, expected}) => {
        const root = document.documentElement, css = getComputedStyle(root);
        return root.classList.contains('gramlot-focus-ring') === enabled &&
            expected.every(([key, value]) => css.getPropertyValue(key) === value);
    }, {enabled, expected}, {timeout:5000});
    await frame.locator('#before').focus();
    await page.keyboard.press(engine === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
    const button = frame.locator('#probe button');
    assert.ok(await button.evaluate(el => el.matches(':focus-visible')), 'Tab reaches the child button in ' + mode);
    assert.deepEqual(await button.evaluate(el => {
        const s = getComputedStyle(el);
        return s.outlineStyle === 'none' ? null : [s.outlineWidth, s.outlineStyle, s.outlineOffset, s.outlineColor];
    }), outline, engine + ' ' + mode + ' in owned frame');
}
async function childFrame(page, id) {
    const host = page.locator('#' + id);
    await host.contentFrame().locator('#before').waitFor();
    const frame = await (await host.elementHandle()).contentFrame();
    await frame.waitForFunction(() => window.app?.state === 'started');
    return frame;
}
const theme = frame => frame.evaluate(() => document.documentElement.getAttribute('data-theme'));
try {
    for (const engine of (engines.length ? engines : ['chromium', 'webkit'])) {
        const browser = await playwright[engine].launch({headless: true});
        try {
            const cases = [
                ['http', `http://127.0.0.1:${port}/index.html?foreign=${encodeURIComponent(`http://localhost:${port}/child.html`)}`],
                ['file', pathToFileURL(dir + '/index.html').href],
            ];
            for (const [kind, url] of cases) {
                const context = await browser.newContext();
                const page = await context.newPage();
                const errors = [];
                page.on('pageerror', error => errors.push(error.message));
                await page.goto(url);
                await page.waitForFunction(() => window.app?.state === 'started');
                const owned = await childFrame(page, 'owned');
                await checkRing(page, owned, engine, 'none', null);
                assert.equal(await page.getByRole('combobox',{name:'Theme',exact:true}).count(),0);
                await page.getByRole('treeitem',{name:'Style',exact:true}).click();
                const names = await page.evaluate(() => app.data.getItem('project.style.names'));
                assert.doesNotMatch(names,/mimi|joanna/i);
                assert.match(names,/Portolano/);
                await page.getByRole('treeitem',{name:'Widgets'}).click();
                const preview = page.locator('#frame-widget-preview');
                const boxState = () => preview.evaluate(field => {
                    const box = field.closest('.gramlot-labelbox');
                    return [box.dataset.position,box.dataset.variant ?? null,box.style.boxShadow,box.style.borderRadius];
                });
                for (const [key,caption,count] of [['color','Primary',7],['background','Secondary',9],['border','Strong',7]]) {
                    const host = page.locator('#frame-widget-'+key);
                    await host.locator('.choice-toggle').click();
                    const options = host.getByRole('option');
                    assert.equal(await options.count(),count);
                    assert.ok((await options.allTextContents()).includes('Custom'));
                    assert.equal(await options.locator('.widget-sample').count(),count);
                    const option = host.getByRole('option',{name:caption,exact:true});
                    const paint = el => {
                        const s = getComputedStyle(el);
                        return [s.backgroundColor,s.borderTopColor,s.borderTopWidth,el.getBoundingClientRect().width>0];
                    };
                    const sample = await option.locator('.widget-sample').evaluate(paint);
                    assert.ok(sample[3]);
                    await option.click();
                    const closed = await host.locator('.choice-field>.widget-sample').evaluate(paint);
                    const applied = await preview.evaluate((field,key)=>{
                        const box = field.closest('.gramlot-labelbox');
                        const s = getComputedStyle(box);
                        if (key==='color') return [getComputedStyle(box.querySelector('.label-box label')).color];
                        return key==='border' ? [s.borderTopColor,s.borderTopWidth] : [s.backgroundColor];
                    },key);
                    const colors = s => key==='border' ? s.slice(1,3) : s.slice(0,1);
                    assert.deepEqual(colors(sample),applied);
                    assert.deepEqual(colors(closed),applied);
                }
                for (const [key,field,hex,rgb] of [['color','customColor','#9d43bf','rgb(157, 67, 191)'],
                    ['background','customBackground','#fdeae5','rgb(253, 234, 229)'],['border','customBorder','#156756','rgb(21, 103, 86)']]) {
                    const picker = page.locator('#frame-widget-'+field+' input');
                    assert.ok(await picker.isHidden());
                    await choose(page,'widget-'+key,'Custom');
                    await picker.waitFor({state:'visible',timeout:3000});
                    await picker.evaluate((el,color)=>{
                        el.value=color;
                        for (const type of ['input','change']) el.dispatchEvent(new Event(type,{bubbles:true}));
                    },hex);
                    await page.waitForTimeout(100);
                    const sample = page.locator('#frame-widget-'+key+' .choice-field>.widget-sample');
                    assert.equal(await sample.evaluate(el=>getComputedStyle(el).backgroundColor),rgb);
                    assert.equal(await preview.evaluate((el,key)=>{
                        const box=el.closest('.gramlot-labelbox');
                        if (key==='color') return getComputedStyle(box.querySelector('.label-box label')).color;
                        return getComputedStyle(box)[key==='border'?'borderTopColor':'backgroundColor'];
                    },key),rgb);
                }
                await choose(page,'widget-position','Top center');
                await page.getByRole('radio',{name:'Card'}).click();
                const slider = async (id,step) => {
                    const control = page.locator('#frame-'+id+' input[type=range]');
                    await control.press('Home');
                    for (let i=0;i<step+1;i++) await control.press('ArrowRight');
                    assert.equal(await control.inputValue(),String(step));
                };
                await slider('widget-shadow',3);
                await slider('widget-radius',5);
                assert.equal((await boxState())[3],'var(--gramlot-sys-shape-corner-extra-large)');
                await slider('widget-radius',3);
                assert.deepEqual(await boxState(),['TC','card','var(--gramlot-sys-elevation-shadow-3)','var(--gramlot-sys-shape-corner-medium)']);
                assert.equal(await page.locator('#frame-widget-position').evaluate(el => el.closest('.gramlot-labelbox').dataset.variant),undefined);
                await page.getByRole('button',{name:'Reset widgets'}).click();
                assert.deepEqual(await boxState(),['TL',null,'','']);
                await page.getByRole('treeitem',{name:'Style',exact:true}).click();
                await checkDensity(page,owned,0,'23px');
                await choose(page,'baseTheme','Pillow');
                await checkDensity(page,owned,4,'27px');
                await choose(page,'baseTheme','Blueprint');
                await checkDensity(page,owned,-3,'20px');
                for (const brand of ['Portolano','Officina','Serra','Amarena','Faro']) {
                    await choose(page,'baseTheme',brand);
                    assert.ok(await page.locator('#frame-palette').isHidden());
                    const primary = await page.evaluate(() => getComputedStyle(document.documentElement)
                        .getPropertyValue('--gramlot-color-primary').trim());
                    await owned.waitForFunction(value => getComputedStyle(document.documentElement)
                        .getPropertyValue('--gramlot-color-primary').trim() === value,primary,{timeout:5000});
                }
                await choose(page,'baseTheme','Standard');
                const range = key => page.locator('#frame-'+key+' input[type=range]');
                await range('bevel').press('End');
                await range('iconSize').press('ArrowRight');
                await range('iconBoxPadding').press('ArrowRight');
                await range('iconBoxRadius').press('ArrowRight');
                await range('iconBoxPadding').press('ArrowRight');
                const iconGeometry = () => page.evaluate(()=>{
                    const slot = [...document.querySelectorAll('gramlot-menu-line')].flatMap(el=>[...el.shadowRoot.querySelectorAll('[iconslot]')]).find(el=>el.getBoundingClientRect().width);
                    const s=getComputedStyle(slot);
                    return [s.width,s.paddingLeft,s.borderRadius];
                });
                assert.deepEqual(await iconGeometry(),['10px','1px','0px']);
                await owned.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--gramlot-toolbar-bevel').includes('inset'),null,{timeout:3000});
                await range('bevel').press('Home');
                await owned.waitForFunction(()=>getComputedStyle(document.documentElement).getPropertyValue('--gramlot-toolbar-bevel').includes('-1.2px'),null,{timeout:3000});
                await choose(page,'palette','Teal');
                await page.locator('#frame-fontSize input').press('ArrowRight');
                await page.locator('#frame-roundness input').press('ArrowRight');
                await page.locator('#frame-density #control').click({position:{x:18,y:18}});
                const selection = () => page.evaluate(() =>
                    ['palette','fontSize','roundness','spacing.x','spacing.y'].map(key=>app.data.getItem('project.style.'+key)));
                const adjusted = await selection();
                assert.deepEqual(adjusted.slice(0,3),['teal',1,1]);
                assert.ok(adjusted[3]<0 && adjusted[4]>0);
                await page.getByRole('button',{name:'Reset style'}).click();
                assert.deepEqual(await selection(),['default',0,0,0,0]);
                await checkDensity(page,owned,0,'23px');
                await page.getByRole('treeitem',{name:'Theme'}).click();
                const width = page.locator('#frame-outline-width input');
                assert.ok(await width.isHidden());
                await choose(page, 'focusRing', 'Standard');
                for (const value of ['dark', 'light']) {
                    await page.evaluate(value => app.data.setItem('project.theme', value), value);
                    await owned.waitForFunction(value => document.documentElement.getAttribute('data-theme') === value, value);
                    await checkRing(page, owned, engine, 'standard', ['2px', 'solid', '1px',
                        value === 'dark' ? 'rgb(3, 125, 220)' : 'rgb(0, 144, 255)']);
                }
                if (kind === 'http') {
                    const foreign = await childFrame(page, 'foreign');
                    await page.evaluate(() => app.data.setItem('project.theme', 'dark'));
                    await owned.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
                    assert.equal(await theme(foreign), null);
                    assert.equal(await foreign.evaluate(() =>
                        getComputedStyle(document.documentElement).getPropertyValue('--gramlot-field-height').trim()),'23px');
                    assert.equal(await foreign.evaluate(() => document.documentElement.classList.contains('gramlot-focus-ring')), false);
                    await choose(page, 'focusRing', 'Thin');
                    await checkRing(page, owned, engine, 'thin', ['1px', 'solid', '1px', 'rgb(3, 125, 220)']);
                    await choose(page, 'focusRing', 'Dashed');
                    await checkRing(page, owned, engine, 'dashed', ['1px', 'dashed', '1px', 'rgb(3, 125, 220)']);
                    await choose(page, 'focusRing', 'Custom');
                    await width.waitFor();
                    await width.fill('3');
                    await width.press('Tab');
                    await choose(page, 'outline-style', 'Dotted');
                    await page.locator('#frame-outline-color input').fill('#cc7733');
                    const offset = page.locator('#frame-outline-offset input');
                    await offset.fill('-2');
                    await offset.press('Tab');
                    const custom = ['3px', 'dotted', '-2px', 'rgb(204, 119, 51)'];
                    assert.deepEqual(await page.locator('.gramlot-focus-preview').evaluate(el=>{
                        const s=getComputedStyle(el);
                        return [s.outlineWidth,s.outlineStyle,s.outlineOffset,s.outlineColor];
                    }),custom);
                    await checkRing(page, owned, engine, 'custom', custom);
                    await page.reload();
                    await width.waitFor();
                    const restored = await childFrame(page, 'owned');
                    await checkRing(page, restored, engine, 'custom', custom);
                    await checkDensity(page,restored,0,'23px');
                    await choose(page, 'focusRing', 'None');
                    assert.ok(await width.isHidden());
                    await checkRing(page, restored, engine, 'none', null);
                }
                assert.deepEqual(errors, []);
                console.log('PASS', engine, kind, kind === 'http'
                    ? 'density, focus presets, custom ring, reload, owned frame and foreign origin exclusion'
                    : 'density, owned frame and keyboard focus in light and dark');
                await context.close();
            }
        } finally { await browser.close(); }
    }
} finally { server.close(); }
console.log('fixtures', dir);
