/** Python-authored IndexPage and IdePage; the coordinators observe their Data by path in a real browser. */
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {absentPackagePlugin} from '../js/src/build-plugins.js';
import {build} from '../js/node_modules/esbuild/lib/main.js';

const [python, entry, ...engines] = process.argv.slice(2);
const playwright = await import(pathToFileURL(entry));
const root = fileURLToPath(new URL('../', import.meta.url));
const {wire} = JSON.parse(execFileSync(python, ['-c', `
import json
from pathlib import Path
from genro_bag import Bag
from gramlot import GramlotBuilder, IndexPage
from gramlot.page import IdePage
b = GramlotBuilder(collections=[json.loads(Path(f'src/gramlot/collections/{name}.json').read_text()) for name in ['inputs','layout','tree','editors','uploads']])
index = IndexPage()
index.navigation = Bag()
for name in ('one', 'two'):
    index.navigation.set_item(name, None, url=f'/{name}', title=name.title())
index.main(b.root.div(node_label='indexHost', height='300px'))
ide = IdePage()
ide.main(b.root.div(node_label='ideHost', height='400px'))
b.root.dialog(id="noteDialog", title="Note", open="^showNote", width="600px", height="300px").frame.center.markdownPreview(value="^noteBody", height="220px")
print(json.dumps({'wire': b.to_tytx()}))
`], {cwd: root, encoding: 'utf8'}));
const application = `
import {Gramlot, Bag, IndexLogic, fromTytx} from './js/src/index.js';
import {writeAnswer} from './js/src/documents.js';
import {IdeLogic} from './js/src/ide-runtime.js';
import inputs from './js/src/components/inputs.js';
import layout from './js/src/components/layout.js';
import tree from './js/src/components/tree.js';
import editors from './js/src/components/editors.js';
import uploads from './js/src/components/uploads.js';
window.Bag = Bag;
let markdown = '# Title\\n\\nA *word*.\\n\\n- One\\n- Two';
function fixtureResponse(method, args) {
    if (method === 'workspace_open') {
        const entries = new Bag();
        entries.setItem('file', null, {path: 'a.txt', caption: 'a.txt', is_directory: false});
        entries.setItem('markdown', null, {path:'note.md', caption:'note.md', is_directory:false});
        return {root: '/w', entries, writable: true};
    }
    if (method === 'document_save' && args.path === 'note.md') {
        markdown = args.content;
        return {revision:'r2'};
    }
    if (method === 'document_read' && args.path === 'note.md') return {path:args.path,content:markdown,revision:'r1',writable:true,language:'markdown'};
    if (method === 'document_read') return {path: args.path, content: 'first', revision: 'r1', writable: true, language: 'text'};
    throw new Error('Unexpected RPC ' + method);
}
const transport = {
    async call(wire) {
        const {id, contentType, name, params} = fromTytx(wire);
        return writeAnswer({id, contentType, value:fixtureResponse(name, params)}, []);
    },
    async close() {},
    dispose() {},
};
window.gramlot = new Gramlot({document, transport, collections: [inputs, layout, tree, editors, uploads]});
gramlot.src.logicRegistry.register(IdeLogic, {resource: 'verify:ide'});
gramlot.src.logicRegistry.register(IndexLogic, {resource: 'verify:index'});
editors.registerCommands(gramlot);
gramlot.data.setItem('noteBody', '# Hidden');
gramlot.src.startSource(${JSON.stringify(wire)});`;
const bundle = await build({plugins:[absentPackagePlugin], stdin: {contents: application, resolveDir: root}, bundle: true, write: false,
    format: 'esm', platform: 'browser', target: 'es2022', loader: {'.css': 'text'}});
const server = createServer((req, res) => {
    if (req.url === '/app.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(bundle.outputFiles[0].text); }
    else if (['/one','/two','/three'].includes(req.url)) {
        res.setHeader('Content-Type', 'text/html');
        res.end('<!doctype html><textarea aria-label="Draft"></textarea>');
    } else { res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><meta charset="utf-8"><main id="gramlot-root"></main><script type="module" src="/app.js"></script>'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
try {
    for (const engine of engines.length ? engines : ['chromium', 'webkit']) {
        const browser = await playwright[engine].launch();
        try {
            const page = await browser.newPage({viewport: {width: 1200, height: 900}, reducedMotion:"reduce"}), errors = [];
            page.on('pageerror', error => errors.push(error.message));
            await page.goto(`http://127.0.0.1:${server.address().port}`);
            await page.waitForFunction(() => window.gramlot?.src.source && document.getElementById('index') && document.getElementById('gramlot-ide'), null, {timeout: 10000})
                .catch(error => { throw new Error(`${error.message}; page errors: ${errors.join('; ')}`); });
            const data = path => page.evaluate(p => gramlot.data.getItem(p), path);

            // IndexPage: selections written at their paths open pages; a replaced navigation Bag is read at its path.
            await page.evaluate(() => gramlot.data.setItem('index.navigationSelection', 'one'));
            await page.locator('iframe[src="/one"]').waitFor();
            const tabs = page.locator('#index gramlot-tab-container').first();
            const bar = tabs.locator('gramlot-tab-bar');
            await bar.getByRole('tab', {name:'One',exact:true}).waitFor();
            assert.equal(await tabs.locator('.panel-tools').count(), 0);
            await page.evaluate(() => gramlot.data.setItem('index.navigationSelection', 'two'));
            await page.locator('iframe[src="/two"]').waitFor();
            assert.equal(await data('index.active'), '/two');
            await page.evaluate(() => {
                const navigation = new Bag();
                for (const name of ['one', 'two', 'three']) navigation.setItem(name, null, {url: '/' + name, title: name});
                gramlot.data.setItem('index.navigation', navigation);
                gramlot.data.setItem('index.navigationSelection', 'three');
            });
            await page.locator('iframe[src="/three"]').waitFor();
            await page.waitForFunction(el => el.offsetHeight === 32, await bar.elementHandle(), {timeout:3000});
            const indexSheet = await page.addStyleTag({path: root + 'themes/gramlot-index/theme.css'});
            const navigation = page.locator('#index-navigation-search');
            assert.equal(await navigation.evaluate(field => {
                const pane = field.closest('gramlot-content-pane');
                return pane.scrollHeight - pane.clientHeight;
            }), 0, 'a three-entry index must not scroll for the search margin');
            await indexSheet.evaluate(sheet => sheet.remove());
            const frame = page.frameLocator('iframe[src="/three"]');
            const draft = frame.getByRole('textbox',{name:'Draft'});
            await draft.fill('Unsubmitted iframe draft');
            const originalDocument = await draft.evaluateHandle(el=>el.ownerDocument);
            const first = bar.getByRole('tab', {name:'One',exact:true});
            const last = bar.getByRole('tab', {name:'three',exact:true});
            await last.focus();
            await last.press('ArrowLeft');
            assert.equal(await data('index.active'), '/three');
            await page.keyboard.press('Enter');
            assert.equal(await data('index.active'), '/two');
            const start = await first.boundingBox(), end = await last.boundingBox();
            const x = end.x + end.width-2, y = end.y+10;
            const preview = bar.locator('.drag-preview:popover-open');
            await page.mouse.move(start.x+20,start.y+10);
            await page.mouse.down();
            await page.mouse.move(start.x+22,start.y+10);
            assert.equal(await preview.count(),0);
            await page.mouse.move(x,y,{steps:8});
            const lifted = await preview.boundingBox();
            assert.ok(lifted && Math.abs(lifted.x-(x-20))<2 && Math.abs(lifted.y-(y-10))<2, JSON.stringify({start,end,x,y,lifted}));
            assert.equal(await preview.innerText(),'One');
            assert.equal(await last.evaluate(el => parseFloat(el.parentElement.style.translate) < 0),true);
            assert.deepEqual(await bar.getByRole('tab').allTextContents(), ['One','Two','three']);
            await page.mouse.up();
            assert.equal(await preview.count(),0);
            assert.deepEqual(await bar.getByRole('tab').allTextContents(), ['Two','three','One']);
            assert.equal(await data('index.active'), '/two');
            const bounds = await last.boundingBox();
            await page.mouse.move(bounds.x + bounds.width/2, bounds.y + bounds.height/2);
            await page.mouse.down();
            await page.mouse.move(bounds.x + bounds.width/2, bounds.y + 80, {steps:6});
            assert.equal(await preview.getAttribute('data-detach'),'');
            assert.equal(await tabs.getByRole('dialog').count(),0);
            await page.keyboard.press('Escape');
            await page.mouse.up();
            assert.equal(await preview.count(),0);
            assert.equal(await tabs.getByRole('dialog').count(),0);
            await page.mouse.move(bounds.x + bounds.width/2,bounds.y+10);
            await page.mouse.down();
            await page.mouse.move(bounds.x + bounds.width/2,bounds.y+80,{steps:6});
            await page.mouse.up();
            const floating = tabs.getByRole('dialog',{name:'three'});
            await floating.waitFor();
            assert.deepEqual(await bar.getByRole('tab').allTextContents(), ['Two','One']);
            await bar.evaluate(el=>el.style.width='160px');
            const overflow = bar.getByRole('button',{name:'More tabs'});
            await overflow.click();
            assert.deepEqual(await bar.getByRole('menuitem').allTextContents(), ['One']);
            await page.keyboard.press('Escape');
            await bar.evaluate(el=>el.style.width='');
            await overflow.waitFor({state:'hidden'});
            assert.equal(await draft.inputValue(),'Unsubmitted iframe draft');
            assert.equal(await draft.evaluate((el,doc)=>el.ownerDocument === doc, originalDocument),true);
            await floating.getByRole('button',{name:'Close window'}).click();
            assert.equal(await draft.inputValue(),'Unsubmitted iframe draft');
            assert.equal(await draft.evaluate((el,doc)=>el.ownerDocument === doc, originalDocument),true);
            assert.deepEqual(await bar.getByRole('tab').allTextContents(), ['Two','three','One']);
            await originalDocument.dispose();
            assert.equal(await data('index.active'), '/three');

            await first.click();
            await bar.evaluate(el=>el.style.width='165px');
            const more = bar.getByRole('button',{name:'More tabs'});
            await more.click();
            await page.evaluate(()=>gramlot.data.getNode('index.navigation.three').setAttr({badge:0}));
            const item = bar.getByRole('menuitem',{name:'three 0'});
            await item.waitFor();
            await page.evaluate(()=>gramlot.data.getNode('index.navigation.three').setAttr({badge:3}));
            await bar.getByRole('menuitem',{name:'three 3'}).click();
            assert.equal(await data('index.active'), '/three');
            assert.equal(await bar.getByRole('tab',{name:'three 3'}).getAttribute('aria-selected'),'true');
            await bar.evaluate(el=>el.style.width='');
            await more.waitFor({state:'hidden'});
            await tabs.locator('[aria-label="Close three"]').click();
            await page.waitForFunction(() => gramlot.data.getItem('index.active') === '/two');
            assert.equal(await page.locator('iframe[src="/three"]').count(), 0);
            assert.equal(await page.evaluate(() => gramlot.data.getItem('index.opened').length), 2);
            await page.evaluate(() => gramlot.data.setItem('index.active', '/one'));
            await page.waitForFunction(() => gramlot.data.getItem('index.navigationSelection') === 'one');

            // Drag the tab out of the strip: the panel opens in a floating window.
            const dragOut = async tab => {
                const box = await tab.boundingBox();
                await page.mouse.move(box.x + box.width/2, box.y+10);
                await page.mouse.down();
                await page.mouse.move(box.x + box.width/2, box.y+80, {steps:6});
                await page.mouse.up();
            };
            await dragOut(first);
            await bar.getByRole('tab', {name:'Two',exact:true}).waitFor();
            assert.equal(await data('index.active'), '/two');
            await tabs.getByRole('dialog',{name:'One',exact:true}).getByRole('button',{name:'Close window'}).click();
            assert.deepEqual(await bar.getByRole('tab').allTextContents(), ['Two','One']);
            assert.equal(await first.getAttribute('aria-selected'),'true');

            await bar.getByRole('tab', {name:'Two',exact:true}).click({button:'middle'});
            await first.waitFor();
            assert.equal(await data('index.active'), '/one');
            assert.equal(await bar.getByRole('tab').count(), 1);
            await dragOut(first);
            await tabs.getByRole('dialog',{name:'One'}).getByRole('button',{name:'Close window'}).click();
            await first.waitFor();

            // IdePage: a workspace and a document observed at their Data paths.
            await page.evaluate(() => gramlot.data.setItem('ide.browser.requestedRoot', '/w'));
            await page.waitForFunction(() => gramlot.data.getItem('ide.workspace') === '/w');
            assert.equal(await data('ide.status'), 'Workspace: /w');
            await page.evaluate(() => gramlot.data.setItem('ide.browser.selectedPath', 'file'));
            await page.waitForFunction(() => gramlot.data.getItem('ide.active')?.startsWith('d_'));
            const key = await data('ide.active');
            await page.evaluate(() => gramlot.data.setItem('ide.documents', Bag.fromTytx(gramlot.data.getItem('ide.documents').toTytx())));
            await page.evaluate(k => gramlot.data.setItem(`ide.documents.${k}.content`, 'second'), key);
            const title = () => page.evaluate(k => gramlot.src.source.getNode('main.ideHost').value.getNodes()[0]
                .value.getNode('frame.center.tabs').value.getNode(k).getAttr('title'), key);
            assert.equal(await title(), '● a.txt');
            await page.evaluate(k => gramlot.data.setItem(`ide.documents.${k}.content`, 'first'), key);
            assert.equal(await title(), 'a.txt');
            assert.deepEqual(errors, []);
            console.log(`${engine}: PASS — IndexPage tabBar collapse, keyboard selection, drag order, iframe draft retained across detachment and redocking, overflow badge updates and middle-click closure; IDE workspace, document open and tab title after a documents replacement.`);
            // #353: one document, a left source drawer and an editable preview.
            const openMarkdown = async () => {
                await page.evaluate(() => gramlot.data.setItem('ide.browser.selectedPath', 'markdown'));
                await page.locator('.gramlot-ide-document-path:visible').filter({hasText:'note.md'}).waitFor();
            };
            await openMarkdown();
            const source = page.locator('.cm-content:visible');
            const rich = page.locator('.ProseMirror:visible');
            const titleNode = rich.locator('h1');
            await titleNode.waitFor();
            await source.waitFor();
            assert.equal(await page.getByRole('tab',{name:/^(Code|Preview|Split|Rich text)$/}).count(),0);
            const left = await page.locator('gramlot-code-mirror:visible').boundingBox();
            const right = await page.locator('gramlot-markdown-editor-canvas:visible').boundingBox();
            assert(left.width > 80 && left.x < right.x && Math.abs(left.width-right.width) < 10);
            assert(Math.abs(left.y-right.y) < 1);
            const optionsButton = page.getByRole('button',{name:'Editor options'});
            assert(await optionsButton.evaluate(button => {
                const toolbar = button.getRootNode().host.closest('[role="toolbar"]');
                const bounds = toolbar.getBoundingClientRect();
                const icon = button.getBoundingClientRect();
                return toolbar.scrollHeight === toolbar.clientHeight && icon.top >= bounds.top && icon.bottom <= bounds.bottom;
            }), 'The Code toolbar fits the settings button without a scrollbar');
            await optionsButton.click();
            await page.locator('gramlot-dialog dialog[open]').waitFor();
            await page.keyboard.press('Escape');
            await source.locator('.cm-line').first().click();
            await source.press('End');
            await page.keyboard.insertText(' code');
            await titleNode.filter({hasText:'Title code'}).waitFor();
            assert(await source.evaluate(el => el.matches(':focus')));
            const cursor = () => page.locator('gramlot-code-mirror:visible').evaluate(el => el.editor.view.state.selection.main.head);
            assert.equal(await cursor(), '# Title code'.length);
            const separator = page.locator('.separator[data-side=left]:visible').last();
            const divider = await separator.boundingBox();
            await page.mouse.move(divider.x+divider.width/2,divider.y+divider.height/4);
            await page.mouse.down();
            await page.mouse.move(divider.x+50,divider.y+divider.height/4,{steps:5});
            await page.mouse.up();
            assert((await page.locator('gramlot-code-mirror:visible').boundingBox()).width > left.width + 20);
            const handle = await separator.locator('.drawer').elementHandle();
            await handle.click();
            await source.waitFor({state:'hidden'});
            await handle.click();
            await source.waitFor();
            assert.equal(await cursor(), '# Title code'.length);
            await page.locator('.gramlot-ide-undo:visible').click();
            await rich.getByRole('heading',{name:'Title',exact:true}).waitFor();
            await page.locator('.gramlot-ide-redo:visible').click();
            await titleNode.filter({hasText:'Title code'}).waitFor();
            // The formatting command must appear as Markdown on the left.
            await rich.locator('em').dblclick();
            await page.getByRole('button',{name:'Bold',exact:true}).click();
            await source.locator('.cm-line').filter({hasText:'***word***'}).waitFor();
            await titleNode.click();
            await page.keyboard.press('End');
            await page.keyboard.insertText(' rich');
            await source.locator('.cm-line').first().filter({hasText:'Title code rich'}).waitFor();
            await page.locator('.gramlot-ide-save:visible').click();
            await page.waitForFunction(() => gramlot.data.getItem('ide.status') === 'Saved.');
            await page.locator('[aria-label="Close note.md"]').click();
            await page.evaluate(() => gramlot.data.setItem('ide.browser.selectedPath', 'file'));
            await openMarkdown();
            await rich.getByRole('heading',{name:'Title code rich',exact:true}).waitFor();
            await rich.locator('strong').filter({hasText:'word'}).waitFor();
            assert.equal(await rich.locator('li').count(),2);
            assert.equal(await page.locator('#noteDialog gramlot-markdown-preview').isVisible(), false);
            await page.evaluate(() => gramlot.data.setItem('showNote', true));
            const iframe = page.locator('#noteDialog gramlot-markdown-preview iframe');
            await iframe.contentFrame().getByRole('heading', {name:'Hidden'}).waitFor();
            assert.equal(await iframe.getAttribute('sandbox'), '');
            assert.deepEqual(errors, []);
            console.log(engine + ': PASS Markdown drawer, toolbar, rich edits, save, reopen and hidden preview');
        } finally { await browser.close(); }
    }
} finally { server.close(); }
