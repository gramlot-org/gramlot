from pathlib import Path
from formdocumentstore import Page as DocumentPage
from gramlot_py_server.document_store import DocumentStorePageMixin, DocumentStore
from gramlot_py_server.filesystem import FileSystemPageMixin

root = str(Path(__file__).resolve().parents[1] / 'docstore')
workspace = FileSystemPageMixin()
workspace.filesystem_roots = (root,)
workspace.remote_edit = True

class Page(DocumentStorePageMixin, DocumentPage):
    document_folder = 'docstore'
    document_store = DocumentStore(workspace, root)
