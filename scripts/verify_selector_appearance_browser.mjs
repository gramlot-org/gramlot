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
        import grid from './js/src/components/grid.js';
        const app = new Gramlot({document, transport:false, collections:[inputs,tree,grid]});
        app.rpc.call = async () => ({identifier:'id', caption:'name', rows:[
            {id:'a', name:'Alpha'}, {id:'b', name:'Beta'}, {id:'c', name:'Gamma'}
        ]});
        const builder = new GramlotBuilder(null, {collections:[inputs,tree,grid]});
        const panel = builder.root.div({id:'panel', background:'var(--gramlot-surface)', padding:'1em'});
        for (const kind of ['select','filteringSelect','comboBox','dbSelect','checkBoxText']) {
            panel.button('Before '+kind, {id:'before-'+kind});
            const at = {id:kind, value:'^'+kind};
            if (kind === 'select') {
                const field = panel.select(at);
                for (const label of ['Alpha','Beta','Gamma']) field.option(label, {value:label});
            } else if (kind === 'dbSelect') panel.dbSelect({...at, table:'people', searchDelay:0});
            else panel[kind]({...at, values:'a:Alpha,b:Beta,c:Gamma', ...(kind === 'checkBoxText' ? {popup:true} : {})});
        }
        panel.input({id:'plain-text',type:'text'});
        panel.textbox({id:'typed-text',value:'^text'});
        panel.textbox({id:'disabled-text',value:'Disabled',disabled:true});
        app.data.setItem('searchVariant','search');
        panel.textbox({id:'search-text', value:'^query', variant:'^searchVariant', width:'^searchWidth', placeholder:'', live:true});
        panel.filteringSelect({id:'search-choice', value:'^picked', variant:'^searchVariant', width:'^searchWidth',
            values:'a:Alpha,b:Beta,c:Gamma', placeholder:'Find a page'});
        panel.button('Before tree', {id:'before-tree'});
        app.data.setItem('navigation.nodes',new Bag({first:'First',second:'Second'}));
        app.data.setItem('navigation.selected','first');
        panel.tree({id:'tree',datapath:'navigation',storepath:'.nodes',selectedPath:'^.selected',hideValues:true});
        app.data.setItem('products.rows',new Bag({first:new Bag({name:'Alpha'}),second:new Bag({name:'Beta'})}));
        panel.grid({id:'grid',datapath:'products',storepath:'.rows',rowMode:'values',selectionMode:'single',height:'160px'})
            .struct().column({field:'name',edit:{validate_notnull:true}});
        const stack = panel.form({class:'stack',id:'native-stack'});
        stack.html_label('Text',{for:'stack-field'});
        stack.input({type:'text',id:'stack-field'});
        stack.html_label('Notes',{for:'stack-notes'});
        stack.textarea({id:'stack-notes'});
        stack.html_label('Size',{for:'stack-size'});
        stack.select({id:'stack-size'}).option('M',{value:'M'});
        stack.p('Independent item');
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

async function checkSelectedContrast(row, hover = false) {
    const ratio = await row.evaluate((el,hover) => {
        const s = getComputedStyle(el);
        // color-mix() computes to color(srgb ...) in both engines. Sample the painted sRGB values.
        const canvas = el.ownerDocument.createElement('canvas');
        canvas.width = canvas.height = 1;
        const ctx = canvas.getContext('2d', {willReadFrequently:true});
        const rgb = color => {
            ctx.clearRect(0,0,1,1);
            ctx.fillStyle = color;
            ctx.fillRect(0,0,1,1);
            const [r,g,b,a] = ctx.getImageData(0,0,1,1).data;
            if (a !== 255) throw new Error('Expected an opaque selection color');
            return [r,g,b];
        };
        const ink = rgb(s.color), background = rgb(s.backgroundColor);
        const role = name => rgb(s.getPropertyValue('--gramlot-color-' + name).trim());
        const option = el.getAttribute('role') === 'option';
        // Detached canvas resolves light-dark() as light. Resolve the surface
        // in the grid's own color scheme before sampling the 40% link tint.
        let fillRole;
        if (el.matches('tr[data-row]')) {
            const probe = el.ownerDocument.createElement('span');
            probe.style.color = 'var(--gramlot-grid-background)';
            el.firstElementChild.append(probe);
            const surface = rgb(getComputedStyle(probe).color);
            probe.remove();
            fillRole = role('link').map((value,i) => value * .4 + surface[i] * .6);
        } else {
            fillRole = role(option ? 'secondary-bg' : 'fill-secondary');
        }
        const label = role(option ? 'secondary-bg-ink' : 'text');
        if (background.some((value, i) => Math.abs(value - fillRole[i]) > 1))
            throw new Error('Unexpected selection background ' + s.backgroundColor);
        if (ink.some((value, i) => value !== label[i])) throw new Error('Unexpected selection text ' + s.color);
        const luminance = channels => channels.reduce((sum, channel, i) => {
            const c = channel / 255;
            return sum + [0.2126,0.7152,0.0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
        },0);
        const opacity = hover ? Number(s.getPropertyValue('--gramlot-sys-state-hover-state-layer-opacity')) : 0;
        if (hover && (!el.matches(':hover') || s.backgroundImage === 'none' || opacity !== .08))
            throw new Error('Missing selected-row hover layer');
        const fill = background.map((channel,i) => channel * (1-opacity) + ink[i] * opacity);
        const a = luminance(ink), b = luminance(fill);
        return (Math.max(a,b)+.05) / (Math.min(a,b)+.05);
    },hover);
    assert.ok(ratio >= 4.5,'Selected text contrast ' + ratio);
}

async function checkEscapeAfterCheckboxClick(page, host, field, label) {
    const check = host.getByRole('checkbox').first();
    await check.click();
    assert.ok(await check.isChecked(),label+' checkbox works');
    assert.ok(await check.evaluate(el => el.matches(':focus')),label+' clicked checkbox receives keyboard input');
    await page.keyboard.press('Escape');
    assert.ok(await host.locator('#checkbox-options').isHidden(),label+' Escape closes the popup after a click');
    assert.equal(await field.getAttribute('aria-expanded'),'false');
    assert.ok(await field.evaluate(el => el.matches(':focus')),label+' Escape returns focus to the summary');
    assert.equal(await field.inputValue(),'Alpha');
    assert.equal(await page.evaluate(()=>app.data.getItem('checkBoxText')),'a');
}

async function checkFieldStates(page) {
    const field = page.locator('#typed-text input');
    await field.hover();
    const matches = (el, [property,key]) => {
        const s = getComputedStyle(el);
        const channels = s.getPropertyValue(key).trim().slice(1).match(/../g).map(x => parseInt(x,16));
        return s[property] === 'rgb(' + channels.join(', ') + ')';
    };
    assert.ok(await field.evaluate(matches,['borderTopColor','--gramlot-color-text']));
    await field.focus();
    assert.ok(await field.evaluate(matches,['borderTopColor','--gramlot-color-primary']));
    const host = page.locator('#typed-text');
    const message = host.locator('#field-message');
    for (const severity of ['error','warning']) {
        await host.evaluate((el,severity)=>el.presentValidation(severity === 'error' ?
            {error:'Invalid',warnings:[]} : {error:null,warnings:['Check this value']}),severity);
        const prefix = '--gramlot-color-';
        assert.equal(await field.getAttribute('aria-invalid'),String(severity==='error'));
        assert.ok(await message.isVisible());
        for (const el of severity==='error' ? [field,message] : [message]) {
            assert.ok(await el.evaluate(matches,['backgroundColor',prefix+severity+'-bg']));
            assert.ok(await el.evaluate(matches,['color',prefix+severity+'-bg-ink']));
        }
    }
    await host.evaluate(el=>el.presentValidation({error:null,warnings:[]}));
    assert.ok(await message.isHidden());
    const disabled = page.locator('#disabled-text input');
    assert.ok(await disabled.isDisabled());
    assert.ok(await disabled.evaluate(el=>{
        const s = getComputedStyle(el);
        return Number(s.opacity)===Number(s.getPropertyValue('--gramlot-sys-state-disabled-state-layer-opacity'));
    }));
}

async function checkBadge(page) {
    const badge = page.locator('#tree [data-path=first] .badge').first();
    const update = color => page.evaluate(color => {
        app.data.getItem('navigation.nodes').getNode('first').setAttr({badge:0,badge_color:color});
    }, color);
    const colors = () => badge.evaluate(el => {
        const s = getComputedStyle(el);
        return [s.backgroundColor,s.color];
    });
    await update(null);
    await badge.waitFor();
    assert.equal(await badge.textContent(), '0');
    const original = await colors();
    assert.deepEqual(await badge.evaluate(el => {
        const s = getComputedStyle(el);
        const rgb = name => 'rgb(' + s.getPropertyValue(name).trim().slice(1).match(/../g).map(x => parseInt(x,16)).join(', ') + ')';
        return [s.height, s.borderRadius, s.fontSize, s.backgroundColor === rgb('--gramlot-color-error'),
            s.color === rgb('--gramlot-color-error-ink')];
    }), ['16px', '9999px', '11px', true, true]);
    await update('#fff49b');
    assert.deepEqual(await colors(), ['rgb(255, 244, 155)', 'rgb(0, 0, 0)']);
    await page.locator('#tree').evaluate(el => el.style.setProperty('--example-fill','#1b1b1b'));
    await update('var(--example-fill)');
    assert.deepEqual(await colors(), ['rgb(27, 27, 27)', 'rgb(255, 255, 255)']);
    await page.locator('#tree').evaluate(el => el.style.setProperty('--example-fill','#efefef'));
    assert.deepEqual(await colors(), ['rgb(239, 239, 239)', 'rgb(0, 0, 0)']);
    await update('#1b1b1b');
    await badge.evaluate(el => el.style.setProperty('--gramlot-tree-colored-badge-color','#ffff99'));
    assert.equal((await colors())[1], 'rgb(255, 255, 153)');
    await badge.evaluate(el => el.style.removeProperty('--gramlot-tree-colored-badge-color'));
    await update(null);
    assert.deepEqual(await colors(),original);
}

async function checkGrid(page, touch) {
    await page.evaluate(touch => app.dom.setTouchMode(touch),touch);
    const grid = page.locator('#grid');
    const row = grid.locator('tr[data-row=first]');
    const cell = row.locator('td[data-field=name]');
    await cell.click();
    const viewport = grid.locator('.body-viewport');
    await page.keyboard.press('Tab');
    await viewport.focus();
    await cell.hover();
    const checkSelection = async focused => {
        await checkSelectedContrast(row,true);
        assert.equal(await row.getAttribute('aria-selected'),'true');
        assert.equal(await row.evaluate(el => getComputedStyle(el).outlineStyle),'none');
        assert.deepEqual(await viewport.evaluate(el => {
            const style = getComputedStyle(el);
            return [el.matches(':focus-visible'),style.outlineStyle];
        }),[focused,focused ? 'solid' : 'none']);
    };
    await checkSelection(true);
    await page.locator('#before-tree button').focus();
    await checkSelection(false);
    const height = () => cell.evaluate(el => el.getBoundingClientRect().height);
    const before = await height();
    await cell.dblclick();
    const editor = grid.locator('[slot=cell-editor] gramlot-textbox input');
    await editor.waitFor();
    assert.deepEqual(await editor.evaluate(el => {
        const s = getComputedStyle(el);
        return [s.borderRadius,s.fontSize,el.getBoundingClientRect().height];
    }),['0px',touch === 'on' ? '16px' : '13px',before]);
    assert.equal(await height(),before);
    await editor.press('Escape');
    await editor.waitFor({state:'hidden'});
    assert.equal(await height(),before);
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
    const expected = [height,height,font+'px','1px','9999px',14];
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
                    await checkFieldStates(page);
                    for (const kind of ['select','filteringSelect','comboBox','dbSelect','checkBoxText']) {
                        const host = page.locator('#'+kind);
                        const field = kind === 'select' ? host : host.locator(kind === 'checkBoxText' ? 'input.summary' : 'input[role=combobox]');
                        await field.waitFor();
                        const label = name+' '+mode+' '+kind;
                        const rest = await appearance(field);
                        assert.equal(rest.background,surface,label+' field on the document surface');
                        assert.equal(rest.border,true,label+' outlined field');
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
                            await checkSelectedContrast(active);
                            const other = options.filter({hasNotText:target}).last();
                            await other.hover();
                            assert.equal(await active.textContent(),target,label+' hover preserves keyboard target');
                            const activeBackground = await active.evaluate(el => getComputedStyle(el).backgroundColor);
                            assert.notEqual(await other.evaluate(el => getComputedStyle(el).backgroundColor),activeBackground,label+' hover distinct');
                            await field.press('Enter');
                            assert.equal(await field.inputValue(),target,label+' Enter commits keyboard target');
                        } else {
                            await checkEscapeAfterCheckboxClick(page,host,field,label);
                        }
                    }
                    await checkSearchWidth(page);
                    for (const selector of ['#plain-text','#typed-text input']) {
                        await page.locator(selector).fill('ÀgÈy');
                    }
                    for (let density=-4;density<=4;density++) {
                        const height=23+density, font=13, search=25+density, tree=26+density;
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
                                const boxes = Array.from(document.querySelector('#native-stack').children,
                                    node => node.getBoundingClientRect());
                                const gaps = boxes.slice(1).map((box,i) => box.top - boxes[i].bottom);
                                return {fields,tree:tree.getBoundingClientRect().height,gaps};
                            });
                            const size = touch === 'on' ? [44,'16px','4px',false] : [height,font+'px','4px',false];
                            for (const [id,dimensions] of metrics.fields) assert.deepEqual(dimensions,size,[name,mode,density,touch,id].join(' '));
                            const labelGap = touch === 'on' ? 6 : 4.5 + density / 2;
                            const groupGap = 15 + density;
                            assert.deepEqual(metrics.gaps,[labelGap,groupGap,labelGap,groupGap,labelGap,groupGap],
                                [name,mode,density,touch,'native label spacing'].join(' '));
                            assert.equal(metrics.tree,touch==='on'?44:tree,[name,mode,density,touch,'tree'].join(' '));
                            if (density%4===0) for (const kind of ['text','choice']) await checkSearch(page,kind,touch==='on'?44:search,touch==='on'?16:font);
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
                            selected:el.parentNode.getAttribute('aria-selected')==='true' &&
                                getComputedStyle(el.querySelector('.caption')).fontWeight===style.getPropertyValue('--gramlot-sys-typescale-label-large-weight').trim(),
                            outline:style.outlineStyle, ring:style.outlineColor==='rgb('+rgb('--gramlot-focus-ring')+')'};
                    });
                    await row.hover();
                    await checkSelectedContrast(row,true);
                    for (const palette of ['default','indigo','purple','green','teal','orange','red','neutral']) {
                        for (const profile of ['base','tonal','outlined','elevated']) {
                            await page.evaluate(([palette,profile])=>{
                                app.data.setItem('settings.appearance',profile);
                                app.data.setItem('settings.palette',palette);
                            },[palette,profile]);
                            await checkSelectedContrast(row,true);
                            assert.deepEqual(await inspect(),{attached:true,focus:true,selected:true,
                                outline:'solid',ring:true},[name,mode,palette,profile].join(' '));
                        }
                    }
                    await page.evaluate(()=>{
                        app.data.setItem('settings.focusRing','none');
                        const tree=document.getElementById('tree');
                        tree.style.setProperty('--gramlot-tree-selected-background','#123456');
                        tree.style.setProperty('--gramlot-tree-selected-color','#abcdef');
                        app.data.setItem('settings.palette','purple');
                    });
                    assert.deepEqual(await row.evaluate(el=>{
                        const s=getComputedStyle(el);
                        return [s.backgroundColor,s.color,s.outlineStyle,el.parentNode.matches(':focus-visible')];
                    }),['rgb(18, 52, 86)','rgb(171, 205, 239)','none',true]);
                    await page.locator('#before-tree button').focus();
                    assert.deepEqual(await row.evaluate(el=>{
                        const s=getComputedStyle(el);
                        return [s.backgroundColor,s.color,s.boxShadow,el.parentNode.getAttribute('aria-selected')];
                    }),['rgb(18, 52, 86)','rgb(171, 205, 239)','none','true']);
                    console.log(name,mode,'mounted tree selection, overrides and keyboard focus passed');
                    await page.evaluate(()=>{app.data.setItem('settings.palette','default');app.data.setItem('settings.appearance','base');});
                    await checkBadge(page);
                    await page.evaluate(()=>app.data.setItem('settings.focusRing','standard'));
                    for (const touch of ['off','on']) await checkGrid(page,touch);
                    console.log(name,mode,'active and inactive Grid selection, stable desktop and touch cell editors passed');
                    console.log(name,mode,'HTML select, local and database choices, popup checkbox text passed');
                } finally { await page.close(); }
            }
        } finally { await browser.close(); }
    }
} finally { server.close(); }
