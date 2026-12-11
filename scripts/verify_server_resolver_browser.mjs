/** Real-browser check of server resolvers (GC-230 §015) on the Python GramlotFileServer: an endpoint answers a
 * genro-bag DirectoryResolver signed for the page; reading its node in the browser loads the folder, and each
 * nested level loads on read with a new signed token. A changed token is refused with not_authorized.
 * Usage: node scripts/verify_server_resolver_browser.mjs PYTHON PLAYWRIGHT_ENTRY [ENGINE …]
 * Build the runtime first (npm --prefix js run build).
 */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp, mkdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {fileURLToPath, pathToFileURL} from 'node:url';

const [python, playwrightEntry, ...engines] = process.argv.slice(2);
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_server_resolver_browser.mjs PYTHON PLAYWRIGHT_ENTRY [ENGINE …]');
const playwright = await import(pathToFileURL(playwrightEntry));
const root = fileURLToPath(new URL('../', import.meta.url));

const folder = await mkdtemp(join(tmpdir(), 'gramlot-server-resolver-'));
const pages = join(folder, 'pages');
const tree = join(folder, 'tree');
await mkdir(pages);
await mkdir(join(tree, 'docs', 'inner'), {recursive: true});
await writeFile(join(tree, 'docs', 'inner', 'note.txt'), 'x');
await writeFile(join(pages, 'index.py'), `from genro_bag import Bag
from genro_bag.resolvers import DirectoryResolver
from gramlot import Page as BasePage
from gramlot import endpoint


class Page(BasePage):
    title = "Server resolver"

    def main(self, root):
        root.div("ready", id="ready")

    @endpoint
    def folder(self):
        result = Bag()
        result["tree"] = DirectoryResolver(${JSON.stringify(tree)})
        return result
`);

const server = spawn(python, ['tests/http_server.py', pages], {
    cwd: root, env: {...process.env, PYTHONPATH: join(root, 'src')}, stdio: ['ignore', 'pipe', 'inherit'],
});
let browser;
try {
    const url = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('GramlotServer startup timed out')), 10000);
        createInterface({input: server.stdout}).once('line', line => { clearTimeout(timer); resolve(line); });
        server.once('exit', code => { clearTimeout(timer); reject(Error(`GramlotServer exited: ${code}`)); });
    });
    for (const engineName of engines.length ? engines : ['chromium']) {
        browser = await playwright[engineName].launch({headless: true});
        const page = await browser.newPage();
        const errors = [], resolverCalls = [];
        page.on('pageerror', error => errors.push(String(error)));
        page.on('request', request => {
            const body = request.postData() ?? '';
            if (body.includes('"contentType":"resolver"')) resolverCalls.push(body);
        });
        await page.goto(url);
        await page.waitForFunction(() => window.gramlot?.state === 'started');
        const result = await page.evaluate(async () => {
            const app = window.gramlot;
            const {sharedModules} = await import('/assets/gramlot.js');
            const {ServerSideResolver} = sharedModules['@genrojs/bag'];
            app.data.setItem('files', await app.rpc.call('data', 'folder'));
            const node = app.data.getNode('files.tree');
            const serverSide = node.resolver instanceof ServerSideResolver;
            const payload = node.resolver.payload;
            const top = await app.data.getItem('files.tree');
            const docs = await top.getItem('docs');
            const inner = await docs.getItem('inner');
            const note = inner.getNode('note_txt');
            let refused = null;
            try {
                const body = payload.slice('::RSLV:'.length);
                await app.rpc.call('resolver', 'load', {payload: '::RSLV:' + (body[0] === 'A' ? 'B' : 'A') + body.slice(1)});
            } catch (error) {
                refused = error.code;
            }
            return {serverSide, payload, topLabels: top.keys(), docsLabels: docs.keys(), innerLabels: inner.keys(),
                noteName: note?.attr.file_name, refused};
        });
        assert.equal(result.serverSide, true);
        assert.match(result.payload, /^::RSLV:[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+$/);
        assert.deepEqual(result.topLabels, ['docs']);
        assert.deepEqual(result.docsLabels, ['inner']);
        assert.deepEqual(result.innerLabels, ['note_txt']);
        assert.equal(result.noteName, 'note');
        assert.equal(result.refused, 'not_authorized');
        // The folder, docs and inner each load once on the server; the changed token is the fourth request.
        assert.equal(resolverCalls.length, 4, `resolver requests: ${resolverCalls.length}`);
        assert.deepEqual(errors, []);
        await browser.close();
        browser = null;
        console.log(`${engineName}: server resolver loads nested levels on read and refuses a changed token`);
    }
} finally {
    await browser?.close();
    server.kill();
    await rm(folder, {recursive: true, force: true});
}
