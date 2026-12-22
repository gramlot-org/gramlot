from gramlot import Page as Base


class Page(Base):
    def main(self, root):
        root.dataSetter("source", "")
        root.markdownEditor(canvas_id="editor", value="^source", height="300px")
        root.div("^source", id="result")
