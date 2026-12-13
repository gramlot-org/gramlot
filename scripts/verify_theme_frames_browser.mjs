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
new G.FramePage().settings(shell);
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
                await page.getByRole('tab',{name:'Styling'}).click();
                assert.equal(await page.locator('.gramlot-styling input[type=range]').count(),9);
                await page.getByRole('tab',{name:'Widgets'}).click();
                const preview = page.locator('#frame-widget-preview');
                const boxState = () => preview.evaluate(field => {
                    const box = field.closest('.gramlot-labelbox');
                    return [box.dataset.position,box.dataset.variant ?? null,box.style.boxShadow,box.style.borderRadius];
                });
                await choose(page,'widget-position','Top center');
                await choose(page,'widget-variant','Card');
                await choose(page,'widget-shadow','Level 3');
                await page.getByText('Rounded',{exact:true}).waitFor();
                await choose(page,'widget-radius','Extra large');
                assert.equal((await boxState())[3],'var(--md-sys-shape-corner-extra-large)');
                await choose(page,'widget-radius','Medium');
                assert.deepEqual(await boxState(),['TC','card','var(--gramlot-sys-elevation-shadow-3)','var(--md-sys-shape-corner-medium)']);
                assert.equal(await page.locator('#frame-widget-position').evaluate(el => el.closest('.gramlot-labelbox').dataset.variant),undefined);
                await page.getByRole('button',{name:'Reset widgets'}).click();
                assert.deepEqual(await boxState(),['TL',null,'','']);
                await page.getByRole('tab',{name:'Styling'}).click();
                const slider = page.locator('#frame-density input[type=range]');
                await checkDensity(page,owned,0,'23px');
                const range = name => page.locator('#frame-' + name + ' input[type=range]');
                assert.deepEqual(await owned.evaluate(() => {
                    const css = getComputedStyle(document.documentElement);
                    return ['background', 'color'].map((part, i) =>
                        css.getPropertyValue('--gramlot-button-' + part).trim() ===
                        css.getPropertyValue('--md-sys-color-' + (i ? 'on-' : '') + 'primary-container').trim());
                }), [true, true]);
                await range('weight').press('Home');
                assert.equal(await range('weight').inputValue(), '-4');
                assert.equal(await range('iconWeight').inputValue(), '0');
                await range('weight').dblclick();
                const picker = page.locator('#frame-preset input');
                const command = name => page.getByRole('button',{name,exact:true});
                const draft = page.locator('#frame-preset-name input');
                await choose(page, 'preset', 'Pillow');
                await checkDensity(page, owned, 4, '27px');
                await command('Save preset').click();
                assert.equal(await draft.inputValue(), 'Pillow 2');
                await draft.fill('Pillow');
                await command('Save').click();
                await page.getByText('This name is taken. Choose a different name.').waitFor();
                await draft.fill('My copy, v1');
                await command('Save').click();
                await draft.waitFor({state:'hidden'});
                assert.equal(await picker.inputValue(), 'My copy, v1');
                await slider.press('Home');
                await command('Save preset').click();
                assert.equal(await draft.inputValue(), 'My copy, v1');
                await draft.fill('Derivative');
                await command('Save').click();
                await draft.waitFor({state:'hidden'});
                await choose(page,'preset','My copy, v1');
                await checkDensity(page,owned,4,'27px');
                await choose(page,'preset','Derivative');
                await checkDensity(page,owned,-4,'19px');
                await slider.press('ArrowRight');
                await command('Save preset').click();
                await command('Save').click();
                await draft.waitFor({state:'hidden'});
                await choose(page,'preset','Flat');
                await choose(page,'preset','Derivative');
                await checkDensity(page,owned,-3,'20px');
                await command('Save preset').click();
                await draft.fill('Not saved');
                await command('Cancel').click();
                await draft.waitFor({state:'hidden'});
                await choose(page,'preset','Standard');
                await checkDensity(page,owned,0,'23px');
                const borders = range('borders');
                assert.equal(await borders.inputValue(), '2');
                await borders.press('Home');
                for (const [step,width] of ['0px','0.5px','1px','2px','3px'].entries()) {
                    if (step) await borders.press('ArrowRight');
                    await owned.waitForFunction(width => getComputedStyle(document.documentElement)
                        .getPropertyValue('--gramlot-border-width').trim() === width, width, {timeout:5000});
                }
                await page.locator('#frame-borders input[type=range]').dblclick();
                assert.equal(await borders.inputValue(), '2');
                await borders.press('Home');
                for (const key of ['weight','iconWeight','roundness','elevation','contrast','saturation','transparency']) {
                    await range(key).press(key === 'transparency' ? 'End' : 'Home');
                }
                await owned.waitForFunction(() => {
                    const css = getComputedStyle(document.documentElement);
                    return css.getPropertyValue('--md-sys-elevation-level3').trim() === '0px' &&
                        css.getPropertyValue('--md-sys-color-primary').trim() === '#5e5e5e' &&
                        css.getPropertyValue('--md-comp-dialog-container-color').includes('84%');
                });
                assert.deepEqual(await owned.evaluate(() => {
                    const css = getComputedStyle(document.documentElement);
                    return ['--md-sys-typescale-body-medium-weight','--md-sys-shape-corner-extra-small',
                        '--md-sys-shape-corner-full'].map(role => css.getPropertyValue(role).trim())
                        .concat(css.getPropertyValue('--gramlot-comp-icon-image-settings').includes('data:image/svg+xml'));
                }), ['200','0px','9999px',true]);
                await slider.press('End');
                await page.getByRole('button',{name:'Reset all'}).click();
                assert.equal(await borders.inputValue(), '2');
                await checkDensity(page,owned,0,'23px');
                await owned.waitForFunction(() => !getComputedStyle(document.documentElement)
                    .getPropertyValue('--gramlot-comp-icon-image-settings'));
                await slider.press('Home');
                for (let value = -4; value <= 4; value++) {
                    if (value !== -4) await slider.press('ArrowRight');
                    await checkDensity(page,owned,value,(23 + value) + 'px');
                }
                await page.locator('#frame-density input[type=range]').dblclick();
                await checkDensity(page,owned,0,'23px');
                await slider.press('ArrowRight');
                await slider.press('ArrowRight');
                await checkDensity(page,owned,2,'25px');
                assert.deepEqual(await page.evaluate(() => ['appearance','palette','theme'].map(key =>
                    app.data.getItem('project.' + key))),['base','default','auto']);
                await page.getByRole('tab',{name:'General'}).click();
                const width = page.locator('#frame-outline-width input');
                assert.ok(await width.isHidden());
                await choose(page, 'focusRing', 'Standard');
                for (const value of ['dark', 'light']) {
                    await page.evaluate(value => app.data.setItem('project.theme', value), value);
                    await owned.waitForFunction(value => document.documentElement.getAttribute('data-theme') === value, value);
                    await checkRing(page, owned, engine, 'standard', ['2px', 'solid', '1px',
                        value === 'dark' ? 'rgb(164, 201, 255)' : 'rgb(0, 95, 172)']);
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
                    await checkRing(page, owned, engine, 'thin', ['1px', 'solid', '1px', 'rgb(164, 201, 255)']);
                    await choose(page, 'focusRing', 'Dashed');
                    await checkRing(page, owned, engine, 'dashed', ['1px', 'dashed', '1px', 'rgb(164, 201, 255)']);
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
                    await checkDensity(page,restored,2,'25px');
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
