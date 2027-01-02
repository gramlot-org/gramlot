/** Issue #428: header and body share one horizontal position, also when a column filter leaves no rows. */
import {chromium,webkit} from 'playwright';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const script=(await build({bundle:true,format:'esm',write:false,loader:{'.css':'text'},stdin:{resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),contents:`
import {Gramlot,GramlotBuilder,Bag} from './index.js';
import grid from './components/grid.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
const collections=[inputs,layout,grid];
const app=new Gramlot({document,transport:false,collections,locale:'en-US'});
const rows=new Bag();
for(let i=0;i<5;i++)rows.setItem('r'+i,null,{a:'A'+i,b:'B'+i,c:'C'+i,d:'D'+i,e:'E'+i});
app.data.setItem('model.rows',rows);
const builder=new GramlotBuilder(null,{collections});
const struct=builder.root.grid({id:'grid',datapath:'model',storepath:'.rows',rowMode:'attributes',
    columnFilters:true,width:'450px',height:'300px'}).struct();
for(const field of ['a','b','c','d','e'])struct.column({field,name:field.toUpperCase(),width:'200px'});
app.src.startSource(builder.toTytx());`}})).outputFiles[0].text;

const settle=page=>page.evaluate(()=>new Promise(resolve=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)),50)));
const state=page=>page.evaluate(()=>{
    const root=document.getElementById('grid').shadowRoot,panel=root.querySelector('.column-filter-panel');
    return {body:root.querySelector('.body-viewport').scrollLeft,header:root.querySelector('.header-viewport').scrollLeft,
        popup:panel.getBoundingClientRect().left,open:panel.matches(':popover-open')};
});
const scrollBody=(page,left)=>page.evaluate(left=>{document.getElementById('grid').shadowRoot.querySelector('.body-viewport').scrollLeft=left;},left);
const focusHeader=(page,selector)=>page.evaluate(selector=>{document.getElementById('grid').shadowRoot.querySelector(selector).focus();},selector);
const rowCount=page=>page.evaluate(()=>document.getElementById('grid').shadowRoot.querySelectorAll('tbody tr[data-row]').length);
const thirdFilter='.column-filter[data-field="c"]';

/** Header and body are at the same position, which is returned. */
async function aligned(page,message) {
    await settle(page);
    const {body,header}=await state(page);
    assert.equal(header,body,message);
    return body;
}

/** From the current position: open the third filter, None, then All. Nothing moves. */
async function filterKeepsPosition(page) {
    await page.locator('#grid '+thirdFilter).click();
    await settle(page);
    const before=await state(page);
    assert.equal(before.open,true);
    assert.equal(before.header,before.body);
    const action=name=>page.locator(`#grid [aria-label="Column filter actions"] [aria-label="${name}"]`).first().click();
    await action('None');
    await page.locator('#grid .empty-text').first().waitFor();
    await settle(page);
    assert.equal(await rowCount(page),0);
    assert.deepEqual(await state(page),before,'None');
    await action('All');
    await page.locator('#grid tr[data-row="r0"]').waitFor();
    await settle(page);
    assert.equal(await rowCount(page),5);
    assert.deepEqual(await state(page),before,'All');
    return before.body;
}

const cases={
    'body scroll, then None and All':async page=>{
        await scrollBody(page,300);
        assert.equal(await aligned(page),300);
        assert.equal(await filterKeepsPosition(page),300);
    },
    'header focus, then None and All':async page=>{
        await focusHeader(page,thirdFilter);
        const left=await aligned(page,'the body follows the header');
        assert.ok(left>0,'the browser reveals the focused filter');
        assert.equal(await filterKeepsPosition(page),left);
    },
    'programmatic scroll into view, then body scroll':async page=>{
        const reveal=field=>page.evaluate(field=>{
            document.getElementById('grid').shadowRoot.querySelector(`th[data-field="${field}"]`).scrollIntoView({block:'nearest',inline:'nearest'});
        },field);
        await reveal('e');
        assert.ok(await aligned(page)>0);
        await scrollBody(page,120);
        assert.equal(await aligned(page),120,'the body still leads');
        await reveal('a');
        assert.equal(await aligned(page),0,'the header also scrolls back');
    },
    'a newer body position wins over a header scroll':async page=>{
        await page.evaluate(selector=>{
            const root=document.getElementById('grid').shadowRoot;
            root.querySelector(selector).focus();
            root.querySelector('.body-viewport').scrollLeft=120;
        },thirdFilter);
        assert.equal(await aligned(page),120);
    },
    'keyboard focus':async (page,engine)=>{
        // WebKit follows the macOS keyboard navigation preference for Tab.
        if(engine!==chromium)return;
        await focusHeader(page,'th[data-field="c"] .column-resize');
        const left=await aligned(page);
        // A partly visible header need not scroll. Its filter is entirely outside the viewport.
        const target = page.locator('#grid .column-filter[data-field="e"]');
        for (let i=0; i<8 && !await target.evaluate(el=>el.matches(':focus')); i++) {
            await page.keyboard.press('Tab');
        }
        assert.ok(await target.evaluate(el=>el.matches(':focus')));
        assert.ok(await aligned(page)>left);
    },
};

for (const engine of [chromium,webkit]) {
    const browser=await engine.launch();
    try {
        for(const [name,run] of Object.entries(cases)) {
            const page=await browser.newPage({viewport:{width:1280,height:900}});page.setDefaultTimeout(8000);
            const errors=[];page.on('pageerror',error=>errors.push(error.message));
            await page.route('https://filter.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
            await page.goto('https://filter.test/');
            await page.addStyleTag({path:fileURLToPath(new URL('../../themes/gramlot-base/theme.css',import.meta.url))});
            await page.addScriptTag({type:'module',content:script});
            await page.locator('#grid tr[data-row="r0"]').waitFor();
            await settle(page);
            await run(page,engine);
            assert.deepEqual(errors,[]);
            await page.close();
        }
        console.log(engine.name(),'header and body keep one horizontal position');
    } finally {await browser.close();}
}
