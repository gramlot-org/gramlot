/** Invoice configurator qualification using native Python Source and real controls. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium,webkit} from 'playwright';

const file=path=>fileURLToPath(new URL(path,import.meta.url));
const python=process.env.GRAMLOT_TEST_PYTHON ?? 'python3';
const wire=execFileSync(python,[file('./fixtures/qualification/invoice.py')],{encoding:'utf8'}).trim();
const script=(await build({bundle:true,format:'esm',write:false,loader:{'.css':'text'},stdin:{
    resolveDir:file('../src/'),contents:`
import {Gramlot} from './index.js';
import inputs from './components/inputs.js';
import layout from './components/layout.js';
import grid from './components/grid.js';
const app=new Gramlot({document,transport:false,sourceLanguage:'en',collections:[inputs,layout,grid],locale:document.documentElement.lang});
grid.registerCommands(app);
app.src.startSource(${JSON.stringify(wire)});`}})).outputFiles[0].text;

async function qualify(browser,width,lang) {
    const mobile=width===390;
    const page=await browser.newPage({viewport:{width,height:820},hasTouch:mobile,colorScheme:mobile?'dark':'light'});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const grid=page.locator('gramlot-grid').first();
    const palette=page.locator('.gramlot-grid-configurator');
    const button=name=>page.getByRole('button',{name,exact:true});
    const tab=name=>page.getByRole('tab',{name,exact:true});
    const choose=async name=>{
        await button('Grid configurator').click();
        await button(name).click();
    };
    const amounts=grid.locator('tbody tr[data-row] td[data-field=total]');
    const colors=()=>amounts.evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).color));
    const totals=lang==='it-IT'?['27.502,36','2.750,24','30.252,60']:['27,502.36','2,750.24','30,252.60'];
    await page.route('https://invoice.test/**',route=>route.fulfill({contentType:'text/html',
        body:'<!doctype html><html lang="'+lang+'"><meta name="viewport" content="width=device-width, initial-scale=1"><main id="gramlot-root"></main></html>'}));
    async function start() {
        await page.goto('https://invoice.test/?lang='+lang);
        await page.addStyleTag({path:file('../../themes/gramlot-base/theme.css')});
        await page.addScriptTag({type:'module',content:script});
        for (const text of totals) await grid.getByText(text,{exact:true}).waitFor();
        assert.equal(await amounts.count(),5);
        assert.equal(await grid.locator('tfoot td').first().textContent(),lang==='it-IT'?'Totale':'Total');
    }
    await start();
    const red='rgb(255, 0, 0)', green='rgb(0, 128, 0)';
    const base=(await colors())[1];
    assert.deepEqual(await colors(),[red,base,base,base,green]);
    if (lang==='en-US') {
        await choose('Edit');
        const box=await palette.locator('dialog').first().boundingBox();
        assert.ok(box.x>=-1 && box.x+box.width<=width+1);
        if (mobile) {
            await button('Edit Total').tap();
            await tab('Advanced').tap();
            await page.getByText('Footer format',{exact:true}).waitFor();
        } else {
            const cell=palette.locator('tbody tr[data-row]').nth(4).locator('[data-field=format]').first();
            for (const value of ['0.0x','#,###.00']) {
                await cell.dblclick();
                const input=palette.locator('input:visible:not([type=checkbox])').first();
                await input.fill(value);
                await input.press('Enter');
                await palette.getByText('Invalid format for Total.',{exact:true}).waitFor({state:value==='0.0x'?'visible':'hidden'});
                assert.equal(await amounts.count(),5);
            }
            await tab('Column sets').click();
            await button('Add column set').click();
            const ask=page.locator('dialog.gramlot-ask input');
            await ask.nth(0).fill('tot');
            await ask.nth(1).fill('Totals');
            await button('Confirm').click();
            for (const [field,color] of [['styles_columnset','rgb(201,26,0)'],['styles_cells','rgba(255,107,107,0.3)']]) {
                await palette.locator('td[data-field='+field+'] button:visible').first().click();
                const bg=page.getByPlaceholder('rgb / rgba').nth(1);
                await bg.fill(color);
                await bg.press('Tab');
                assert.equal(await page.locator('[aria-invalid=true]:visible').count(),0);
                await tab('Column sets').click();
            }
            await tab('Columns').click();
            for (let i=4;i<7;i++) {
                const set=palette.locator('td[data-field=columnset]').nth(i);
                await set.dblclick();
                const input=palette.locator('input:visible:not([type=checkbox])').first();
                await input.fill('tot');
                await input.press('ArrowDown');
                await input.press('Enter');
                await set.getByText('tot',{exact:true}).first().waitFor();
            }
            await button('Edit Total').click();
            await tab('Range').click();
            await page.locator('td[data-field=condition]:visible').first().dblclick();
            const condition=page.locator('gramlot-grid input:visible:not([type=checkbox])').first();
            await condition.fill('value<10000');
            await condition.press('Enter');
            await button('Save').click();
            await tab('Range').waitFor({state:'hidden'});
            await button('Edit State').click();
            await tab('General').click();
            await page.getByText('Subtotals',{exact:true}).click();
            await button('Save').click();
            const sum=grid.locator('tr[part=subtotal] td[data-field=total]');
            await sum.waitFor();
            assert.equal(await sum.textContent(),totals[0]);
            await palette.getByRole('button',{name:'Close window'}).click();
            await choose('Save view');
            await ask.first().fill('Invoice');
            await button('Confirm').click();
            await ask.first().waitFor({state:'hidden'});
            await start();
            await choose('Load view');
            await button('Confirm').click();
            const band=grid.locator('th[scope=colgroup]');
            await band.waitFor();
            assert.equal(await sum.textContent(),totals[0]);
            assert.equal(await band.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(201, 26, 0)');
            assert.equal(await amounts.first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(255, 107, 107, 0.3)');
            assert.deepEqual(await colors(),[red,red,red,base,green]);
            await band.click({modifiers:['Shift'],delay:700});
            await ask.first().fill('Amounts');
            await button('Confirm').click();
            await grid.getByText('Amounts',{exact:true}).waitFor();
        }
    }
    assert.deepEqual(errors,[]);
    await page.close();
}

for (const engine of [chromium,webkit]) {
    const browser=await engine.launch();
    try {
        for (const lang of ['en-US','it-IT']) for (const width of [1320,390]) {
            await qualify(browser,width,lang);
            console.log(engine.name(),lang,width,'passed');
        }
    } finally { await browser.close(); }
}
