from genro_bag import Bag
from gramlot import IndexPage


class Page(IndexPage):
    title = "Toolbar icons"
    navigation_selection = "catalogue"

    @property
    def navigation(self):
        pages = Bag()
        pages.set_item("catalogue", None, title="Icon catalogue", url="catalogue")
        return pages
