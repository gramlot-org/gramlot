"""Parity page (issue #290): a server resolver in a data answer. The JavaScript page server-resolver.js is the same
page. Both files give the same page module name (page_module_name), so the two resolver payloads are the same."""
from genro_bag import Bag
from genro_bag.resolver import BagSyncResolver

from gramlot import Page as BasePage
from gramlot import endpoint


class LevelResolver(BagSyncResolver):
    """A level with its depth and the resolver of the next level."""

    class_kwargs = {"cache_time": 0, "read_only": True, "depth": 0}

    def load(self):
        level = Bag()
        level["depth"] = self.depth
        level["next"] = LevelResolver(depth=self.depth + 1)
        return level


class Page(BasePage):
    title = "Parity server resolver"

    def main(self, root):
        root.div("levels", id="levels")

    @endpoint
    def levels(self):
        root = Bag()
        root["level"] = LevelResolver(depth=1)
        return root
