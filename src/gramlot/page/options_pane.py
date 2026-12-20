"""Compose a settings tree and retained editors in one Data context."""
import re

from genro_bag import Bag

from .search_field import _search_field


class OptionsPane:
    """Declare parents before children. Each section returns a native contentPane."""

    def __init__(self, parent, *, datapath, title, height="100%", toolbar=False,
                 search_label="Search", clear_label="Clear search"):
        if not isinstance(toolbar, bool):
            raise TypeError("toolbar must be a boolean")
        self._toolbar = toolbar
        if not isinstance(datapath, str) or not datapath.strip():
            raise ValueError("OptionsPane requires a datapath")
        if not isinstance(title, str) or not title.strip():
            raise ValueError("OptionsPane requires a title")
        self._sections = Bag()
        pane = parent.div(datapath=datapath, class_="gramlot-options-pane", height=height)
        self._pane = pane
        pane.dataSetter(".sections", self._sections)
        self._has_editor = False
        layout = pane.borderContainer(class_="gramlot-options-layout", height="100%")
        left = layout.contentPane(region="left", width="min(32%, 14rem)", splitter=True, minSize=128)
        navigation = left.nav(aria_label=title, height="100%")
        search = {}
        if toolbar:
            navigation.set_attr({"class": "gramlot-options-column"})
            bar = navigation.div(role="toolbar", aria_label=search_label, class_="gramlot-options-toolbar")
            _search_field(bar, "^.sectionSearch", search_label, clear_label=clear_label)
            search["searchText"] = "^.sectionSearch"
        navigation.tree(**search, storepath=".sections", labelAttribute="caption", hideValues=True,
                        selectedPath="^.selectedPath", height="100%")
        center = layout.contentPane(region="center", minSize=240)
        self._stack = center.stackContainer(selectedPage="^.selectedPath", height="100%", min_width=0)

    def _group(self, path, title):
        self._sections.set_item(path, Bag(), caption=title, navigation=True)

    def section(self, path, title, *, tools=None):
        """Add a selectable category or nested page, e.g. connections.proxy."""
        if tools is not None and not self._toolbar:
            raise ValueError("Section tools require toolbar=True")
        if not isinstance(title, str) or not title.strip():
            raise ValueError("A section requires a title")
        if not isinstance(path, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*", path):
            raise ValueError("Invalid section path")
        parent = path.rpartition(".")[0]
        if parent and self._sections.get_node(parent) is None:
            raise ValueError("Declare the parent section first")
        if self._sections.get_node(path) is not None:
            raise ValueError("Duplicate section path")
        if not self._has_editor:
            self._has_editor = True
            self._pane.dataSetter(".selectedPath", path)
        self._sections.set_item(path, None, caption=title)
        page = self._stack.contentPane(pageName=path, title=title, aria_label=title,
                                       role="region", overflow="hidden" if self._toolbar else "auto")
        if not self._toolbar:
            return page
        column = page.div(class_="gramlot-options-column")
        bar = column.menu(presentation="bar", aria_label=title, class_="gramlot-options-toolbar")
        bar.menuline(group=True, min_width=0).strong(title, class_="gramlot-options-title")
        bar.spacer(flex=1)
        if tools is not None:
            tools(bar)
        return column.contentPane(overflow="auto", class_="gramlot-options-body")
