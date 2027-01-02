from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
        pane = root.form(datapath="contact")
        for i in range(20):
            pane.textbox(value=f"^.field{i}", lbl=f"Field {i}")
