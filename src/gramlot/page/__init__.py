"""Page definitions and Source authoring."""

from typing import TYPE_CHECKING

from .._exports import deferred_exports as _deferred_exports
from .base import Page, endpoint, source, terminal, upload
from .builder import GramlotBuilder
from .tree_store import tree_store
from .databases import UnsupportedDb, UnsupportedStorage, db_capabilities, storage_capabilities

if TYPE_CHECKING:
    from .editor_options import code_mirror_with_options
    from .filesystem import file_system_tree
    from .ide_page import IdePage

__all__ = [
    "Page", "endpoint", "source", "terminal", "upload",
    "GramlotBuilder", "code_mirror_with_options", "file_system_tree", "IdePage", "tree_store",
    "UnsupportedDb", "UnsupportedStorage", "db_capabilities", "storage_capabilities",
]

__getattr__, __dir__ = _deferred_exports(globals(), {
    "code_mirror_with_options": ".editor_options",
    "file_system_tree": ".filesystem",
    "IdePage": ".ide_page",
})
