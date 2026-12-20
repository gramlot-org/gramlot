import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {chromium} from 'playwright';
import {fileURLToPath} from 'node:url';

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot, GramlotBuilder} from './index.js';
import inputs from './components/inputs.js';
const collections = [inputs];
const app = new Gramlot({document, transport:false, collections});
const builder = new GramlotBuilder(null,{collections});
const pane = builder.root.div({datapath:'weather'});
pane.dataSetter({destination_path:'.place', value:1});
const towns = [{id:1,name:'Pine Bay'}, {id:2,name:'Lake Hill'}, {id:3,name:'Lake Vale'}];
window.forecasts = [];
app.rpc.call = async (kind, method, kw) => {
    if (method === 'outlook') {
        window.forecasts.push(kw.place_id);
        return 'Sunny in ' + towns.find(row => row.id === kw.place_id).name;
    }
    if (method !== 'searchPlaces') throw new Error(method);
    const rows = towns.filter(row => 'select_id' in kw ? row.id === kw.select_id : row.name.includes(kw.select_qs));
    return {rows, identifier:'id', caption:'name'};
};
pane.remoteSelect({value:'^.place', select_method:'searchPlaces', lbl:'Place', searchDelay:30, disabled:'^.locked'});
pane.dataRpc({method:'outlook', place_id:'^.place', result_path:'.forecast'});
pane.span('^.forecast');
app.src.startSource(builder.toTytx());
window.app = app;
`}});
const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.setDefaultTimeout(5000);
    await page.route('https://weather.test/**', route => route.fulfill(route.request().url().endsWith('/app.js')
        ? {contentType:'text/javascript', body:bundle.outputFiles[0].text}
        : {contentType:'text/html', body:'<main id="gramlot-root"></main><script type="module" src="/app.js"></script>'}));
    await page.goto('https://weather.test/');
    assert.deepEqual(errors, []);
    const input = page.getByRole('combobox', {name:'Place'});
    assert.equal(await input.inputValue(), 'Pine Bay');
    await input.fill('Lake Hill');
    await page.getByRole('option', {name:'Lake Hill'}).waitFor();
    await input.press('Tab');
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.place')), 1);
    await input.fill('Lake');
    await page.getByRole('option', {name:'Lake Vale'}).waitFor();
    await input.press('ArrowDown');
    assert.deepEqual(await page.evaluate(() => window.forecasts), []);
    await input.press('Enter');
    await page.getByText('Sunny in Lake Vale').waitFor();
    await page.evaluate(() => window.app.data.setItem('weather.locked', true));
    assert.equal(await input.isDisabled(), true);
    assert.deepEqual(await page.evaluate(() => window.forecasts), [3]);
    assert.deepEqual(errors, []);
} finally {
    await browser.close();
}
