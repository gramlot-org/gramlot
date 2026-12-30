"""Reusable Source composition with per-instance editor settings in Data."""


def code_mirror_with_options(parent, *, datapath, value, language="text", theme=None, height="420px", **attributes):
    """Build an editor and options dialog; value resolves inside datapath."""
    if not datapath:
        raise ValueError("code_mirror_with_options requires datapath")
    pane = parent.borderContainer(datapath=datapath, height=height, class_="gramlot-editor-options")
    bound_theme = isinstance(theme, str) and theme.startswith("^")
    theme_path = theme if bound_theme else "^.settings.theme"
    if not bound_theme and theme is not None:
        pane.dataSetter(".settings.theme", theme)
    defaults = dict(language=language, indentUnit=4, fontSize=14, fontFamily="monospace", lineNumbers=True,
                    lineWrapping=True, folding=True, bracketMatching=True, autoCloseBrackets=True, autoIndent=True,
                    autocompletion=True, highlightActiveLine=True, highlightSelectionMatches=True)
    for name, setting in defaults.items():
        pane.dataSetter(f".settings.{name}", setting)
    pane.dataSetter(".optionsOpen", False)
    commands = pane.contentPane(region="top", height="34px", display="flex", justify_content="end", role="toolbar")
    commands.toggleButton(icon="settings", title="Editor options", aria_label="Editor options",
                    class_="button--quiet gramlot-editor-options-button", value="^.optionsOpen")
    center = pane.contentPane(region="center", min_height=0)
    dialog = center.dialog(open="^.optionsOpen", title="Editor options", width="min(40rem, 94vw)", height="min(29rem, 92dvh)",
                           movable=True, resizable=True)
    options = dialog.frame.center
    options.set_attr(padding="16px", overflow="auto", class_="gramlot-editor-settings")
    fields = options.formlet(col_min_width="max(16rem, calc(50% - 8px))", gap="10px 16px", lbl_position="TL")
    fields.filteringSelect(value=theme_path, lbl="Theme", variant="search", placeholder="Follow application",
                            values="light:Light,dark:Dark,one-dark:One Dark,dracula:Dracula,monokai:Monokai,solarized:Solarized Dark")
    fields.filteringSelect(value="^.settings.language", lbl="Language",
                            values="text:Plain text,python:Python,javascript:JavaScript,typescript:TypeScript,json:JSON,html:HTML,css:CSS,xml:XML,markdown:Markdown,sql:SQL,typst:Typst")
    fields.numberTextBox(value="^.settings.indentUnit", lbl="Indent spaces", min=1, max=16, dtype="L", validate_notnull=True)
    fields.numberTextBox(value="^.settings.fontSize", lbl="Font size", min=8, max=48, dtype="L", validate_notnull=True)
    fields.textbox(box_grid_column="1 / -1", value="^.settings.fontFamily", lbl="Font family")
    labels = dict(lineNumbers="Line numbers", lineWrapping="Wrap lines", folding="Code folding", bracketMatching="Match brackets",
                  autoCloseBrackets="Close brackets and quotes", autoIndent="Automatic indentation",
                  autocompletion="Local completion", highlightActiveLine="Highlight current line",
                  highlightSelectionMatches="Highlight matching selections")
    for name, label in labels.items():
        fields.checkbox(value=f"^.settings.{name}", label=label)
    center.codeMirror(**(dict(box_height="100%") | attributes | dict(value=value, theme=theme_path, height="100%") |
                         {name: f"^.settings.{name}" for name in defaults}))
    return pane
