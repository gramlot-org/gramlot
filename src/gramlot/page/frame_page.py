"""A reusable five-region page, composed entirely through Source hooks."""
from .base import Page

# Built-in texts by language of the page locale; English when the language has none.
TEXTS = {
    "en": {"navigation": "Navigation", "settings": "Settings", "tools": "Application tools",
           "baseStyle": "Base style", "typography": "Typography", "geometry": "Geometry", "spacing": "Spacing", "icons": "Icons", "iconWeight": "Icon weight", "states": "States", "stateHint": "Keyboard focus is set in General.",
           "general": "General", "weight": "Text weight", "roundness": "Corners", "elevation": "Depth",
           "transparency": "Transparency", "contrast": "Contrast", "saturation": "Saturation", "borders": "Borders",
           "reset": "Reset all", "hint": "Double-click a slider to reset it.",
           "appearance": "Variant", "savePreset": "Save preset", "custom": "Custom",
           "presetName": "Preset name", "cancel": "Cancel", "save": "Save",
           "derive": "Change the name to save a copy. Keep your preset’s name to update it.", "density": "Spacing", "palette": "Palette", "themeName": "Theme", "theme": "Scheme",
           "focusRing": "Focus ring", "preview": "Preview",
           "rings": "none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom",
           "width": "Width (px)", "style": "Style", "color": "Color", "offset": "Offset (px)",
           "styles": "solid:Solid,dashed:Dashed,dotted:Dotted,double:Double",
           "palettes": "default:Theme default,indigo:Indigo,purple:Purple,green:Green,teal:Teal,orange:Orange,red:Red,neutral:Neutral",
           "themes": "auto:System,light:Light,dark:Dark", "tabs": "Tabs", "search": "Search", "clearSearch": "Clear search"},
    "it": {"navigation": "Navigazione", "settings": "Impostazioni", "tools": "Strumenti dell'applicazione",
           "baseStyle": "Stile base", "typography": "Tipografia", "geometry": "Geometria", "spacing": "Spaziatura", "icons": "Icone", "iconWeight": "Peso icone", "states": "Stati", "stateHint": "Il focus da tastiera si imposta in Generale.",
           "general": "Generale", "weight": "Peso testo", "roundness": "Angoli", "elevation": "Rilievo",
           "transparency": "Trasparenza", "contrast": "Contrasto", "saturation": "Saturazione", "borders": "Bordi",
           "reset": "Ripristina", "hint": "Doppio clic per ripristinare un cursore.",
           "appearance": "Variante", "savePreset": "Salva preset", "custom": "Personalizzato",
           "presetName": "Nome preset", "cancel": "Annulla", "save": "Salva",
           "derive": "Cambia nome per creare una copia. Mantieni il nome del tuo preset per aggiornarlo.", "density": "Spaziatura", "palette": "Palette", "themeName": "Tema", "theme": "Schema",
           "focusRing": "Contorno focus", "preview": "Anteprima",
           "rings": "none:Nessuno,thin:Sottile,dashed:Tratteggiato,standard:Standard,custom:Personalizzato",
           "width": "Spessore (px)", "style": "Stile", "color": "Colore", "offset": "Distanza (px)",
           "styles": "solid:Continuo,dashed:Tratteggiato,dotted:Punteggiato,double:Doppio",
           "palettes": "default:Del tema,indigo:Indaco,purple:Viola,green:Verde,teal:Petrolio,orange:Arancio,red:Rosso,neutral:Neutro",
           "themes": "auto:Sistema,light:Chiaro,dark:Scuro", "tabs": "Schede", "search": "Cerca", "clearSearch": "Cancella ricerca"},
}


WIDGET_TEXTS = {"en": {
    "widget": "Widgets",
    "position": "Label position",
    "top": "Top left", "positions": "TL:Top left,TC:Top center,TR:Top right,L:Left,R:Right,BL:Bottom left,BC:Bottom center,BR:Bottom right",
    "color": "Text color",
    "background": "Background",
    "border": "Border",
    "shadow": "Shadow",
    "radius": "Rounded",
    "variant": "Variant",
    "theme": "Theme default",
    "sample": "Sample field",
    "reset": "Reset widgets",
    "colors": "theme:Theme default,ink:On surface,muted:Secondary text,primary:Primary,secondary:Secondary,tertiary:Tertiary",
    "backgrounds": "theme:Theme default,none:Transparent,surface:Surface,low:Low surface,high:High surface,primary:Primary container,secondary:Secondary container,tertiary:Tertiary container",
    "borders": "theme:Theme default,none:None,subtle:Subtle,outline:Outline,primary:Primary,strong:Strong",
    "shadows": "theme:Theme default,none:None,1:Level 1,2:Level 2,3:Level 3,4:Level 4,5:Level 5",
    "radii": "theme:Theme default,none:Square,extra-small:Extra small,small:Small,medium:Medium,large:Large,extra-large:Extra large",
    "variants": "theme:Theme default,card:Card"
},
                "it": {
    "widget": "Widget",
    "position": "Etichetta",
    "top": "In alto a sinistra", "positions": "TL:In alto a sinistra,TC:In alto al centro,TR:In alto a destra,L:A sinistra,R:A destra,BL:In basso a sinistra,BC:In basso al centro,BR:In basso a destra",
    "color": "Colore testo",
    "background": "Sfondo",
    "border": "Bordo",
    "shadow": "Ombra",
    "radius": "Rounded",
    "variant": "Variante",
    "theme": "Da tema",
    "sample": "Campo di esempio",
    "reset": "Ripristina widget",
    "colors": "theme:Da tema,ink:Su superficie,muted:Testo secondario,primary:Primario,secondary:Secondario,tertiary:Terziario",
    "backgrounds": "theme:Da tema,none:Trasparente,surface:Superficie,low:Superficie bassa,high:Superficie alta,primary:Contenitore primario,secondary:Contenitore secondario,tertiary:Contenitore terziario",
    "borders": "theme:Da tema,none:Nessuno,subtle:Leggero,outline:Contorno,primary:Primario,strong:Marcato",
    "shadows": "theme:Da tema,none:Nessuna,1:Livello 1,2:Livello 2,3:Livello 3,4:Livello 4,5:Livello 5",
    "radii": "theme:Da tema,none:Squadrati,extra-small:Minimi,small:Piccoli,medium:Medi,large:Grandi,extra-large:Molto grandi",
    "variants": "theme:Da tema,card:Card"
}}


def density_slider(pane, *, label, field_id=None, value="^.density"):
    """Edit a page's density on a signed scale. A double click restores the central step."""
    group = pane.div(lbl=label, class_="gramlot-density")
    group.horizontalSlider(id=field_id, lbl=label, box_l_display="none", box_gap=0, width="100%",
                           value=value, min=-4, max=4, step=1, live=True,
                           connect_ondblclick='gramlot_index.indexResetSlider')
    scale = group.div(class_="gramlot-density-scale", aria_hidden="true")
    for step in range(-4, 5):
        caption = f"−{-step}" if step < 0 else f"+{step}" if step > 0 else "0"
        scale.span(caption, data_step=step)
    scale.dataController(func="gramlot_index.indexDensityScale", density=value, _init=True)


class FramePage(Page):
    """Override region hooks to configure and populate their contentPane."""

    shell_id = "frame"
    datapath = None
    settings_id = None

    def _language(self):
        language = (self.locale or "").split("-")[0].lower()
        return language if language in TEXTS else "en"

    def _texts(self):
        return TEXTS[self._language()]

    def settings(self, pane):
        """Write the fields of the settings that every page has: appearance, density, palette, mode and focus ring.

        A page class that has a panel of settings calls it. A page adds its fields to the result of
        ``super().settings(pane)``."""
        texts = self._texts()
        tabs = pane.tabContainer(height="100%")
        general = tabs.contentPane(node_label="general", title=texts["general"], data_settings_controls=True, overflow="auto", padding="10px 4px")
        styling = tabs.contentPane(node_label="styling", title="Styling", data_settings_controls=True, overflow="auto")
        fields = general.formlet(columns=1, lbl_position="L", lbl_text_align="right",
                              box_c_width="100%", gap="8px 12px")
        prefix = self.settings_id or self.shell_id
        for name, label, choices in (
            ("themeName", texts["themeName"], "base:Base,mimi:Mimi,joanna:Joanna"),
            ("theme", texts["theme"], texts["themes"]),
            ("appearance", texts["appearance"], "^.themeVariants"),
            ("palette", texts["palette"], texts["palettes"]),
            ("focusRing", texts["focusRing"], texts["rings"]),
        ):
            fields.filteringSelect(id=f"{prefix}-{name}", lbl=label, value=f"^.{name}", values=choices,
                                   validate_notnull=True)
        group = fields.div(class_="gramlot-focus-editor", data_preset="^.focusRing")
        outline = group.formlet(datapath=".outline", columns=2, lbl_position="TL",
                                lbl_text_align="left", gap="8px 12px")
        outline.numberTextBox(id=f"{prefix}-outline-width", lbl=texts["width"], value="^.width",
                              dtype="L", min=1, max=6, validate_notnull=True)
        outline.filteringSelect(id=f"{prefix}-outline-style", lbl=texts["style"], value="^.style",
                                values=texts["styles"], validate_notnull=True)
        outline.colorpicker(id=f"{prefix}-outline-color", lbl=texts["color"], value="^.color")
        outline.numberTextBox(id=f"{prefix}-outline-offset", lbl=texts["offset"], value="^.offset",
                              dtype="L", min=-6, max=6, validate_notnull=True)
        group.div(texts["preview"], class_="gramlot-focus-preview")
        presets = styling.div(datapath=".preset", class_="gramlot-styling-presets")
        presets.dataSetter(".language", self._language())
        presets.filteringSelect(id=f"{prefix}-preset", aria_label="Preset", value="^.selected",
                                values="^.options", separator="\n", placeholder=texts["custom"], width="100%")
        presets.button(texts["savePreset"], fire=".edit")
        naming = presets.dialog(title=texts["savePreset"], open="^.open", width="360px", height="252px")
        form = naming.frame.center.div(padding="12px")
        form.textbox(id=f"{prefix}-preset-name", value="^.draft", lbl=texts["presetName"], width="100%")
        form.p(texts["derive"], class_="muted", margin="8px 0")
        form.p("^.error", role="status", color="var(--gramlot-error)", margin="4px 0")
        commands = naming.frame.bottom.div(display="flex", justify_content="flex-end", gap="8px", padding="8px")
        commands.button(texts["cancel"], fire=".cancel", class_="button--quiet")
        commands.button(texts["save"], fire=".save")
        mixer = styling.div(class_="gramlot-styling")
        for section, names in (
            ("spacing", ("density",)), ("baseStyle", ("transparency",)),
            ("palette", ("contrast", "saturation")), ("typography", ("weight",)),
            ("geometry", ("roundness", "elevation", "borders")), ("icons", ("iconWeight",)),
        ):
            mixer.strong(texts[section])
            for name in names:
                path = ".density" if name == "density" else f".styling.{name}"
                mixer.horizontalSlider(id=f"{prefix}-{name}", lbl=texts[name], lbl_position="L",
                                       lbl_width="7.5em", width="100%", value=f"^{path}", thin=True,
                                       min=0 if name == "borders" else -4, max=4, step=1, live=True,
                                       connect_ondblclick="gramlot_index.indexResetSlider")
                mixer.span("^.spacingLabel" if name == "density" else f"^{path}", class_="gramlot-slider-value")
        mixer.strong(texts["states"])
        mixer.div(texts["stateHint"], class_="muted")
        footer = styling.div(class_="gramlot-styling-footer")
        footer.div(texts["hint"], class_="muted")
        footer.button(texts["reset"], action="gramlot_index.indexResetStyling")
        labels = WIDGET_TEXTS[self._language()]
        widgets = tabs.contentPane(node_label="widgets", title=labels["widget"], overflow="auto", padding="10px 6px")
        controls = widgets.formlet(datapath="_gramlot.settings", data_settings_controls=True,
                                   columns=1, lbl_position="L", lbl_text_align="right", gap="6px 10px")
        controls.filteringSelect(id=f"{prefix}-widget-position", lbl=labels["position"], value="^.lbl_position",
                                 values=labels["positions"], placeholder=labels["top"],
                                 validate_notnull=True)
        for key, choices in (("variant", "variants"), ("color", "colors"), ("background", "backgrounds"),
                             ("border", "borders"), ("shadow", "shadows"), ("radius", "radii")):
            controls.filteringSelect(id=f"{prefix}-widget-{key}", lbl=labels[key], value=f"^.widgets.{key}",
                                     values=labels[choices], placeholder=labels["theme"], validate_notnull=True)
        preview = widgets.div(class_="gramlot-widget-preview")
        preview.textbox(id=f"{prefix}-widget-preview", lbl=texts["preview"], value=labels["sample"])
        preview.button(labels["reset"], datapath="_gramlot.settings", action="gramlot_index.indexResetWidgets")
        return fields

    def main(self, root):
        shell = root.div(id=self.shell_id, datapath=self.datapath, class_="frame-page", height="100vh",
                         display="flex", flex_direction="column", min_height=0)
        frame = shell.borderContainer(node_label="frame", height="100%", flex="1",
                                      min_height=0)
        for region in ("top", "bottom", "left", "right", "center"):
            hook = getattr(self, region, None)
            if hook is not None:
                pane = frame.contentPane(region=region, node_label=region)
                hook(pane)
        self.behavior(shell)

    def center(self, pane):
        """The center exists even when a derived page leaves it empty."""

    def behavior(self, shell):
        """Optional inherited Page behavior, independent of region contents."""
