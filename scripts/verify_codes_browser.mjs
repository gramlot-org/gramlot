// Exercise the shipped browser modules with real canvases, without a gallery or an adapter.
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {libraries} from '../js/src/libraries.js';
import {BarCode} from '../js/src/components/barcodes.js';

const [entry, ...engines] = process.argv.slice(2);
if (!entry) throw new Error('Pass the Playwright entry file and optionally the browser names.');
const playwright = await import(pathToFileURL(entry));
const files = {
    '/runtime.js': 'js/dist/gramlot.min.js',
    '/barcodes.js': 'js/dist/components/barcodes/assets/collection.js',
    '/leanQr.js': 'js/dist/components/drawing/assets/libraries/leanQr.js',
    '/jsBarcode.js': 'js/dist/components/barcodes/assets/libraries/jsBarcode.js'
};
const imports = {'@gramlot/gramlot': '/runtime.js', '@gramlot/gramlot/components': '/runtime.js',
    '@gramlot/libraries/leanQr': '/leanQr.js', '@gramlot/libraries/jsBarcode': '/jsBarcode.js'};
const values = {EAN13: '4006381333931', EAN8: '96385074', EAN5: '01234', EAN2: '05',
    UPC: '036000291452', UPCE: '123456', ITF14: '1234567890123', CODE93FULLASCII: 'hello'};
for (const name of engines.length ? engines : ['chromium', 'webkit']) {
    const browser = await playwright[name].launch({headless: true});
    try {
        for (const source of ['local', 'cdn']) {
            const page = await browser.newPage();
            const errors = [], requests = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.route('**/*', async route => {
                const url = new URL(route.request().url());
                if (url.pathname === '/') return route.fulfill({contentType: 'text/html', body:
                    `<!doctype html><html data-gramlot-library-source="${source}"><main id="gramlot-root"></main>
                    <script type="importmap">${JSON.stringify({imports})}</script></html>`});
                requests.push(url.href);
                const path = files[url.pathname];
                if (path) return route.fulfill({path: fileURLToPath(new URL('../' + path, import.meta.url)), contentType:'text/javascript'});
                return route.continue();
            });
            await page.goto('http://gramlot.test/');
            await page.evaluate(async () => {
                const {Gramlot, GramlotBuilder, bundledCollections} = await import('/runtime.js');
                const {default: barcodes} = await import('/barcodes.js');
                const collections = [...bundledCollections, barcodes];
                const app = new Gramlot({document, transport: false, collections});
                const builder = new GramlotBuilder(null, {collections});
                const pane = builder.root.div({datapath: 'label'});
                pane.qrCode({value: '^.url', size: 200});
                pane.barCode({value: '^.sku'});
                pane.barCode({value: '^.product', format: '^.format'});
                app.src.startSource(builder.toTytx());
                window.edit = (key, value) => app.data.setItem('label.' + key, value);
            });
            assert.equal(requests.length, 2);
            await page.evaluate(() => window.edit('url', 'https://example.org/0123'));
            const qr = page.locator('gramlot-qr-code canvas');
            await qr.waitFor({timeout: 6000});
            assert.equal((await qr.boundingBox()).width, 200);
            assert.equal(requests[2], source === 'local' ? 'http://gramlot.test/leanQr.js' : libraries.leanQr.url);
            assert.equal(requests.length, 3);
            await page.evaluate(() => window.edit('sku', '00123ABC'));
            const bar = page.locator('gramlot-bar-code').first().locator('canvas');
            await bar.waitFor({timeout: 6000});
            assert.equal(await bar.getAttribute('aria-label'), 'CODE128 barcode');
            assert.equal(requests[3], source === 'local' ? 'http://gramlot.test/jsBarcode.js' : libraries.jsBarcode.url);
            const formats = BarCode.parameters.format.enum;
            const failures = await page.evaluate(async ({formats, values}) => {
                const element = document.querySelectorAll('gramlot-bar-code')[1];
                const failures = [];
                for (const format of formats) {
                    window.edit('format', format);
                    window.edit('product', values[format] ?? '123456');
                    await element.ready;
                    const canvas = element.shadowRoot.querySelector('canvas');
                    if (!canvas || !canvas.width || !canvas.height) failures.push(format);
                }
                window.edit('format', 'EAN13');
                window.edit('product', '4006381333932');
                await element.ready;
                if (element.shadowRoot.querySelector('canvas')) failures.push('bad checksum');
                window.edit('url', null);
                return failures;
            }, {formats, values});
            assert.deepEqual(failures, []);
            assert.equal(await qr.count(), 0);
            assert.equal(requests.length, 4);
            assert.deepEqual(errors, []);
            console.log(name, source, formats.length, 'formats passed');
            await page.close();
        }
    } finally {
        await browser.close();
    }
}
