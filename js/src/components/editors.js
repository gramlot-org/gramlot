import {defineCollection} from './registry.js';
import {CodeMirror} from './code-mirror.js';
import {HtmlEditorCanvas} from './html-editor.js';
import {registerHtmlEditorCommands} from './html-editor-commands.js';
import {HtmlPreview,MarkdownPreview} from './html-preview.js';
import {MarkdownEditor} from './markdown-editor.js';
import {Terminal} from './terminal.js';
export {CodeMirror} from './code-mirror.js';
export {HtmlEditorCanvas} from './html-editor.js';
export {HtmlPreview,MarkdownPreview} from './html-preview.js';
export {MarkdownEditor} from './markdown-editor.js';
export {Terminal} from './terminal.js';
export default defineCollection({name:'editors', components:[CodeMirror,HtmlEditorCanvas,HtmlPreview,MarkdownEditor,MarkdownPreview,Terminal],
    registerCommands:registerHtmlEditorCommands});
