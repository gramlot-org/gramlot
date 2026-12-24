/** Real browser check: the reload button of a tab loads the page of its iframe again, also with a URL fragment. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from '../js/node_modules/esbuild/lib/main.js';
import {absentPackagePlugin, libraryPlugin} from '../js/src/build-plugins.js';

const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Usage: node scripts/verify_tab_reload_browser.mjs PLAYWRIGHT_ENTRY [ENGINE...]');
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const bundle = await build({
    plugins:[absentPackagePlugin, libraryPlugin], bundle:true, write:false, platform:'browser', format:'esm',
    stdin:{resolveDir:root, contents:`
        import {Gramlot, GramlotBuilder} from './js/src/index.js';
        import layout from './js/src/components/layout.js';
        const collections = [layout];
        window.start = sources => {
            const b = new GramlotBuilder(null,{collections});
            window.app = new Gramlot({document,transport:false,collections});
            app.data.setItem('page','notes');
            const tabs = b.root.tabContainer({id:'pages',height:'300px',selectedPage:'^page'});
            tabs.contentPane({title:'notes',pageName:'notes'}).p('Keep me');
            for (const [name, src] of Object.entries(sources)) {
                app.data.setItem('src.' + name, src);
                const pane = tabs.contentPane({title:name,pageName:name,reloadable:true});
                pane.p('Before');
                pane.iframe({id:name,title:name,src:'^src.' + name,lazy:false});
                pane.p('After');
            }
            app.src.startSource(b.toTytx());
        };
    `}
});

// Requests of the iframe pages, by path. A fragment navigation makes no request.
const requests = {};
const listen = () => new Promise(resolve => {
    const server = createServer((req, res) => {
        const {pathname} = new URL(req.url, 'http://localhost');
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', pathname === '/app.js' ? 'text/javascript' : 'text/html');
        if (pathname.startsWith('/frame/')) {
            requests[pathname] = (requests[pathname] ?? 0) + 1;
            res.end('<!doctype html><title>Frame</title><h1 id="part">Part</h1>');
        } else res.end(pathname === '/app.js' ? bundle.outputFiles[0].text
            : '<!doctype html><main id="gramlot-root"></main><script type="module" src="/app.js"></script>');
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
});
const servers = [await listen(), await listen()];
const [origin, otherOrigin] = servers.map(server => `http://127.0.0.1:${server.address().port}`);
const sources = {
    plain:'/frame/plain',
    hash:'/frame/hash#part',
    query:'/frame/query?a=1&b=2#part',
    empty:'/frame/empty#',
    cross:`${otherOrigin}/frame/cross?a=1#part`,
};

const presentation = page => page.evaluate(() => {
    const pages = document.getElementById('pages');
    return {
        page:app.data.getItem('page'),
        controls:[...pages.shadowRoot.querySelectorAll('.tabs button')].map(button =>
            [...button.attributes].map(({name, value}) => [name, value])),
        frames:[...document.querySelectorAll('iframe')].map(frame => ({
            attributes:[...frame.attributes].map(({name, value}) => [name, value]),
            data:app.data.getItem('src.' + frame.id),
            same:frame === elements[frame.id],
            siblings:[...frame.parentNode.children].map(child => child.localName),
        })),
    };
});
async function contentFrame(page, name, src) {
    const frame = await (await page.locator('#' + name).elementHandle()).contentFrame();
    const expected = new URL(src, origin).href;
    await frame.waitForURL(url => url.href === expected, {timeout:5000});
    assert.equal(await frame.evaluate(() => location.href), expected);
    return frame;
}

try {
    for (const engine of engines.length ? engines : ['chromium','webkit']) {
        const browser = await playwright[engine].launch({headless:true, executablePath:process.env[engine.toUpperCase()]});
        try {
            for (const path of Object.keys(requests)) delete requests[path];
            const page = await browser.newPage(), errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.goto(origin);
            await page.waitForFunction(() => window.start);
            await page.evaluate(sources => window.start(sources), sources);
            await page.locator('#cross').waitFor({state:'attached'});
            for (const [name, src] of Object.entries(sources)) {
                const frame = await contentFrame(page, name, src);
                await frame.evaluate(() => { window.stale = true; });
            }
            await page.evaluate(() => {
                window.elements = Object.fromEntries([...document.querySelectorAll('iframe')].map(frame => [frame.id, frame]));
            });
            const before = await presentation(page);
            assert.equal(before.page, 'notes');

            for (const [name, src] of Object.entries(sources)) {
                const label = `${engine} ${name}`, counts = {...requests};
                await page.evaluate(name => {
                    window.loaded = new Promise(resolve => {
                        elements[name].addEventListener('load', () => resolve(true), {once:true});
                        setTimeout(() => resolve(false), 5000);
                    });
                }, name);
                await page.getByRole('button', {name:`Reload ${name}`, exact:true}).click();
                assert.equal(await page.evaluate(() => window.loaded), true, `${label}: the iframe loads`);
                const frame = await contentFrame(page, name, src);
                assert.equal(await frame.evaluate(() => window.stale), undefined, `${label}: a new document`);
                // One request for this page, none for the other iframes.
                counts[`/frame/${name}`]++;
                assert.deepEqual(requests, counts, `${label}: requests`);
                assert.deepEqual(await presentation(page), before, `${label}: Data, selection, controls and iframes`);
            }

            // The binding of the iframe inserted again still follows the Data.
            await page.evaluate(() => app.data.setItem('src.hash', '/frame/next#part'));
            await contentFrame(page, 'hash', '/frame/next#part');
            assert.equal(await page.locator('#hash').getAttribute('src'), '/frame/next#part');
            assert.deepEqual(errors, []);
            console.log('PASS', engine, 'tab reload with plain, fragment, query and cross-origin URLs');
        } finally { await browser.close(); }
    }
} finally {
    for (const server of servers) {
        server.closeAllConnections();
        await new Promise(resolve => server.close(resolve));
    }
}
