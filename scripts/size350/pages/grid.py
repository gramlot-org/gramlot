from genro_bag import Bag
from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
        pane = root.div(datapath="sales")
        rows = Bag()
        for i in range(3):
            rows.set_item(f"r{i}", Bag(dict(code=f"P{i+1}", quantity=i+1)))
        pane.dataSetter(".rows", rows)
        grid = pane.grid(id="sales", storepath=".rows", rowMode="values", height="250px")
        struct = grid.struct()
        struct.column("code", name="Code", width="90px")
        struct.column("quantity", name="Quantity", width="120px")
