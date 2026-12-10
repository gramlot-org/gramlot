/** Real browser qualification of the command family; no gallery dependency. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {appearanceStyles} from '../js/src/index-page-styles.js';
import {densityStyles} from '../js/src/density.js';
import {build} from '../js/node_modules/esbuild/lib/main.js';
const playwright = await import(pathToFileURL(process.argv[2]));
const root = fileURLToPath(new URL('../', import.meta.url));
const themes = {};
for (const name of ['gramlot-base','gramlot-compact','mimi','joanna','mela']) themes[name] = await readFile(new URL(`../themes/${name}/theme.css`, import.meta.url),'utf8');
const indexCss = await readFile(new URL('../themes/gramlot-index/theme.css', import.meta.url),'utf8');
const palettes = [''];
for (const name of ['indigo','purple','green','teal','orange','red','neutral']) {
    palettes.push(await readFile(new URL(`../themes/palettes/${name}.css`, import.meta.url),'utf8'));
}

async function checkRail(page, engine) {
    const toggle=page.locator('#rail-toggle button');
    const opener=page.locator('#rail-opener button.toolbar-button');
    const check=async (button, state, selected=false, hover=false)=>{
        // Sample the painted SVG against its actual backdrop, including translucent hover.
        const png=await button.locator('.icon').screenshot({animations:'disabled'});
        const result=await button.evaluate(async (control,{png,selected})=>{
            const icon=control.querySelector('.icon');
            const mask=getComputedStyle(icon.querySelector('span:not(.menu-arrow)'));
            const image=new Image();
            image.src='data:image/png;base64,'+png;
            await image.decode();
            const ctx=document.createElement('canvas').getContext('2d');
            ctx.drawImage(image,0,0);
            const rgb=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3);
            const luminance=channels=>channels.reduce((sum,c,i)=>{
                const v=c/255;
                return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
            },0);
            // Sample inside the open pane of side_navigation, away from the circular selection edge.
            const background=rgb(15,12);
            const base=luminance(background)+.05;
            const ratios=[3,4,5].map(y=>{
                const stroke=luminance(rgb(12,y))+.05;
                return Math.max(stroke/base,base/stroke);
            });
            const token=name=>{
                ctx.fillStyle=getComputedStyle(control).getPropertyValue(name).trim();
                ctx.fillRect(0,0,1,1);
                return rgb(0,0);
            };
            const expected=token(selected?'--gramlot-comp-toolbar-selected-color':'--gramlot-header-color');
            return {original:getComputedStyle(icon.querySelector('img')).visibility,
                masked:mask.maskImage!=='none',paint:mask.backgroundColor,expected:'rgb('+expected.join(', ')+')',
                background,selection:token('--gramlot-comp-toolbar-selected-background'),contrast:Math.max(...ratios)};
        },{png:png.toString('base64'),selected});
        const label=engine+' '+state+' '+JSON.stringify(result);
        assert.equal(result.original,'hidden',label);
        assert.ok(result.masked,label);
        assert.equal(result.paint,result.expected,label);
        if(selected) {
            const ink=result.expected.match(/\d+/g).map(Number);
            const fill=result.selection.map((c,i)=>hover ? Math.round(.92*c+.08*ink[i]) : c);
            assert.ok(result.background.every((c,i)=>Math.abs(c-fill[i])<=(hover ? 1 : 0)),label+' expected '+fill);
        }
        assert.ok(result.contrast>=3,label);
        return result.background;
    };
    for(const mode of ['light','dark','dark-light-selection']) {
        await page.evaluate(({mode,css})=>{
            document.documentElement.dataset.theme=mode==='light'?'light':'dark';
            document.querySelector('#theme').textContent=css;
            gramlot.data.setItem('railChecked',false);
        },{mode,css:themes['gramlot-base']+indexCss+(mode==='dark-light-selection'?
            '.gramlot-index-rail{--gramlot-comp-toolbar-selected-background:#eaf0fc;--gramlot-comp-toolbar-selected-color:#243449}':'')});
        await page.mouse.move(0,0);
        const idle=await check(toggle,mode+' idle');
        await toggle.hover();
        assert.notDeepEqual(await check(toggle,mode+' hover'),idle,mode+' hover background');
        await page.evaluate(()=>gramlot.data.setItem('railChecked',true));
        assert.equal(await toggle.getAttribute('aria-checked'),'true');
        await check(toggle,mode+' checked hover',true,true);
        await page.mouse.move(0,0);
        await check(toggle,mode+' checked',true);
        await opener.click();
        assert.equal(await opener.getAttribute('aria-expanded'),'true');
        await check(opener,mode+' expanded hover',true,true);
        await page.mouse.move(0,0);
        await check(opener,mode+' expanded',true);
        await page.keyboard.press('Escape');
        assert.equal(await opener.getAttribute('aria-expanded'),'false');
        await check(opener,mode+' collapsed');
    }
    await page.evaluate(()=>delete document.documentElement.dataset.theme);
}

async function checkPresentation(page, theme, css) {
    // Rest the pointer on a visible non-control before comparing the idle variants.
    await page.locator('h2').first().hover();
    for(const mode of ['light','dark']) {
        for(const [index,palette] of palettes.entries()) {
            const result=await page.evaluate(({mode,css})=>{
                document.documentElement.dataset.theme=mode;
                document.querySelector('#theme').textContent=css;
                const read=id=>{
                    const host=document.getElementById(id);
                    const button=host.shadowRoot?.querySelector('#control') ?? host;
                    const style=getComputedStyle(button);
                    return [style.backgroundColor,style.color,style.borderTopWidth,style.borderTopColor];
                };
                const ids=['ordinary','primary','secondary','quiet','tool','standard','styled'];
                const drop=document.getElementById('drop'), toggle=document.getElementById('toggle');
                const presentations={};
                for(const variant of ['primary','secondary','quiet','standard',null]) {
                    gramlot.data.setItem('tone',variant);
                    const arrow=getComputedStyle(drop.shadowRoot.querySelector('.arrow'));
                    presentations[variant]={
                        drop:read('drop'), toggle:read('toggle'), styled:read('styled'),
                        arrow:[arrow.backgroundColor,arrow.borderTopWidth,arrow.color]
                    };
                }
                return {presentations,surface:getComputedStyle(document.getElementById('samples')).backgroundColor,
                    ...Object.fromEntries(ids.flatMap(id=>[id,'native-'+id]).filter(id=>document.getElementById(id)).map(id=>[id,read(id)]))};
            },{mode,css:css+palette});
            const label=theme+' '+mode+' palette '+index;
            for(const id of ['ordinary','primary','secondary','quiet']) {
                assert.deepEqual(result[id],result['native-'+id],label+' '+id);
            }
            for(const [name,style] of Object.entries(result.presentations)) {
                const expected=['standard','null'].includes(name)?result.ordinary:result[name];
                assert.deepEqual(style.drop,expected,label+' dropdown '+name);
                assert.deepEqual(style.toggle,expected,label+' toggle '+name);
                assert.deepEqual(style.styled,name==='null'?result.quiet:expected,label+' authored class '+name);
                assert.deepEqual(style.arrow,['rgba(0, 0, 0, 0)','0px',expected[1]],label+' chevron '+name);
            }
            const [fill,,width,edge]=result.ordinary;
            if(['gramlot-compact','joanna','mimi'].includes(theme)) {
                assert.equal(width,'1px',label);
                assert.notEqual(edge,result.surface,label);
                assert.notEqual(edge,'rgba(0, 0, 0, 0)',label);
            } else assert.notEqual(fill,result.surface,label);
            assert.notEqual(result.primary[0],result.surface,label);
            assert.notEqual(result.secondary[0],result.surface,label);
            for(const id of ['quiet','tool']) {
                assert.equal(result[id][0],'rgba(0, 0, 0, 0)',label+' '+id);
                assert.equal(result[id][2],'0px',label+' '+id);
            }
            assert.deepEqual(result.standard,result.ordinary,label+' toolbar opt-in');
        }
        await page.locator('#theme').evaluate((el,css)=>el.textContent=css,css);
        // The same local pair must reach native buttons and shadow controls.
        const pair = await page.evaluate(() => {
            const sample = document.getElementById('samples');
            const container = '--md-comp-button-filled-container-color';
            const label = '--md-comp-button-filled-label-text-color';
            const read = () => ['primary', 'native-primary'].map(id => {
                const host = document.getElementById(id);
                const style = getComputedStyle(host.shadowRoot?.querySelector('#control') ?? host);
                return [style.backgroundColor, style.color];
            });
            const before = read();
            sample.style.setProperty(container, '#123456');
            sample.style.setProperty(label, '#ffffff');
            const local = read();
            sample.style.removeProperty(container);
            sample.style.removeProperty(label);
            return {before, local, restored:read()};
        });
        assert.deepEqual(pair.local, Array(2).fill(['rgb(18, 52, 86)', 'rgb(255, 255, 255)']));
        assert.deepEqual(pair.restored, pair.before);
        const ordinary=page.locator('#ordinary button');
        const fill=el=>getComputedStyle(el).backgroundColor;
        const before=await ordinary.evaluate(fill);
        await ordinary.hover();
        assert.notEqual(await ordinary.evaluate(fill),before);
        await page.mouse.move(0,0);
        await page.keyboard.press('Tab');
        await ordinary.focus();
        await page.evaluate(()=>document.documentElement.classList.remove('gramlot-focus-ring'));
        assert.equal(await ordinary.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
        await page.evaluate(()=>document.documentElement.classList.add('gramlot-focus-ring'));
        assert.ok(await ordinary.evaluate(el=>el.matches(':focus-visible') && getComputedStyle(el).outlineStyle==='solid'));
        assert.ok(await page.locator('#disabled button').isDisabled());
    }
    await page.evaluate(()=>delete document.documentElement.dataset.theme);
}

const bundle = await build({stdin:{resolveDir:root,contents:`
import {Gramlot,GramlotBuilder} from './js/src/index.js';
window.gramlot=new Gramlot({document,transport:false});
const b=new GramlotBuilder(); const r=b.root.main({class:'stack',padding:'20px'});
r.h2('Command components');
r.html_button('Native',{id:'plain',type:'button'});
r.button('Confirm',{id:'ask',icon:'confirm',ask:'Continue?',action:"this.SET('result','confirmed')"});
r.toggleButton('Enabled',{id:'toggle',variant:'^tone',value:'^enabled',action:"this.SET('observed',this.GET('enabled'))"});
const drop=r.dropDownButton('Default',{id:'drop',variant:'^tone',persist:true,action:"this.SET('result','default')"});
const m=drop.menu();
m.menuline({caption:'CSV',code:'csv',id:'csv',action:"this.SET('result','csv'); this.SET('calls',(this.GET('calls')||0)+1)"});
m.menuline('-');
m.menuline({caption:'Unavailable',code:'unavailable',disabled:true,action:'1'});
m.menuline({caption:'PDF',code:'pdf',id:'pdf',action:"this.SET('result','pdf'); this.SET('calls',(this.GET('calls')||0)+1)"});
const samples=r.div({id:'samples',background:'var(--gramlot-surface)',padding:'8px'});
for(const variant of ['ordinary','primary','secondary','quiet']) {
    const ordinary=variant==='ordinary';
    samples.button(variant,{id:variant,...(ordinary?{}:{variant})});
    samples.html_button(variant,{type:'button',id:'native-'+variant,...(ordinary?{}:{class:'button--'+variant})});
}
samples.button('Disabled',{id:'disabled',variant:'primary',disabled:true});
samples.button('Styled',{id:'styled',class:'button--quiet',variant:'^tone'});
const bar=samples.menu({presentation:'bar'});
bar.menuline({caption:'Tool',id:'tool',action:'1'});
bar.menuline({caption:'Search',icon:'search',labelPosition:'tooltip',id:'tool-icon',action:'1'});
bar.menuline({caption:'Save',icon:'save',icon_size:24,labelPosition:'tooltip',id:'tool-large',action:'1'});
samples.button({id:'icon-only',icon:'save',action:'1'});
bar.menuline({caption:'Standard',id:'standard',class:'button--standard',action:'1'});
const rail=r.div({class:'gramlot-index-rail-region',width:'42px',height:'160px'})
    .menu({class:'gramlot-index-rail',presentation:'bar',orientation:'vertical',labelPosition:'tooltip',icon_size:24,width:'100%',height:'100%'});
rail.menuline({id:'rail-toggle',caption:'Navigation',icon:'navigation',checked:'^railChecked',action:'1'});
rail.menuline({id:'rail-opener',caption:'More',icon:'navigation'}).menu().menuline({caption:'Entry',action:'1'});
r.p('^result');gramlot.data.setItem('enabled',false);gramlot.src.startSource(b.toTytx());
`},bundle:true,write:false,platform:'browser',format:'esm',loader:{'.css':'text'}});
const server = createServer((req,res)=> {
    res.setHeader('Content-Type',req.url==='/fixture.js'?'text/javascript':'text/html');
    res.end(req.url==='/fixture.js'?bundle.outputFiles[0].text:'<!doctype html><style id="theme">'+themes['gramlot-base']+'</style><style>#samples button{transition:none}</style><main id="gramlot-root"></main><script type="module" src="/fixture.js"></script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try {
    for(const engine of ['chromium','webkit']) {
        const browser=await playwright[engine].launch({headless:true});
        try {
            const page=await browser.newPage({viewport:{width:800,height:700}}), errors=[];
            page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
            page.setDefaultTimeout(6000);
            await page.goto(`http://127.0.0.1:${server.address().port}/`);
            await page.waitForFunction(()=>window.gramlot?.state==='started',null,{timeout:8000});
            // A command temporarily blocks repeat clicks, including its menu arrow.
            const openDrop=async()=>{
                await page.locator('#drop button.split:not([aria-disabled=true])').waitFor();
                await page.locator('#drop button.arrow').click();
            };
            const data=path=>page.evaluate(p=>gramlot.data.getItem(p),path);
            await page.locator('#drop button.split').click(); assert.equal(await data('result'),'default');
            assert.equal(await page.locator('#drop gramlot-menu').isVisible(),false);
            await openDrop();
            await page.locator('#csv button').click(); assert.equal(await data('result'),'csv'); assert.equal(await data('calls'),1);
            await page.locator('#drop button.split').click(); assert.equal(await data('result'),'default');
            await openDrop();
            await page.locator('#pdf button').click({modifiers:['Shift']}); assert.equal(await data('result'),'pdf'); assert.equal(await data('calls'),2);
            assert.equal(await page.locator('#drop button.split').innerText(),'PDF');
            await page.reload(); await page.waitForFunction(()=>window.gramlot?.state==='started',null,{timeout:8000});
            await page.locator('#drop button.split').click(); assert.equal(await data('result'),'pdf'); assert.equal(await data('calls'),1);
            await page.locator('#drop button.arrow').focus(); await page.keyboard.press('ArrowDown');
            await page.keyboard.press('End'); await page.keyboard.press('Home');
            const menuFocus=page.locator('#csv button:focus-visible');
            assert.equal(await menuFocus.evaluate(el=>getComputedStyle(el).outlineStyle),'none');
            await page.evaluate(()=>document.documentElement.classList.add('gramlot-focus-ring'));
            assert.equal(await menuFocus.evaluate(el=>getComputedStyle(el).outlineStyle),'solid');
            await page.keyboard.press('Shift+Enter');
            assert.equal(await data('result'),'csv'); assert.equal(await data('calls'),2);
            await openDrop(); await page.keyboard.press('Escape');
            assert.equal(await page.locator('#drop gramlot-menu').isVisible(),false);
            assert.equal(await page.locator('#drop button.arrow').evaluate(el=>el.getRootNode().activeElement===el),true);
            await page.locator('#toggle button').focus(); await page.keyboard.press('Space');
            assert.equal(await data('enabled'),true);assert.equal(await data('observed'),true);
            assert.ok((await page.locator('#toggle .led').boundingBox()).width>0);
            await page.locator('#ask button').click();await page.locator('dialog button[type=submit]').click();
            assert.equal(await data('result'),'confirmed');
            await checkRail(page,engine);
            for(const profile of Object.keys(appearanceStyles)) {
                for(let density=-4;density<=4;density++) {
                    await page.locator('#theme').evaluate((el,css)=>el.textContent=css,
                        themes['gramlot-base']+appearanceStyles[profile]+densityStyles[density]);
                    for(const touch of ['on','off']) {
                        await page.evaluate(touch=>gramlot.dom.setTouchMode(touch),touch);
                        const metrics = await page.evaluate(()=>{
                            const heights = ['plain','ordinary','icon-only','tool-icon','tool','toggle','drop'].map(id=>{
                                const host=document.getElementById(id);
                                const button=host.shadowRoot ? host.control : host;
                                const style=getComputedStyle(button);
                                return [id,button.getBoundingClientRect().height,style.fontSize,style.borderTopLeftRadius];
                            });
                            const icons=['icon-only','tool-icon','tool-large'].map(id=>document.getElementById(id).icon.getBoundingClientRect().width);
                            return {heights,icons};
                        });
                        const label=[engine,profile,density,touch].join(' ');
                        for(const [id,height,font,radius] of metrics.heights) {
                            assert.equal(height,touch==='on'?44:23+density,label+' '+id);
                            assert.equal(font,touch==='on'?'14px':'13px',label+' '+id);
                            if(touch==='on') assert.ok(parseFloat(radius)>=22,label+' '+id+' touch shape '+radius);
                            else assert.equal(radius,'4px',label+' '+id+' desktop shape');
                        }
                        assert.deepEqual(metrics.icons,touch==='on'?[24,24,24]:[14,14,24],label+' icon sizes');
                    }
                }
            }
            for(const theme of Object.keys(themes)) {
                const css=themes['gramlot-base']+(theme==='gramlot-base'?'':themes['gramlot-compact'])+
                    (['mimi','joanna','mela'].includes(theme)?themes[theme]:'');
                await checkPresentation(page,theme,css);
                for(const touch of ['off','on']) {
                    await page.evaluate(mode=>gramlot.dom.setTouchMode(mode),touch);
                    if(touch==='on') {
                        for(const target of ['#ordinary button','#native-ordinary','#primary button','#quiet button','#icon-only button','#tool-icon button']) {
                            assert.ok((await page.locator(target).boundingBox()).height>=44,theme+' '+target);
                        }
                    }
                    if(theme==='gramlot-base') {
                        const height=touch==='on'?44:23;
                        const dimensions=el=>({
                            height:el.getBoundingClientRect().height,
                            color:getComputedStyle(el).color,
                            font:getComputedStyle(el).fontSize,
                            weight:getComputedStyle(el).fontWeight,
                            border:getComputedStyle(el).borderTopWidth,
                        });
                        const native=await page.locator('#plain').evaluate(dimensions);
                        assert.equal(native.height,height);
                        assert.equal(native.border,'0px');
                        // The previous confirmation can still hold the command's temporary block.
                        assert.deepEqual(await page.locator('#ask button:not([aria-disabled=true])').evaluate(dimensions),native);
                        await page.locator('#ask button').click();
                        const confirm=page.locator('dialog button[type=submit]');
                        assert.deepEqual(await confirm.evaluate(dimensions),native);
                        assert.deepEqual(await page.locator('dialog button[type=button]').evaluate(dimensions),native);
                        await page.keyboard.press('Shift+Tab');
                        await confirm.focus();
                        const focusStyle=await page.locator('dialog button:focus-visible').evaluate(el=>{
                            const style=getComputedStyle(el);
                            return [style.outlineWidth,style.outlineOffset];
                        });
                        assert.deepEqual(focusStyle,['2px','1px']);
                        await confirm.click();
                    }
                    if(theme==='gramlot-base') {
                        for(const target of ['#primary button','#icon-only button','#tool-icon button']) {
                            const button=page.locator(target);
                            await button.hover();
                            const read=el=>[getComputedStyle(el).backgroundColor,getComputedStyle(el).borderTopLeftRadius,getComputedStyle(el).filter];
                            const hovered=await button.evaluate(read);
                            await page.mouse.down();
                            const pressed=await button.evaluate(read);
                            assert.notEqual(pressed[0],hovered[0],target+' pressed state replaces hover');
                            assert.equal(pressed[1],touch==='on'?'8px':'4px',target+' pressed radius');
                            assert.equal(pressed[2],'none');
                            await page.mouse.up();
                            await page.locator('h2').first().hover();
                        }
                    }
                    const size=await page.locator('#drop button.arrow').boundingBox();
                    const main=await page.locator('#drop button.split').boundingBox();
                    assert.ok(size.width>0 && size.height>0);
                    assert.ok(size.x>=main.x && size.x+size.width<=main.x+main.width &&
                        size.y>=main.y && size.y+size.height<=main.y+main.height,theme+' inset chevron');
                    if(touch==='on') {
                        assert.ok(size.height>=44,`${theme}: touch height ${size.height}`);
                        assert.ok((await page.locator('#drop button.split').boundingBox()).height>=44);
                    }
                    await openDrop();
                    const popup=await page.locator('#drop gramlot-menu').boundingBox();
                    assert.ok(popup.x>=0&&popup.y>=0&&popup.x+popup.width<=800&&popup.y+popup.height<=700);
                    await page.keyboard.press('Escape');
                }
            }
            if(engine==='chromium') {
                await page.emulateMedia({forcedColors:'active'});
                const border=el=>getComputedStyle(el).borderTopWidth;
                for(const id of ['ordinary','primary','secondary','quiet','disabled']) {
                    assert.equal(await page.locator('#'+id+' button').evaluate(border),'1px','forced colors '+id);
                }
                assert.equal(await page.locator('#drop .arrow').evaluate(border),'0px');
                await page.emulateMedia({forcedColors:'none'});
            }
            await page.evaluate(()=>gramlot.dom.setTouchMode('off'));
            await openDrop();
            await page.screenshot({path:`/tmp/gramlot-buttons-${engine}.png`});
            assert.deepEqual(errors,[]);
            console.log(`${engine}: main/arrow, normal/Shift selection, persistence, keyboard, toggle, ask, reactive variants, rail icon contrast, 5 themes and touch passed`);
        } finally {await browser.close();}
    }
} finally {await new Promise(resolve=>server.close(resolve));}
