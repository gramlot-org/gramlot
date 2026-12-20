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
const towns = [
    {id:1,name:'Pine Bay',region:'East',country:'Italy'},
    {id:2,name:'Lake Hill',region:null,country:'Italy'},
    {id:3,name:'Lake Vale',region:'West',country:'Italy'}
];
window.forecasts = [];
window.lookups = [];
towns.forEach((row,i) => Object.freeze(Object.assign(row,{weather:i === 2 ? 'snow' : 'sun'})));
window.towns = Object.freeze(towns);
app.src.logicRegistry.register(class Logic {
    matchesWeather(node, {record, weather}) {
        return record.detailPending || !weather || weather === 'any' || record.weather === weather;
    }
}, {resource:'test:weather'});
app.rpc.call = async (kind, method, kw) => {
    if (method === 'outlook') {
        window.forecasts.push(kw.place_id);
        return 'Sunny in ' + towns.find(row => row.id === kw.place_id).name;
    }
    if (method === 'cities') {
        window.cityQueries = (window.cityQueries || 0) + 1;
        await new Promise(resolve => window.finishCities = resolve);
        return {rows:Array.from({length:kw.limit},(_,i) =>
            ({id:i+1,name:'City '+(i+1),weather:i<6?'sun':'rain'})),identifier:'id',caption:'name'};
    }
    if (method === 'placeWeather') {
        window.detailKeys = JSON.parse(kw.keys);
        await new Promise(resolve => window.finishWeather = resolve);
        return {rows:towns.slice(1).reverse()};
    }
    if (method !== 'searchPlaces') throw new Error(method);
    window.lookups.push(kw);
    if (kw.select_qs === 'Pine' || kw.select_qs === 'La') {
        await new Promise(resolve => window[kw.select_qs] = resolve);
    }
    const rows = towns.filter(row => 'select_id' in kw ? row.id === kw.select_id : row.name.includes(kw.select_qs));
    if (kw.select_progressive) {
        return {rows:rows.map(row => ({...row,weather:null,detailKey:row.id,detailPending:true})),
            identifier:'id',caption:'name'};
    }
    return {rows:Object.freeze(rows), identifier:'id', caption:'name', columns:['name','weather'], headers:['Town','Sky']};
};
pane.remoteSelect({value:'^.place', select_method:'searchPlaces', lbl:'Place', searchDelay:30, disabled:'^.locked',
    template:'<b>{name}</b><br><small>{region} · {country}</small>', templateNull:'—'});
pane.remoteSelect({value:'^.destination', select_method:'searchPlaces', lbl:'Destination', searchDelay:0,
    filter:'matchesWeather', filter_weather:'^.weather', condition_country:'IT', auxColumns:'name,weather',
    selectedCaption:'.caption'});
pane.remoteSelect({value:'^.literal', select_method:'searchPlaces', lbl:'Literal', searchDelay:0,
    filter:'matchesWeather', filter_weather:'snow'});
pane.remoteSelect({value:'^.progressive', select_method:'searchPlaces', lbl:'Progressive', searchDelay:0,
    filter:'matchesWeather', filter_weather:'^.weather', enrich_method:'placeWeather',
    template:'<b>{name}</b><small>{weather}</small>', templateNull:'—'});
pane.dataSetter({destination_path:'.cap',value:3});
pane.remoteSelect({value:'^.city',select_method:'cities',lbl:'City',placeholder:'Find a city',
    filter:'matchesWeather',filter_weather:'^.weather',limit:12,maxResults:'^.cap'});
pane.dataRpc({method:'outlook', place_id:'^.place', result_path:'.forecast'});
pane.span('^.forecast');
app.src.startSource(builder.toTytx());
window.app = app;
`}});
const browser = await chromium.launch();
async function verifyPopup(width) {
    const page = await browser.newPage({colorScheme:'dark', viewport:{width, height:800}});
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
    const hill = page.getByRole('option', {name:'Lake Hill'});
    assert.equal(await hill.locator('small').textContent(), '— · Italy');
    await input.press('Tab');
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.place')), 1);
    await input.fill('Lake');
    const vale = page.getByRole('option', {name:'Lake Vale'});
    assert.equal(await vale.locator('b').textContent(), 'Lake Vale');
    assert.equal(await vale.locator('small').textContent(), 'West · Italy');
    const box = await vale.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= width);
    const lookups = await page.evaluate(() => window.lookups);
    assert.equal(lookups[0].select_id, 1);
    assert.equal(lookups.at(-1).select_qs, 'Lake');
    for (const kw of lookups) assert.equal(kw.hiddenColumns, 'name,region,country');
    await input.press('ArrowDown');
    assert.deepEqual(await page.evaluate(() => window.forecasts), []);
    await input.press('Enter');
    await page.getByText('Sunny in Lake Vale').waitFor();
    assert.equal(await input.inputValue(), 'Lake Vale');
    await page.evaluate(() => window.app.data.setItem('weather.locked', true));
    assert.equal(await input.isDisabled(), true);
    assert.deepEqual(await page.evaluate(() => window.forecasts), [3]);
    const destination = page.getByRole('combobox', {name:'Destination'});
    const set = (key, value) => page.evaluate(([key,value]) => window.app.data.setItem('weather.'+key,value), [key,value]);
    const requests = () => page.evaluate(() => window.lookups.length);
    const options = page.getByRole('option');
    const before = await requests();
    await set('weather','snow');
    await set('destination',1);
    await page.waitForFunction(() => window.app.data.getItem('weather.caption') === 'Pine Bay');
    assert.equal(await destination.inputValue(),'Pine Bay');
    await destination.fill('Pine');
    await page.waitForFunction(() => window.Pine);
    await destination.fill('La');
    await page.waitForFunction(() => window.La);
    await set('weather','sun');
    await page.evaluate(() => window.La());
    await options.filter({hasText:'Lake Hill'}).waitFor();
    await page.evaluate(() => window.Pine());
    assert.equal(await options.count(),2); // Clear selection and one matching record.
    assert.match(await options.last().textContent(), /Sky.*sun/);
    await set('weather','snow');
    assert.match(await options.last().textContent(), /Lake Vale.*Sky.*snow/);
    await set('weather','rain');
    assert.deepEqual(await options.allTextContents(),['Clear selection']);
    await page.getByRole('status').filter({hasText:'No matches for this filter'}).waitFor();
    await set('weather','any');
    assert.equal(await options.count(),3);
    assert.equal(await requests(),before+3);
    const args = await page.evaluate(() => window.lookups.at(-1));
    assert.equal(args.country,'IT');
    assert.equal(args.select_qs,'La');
    for (const key of ['filter','filter_weather','weather']) assert.ok(!(key in args));
    assert.deepEqual(await page.evaluate(() => ['destination','caption'].map(k => window.app.data.getItem('weather.'+k))),[1,'Pine Bay']);
    assert.equal(await destination.inputValue(),'La');
    assert.equal(await destination.evaluate(input => input.getRootNode().activeElement === input),true);
    await set('weather','snow');
    await destination.press('ArrowDown');
    await destination.press('Enter');
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.destination')),3);
    await destination.press('ArrowDown');
    await options.first().click();
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.destination')),null);
    await page.getByRole('combobox',{name:'Literal'}).fill('Lake');
    await options.filter({hasText:'Lake Vale'}).waitFor();
    assert.deepEqual(await options.allTextContents(),['Clear selection','Lake Vale']);
    const progressive = page.getByRole('combobox',{name:'Progressive'});
    await progressive.fill('Lake');
    await page.waitForFunction(() => window.finishWeather);
    assert.deepEqual(await page.evaluate(() => window.detailKeys),[2,3]);
    assert.deepEqual(await options.locator('small').allTextContents(),['—','—']);
    const searches = await requests();
    await page.evaluate(() => window.finishWeather());
    await options.locator('small').filter({hasText:'snow'}).waitFor();
    assert.deepEqual(await options.locator('b').allTextContents(),['Lake Vale']);
    await set('weather','sun');
    await options.locator('small').filter({hasText:'sun'}).waitFor();
    assert.deepEqual(await options.locator('b').allTextContents(),['Lake Hill']);
    assert.equal(await requests(),searches);
    await progressive.press('ArrowDown');
    await progressive.press('Enter');
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.progressive')),2);
    await set('weather','rain');
    const city = page.getByRole('combobox',{name:'City'});
    await city.fill('City');
    await page.getByRole('status').filter({hasText:'Searching…'}).waitFor();
    assert.equal(await options.count(),0);
    await page.evaluate(() => window.finishCities());
    await options.filter({hasText:'City 9'}).waitFor();
    assert.deepEqual(await options.allTextContents(),['Clear selection','City 7','City 8','City 9']);
    await set('cap',1);
    assert.deepEqual(await options.allTextContents(),['Clear selection','City 7']);
    await set('weather','snow');
    await page.getByRole('status').filter({hasText:'No matches for this filter'}).waitFor();
    assert.deepEqual(await options.allTextContents(),['Clear selection']);
    await set('cap',3);
    await set('weather','rain');
    assert.equal(await page.evaluate(() => window.cityQueries),1);
    assert.equal(await page.getByRole('option',{selected:true}).textContent(),'City 7');
    await city.press('ArrowDown');
    await city.press('Enter');
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.city')),8);
    const clear = page.locator('gramlot-remote-select').filter({has:city}).locator('.choice-clear');
    const icon = clear.locator('svg');
    const style = () => icon.evaluate(el => [getComputedStyle(el).backgroundColor,getComputedStyle(el).stroke]);
    const colors = await style();
    assert.deepEqual(colors,['rgb(226, 229, 231)','rgb(80, 89, 96)']);
    await clear.hover();
    assert.deepEqual(await style(),colors);
    await clear.click();
    assert.equal(await city.inputValue(),'');
    assert.equal(await city.getAttribute('placeholder'),'Find a city');
    assert.equal(await page.evaluate(() => window.app.data.getItem('weather.city')),null);
    await clear.waitFor({state:'hidden'});
    assert.deepEqual(await page.evaluate(() => window.towns.map(row => row.weather)),['sun','sun','snow']);
    assert.deepEqual(errors, []);
    await page.close();
}
try {
    for (const width of [390, 1440]) await verifyPopup(width);
} finally {
    await browser.close();
}
