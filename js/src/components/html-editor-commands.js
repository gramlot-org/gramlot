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

/**
 * The standard toolbar, in order: a command name, `-` for a divider, or a submenu
 * `[name, parameter, choices]` with one line of the command for each choice.
 */
export const HTML_EDITOR_TOOLBAR = Object.freeze(['undo', 'redo', '-', ['paragraph', 'tag', 'blocks'], 'bold', 'italic',
    'underline', 'strikethrough', 'color', 'eraser', '-', 'ul', 'ol', 'outdent', 'indent', ['align', 'value', 'alignments'],
    '-', 'link', 'image', 'table', 'hr', '-', 'find', 'selectall']);

/** Register the htmlEditor command group on one Gramlot page. */
export function registerHtmlEditorCommands(gramlot) {
    const group = gramlot.commands.registerGroup('htmlEditor', {description:'HTML editor toolbar commands'});
    for (const [name, definition] of Object.entries(HTML_EDITOR_COMMANDS)) group.register(name, definition);
}

/** Compose the standard toolbar lines in `bar`, a `menu(presentation="bar")` Source node. */
export function htmlEditorToolbar(bar) {
    const choices = {blocks:Object.fromEntries(Object.entries(HTML_EDITOR_BLOCKS).map(([key, caption]) => [key, [caption, null]])),
        alignments:HTML_EDITOR_ALIGNMENTS};
    HTML_EDITOR_TOOLBAR.forEach((entry, index) => {
        if (entry === '-') { bar.menuline('-', {node_label:`divider_${index}`}); return; }
        if (typeof entry === 'string') { bar.menuline({command:`htmlEditor:${entry}`, node_label:entry}); return; }
        const [name, parameter, list] = entry, definition = HTML_EDITOR_COMMANDS[name];
        const menu = bar.menuline({caption:definition.label, icon:definition.icon, node_label:name}).menu();
        for (const [key, [caption, icon]] of Object.entries(choices[list])) {
            menu.menuline({command:`htmlEditor:${name}`, caption, parameters:{[parameter]:key}, node_label:key,
                ...(icon === null ? {} : {icon})});
        }
    });
}
