"""Python authoring of navigationList and the two documented examples."""
import json
from importlib.resources import files
from pathlib import Path
from runpy import run_path

import pytest
from genro_tytx import to_tytx
from gramlot import GramlotBuilder

ROOT = Path(__file__).parents[1]
EXAMPLES = ROOT / "docs/public/examples/navigation"


def build(name):
    page_class = run_path(str(EXAMPLES / name))["Page"]
    builder = GramlotBuilder(page=page_class(), collections=[
        json.loads(files("gramlot").joinpath(f"collections/{collection}.json").read_text())
        for collection in ("layout", "inputs")])
    page_class().main(builder.root)
    return page_class(), builder


def navigation_list(builder):
    node, = (node for node in builder.source.get_node("#0").value.nodes if node.node_tag == "navigationList")
    return node


def test_the_tool_launcher_runs_an_action():
    page, builder = build("tool_launcher.py")
    node = navigation_list(builder)
    assert node.attr["storepath"] == ".tools"
    assert "item.getAttr('title')" in node.attr["action"]
    assert [item.label for item in page.tools().nodes] == ["editor", "data", "icons"]
    assert "Data browser" in to_tytx(builder.source)


def test_the_settings_chooser_selects_one_panel_for_each_key():
    page, builder = build("settings_chooser.py")
    node = navigation_list(builder)
    assert node.attr["selectedPath"] == "^.section"
    stack, = (item for item in builder.source.get_node("#0").value.nodes if item.node_tag == "stackContainer")
    assert [panel.attr["pageName"] for panel in stack.value.nodes] == [item.label for item in page.sections().nodes]


def test_storepath_is_required():
    with pytest.raises((TypeError, ValueError), match="storepath"):
        GramlotBuilder().root.navigationList(action="open")


@pytest.mark.parametrize("name", ["tool_launcher.py", "settings_chooser.py"])
def test_the_guide_shows_the_complete_example(name):
    code = (EXAMPLES / name).read_text().strip()
    assert code in (ROOT / "docs/public/350-menus-toolbars-and-windows.md").read_text()
