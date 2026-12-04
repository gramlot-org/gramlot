"""Bag navigation and retained page tabs on the reusable five-region frame."""

from genro_bag import Bag
from .base import source
from .frame_page import FramePage

# Built-in texts by language of the page locale; English when the language has none.
TEXTS = {
    "en": {"navigation": "Navigation", "settings": "Settings", "tools": "Application tools",
           "appearance": "Theme", "palette": "Colors", "theme": "Color mode",
           "palettes": "default:Theme default,compact:Blue & slate,mimi:Sage & green,joanna:Warm gray & blue",
           "themes": "auto:System,light:Light,dark:Dark"},
    "it": {"navigation": "Navigazione", "settings": "Impostazioni", "tools": "Strumenti dell'applicazione",
           "appearance": "Tema", "palette": "Colori", "theme": "Modalità colore",
           "palettes": "default:Predefiniti del tema,compact:Blu e ardesia,mimi:Salvia e verde,joanna:Grigio caldo e blu",
           "themes": "auto:Sistema,light:Chiaro,dark:Scuro"},
}


class IndexPage(FramePage):
    title = "Application"
    shell_id = "index"
    datapath = "index"
    navigation = None
    navigation_selection = None
    logo_url = None
    sidebar_tools = ("navigation", "toolbar", "settings")
    settings_id = None
    theme_group = None
    css = ("/themes/gramlot-index/theme.css",)

    def _language(self):
        language = (self.locale or "").split("-")[0].lower()
        return language if language in TEXTS else "en"

    def _texts(self):
        return TEXTS[self._language()]

    def main(self, root):
        navigation = self.navigation
        if not isinstance(navigation, Bag):
            raise TypeError("IndexPage.navigation must be a Bag")
        if self.theme_group is not None and (not isinstance(self.theme_group, str) or not self.theme_group.strip()):
            raise ValueError("IndexPage.theme_group must be nonempty text")
        frame = root.framePane(id=f"{self.shell_id}-frame", class_="gramlot-index-frame", height="100%", min_height=0)
        for path, value in {
            ".navigation": navigation, ".navigationSelection": self.navigation_selection,
            ".active": None, ".opened": Bag(), ".navigationOpen": True,
            ".settingsOpen": False, ".themeGroup": self.theme_group,
        }.items():
            frame.dataSetter(path, value, datapath=self.datapath)
        self.command_bar(frame)
        super().main(frame.center)
        settings = frame.center.floatingPane(id=f"{self.shell_id}-settings", title=self._texts()["settings"],
                                             datapath=self.datapath, open="^.settingsOpen", width="390px", height="420px")
        settings.frame.center.set_attr({"padding": "12px", "overflow": "auto"})
        self.settings(settings.frame.center)

    def command_bar(self, frame):
        """Place the index tools in the frame that owns them."""
        if not self.sidebar_tools:
            return
        region = frame.left
        region.set_attr({"id": f"{self.shell_id}-rail-region", "width": "42px",
                         "class": "gramlot-index-rail-region", "datapath": self.datapath})
        rail = region.menu(id=f"{self.shell_id}-rail", class_="gramlot-index-rail",
                               presentation="bar", orientation="vertical",
                               labelPosition="tooltip", icon_size=24, width="100%", height="100%", aria_label=self._texts()["tools"])
        for tool in self.sidebar_tools:
            if isinstance(tool, dict):
                rail.menuline(**tool)
            elif tool == "toolbar":
                self.toolbar(rail)
            elif tool == "navigation":
                rail.menuline(id=f"{self.shell_id}-navigation-button", caption=self._texts()["navigation"],
                              icon="navigation", checked="^.navigationOpen",
                              action="gramlot_index.indexToggleNavigation")
            elif tool == "settings":
                rail.menuline(id=f"{self.shell_id}-settings-button", caption=self._texts()["settings"],
                              icon="settings", checked="^.settingsOpen",
                              action="gramlot_index.indexToggleSettings")
            else:
                raise ValueError(f"Unknown IndexPage sidebar tool: {tool!r}")

    def toolbar(self, rail):
        """Append project tools after the spacer and before Settings."""
        rail.spacer(flex=1)

    def top(self, pane):
        pane.set_attr({"height": "42px"})
        self.header(pane)

    def header(self, pane):
        header = pane.header(class_="gramlot-index-header")
        if self.logo_url:
            header.img(src=self.logo_url, alt="")
        header.h1(self.title)
        return header

    def settings(self, pane):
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

    def left(self, pane):
        pane.set_attr({"width": "240px", "splitter": True, "nodeId": f"{self.shell_id}Navigation",
                       "drawer": "^.navigationDrawer",
                       "drawer_label": self._texts()["navigation"]})
        pane.dataFormula(".navigationDrawer", func="gramlot_index.indexNavigationDrawer", open="^.navigationOpen", _init=True)
        pane.dataController(func="gramlot_index.indexNavigationChange", **{f"subscribe_{self.shell_id}Navigation_closable_change": True})
        pane.tree(node_label="tree", storepath=".navigation",
                  labelAttribute="title", hideValues=True, navigation=True, selectedPath="^.navigationSelection")

    def center(self, pane):
        pane.tabContainer(node_label="tabs", tabMode="tabBar", height="100%",
                          selectedPage="^.active")

    def behavior(self, shell):
        shell.dataController(func="indexMount", _onStart=True)

    @source
    def index_panel(self, pane, selection):
        self.panel(pane, selection.get_node("#0"))

    def panel(self, pane, node):
        pane.iframe(src=node.attr["url"], title=node.attr.get("title", node.label),
                    width="100%", height="100%", border=0)
