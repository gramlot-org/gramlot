"""Exercise the published Python example against the packaged layout grammar."""
import json
import re
from importlib.resources import files
from pathlib import Path

from gramlot import GramlotBuilder


def test_home_example():
    appendix = Path(__file__).parents[1] / "docs/public/465-widget-examples.md"
    examples = re.findall(r"```python\n(.*?)\n```", appendix.read_text(), re.DOTALL)
    code, = [example for example in examples if "root.welcomePane(" in example]
    grammar = files("gramlot").joinpath("collections/layout.json")
    builder = GramlotBuilder(collections=[json.loads(grammar.read_text())])
    exec(code, {"root": builder.root, "artwork": "home.svg"})
    home = builder.source.get_node("#0")
    assert home.node_tag == "welcomePane"
    assert home.attr["datapath"] == "home"
    intro, actions = [child for child in home.value.nodes if child.node_tag == "contentPane"]
    assert intro.value.get_node("#0").attr["src"] == "home.svg"
    navigation = actions.value.get_node("#1")
    assert navigation.node_tag == "navigationList"
    assert navigation.attr["storepath"] == ".recent"
    assert navigation.attr["selectedPath"] == "^.active"
