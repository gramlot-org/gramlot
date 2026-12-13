from genro_bag import Bag
from genro_bag.resolver import BagSyncResolver
from gramlot import Page as BasePage
from gramlot import endpoint, source


class CheckResolver(BagSyncResolver):
    """The server resolver of the conformance check: a level with its depth and the resolver of the next level."""

    class_kwargs = {"cache_time": 0, "read_only": True, "depth": 0}
    class_args = ["depth"]

    def load(self):
        level = Bag()
        level["depth"] = self.depth
        level["next"] = CheckResolver(depth=self.depth + 1)
        return level


class Page(BasePage):
    title = "Contract fixture"

    def main(self, root):
        panel = root.div("homer", id="panel")
        panel.span("bart", id="child")
        root.input(value="marge", id="name")
        root.p("<literal text>", id="literal")

    @source
    def check_fragment(self, root, text="check"):
        root.span(text)

    @source
    def check_fragment_auth(self, root):
        root.span("check-public")
        root.div(auth="admin").span("check-refused")

    @endpoint
    def check_endpoint(self, value):
        return value

    @endpoint(auth="admin")
    def check_endpoint_auth(self):
        return "allowed"

    @endpoint
    def check_endpoint_raise(self):
        raise ValueError("check")

    @endpoint
    def check_resolver(self):
        root = Bag()
        root["level"] = CheckResolver(depth=1)
        return root
