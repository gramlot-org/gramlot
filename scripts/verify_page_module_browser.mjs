import {fixtureCollectionResource} from './fixture_collection_resources.mjs';
/** Real-browser check of the page logic forms on the JavaScript and Python GramlotFileServer.
 * Usage: node scripts/verify_page_module_browser.mjs PYTHON PLAYWRIGHT_ENTRY [ENGINE …]
 * Build the runtime first (npm --prefix js run build). Both loopback hosts serve the
 * runtime, the .js and .css files below their pages folder and the page protocol, with
 * a strict CSP. Forms: the module that exports Page and Logic, and foo_aux.js. The page authors a Decimal literal.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mobileEnvironmentStyle} from '../js/src/mobile-environment.js';
import {pageLoadingStyle} from '../js/src/bootstrap.js';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {mkdtemp, mkdir, readFile, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createInterface} from 'node:readline';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {GramlotFileServer} from '../js/src/server/index.js';

const [python, playwrightEntry, ...engines] = process.argv.slice(2);
if (!playwrightEntry) throw new Error('Usage: node scripts/verify_page_module_browser.mjs PYTHON PLAYWRIGHT_ENTRY [ENGINE …]');
const playwright = await import(pathToFileURL(playwrightEntry));
const root = fileURLToPath(new URL('../', import.meta.url));
const RUNTIME = join(root, 'js/dist/gramlot.js');
const viewportStyleHash = createHash('sha256').update(mobileEnvironmentStyle).digest('base64');
const loadingStyleHash = createHash('sha256').update(pageLoadingStyle).digest('base64');
const CSP = `default-src 'self'; script-src 'self' 'nonce-{nonce}'; style-src 'self' 'sha256-${viewportStyleHash}' 'sha256-${loadingStyleHash}'`;

// The page also authors a Decimal literal: module.js is imported by the browser for its Logic, where the import
// map resolves only @gramlot/gramlot/page, so the runtime must export createDecimal for the module to load.
// GC-000 §11.129. JavaScript defaults to {page}_aux. Python defaults to {page}.
const jsPage = (automatic = '') => `import {Page as BasePage, createDecimal} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    static title = 'Logic form';${automatic ? `\n    static js_auto_requires = '${automatic}';` : ''}

    main(root) {
        root.div('^out', {id: 'out'});
        root.div('^price', {id: 'price'});
        root.dataSetter({destination_path: 'price', value: createDecimal('12.75')});
        root.dataFormula({result_path: 'out', func: 'double', value: '^value', _init: true});
        root.dataSetter({destination_path: 'value', value: 21});
    }
}
`;
const pyPage = (automatic = '') => `from decimal import Decimal
from gramlot import Page as Base


class Page(Base):
    title = "Logic form"${automatic ? `\n    js_auto_requires = "${automatic}"` : ''}

    def main(self, root):
        root.div("^out", id="out")
        root.div("^price", id="price")
        root.dataSetter("price", Decimal("12.75"))
        root.dataFormula("out", func="double", value="^value", _init=True)
        root.dataSetter("value", 21)
`;
const logic = `export class Logic {
    double(kwargs) { return this.page.logic.double === this.double ? kwargs.value * 2 : null; }
}
`;

const PYTHON_HOST = String.raw`
import asyncio, json, sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from gramlot.server import GramlotFileServer, PageNotFound
from fixture_collection_resources import fixture_collection_resource
pages, runtime, csp = Path(sys.argv[1]), Path(sys.argv[2]).read_bytes(), sys.argv[3]
# These hosts serve no /themes/: the pages load no base theme.
server = GramlotFileServer(pages, css_theme=False)
class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args): pass
    def reply(self, status, body, kind, headers={}):
        body = body.encode() if isinstance(body, str) else body
        self.send_response(status)
        self.send_header("Content-Type", kind)
        for name, value in headers.items(): self.send_header(name, value)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def do_GET(self):
        path = self.path.partition("?")[0]
        if path == server.runtime_url:
            return self.reply(200, runtime, "text/javascript")
        if path.endswith((".js", ".css")):
            collection = fixture_collection_resource(path)
            if collection is not None:
                return self.reply(200, collection, "text/javascript" if path.endswith(".js") else "text/css")
            filename = (pages / path.lstrip("/")).resolve()
            if filename.is_relative_to(pages.resolve()) and filename.is_file():
                kind = "text/javascript" if path.endswith(".js") else "text/css"
                return self.reply(200, filename.read_bytes(), kind)
            return self.reply(404, "Not found", "text/plain")
        try:
            opened = asyncio.run(server.open_page(path))
        except PageNotFound:
            return self.reply(404, "Not found", "text/plain")
        self.reply(200, opened.html, "text/html; charset=utf-8",
                   {"Content-Security-Policy": csp.replace("{nonce}", opened.nonce)})
    def do_POST(self):
        body = self.rfile.read(int(self.headers["Content-Length"])).decode()
        if self.path == server.close_url:
            server.close_page(json.loads(body)["pageId"])
            return self.reply(200, "{}", "application/json")
        self.reply(200, asyncio.run(server.call(body)), "application/jsonl")
http_server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
print(f"http://127.0.0.1:{http_server.server_port}", flush=True)
http_server.serve_forever()
`;

/** The Node counterpart of PYTHON_HOST on the same protocol. */
async function nodeHost(pages, runtime) {
    // These hosts serve no /themes/: the pages load no base theme.
    const server = new GramlotFileServer(pages, {cssTheme: false});
    const httpServer = createServer(async (request, response) => {
        const reply = (status, body, kind, headers = {}) => {
            response.writeHead(status, {'Content-Type': kind, ...headers});
            response.end(body);
        };
        try {
            const path = request.url.split('?', 1)[0];
            if (request.method === 'GET' && path === server.runtimeUrl) return reply(200, runtime, 'text/javascript');
            if (request.method === 'GET' && /\.(js|css)$/.test(path)) {
                const collection = await fixtureCollectionResource(path);
                if (collection !== null) return reply(200, collection, path.endsWith('.js') ? 'text/javascript' : 'text/css');
                const filename = join(pages, ...path.split('/').filter(Boolean));
                try { await server.url(filename); }
                catch { return reply(404, 'Not found', 'text/plain'); }
                return reply(200, await readFile(filename), path.endsWith('.js') ? 'text/javascript' : 'text/css');
            }
            if (request.method === 'GET') {
                const opened = await server.openPage(path);
                return reply(200, opened.html, 'text/html; charset=utf-8',
                    {'Content-Security-Policy': CSP.replaceAll('{nonce}', opened.nonce)});
            }
            const chunks = [];
            for await (const chunk of request) chunks.push(chunk);
            const body = Buffer.concat(chunks).toString();
            if (request.url === server.closeUrl) {
                server.closePage(JSON.parse(body).pageId);
                return reply(200, '{}', 'application/json');
            }
            return reply(200, await server.call(body), 'application/jsonl');
        } catch (error) {
            reply(500, String(error.stack), 'text/plain');
        }
    });
    await new Promise(resolve => httpServer.listen(0, '127.0.0.1', resolve));
    return {url: `http://127.0.0.1:${httpServer.address().port}`, close: () => httpServer.close()};
}

function pythonHost(pages) {
    const child = spawn(python, ['-c', PYTHON_HOST, pages, RUNTIME, CSP], {
        env: {...process.env, PYTHONPATH: [join(root, 'src'), join(root, 'tests')].join(':')}, stdio: ['ignore', 'pipe', 'inherit'],
    });
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('Python host startup timed out')), 10000);
        createInterface({input: child.stdout}).once('line', url => {
            clearTimeout(timer);
            resolve({url, close: () => child.kill()});
        });
        child.once('exit', code => { clearTimeout(timer); reject(Error(`Python host exited: ${code}`)); });
    });
}

const folder = await mkdtemp(join(tmpdir(), 'gramlot-page-module-'));
const hosts = [];
let browser;
try {
    // JS pages: the module form and the _aux form. The Node host resolves @gramlot/gramlot/page here.
    const js = join(folder, 'js');
    await mkdir(join(js, 'node_modules/@gramlot'), {recursive: true});
    await symlink(join(root, 'js'), join(js, 'node_modules/@gramlot/gramlot'));
    await writeFile(join(js, 'package.json'), '{"type":"module"}\n');
    await writeFile(join(js, 'module.js'), `${jsPage('{page}')}\n${logic}`);
    await writeFile(join(js, 'companion.js'), jsPage());
    await writeFile(join(js, 'companion_aux.js'), logic);
    // Python pages: module.js beside module.py exports Page (unused here) and Logic; else _aux.
    const py = join(folder, 'py');
    await mkdir(py);
    await writeFile(join(py, 'module.py'), pyPage());
    await writeFile(join(py, 'module.js'), `${jsPage()}\n${logic}`);
    await writeFile(join(py, 'companion.py'), pyPage('{page}_aux'));
    await writeFile(join(py, 'companion_aux.js'), logic);

    hosts.push(['js', await nodeHost(js, await readFile(RUNTIME))], ['py', await pythonHost(py)]);
    for (const engineName of engines.length ? engines : ['chromium']) {
        browser = await playwright[engineName].launch({headless: true});
        for (const [language, {url}] of hosts) {
            for (const [path, logicUrl] of [['/module', '/module.js'], ['/companion', '/companion_aux.js']]) {
                const page = await browser.newPage();
                const errors = [], requests = [];
                page.on('pageerror', error => errors.push(String(error)));
                page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
                page.on('request', request => {
                    const {pathname, search} = new URL(request.url());
                    requests.push(pathname + search);
                });
                await page.goto(url + path);
                await page.waitForFunction(() => window.gramlot?.state === 'started').catch(error => {
                    throw new Error(`${engineName} ${language} ${path}: ${errors.join('; ') || error.message}`);
                });
                const label = `${engineName} ${language} ${path}`;
                assert.equal(await page.locator('#out').textContent(), '42', label);
                assert.equal(await page.locator('#price').textContent(), '12.75', `${label}: Decimal literal`);
                assert.equal(requests.filter(item => item === '/assets/gramlot.js').length, 1, `${label}: one runtime`);
                const version = createHash('sha256').update(await readFile(join(folder, language, logicUrl))).digest('hex').slice(0, 16);
                assert.deepEqual(requests.filter(url => /^\/(?:module|companion)(?:_aux)?\.js(?:\?|$)/.test(url)), [`${logicUrl}?v=${version}`], `${label}: only ${logicUrl} imported`);
                assert.deepEqual(errors, [], label);
                assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('gramlot-root')).getPropertyValue('--gramlot-toolbar-thickness').trim()), '42px', `${label}: authorized viewport stylesheet`);
                await page.close();
                console.log(`PASS ${label}`);
            }
        }
        await browser.close();
        browser = null;
    }
} finally {
    await browser?.close();
    for (const [, host] of hosts) host.close();
    await rm(folder, {recursive: true, force: true});
}
