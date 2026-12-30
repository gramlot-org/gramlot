import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import editors from '../src/components/editors.js';
import {codeMirrorWithOptions} from '../src/server/page.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import {undo, undoDepth} from '@codemirror/commands';
import {EditorState, StateField, StateEffect} from '@codemirror/state';
import {foldable, syntaxTree} from '@codemirror/language';
import {dragTabOut} from './helpers/drag-tab-out.js';

const {window} = new JSDOM('<body></body>', {pretendToBeVisual:true});
for (const name of ['window','document','MutationObserver','Window','HTMLElement','Node','getComputedStyle']) globalThis[name] = window[name];
Object.defineProperty(window.document, 'fonts', {value:new window.EventTarget()});
window.ResizeObserver = class {observe() {} unobserve() {} disconnect() {}};
window.Range.prototype.getClientRects = () => [];
window.Range.prototype.getBoundingClientRect = () => ({left:0,right:0,top:0,bottom:0,width:0,height:0});
function fixture(author) {
    window.document.body.innerHTML = '<main id="gramlot-root"></main>';
    const app = new Gramlot({document:window.document, transport:false, collections:[inputs,layout,editors]});
    const builder = new GramlotBuilder(null,{collections:[inputs,layout,editors]});
    app.data.setItem('document.content','def hello():\n    return 42\n');
    author(builder.root, app);
    app.src.startSource(builder.toTytx());
    return {app, host:window.document.getElementById('editor'), stop:() => app.dispose()};
}
function base(root, attributes={}) {root.codeMirror({id:'editor',value:'^document.content',language:'python',...attributes});}

test('editor grammar is portable; engine is not loaded by grammar authoring', () => {
    assert.deepEqual(editors.toDocument(), JSON.parse(readFileSync(new URL('../../src/gramlot/collections/editors.json',import.meta.url))));
    const b = new GramlotBuilder(null,{collections:[inputs,layout,editors]});
    codeMirrorWithOptions(b.root,{datapath:'document',value:'^.content'});
    assert.match(b.toTytx(), /codeMirror/);
});

test('live binding writes once; external updates preserve the engine and undo history without echoing Data', async () => {
    const {app,host} = fixture(root => base(root));
    await host.ready;
    const engine=host.editor, view=engine.view;
    let inputs=0; host.addEventListener('input',()=>inputs++);
    view.dispatch({changes:{from:0,insert:'# comment\n'},selection:{anchor:10}});
    assert.equal(app.data.getItem('document.content'),view.state.doc.toString());
    assert.equal(inputs,1);
    assert.equal(undoDepth(view.state),1);
    app.data.setItem('document.content','new document');
    assert.equal(view.state.doc.toString(),'new document');
    assert.equal(inputs,1); assert.equal(undoDepth(view.state),2);
    assert.equal(host.editor,engine);assert.equal(host.editor.view,view);
    assert.equal(host.undo(),true);assert.match(app.data.getItem('document.content'),/^# comment/);
    assert.equal(host.undo(),true);assert.match(app.data.getItem('document.content'),/^def/);
    assert.equal(host.redo(),true);assert.equal(host.redo(),true);
    assert.equal(app.data.getItem('document.content'),'new document');
    host.remove(); assert.equal(host.editor,null);
});

test('the default mono face follows the theme while an authored font remains local', async () => {
    const {app,host} = fixture((root,app) => {
        app.data.setItem('font','monospace');
        base(root,{fontFamily:'^font'});
    });
    try {
        await host.ready;
        const view = host.editor.view;
        assert.equal(host.control.style.fontFamily, 'var(--gramlot-sys-typescale-code-font, monospace)');
        app.data.setItem('font','Courier');
        assert.equal(host.control.style.fontFamily, 'Courier');
        assert.equal(host.editor.view,view);
    } finally {app.dispose();}
});

test('theme bindings follow Data and return to application styling without resetting history',async t=>{
    const {app,host,stop}=fixture(root=>base(root,{theme:'^document.theme'}));
    t.after(stop);
    await host.ready;
    const {view}=host.editor;
    assert.equal(host.parameters.theme,null);
    view.dispatch({changes:{from:0,insert:'# edit\n'},selection:{anchor:12,head:8}});
    const {selection,doc}=view.state;
    for (const theme of ['light','dark','one-dark','dracula','monokai','solarized',null]) {
        app.data.setItem('document.theme',theme);
        assert.equal(host.parameters.theme,theme);
        assert.equal(host.editor.view,view);
        assert.ok(view.state.selection.eq(selection));
        assert.equal(view.state.doc,doc);
        assert.equal(undoDepth(view.state),1);
    }
    assert.equal(host.undo(),true);
    assert.match(app.data.getItem('document.content'),/^def/);
});

test('theme rejects unsupported names instead of choosing a fallback',()=>{
    for (const theme of ['One Dark','solarized-dark','application','']) {
        assert.throws(()=>fixture(root=>base(root,{theme})),/Unsupported CodeMirror theme/);
    }
});

test('editor options share an explicit theme binding with the caller',async t=>{
    const {app,host,stop}=fixture((root,app)=>{
        app.data.setItem('document.palette','dracula');
        codeMirrorWithOptions(root,{datapath:'document',value:'^.content',id:'editor',theme:'^.palette'});
    });
    t.after(stop);
    await host.ready;
    assert.equal(host.parameters.theme,'dracula');
    const field=window.document.querySelector('.gramlot-editor-settings gramlot-filtering-select');
    assert.equal(field.parameters.value,'dracula');
    app.data.setItem('document.palette',null);
    assert.equal(field.parameters.value,null);
    assert.equal(host.parameters.theme,null);
});

test('configuration and theme do not replace view, selection or undo history',async () => {
    const {app,host}=fixture((root,app)=>{app.data.setItem('wrap',true); app.data.setItem('language','python');base(root,{lineWrapping:'^wrap',language:'^language'});});
    await host.ready; const view=host.editor.view;
    view.dispatch({changes:{from:0,insert:'x'},selection:{anchor:1}});
    host.style.setProperty('--gramlot-editor-keyword','#b2c5ff');
    host.style.setProperty('--gramlot-color-secondary-bg','#404659');
    app.data.setItem('wrap',false); app.data.setItem('language','markdown');
    assert.equal(host.editor.view,view); assert.equal(view.state.selection.main.head,1); assert.equal(undoDepth(view.state),1);
    assert.equal(view.contentDOM.classList.contains('cm-lineWrapping'),false); undo(view); assert.match(app.data.getItem('document.content'),/^def/);
    app.data.setItem('document.content','# markdown'); assert.equal(view.contentDOM.classList.contains('cm-lineWrapping'),false);
    host.remove();
});

test('external restore of the initial value reaches the editor after a live edit',async () => {
    const {app,host}=fixture(root=>base(root));
    await host.ready;
    const original=app.data.getItem('document.content');
    host.editor.view.dispatch({changes:{from:0,insert:'# edit\n'}});
    app.data.setItem('document.content',original);
    assert.equal(host.editor.view.state.doc.toString(),original);
    host.remove();
});

test('readonly and disabled use engine facets and keep Data projection',async () => {
    const {app,host}=fixture((root,app)=>{app.data.setItem('locked',true);app.data.setItem('disabled',false);base(root,{readonly:'^locked',disabled:'^disabled'});});
    await host.ready; const view=host.editor.view;
    assert.equal(view.state.facet(EditorState.readOnly),true);
    app.data.setItem('document.content','incoming'); assert.equal(view.state.doc.toString(),'incoming');
    app.data.setItem('locked',false); assert.equal(view.state.facet(EditorState.readOnly),false);
    app.data.setItem('disabled',true); assert.equal(view.contentDOM.getAttribute('contenteditable'),'false');
    host.remove();
});

test('options composition controls the same editor through Data',async () => {
    const {app,host}=fixture(root=>codeMirrorWithOptions(root,{datapath:'document',value:'^.content',id:'editor',language:'python',theme:'one-dark'}));
    await host.ready; const view=host.editor.view;
    assert.equal(host.parameters.theme,'one-dark');
    window.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
    window.HTMLDialogElement.prototype.close=function(){this.open=false;};
    const command=window.document.querySelector('.gramlot-editor-options-button');
    const dialog=window.document.querySelector('gramlot-dialog');
    command.control.click();
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(app.data.getItem('document.optionsOpen'),true);
    assert.equal(dialog.parameters.open,true);
    app.data.setItem('document.settings.indentUnit',2);
    app.data.setItem('document.settings.lineNumbers',false);
    dialog.closeButton.click();
    await new Promise(resolve=>setTimeout(resolve,0));
    assert.equal(app.data.getItem('document.optionsOpen'),false);
    assert.equal(host.parameters.indentUnit,2); assert.equal(host.editor.view,view);
    assert.equal(host.shadowRoot.querySelector('.cm-lineNumbers'),null);
    host.remove();
});

test('disconnect while loading does not create an orphan editor',async () => {
    const {host}=fixture(root=>base(root));const ready=host.ready;host.remove();await ready;assert.equal(host.editor,null);
});

test('all declared languages reconfigure in place and diagnostics can be cleared',async () => {
    const {app,host}=fixture((root,app)=>{app.data.setItem('language','text');base(root,{language:'^language'});});
    await host.ready; const view=host.editor.view;
    for (const language of editors.components[0].parameters.language.enum) {
        app.data.setItem('language',language);
        assert.equal(host.editor.view,view);assert.equal(host.parameters.language,language);
    }
    host.setDiagnostics([{from:0,to:3,severity:'error',message:'Example diagnostic'}]);
    host.revealPosition(3); assert.equal(view.state.selection.main.head,3);
    host.setDiagnostics([]); host.remove();
});

test('yaml parses a document and folds a nested mapping',async () => {
    const {app,host}=fixture((root,app)=>{
        app.data.setItem('document.content','metadata:\n  name: web\n  labels:\n    app: web\nkind: Pod\n');
        base(root,{language:'yaml'});
    });
    await host.ready; const {state}=host.editor.view;
    assert.equal(syntaxTree(state).topNode.name,'Stream');
    const first=state.doc.line(1);
    assert.deepEqual(foldable(state,first.from,first.to),{from:first.to,to:state.doc.line(4).to});
    host.remove(); app.dispose();
});

test('live false commits on leaving editor; native contenteditable events do not double-write',async () => {
    const {app,host}=fixture(root=>base(root,{live:false}));
    await host.ready; const view=host.editor.view;
    view.dispatch({changes:{from:0,insert:'x'}});
    assert.match(app.data.getItem('document.content'),/^def/);
    view.contentDOM.dispatchEvent(new window.Event('input',{bubbles:true}));
    assert.match(app.data.getItem('document.content'),/^def/);
    view.contentDOM.dispatchEvent(new window.FocusEvent('focusout',{bubbles:true}));
    assert.match(app.data.getItem('document.content'),/^xdef/);
    host.remove();
});


test('detachable tab retains Source, editor, selection, Undo and live bindings through repeated docking', async () => {
    window.HTMLDialogElement.prototype.show = function () { this.open = true; };
    window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    const {app, host, stop} = fixture(root => {
        const tabs = root.tabContainer({id:'tabs', selectedPage:'code'});
        tabs.contentPane({title:'Example', pageName:'example'}).div('Example');
        base(tabs.contentPane({id:'code-pane', title:'Code', pageName:'code', detachable:true}));
    });
    try {
        await host.ready; await settle();
        const tabs = document.getElementById('tabs'), pane = document.getElementById('code-pane');
        const originalParent = pane.parentNode, editorParent = host.parentNode, view = host.editor.view;
        const source = app.src.renderer.elements.get(pane).node;
        const detach = () => dragTabOut(window, tabs.shadowRoot.querySelector('[role=tab][aria-label="Code"]'));
        view.dispatch({changes:{from:0,insert:'# edit\n'},selection:{anchor:7}});
        for (let cycle=0; cycle<3; cycle++) {
            detach(); await settle();
            const floating = tabs.shadowRoot.querySelector('dialog[open]');
            assert.ok(floating);
            assert.equal(host.editor.view, view);
            assert.equal(pane.parentNode, originalParent); assert.equal(host.parentNode, editorParent);
            assert.equal(app.src.renderer.elements.get(pane).node, source);
            assert.equal(view.state.selection.main.head,7); assert.equal(undoDepth(view.state),1);
            assert.equal(tabs.shadowRoot.querySelector('[aria-selected=true]').textContent,'Example');
            floating.querySelector('[aria-label="Close window"]').click(); await settle();
            assert.equal(tabs.shadowRoot.querySelector('dialog'),null);
            assert.equal(tabs.shadowRoot.querySelector('[aria-selected=true]').textContent,'Code');
            assert.equal(host.editor.view,view); assert.equal(undoDepth(view.state),1);
        }
        detach(); await settle();
        undo(view); assert.match(app.data.getItem('document.content'),/^def/);
        app.data.setItem('document.content','from server');
        assert.equal(view.state.doc.toString(),'from server');
        tabs.shadowRoot.querySelector('[aria-label="Close window"]').click(); await settle();
        assert.equal(host.editor.view,view); assert.equal(view.state.doc.toString(),'from server');
        detach(); await settle();
        tabs.remove(); await settle();
        assert.equal(tabs.shadowRoot.querySelector('dialog'),null);
        assert.equal(host.editor,null);
    } finally { stop(); }
});

test('save shortcut is consumed but never published while readonly or disabled',async()=>{
    const {keymap}=await import('@codemirror/view');
    const {app,host}=fixture((root,app)=>{app.data.setItem('locked',true);app.data.setItem('disabled',false);base(root,{readonly:'^locked',disabled:'^disabled'});});
    try {
        await host.ready;const view=host.editor.view,calls=[];
        host.pageContext.publish=(name,payload)=>calls.push({name,payload});
        const save=()=>view.state.facet(keymap).flat().find(item=>item.key==='Mod-s').run(view);
        assert.equal(save(),true);assert.equal(calls.filter(c=>c.name==='save').length,0);
        app.data.setItem('locked',false);app.data.setItem('disabled',true);
        assert.equal(save(),true);assert.equal(calls.filter(c=>c.name==='save').length,0);
        app.data.setItem('disabled',false);save();
        assert.deepEqual(calls.filter(c=>c.name==='save'),[{name:'save',payload:{value:app.data.getItem('document.content')}}]);
    } finally {app.dispose();}
});


test('Data updates retain CodeMirror state fields, selection and configuration',async()=>{
    const {app,host,stop}=fixture(root=>base(root,{lineWrapping:false}));await host.ready;
    const engine=host.editor,view=engine.view;
    const field=StateField.define({create:()=>({retained:true}),update:value=>value});
    view.dispatch({effects:StateEffect.appendConfig.of(field),selection:{anchor:4}});
    const state=view.state.field(field),before=app.data.getItem('document.content');
    app.data.setItem('document.content',before+'# incoming\n');
    assert.equal(host.editor,engine);assert.equal(view.state.field(field),state);
    assert.equal(view.state.selection.main.head,4);
    assert.equal(view.contentDOM.classList.contains('cm-lineWrapping'),false);
    assert.equal(host.undo(),true);assert.equal(app.data.getItem('document.content'),before);
    stop();
});

test('Gramlot modes mark collection calls and their own attributes, preserving strings and other calls', async () => {
    const cases = [
        ['gramlot-py', 'other.textBoxArea(rows=4, missing=2)\nother.unknown(rows=3)\ncaption = ".textBoxArea(rows=4)"'],
        ['gramlot-js', 'other.textBoxArea({rows:4, missing:2, value:{rows:0}}); other.unknown({rows:3}); ".textBoxArea(rows=4)";'],
        ['gramlot-rs', 'fn main(){ form.textBoxArea(kw! {rows: 4, missing: 2, value: nested!(rows: 0)}); other.unknown(kw! {rows:3}); let s = "textBoxArea"; }']
    ];
    const {host,app} = fixture((root,app) => {
        app.data.setItem('mode', 'text');
        base(root,{language:'^mode'});
    });
    await host.ready;
    const marked = role => [...host.control.querySelectorAll('.cm-gramlot-'+role)].map(el => el.textContent);
    try {
        for (const [mode, source] of cases) {
            app.data.setItem('document.content',source);
            app.data.setItem('mode',mode);
            assert.deepEqual(marked('component'), ['textBoxArea'], mode);
            assert.deepEqual(marked('attribute'), mode === 'gramlot-py' ? ['rows'] : ['rows','value'], mode);
            app.data.setItem('mode','text');
            assert.deepEqual(marked('component'), []);
        }
    } finally { host.remove(); }
});
