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
        import {Bag, Gramlot, GramlotBuilder} from './js/src/index.js';
        import inputs from './js/src/components/inputs.js';
        import tree from './js/src/components/tree.js';
        const app = new Gramlot({document, transport:false, collections:[inputs,tree]});
        app.rpc.call = async () => ({identifier:'id', caption:'name', rows:[
            {id:'a', name:'Alpha'}, {id:'b', name:'Beta'}, {id:'c', name:'Gamma'}
        ]});
        const builder = new GramlotBuilder(null, {collections:[inputs,tree]});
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
        panel.input({id:'plain-text',type:'text'});
        panel.textbox({id:'typed-text',value:'^text'});
        app.data.setItem('searchVariant','search');
        panel.textbox({id:'search-text', value:'^query', variant:'^searchVariant', width:'^searchWidth', placeholder:'', live:true});
        panel.filteringSelect({id:'search-choice', value:'^picked', variant:'^searchVariant', width:'^searchWidth',
            values:'a:Alpha,b:Beta,c:Gamma', placeholder:'Find a page'});
        panel.button('Before tree', {id:'before-tree'});
        app.data.setItem('navigation.nodes',new Bag({first:'First',second:'Second'}));
        app.data.setItem('navigation.selected','first');
        panel.tree({id:'tree',datapath:'navigation',storepath:'.nodes',selectedPath:'^.selected',hideValues:true});
        app.src.startSource(builder.toTytx());
        app.dom.mountIndexTheme('settings');
        window.app=app;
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

async function checkSearchWidth(page) {
    const panel = page.locator('#panel');
    const widths = () => page.locator('#search-text, #search-choice').evaluateAll(fields =>
        fields.map(field => field.control.getBoundingClientRect().width));
    assert.deepEqual(await widths(),[240,240]);
    await panel.evaluate(el=>el.style.setProperty('--gramlot-search-width','208px'));
    assert.deepEqual(await widths(),[208,208]);
    await page.evaluate(()=>app.data.setItem('searchWidth','310px'));
    assert.deepEqual(await widths(),[310,310]);
    await page.evaluate(()=>app.data.setItem('searchWidth',null));
    await panel.evaluate(el=>{el.style.width='160px'; el.style.padding='0';});
    assert.deepEqual(await widths(),[160,160]);
    await panel.evaluate(el=>{
        el.style.removeProperty('--gramlot-search-width');
        el.style.removeProperty('width');
        el.style.padding='1em';
    });
    await page.evaluate(()=>app.data.setItem('searchVariant',null));
    assert.ok((await widths()).every(width=>width>240));
    await page.evaluate(()=>app.data.setItem('searchVariant','search'));
    assert.deepEqual(await widths(),[240,240]);
}

async function checkSearch(page, kind, height, font) {
    const host = page.locator('#search-' + kind);
    const input = host.locator('input'), clear = host.locator('.clear');
    const size = () => host.evaluate(el => {
        const input = el.control, style = getComputedStyle(input);
        return [input.getBoundingClientRect().height, el.getBoundingClientRect().height,
            style.fontSize, style.borderTopWidth, style.borderRadius, el.shadowRoot.querySelector('.search-lens').getBoundingClientRect().width];
    });
    const expected = [height,height,font+'px','1px','999px',14];
    assert.deepEqual(await size(),expected,kind + ' empty search');
    assert.equal(await clear.isVisible(),false);
    if (kind === 'choice') {
        assert.equal(await host.locator('.choice-toggle').isVisible(),false);
        await input.click();
        await host.getByRole('option').first().waitFor();
        await input.press('Escape');
    }
    await input.fill('Al');
    if (kind === 'choice') {
        await host.getByRole('option',{name:'Alpha'}).waitFor();
        await input.press('Enter');
        assert.equal(await page.evaluate(()=>app.data.getItem('picked')),'a');
        await input.fill('Be');
        await input.press('Escape');
        assert.equal(await input.inputValue(),'Alpha');
    }
    assert.deepEqual(await size(),expected,kind + ' populated search');
    assert.equal(await clear.isVisible(),true);
    assert.equal(await clear.locator('svg').evaluate(el=>el.getBoundingClientRect().width),14);
    await clear.click();
    assert.equal(await input.inputValue(),'');
    assert.equal(await input.evaluate(el=>el.matches(':focus')),true);
    assert.equal(await clear.isVisible(),false);
    assert.deepEqual(await size(),expected,kind + ' cleared search');
    const value = await page.evaluate(kind=>app.data.getItem(kind === 'choice' ? 'picked' : 'query'),kind);
    assert.equal(value,kind === 'choice' ? null : '');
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
                    await page.evaluate(()=>app.data.setItem('settings.focusRing','standard'));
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
                                return s.appearance === 'none' && s.backgroundImage.includes('linear-gradient');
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
                    await checkSearchWidth(page);
                    for (const selector of ['#plain-text','#typed-text input']) {
                        await page.locator(selector).fill('ÀgÈy');
                    }
                    for (let density=-4;density<=4;density++) {
                        const height=20+density, font=13, search=22+density, tree=23+density;
                        await page.evaluate(density=>app.data.setItem('settings.density',density),density);
                        for (const touch of ['off','on']) {
                            await page.evaluate(touch=>app.dom.setTouchMode(touch),touch);
                            const metrics = await page.evaluate(()=>{
                                const dimensions = el=>[el.getBoundingClientRect().height,getComputedStyle(el).fontSize,
                                    getComputedStyle(el).borderRadius,el.scrollHeight>el.clientHeight];
                                const fields = ['select','plain-text','typed-text','filteringSelect','comboBox','dbSelect','checkBoxText'].map(id=>{
                                    const host = document.getElementById(id);
                                    return [id,dimensions(id==='checkBoxText' ? host.summary : host.shadowRoot ? host.control : host)];
                                });
                                const tree = document.getElementById('tree').shadowRoot.querySelector('.row');
                                return {fields,tree:tree.getBoundingClientRect().height};
                            });
                            const size = touch === 'on' ? [44,'16px','4px',false] : [height,font+'px','4px',false];
                            for (const [id,dimensions] of metrics.fields) assert.deepEqual(dimensions,size,[name,mode,density,touch,id].join(' '));
                            assert.equal(metrics.tree,touch==='on'?44:tree,[name,mode,density,touch,'tree'].join(' '));
                            if (density%4===0) for (const kind of ['text','choice']) await checkSearch(page,kind,touch==='on'?44:search,font);
                        }
                    }
                    await page.evaluate(()=>{app.dom.setTouchMode('off');app.data.setItem('settings.density',0);});
                    if (name==='chromium') {
                        await page.emulateMedia({forcedColors:'active'});
                        assert.deepEqual(await page.locator('#select').evaluate(el=>{
                            const style=getComputedStyle(el);
                            return [style.appearance,style.backgroundImage,style.borderTopWidth];
                        }),['auto','none','1px']);
                        await page.emulateMedia({forcedColors:'none'});
                    }
                    console.log(name,mode,'search variants, keyboard, clear and touch sizing passed');
                    await page.locator('#before-tree button').focus();
                    await page.keyboard.press(name==='webkit' && process.platform==='darwin'?'Alt+Tab':'Tab');
                    const row = await page.locator('#tree [aria-selected=true] > .row').elementHandle();
                    const inspect = () => row.evaluate(el=>{
                        const style=getComputedStyle(el);
                        const rgb=key=>style.getPropertyValue(key).trim().slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ');
                        return {attached:el.isConnected,focus:el.parentNode.matches(':focus-visible'),
                            selected:style.backgroundColor==='rgb('+rgb('--gramlot-selected')+')',
                            ink:style.color==='rgb('+rgb('--gramlot-ink')+')',
                            outline:style.outlineStyle, ring:style.outlineColor==='rgb('+rgb('--gramlot-focus-ring')+')'};
                    });
                    for (const palette of ['default','joanna','mimi','compact']) {
                        for (const profile of ['base','compact','joanna','mimi','mela']) {
                            await page.evaluate(([palette,profile])=>{
                                app.data.setItem('settings.appearance',profile);
                                app.data.setItem('settings.palette',palette);
                            },[palette,profile]);
                            assert.deepEqual(await inspect(),{attached:true,focus:true,selected:true,ink:true,
                                outline:'solid',ring:true},[name,mode,palette,profile].join(' '));
                        }
                    }
                    await page.evaluate(()=>{
                        app.data.setItem('settings.focusRing','none');
                        const tree=document.getElementById('tree');
                        tree.style.setProperty('--gramlot-tree-selected-background','#123456');
                        tree.style.setProperty('--gramlot-tree-selected-color','#abcdef');
                        app.data.setItem('settings.palette','joanna');
                    });
                    assert.deepEqual(await row.evaluate(el=>{
                        const s=getComputedStyle(el);
                        return [s.backgroundColor,s.color,s.outlineStyle,el.parentNode.matches(':focus-visible')];
                    }),['rgb(18, 52, 86)','rgb(171, 205, 239)','none',true]);
                    console.log(name,mode,'mounted tree selection, overrides and keyboard focus passed');
                    console.log(name,mode,'HTML select, local and database choices, popup checkbox text passed');
                } finally { await page.close(); }
            }
        } finally { await browser.close(); }
    }
} finally { server.close(); }
