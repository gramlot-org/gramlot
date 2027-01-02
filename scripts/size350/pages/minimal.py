from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
