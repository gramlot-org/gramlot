import {editorToolbar} from './editor-toolbar.js';

/** Commands of the `htmlEditor` namespace, delivered by publication to the frame's htmlEditorCanvas. */
export const HTML_EDITOR_COMMANDS = Object.freeze({
    undo: {label:'Undo', publish:'undo', icon:'undo'},
    redo: {label:'Redo', publish:'redo', icon:'redo'},
    paragraph: {label:'Paragraph', publish:'paragraph', icon:'paragraph', tooltip:'Block format'},
    bold: {label:'Bold', publish:'bold', icon:'bold'},
    italic: {label:'Italic', publish:'italic', icon:'italic'},
    underline: {label:'Underline', publish:'underline', icon:'underline'},
    strikethrough: {label:'Strikethrough', publish:'strikethrough', icon:'strikethrough'},
    color: {label:'Color', publish:'color', icon:'palette', tooltip:'Text and background color'},
    eraser: {label:'Clear formatting', publish:'eraser', icon:'eraser'},
    ul: {label:'Bulleted list', publish:'ul', icon:'list-bulleted'},
    ol: {label:'Numbered list', publish:'ol', icon:'list-numbered'},
    outdent: {label:'Decrease indent', publish:'outdent', icon:'outdent'},
    indent: {label:'Increase indent', publish:'indent', icon:'indent'},
    align: {label:'Align', publish:'align', icon:'align-left'},
    link: {label:'Link', publish:'link', icon:'link', tooltip:'Insert or edit a link'},
    image: {label:'Image', publish:'image', icon:'image', tooltip:'Insert an image'},
    table: {label:'Table', publish:'table', icon:'table', tooltip:'Insert a table'},
    hr: {label:'Horizontal line', publish:'hr', icon:'horizontal-rule'},
    find: {label:'Find', publish:'find', icon:'search', tooltip:'Find and replace'},
    selectall: {label:'Select all', publish:'selectall', icon:'select-all'},
});

/** Block formats of `htmlEditor:paragraph`, by `tag` parameter, in menu order. */
export const HTML_EDITOR_BLOCKS = Object.freeze({p:'Paragraph', h1:'Heading 1', h2:'Heading 2', h3:'Heading 3',
    h4:'Heading 4', blockquote:'Quote', pre:'Code'});

/** Alignments of `htmlEditor:align`, by `value` parameter, with their captions and icons. */
export const HTML_EDITOR_ALIGNMENTS = Object.freeze({left:['Left', 'align-left'], center:['Center', 'align-center'],
    right:['Right', 'align-right'], justify:['Justify', 'align-justify']});

/** Toolbar groups of htmlEditor, by name, with their commands in order. */
export const HTML_EDITOR_GROUPS = Object.freeze({history:['undo', 'redo'],
    format:['paragraph', 'bold', 'italic', 'underline', 'strikethrough', 'color', 'eraser'],
    lists:['ul', 'ol', 'outdent', 'indent', 'align'], insert:['link', 'image', 'table', 'hr'], tools:['find', 'selectall']});

/** The standard toolbar: all the groups, in order. */
export const HTML_EDITOR_TOOLBAR = Object.freeze(['history', 'format', 'lists', 'insert', 'tools']);

/** The htmlEditor description for editorToolbar: submenus by command name, as [parameter, choices]. */
export const HTML_EDITOR = Object.freeze({namespace:'htmlEditor', commands:HTML_EDITOR_COMMANDS, groups:HTML_EDITOR_GROUPS,
    submenus:{paragraph:['tag', 'blocks'], align:['value', 'alignments']},
    choices:{blocks:Object.fromEntries(Object.entries(HTML_EDITOR_BLOCKS).map(([key, caption]) => [key, [caption, null]])),
        alignments:HTML_EDITOR_ALIGNMENTS}});

/** Register the htmlEditor command group on one Gramlot page. */
export function registerHtmlEditorCommands(gramlot) {
    const group = gramlot.commands.registerGroup('htmlEditor', {description:'HTML editor toolbar commands'});
    for (const [name, definition] of Object.entries(HTML_EDITOR_COMMANDS)) group.register(name, definition);
}

/** Compose the toolbar lines of `entries` (default: the standard toolbar) in `bar`, a `menu(presentation="bar")` Source node. */
export function htmlEditorToolbar(bar, entries = HTML_EDITOR_TOOLBAR) {
    editorToolbar(bar, HTML_EDITOR, entries);
}
