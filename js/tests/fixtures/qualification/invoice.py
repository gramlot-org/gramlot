"""Small resident invoice fixture for Grid browser qualification."""
import json
from datetime import date
from importlib.resources import files

from genro_bag import Bag
from gramlot import GramlotBuilder

builder = GramlotBuilder(collections=[
    json.loads(files("gramlot").joinpath(f"collections/{key}.json").read_text())
    for key in ("layout", "grid", "inputs")
])
rows = Bag()
for index, amount in enumerate([999, 1000, 5502.36, 10000, 10001]):
    rows.set_item(f"r{index}", None, inv_number=f"INV-{index+1:03}", customer_id=f"Customer {index}",
                  state="MI", date=date(2026, 12, index+1), total=amount,
                  vat_total=round(amount*0.1, 2), gross_total=round(amount*1.1, 2))
builder.root.dataSetter("model.rows", rows)
frame = builder.root.frameGrid(node_label="invoice", datapath="model", rowMode="attributes",
                               storepath=".rows", footer=True, configuratorPalette=True, height="80vh")
struct = frame.grid.struct()
struct.column("inv_number", name="Invoice", dtype="T")
struct.column("customer_id", name="Customer", dtype="T")
struct.column("state", name="State", dtype="T")
struct.column("date", name="Date", dtype="D")
money = dict(dtype="N", format="#,###.00", totalize=True)
struct.column("total", name="Total", range_low="value<1000", range_low_color="red",
              range_high="value>10000", range_high_color="green", **money)
struct.column("vat_total", name="VAT total", **money)
struct.column("gross_total", name="Gross total", **money)
print(builder.to_tytx())
