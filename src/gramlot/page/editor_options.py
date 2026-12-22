"""Reusable Source composition with per-instance editor settings in Data."""


EDITOR_TOOLBAR_HEIGHT = "max(var(--gramlot-button-height,0px),var(--gramlot-field-height,0px),calc(var(--gramlot-button-icon-size,24px) + 2 * var(--gramlot-button-icon-padding,6px)),var(--gramlot-touch-target,0px))"


def code_mirror_with_options(parent, *, datapath, value, language="text", theme=None, height="420px", **attributes):
    """Build an editor and options dialog; value resolves inside datapath."""
    if not datapath:
        raise ValueError("code_mirror_with_options requires datapath")
    return _compose_code_mirror(parent, {"datapath": datapath}, value=value, language=language, theme=theme,
                                height=height, **attributes)


def _compose_code_mirror(parent, scope, *, value, language, height, theme=None, **attributes):
    pane = parent.borderContainer(**scope, height=height, **{"class": "gramlot-editor-options"})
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
    commands = pane.contentPane(region="top", height=EDITOR_TOOLBAR_HEIGHT, display="flex", justify_content="end", role="toolbar")
    commands.toggleButton(icon="settings", title="Editor options", aria_label="Editor options",
                    **{"class": "button--quiet gramlot-editor-options-button"}, value="^.optionsOpen")
    center = pane.contentPane(region="center", min_height=0)
    dialog = center.dialog(open="^.optionsOpen", title="Editor options", width="410px", height="560px",
                           movable=True, resizable=True)
    options = dialog.frame.center
    options.set_attr(padding="16px", overflow="auto", **{"class": "gramlot-editor-settings"})
    options.filteringSelect(value=theme_path, lbl="Theme", variant="search", placeholder="Follow application",
                            values="light:Light,dark:Dark,one-dark:One Dark,dracula:Dracula,monokai:Monokai,solarized:Solarized Dark")
    options.filteringSelect(value="^.settings.language", lbl="Language",
                            values="text:Plain text,python:Python,javascript:JavaScript,typescript:TypeScript,json:JSON,html:HTML,css:CSS,xml:XML,markdown:Markdown,sql:SQL,typst:Typst")
    options.numberTextBox(value="^.settings.indentUnit", lbl="Indent spaces", min=1, max=16, dtype="L", validate_notnull=True)
    options.numberTextBox(value="^.settings.fontSize", lbl="Font size", min=8, max=48, dtype="L", validate_notnull=True)
    options.textbox(value="^.settings.fontFamily", lbl="Font family")
    labels = dict(lineNumbers="Line numbers", lineWrapping="Wrap lines", folding="Code folding", bracketMatching="Match brackets",
                  autoCloseBrackets="Close brackets and quotes", autoIndent="Automatic indentation",
                  autocompletion="Local completion", highlightActiveLine="Highlight current line",
                  highlightSelectionMatches="Highlight matching selections")
    for name, label in labels.items():
        options.checkbox(value=f"^.settings.{name}", label=label, display="block", margin_top="8px")
    center.codeMirror(**(dict(box_height="100%") | attributes | dict(value=value, theme=theme_path, height="100%") |
                         {name: f"^.settings.{name}" for name in defaults}))
    return pane
