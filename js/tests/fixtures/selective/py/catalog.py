from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        root.gramlotCatalog(datapath="catalog", width="100%", height="90vh")
