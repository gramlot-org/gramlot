/** Source composition; settings belong to the caller's scoped Data. */
export function codeMirrorWithOptions(parent, {datapath, value, language = 'text', theme = null, height = '420px', toolbar, ...attributes}) {
    if (!datapath) throw new TypeError('codeMirrorWithOptions requires datapath');
    const pane = parent.borderContainer({datapath, height, class:'gramlot-editor-options'});
    const boundTheme = typeof theme === 'string' && theme.startsWith('^');
    const themePath = boundTheme ? theme : '^.settings.theme';
    if (!boundTheme && theme !== null) pane.dataSetter({destination_path:'.settings.theme', value:theme});
    const defaults = {language, indentUnit:4, fontSize:14, fontFamily:'monospace', lineNumbers:true, lineWrapping:true,
        folding:true, bracketMatching:true, autoCloseBrackets:true, autoIndent:true, autocompletion:true, highlightActiveLine:true, highlightSelectionMatches:true};
    for (const [name, setting] of Object.entries(defaults)) pane.dataSetter({destination_path:`.settings.${name}`, value:setting});
    pane.dataSetter({destination_path:'.optionsOpen', value:false});
    const commands = toolbar ?? pane.contentPane({region:'top', height:'34px', display:'flex', justify_content:'end', role:'toolbar'});
    commands.toggleButton({icon:'settings', title:'Editor options', aria_label:'Editor options', class:'button--quiet gramlot-editor-options-button',
        value:'^.optionsOpen'});
    const center = pane.contentPane({region:'center', min_height:0});
    const dialog = center.dialog({open:'^.optionsOpen', title:'Editor options', width:'min(40rem, 94vw)', height:'min(29rem, 92dvh)', movable:true, resizable:true});
    const options = dialog.frame.center;
    options.setAttr({padding:'16px', overflow:'auto', class:'gramlot-editor-settings'});
    const fields = options.formlet({col_min_width:'max(16rem, calc(50% - 8px))', gap:'10px 16px', lbl_position:'TL'});
    fields.filteringSelect({value:themePath, lbl:'Theme', variant:'search', placeholder:'Follow application',
        values:'light:Light,dark:Dark,one-dark:One Dark,dracula:Dracula,monokai:Monokai,solarized:Solarized Dark'});
    fields.filteringSelect({value:'^.settings.language', lbl:'Language', values:'text:Plain text,python:Python,javascript:JavaScript,typescript:TypeScript,json:JSON,html:HTML,css:CSS,xml:XML,markdown:Markdown,sql:SQL,typst:Typst'});
    fields.numberTextBox({value:'^.settings.indentUnit', lbl:'Indent spaces', min:1, max:16, dtype:'L', validate_notnull:true});
    fields.numberTextBox({value:'^.settings.fontSize', lbl:'Font size', min:8, max:48, dtype:'L', validate_notnull:true});
    fields.textbox({box_grid_column:'1 / -1', value:'^.settings.fontFamily', lbl:'Font family'});
    const labels = {lineNumbers:'Line numbers', lineWrapping:'Wrap lines', folding:'Code folding', bracketMatching:'Match brackets', autoCloseBrackets:'Close brackets and quotes', autoIndent:'Automatic indentation',
        autocompletion:'Local completion', highlightActiveLine:'Highlight current line', highlightSelectionMatches:'Highlight matching selections'};
    for (const [name, label] of Object.entries(labels)) fields.checkbox({value:`^.settings.${name}`, label});
    center.codeMirror({box_height:'100%', ...attributes, value, theme:themePath, height:'100%', ...Object.fromEntries(Object.keys(defaults).map(name => [name, `^.settings.${name}`]))});
    return pane;
}
