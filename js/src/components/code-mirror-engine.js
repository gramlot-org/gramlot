import {contentText} from './content-messages.js';
/** Optional CodeMirror engine; loaded only when an editor is connected. */
import {EditorState, Compartment} from '@codemirror/state';
import {EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor} from '@codemirror/view';
import {syntaxHighlighting, HighlightStyle, bracketMatching, indentOnInput, indentUnit, foldGutter, foldKeymap} from '@codemirror/language';
import {defaultKeymap, history, historyKeymap, isolateHistory, undo, redo, undoDepth, redoDepth, indentWithTab, insertNewline, insertNewlineAndIndent} from '@codemirror/commands';
import {search, searchKeymap, highlightSelectionMatches} from '@codemirror/search';
import {closeBrackets, closeBracketsKeymap, autocompletion, completionKeymap} from '@codemirror/autocomplete';
import {setDiagnostics} from '@codemirror/lint';
import {tags} from '@lezer/highlight';
import {python} from '@codemirror/lang-python';
import {gramlotHighlighting} from './code-mirror-gramlot.js';
import {rust} from '@codemirror/lang-rust';
import {javascript} from '@codemirror/lang-javascript';
import {json} from '@codemirror/lang-json';
import {html} from '@codemirror/lang-html';
import {css} from '@codemirror/lang-css';
import {xml} from '@codemirror/lang-xml';
import {markdown} from '@codemirror/lang-markdown';
import {typst_lezer} from 'codemirror-lang-typst/lezer';
import {sql} from '@codemirror/lang-sql';
import {yaml} from '@codemirror/lang-yaml';

// Rust macro arguments are token trees. The parser classifies their bare names
// as identifiers, including the component and attribute names inside gramlot!().
const rustNames = syntaxHighlighting(HighlightStyle.define([
    {tag:[tags.variableName, tags.propertyName], color:'var(--gramlot-editor-function, CanvasText)'},
    {tag:[tags.typeName, tags.namespace], color:'var(--gramlot-editor-keyword, CanvasText)'},
    {tag:tags.macroName, color:'var(--gramlot-editor-keyword, CanvasText)', fontWeight:'bold'}
]));
const gramlotModes = {'gramlot-py':'python', 'gramlot-js':'javascript', 'gramlot-rs':'rust'};
const languages = {text: () => [], python, rust: () => [rust(), rustNames], javascript, typescript: () => javascript({typescript:true}), json, html, css, xml, markdown, sql, typst:typst_lezer, yaml};
const colors = syntaxHighlighting(HighlightStyle.define([
    {tag:[tags.keyword, tags.modifier], color:'var(--gramlot-editor-keyword, CanvasText)'},
    {tag:[tags.string, tags.regexp], color:'var(--gramlot-editor-string, CanvasText)'},
    {tag:[tags.number, tags.bool, tags.null], color:'var(--gramlot-editor-number, CanvasText)'},
    {tag:tags.comment, color:'var(--gramlot-text-secondary, CanvasText)', fontStyle:'italic'},
    {tag:[tags.function(tags.variableName), tags.tagName], color:'var(--gramlot-editor-function, CanvasText)'}
]));
// Each extension overrides tokens only on its own .cm-editor. Removing it
// restores inheritance, including application changes made while it was active.
function palette({dark, background, ink, gutter, muted, border, selection, match, keyword, string, number, fn}) {
    return EditorView.theme({'&': {
        colorScheme:dark ? 'dark' : 'light',
        '--gramlot-field-background':background, '--gramlot-ink':ink,
        '--gramlot-surface-subtle':gutter, '--gramlot-text-secondary':muted,
        '--gramlot-border-control':border, '--gramlot-editor-keyword':keyword,
        '--gramlot-editor-string':string, '--gramlot-editor-number':number,
        '--gramlot-editor-function':fn, '--gramlot-color-fill-secondary':selection,
        '--gramlot-color-secondary-bg':selection, '--gramlot-color-tertiary-bg':match,
        '--gramlot-color-primary-bg':selection, '--gramlot-button-background':gutter,
        '--gramlot-button-color':ink, '--gramlot-button-hover':selection
    }}, {dark});
}
const presets = {
    light:palette({dark:false, background:'#ffffff', ink:'#24292f', gutter:'#f6f8fa',
        muted:'#57606a', border:'#d0d7de', selection:'#b6d7ff', match:'#fff1b8',
        keyword:'#cf222e', string:'#0a3069', number:'#0550ae', fn:'#6639ba'}),
    dark:palette({dark:true, background:'#1e1e1e', ink:'#d4d4d4', gutter:'#252526',
        muted:'#a0a0a0', border:'#454545', selection:'#264f78', match:'#594524',
        keyword:'#c586c0', string:'#ce9178', number:'#b5cea8', fn:'#dcdcaa'}),
    'one-dark':palette({dark:true, background:'#282c34', ink:'#abb2bf', gutter:'#21252b',
        muted:'#9098a8', border:'#3e4451', selection:'#3e4c63', match:'#54452d',
        keyword:'#c678dd', string:'#98c379', number:'#d19a66', fn:'#61afef'}),
    dracula:palette({dark:true, background:'#282a36', ink:'#f8f8f2', gutter:'#21222c',
        muted:'#97a4cf', border:'#44475a', selection:'#44475a', match:'#574366',
        keyword:'#ff79c6', string:'#f1fa8c', number:'#bd93f9', fn:'#50fa7b'}),
    monokai:palette({dark:true, background:'#272822', ink:'#f8f8f2', gutter:'#20211c',
        muted:'#a6a492', border:'#49483e', selection:'#49483e', match:'#57542d',
        keyword:'#f92672', string:'#e6db74', number:'#ae81ff', fn:'#a6e22e'}),
    solarized:palette({dark:true, background:'#002b36', ink:'#93a1a1', gutter:'#073642',
        muted:'#839496', border:'#586e75', selection:'#164b59', match:'#514627',
        keyword:'#859900', string:'#2aa198', number:'#d33682', fn:'#268bd2'})
};
const theme = EditorView.theme({
    '&': {height:'100%', color:'var(--gramlot-ink, CanvasText)', backgroundColor:'var(--gramlot-field-background, Canvas)'},
    '&.cm-focused': {outline:'var(--gramlot-focus-outline, none)', outlineOffset:'var(--gramlot-focus-custom-offset, -2px)'},
    '.cm-scroller': {overflow:'auto', fontFamily:'inherit'},
    '.cm-content': {caretColor:'var(--gramlot-ink, CanvasText)'},
    '.cm-cursor, .cm-dropCursor': {borderLeftColor:'var(--gramlot-ink, CanvasText)'},
    '.cm-gutters': {color:'var(--gramlot-text-secondary, GrayText)', backgroundColor:'var(--gramlot-surface-subtle, Canvas)', borderColor:'var(--gramlot-border-control, GrayText)'},
    '.cm-activeLine, .cm-activeLineGutter': {backgroundColor:'color-mix(in srgb, var(--gramlot-ink, CanvasText) calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%), transparent)'},
    '.cm-selectionBackground': {backgroundColor:'var(--gramlot-color-fill-secondary, Highlight)'},
    '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground': {backgroundColor:'var(--gramlot-color-secondary-bg, Highlight)'},
    '.cm-selectionMatch, .cm-searchMatch': {backgroundColor:'var(--gramlot-color-tertiary-bg, Highlight)'},
    '.cm-searchMatch.cm-searchMatch-selected': {backgroundColor:'var(--gramlot-color-primary-bg, Highlight)'},
    '.cm-panels, .cm-tooltip': {color:'var(--gramlot-ink, CanvasText)', backgroundColor:'var(--gramlot-field-background, Canvas)', borderColor:'var(--gramlot-border-control, GrayText)'},
    '.cm-textfield': {color:'var(--gramlot-ink, CanvasText)', background:'var(--gramlot-field-background, Canvas)', borderColor:'var(--gramlot-border-control, GrayText)',
        borderRadius:'var(--gramlot-field-radius, 4px)', minHeight:'max(var(--gramlot-field-height,20px),var(--gramlot-touch-target,0px))'},
    '.cm-button': {color:'var(--gramlot-button-color, ButtonText)', background:'var(--gramlot-button-background, ButtonFace)', border:'var(--gramlot-button-border, 0)',
        borderRadius:'var(--gramlot-comp-button-small-container-shape-square,4px)', minHeight:'max(var(--gramlot-button-height,20px),var(--gramlot-touch-target,0px))'},
    '.cm-button:hover': {background:'var(--gramlot-button-hover, ButtonFace)'},
    '.cm-button:focus-visible, .cm-textfield:focus-visible': {outline:'var(--gramlot-focus-outline, none)', outlineOffset:'var(--gramlot-focus-custom-offset, 1px)'},
    '.cm-search': {fontFamily:'var(--gramlot-font-ui, system-ui)', fontSize:'var(--gramlot-field-font-size, 13px)'}
});
function configuration(host) {
    const p = host.parameters;
    const baseLanguage = gramlotModes[p.language];
    return [p.theme === null ? [] : presets[p.theme], languages[baseLanguage ?? p.language](),
        baseLanguage ? gramlotHighlighting(host.componentBuilder, p.language) : [], indentUnit.of(' '.repeat(p.indentUnit)),
        EditorState.tabSize.of(p.indentUnit), EditorState.readOnly.of(Boolean(p.readonly || p.disabled)),
        EditorView.editable.of(!p.disabled), EditorView.contentAttributes.of({'aria-readonly':String(p.readonly), 'aria-disabled':String(p.disabled), tabindex:p.disabled ? '-1' : '0', 'aria-label':p.lbl || contentText(host.ownerDocument, 'Code editor')}),
        p.lineNumbers ? lineNumbers() : [], p.lineWrapping ? EditorView.lineWrapping : [],
        p.folding ? foldGutter() : [], p.autoCloseBrackets ? closeBrackets() : [],
        p.autoIndent ? indentOnInput() : [], p.autocompletion ? autocompletion() : [],
        p.highlightActiveLine ? [highlightActiveLine(), highlightActiveLineGutter()] : [],
        p.highlightSelectionMatches ? highlightSelectionMatches() : [], p.bracketMatching ? bracketMatching() : [],
        keymap.of([{key:'Enter', run:p.autoIndent ? insertNewlineAndIndent : insertNewline, shift:p.autoIndent ? insertNewlineAndIndent : insertNewline},
            ...(p.folding ? foldKeymap : []), ...(p.autoCloseBrackets ? closeBracketsKeymap : []), ...(p.autocompletion ? completionKeymap : [])])];
}
export function createEditor(host) {
    const options = new Compartment();
    let lastHistory, historyScheduled = false, disposed = false;
    const publishHistory = () => {
        if (historyScheduled) return;
        historyScheduled = true;
        // Subscribers may update bound toolbar Data. Notify after the current
        // editor transaction / external value projection has fully completed.
        queueMicrotask(() => {
            historyScheduled = false;
            if (disposed) return;
            const current = {
                canUndo:!view.state.facet(EditorState.readOnly) && undoDepth(view.state) > 0,
                canRedo:!view.state.facet(EditorState.readOnly) && redoDepth(view.state) > 0
            };
            if (lastHistory && current.canUndo === lastHistory.canUndo && current.canRedo === lastHistory.canRedo) return;
            lastHistory = current;
            host.pageContext.publish('historyChanged',current);
        });
    };
    const extensions = [history(), theme, colors, drawSelection(), dropCursor(),
        search({top:true}), keymap.of([{key:'Mod-s', preventDefault:true, run:() => {if (!view.state.facet(EditorState.readOnly)) host.pageContext.publish('save', {value:host.readControlValue()}); return true;}},
            indentWithTab, ...searchKeymap, ...defaultKeymap, ...historyKeymap]),
        EditorView.updateListener.of(update => {
            if (update.docChanged && !projecting) host.editorChanged(update.state.doc.toString());
            if (update.docChanged || update.transactions.some(transaction => transaction.reconfigured)) publishHistory();
        })];
    let projecting = false;
    const state = doc => EditorState.create({doc, extensions:[options.of(configuration(host)), ...extensions]});
    const view = new EditorView({state:state(host.readControlValue()), parent:host.control, root:host.shadowRoot});
    return {view,
        configure() {view.dispatch({effects:options.reconfigure(configuration(host))});},
        replace(value) {
            const current = view.state.doc.toString();
            let from = 0, end = current.length, nextEnd = value.length;
            while (from < end && from < nextEnd && current[from] === value[from]) from++;
            while (end > from && nextEnd > from && current[end - 1] === value[nextEnd - 1]) {end--; nextEnd--;}
            if (from === end && from === nextEnd) return;
            projecting = true;
            try {view.dispatch({changes:{from, to:end, insert:value.slice(from,nextEnd)}, annotations:isolateHistory.of('full')});}
            finally {projecting = false;}
        },
        publishHistory,
        undo() {return !view.state.facet(EditorState.readOnly) && undo(view);},
        redo() {return !view.state.facet(EditorState.readOnly) && redo(view);},
        diagnostics(items) {view.dispatch(setDiagnostics(view.state, items));},
        reveal(position) {view.dispatch({selection:{anchor:position}, effects:EditorView.scrollIntoView(position, {y:'center'})});},
        destroy() {disposed = true; view.destroy();}
    };
}
