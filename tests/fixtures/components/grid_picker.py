"""FrameGrid picker over two independent resident Bags."""
from genro_bag import Bag
from gramlot import Page


class Page(Page):
    def main(self, root):
        pane = root.main(datapath="sample", padding="12px")
        catalog = Bag()
        for key, title in ((1, "Amber"), (2, "Azure"), (3, "Coral")):
            catalog.set_item(f"item{key}", Bag(dict(id=key, title=title)))
        pane.dataSetter(".catalog", catalog)
        pane.dataSetter(".rows", Bag())
        frame = pane.frameGrid(storepath=".rows", rowMode="attributes", height="320px",
                               picker="key", picker_storepath=".catalog", picker_identifier="id",
                               picker_columns="title", picker_mapping={"title": "name"},
                               picker_defaults={"quantity": 2})
        cells = frame.grid.struct()
        cells.column("key", name="Key")
        cells.column("name", name="Name")
        cells.column("quantity", name="Quantity", dtype="L", edit=True)
