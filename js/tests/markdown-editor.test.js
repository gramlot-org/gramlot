import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JSDOM} from 'jsdom';
import {SourceBag} from '@genrojs/builders';
import {fromTytx} from '@genrojs/tytx';
import {createMarkdownCodec} from '../src/components/markdown-codec.js';
import {renderMarkdownDocument} from '../src/components/markdown-document.js';
import {MARKDOWN_EDITOR_COMMANDS, MARKDOWN_EDITOR_TOOLBAR} from '../src/components/markdown-editor-commands.js';
import {Gramlot,GramlotBuilder} from '../src/index.js';
import layout from '../src/components/layout.js';
import editors from '../src/components/editors.js';
import {layoutWindow} from './helpers/layout-window.js';
import {TextSelection, Plugin, PluginKey} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';

const dom=new JSDOM('<body></body>',{pretendToBeVisual:true});
const {window}=dom;
for(const name of ['window','document','MutationObserver','Window','HTMLElement','Node','getComputedStyle'])globalThis[name]=window[name];
layoutWindow(window);
window.ResizeObserver??=class {observe() {} disconnect() {}};
window.Range.prototype.getClientRects=()=>[];
window.Range.prototype.getBoundingClientRect=()=>({left:0,right:0,top:0,bottom:0,width:0,height:0});
const codec=createMarkdownCodec(window.document);
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
const collections=[layout,editors];
// The engine keeps its EditorView internal. These engine tests reach it through the views that ProseMirror creates.
const views=new Set(), someProp=EditorView.prototype.someProp;
EditorView.prototype.someProp=function(...args){views.add(this);return someProp.apply(this,args);};
const viewOf=host=>[...views].find(view=>!view.isDestroyed&&host.control.contains(view.dom));
function fixture(source,attrs={},previewAttrs={},language=null) {
    window.document.body.innerHTML='<main id="gramlot-root"></main>';
    const app=new Gramlot({document:window.document,transport:false,sourceLanguage:language,collections});
    // The page bootstrap registers the collection commands; this fixture starts Gramlot directly.
    editors.registerCommands(app);
    const builder=new GramlotBuilder(null,{collections});
    app.data.setItem('source',source);
    const frame=builder.root.markdownEditor({canvas_id:'editor',value:'^source',...attrs});
    builder.root.markdownPreview({id:'preview',value:'^source',...previewAttrs});
    app.src.startSource(builder.toTytx());
    const frameNode=()=>app.src.source.getNode('main').staticValue.getNodes()[0];
    return {app,frame,host:window.document.getElementById('editor'),preview:window.document.getElementById('preview'),stop:()=>app.dispose(),
        line:path=>frameNode().staticValue.getNode(path),
        press(path){app.src.renderer.getDomNode(this.line(path)).control.dispatchEvent(new window.MouseEvent('click',{bubbles:true,composed:true}));}};
}
test('supported Markdown keeps its document structure and complex blocks retain exact source',()=>{
    const source='# Title\n\nParagraph **bold** and *italic*.\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n<div>HTML</div>\n\n~~strike~~\n';
    const parsed=codec.parse(source),types=[];parsed.forEach(n=>types.push(n.type.name));
    assert.deepEqual(types,['heading','paragraph','source_block','source_block','source_block']);
    const result=codec.serialize(parsed);assert.ok(result.includes('| A | B |\n| - | - |\n| 1 | 2 |'));assert.ok(result.includes('<div>HTML</div>'));assert.ok(result.includes('~~strike~~'));
    assert.equal(codec.parse('```html\n<div>x</div>\n```').firstChild.type.name,'code_block');
    const nested=codec.parse('> | A | B |\n> | - | - |\n> | 1 | 2 |');assert.equal(nested.firstChild.type.name,'source_block');
});
test('inline HTML is an html_inline node in its text block; HTML blocks stay source blocks',()=>{
    const names=doc=>{const found=[];doc.descendants(node=>{found.push(node.type.name);});return found;};
    for(const [source,expected] of [['a <b>x</b> b',['paragraph','text','html_inline','text','html_inline','text']],
        ['## T <kbd>K</kbd>',['heading','text','html_inline','text','html_inline']],
        ['> q <!-- note -->',['blockquote','paragraph','text','html_inline']],
        ['<div>HTML</div>',['source_block']]]) {
        const doc=codec.parse(source);
        assert.deepEqual(names(doc),expected,source);
        assert.equal(codec.serialize(doc),source,source);
    }
    assert.equal(codec.parse('a <b>x</b> b').firstChild.child(1).attrs.value,'<b>');
});
test('a source block in a list item or a quote gets the container prefix on each line',()=>{
    const {nodes}=codec.schema,table='| A |\n|---|\n| 1 |';
    const blocks=()=>[nodes.paragraph.create(null,codec.schema.text('item')),nodes.source_block.create({source:table})];
    const listed=codec.serialize(nodes.doc.create(null,nodes.bullet_list.create(null,nodes.list_item.create(null,blocks()))));
    assert.equal(listed,'* item\n\n  | A |\n  |---|\n  | 1 |');
    const quoted=codec.serialize(nodes.doc.create(null,nodes.blockquote.create(null,blocks())));
    assert.equal(quoted,'> item\n>\n> | A |\n> |---|\n> | 1 |');
    for (const value of [listed,quoted]) assert.match(renderMarkdownDocument(value),/<table>/);
});
test('reference definitions and frontmatter retain the whole source as one opaque block',()=>{
    for(const source of ['---\ntitle: Demo\n---\n\n# Heading','[guide]: https://example.com\n\n[guide]']){
        const doc=codec.parse(source);assert.equal(doc.childCount,1);assert.equal(doc.firstChild.attrs.source,source);
    }
});
test('Markdown preview renders syntax while keeping active HTML and unsafe links inert',()=>{
    const html=renderMarkdownDocument('# Title\n\n**Bold**\n\n<script>alert(1)</script>\n\n[x](javascript:alert(1))');
    assert.match(html,/<h1>Title<\/h1>/);assert.match(html,/<strong>Bold<\/strong>/);
    assert.doesNotMatch(html,/<script/);assert.doesNotMatch(html,/<a href="javascript/);assert.match(html,/default-src 'none'/);
});
test('live edits update Data and preview; undo restores exact source, external updates retain the engine and history',async()=>{
    const original='# Original\n\nA paragraph.\n',f=fixture(original);await f.host.ready;await f.preview.ready;
    assert.equal(f.preview.parameters.allowHtml,false);
    const engine=f.host.engine,view=viewOf(f.host);
    let inputs=0;f.host.addEventListener('input',()=>inputs++);
    view.dispatch(view.state.tr.insertText('Changed ',1));
    assert.match(f.app.data.getItem('source'),/# Changed Original/);assert.equal(inputs,1);
    assert.match(f.preview.frame.srcdoc,/<h1>Changed Original<\/h1>/);assert.equal(f.preview.frame.getAttribute('sandbox'),'');
    assert.equal(f.host.undo(),true);assert.equal(f.app.data.getItem('source'),original);
    assert.equal(f.host.redo(),true);assert.match(f.app.data.getItem('source'),/Changed/);
    f.app.data.setItem('source','## Replaced\n');await f.host.ready;await f.preview.ready;
    assert.equal(f.host.engine,engine);assert.equal(viewOf(f.host),view);
    assert.equal(view.state.doc.firstChild.textContent,'Replaced');
    assert.equal(inputs,3); // typing, undo, redo; external Data never echoes an input
    assert.equal(f.host.undo(),true);assert.match(f.app.data.getItem('source'),/Changed/);
    assert.equal(f.host.undo(),true);assert.equal(f.app.data.getItem('source'),original);
    assert.equal(f.host.redo(),true);assert.equal(f.host.redo(),true);
    assert.equal(view.state.doc.firstChild.textContent,'Replaced');
    f.stop();await tick();assert.equal(f.host.engine,null);
});
test('toolbar formatting uses the same Markdown Data and read-only rejects document changes',async()=>{
    const f=fixture('Hello world\n',{readonly:'^locked'});f.app.data.setItem('locked',false);await f.host.ready;await f.preview.ready;
    const view=viewOf(f.host);view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc,1,6)));
    f.press('top.bar.bold');await tick();assert.match(f.app.data.getItem('source'),/\*\*Hello\*\* world/);
    const saved=f.app.data.getItem('source');f.app.data.setItem('locked',true);await tick();
    assert.equal(f.line('top.bar.bold').getAttr('disabled'),true);
    view.dispatch(view.state.tr.insertText('Blocked',1));assert.equal(f.app.data.getItem('source'),saved);assert.equal(f.host.undo(),false);
    f.app.data.setItem('source','External update');await f.host.ready;await f.preview.ready;assert.equal(view.state.doc.textContent,'External update');f.stop();
});
test('deferred writes commit on blur and disabled controls remain noneditable',async()=>{
    const f=fixture('Before',{live:false,disabled:'^disabled'});f.app.data.setItem('disabled',false);await f.host.ready;await f.preview.ready;
    const view=viewOf(f.host);
    view.dispatch(view.state.tr.insertText('After ',1));assert.equal(f.app.data.getItem('source'),'Before');
    view.dom.dispatchEvent(new window.FocusEvent('blur'));assert.equal(f.app.data.getItem('source'),'After Before');
    f.app.data.setItem('disabled',true);assert.equal(view.dom.getAttribute('contenteditable'),'false');assert.equal(view.dom.getAttribute('tabindex'),'-1');f.stop();
});
test('native contenteditable mutations pass through the same ProseMirror model into Data',async()=>{
    const f=fixture('# Original\n');await f.host.ready;await f.preview.ready;
    const view=viewOf(f.host);
    view.dom.querySelector('h1').firstChild.nodeValue='Typed in browser';
    view.domObserver.flush();
    assert.equal(f.app.data.getItem('source'),'# Typed in browser');
    f.stop();
});
test('rich paste parsing excludes unsafe link and image targets',async()=>{
    const {DOMParser}=await import('prosemirror-model');
    const content=window.document.createElement('div');
    content.innerHTML='<p><a href="javascript:alert(1)">unsafe</a> <a href="https://example.com">safe</a><img src="data:image/svg+xml,bad"></p>';
    const parsed=DOMParser.fromSchema(codec.schema).parse(content);
    let links=[],images=[];parsed.descendants(node=>{for(const mark of node.marks)if(mark.type.name==='link')links.push(mark.attrs.href);if(node.type.name==='image')images.push(node.attrs.src);});
    assert.deepEqual(links,['https://example.com']);assert.deepEqual(images,[]);
});
test('disposing during lazy startup does not leave an editor or late writes',async()=>{
    const f=fixture('Draft');f.stop();await f.host.ready;await f.preview.ready;await tick();
    assert.equal(f.host.engine,null);assert.equal(f.host.isConnected,false);
});


test('optional embedded HTML preserves formatting but strips executable content',()=>{
    const source = '<div class="note" style="color:red"><strong>HTML note</strong></div>\n\n' +
        '<script>alert(1)</script><img src="x" onerror="alert(2)">' +
        '<a href="javascript:alert(3)" onclick="alert(4)">bad link</a>' +
        '<iframe srcdoc="&lt;script&gt;alert(5)&lt;/script&gt;"></iframe>' +
        '<style>body{display:none}</style><form><input name="x"></form>';
    const html=renderMarkdownDocument(source,{allowHtml:true,document:window.document});
    const body=new JSDOM(html).window.document.body;
    assert.equal(body.querySelector('.note strong').textContent,'HTML note');
    assert.equal(body.querySelector('.note').style.color,'red');
    assert.equal(body.querySelector('script,iframe,style,form,input'),null);
    assert.equal(body.querySelector('[onerror],[onclick],[srcdoc]'),null);
    assert.equal(body.querySelector('a').getAttribute('href'),null);
    assert.match(html,/default-src 'none'/);
    const disabled=renderMarkdownDocument(source);
    assert.match(disabled,/&lt;div/);assert.doesNotMatch(disabled,/<div class="note"/);
});

test('allowHtml binding changes only the preview, retaining Markdown and rich-editor history',async()=>{
    const original='A paragraph.\n\n<div class="note"><em>Embedded HTML</em></div>\n';
    const f=fixture(original,{}, {allowHtml:'^allowHtml'});f.app.data.setItem('allowHtml',false);await f.host.ready;await f.preview.ready;
    const engine=f.host.engine;
    assert.equal(f.preview.parameters.allowHtml,false);
    assert.match(f.preview.frame.srcdoc,/&lt;div/);
    const view=viewOf(f.host);
    view.dispatch(view.state.tr.insertText('Edited ',1));
    const edited=f.app.data.getItem('source');
    assert.ok(edited.includes('<div class="note"><em>Embedded HTML</em></div>'));
    f.app.data.setItem('allowHtml',true);
    assert.match(f.preview.frame.srcdoc,/<div class="note"><em>Embedded HTML<\/em><\/div>/);
    assert.equal(f.app.data.getItem('source'),edited);assert.equal(f.host.engine,engine);
    assert.equal(f.preview.frame.getAttribute('sandbox'),'');
    assert.equal(f.host.shadowRoot.querySelector('.markdown-source-block em'),null);
    f.app.data.setItem('allowHtml',false);
    assert.match(f.preview.frame.srcdoc,/&lt;div/);
    assert.equal(f.host.undo(),true);assert.equal(f.app.data.getItem('source'),original);
    f.stop();
});


test('Data updates retain ProseMirror plugins and mapped selection without an input echo',async()=>{
    const f=fixture('# Heading\n\nParagraph.\n');await f.host.ready;await f.preview.ready;
    const engine=f.host.engine,view=viewOf(f.host),key=new PluginKey('retained');
    const plugin=new Plugin({key,state:{init:()=>({retained:true}),apply:(_tr,value)=>value}});
    view.updateState(view.state.reconfigure({plugins:[...view.state.plugins,plugin]}));
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc,3)));
    const state=key.getState(view.state);let inputs=0;f.host.addEventListener('input',()=>inputs++);
    f.app.data.setItem('source','# Heading\n\nParagraph expanded.\n');
    assert.equal(f.host.engine,engine);assert.equal(viewOf(f.host),view);
    assert.equal(key.getState(view.state),state);assert.equal(view.state.selection.anchor,3);
    assert.equal(inputs,0);f.stop();
});

const shape = bag => bag.getNodes().map(node => ({label: node.label, tag: node.nodeTag, attrs: node.getAttr(),
    children: node.staticValue instanceof SourceBag ? shape(node.staticValue) : node.staticValue}));

test('Python and JS markdownEditor produce the same Source composition and routing', () => {
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
from gramlot import GramlotBuilder
from importlib.resources import files
import json
b=GramlotBuilder(collections=[json.loads(files('gramlot').joinpath('collections/'+name+'.json').read_text()) for name in ['layout','editors']])
e=b.root.markdownEditor(datapath='doc',value='^.text',lbl='Body',readonly='^.locked',canvas_nodeId='body',frame_class_='sheet')
e.toolbar.menuline('documents:save')
e.bottom.menu(presentation='bar').menuline('markdownEditor:bold')
b.root.markdownEditor(value='^plain',toolbar=False,height='200px')
b.root.markdownEditor(value='^short',toolbar=['history','bold','italic','-','link','lists'])
b.root.markdownEditor(datapath='doc',value='^.text',split=True,readonly='^.locked',preview_allowHtml='^.html',canvas_nodeId='source')
print(b.to_tytx())
`], {encoding: 'utf8'}).trim();
    const b = new GramlotBuilder(null, {collections});
    const e = b.root.markdownEditor({datapath:'doc', value:'^.text', lbl:'Body', readonly:'^.locked', canvas_nodeId:'body', frame_class_:'sheet'});
    e.toolbar.menuline('documents:save');
    e.bottom.menu({presentation:'bar'}).menuline('markdownEditor:bold');
    b.root.markdownEditor({value:'^plain', toolbar:false, height:'200px'});
    b.root.markdownEditor({value:'^short', toolbar:['history', 'bold', 'italic', '-', 'link', 'lists']});
    b.root.markdownEditor({datapath:'doc', value:'^.text', split:true, readonly:'^.locked', preview_allowHtml:'^.html', canvas_nodeId:'source'});
    assert.deepEqual(shape(fromTytx(wire)), shape(b.source));
});

const toolbarEntries = frame => frame.toolbar.staticValue.getNodes().map(node => node.getAttr('command') ?? (node.staticValue === '-' ? '-' : node.label));

test('the toolbar option chooses groups, commands and dividers, in order, for both editors', () => {
    const b = new GramlotBuilder(null, {collections});
    const short = b.root.markdownEditor({value:'^x', toolbar:['history', 'bold', 'italic', '-', 'link', 'lists', 'hr']});
    assert.deepEqual(toolbarEntries(short), ['markdownEditor:undo', 'markdownEditor:redo', '-', 'markdownEditor:bold',
        'markdownEditor:italic', '-', 'markdownEditor:link', '-', 'markdownEditor:ul', 'markdownEditor:ol',
        'markdownEditor:outdent', 'markdownEditor:indent', '-', 'markdownEditor:hr']);
    const blocks = b.root.markdownEditor({value:'^x', toolbar:['paragraph']});
    assert.deepEqual(toolbarEntries(blocks), ['paragraph']);
    assert.equal(blocks.toolbar.staticValue.getNode('paragraph').staticValue.getNodes()[0].staticValue.getNodes().length, 9);
    const html = b.root.htmlEditor({value:'^x', toolbar:['bold', 'align', 'insert']});
    assert.deepEqual(toolbarEntries(html), ['htmlEditor:bold', 'align', '-', 'htmlEditor:link', 'htmlEditor:image', 'htmlEditor:table', 'htmlEditor:hr']);
    assert.throws(() => b.root.markdownEditor({value:'^x', toolbar:['bold', 'underline']}), /markdownEditor toolbar: unknown entry 'underline'/);
    assert.throws(() => b.root.markdownEditor({value:'^x', toolbar:['marks', 'bold']}), /'bold' is given twice/);
    assert.throws(() => b.root.htmlEditor({value:'^x', toolbar:['-']}), /htmlEditor toolbar: no command/);
});

test('markdownEditor routes canvas parameters to the canvas and composes the standard toolbar', () => {
    const b = new GramlotBuilder(null, {collections});
    const e = b.root.markdownEditor({datapath:'doc', value:'^.text', lbl:'Body', live:false, canvas_nodeId:'body'});
    assert.equal(e.nodeTag, 'framePane');
    const canvas = e.staticValue.getNode('center.canvas');
    assert.equal(canvas.nodeTag, 'markdownEditorCanvas');
    assert.deepEqual(Object.fromEntries(['value', 'lbl', 'live', 'nodeId', 'frameTarget', 'height'].map(name => [name, canvas.getAttr(name)])),
        {value:'^.text', lbl:'Body', live:false, nodeId:'body', frameTarget:true, height:'100%'});
    assert.deepEqual(MARKDOWN_EDITOR_TOOLBAR, ['history', 'block', 'marks', 'lists', 'insert']);
    // One divider between two groups; paragraph is a submenu.
    assert.deepEqual(toolbarEntries(e), ['undo', 'redo', '-', 'paragraph', '-', 'bold', 'italic', 'code', '-',
        'ul', 'ol', 'outdent', 'indent', '-', 'link', 'image', 'hr'].map(name => name === '-' || name === 'paragraph' ? name : `markdownEditor:${name}`));
    const paragraph = e.toolbar.staticValue.getNode('paragraph').staticValue.getNodes()[0].staticValue.getNodes();
    assert.deepEqual(paragraph.map(node => node.getAttr('parameters').tag), ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'pre']);
    assert.throws(() => b.root.markdownEditor({value:'^x', toolbar:false}).toolbar, /no toolbar/);
    assert.throws(() => b.root.markdownEditor({value:'^x', toolbar:'yes'}), /toolbar requires a boolean or a list/);
    assert.throws(() => b.root.markdownEditor({value:'^x', canvas_frameTarget:false}), /composed by markdownEditor/);
});

test('the markdownEditor command group registers each command once, with its publication', () => {
    const {window:other} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:other.document, transport:false, collections});
    editors.registerCommands(app);
    try {
        for (const [name, definition] of Object.entries(MARKDOWN_EDITOR_COMMANDS)) {
            const registered = app.commands.get(`markdownEditor:${name}`);
            assert.equal(registered.publish, name);
            assert.equal(registered.label, definition.label);
        }
        assert.equal(app.commands.get('htmlEditor:bold').publish, 'bold');
    } finally { app.dispose(); other.close(); }
});

/** Select the text from `from` to `to` (document positions) in the editor view. */
const select=(view,from,to=from)=>view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc,from,to)));
/** Press one key in the editor, as the browser keydown event does. */
const press=(view,key,shiftKey=false)=>view.dom.dispatchEvent(new window.KeyboardEvent('keydown',{key,shiftKey,bubbles:true,cancelable:true}));
/** Type text one character at a time through the input rule entry point, as the browser text input does. */
/** Paste plain text in the editor, as the browser paste event does. */
function paste(view,text) {
    const event=new window.Event('paste',{bubbles:true,cancelable:true});
    event.clipboardData={types:['text/plain'],getData:format=>format==='text/plain' ? text : ''};
    view.dom.dispatchEvent(event);
    assert.equal(event.defaultPrevented,true,'ProseMirror handles the paste');
}
function type(view,text) {
    for (const character of text) {
        const {from,to}=view.state.selection;
        if(!view.someProp('handleTextInput',handler=>handler(view,from,to,character)))view.dispatch(view.state.tr.insertText(character,from,to));
    }
}

test('block, mark and list commands of the frame toolbar edit the Markdown Data',async()=>{
    const f=fixture('Hello world\n');await f.host.ready;
    const view=viewOf(f.host), source=()=>f.app.data.getItem('source');
    select(view,1,6);f.press('top.bar.italic');await tick();assert.equal(source(),'*Hello* world');
    f.press('top.bar.italic');select(view,1,6);f.press('top.bar.code');await tick();assert.equal(source(),'`Hello` world');
    f.press('top.bar.code');await tick();
    f.press('top.bar.paragraph.menu_0.h3');await tick();assert.equal(source(),'### Hello world');
    f.press('top.bar.paragraph.menu_0.pre');await tick();assert.equal(source(),'```\nHello world\n```');
    f.press('top.bar.paragraph.menu_0.p');f.press('top.bar.paragraph.menu_0.blockquote');await tick();assert.equal(source(),'> Hello world');
    // Back to the initial document: the Data keeps the exact original source.
    f.press('top.bar.paragraph.menu_0.blockquote');await tick();assert.equal(source(),'Hello world\n');
    f.press('top.bar.ul');await tick();assert.equal(source(),'* Hello world');
    f.press('top.bar.ol');await tick();assert.equal(source(),'1. Hello world');
    f.press('top.bar.ol');await tick();assert.equal(source(),'Hello world\n');
    select(view,view.state.doc.content.size-1);f.press('top.bar.hr');await tick();assert.equal(source(),'Hello world\n\n---');
    assert.equal(f.host.undo(),true);assert.equal(source(),'Hello world\n');
    f.stop();
});

test('the canvas writes checked and disabled on the markdownEditor menulines of its frame',async()=>{
    const f=fixture('## Title\n\n* **one**\n* two\n',{readonly:'^locked'});f.app.data.setItem('locked',false);await f.host.ready;
    const view=viewOf(f.host), state=path=>[f.line(path).getAttr('checked'),f.line(path).getAttr('disabled')];
    await tick();
    assert.deepEqual(state('top.bar.paragraph.menu_0.h2'),[true,false]);
    assert.deepEqual(state('top.bar.paragraph.menu_0.p'),[false,false]);
    assert.deepEqual(state('top.bar.undo'),[null,true]);
    assert.deepEqual(state('top.bar.ul'),[false,false]);
    // Inside the bold text of the first list item: the first item cannot be indented.
    let position=0;view.state.doc.descendants((node,pos)=>{if(node.text==='one')position=pos+1;});
    select(view,position);await tick();
    assert.deepEqual(state('top.bar.bold'),[true,false]);
    assert.deepEqual(state('top.bar.ul'),[true,false]);
    assert.deepEqual(state('top.bar.ol'),[false,false]);
    assert.deepEqual(state('top.bar.indent'),[null,true]);
    assert.deepEqual(state('top.bar.outdent'),[null,false]);
    assert.deepEqual(state('top.bar.link'),[false,false]);
    f.app.data.setItem('locked',true);await tick();
    for(const path of ['top.bar.bold','top.bar.ul','top.bar.hr','top.bar.paragraph.menu_0.h1'])assert.equal(f.line(path).getAttr('disabled'),true,path);
    f.stop();
});

test('Markdown input rules make headings, quotes, lists and code blocks',async()=>{
    for(const [typed,expected] of [['## Title','## Title'],['> Quote','> Quote'],['- Item','* Item'],['* Item','* Item'],
        ['1. First','1. First'],['```code','```\ncode\n```']]) {
        const f=fixture('');await f.host.ready;
        const view=viewOf(f.host);select(view,1);type(view,typed);
        assert.equal(f.app.data.getItem('source'),expected,typed);
        f.stop();
    }
    const f=fixture('');await f.host.ready;
    const view=viewOf(f.host);select(view,1);type(view,'## ');press(view,'Backspace');
    assert.equal(view.state.doc.firstChild.type.name,'paragraph','Backspace undoes the input rule');
    f.stop();
});
test('Markdown input rules make bold, italic, code and links',async()=>{
    for(const [typed,expected,mark] of [['a **bold** b','a **bold** b','strong'],['a __bold__ b','a **bold** b','strong'],
        ['a *it* b','a *it* b','em'],['a _it_ b','a *it* b','em'],['a `code` b','a `code` b','code'],
        ['a [site](https://example.org) b','a [site](https://example.org) b','link']]) {
        const f=fixture('');await f.host.ready;
        const view=viewOf(f.host);select(view,1);type(view,typed);
        assert.equal(f.app.data.getItem('source'),expected,typed);
        assert.equal(view.state.doc.firstChild.child(1).marks[0].type.name,mark,typed);
        assert.equal(view.state.doc.firstChild.lastChild.marks.length,0,`${typed}: the text after the mark is plain`);
        f.stop();
    }
    for(const typed of ['snake_case_name','[x](javascript:alert(1))']) {
        const f=fixture('');await f.host.ready;
        const view=viewOf(f.host);select(view,1);type(view,typed);
        assert.equal(view.state.doc.firstChild.childCount,1,typed);assert.equal(view.state.doc.firstChild.firstChild.marks.length,0,typed);
        f.stop();
    }
    const f=fixture('');await f.host.ready;
    const view=viewOf(f.host);select(view,1);type(view,'**b**');press(view,'Backspace');
    assert.equal(view.state.doc.textContent,'**b**','Backspace undoes the input rule');
    f.stop();
});

test('Enter splits a list item; Tab and Shift-Tab indent and outdent it',async()=>{
    const f=fixture('* one\n');await f.host.ready;
    const view=viewOf(f.host), source=()=>f.app.data.getItem('source');
    select(view,view.state.doc.content.size-3);press(view,'Enter');type(view,'two');
    assert.equal(source(),'* one\n* two');
    press(view,'Tab');assert.equal(source(),'* one\n  * two');
    press(view,'Tab',true);assert.equal(source(),'* one\n* two');
    f.stop();
});

test('pasted Markdown text becomes rich content; inside a code block it stays text',async()=>{
    const f=fixture('');await f.host.ready;
    const view=viewOf(f.host), source=()=>f.app.data.getItem('source');
    select(view,1);
    paste(view,'## Pasted\n\n- **one**\n- two\n');
    assert.equal(source(),'## Pasted\n\n* **one**\n* two');
    f.app.data.setItem('source','Start\n');
    select(view,view.state.doc.content.size-1);
    paste(view,'*more*');
    assert.equal(source(),'Start*more*');
    f.app.data.setItem('source','```\ncode\n```\n');
    select(view,view.state.doc.content.size-1);
    paste(view,'## kept');
    assert.equal(source(),'```\ncode## kept\n```');
    f.stop();
});
test('pasted inline HTML stays in the paragraph and the next key types after it (#348)',async()=>{
    const f=fixture('');await f.host.ready;
    const view=viewOf(f.host), source=()=>f.app.data.getItem('source');
    select(view,1);
    paste(view,'<b>x</b>');
    assert.equal(source(),'<b>x</b>');
    assert.equal(view.state.selection.empty,true,'the cursor is a text cursor after the pasted text');
    assert.equal(view.state.selection.from,view.state.doc.content.size-1);
    type(view,'!');
    assert.equal(source(),'<b>x</b>!');
    f.stop();
});

test('split puts a Markdown source and the preview of the same value in one frame without a toolbar (#353)', () => {
    const b = new GramlotBuilder(null, {collections});
    const frame = b.root.markdownEditor({datapath:'doc', value:'^.text', split:true, readonly:'^.locked', preview_allowHtml:'^.html', canvas_nodeId:'source'});
    assert.equal(frame.nodeTag, 'framePane');
    assert.equal(frame.getAttr('datapath'), 'doc');
    assert.equal(frame.staticValue.getNode('top'), null, 'a split frame has no toolbar');
    const panes = frame.center.staticValue.getNodes()[0];
    assert.equal(panes.nodeTag, 'borderContainer');
    const [left, center] = panes.staticValue.getNodes();
    assert.deepEqual([left.getAttr('region'), left.getAttr('splitter'), center.getAttr('region')], ['left', true, 'center']);
    const canvas = left.staticValue.getNode('canvas'), preview = center.staticValue.getNode('preview');
    assert.equal(canvas.nodeTag, 'codeMirror');
    assert.deepEqual(['value', 'language', 'readonly', 'nodeId', 'frameTarget'].map(name => canvas.getAttr(name)),
        ['^.text', 'markdown', '^.locked', 'source', true]);
    assert.equal(preview.nodeTag, 'markdownPreview');
    assert.deepEqual([preview.getAttr('value'), preview.getAttr('allowHtml')], ['^.text', '^.html']);
    assert.throws(() => b.root.markdownEditor({value:'^x', split:'yes'}), /markdownEditor split requires a boolean/);
    assert.throws(() => b.root.markdownEditor({value:'^x', preview_allowHtml:true}), /preview_\* options require split/);
    assert.throws(() => b.root.markdownEditor({value:'^x', split:true, toolbar:['bold']}), /markdownEditor split has no toolbar/);
    assert.throws(() => b.root.markdownEditor({value:'^x', split:true, preview_value:'^y'}), /'preview_value' is composed by markdownEditor/);
    assert.throws(() => b.root.markdownEditor({value:'^x', split:true, canvas_language:'python'}), /'canvas_language' is composed by markdownEditor/);
    assert.throws(() => b.root.markdownEditor({split:true}), /markdownEditor split requires value/);
});

test('split source, rich editor and preview share one value while the views switch (#353)', async () => {
    window.document.body.innerHTML = '<main id="gramlot-root"></main>';
    const app = new Gramlot({document:window.document, transport:false, collections});
    editors.registerCommands(app);
    const b = new GramlotBuilder(null, {collections});
    app.data.setItem('source', '# Heading\n\nSome *emphasis*.\n\n* item');
    // The split view starts hidden, as a preview in a closed dialog or a later tab.
    app.data.setItem('view', 'rich');
    const views = b.root.tabContainer({selectedPage:'^view', height:'400px'});
    views.contentPane({title:'Split', pageName:'split', height:'100%'})
        .markdownEditor({split:true, value:'^source', canvas_id:'source', preview_id:'splitPreview', height:'100%'});
    views.contentPane({title:'Rich text', pageName:'rich', height:'100%'})
        .markdownEditor({value:'^source', canvas_id:'rich', height:'100%'});
    app.src.startSource(b.toTytx());
    const byId = id => window.document.getElementById(id);
    const source = byId('source'), rich = byId('rich'), preview = byId('splitPreview');
    await source.ready; await rich.ready; await preview.ready;
    const editor = source.editor, richView = viewOf(rich);
    assert.match(preview.frame.srcdoc, /<h1>Heading<\/h1>/);
    assert.match(preview.frame.srcdoc, /<em>emphasis<\/em>/);
    assert.match(preview.frame.srcdoc, /<li>item<\/li>/);
    assert.equal(preview.frame.getAttribute('sandbox'), '');
    assert.equal(preview.parameters.allowHtml, false, 'embedded HTML stays off by default');

    app.data.setItem('view', 'split');
    editor.view.dispatch({changes:{from:2, to:9, insert:'Title'}, selection:{anchor:7}});
    assert.equal(app.data.getItem('source'), '# Title\n\nSome *emphasis*.\n\n* item');
    assert.match(preview.frame.srcdoc, /<h1>Title<\/h1>/);
    assert.equal(preview.shadowRoot.querySelectorAll('iframe').length, 1);

    app.data.setItem('view', 'rich');
    assert.equal(richView.state.doc.firstChild.textContent, 'Title');
    richView.dispatch(richView.state.tr.insertText('New ', 1));
    assert.equal(app.data.getItem('source'), '# New Title\n\nSome *emphasis*.\n\n* item');

    app.data.setItem('view', 'split');
    assert.equal(source.editor, editor, 'the source engine is retained across view changes');
    assert.equal(editor.view.state.doc.toString(), '# New Title\n\nSome *emphasis*.\n\n* item');
    assert.match(preview.frame.srcdoc, /<h1>New Title<\/h1>/);
    assert.equal(rich.undo(), true, 'the rich editor keeps its own history');
    assert.equal(app.data.getItem('source'), '# Title\n\nSome *emphasis*.\n\n* item');
    assert.match(preview.frame.srcdoc, /<h1>Title<\/h1>/);
    assert.equal(viewOf(rich), richView);
    app.dispose();
});

test('localized Markdown editor and preview keep application text untouched', async t => {
    const original = 'Markdown editor {name}';
    dom.reconfigure({url:'https://example.test/?lang=it'});
    const f = fixture(original, {}, {}, 'en');
    t.after(() => {
        f.stop();
        dom.reconfigure({url:'about:blank'});
        window.document.documentElement.removeAttribute('lang');
        window.document.documentElement.removeAttribute('dir');
    });
    await f.host.ready;
    await f.preview.ready;
    assert.equal(viewOf(f.host).dom.getAttribute('aria-label'), 'Editor Markdown');
    assert.equal(f.preview.frame.title, 'Anteprima Markdown');
    assert.equal(f.app.data.getItem('source'), original);
});
