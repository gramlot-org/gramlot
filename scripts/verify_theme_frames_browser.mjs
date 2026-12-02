/** Real browser check of PageTheme delivery to owned frames over HTTP and file URLs.
 * A file: page and its frames have an opaque origin. Some engines give location.origin as 'file://',
 * but MessageEvent.origin and parsed file URLs give 'null'. The owned frame must get the theme in both cases.
 * Over HTTP, a frame of another origin must not get the theme. No examples/host package dependency. */
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {mkdtemp, writeFile, readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import assert from 'node:assert/strict';
const [playwrightEntry, ...engines] = process.argv.slice(2);
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_theme_frames_browser.mjs PLAYWRIGHT_ENTRY [ENGINE …]');
const playwright = await import(pathToFileURL(playwrightEntry));
const root = fileURLToPath(new URL('..', import.meta.url));
const bundle = await build({plugins: [absentPackagePlugin, libraryPlugin], define: {'import.meta.url': 'document.baseURI'},
    entryPoints: [root + '/js/src/index.js'], bundle: true, format: 'iife', globalName: 'G', write: false, logLevel: 'silent'});
const dir = await mkdtemp('/tmp/gramlot-theme-frames-browser-');
const html = code => '<!doctype html><html><head><meta charset="utf-8"></head><body><main id="root"></main><script>'
    + bundle.outputFiles[0].text.replaceAll('</script', '<\\/script') + '\n' + code + '</script></body></html>';
const child = `const b=new G.GramlotBuilder(); b.root.p('Child'); window.app=new G.Gramlot({rootId:'root',transport:false}); app.src.startSource(b.toTytx());`;
await writeFile(dir + '/child.html', html(child));
// The foreign frame address is set by the test: over HTTP it is the same file on another origin.
const parent = `const b=new G.GramlotBuilder(); const shell=b.root.div({datapath:'project'});
shell.iframe({id:'owned',src:'child.html'}); shell.iframe({id:'foreign',src:new URLSearchParams(location.search).get('foreign') || 'about:blank'});
window.app=new G.Gramlot({rootId:'root',transport:false}); app.src.startSource(b.toTytx()); app.dom.mountIndexTheme('project');`;
await writeFile(dir + '/index.html', html(parent));
const server = createServer(async (req, res) => {
    try {
        res.setHeader('Content-Type', 'text/html');
        res.end(await readFile(dir + new URL(req.url, 'http://host').pathname));
    } catch { res.statusCode = 404; res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const theme = frame => frame.evaluate(() => document.documentElement.getAttribute('data-theme'));
try {
    for (const engine of (engines.length ? engines : ['chromium', 'webkit'])) {
        const browser = await playwright[engine].launch({headless: true});
        try {
            const cases = [
                ['http', `http://127.0.0.1:${port}/index.html?foreign=${encodeURIComponent(`http://localhost:${port}/child.html`)}`],
                ['file', pathToFileURL(dir + '/index.html').href],
            ];
            for (const [kind, url] of cases) {
                const context = await browser.newContext();
                const page = await context.newPage();
                const errors = [];
                page.on('pageerror', error => errors.push(error.message));
                await page.goto(url);
                await page.waitForFunction(() => window.app?.state === 'started');
                const owned = page.frames().find(frame => frame !== page.mainFrame() && frame.url().endsWith('/child.html')
                    && new URL(frame.url()).hostname !== 'localhost');
                await owned.waitForFunction(() => window.app?.state === 'started');
                for (const value of ['dark', 'light']) {
                    await page.evaluate(value => app.data.setItem('project.theme', value), value);
                    await owned.waitForFunction(value => document.documentElement.getAttribute('data-theme') === value, value);
                }
                if (kind === 'http') {
                    const foreign = page.frames().find(frame => frame.url().startsWith('http://localhost'));
                    await foreign.waitForFunction(() => window.app?.state === 'started');
                    await page.evaluate(() => app.data.setItem('project.theme', 'dark'));
                    await owned.waitForFunction(() => document.documentElement.getAttribute('data-theme') === 'dark');
                    assert.equal(await theme(foreign), null);
                }
                assert.deepEqual(errors, []);
                console.log('PASS', engine, kind, kind === 'http' ? 'owned frame themed, foreign origin excluded' : 'owned frame themed');
                await context.close();
            }
        } finally { await browser.close(); }
    }
} finally { server.close(); }
console.log('fixtures', dir);
