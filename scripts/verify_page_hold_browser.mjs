/** Real-browser check of the page hold during the start (issue #126) on the fixture page startup-hold, through
 * the Python and the JavaScript GramlotFileServer of the core:
 * node scripts/verify_page_hold_browser.mjs PLAYWRIGHT_ENTRY [ENGINE …]. Build the runtime first.
 * The page has two startup calls in sequence (500 ms, then 200 ms). The check samples every animation frame, in
 * the light and in the dark mode of the system: from the first frame the document has the theme background
 * of the mode (never white in the dark mode) and the body stays transparent until both values are in the page;
 * the loading indicator shows only after its delay of 300 ms; the page then fades in and keeps no marker or style
 * of the hold. The two servers run also with a policy that allows only the hashes of the static styles.
 */
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {startServers} from './fixture_servers.mjs';
import {createHash} from 'node:crypto';
import {pageLoadingStyle} from '../js/src/page-loading.js';
import {themeBackgroundStyles} from '../js/src/server/theme-backgrounds.js';
import {mobileEnvironmentStyle} from '../js/src/mobile-environment.js';

const [playwrightEntry, ...engines] = process.argv.slice(2);
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_page_hold_browser.mjs PLAYWRIGHT_ENTRY [ENGINE …]');
const playwright = await import(pathToFileURL(playwrightEntry));
const fixtures = fileURLToPath(new URL('../js/tests/fixtures/live/', import.meta.url));
// A host with a strict policy for style elements adds the hashes of the static styles of the starting HTML.
const hash = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
const STRICT_STYLES = `default-src 'self'; script-src 'self' 'nonce-{nonce}' 'unsafe-eval'; style-src-attr 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; ` +
    `style-src-elem 'self' ${[pageLoadingStyle, themeBackgroundStyles['gramlot-base'], mobileEnvironmentStyle].map(hash).join(' ')}`;
const servers = [...await startServers(fixtures), ...(await startServers(fixtures, {csp: STRICT_STYLES}))
    .map(([language, server]) => [`${language} strict-styles`, server])];

// The theme background of gramlot-base in each mode of the system, as getComputedStyle gives it.
const BACKGROUNDS = {light: 'rgb(255, 255, 255)', dark: 'rgb(20, 20, 20)'};

// Runs in the page before its scripts: one sample per animation frame until the marker is removed, and one
// sample at each change of the marker.
const SAMPLER = () => {
    window.holdSamples = [];
    const start = performance.now();
    const take = () => {
        const root = document.documentElement;
        const body = document.body;
        const after = root ? getComputedStyle(root, '::after') : null;
        // The start time of the delay animation: the timeline time of the frame in which the hold style applies.
        const appear = document.getAnimations?.().find(animation => animation.animationName === 'gramlot-loading-appear');
        window.holdSamples.push({
            time: Math.round(performance.now() - start),
            at: performance.now(),
            appearStart: appear?.startTime ?? null,
            marker: root?.getAttribute('data-gramlot-loading') ?? null,
            background: root ? getComputedStyle(root).backgroundColor : null,
            visible: body ? getComputedStyle(body).opacity !== '0' : false,
            inert: body ? getComputedStyle(body).pointerEvents === 'none' : false,
            indicator: after !== null && after.content !== 'none' && after.content !== 'normal' && after.opacity !== '0',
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
        for (const [language, server] of servers) for (const [mode, saved] of [
            ['light', null], ['dark', null], ['light', 'dark'], ['dark', 'light'],
            ['light', 'auto'], ['dark', 'auto']
        ]) {
            const expected = saved && saved !== 'auto' ? saved : mode;
            const label = `${engineName} ${language} ${mode} saved=${saved}`;
            const page = await browser.newPage({colorScheme: mode});
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
            if (saved) await page.addInitScript(theme => {
                localStorage.setItem('gramlot.index.theme:' + location.pathname,
                    JSON.stringify({style:{name:'Standard'},theme}));
            }, saved);
            await page.addInitScript(SAMPLER);
            await page.goto(`${server.url}/startup-hold`);
            await page.waitForFunction(() => window.gramlot?.state === 'started'
                && !document.documentElement.hasAttribute('data-gramlot-loading'), null, {timeout: 10000});
            // The starting HTML holds the page: the first frame has the marker and the theme background of the mode.
            const samples = await page.evaluate(() => window.holdSamples);
            assert.deepEqual([samples[0].marker, samples[0].background], ['hidden', BACKGROUNDS[expected]],
                `${label}: the first frame is held, with the theme background`);
            const held = samples.filter(sample => sample.marker !== null);
            assert.deepEqual(held.filter(sample => sample.background !== BACKGROUNDS[expected]), [],
                `${label}: the theme background while the page is held`);
            if (expected === 'dark') assert.ok(samples.every(sample => sample.background !== 'rgb(255, 255, 255)'), `${label}: no white frame`);
            const shown = samples.filter(sample => sample.visible);
            assert.ok(shown.length > 0, `${label}: the page shows`);
            assert.deepEqual(shown.filter(sample => sample.detail !== 'detail of ready'), [],
                `${label}: the body is visible only when both startup calls are in the page`);
            assert.ok(samples.some(sample => sample.marker === 'waiting' && sample.indicator && !sample.visible && sample.inert),
                `${label}: the loading indicator shows during the wait, over a transparent body inert to the pointer: ` +
                JSON.stringify(samples.filter(sample => sample.marker === 'waiting').slice(0, 3)));
            const indicated = samples.filter(sample => sample.indicator);
            assert.ok(indicated.every(sample => ['hidden', 'waiting'].includes(sample.marker)), `${label}: indicator only while held`);
            // The CSS delay runs from the start time of the animation, not from the start of the sampler: the
            // browser can give the animation the time of a frame that began before the sampler ran.
            const appearStart = samples.find(sample => sample.appearStart !== null)?.appearStart;
            assert.equal(typeof appearStart, 'number', `${label}: the delay animation of the indicator has a start time`);
            // 1 ms covers the coarsening of the browser clocks.
            assert.ok(indicated[0].at >= appearStart + 300 - 1, `${label}: the indicator after its delay of 300 ms ` +
                `(${(indicated[0].at - appearStart).toFixed(1)} ms after the animation start)`);
            assert.ok(samples.some(sample => sample.marker === 'revealing' && sample.visible), `${label}: the page fades in`);
            assert.deepEqual(await page.evaluate(style => ({
                pointerEvents: getComputedStyle(document.body).pointerEvents,
                opacity: getComputedStyle(document.body).opacity,
                status: document.getElementById('status').textContent,
                holdStyles: [...document.querySelectorAll('style')].filter(element => element.textContent === style).length,
            }), pageLoadingStyle), {pointerEvents: 'auto', opacity: '1', status: 'ready', holdStyles: 0}, `${label}: final state`);
            assert.deepEqual(errors, [], label);
            const first = shown[0].time;
            console.log(`PASS ${label}: ${samples.length} samples, first frame ${samples[0].background} at ${samples[0].time} ms, ` +
                `indicator at ${indicated[0].time} ms (${(indicated[0].at - appearStart).toFixed(1)} ms after its animation start), page shown at ${first} ms with both startup values`);
            await page.close();
        }
        await browser.close();
        browser = null;
    }
} finally {
    await browser?.close();
    for (const [, server] of servers) server.close();
}
