from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        root.div("Ready", id="ready")
