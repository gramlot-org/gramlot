"""Page written in Python whose formula runs at ``_init`` through its companion (S08).

``avvio.js`` beside it is the JavaScript version of the page. The ``Logic`` export of ``avvio_aux.js``
is served by the minimal GramlotFileServer as the root group, and it counts its calls on
``globalThis.gramlotSentinel``: opening the page on a host runs nothing.
"""
from gramlot import Page as Base


class Page(Base):
    title = "Provider fixture"
    js_auto_requires = "{page}_aux"

    def main(self, root):
        root.div("^pronto", id="pronto")
        root.dataFormula("pronto", func="prepara", base="=base", _init=True)
        root.dataSetter("base", "ok")
