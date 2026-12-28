"""Open a tool from a list. Each choice runs the action, also on the same row."""
from genro_bag import Bag
from gramlot import Page as GramlotPage


class Page(GramlotPage):
    title = "Tool launcher"

    def main(self, root):
        pane = root.div(datapath="launcher", max_width="36rem")
        pane.dataSetter(".tools", self.tools())
        pane.dataSetter(".count", 0)
        pane.navigationList(
            storepath=".tools", aria_label="Tools",
            action="this.SET('.opened', item.getAttr('title')); this.SET('.count', this.GET('.count') + 1)")
        pane.div("^.opened", lbl="Last tool")
        pane.div("^.count", lbl="Tools opened")

    def tools(self):
        tools = Bag()
        tools.set_item("editor", None, title="Page editor", icon="edit", icon_color="#2f6fde",
                       description="Change the layout and the text of a page")
        tools.set_item("data", None, title="Data browser", icon="database", icon_color="#1f8a5b",
                       description="Read the tables of the application")
        tools.set_item("icons", None, title="Icon catalogue", icon="palette", icon_color="#b4541a",
                       description="Compare the icons of the application in the available weights and colors")
        return tools
