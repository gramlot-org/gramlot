/** Real-browser check of the page hold during the start (issue #126) on the fixture page startup-hold, through
 * the Python and the JavaScript GramlotFileServer of the core:
 * node scripts/verify_page_hold_browser.mjs PLAYWRIGHT_ENTRY [ENGINE …]. Build the runtime first.
 * The page has two startup calls in sequence (500 ms, then 200 ms). The check samples every animation frame:
 * from the start of the bootstrap the body stays transparent until both values are in the page, the loading indicator shows during the wait, and
 * the page then fades in and keeps no marker or style of the hold.
 */
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {startServers} from './fixture_servers.mjs';

const [playwrightEntry, ...engines] = process.argv.slice(2);
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_page_hold_browser.mjs PLAYWRIGHT_ENTRY [ENGINE …]');
const playwright = await import(pathToFileURL(playwrightEntry));
const servers = await startServers(fileURLToPath(new URL('../js/tests/fixtures/live/', import.meta.url)));

// Runs in the page before its scripts: one sample per animation frame until the marker is removed, and one
// sample at each change of the marker.
const SAMPLER = () => {
    window.holdSamples = [];
    const start = performance.now();
    const take = () => {
        const root = document.documentElement;
        const body = document.body;
        const after = getComputedStyle(root, '::after');
        window.holdSamples.push({
            time: Math.round(performance.now() - start),
            marker: root.getAttribute('data-gramlot-loading'),
            visible: body ? getComputedStyle(body).opacity !== '0' : false,
            inert: body ? getComputedStyle(body).pointerEvents === 'none' : false,
            indicator: after.content !== 'none' && after.content !== 'normal',
            detail: document.getElementById('detail')?.textContent ?? '',
        });
    };
    const frame = () => {
        take();
        if (!window.gramlot || document.documentElement.hasAttribute('data-gramlot-loading')) requestAnimationFrame(frame);
    };
    new MutationObserver(take).observe(document, {subtree: true, attributes: true, attributeFilter: ['data-gramlot-loading']});
    requestAnimationFrame(frame);
};

let browser;
try {
    for (const engineName of engines.length ? engines : ['chromium']) {
        browser = await playwright[engineName].launch({headless: true});
        for (const [language, server] of servers) {
            const label = `${engineName} ${language}`;
            const page = await browser.newPage();
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
            await page.addInitScript(SAMPLER);
            await page.goto(`${server.url}/startup-hold`);
            await page.waitForFunction(() => window.gramlot?.state === 'started'
                && !document.documentElement.hasAttribute('data-gramlot-loading'), null, {timeout: 10000});
            // The frames before the bootstrap module runs show an empty body: the hold starts with the marker.
            const all = await page.evaluate(() => window.holdSamples);
            const samples = all.slice(all.findIndex(sample => sample.marker !== null));
            assert.ok(all.slice(0, all.length - samples.length).every(sample => sample.detail === ''),
                `${label}: nothing of the page before the hold`);
            const shown = samples.filter(sample => sample.visible);
            assert.ok(shown.length > 0, `${label}: the page shows`);
            assert.deepEqual(shown.filter(sample => sample.detail !== 'detail of ready'), [],
                `${label}: the body is visible only when both startup calls are in the page`);
            assert.ok(samples.some(sample => sample.marker === 'waiting' && sample.indicator && !sample.visible && sample.inert),
                `${label}: the loading indicator shows during the wait, over a transparent body inert to the pointer: ` +
                JSON.stringify(samples.filter(sample => sample.marker === 'waiting').slice(0, 3)));
            assert.ok(samples.every(sample => sample.marker === 'waiting' || !sample.indicator), `${label}: indicator only while waiting`);
            assert.ok(samples.some(sample => sample.marker === 'revealing' && sample.visible), `${label}: the page fades in`);
            assert.deepEqual(await page.evaluate(() => ({
                pointerEvents: getComputedStyle(document.body).pointerEvents,
                opacity: getComputedStyle(document.body).opacity,
                status: document.getElementById('status').textContent,
                holdStyles: [...document.querySelectorAll('style')].filter(style => style.textContent.includes('data-gramlot-loading')).length,
            })), {pointerEvents: 'auto', opacity: '1', status: 'ready', holdStyles: 0}, `${label}: final state`);
            assert.deepEqual(errors, [], label);
            const first = shown[0].time, waiting = samples.find(sample => sample.marker === 'waiting').time;
            console.log(`PASS ${label}: ${samples.length} samples, indicator at ${waiting} ms, page shown at ${first} ms with both startup values`);
            await page.close();
        }
        await browser.close();
        browser = null;
    }
} finally {
    await browser?.close();
    for (const [, server] of servers) server.close();
}
