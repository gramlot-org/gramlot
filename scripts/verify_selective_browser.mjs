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
                const requests = [], errors = [];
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
                await page.close();
            }
        } finally { await browser.close(); }
    }
} finally { for (const [,server] of servers) server.close(); }
