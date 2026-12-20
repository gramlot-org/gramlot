"""A bar of icons that opens other pages, each one in its frame, on the reusable five-region frame."""

from genro_bag import Bag
from .settings_pane import SettingsPane
from .frame_page import FramePage


class MultiFramePage(FramePage):
    """A page that shows other pages, each one in its frame.

    Declare the menu slots in ``menubar = "home,*,settings"``, or write the icons in
    ``menubar(self, bar)``. The page builds the bar with the methods that it
    inherits: ``self.openframe(bar, caption=..., icon=..., url=...)`` adds the icon of a frame and
    ``self.opensettings(bar)`` adds the icon of the settings. ``settings(self, options)`` adds application
    sections. The framework appends Tabs and Appearance.

    Each frame has one panel with an iframe. The iframe loads when the panel shows for the first time.

    The settings of the page go to the pages in the frames: the values below ``_gramlot.settings`` in the Data.
    A field of the settings with ``value="^_gramlot.settings.<name>"`` is one of these values. Each iframe
    has ``copy_paths="_gramlot.settings"``: the page in the frame receives the branch when it connects, then
    each change, and writes them in its own ``_gramlot.settings``.
    The browser methods are in ``multi_frame_page.js``, the proxy ``gramlot.frameManager``.
    """

    title = "Application"
    shell_id = "multiframe"
    datapath = "multiframe"
    # The tabs of the frames show at start; the field of the settings changes it.
    show_tabs = True
    theme_group = None
    css = ("/themes/gramlot-index/theme.css",)
    css_requires = "multi_frame_page"
    js_requires = "multi_frame_page"

    def main(self, root):
        if self.theme_group is not None and (not isinstance(self.theme_group, str) or not self.theme_group.strip()):
            raise ValueError("MultiFramePage.theme_group must be nonempty text")
        # ``openframe`` adds one record for each frame: ``{"code", "caption", "url"}``.
        self.frames = []
        frame = root.framePane(id=f"{self.shell_id}-frame", class_="gramlot-index-frame", height="100%", min_height=0)
        self.command_bar(frame)
        urls = Bag()
        for record in self.frames:
            urls.set_item(record["code"], record["url"])
        for path, value in {
            ".urls": urls, ".opened": Bag(), ".selected": Bag(),
            ".active": self.frames[0]["code"] if self.frames else None,
            ".settingsOpen": False, ".showTabs": self.show_tabs, ".themeGroup": self.theme_group,
            ".styleThemes": self.style_themes,
        }.items():
            frame.dataSetter(path, value, datapath=self.datapath)
        super().main(frame.center)
        settings = frame.center.floatingPane(id=f"{self.shell_id}-settings", title=self._texts()["settings"],
                                             datapath=self.datapath, open="^.settingsOpen", width="var(--gramlot-comp-settings-width, 44rem)", height="var(--gramlot-comp-settings-height, 480px)")
        settings.frame.center.set_attr({"padding": "12px", "overflow": "auto"})
        SettingsPane(settings.frame.center, page=self)

    def command_bar(self, frame):
        """Place the frame selector and commands in their owning region."""
        region = frame.left
        region.set_attr({"id": f"{self.shell_id}-menubar-region", "width": "calc(var(--gramlot-rail-width, max(36px, var(--gramlot-touch-target, 0px))) + 6px)",
                         "class": "gramlot-index-rail-region", "datapath": self.datapath})
        menubar = self.menubar
        slots = menubar if isinstance(menubar, str) else None
        bar = region.menu(slots=slots, id=f"{self.shell_id}-menubar", class_="gramlot-index-rail",
                          presentation="bar", orientation="vertical",
                          labelPosition="tooltip", icon_size=24, width="100%", height="100%",
                          aria_label=self._texts()["tools"])
        if slots is None:
            menubar(bar)

    def menubar(self, bar):
        """Write the bar of icons: the page defines it."""
        raise NotImplementedError("A MultiFramePage defines menubar as a slot sequence or a method")

    def slot_settings(self, bar):
        """Add the standard settings button to the declared menu."""
        self.opensettings(bar)

    def openframe(self, bar, caption, icon=None, url=None, **kwargs):
        """Add to ``bar`` the icon that shows the frame of the page ``url``; return the menuline.

        The other keywords are attributes of the menuline."""
        if not isinstance(url, str) or not url:
            raise ValueError("MultiFramePage.openframe needs the url of the page")
        code = f"frame_{len(self.frames)}"
        self.frames.append({"code": code, "caption": caption, "url": url})
        return bar.menuline(id=f"{self.shell_id}-{code}", caption=caption, icon=icon,
                            checked=f"^.selected.{code}", action="gramlot.frameManager.open",
                            parameters={"frame": code}, **kwargs)

    def opensettings(self, bar, **kwargs):
        """Add to ``bar`` the icon that opens and closes the panel of the settings; return the menuline."""
        return bar.menuline(id=f"{self.shell_id}-settings-button", caption=self._texts()["settings"],
                            icon="settings", checked="^.settingsOpen",
                            action="gramlot.frameManager.toggleSettings", **kwargs)

    def _common_settings(self, options):
        fields = options.section("tabs", self._texts()["tabs"]).formlet(columns=1)
        fields.checkbox(id=f"{self.settings_id or self.shell_id}-showTabs", lbl=self._texts()["tabs"],
                        value="^.showTabs", mode="switch")

    def center(self, pane):
        pane.dataFormula(".framesClass", func="gramlot.frameManager.framesClass", showTabs="^.showTabs", _init=True)
        tabs = pane.tabContainer(node_label="frames", tabMode="tabBar", height="100%",
                                 selectedPage="^.active", class_="^.framesClass")
        for record in self.frames:
            panel = tabs.contentPane(node_label=record["code"], pageName=record["code"], title=record["caption"],
                                     height="100%", overflow="hidden", detachable=True)
            panel.iframe(id=f"{self.shell_id}-{record['code']}-iframe", src=f"^.opened.{record['code']}",
                         title=record["caption"], width="100%", height="100%", display="block", border=0,
                         copy_paths="_gramlot.settings")

    def behavior(self, shell):
        shell.dataController(func="gramlot.frameManager.mount", _onStart=True)
        shell.dataController(func="gramlot.frameManager.frameSelected", active="^.active", _init=True)
