"""A folder of files as the store of a grid and of a linkedForm (PORT-0031 regression page).

Port of ``projects/gnrcore/packages/test/webpages/gnrwdg/formdocumentstore.py`` of GenroPy 6fa90fcf52,
``test_3_document_collection_form``. The grid rows come from the host method ``getFileSystemSelection``
(``fsStore``); a double click opens the file in a linkedForm with the ``document`` store. The folder
``docstore`` is below the folder of the test host, never a fixed path.

Differences from the legacy page, recorded in PORT-0031:

- ``frameGrid`` requires ``storepath`` and ``rowMode``; the struct is declared on ``frame.grid.struct()``.
- ``fsStore`` receives ``columns``: legacy SelectionStore sent the struct columns itself.
- The form toolbar is the ``toolbar`` option of linkedForm.
- ``formbuilder`` is ``formlet``; ``textbox`` and ``dateTextBox`` keep their names.
"""
from gramlot import Page as BasePage


class Page(BasePage):
    js_requires = "document_path"

    def main(self, root):
        self.test_3_document_collection_form(root.div(datapath="test3", node_label="test3"))

    def struct_doc(self, struct):
        """Grid structure: the name, description and date of each file."""
        struct.column(field="name", width="10em", name="Name")
        struct.column(field="description", width="20em", name="Description")
        struct.column(field="date", dtype="D", width="9em", name="Date")

    def test_3_document_collection_form(self, pane):
        """The fsStore grid plus a linkedForm opening one file in a dialog on double click."""
        view = pane.borderContainer(height="400px").frameGrid(storepath=".store", rowMode="attributes",
                                                               selectionMode="single", region="center",
                                                               datapath=".view")
        self.struct_doc(view.grid.struct())
        view.grid.fsStore(childname="store", folders="docstore", columns="name,description,date", _onStart=True)
        form = view.grid.linkedForm(frameCode="F_documents", datapath=".form", loadEvent="onRowDblClick",
                                    dialog_height="230px", dialog_width="490px", dialog_title="Ticket",
                                    handlerType="dialog", childname="form", attachTo=pane, store="document",
                                    toolbar="navigation,*,delete,add,discard,save,semaphore",
                                    newPath="document_path.documentNewPath")
        self.doc_form(form)

    def doc_form(self, form):
        """The dialog form: the three file attributes."""
        fb = form.record.formlet(columns=2, margin="1rem", gap="1rem", box_gap="0.35rem")
        fb.textbox(value="^.name", lbl="Code", validate_notnull=True)
        fb.dateTextBox(value="^.date", lbl="Date")
        fb.textbox(value="^.description", lbl="Description", box_grid_column="1 / -1")


if __name__ == "__main__":
    import json
    from pathlib import Path
    from gramlot import GramlotBuilder

    directory = Path(__file__).resolve().parents[4] / "src/gramlot/collections"
    builder = GramlotBuilder(collections=[json.loads((directory / f"{name}.json").read_text())
                                          for name in ("inputs", "layout", "grid")])
    Page().main(builder.root)
    print(builder.to_tytx())
