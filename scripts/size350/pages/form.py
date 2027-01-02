from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
        pane = root.form(datapath="contact")
        pane.textbox(id="customer", value="^.name", lbl="Customer", live=True)
        pane.textbox(value="^.city", lbl="City")
        pane.p("^.name", id="echo")
