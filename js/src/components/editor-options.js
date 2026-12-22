export const editorToolbarHeight = 'max(var(--gramlot-button-height,0px),var(--gramlot-field-height,0px),calc(var(--gramlot-button-icon-size,24px) + 2 * var(--gramlot-button-icon-padding,6px)),var(--gramlot-touch-target,0px))';

/** Source composition; settings belong to the caller's scoped Data. */
export function codeMirrorWithOptions(parent, {datapath, ...options}) {
    if (!datapath) throw new TypeError('codeMirrorWithOptions requires datapath');
    return composeCodeMirror(parent, {datapath}, options);
}

export function composeCodeMirror(parent, scope, {value, language = 'text', theme = null, height = '420px', toolbar, ...attributes}) {
    const pane = parent.borderContainer({...scope, height, class:'gramlot-editor-options'});
    const boundTheme = typeof theme === 'string' && theme.startsWith('^');
    const themePath = boundTheme ? theme : '^.settings.theme';
    if (!boundTheme && theme !== null) pane.dataSetter({destination_path:'.settings.theme', value:theme});
    const defaults = {language, indentUnit:4, fontSize:14, fontFamily:'monospace', lineNumbers:true, lineWrapping:true,
        folding:true, bracketMatching:true, autoCloseBrackets:true, autoIndent:true, autocompletion:true, highlightActiveLine:true, highlightSelectionMatches:true};
    for (const [name, setting] of Object.entries(defaults)) pane.dataSetter({destination_path:`.settings.${name}`, value:setting});
    pane.dataSetter({destination_path:'.optionsOpen', value:false});
    const commands = toolbar ?? pane.contentPane({region:'top', height:editorToolbarHeight, display:'flex', justify_content:'end', role:'toolbar'});
    commands.toggleButton({icon:'settings', title:'Editor options', aria_label:'Editor options', class:'button--quiet gramlot-editor-options-button',
        value:'^.optionsOpen'});
    const center = pane.contentPane({region:'center', min_height:0});
    const dialog = center.dialog({open:'^.optionsOpen', title:'Editor options', width:'410px', height:'560px', movable:true, resizable:true});
    const options = dialog.frame.center;
    options.setAttr({padding:'16px', overflow:'auto', class:'gramlot-editor-settings'});
    options.filteringSelect({value:themePath, lbl:'Theme', variant:'search', placeholder:'Follow application',
        values:'light:Light,dark:Dark,one-dark:One Dark,dracula:Dracula,monokai:Monokai,solarized:Solarized Dark'});
    options.filteringSelect({value:'^.settings.language', lbl:'Language', values:'text:Plain text,python:Python,javascript:JavaScript,typescript:TypeScript,json:JSON,html:HTML,css:CSS,xml:XML,markdown:Markdown,sql:SQL,typst:Typst'});
    options.numberTextBox({value:'^.settings.indentUnit', lbl:'Indent spaces', min:1, max:16, dtype:'L', validate_notnull:true});
    options.numberTextBox({value:'^.settings.fontSize', lbl:'Font size', min:8, max:48, dtype:'L', validate_notnull:true});
    options.textbox({value:'^.settings.fontFamily', lbl:'Font family'});
    const labels = {lineNumbers:'Line numbers', lineWrapping:'Wrap lines', folding:'Code folding', bracketMatching:'Match brackets', autoCloseBrackets:'Close brackets and quotes', autoIndent:'Automatic indentation',
        autocompletion:'Local completion', highlightActiveLine:'Highlight current line', highlightSelectionMatches:'Highlight matching selections'};
    for (const [name, label] of Object.entries(labels)) options.checkbox({value:`^.settings.${name}`, label, display:'block', margin_top:'8px'});
    center.codeMirror({box_height:'100%', ...attributes, value, theme:themePath, height:'100%', ...Object.fromEntries(Object.keys(defaults).map(name => [name, `^.settings.${name}`]))});
    return pane;
}
