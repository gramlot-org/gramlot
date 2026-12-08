// The core pages and components under the strict CSP profile. Run by strict-csp-core.test.js with
// `node --disallow-code-generation-from-strings`: the engine refuses `new Function` with an EvalError,
// as a browser does under a CSP without 'unsafe-eval'. Reads the Python Sources as JSON on stdin and
// writes, for each case, the inline declarations found in its Source, the InlineCompiler calls and the errors.
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder, Bag, IndexPage, IndexLogic, IdeLogic, TreeStoreLogic, chatRender, chatComposerState, chatSend,
    chatDraftKey, chatCompleted, chatReset, chatResize, chatPickAttachments, chatRenderAttachments, chatRemoveAttachment} from '../../src/index.js';
import {InlineCompiler} from '../../src/binding/inline.js';
import {isLogicMethod} from '../../src/binding/hooks.js';
import {VisualEditor} from '../../src/server/visual-editor.js';
import {VisualEditorLogic} from '../../src/visual-editor.js';
import {ChatPane} from '../../src/server/chat.js';
import inputs from '../../src/components/inputs.js';
import layout from '../../src/components/layout.js';
import tree from '../../src/components/tree.js';
import uploads from '../../src/components/uploads.js';
import catalog from '../../src/components/catalog.js';
import editors from '../../src/components/editors.js';
import grid from '../../src/components/grid.js';
import charts from '../../src/components/charts.js';
import drawing from '../../src/components/drawing.js';
import chat from '../../src/components/chat.js';
import {layoutWindow} from './layout-window.js';

const python = JSON.parse(readFileSync(0, 'utf8'));
// The browser methods of MultiFramePage: the file calls `gramlot.addProxy` when Node imports it.
const MULTI_FRAME_JS = new URL('../../../src/gramlot/page/multi_frame_page.js', import.meta.url);
const COLLECTIONS = [inputs, layout, tree, catalog, uploads, editors, grid, charts, drawing, chat];
// A text that starts with a Source symbol: it must stay text.
const TEXT = '^text =with symbols';

// Every compilation attempt, whatever its outcome.
let compiled = [];
const compile = InlineCompiler.prototype.compile;
InlineCompiler.prototype.compile = function (node, attr, ...rest) {
    compiled.push(`${node.nodeTag} '${node.label}' '${attr}'`);
    return compile.call(this, node, attr, ...rest);
};

/** The declarations of `bag` and of its branches that hold inline code instead of a method name or a literal. */
function inlineDeclarations(bag, found = []) {
    for (const node of bag.getNodes()) {
        for (const [name, value] of node.codeAttributes()) {
            if (typeof value === 'string' && !isLogicMethod(value)) found.push(`${node.nodeTag} '${node.label}' '${name}'`);
        }
        for (const [name, value] of [['', node.staticValue], ...Object.entries(node.getAttr() ?? {})]) {
            if (typeof value === 'string' && node.pointerType(value) && value.includes(':=')) found.push(`${node.nodeTag} '${node.label}' '${name}'`);
        }
        if (node.staticValue instanceof Bag) inlineDeclarations(node.staticValue, found);
    }
    return found;
}

function page({logic = []} = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>', {url:'https://strict.test/', pretendToBeVisual:true});
    layoutWindow(window);
    // A PageStore WebSocket that never opens: the chat dataBinder registers, its Data stays local.
    window.WebSocket = class extends window.EventTarget { readyState = 0; send() {} close() { this.readyState = 3; } };
    window.HTMLDialogElement.prototype.show = window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.HTMLDialogElement.prototype.close = function () { this.open = false; };
    window.HTMLElement.prototype.showPopover = function () { this.setAttribute('data-open', ''); };
    window.HTMLElement.prototype.hidePopover = function () { this.removeAttribute('data-open'); };
    const errors = [];
    window.addEventListener('error', event => { event.preventDefault(); errors.push(event.error); });
    const app = new Gramlot({document:window.document, transport:false, pageId:'strict', websocketUrl:'/gramlot/store', collections:COLLECTIONS});
    const report = app.src.binding.reportError.bind(app.src.binding);
    app.src.binding.reportError = (error, title) => { errors.push(error); return report(error, title); };
    for (const [logicClass, resource] of logic) app.src.logicRegistry.register(logicClass, {group:null, resource});
    return {window, app, errors};
}

const settle = () => new Promise(resolve => setTimeout(resolve, 20));
const click = (app, path) => app.dom.getDomNode(app.src.source.getNode(path)).click();
const author = build => { const builder = new GramlotBuilder(null, {collections:COLLECTIONS}); build(builder.root); return builder.toTytx(); };

/** The paths of the Source nodes of `bag` that run named logic on click: buttons and menulines with `action` or `command`. */
function commands(bag, prefix = '', found = []) {
    for (const node of bag.getNodes()) {
        const path = prefix ? `${prefix}.${node.label}` : node.label;
        if (['button', 'menuline'].includes(node.nodeTag) && (node.getAttr('action') || node.getAttr('command'))) found.push(path);
        if (node.staticValue instanceof Bag) commands(node.staticValue, path, found);
    }
    return found;
}

// The page Logic of a chat page, as GC-450 shows it.
class ChatLogic {
    chatRender(node, params) { return chatRender(this.page, node, params); }
    chatComposerState(node, params) { return chatComposerState(this.page, node, params); }
    chatSend(node) { return chatSend(this.page, node); }
    chatDraftKey(node, event) { return chatDraftKey(this.page, node, event); }
    chatCompleted(node, params) { return chatCompleted(this.page, node, params); }
    chatReset(node) { return chatReset(this.page, node); }
    chatResize(node) { return chatResize(this.page, node); }
    chatPickAttachments(node) { return chatPickAttachments(this.page, node); }
    chatRenderAttachments(node, params) { return chatRenderAttachments(this.page, node, params); }
    chatRemoveAttachment(node) { return chatRemoveAttachment(this.page, node); }
}

const navigation = () => { const bag = new Bag(); bag.setItem('hello', null, {title:'Hello', url:'/hello'}); return bag; };
class JsIndex extends IndexPage { static navigation = navigation(); }

const CASES = {
    async 'IndexPage (JavaScript)'(window, app) {
        app.src.startSource(author(root => new JsIndex().main(root)));
        await settle();
    },
    async 'IndexPage (Python)'(window, app) { app.src.startSource(python.index); await settle(); },
    async 'IdePage (Python)'(window, app) { app.src.startSource(python.ide); await settle(); },
    async 'MultiFramePage (Python)'(window, app) {
        // The bootstrap of a page sets `window.gramlot` before it imports the required files.
        globalThis.gramlot = app;
        await import(MULTI_FRAME_JS);
        app.src.startSource(python.multiframe);
        await settle();
    },
    async 'VisualEditor (JavaScript)'(window, app) {
        app.src.startSource(author(root => new VisualEditor(root, {datapath:'__editor', codeDocument:{key:'page', path:'page.js', language:'javascript', content:'', writable:true}})));
        await settle();
    },
    async 'VisualEditor (Python)'(window, app) { app.src.startSource(python.visual); await settle(); },
    async 'ChatPane (JavaScript)'(window, app) {
        app.src.startSource(author(root => new ChatPane(root, {datapath:'chat'})));
        await settle();
        app.data.setItem('chat.conversation', new Bag({ready:true, feedback:'', messages:new Bag()}));
        app.data.getItem('chat.conversation.messages').setItem('m_a', TEXT, {role:'user', author:'You'});
        app.data.getItem('chat.attachments').setItem('a_1', new Bag({name:TEXT, mediaType:'text/plain', url:'/file'}));
        await settle();
    },
    async 'ChatPane (Python)'(window, app) {
        app.src.startSource(python.chat);
        await settle();
        app.data.setItem('chat.conversation', new Bag({ready:true, feedback:'', messages:new Bag()}));
        app.data.getItem('chat.conversation.messages').setItem('m_a', app.src.prepareSource(python.message), {role:'user', author:'You'});
        await settle();
    },
    async 'frameGrid, chartPane and column filters (JavaScript)'(window, app) {
        app.data.setItem('report.rows', new Bag({r1:new Bag({code:TEXT, amount:2})}));
        app.src.startSource(author(root => {
            const frame = root.frameGrid({node_label:'report', datapath:'report', storepath:'.rows', rowMode:'values',
                searchOn:true, export:true, printRows:true, advancedTools:true, chart:'bar', columnFilters:true});
            const struct = frame.grid.struct();
            struct.column({field:'code', name:'Code'});
            struct.column({field:'amount', name:'Amount', dtype:'L'});
        }));
        await settle();
        click(app, 'main.report.top.bar.chart');
        await settle();
        const host = window.document.querySelector('gramlot-grid');
        host.shadowRoot.querySelector('.column-filter')?.click();
        await settle();
    },
    async 'frameGrid with chart (Python)'(window, app) {
        app.data.setItem('report.rows', new Bag({r1:new Bag({code:TEXT, amount:2})}));
        app.src.startSource(python.frameGrid);
        await settle();
        click(app, 'main.report.top.bar.chart');
        await settle();
    },
    async 'drawingPane'(window, app) {
        app.data.setItem('annotations', new Bag());
        app.src.startSource(author(root => root.drawingPane({node_label:'drawing', annotations:'^annotations', height:'300px'})));
        await settle();
    },
    async 'error notification'(window, app) {
        app.src.startSource(author(root => root.div({node_label:'pane'})));
        app.src.binding.reportError(new Error(TEXT), TEXT);
        await settle();
    },
    async 'tree inspect dialog'(window, app) {
        app.src.startSource(author(root => root.div({node_label:'pane'})));
        const item = new Bag(); item.setItem('row', null, {name:TEXT, count:2});
        const node = app.src.source.getNode('main.pane');
        const {group, method} = app.src.logicRegistry.resolve('treeInspect', node);
        method.call(group, node, {item:item.getNode('row'), path:TEXT});
        await settle();
    },
};
const LOGIC = {
    'IndexPage (JavaScript)': [[IndexLogic, '/index_aux.js']], 'IndexPage (Python)': [[IndexLogic, '/index_aux.js']],
    'IdePage (Python)': [[IdeLogic, '/ide_aux.js']],
    'VisualEditor (JavaScript)': [[VisualEditorLogic, '/visual_aux.js']], 'VisualEditor (Python)': [[VisualEditorLogic, '/visual_aux.js']],
    'ChatPane (JavaScript)': [[ChatLogic, '/chat_aux.js']], 'ChatPane (Python)': [[ChatLogic, '/chat_aux.js']],
    'tree inspect dialog': [[TreeStoreLogic, '/tree_aux.js']],
};

const results = {};
for (const [name, run] of Object.entries(CASES)) {
    compiled = [];
    const {window, app, errors} = page({logic:LOGIC[name] ?? []});
    try {
        await run(window, app);
        // Every command of the mounted Source runs once.
        for (const path of commands(app.src.source)) {
            try { click(app, path); } catch (error) { errors.push(error); }
            await settle();
        }
    } catch (error) { errors.push(error); }
    results[name] = {
        inline: inlineDeclarations(app.src.source),
        compiled,
        evalErrors: errors.filter(error => error?.name === 'EvalError' || error?.cause?.name === 'EvalError').map(error => error.message),
        text: window.document.body.textContent.includes(TEXT),
        // Other errors, for diagnosis: JSDOM has no layout, clipboard or download.
        errors: errors.map(error => String(error?.message ?? error)),
    };
    app.dispose();
    window.close();
    delete globalThis.gramlot;
}
process.stdout.write(JSON.stringify(results));
