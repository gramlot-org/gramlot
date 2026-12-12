"""Property editors use the same prepared systools grammar in Python and JavaScript."""

from gramlot import GramlotBuilder
from gramlot.collections.systools import mygramlot
from gramlot.collection import grammar_document


def test_property_editors_share_an_address_scope_without_sharing_their_mode():
    builder = GramlotBuilder(collections=[
        grammar_document(item.resource(item.grammar).read_bytes())
        for item in (*mygramlot.dependencies, mygramlot)
    ])
    pane = builder.root.div(datapath="draft")
    pane.multiValueEditor(storepath=".button", rowMode="attributes", fields="^.fields")
    pane.multiValueEditor(storepath=".style")
    attrs = builder.source.get_node("#0.#0")
    values = builder.source.get_node("#0.#1")
    assert attrs.node_tag == values.node_tag == "multiValueEditor"
    assert attrs.attr["storepath"] == ".button"
    assert attrs.attr["rowMode"] == "attributes"
    assert attrs.attr["fields"] == "^.fields"
    assert values.attr["storepath"] == ".style"


def test_tree_and_bag_editors_accept_the_same_selected_path():
    builder = GramlotBuilder(collections=[
        grammar_document(item.resource(item.grammar).read_bytes())
        for item in (*mygramlot.dependencies, mygramlot)
    ])
    pane = builder.root.div(datapath="inspector")
    pane.tree(storepath=".record", selectedPath="^.path")
    pane.bagNodeEditor(storepath=".record", selectedPath="^.path", fields="^.fields")
    pane.bagEditor(storepath=".record")
    tree, detail, editor = builder.source.get_node("#0").value.nodes
    assert tree.attr["selectedPath"] == detail.attr["selectedPath"] == "^.path"
    assert detail.node_tag == "bagNodeEditor" and detail.attr["fields"] == "^.fields"
    assert editor.node_tag == "bagEditor" and editor.attr["storepath"] == ".record"
