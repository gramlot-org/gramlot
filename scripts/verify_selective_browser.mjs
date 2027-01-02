/** Check actual HTTP imports on both core fixture servers, without injecting Source. */
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {startServers} from './fixture_servers.mjs';
import {standardCollections} from '../js/dist/standard-collections.js';

const [entry,...engines] = process.argv.slice(2);
const playwright = await import(pathToFileURL(entry));
// A same-name JS module next to a Python page is an automatic companion.
const pages = language => fileURLToPath(new URL('../js/tests/fixtures/selective/'+language+'/',import.meta.url));
const servers = await startServers({py:pages('py'),js:pages('js')});
try {
    for (const engine of engines) {
        const browser = await playwright[engine].launch();
        try {
            for (const [language,server] of servers) {
                const page = await browser.newPage();
                const requests = [], errors = [], authoring = [];
                page.on('request', request => {
                    const path = new URL(request.url()).pathname;
                    if (path.includes('/authoring/')) authoring.push(path);
                });
                page.on('request', request => requests.push(new URL(request.url()).pathname));
                page.on('pageerror', error => errors.push(error.message));
                await page.goto(server.url+'/minimal');
                await page.locator('#ready').waitFor({state:'attached'});
                assert.deepEqual(requests.filter(path=>path.includes('/gramlot/collections/')),[]);
                requests.length = 0;
                await page.goto(server.url+'/selective');
                await page.locator('#later input').waitFor();
                const implementations = requests.filter(path=>path.endsWith('/implementation.js'));
                assert.deepEqual(implementations.map(path=>path.split('/')[3]).sort(),['inputs','tree']);
                assert.ok(requests.indexOf(implementations[0]) > requests.lastIndexOf('/gramlot/rpc'));
                assert.equal(await page.locator('#later input').inputValue(),'Ada');
                // Explicit imports after the traffic assertions check the entire delivered graph.
                await page.evaluate(async records => {
                    for (const {name,buildId} of records) {
                        const module = await import('@gramlot/collections/'+name);
                        if (module.buildId !== buildId || module.default.name !== name) throw Error(name);
                        const active = window.gramlot.getCollection(name);
                        if (active && active !== module.default) throw Error('duplicate '+name);
                    }
                },standardCollections.map(({name,buildId})=>({name,buildId})));
                assert.deepEqual(errors,[]);
                assert.ok(!requests.some(path=>path.includes('/authoring/')));
                console.log(engine,language,'minimal, remote, identities',standardCollections.length);
                assert.deepEqual(requests.filter(path=>path.includes('/runtime/')),[]);
                // Set the document language before the first module script. Keep the
                // real server bootstrap, RPC answers and installed dictionaries.
                await page.addInitScript(() => document.addEventListener('readystatechange',()=>{
                    if (document.readyState === 'interactive') document.documentElement.lang = 'it';
                }));
                requests.length = 0;
                await page.goto(server.url+'/selective');
                await page.locator('#later input').waitFor();
                const assets = () => requests.filter(path=>path.includes('/themes/runtime/')).map(path=>path.split('/').pop());
                assert.deepEqual(assets().sort(),['common-it.json','fields-it.json']);
                assert.deepEqual(await page.evaluate(async () => {
                    const {sharedModules} = await import('@gramlot/gramlot');
                    return [sharedModules['./components/navigation-messages.js'].navigationText(document,'Tree'),
                        sharedModules['./components/choices.js'].choiceText({language:'it'},'Options')];
                }),['Albero','Opzioni']);
                await page.evaluate(async () => {
                    const {dom,data} = window.gramlot;
                    dom.mountIndexTheme('test');
                    data.setItem('test.palette','green');
                    data.setItem('test.appearance','outlined');
                    await dom._themeReady();
                });
                await page.waitForFunction(()=>window.gramlot.data.getItem('test.palette') === 'green' &&
                    [...document.querySelectorAll('style')].some(s=>s.textContent.includes('--')));
                assert.deepEqual(assets().filter(name=>name.endsWith('.css')).sort(),
                    ['appearanceStyles-outlined.css','paletteStyles-green.css']);
                await page.evaluate(async () => {
                    const {dom,data} = window.gramlot;
                    data.setItem('test.palette','red');
                    data.setItem('test.palette','green');
                    await dom._themeReady();
                });
                await page.waitForLoadState('networkidle');
                assert.equal(await page.evaluate(()=>window.gramlot.data.getItem('test.palette')),'green');
                assert.equal(assets().filter(name=>name==='paletteStyles-green.css').length,1);
                assert.deepEqual(errors,[]);
                assert.deepEqual(authoring, []);
                await page.close();

                const demo = await browser.newPage();
                demo.on('pageerror', error => { console.error(error); errors.push(error.message); });
                demo.on('response', response => {
                    const path = new URL(response.url()).pathname;
                    if (path.includes('/authoring/')) authoring.push(path);
                    if (!response.ok()) console.error(path, response.status());
                });
                const response = await demo.goto(server.url+'/catalog');
                if (!response.ok()) throw new Error(await response.text());
                const catalog = demo.locator('gramlot-catalog');
                await catalog.getByRole('searchbox',{name:'Search components'}).fill('horizontalSlider');
                const slider = '/themes/authoring/v1/inputs/horizontalSlider';
                await catalog.getByRole('treeitem',{name:'horizontalSlider',exact:true}).first().click();
                await catalog.getByText('A bounded numeric range displayed horizontally.',{exact:false}).first().waitFor();
                assert.deepEqual(authoring.sort(), ['/themes/authoring/catalog.css','/themes/authoring/catalog.js',slider+'.json']);
                await catalog.getByRole('tab',{name:'Examples',exact:true}).click();
                const volume = catalog.locator('gramlot-horizontal-slider input[type=range]:visible');
                await catalog.getByText('Volume',{exact:true}).first().waitFor();
                await volume.waitFor();
                assert.equal(await volume.inputValue(),'40');
                assert.deepEqual(authoring.slice(3), [slider+'.js']);
                assert.deepEqual(errors,[]);
                console.log(engine,language,'Catalog, guide and example on demand');
                await demo.close();
            }
        } finally { await browser.close(); }
    }
} finally { for (const [,server] of servers) server.close(); }
