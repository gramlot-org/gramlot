"""Both authoring languages share the catalog metadata and its composition dependencies."""

from gramlot import GramlotBuilder
from gramlot.collections.catalog import mygramlot
from gramlot.collection import grammar_document


def test_catalog_is_a_prepared_component_with_its_own_scope():
    assert {item.name for item in mygramlot.dependencies} == {"layout", "tree", "grid", "inputs", "systools"}
    builder = GramlotBuilder(collections=[
        grammar_document(item.resource(item.grammar).read_bytes())
        for item in (*mygramlot.dependencies, mygramlot)
    ])
    builder.root.gramlotCatalog(datapath="picker", height="420px", draggable=True)
    node = builder.source.get_node("#0")
    assert node.node_tag == "gramlotCatalog"
    assert node.attr["datapath"] == "picker"
    assert node.attr["draggable"] is True
