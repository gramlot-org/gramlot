"""A page whose first field only arrives in a remote Source."""
from gramlot import Page as BasePage, source


class Page(BasePage):
    def main(self, root):
        root.div(id="detail").remote("details", name="Ada")

    @source
    def details(self, root, name):
        pane = root.div(datapath="customer")
        pane.textbox(id="later", value="^.name", default=name, lbl="Customer")
