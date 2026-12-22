from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
        pane = root.div(datapath="sales")
        for index, value in enumerate((32, 48, 41)):
            pane.dataSetter(f".rows.r{index}.week", f"Week {index + 1}")
            pane.dataSetter(f".rows.r{index}.visits", value)
            pane.dataSetter(f".rows.r{index}.orders", (7, 11, 9)[index])
        for field, color in (("visits", "#3c75a6"), ("orders", "#a85a40")):
            pane.dataSetter(f".series.{field}.axis", "left")
            pane.dataSetter(f".series.{field}.color", color)
        pane.chartBar(seriesOptions="^.series", storepath=".rows", rowMode="values",
                      id="bars", height="230px", captionField="week", measures="visits,orders")
