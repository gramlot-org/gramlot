/** Real keyboard, layout and color checks of the two documented examples: `node js/tests/navigation-list.browser.mjs`. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, webkit} from 'playwright';

const examples = fileURLToPath(new URL('../../docs/public/examples/navigation/', import.meta.url));
const wire = name => execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
import json, sys
from importlib.resources import files
from runpy import run_path
from gramlot import GramlotBuilder
Page = run_path(sys.argv[1])["Page"]
b = GramlotBuilder(page=Page(), collections=[json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
                                             for name in ("layout", "inputs", "grid")])
Page().main(b.root)
directory = run_path(sys.argv[1].replace('navigation/tool_launcher.py','grid/list_templates.py'))['Page']()
directory.main.__globals__['PEOPLE'] += tuple((f'x{i}', f'Person {i}', f'@user{i}', 'Research', 'Active', None) for i in range(500))
directory.main(b.root)
print(b.to_tytx())
`, examples + name], {encoding:'utf8'}).trim();

const bundle = async name => (await build({bundle:true, write:false, format:'esm', loader:{'.css':'text'}, stdin:{
    resolveDir:fileURLToPath(new URL('../src/', import.meta.url)),
    contents:`
import {Gramlot} from './index.js';
import layout from './components/layout.js';
import inputs from './components/inputs.js';
import grid from './components/grid.js';
window.app = new Gramlot({document, transport:false, collections:[layout, inputs, grid]});
window.app.src.startSource(${JSON.stringify(wire(name))});`}})).outputFiles[0].text;
const script = await bundle('tool_launcher.py');
const theme = fileURLToPath(new URL('../../themes/gramlot-base/theme.css', import.meta.url));
for(const engine of [chromium,webkit]){
 const browser=await engine.launch();
 try {
  for(const colorScheme of ['light','dark']) for(const width of [1280,360]){
   const page=await browser.newPage({colorScheme,viewport:{width,height:900}});
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
   page.setDefaultTimeout(5000);
   await page.route('https://joint.test/**',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><main id="gramlot-root"></main>'}));
   await page.goto('https://joint.test/');
   await page.addStyleTag({path:theme});
   await page.addScriptTag({type:'module',content:script});
   await page.locator('gramlot-navigation-list button').first().press('Enter');
   await page.waitForFunction(()=>app.data.getItem('launcher.count')===1);
   const person=page.getByText('@ada',{exact:true}).first();
   await person.waitFor();
   const row=page.locator('tr[data-row="p1"]').first();
   const initial=(await row.boundingBox()).height;
   await page.evaluate(()=>app.data.setItem('directory.rows.p1.handle','@updated'));
   await page.getByText('@updated',{exact:true}).first().waitFor();
   await page.evaluate(()=>app.data.setItem('directory.list',false));
   await page.waitForFunction(h=>document.querySelector('gramlot-grid').shadowRoot.querySelector('tr[data-row="p1"]').getBoundingClientRect().height<h,initial);
   await page.evaluate(()=>app.data.setItem('directory.list',true));
   await page.getByRole('button',{name:'Open Ada Lindqvist'}).first().click();
   await page.waitForFunction(()=>app.data.getItem('directory.opened')==='Ada Lindqvist');
   const viewport = page.locator('gramlot-grid .body-viewport').first();
   await viewport.evaluate(el=>{el.scrollTop=el.scrollHeight});
   await page.getByText('@user499',{exact:true}).first().waitFor();
   assert.equal(await page.getByText('@updated',{exact:true}).count(),0);
   await viewport.evaluate(el=>{el.scrollTop=0});
   await page.getByText('@updated',{exact:true}).first().waitFor();
   assert.equal(await page.evaluate(()=>app.data.getItem('launcher.count')),1);
   assert.deepEqual(errors,[]);
   console.log('PASS',engine.name(),colorScheme,width);
   await page.close();
  }
 } finally {await browser.close()}
}
