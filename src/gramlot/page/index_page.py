"""Bag navigation and retained page tabs on the reusable five-region frame."""

from genro_bag import Bag
from .settings_pane import SettingsPane
from .frame_page import TEXTS, FramePage
from .search_field import _search_field

class IndexPage(FramePage):
    title = "Application"
    shell_id = "index"
    datapath = "index"
    navigation = None
    navigation_selection = None
    # The URL of the page that fills the center while no page is open, as ``index_url`` of GenroPy legacy.
    index_url = None
    logo_url = None
    sidebar_tools = ("navigation", "toolbar", "settings")
    # False: the navigation region has no drawer handle, only the Navigation rail tool opens it, and tab content is flush.
    navigation_drawer = True
    theme_group = None
    css = ("/themes/gramlot-index/theme.css",)

    def main(self, root):
        navigation = self.navigation
        if not isinstance(navigation, Bag):
            raise TypeError("IndexPage.navigation must be a Bag")
        if self.theme_group is not None and (not isinstance(self.theme_group, str) or not self.theme_group.strip()):
            raise ValueError("IndexPage.theme_group must be nonempty text")
        if not isinstance(self.navigation_drawer, bool):
            raise TypeError("IndexPage.navigation_drawer must be a boolean")
        if not self.navigation_drawer and "navigation" not in self.sidebar_tools:
            raise ValueError("IndexPage.navigation_drawer=False needs the navigation sidebar tool")
        frame_attrs = {} if self.navigation_drawer else {"style": "--gramlot-tab-inset: 0px"}
        frame = root.framePane(id=f"{self.shell_id}-frame", class_="gramlot-index-frame", height="100%", min_height=0,
                               **frame_attrs)
        for path, value in {
            ".navigation": navigation, ".navigationSelection": self.navigation_selection,
            ".active": None, ".opened": Bag(), ".navigationOpen": True,
            ".settingsOpen": False, ".themeGroup": self.theme_group,
            ".styleThemes": self.style_themes,
        }.items():
            frame.dataSetter(path, value, datapath=self.datapath)
        self.command_bar(frame)
        super().main(frame.center)
        settings = frame.center.floatingPane(id=f"{self.shell_id}-settings", title=self._texts()["settings"],
                                             datapath=self.datapath, open="^.settingsOpen", width="var(--gramlot-comp-settings-width, 44rem)", height="var(--gramlot-comp-settings-height, 478px)")
        settings.frame.center.set_attr({"padding": "12px", "overflow": "auto"})
        SettingsPane(settings.frame.center, page=self)

    def command_bar(self, frame):
        """Place the index tools in the frame that owns them."""
        if not self.sidebar_tools:
            return
        region = frame.left
        region.set_attr({"id": f"{self.shell_id}-rail-region", "width": "calc(var(--gramlot-rail-width, max(36px, var(--gramlot-touch-target, 0px))) + 6px)",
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

    def left(self, pane):
        pane.set_attr({"width": "240px", "splitter": True, "nodeId": f"{self.shell_id}Navigation"})
        if self.navigation_drawer:
            pane.set_attr({"drawer": "^.navigationDrawer", "drawer_label": self._texts()["navigation"]})
            pane.dataFormula(".navigationDrawer", func="gramlot_index.indexNavigationDrawer", open="^.navigationOpen", _init=True)
            pane.dataController(func="gramlot_index.indexNavigationChange", **{f"subscribe_{self.shell_id}Navigation_closable_change": True})
        else:
            pane.set_attr({"hidden": "^.navigationHidden"})
            pane.dataFormula(".navigationHidden", func="gramlot_index.indexNavigationHidden", open="^.navigationOpen", _init=True)
        # The search field above the tree, as the ``searchOn`` bar of the GenroPy legacy menu.
        texts = self._texts()
        _search_field(pane, "^.navigationSearch", texts["search"], clear_label=texts["clearSearch"],
                      field_class="gramlot-index-search-field", id=f"{self.shell_id}-navigation-search",
                      class_="gramlot-index-search")
        pane.tree(node_label="tree", storepath=".navigation",
                  labelAttribute="title", hideValues=True, navigation=True, selectedPath="^.navigationSelection",
                  searchText="^.navigationSearch")

    def center(self, pane):
        tabs = {}
        if self.index_url is not None:
            # The page of ``index_url`` has no tab. It gives its place to the tabs when a page opens.
            pane.dataFormula(".indexHidden", func="gramlot_index.indexHidden", active="^.active", _init=True)
            pane.dataFormula(".tabsHidden", func="gramlot_index.indexTabsHidden", active="^.active", _init=True)
            self.openframe(pane, caption=self.title, url=self.index_url, id=f"{self.shell_id}-index",
                           display="block", hidden="^.indexHidden")
            tabs["hidden"] = "^.tabsHidden"
        pane.tabContainer(node_label="tabs", tabMode="tabBar", height="100%",
                          selectedPage="^.active", **tabs)

    def behavior(self, shell):
        shell.dataController(func="indexMount", _onStart=True)

    def openframe(self, pane, caption, url=None, **kwargs):
        """Add to ``pane`` the frame of the page ``url``; return the iframe.

        The page in the frame receives the settings of this page in its own ``_gramlot.settings``.
        The other keywords are attributes of the iframe."""
        if not isinstance(url, str) or not url:
            raise ValueError("IndexPage.openframe needs the url of the page")
        return pane.iframe(src=url, title=caption, width="100%", height="100%", border=0,
                           copy_paths="_gramlot.settings", **kwargs)
