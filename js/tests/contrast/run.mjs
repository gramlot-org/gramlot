/** Run after npm run build. Use the same installed runtime and CSS as a core page. */
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, readdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {hasViolations, scanContrast, verifyDetection} from './axe.mjs';
import {mountMenus, exerciseMenus} from './menus.mjs';
import {mountAffordance, exerciseAffordance} from './affordance.mjs';
import {inspectMenuStyles} from './styles.mjs';

const resources = new URL('../../../src/gramlot/resources/', import.meta.url);
const themes = (await readdir(new URL('themes/', resources), {withFileTypes: true}))
    .filter(entry => entry.isDirectory() && existsSync(new URL(`themes/${entry.name}/theme.css`, resources)))
    .map(entry => entry.name).sort();
assert.ok(themes.includes('gramlot-base') && themes.includes('gramlot-index'));
const output = new URL('../../build/contrast/', import.meta.url);
const report = {scans: [], violations: [], incomplete: [], errors: []};
const opposite = mode => mode === 'dark' ? 'light' : 'dark';

async function openPage(page, theme) {
    const profiles = ['gramlot-base'];
    if (['mela', 'joanna', 'mimi'].includes(theme)) profiles.push('gramlot-compact');
    if (theme !== 'gramlot-base') profiles.push(theme);
    const links = profiles.map(name => `<link rel="stylesheet" href="/themes/${name}/theme.css">`).join('');
    // A real origin for axe's frames, with no adapter, external network or listening port.
    await page.route('**/*', route => {
        const {origin, pathname} = new URL(route.request().url());
        if (origin !== 'https://contrast.test') return route.abort();
        if (pathname === '/') return route.fulfill({contentType: 'text/html',
            body: `<!doctype html><html lang="en"><head>${links}</head><body><main id="gramlot-root"></main></body></html>`});
        return route.fulfill({path: fileURLToPath(new URL(pathname.slice(1), resources))});
    });
    await page.goto('https://contrast.test/');
    assert.equal(await page.evaluate(() => document.styleSheets.length), profiles.length);
}

async function setMode(page, source, mode) {
    // Explicit overrides must win even when the OS requests the opposite scheme.
    await page.emulateMedia({colorScheme: source === 'system' ? mode : opposite(mode)});
    await page.evaluate(({source, mode}) => {
        if (source === 'system') document.documentElement.removeAttribute('data-theme');
        else document.documentElement.dataset.theme = mode;
    }, {source, mode});
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), mode);
}

async function exercise(browser, theme, source, initialMode, fixture) {
    const context = await browser.newContext();
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    let mode = initialMode;
    let palette = 'default';
    const details = () => ({theme, source, mode, palette, fixture});
    page.on('pageerror', error => report.errors.push({...details(), error: error.message}));
    try {
        await openPage(page, theme);
        await setMode(page, source, mode);
        if (fixture === 'menus') await mountMenus(page, theme);
        else await mountAffordance(page);
        const parts = new Set();
        const scan = async state => {
            const info = {...details(), state};
            const styles = await inspectMenuStyles(page);
            for (const item of styles) parts.add(item.part);
            const {violations, incomplete, passes} = await scanContrast(page);
            report.scans.push({...info, passedNodes: passes.length, styles});
            for (const node of violations) report.violations.push({...info, ...node});
            for (const node of incomplete) report.incomplete.push({...info, ...node});
            assert.ok(passes.length + violations.length + incomplete.length, 'axe did not examine any text');
            return styles;
        };
        let sheet;
        const change = async step => {
            if (step === 'palette') {
                const action = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--gramlot-action'));
                const before = await action();
                palette = source === 'system' ? 'teal' : 'orange';
                sheet = await page.addStyleTag({url: `/themes/palettes/${palette}.css`});
                assert.notEqual(await action(), before, 'palette did not change');
            } else if (step === 'mode') {
                assert.notEqual(theme, 'gramlot-index');
                mode = opposite(mode);
                await setMode(page, source, mode);
            } else {
                assert.equal(step, 'reset');
                await sheet.evaluate(link => link.remove());
                palette = 'default';
                mode = initialMode;
                await setMode(page, source, mode);
            }
        };
        if (fixture === 'affordance') {
            await scan('affordance-rest');
            await exerciseAffordance(page, change, theme);
            return;
        }
        await exerciseMenus(page, scan, change, theme);
        for (const part of ['text', 'icon', 'check', 'arrow', 'highlight', 'outline']) {
            assert.ok(parts.has(part), 'Missing style measurements for ' + part);
        }
    } catch (error) {
        report.errors.push({...details(), error: error.stack});
    } finally {
        await context.close();
    }
}

const browser = await chromium.launch();
try {
    await verifyDetection(browser);
    console.log('PASS controlled dark-only violation');
    for (const theme of themes) {
        const lightOnly = theme === 'gramlot-index';
        console.log(theme, lightOnly ? 'light only' : 'light + dark');
        for (const mode of lightOnly ? ['light'] : ['light', 'dark']) {
            await Promise.all(['system', 'explicit'].flatMap(source =>
                ['menus', 'affordance'].map(fixture => exercise(browser, theme, source, mode, fixture))));
        }
    }
} finally {
    await browser.close();
    await mkdir(output, {recursive: true});
    await writeFile(new URL('report.json', output), JSON.stringify(report, null, 2));
}
console.log(`${report.scans.length} scans · js/build/contrast/report.json`);
for (const key of ['violations', 'incomplete', 'errors']) {
    console.log(`${key}: ${report[key].length}`);
    if (key !== 'incomplete') for (const item of report[key]) console.log(JSON.stringify(item));
}
if (hasViolations(report) || report.errors.length) process.exitCode = 1;
