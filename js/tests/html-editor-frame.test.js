import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JSDOM} from 'jsdom';
import {SourceBag} from '@genrojs/builders';
import {fromTytx} from '@genrojs/tytx';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import layout from '../src/components/layout.js';
import editors from '../src/components/editors.js';
import {HTML_EDITOR_COMMANDS} from '../src/components/html-editor-commands.js';
import {layoutWindow} from './helpers/layout-window.js';

const collections = [layout, editors];
const settle = () => new Promise(resolve => setTimeout(resolve, 0));
const shape = bag => bag.getNodes().map(node => ({label: node.label, tag: node.nodeTag, attrs: node.getAttr(),
    children: node.staticValue instanceof SourceBag ? shape(node.staticValue) : node.staticValue}));

test('Python and JS htmlEditor produce the same Source composition and routing', () => {
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
from gramlot import GramlotBuilder
from importlib.resources import files
import json
b=GramlotBuilder(collections=[json.loads(files('gramlot').joinpath('collections/'+name+'.json').read_text()) for name in ['layout','editors']])
e=b.root.htmlEditor(datapath='doc',value='^.html',lbl='Body',readonly='^.locked',canvas_nodeId='body',frame_class_='sheet')
e.toolbar.menuline('documents:save')
e.bottom.menu(presentation='bar').menuline('htmlEditor:bold')
b.root.htmlEditor(value='^plain',toolbar=False,height='200px')
b.root.htmlEditor(value='^short',toolbar=['history','bold','italic','-','link','tools'])
print(b.to_tytx())
`], {encoding: 'utf8'}).trim();
    const b = new GramlotBuilder(null, {collections});
    const e = b.root.htmlEditor({datapath:'doc', value:'^.html', lbl:'Body', readonly:'^.locked', canvas_nodeId:'body', frame_class_:'sheet'});
    e.toolbar.menuline('documents:save');
    e.bottom.menu({presentation:'bar'}).menuline('htmlEditor:bold');
    b.root.htmlEditor({value:'^plain', toolbar:false, height:'200px'});
    b.root.htmlEditor({value:'^short', toolbar:['history', 'bold', 'italic', '-', 'link', 'tools']});
    assert.deepEqual(shape(fromTytx(wire)), shape(b.source));
});

test('htmlEditor routes canvas parameters to the canvas and composes the standard toolbar', () => {
    const b = new GramlotBuilder(null, {collections});
    const e = b.root.htmlEditor({datapath:'doc', value:'^.html', lbl:'Body', live:false, canvas_nodeId:'body'});
    assert.equal(e.nodeTag, 'framePane');
    assert.deepEqual({datapath:e.getAttr('datapath'), height:e.getAttr('height')}, {datapath:'doc', height:'400px'});
    const canvas = e.staticValue.getNode('center.canvas');
    assert.equal(canvas.nodeTag, 'htmlEditorCanvas');
    // box_height sizes the Labelbox wrapper of the canvas, so the canvas fills the frame center.
    assert.deepEqual(Object.fromEntries(['value', 'lbl', 'live', 'nodeId', 'frameTarget', 'height', 'box_height'].map(name => [name, canvas.getAttr(name)])),
        {value:'^.html', lbl:'Body', live:false, nodeId:'body', frameTarget:true, height:'100%', box_height:'100%'});
    const bar = e.toolbar;
    const entries = bar.staticValue.getNodes().map(node => node.getAttr('command') ?? (node.staticValue === '-' ? '-' : node.label));
    // The standard toolbar: the groups history, format, lists, insert and tools, with one divider between two groups.
    assert.deepEqual(entries, ['undo', 'redo', '-', 'paragraph', 'bold', 'italic', 'underline', 'strikethrough', 'color', 'eraser', '-',
        'ul', 'ol', 'outdent', 'indent', 'align', '-', 'link', 'image', 'table', 'hr', '-', 'find', 'selectall']
        .map(name => name === '-' || name === 'paragraph' || name === 'align' ? name : `htmlEditor:${name}`));
    const paragraph = bar.staticValue.getNode('paragraph').staticValue.getNodes()[0].staticValue.getNodes();
    assert.deepEqual(paragraph.map(node => node.getAttr('parameters').tag), ['p', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre']);
    assert.throws(() => b.root.htmlEditor({value:'^x', toolbar:false}).toolbar, /no toolbar/);
    assert.throws(() => b.root.htmlEditor({value:'^x', toolbar:'yes'}), /toolbar requires a boolean or a list/);
    assert.throws(() => b.root.htmlEditor({value:'^x', canvas_frameTarget:false}), /composed by htmlEditor/);
});

function fixture(t, author) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>', {url:'https://example.test/editor'}); layoutWindow(window);
    window.ResizeObserver ??= class { observe() {} disconnect() {} };
    const app = new Gramlot({document:window.document, transport:false, collections});
    t.after(() => { app.dispose(); window.close(); });
    // The page bootstrap registers the collection commands; this fixture starts Gramlot directly.
    editors.registerCommands(app);
    app.data.setItem('doc.html', '<p>Text</p>'); app.data.setItem('other.html', '<p>Other</p>');
    const b = new GramlotBuilder(null, {collections});
    author(b.root, app);
    app.src.startSource(b.toTytx());
    return {app, window, element:id => window.document.getElementById(id),
        click(id) { window.document.getElementById(id).control.dispatchEvent(new window.MouseEvent('click', {bubbles:true, composed:true})); }};
}

/** An engine double: Jodit's editing is outside these tests, the canvas contract is not. */
function engineDouble(host) {
    const calls = [], state = {bold:true, undo:false};
    host.engine?.destroy();
    host.engine = {calls, state, destroy() {}, configure() {}, replace() {}, focus() {},
        execute(name, message) { calls.push({name, parameters:message.parameters, command:message.command}); },
        commandState(name, parameters) {
            if (name === 'undo') return {disabled:!state.undo};
            if (name === 'bold') return {disabled:false, checked:state.bold};
            if (name === 'paragraph') return {disabled:false, checked:parameters.tag === 'h2'};
            return {disabled:false};
        }};
    return host.engine;
}

test('htmlEditor commands reach the canvas of their own frame, from every bar', async t => {
    const f = fixture(t, root => {
        const e = root.htmlEditor({datapath:'doc', value:'^.html', canvas_id:'canvas'});
        e.toolbar.staticValue.getNode('bold').setAttr({id:'bold'});
        e.toolbar.staticValue.getNode('paragraph.menu_0.h2').setAttr({id:'h2'});
        e.bottom.menu({presentation:'bar'}).menuline('htmlEditor:italic', {id:'italic'});
    });
    const host = f.element('canvas');
    await host.ready?.catch(() => {});
    const engine = engineDouble(host);
    f.click('bold'); f.click('italic'); f.click('h2');
    await settle();
    assert.deepEqual(engine.calls, [
        {name:'bold', parameters:{}, command:'htmlEditor:bold'},
        {name:'italic', parameters:{}, command:'htmlEditor:italic'},
        {name:'paragraph', parameters:{tag:'h2'}, command:'htmlEditor:paragraph'}]);
});

test('the canvas writes the command state on its frame menulines only', async t => {
    const f = fixture(t, root => {
        const e = root.htmlEditor({datapath:'doc', value:'^.html', canvas_id:'canvas'});
        e.bottom.menu({presentation:'bar'}).menuline('htmlEditor:bold', {node_label:'boldBelow'});
        root.htmlEditor({datapath:'other', value:'^.html', canvas_id:'other'});
    });
    const host = f.element('canvas'), other = f.element('other');
    await Promise.all([host.ready?.catch(() => {}), other.ready?.catch(() => {})]);
    const engine = engineDouble(host); engineDouble(other);
    const [frame, otherFrame] = f.app.src.source.getNode('main').staticValue.getNodes();
    const line = (node, path) => node.staticValue.getNode(path);
    host.editorStateChanged();
    assert.equal(line(frame, 'top.bar.bold').getAttr('checked'), true);
    assert.equal(line(frame, 'bottom.menu_0.boldBelow').getAttr('checked'), true);
    assert.equal(line(frame, 'top.bar.undo').getAttr('disabled'), true);
    assert.equal(line(frame, 'top.bar.paragraph.menu_0.h2').getAttr('checked'), true);
    assert.equal(line(frame, 'top.bar.paragraph.menu_0.p').getAttr('checked'), false);
    assert.equal(line(frame, 'top.bar.link').getAttr('checked'), null);
    assert.equal(line(otherFrame, 'top.bar.bold').getAttr('checked'), null);
    engine.state.bold = false; engine.state.undo = true;
    host.editorStateChanged();
    assert.equal(line(frame, 'top.bar.bold').getAttr('checked'), false);
    assert.equal(line(frame, 'bottom.menu_0.boldBelow').getAttr('checked'), false);
    assert.equal(line(frame, 'top.bar.undo').getAttr('disabled'), false);
});

test('the htmlEditor command group registers each command once, with its publication', () => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:window.document, transport:false, collections});
    editors.registerCommands(app);
    try {
        for (const [name, definition] of Object.entries(HTML_EDITOR_COMMANDS)) {
            const registered = app.commands.get(`htmlEditor:${name}`);
            assert.equal(registered.publish, name);
            assert.equal(registered.label, definition.label);
        }
    } finally { app.dispose(); window.close(); }
});
