"""A reusable five-region page, composed entirely through Source hooks."""
from .base import Page

# Built-in texts by language of the page locale; English when the language has none.
TEXTS = {
    "en": {"navigation": "Navigation", "settings": "Settings", "tools": "Application tools",
           "appearance": "Theme", "density": "Density", "palette": "Palette", "theme": "Mode",
           "focusRing": "Focus ring", "preview": "Preview",
           "rings": "none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom",
           "width": "Width (px)", "style": "Style", "color": "Color", "offset": "Offset (px)",
           "styles": "solid:Solid,dashed:Dashed,dotted:Dotted,double:Double",
           "palettes": "default:Radix Gray & Blue,compact:Blue & slate,mimi:Sage & green,joanna:Warm gray & blue,sandOrange:Radix Sand & Orange",
           "themes": "auto:System,light:Light,dark:Dark", "tabs": "Tabs", "search": "Search", "clearSearch": "Clear search"},
    "it": {"navigation": "Navigazione", "settings": "Impostazioni", "tools": "Strumenti dell'applicazione",
           "appearance": "Tema", "density": "Densità", "palette": "Palette", "theme": "Modalità",
           "focusRing": "Contorno focus", "preview": "Anteprima",
           "rings": "none:Nessuno,thin:Sottile,dashed:Tratteggiato,standard:Standard,custom:Personalizzato",
           "width": "Spessore (px)", "style": "Stile", "color": "Colore", "offset": "Distanza (px)",
           "styles": "solid:Continuo,dashed:Tratteggiato,dotted:Punteggiato,double:Doppio",
           "palettes": "default:Radix Gray & Blue,compact:Blu e ardesia,mimi:Salvia e verde,joanna:Grigio caldo e blu,sandOrange:Radix Sand & Orange",
           "themes": "auto:Sistema,light:Chiaro,dark:Scuro", "tabs": "Schede", "search": "Cerca", "clearSearch": "Cancella ricerca"},
}


def density_slider(pane, *, label, field_id=None, value="^.density"):
    """Edit a page's density on a signed scale. A double click restores the central step."""
    group = pane.div(lbl=label, class_="gramlot-density")
    group.horizontalSlider(id=field_id, lbl=label, box_l_display="none", box_gap=0, width="100%",
                           value=value, min=-4, max=4, step=1, live=True,
                           connect_ondblclick='gramlot_index.indexResetDensity')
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
        fields = pane.formlet(columns=1, lbl_position="L", lbl_text_align="right",
                              box_c_width="100%", gap="8px 12px")
        prefix = self.settings_id or self.shell_id
        texts = self._texts()
        fields.filteringSelect(id=f"{prefix}-appearance", lbl=texts["appearance"], value="^.appearance",
                               values="base:Base,compact:Compact,mimi:Mimi,joanna:Joanna,mela:Mela",
                               validate_notnull=True)
        density_slider(fields, label=texts["density"], field_id=f"{prefix}-density")
        for name, label, choices in (
            ("palette", texts["palette"], texts["palettes"]),
            ("theme", texts["theme"], texts["themes"]),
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
