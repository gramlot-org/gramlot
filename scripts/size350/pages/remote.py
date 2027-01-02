from gramlot import Page as Base, source


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
        root.div(id="detail").remote("details", name="Ada")

    @source
    def details(self, root, name):
        pane = root.div(datapath="customer")
        pane.textbox(id="later", value="^.name", default=name, lbl="Customer")
