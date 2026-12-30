"""A bar of icons that opens other pages, each one in its frame, on the reusable five-region frame."""

import re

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

    def _frame_data(self, frame, urls, active, extra, **context):
        if self.theme_group is not None and (not isinstance(self.theme_group, str) or not self.theme_group.strip()):
            raise ValueError("MultiFramePage.theme_group must be nonempty text")
        for path, value in {
            ".urls": urls, ".opened": Bag(), ".selected": Bag(), ".active": active,
            ".themeGroup": self.theme_group, ".styleThemes": self.style_themes, **extra,
        }.items():
            frame.dataSetter(path, value, **context)

    def main(self, root):
        # ``openframe`` adds one record for each frame: ``{"code", "caption", "url"}``.
        self.frames = []
        frame = root.framePane(id=f"{self.shell_id}-frame", class_="gramlot-index-frame", height="100%", min_height=0)
        self.command_bar(frame)
        urls = Bag()
        for record in self.frames:
            urls.set_item(record["code"], record["url"])
        self._frame_data(frame, urls, self.frames[0]["code"] if self.frames else None,
                         {".settingsOpen": False, ".showTabs": self.show_tabs}, datapath=self.datapath)
        super().main(frame.center)
        settings = frame.center.floatingPane(id=f"{self.shell_id}-settings", title="Settings",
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
                          aria_label="Application tools")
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
        return bar.menuline(id=f"{self.shell_id}-settings-button", caption="Settings",
                            icon="settings", checked="^.settingsOpen",
                            action="gramlot.frameManager.toggleSettings", **kwargs)

    def _common_settings(self, options):
        fields = options.section("tabs", "Tabs").formlet(columns=1)
        fields.checkbox(id=f"{self.settings_id or self.shell_id}-showTabs", lbl="Tabs",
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


class AppSwitcher(MultiFramePage):
    """Keep authorized apps mounted. Optional Home is only the initial panel."""

    logo_url = None
    home = None

    def apps(self):
        """Return the ordered Bag of apps authorized for this request."""
        raise NotImplementedError

    def main(self, root):
        apps = self.apps()
        urls = Bag()
        for app in apps.nodes:
            key = app.label
            if key == "home" or not re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_-]*", key):
                raise ValueError(f"Invalid application key {key!r}")
            title, url = app.attr["title"], app.attr["url"]
            if not title.strip() or not re.match(r"^/(?![/\\])", url) or any(c.isspace() for c in url):
                raise ValueError(f"Invalid application title or local URL for {key}")
            urls.set_item(key, url)
        active = "home" if self.home else next(iter(urls.keys()), None)
        shell = root.div(id=self.shell_id, datapath=self.datapath, height="100%", min_height=0,
                         display="flex", flex_direction="column")
        self._frame_data(shell, urls, active, {".apps": apps, ".shareWidgets": True})
        shell.menu(presentation="bar", aria_label=self.title, icon_size=20,
                   slots="brand,*,appNavigation" if apps else "brand", height="44px",
                   min_width=0, flex_shrink=0)
        stack = shell.stackContainer(selectedPage="^.active", default_selectedPage=active, flex=1, min_height=0)
        if self.home:
            self.home(stack.contentPane(pageName="home", height="100%", overflow="auto"))
        for app in apps.nodes:
            key = app.label
            frame_id = f"{self.shell_id}-{key}-iframe"
            panel = stack.contentPane(pageName=key, height="100%", overflow="hidden")
            panel.iframe(id=frame_id, title=app.attr["title"], src=f"^.opened.{key}",
                         width="100%", height="100%", display="block", border=0)
            shell.dataController(func="gramlot_hosted.host", _onStart=True,
                                 iframe=frame_id, path=f".hosted.{key}")
        self.behavior(shell)

    def slot_brand(self, bar):
        brand = bar.menuline(group=True)
        if self.logo_url:
            brand.img(src=self.logo_url, width="26px", height="26px", alt="")
        brand.strong(self.title, margin_inline_start="6px")

    def slot_appNavigation(self, bar):
        menu = bar.menuline(caption="Navigation", icon="applications").menu(id=f"{self.shell_id}-navigation")
        menu.contentPane(width="min(340px, 88vw)", max_height="75dvh", overflow="auto").navigationList(
            storepath=".apps", selectedPath="^.active", autofocus=True, aria_label=self.title,
            action="gramlot.frameManager.choose")
