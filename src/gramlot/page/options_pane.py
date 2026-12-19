"""Compose a settings tree and retained editors in one Data context."""
import re

from genro_bag import Bag


class OptionsPane:
    """Declare parents before children. Each section returns a native contentPane."""

    def __init__(self, parent, *, datapath, title, height="100%"):
        if not isinstance(datapath, str) or not datapath.strip():
            raise ValueError("OptionsPane requires a datapath")
        if not isinstance(title, str) or not title.strip():
            raise ValueError("OptionsPane requires a title")
        self._sections = Bag()
        pane = parent.div(datapath=datapath, class_="gramlot-options-pane", height=height)
        self._pane = pane
        pane.dataSetter(".sections", self._sections)
        layout = pane.div(class_="gramlot-options-layout")
        navigation = layout.nav(aria_label=title)
        navigation.tree(storepath=".sections", labelAttribute="caption", hideValues=True,
                        selectedPath="^.selectedPath", height="100%")
        self._stack = layout.stackContainer(selectedPage="^.selectedPath", height="100%", min_width=0)

    def section(self, path, title):
        """Add a selectable category or nested page, e.g. connections.proxy."""
        if not isinstance(title, str) or not title.strip():
            raise ValueError("A section requires a title")
        if not isinstance(path, str) or not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*", path):
            raise ValueError("Invalid section path")
        parent = path.rpartition(".")[0]
        if parent and self._sections.get_node(parent) is None:
            raise ValueError("Declare the parent section first")
        if self._sections.get_node(path) is not None:
            raise ValueError("Duplicate section path")
        if not self._sections:
            self._pane.dataSetter(".selectedPath", path)
        self._sections.set_item(path, None, caption=title)
        return self._stack.contentPane(pageName=path, title=title, aria_label=title,
                                       role="region", overflow="auto")
