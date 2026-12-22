from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.div("Ready", id="ready")
        pane = root.div(datapath="sales")
        for index, value in enumerate((32, 48, 41)):
            pane.dataSetter(f".rows.r{index}.week", f"Week {index + 1}")
            pane.dataSetter(f".rows.r{index}.visits", value)
        pane.dataSetter(".series.visits.axis", "left")
        pane.chartBar(seriesOptions="^.series", storepath=".rows", rowMode="values",
                      engine="echarts", height="230px", captionField="week", measures="visits")
