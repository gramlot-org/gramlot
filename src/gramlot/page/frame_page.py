"""A reusable five-region page, composed entirely through Source hooks."""
from .base import Page

# Built-in texts by language of the page locale; English when the language has none.
TEXTS = {
    "en": {"navigation": "Navigation", "settings": "Settings", "tools": "Application tools",
           "baseStyle": "Base style", "typography": "Typography", "geometry": "Geometry", "spacing": "Spacing", "icons": "Icons", "iconWeight": "Icon weight", "states": "States", "stateHint": "Keyboard focus is set in Theme.",
           "appearanceSection": "Appearance", "styleTab": "Style", "general": "General", "weight": "Text weight", "roundness": "Corners", "elevation": "Depth",
           "transparency": "Transparency", "contrast": "Contrast", "saturation": "Saturation", "borders": "Borders",
           "reset": "Reset style", "hint": "Double-click a slider to reset it.",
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
           "baseStyle": "Stile base", "typography": "Tipografia", "geometry": "Geometria", "spacing": "Spaziatura", "icons": "Icone", "iconWeight": "Peso icone", "states": "Stati", "stateHint": "Il focus da tastiera si imposta in Tema.",
           "appearanceSection": "Aspetto", "styleTab": "Stile", "general": "Generale", "weight": "Peso testo", "roundness": "Angoli", "elevation": "Rilievo",
           "transparency": "Trasparenza", "contrast": "Contrasto", "saturation": "Saturazione", "borders": "Bordi",
           "reset": "Ripristina stile", "hint": "Doppio clic per ripristinare un cursore.",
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
    "color": "Label color",
    "background": "Box background",
    "border": "Border",
    "shadow": "Shadow",
    "radius": "Rounded",
    "variant": "Variant",

    "reset": "Reset widgets",
    "colors": "theme:Theme default,ink:On surface,muted:Secondary text,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
    "backgrounds": "theme:Theme default,none:Transparent,surface:Surface,low:Low surface,high:High surface,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
    "borders": "theme:Theme default,none:None,subtle:Subtle,outline:Outline,primary:Primary,strong:Strong,custom:Custom",

},
                "it": {
    "widget": "Widget",
    "position": "Etichetta",
    "top": "In alto a sinistra", "positions": "TL:In alto a sinistra,TC:In alto al centro,TR:In alto a destra,L:A sinistra,R:A destra,BL:In basso a sinistra,BC:In basso al centro,BR:In basso a destra",
    "color": "Colore etichetta",
    "background": "Sfondo riquadro",
    "border": "Bordo",
    "shadow": "Ombra",
    "radius": "Angoli",
    "variant": "Variante",

    "reset": "Ripristina widget",
    "colors": "theme:Da tema,ink:Su superficie,muted:Testo secondario,primary:Primario,secondary:Secondario,tertiary:Terziario,custom:Personalizzato",
    "backgrounds": "theme:Da tema,none:Trasparente,surface:Superficie,low:Superficie bassa,high:Superficie alta,primary:Primario,secondary:Secondario,tertiary:Terziario,custom:Personalizzato",
    "borders": "theme:Da tema,none:Nessuno,subtle:Leggero,outline:Contorno,primary:Primario,strong:Marcato,custom:Personalizzato",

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

    style_themes = None
    shell_id = "frame"
    datapath = None
    settings_id = None

    def _language(self):
        language = (self.locale or "").split("-")[0].lower()
        return language if language in TEXTS else "en"

    def _texts(self):
        return TEXTS[self._language()]

    def settings(self, options):
        """Add application sections to the SettingsPane supplied by the shell."""

    def _common_settings(self, options):
        """Frame subclasses contribute their own standard controls."""

    def _appearance_settings(self, section):
        texts = self._texts()
        it = self._language() == "it"
        labels = WIDGET_TEXTS[self._language()]

        def style_tools(bar):
            bar.set_attr({"datapath": ".style"})
            bar.menuline(caption=texts["reset"], icon="undo", labelPosition="tooltip",
                         action="gramlot_index.indexResetStyling")

        def widget_tools(bar):
            bar.set_attr({"datapath": "_gramlot.settings"})
            bar.menuline(caption=labels["reset"], icon="undo", labelPosition="tooltip",
                         action="gramlot_index.indexResetWidgets")

        general = section("appearance.theme", texts["themeName"]).div(
            class_="gramlot-settings-editor", data_settings_controls=True)
        style = section("appearance.style", "Stile" if it else "Style", tools=style_tools).div(
            class_="gramlot-settings-editor", datapath=".style", data_settings_controls=True)
        fields = general.formlet(columns=1, lbl_position="L", lbl_text_align="right",
                              box_c_width="100%", gap="8px 12px")
        prefix = self.settings_id or self.shell_id
        fields.filteringSelect(id=f"{prefix}-theme", lbl=texts["theme"], value="^.theme",
                               values=texts["themes"], width="min(100%, 12rem)", validate_notnull=True)
        fields.filteringSelect(id=f"{prefix}-focusRing", lbl=texts["focusRing"], value="^.focusRing",
                               values=texts["rings"], validate_notnull=True)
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
        controls = style.formlet(columns=1, lbl_position="L", lbl_text_align="right", gap="2px 10px")
        controls.filteringSelect(id=f"{prefix}-baseTheme", lbl="Tema base" if it else "Base theme",
                                 width="min(100%, 12rem)", value="^.name", values="^.names", validate_notnull=True)
        controls.filteringSelect(id=f"{prefix}-palette", lbl="Variante cromatica" if it else "Color variant",
                                 width="min(100%, 12rem)", value="^.palette", values=texts["palettes"], hidden="^.locked.palette", validate_notnull=True)
        for key, label in (("roundness", "Arrotondamento" if it else "Rounding"), ("density", texts["density"]),
                           ("fontSize", "Dimensione caratteri" if it else "Font size")):
            if key == "density":
                controls.slider2d(id=f"{prefix}-density", lbl=label, point="^.spacing",
                                  min=-50, max=50, step=0.1, curve="quadratic", hidden="^.locked.density")
                continue
            controls.horizontalSlider(id=f"{prefix}-{key}", lbl=label, value=f"^.{key}", width="min(100%, 10rem)",
                                      min=f"^.min.{key}", max=f"^.max.{key}", hidden=f"^.locked.{key}",
                                      step=1, live=True, thin=True)
        for key, label in (("bevel", "Bombatura" if it else "Curvature"),
                           ("iconSize", "Dimensione icona" if it else "Icon size"),
                           ("iconBoxPadding", "Spazio icona" if it else "Icon box padding"),
                           ("iconBoxRadius", "Angoli icona" if it else "Icon box radius")):
            row = controls.div(lbl=label, class_="gramlot-widget-scale", hidden=f"^.locked.{key}")
            row.horizontalSlider(id=f"{prefix}-{key}", aria_label=label, value=f"^.{key}", width="100%",
                                 min=f"^.min.{key}", max=f"^.max.{key}", step=1, live=True, thin=True)
            row.span(f"^.reading.{key}")
        controls.filteringSelect(id=f"{prefix}-labelPosition", lbl="Etichette toolbar" if it else "Toolbar labels",
                                 width="min(100%, 12rem)", value="^.labelPosition", validate_notnull=True,
                                 values=("auto:Automatica,beside:A fianco,below:Sotto,tooltip:Solo icone" if it else
                                         "auto:Automatic,beside:Beside,below:Below,tooltip:Icons only"))
        controls.checkbox(id=f"{prefix}-motion", lbl="Animazioni" if it else "Animations",
                          value="^.motion", hidden="^.locked.motion", mode="switch")
        widgets = section("appearance.widgets", labels["widget"], tools=widget_tools).div(
            class_="gramlot-settings-editor")
        preview = widgets.div(class_="gramlot-widget-preview")
        preview.textbox(id=f"{prefix}-widget-preview", lbl="Nome" if it else "Name", value="Ada")
        preview.numberTextBox(lbl="Quantità" if it else "Quantity", dtype="L", value=3)
        controls = widgets.formlet(datapath="_gramlot.settings", data_settings_controls=True,
                                   columns=1, lbl_position="L", lbl_text_align="right", gap="2px 10px")
        controls.radioButtonText(id=f"{prefix}-widget-variant", lbl=labels["variant"], cols=2,
                                 value="^.widgets.variant", default="theme",
                                 values="theme:Tema,card:Card" if it else "theme:Theme,card:Card")
        controls.filteringSelect(id=f"{prefix}-widget-position", lbl=labels["position"], value="^.lbl_position",
                                 values=labels["positions"], placeholder=labels["top"],
                                 width="min(100%, 12rem)", validate_notnull=True)
        for key, choices, custom in (("color", "colors", "customColor"),
                                     ("background", "backgrounds", "customBackground"),
                                     ("border", "borders", "customBorder")):
            row = controls.div(lbl=labels[key], class_="gramlot-widget-color", datapath=".widgets",
                               data_preset=f"^.{key}")
            row.filteringSelect(id=f"{prefix}-widget-{key}", aria_label=labels[key], value=f"^.{key}",
                                width="100%", values=labels[choices], default="theme",
                                validate_notnull=True, data_widget_sample=key, data_widget_color=f"^.{custom}")
            row.colorpicker(id=f"{prefix}-widget-{custom}", aria_label=labels[key], value=f"^.{custom}",
                            default="#000000", live=True)
        for key in ("radius", "shadow"):
            row = controls.div(lbl=labels[key], class_="gramlot-widget-scale")
            row.dataFormula(f".{key}Step", func="gramlot_index.indexWidgetStep", key=key,
                            role=f"^.widgets.{key}", _init=True)
            row.horizontalSlider(id=f"{prefix}-widget-{key}", aria_label=labels[key], value=f"^.{key}Step",
                                 width="100%", min=-1, max=5, step=1, live=True, thin=True)
            row.dataFormula(f".{key}StepLabel", func="gramlot_index.indexWidgetStepLabel",
                            step=f"^.{key}Step", _init=True)
            row.span(f"^.{key}StepLabel")
            row.dataController(func="gramlot_index.indexSetWidgetStep", key=key, step=f"^.{key}Step",
                               _userChanges=True)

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
