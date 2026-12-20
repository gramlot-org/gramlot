"""Application settings built in one pass on the frame's Data branch."""
from .options_pane import OptionsPane


class SettingsPane(OptionsPane):
    """The application contributes sections before the frame and Appearance."""

    def __init__(self, parent, *, page):
        texts = page._texts()
        super().__init__(parent, datapath=page.datapath, title=texts["settings"], toolbar=True,
                         search_label=texts["search"], clear_label=texts["clearSearch"])
        self._appearance_title = texts["appearanceSection"]
        self._complete = False
        page.settings(self)
        page._common_settings(self)
        self._group("appearance", self._appearance_title)
        page._appearance_settings(super().section)
        self._complete = True

    def section(self, path, title, *, tools=None):
        if self._complete:
            raise ValueError("Declare sections inside the settings hook")
        if isinstance(path, str) and path.partition(".")[0].lower() == "appearance":
            raise ValueError("Appearance is provided by SettingsPane")
        if title == self._appearance_title and isinstance(path, str) and "." not in path:
            raise ValueError("Appearance is provided by SettingsPane")
        return super().section(path, title, tools=tools)
