/** Exercise the Base selector appearance and input modality using real pointers and keyboard input.
 * node scripts/verify_selector_appearance_browser.mjs /path/to/playwright/index.mjs [chromium|webkit]
 */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';

const [entry, ...engines] = process.argv.slice(2);
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const css = await readFile(new URL('../themes/gramlot-base/theme.css', import.meta.url));
const script = await build({
    plugins:[absentPackagePlugin, libraryPlugin], bundle:true, write:false, platform:'browser', format:'esm',
    stdin:{resolveDir:root, contents:`
        import {Gramlot, GramlotBuilder} from './js/src/index.js';
        import inputs from './js/src/components/inputs.js';
        const app = new Gramlot({document, transport:false, collections:[inputs]});
        app.rpc.call = async () => ({identifier:'id', caption:'name', rows:[
            {id:'a', name:'Alpha'}, {id:'b', name:'Beta'}, {id:'c', name:'Gamma'}
        ]});
        const builder = new GramlotBuilder(null, {collections:[inputs]});
        const panel = builder.root.div({id:'panel', background:'var(--gramlot-surface)', padding:'1em'});
        for (const kind of ['select','filteringSelect','comboBox','dbSelect','checkBoxText']) {
            panel.button('Before '+kind, {id:'before-'+kind});
            const at = {id:kind, value:'^'+kind};
            if (kind === 'select') {
                const field = panel.select(at);
                for (const label of ['Alpha','Beta','Gamma']) field.option(label, {value:label});
            } else if (kind === 'dbSelect') panel.dbSelect({...at, dbtable:'people', searchDelay:0});
            else panel[kind]({...at, values:'a:Alpha,b:Beta,c:Gamma', ...(kind === 'checkBoxText' ? {popup:true} : {})});
        }
        app.src.startSource(builder.toTytx());
    `},
});
const server = createServer((req, res) => {
    if (req.url === '/test.js') res.setHeader('Content-Type', 'text/javascript').end(script.outputFiles[0].text);
    else if (req.url === '/theme.css') res.setHeader('Content-Type', 'text/css').end(css);
    else res.setHeader('Content-Type','text/html').end('<!doctype html><link rel="stylesheet" href="/theme.css"><main id="gramlot-root"></main><script type="module" src="/test.js"></script>');
});

async function appearance(field) {
    return field.evaluate(el => {
        const s = getComputedStyle(el);
        const visible = (style, width, color) => style !== 'none' && parseFloat(width) > 0 &&
            color !== 'transparent' && !color.endsWith(', 0)');
        return {background:s.backgroundColor, border:visible(s.borderTopStyle,s.borderTopWidth,s.borderTopColor),
            focus:visible(s.outlineStyle,s.outlineWidth,s.outlineColor) ? [s.outlineWidth,s.outlineOffset] : null};
    });
}

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
    for (const name of engines.length ? engines : ['chromium','webkit']) {
        const browser = await playwright[name].launch();
        try {
            for (const mode of ['light','dark']) {
                const page = await browser.newPage({colorScheme:mode, viewport:{width:900,height:800}});
                try {
                    await page.goto('http://127.0.0.1:'+server.address().port);
                    const panel = page.locator('#panel');
                    await panel.waitFor({timeout:5000});
                    const surface = await panel.evaluate(el => getComputedStyle(el).backgroundColor);
                    for (const kind of ['select','filteringSelect','comboBox','dbSelect','checkBoxText']) {
                        const host = page.locator('#'+kind);
                        const field = kind === 'select' ? host : host.locator(kind === 'checkBoxText' ? 'input.summary' : 'input[role=combobox]');
                        await field.waitFor();
                        const label = name+' '+mode+' '+kind;
                        const rest = await appearance(field);
                        assert.ok(rest.background !== 'rgba(0, 0, 0, 0)' && rest.background !== surface, label+' field fill');
                        assert.equal(rest.border,false,label+' resting border');
                        assert.equal(rest.focus,null,label+' resting outline');
                        await field.click();
                        assert.equal((await appearance(field)).focus,null,label+' pointer focus');
                        if (kind === 'select') await field.press('Escape');
                        const before = page.locator('#before-'+kind);
                        await before.click();
                        await page.keyboard.press('Tab');
                        assert.equal(await field.evaluate(el => el.matches(':focus')),true,label+' Tab reaches field');
                        assert.deepEqual((await appearance(field)).focus,['1px','-1px'],label+' keyboard focus');
                        if (kind === 'select') {
                            assert.ok(await field.evaluate(el => {
                                const s=getComputedStyle(el);
                                return s.appearance !== 'none' || s.backgroundImage !== 'none';
                            }),label+' native or styled arrow');
                            continue;
                        }
                        const toggle = host.locator('button.choice-toggle');
                        assert.ok(await toggle.evaluate(el => {
                            const arrow = getComputedStyle(el,'::after');
                            return arrow.content !== 'none' && parseFloat(arrow.width) > 0;
                        }),label+' visible arrow');
                        if (kind === 'checkBoxText') {
                            // Safari on macOS includes buttons in Option-Tab navigation.
                            await page.keyboard.press(name === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
                            assert.ok(await toggle.evaluate(el => el.matches(':focus')),label+' Tab reaches checkbox trigger');
                            assert.deepEqual((await appearance(field)).focus,['1px','-1px'],label+' keyboard trigger ring');
                            assert.equal((await appearance(toggle)).focus,null,label+' single ring for trigger');
                        }
                        await toggle.click();
                        assert.equal((await appearance(field)).focus,null,label+' pointer via toggle');
                        await host.locator('[popover]:visible').waitFor();
                        if (kind !== 'checkBoxText') {
                            const options = host.getByRole('option');
                            await options.first().waitFor();
                            await field.press('ArrowDown');
                            const active = host.locator('[role=option][aria-selected=true]');
                            const target = await active.textContent();
                            const other = options.filter({hasNotText:target}).last();
                            await other.hover();
                            assert.equal(await active.textContent(),target,label+' hover preserves keyboard target');
                            const activeBackground = await active.evaluate(el => getComputedStyle(el).backgroundColor);
                            assert.notEqual(await other.evaluate(el => getComputedStyle(el).backgroundColor),activeBackground,label+' hover distinct');
                            await field.press('Enter');
                            assert.equal(await field.inputValue(),target,label+' Enter commits keyboard target');
                        } else {
                            const check = host.getByRole('checkbox').first();
                            await check.click();
                            assert.ok(await check.isChecked(),label+' checkbox works');
                        }
                    }
                    console.log(name,mode,'HTML select, local and database choices, popup checkbox text passed');
                } finally { await page.close(); }
            }
        } finally { await browser.close(); }
    }
} finally { server.close(); }
