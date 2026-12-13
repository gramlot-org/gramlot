/** Real-browser check of the JSONL RPC answer (issue #290) on the Python and the JavaScript GramlotFileServer of the
 * core: node scripts/verify_server_parity_browser.mjs PLAYWRIGHT_ENTRY. Build the runtime first.
 *
 * Parity. Both servers serve the page js/tests/fixtures/parity/mixed-text (mixed text, nested elements, typed
 * attributes, a remote Source fragment, no void element). In Chromium the check reads the answer of every
 * source call: the texts of the two servers are the same, byte for byte. Only the fields of line 1 that change
 * at each call are removed before the comparison: `id` (the browser makes it) and `pageId` (the server makes it).
 * The answers hold no resolver, so no signature is removed. The check then compares the Source that the browser
 * built from each server: structure, labels, tags, node and value classes, typed attributes and values.
 *
 * Memory. The JavaScript server serves a page of ROWS rows. The check reads the JS heap of Chromium (CDP
 * Runtime.getHeapUsage) every SAMPLE_MS while the page loads, three times, and takes the median of the
 * peaks of the total and of the used heap. The check fails when a peak is higher than its limit, the value
 * of develop on the same page plus 15 %.
 * With --checkout DIR the script measures only the memory, on the servers of the checkout DIR (built), and
 * prints the numbers: use it on a detached worktree of origin/develop to compare.
 */
import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROWS = 10000;
const SAMPLE_MS = 5;
const RUNS = 3;
// develop f090598c (one-line TYTX, the base of #290) on the same page, Chromium on macOS, median of three runs,
// measured twice: total heap peak 96.7 MB, used heap peak 60.6-60.8 MB, used after GC 27.6 MB. #290 measured
// 98.7-99.1 MB, 34.6-38.3 MB and 27.7 MB. The limits are the develop values plus 15 %.
const TOTAL_PEAK_LIMIT_MB = 111;
const USED_PEAK_LIMIT_MB = 70;

const args = process.argv.slice(2);
const checkoutIndex = args.indexOf('--checkout');
const checkout = checkoutIndex === -1 ? fileURLToPath(new URL('../', import.meta.url)) : args.splice(checkoutIndex, 2)[1];
const [playwrightEntry] = args;
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_server_parity_browser.mjs PLAYWRIGHT_ENTRY [--checkout DIR]');
const playwright = await import(pathToFileURL(playwrightEntry));
const {startServers} = await import(pathToFileURL(join(checkout, 'scripts/fixture_servers.mjs')));

/** The text of a source answer without the fields of line 1 that change at each call. */
function stableAnswer(text) {
    const [first, ...rest] = text.split('\n');
    const line = JSON.parse(first);
    const envelope = line.__envelope ?? line;
    delete envelope.id;
    delete envelope.pageId;
    return [JSON.stringify(line), ...rest].join('\n');
}

/** Runs in the page: the built Source as plain records, with the TYTX text of every attribute and scalar value. */
const DESCRIBE_SOURCE = async () => {
    const {sharedModules} = await import('/assets/gramlot.js');
    const {toTytx} = sharedModules['@genrojs/tytx'];
    const describe = bag => bag.getNodes().map(node => {
        const value = node.getValue(true);
        const branch = value !== null && typeof value === 'object' && typeof value.getNodes === 'function';
        return {
            label: node.label, tag: node.nodeTag, node: node.constructor.name,
            value: branch ? value.constructor.name : toTytx(value), attributes: toTytx({...node.attr}),
            children: branch ? describe(value) : null,
        };
    });
    return describe(window.gramlot.src.source);
};

async function verifyParity(browser) {
    const fixtures = fileURLToPath(new URL('../js/tests/fixtures/parity/', import.meta.url));
    const servers = await startServers(fixtures);
    const answers = {}, sources = {};
    try {
        for (const [language, server] of servers) {
            const page = await browser.newPage();
            const errors = [], texts = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('response', async response => {
                const body = response.request().postData() ?? '';
                if (response.url().endsWith('/gramlot/rpc') && body.includes('"contentType":"source"')) {
                    texts.push(response.text().then(text => [JSON.parse(body).name, response.headers()['content-type'], text]));
                }
            });
            await page.goto(`${server.url}/mixed-text`);
            await page.waitForFunction(() => window.gramlot?.state === 'started' && document.getElementById('details'), null, {timeout: 10000});
            answers[language] = await Promise.all(texts);
            sources[language] = await page.evaluate(DESCRIBE_SOURCE);
            assert.deepEqual(errors, [], `${language}: page errors`);
            await page.close();
        }
    } finally {
        for (const [, server] of servers) server.close();
    }
    assert.deepEqual(answers.py.map(([name]) => name), ['main', 'details'], 'the source calls of the page');
    for (const [index, [name, kind, text]] of answers.py.entries()) {
        assert.equal(kind, 'application/jsonl', `py ${name}: media type`);
        assert.equal(answers.js[index][1], 'application/jsonl', `js ${name}: media type`);
        assert.equal(stableAnswer(answers.js[index][2]), stableAnswer(text), `${name}: the same answer text from both servers`);
    }
    assert.ok(answers.py[0][2].includes('"_text":"Hello "'), 'the main answer holds the mixed text');
    assert.deepEqual(sources.js, sources.py, 'the browser builds the same Source from both servers');
    console.log(`parity: ${answers.py.length} source answers byte-identical; built Source identical`);
}

/** The page of the memory check: ROWS rows with typed attributes, JavaScript only. It is written in a temporary
 * folder, so it imports the Page class from the file of the measured checkout. */
const LARGE_PAGE = `import {Page as BasePage} from ${JSON.stringify(pathToFileURL(join(checkout, 'js/src/server/page.js')).href)};

export class Page extends BasePage {
    static title = 'Large Source';

    main(root) {
        const rows = root.div({id: 'rows'});
        for (let index = 0; index < ${ROWS}; index++) {
            rows.div('row ' + index, {class: 'row', data_index: index, data_even: index % 2 === 0});
        }
        root.div('done', {id: 'done'});
    }
}
`;

async function measureMemory(browser) {
    const folder = await mkdtemp(join(tmpdir(), 'gramlot-memory-'));
    await writeFile(join(folder, 'large.js'), LARGE_PAGE);
    const servers = await startServers(folder);
    const [, [, server]] = servers;
    const peaks = [], retained = [];
    try {
        for (let run = 0; run < RUNS; run++) {
            const context = await browser.newContext();
            const page = await context.newPage();
            const session = await context.newCDPSession(page);
            await session.send('HeapProfiler.enable');
            let peakUsed = 0, peakTotal = 0, sampling = true;
            const sampler = (async () => {
                while (sampling) {
                    const {usedSize, totalSize} = await session.send('Runtime.getHeapUsage');
                    peakUsed = Math.max(peakUsed, usedSize);
                    peakTotal = Math.max(peakTotal, totalSize);
                    await new Promise(done => setTimeout(done, SAMPLE_MS));
                }
            })();
            try {
                await page.goto(`${server.url}/large`);
                await page.waitForFunction(() => window.gramlot?.state === 'started' && document.getElementById('done'), null, {timeout: 60000});
                assert.equal(await page.evaluate(() => document.querySelectorAll('#rows > *').length), ROWS);
            } finally {
                sampling = false;
                await sampler;
            }
            await session.send('HeapProfiler.collectGarbage');
            const {usedSize} = await session.send('Runtime.getHeapUsage');
            peaks.push({peakUsed, peakTotal});
            retained.push(usedSize);
            await context.close();
        }
    } finally {
        for (const [, started] of servers) started.close();
        await rm(folder, {recursive: true, force: true});
    }
    const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const mb = bytes => Math.round(bytes / 104857.6) / 10;
    const result = {
        peakTotal: mb(median(peaks.map(peak => peak.peakTotal))),
        peakUsed: mb(median(peaks.map(peak => peak.peakUsed))),
        retained: mb(median(retained)),
    };
    console.log(`memory (${checkout}): ${ROWS} rows, total heap peak ${result.peakTotal} MB, used heap peak ` +
        `${result.peakUsed} MB, used after GC ${result.retained} MB`);
    return result;
}

const browser = await playwright.chromium.launch({headless: true});
try {
    if (checkoutIndex === -1) await verifyParity(browser);
    const {peakTotal, peakUsed} = await measureMemory(browser);
    if (checkoutIndex === -1) {
        assert.ok(peakTotal <= TOTAL_PEAK_LIMIT_MB, `total heap peak ${peakTotal} MB is over ${TOTAL_PEAK_LIMIT_MB} MB`);
        assert.ok(peakUsed <= USED_PEAK_LIMIT_MB, `used heap peak ${peakUsed} MB is over ${USED_PEAK_LIMIT_MB} MB`);
    }
} finally {
    await browser.close();
}
