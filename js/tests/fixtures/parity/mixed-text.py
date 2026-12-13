"""Parity page (issue #290): mixed text, nested elements and typed attributes and a remote Source fragment, no void element. The JavaScript
page mixed-text.js is the same page."""
from datetime import date

from gramlot import Page as BasePage
from gramlot import source


class Page(BasePage):
    title = "Parity mixed text"

    def main(self, root):
        box = root.div(id="box", data_count=3, data_ratio=2.5, data_flag=True)
        box.dataSetter("family.born", date(1956, 3, 19))
        greeting = box.p("Hello ", id="greeting")
        greeting.b("world")
        greeting.span(" and more", data_role="tail")
        items = box.ul(id="items")
        for index, name in enumerate(["homer", "marge", "lisa"]):
            items.li(name, data_index=index)
        box.div("^.name", datapath="family", id="bound")
        box.div(id="remote").remote("details", name="bart")

    @source
    def details(self, root, name="nobody"):
        note = root.p("Child ", id="details")
        note.em(name)
        note.span(" of the family", data_size=2)
