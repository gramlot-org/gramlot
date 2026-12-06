"""A reusable five-region page, composed entirely through Source hooks."""
from .base import Page

# Built-in texts by language of the page locale; English when the language has none.
TEXTS = {
    "en": {"navigation": "Navigation", "settings": "Settings", "tools": "Application tools",
           "appearance": "Theme", "palette": "Colors", "theme": "Color mode",
           "palettes": "default:Theme default,compact:Blue & slate,mimi:Sage & green,joanna:Warm gray & blue",
           "themes": "auto:System,light:Light,dark:Dark", "tabs": "Tabs", "search": "Search"},
    "it": {"navigation": "Navigazione", "settings": "Impostazioni", "tools": "Strumenti dell'applicazione",
           "appearance": "Tema", "palette": "Colori", "theme": "Modalità colore",
           "palettes": "default:Predefiniti del tema,compact:Blu e ardesia,mimi:Salvia e verde,joanna:Grigio caldo e blu",
           "themes": "auto:Sistema,light:Chiaro,dark:Scuro", "tabs": "Schede", "search": "Cerca"},
}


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
        """Write the fields of the settings that every page has: appearance, palette and theme.

        A page class that has a panel of settings calls it. A page adds its fields to the result of
        ``super().settings(pane)``."""
        fields = pane.formlet(columns=1, lbl_position="L", lbl_text_align="right",
                              box_c_width="100%", gap="8px 12px")
        prefix = self.settings_id or self.shell_id
        texts = self._texts()
        for name, label, choices in (
            ("appearance", texts["appearance"], "base:Base,compact:Compact,mimi:Mimi,joanna:Joanna,mela:Mela"),
            ("palette", texts["palette"], texts["palettes"]),
            ("theme", texts["theme"], texts["themes"]),
        ):
            fields.filteringSelect(id=f"{prefix}-{name}", lbl=label, value=f"^.{name}", values=choices,
                                   validate_notnull=True)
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
