import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
import json
from importlib.resources import files
from gramlot import GramlotBuilder, Page
b = GramlotBuilder(page=Page(), collections=[json.loads(files("gramlot").joinpath("collections/layout.json").read_text())])
frame = b.root.framePane(height="24rem")
frame.top.menu(presentation="bar", slots="stackButtons")
stack = frame.center.stackContainer(nodeId="chapters", selectedPage="^page")
first = stack.contentPane(pageName="first", title="First")
first.menu(presentation="bar", slots="parentStackButtons")
first.p("First page")
stack.contentPane(pageName="second", title="Second", closable=True, onClose='return "Close this page?"').p("Second page")
frame.bottom.stackButtons(stack=stack)
print(b.to_tytx())
`], {encoding:'utf8'}).trim();

const bundle = await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/',import.meta.url)),
    contents:`
import {Gramlot} from './index.js';
import layout from './components/layout.js';
import inputs from './components/inputs.js';
window.app = new Gramlot({document,transport:false,collections:[layout,inputs]});
window.app.src.startSource(${JSON.stringify(wire)});`}});

for (const engine of [chromium,webkit]) {
    const browser = await engine.launch();
    try {
        for (const width of [1280,390]) {
            const page = await browser.newPage({viewport:{width,height:800}});
            const errors = [];
            page.on('pageerror', error => errors.push(error.message));
            page.setDefaultTimeout(4000);
            await page.route('https://stack.test/**', route => route.fulfill({
                contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
            await page.goto('https://stack.test/');
            await page.addStyleTag({path:fileURLToPath(new URL('../themes/gramlot-base/theme.css',import.meta.url))});
            await page.addScriptTag({type:'module',content:bundle.outputFiles[0].text});
            const bars = page.locator('gramlot-stack-buttons');
            const second = bar => bar.getByRole('button',{name:'Second',exact:true});
            await second(bars.nth(1)).click();
            assert.equal(await page.evaluate(()=>window.app.data.getItem('page')),'second');
            assert.equal(await second(bars.first()).getAttribute('aria-pressed'),'true');
            await bars.last().getByRole('button',{name:'Close Second'}).click();
            await page.getByText('Close this page?').waitFor();
            await page.keyboard.press('Escape');
            await page.locator('dialog.gramlot-ask').waitFor({state:'detached'});
            assert.equal(await bars.count(),3);
            await bars.first().getByRole('button',{name:'Close Second'}).click();
            await page.locator('dialog.gramlot-ask button[type=submit]').click();
            await second(bars.last()).waitFor({state:'detached'});
            assert.equal(await page.evaluate(()=>window.app.data.getItem('page')),'first');
            assert.deepEqual(errors,[]);
            console.log(engine.name(),width,'passed');
            await page.close();
        }
    } finally { await browser.close(); }
}
