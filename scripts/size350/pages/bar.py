from gramlot import Page as Base
from gramlot.collections.barcodes import mygramlot


class Page(Base):
    gramlots = [mygramlot]

    def main(self, root):
        root.div("Ready", id="ready")
        root.barCode(id="barcode", value="1234567890128", format="EAN13")
