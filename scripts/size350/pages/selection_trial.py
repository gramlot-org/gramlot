from gramlot import Page as Base
from gramlot.collections.selection_trial import mygramlot


class Page(Base):
    gramlots = [mygramlot]

    def main(self, root):
        root.div("Ready", id="ready")
