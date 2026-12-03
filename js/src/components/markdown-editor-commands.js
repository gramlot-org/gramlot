import {editorToolbar} from './editor-toolbar.js';

/** Commands of the `markdownEditor` namespace, delivered by publication to the frame's markdownEditorCanvas. */
export const MARKDOWN_EDITOR_COMMANDS = Object.freeze({
    undo: {label:'Undo', publish:'undo', icon:'undo'},
    redo: {label:'Redo', publish:'redo', icon:'redo'},
    paragraph: {label:'Paragraph', publish:'paragraph', icon:'paragraph', tooltip:'Block format'},
    bold: {label:'Bold', publish:'bold', icon:'bold'},
    italic: {label:'Italic', publish:'italic', icon:'italic'},
    code: {label:'Code', publish:'code', icon:'code', tooltip:'Inline code'},
    ul: {label:'Bulleted list', publish:'ul', icon:'list-bulleted'},
    ol: {label:'Numbered list', publish:'ol', icon:'list-numbered'},
    outdent: {label:'Decrease indent', publish:'outdent', icon:'outdent'},
    indent: {label:'Increase indent', publish:'indent', icon:'indent'},
    link: {label:'Link', publish:'link', icon:'link', tooltip:'Insert or edit a link'},
    image: {label:'Image', publish:'image', icon:'image', tooltip:'Insert an image'},
    hr: {label:'Horizontal line', publish:'hr', icon:'horizontal-rule'},
});

/** Block formats of `markdownEditor:paragraph`, by `tag` parameter, in menu order. */
export const MARKDOWN_EDITOR_BLOCKS = Object.freeze({p:'Paragraph', h1:'Heading 1', h2:'Heading 2', h3:'Heading 3',
    h4:'Heading 4', h5:'Heading 5', h6:'Heading 6', blockquote:'Quote', pre:'Code'});

/** Toolbar groups of markdownEditor, by name, with their commands in order. */
export const MARKDOWN_EDITOR_GROUPS = Object.freeze({history:['undo', 'redo'], block:['paragraph'],
    marks:['bold', 'italic', 'code'], lists:['ul', 'ol', 'outdent', 'indent'], insert:['link', 'image', 'hr']});

/** The standard toolbar: all the groups, in order. */
export const MARKDOWN_EDITOR_TOOLBAR = Object.freeze(['history', 'block', 'marks', 'lists', 'insert']);

/** The markdownEditor description for editorToolbar: submenus by command name, as [parameter, choices]. */
export const MARKDOWN_EDITOR = Object.freeze({namespace:'markdownEditor', commands:MARKDOWN_EDITOR_COMMANDS,
    groups:MARKDOWN_EDITOR_GROUPS, submenus:{paragraph:['tag', 'blocks']},
    choices:{blocks:Object.fromEntries(Object.entries(MARKDOWN_EDITOR_BLOCKS).map(([key, caption]) => [key, [caption, null]]))}});

/** Register the markdownEditor command group on one Gramlot page. */
export function registerMarkdownEditorCommands(gramlot) {
    const group = gramlot.commands.registerGroup('markdownEditor', {description:'Markdown editor toolbar commands'});
    for (const [name, definition] of Object.entries(MARKDOWN_EDITOR_COMMANDS)) group.register(name, definition);
}

/** Compose the toolbar lines of `entries` (default: the standard toolbar) in `bar`, a `menu(presentation="bar")` Source node. */
export function markdownEditorToolbar(bar, entries = MARKDOWN_EDITOR_TOOLBAR) {
    editorToolbar(bar, MARKDOWN_EDITOR, entries);
}
