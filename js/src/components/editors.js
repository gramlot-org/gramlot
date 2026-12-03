import {defineCollection} from './registry.js';
import {CodeMirror} from './code-mirror.js';
import {HtmlEditorCanvas} from './html-editor.js';
import {registerHtmlEditorCommands} from './html-editor-commands.js';
import {HtmlPreview,MarkdownPreview} from './html-preview.js';
import {MarkdownEditorCanvas} from './markdown-editor.js';
import {registerMarkdownEditorCommands} from './markdown-editor-commands.js';
import {Terminal} from './terminal.js';
export {CodeMirror} from './code-mirror.js';
export {HtmlEditorCanvas} from './html-editor.js';
export {HtmlPreview,MarkdownPreview} from './html-preview.js';
export {MarkdownEditorCanvas} from './markdown-editor.js';
export {Terminal} from './terminal.js';

/** Register the command groups of the editor frames on one Gramlot page. */
function registerEditorCommands(gramlot) {
    registerHtmlEditorCommands(gramlot);
    registerMarkdownEditorCommands(gramlot);
}

export default defineCollection({name:'editors', components:[CodeMirror,HtmlEditorCanvas,HtmlPreview,MarkdownEditorCanvas,MarkdownPreview,Terminal],
    registerCommands:registerEditorCommands});
