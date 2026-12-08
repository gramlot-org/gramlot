"""Property editors use the same prepared inputs grammar in Python and JavaScript."""
import json

from gramlot import GramlotBuilder
from gramlot.collections.inputs import mygramlot


def test_property_editors_share_an_address_scope_without_sharing_their_mode():
    builder = GramlotBuilder(collections=[
        json.loads(item.resource(item.grammar).read_text())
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
