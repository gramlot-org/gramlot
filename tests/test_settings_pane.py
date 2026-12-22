"""Frame-owned settings: application hooks can add sections only during composition."""
import json
from importlib.resources import files

import pytest
from genro_bag import Bag
from genro_tytx import to_tytx
from gramlot import GramlotBuilder, IndexPage, MultiFramePage, OptionsPane, SettingsPane


class Plain(IndexPage):
    navigation = Bag()


class Frames(MultiFramePage):
    menubar = "*,settings"


class Custom(Frames):
    def settings(self, options):
        self.editor = options
        options.section("network", "Network").p("Network preferences")
        options.section("network.proxy", "Proxy", tools=self.proxy_tools).textbox(value="^.proxy")

    def proxy_tools(self, bar):
        bar.menuline(caption="Clear proxy", action="this.SET('.proxy', '')")


def build(page):
    builder = GramlotBuilder(page=page, collections=[
        json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
        for name in ("layout", "tree", "inputs", "buttons")])
    page.main(builder.root)
    return builder.source


def nodes(source):
    for node in source.nodes:
        yield node
        if isinstance(node.value, Bag):
            yield from nodes(node.value)


@pytest.mark.parametrize("page,prefix", [
    (Plain, []), (Frames, ["tabs"]), (Custom, ["network", "network.proxy", "tabs"]),
])
def test_one_settings_pane(page, prefix):
    paths = prefix + ["appearance.theme", "appearance.style", "appearance.widgets"]
    app = page()
    rows = [node.attr for node in nodes(build(app))]
    assert [row["pageName"] for row in rows if "pageName" in row] == paths
    assert [row["value"] for row in rows if row.get("destination_path") == ".selectedPath"] == paths[:1]
    assert sum(row.get("destination_path") == ".sections" for row in rows) == 1
    fields = ["^.theme", "^.brightness", "^.tint", "^.focusRing"]
    assert [row["value"] for row in rows if row.get("value") in fields] == fields
    for name in ("theme", "density", "widget-position"):
        assert sum(row.get("id") == f"{app.shell_id}-{name}" for row in rows) == 1
    if page is Custom:
        assert isinstance(app.editor, SettingsPane) and isinstance(app.editor, OptionsPane)
        with pytest.raises(ValueError, match="settings hook"):
            app.editor.section("more", "More")


@pytest.mark.parametrize("path,title", [("appearance", "Mine"), ("appearance.more", "More"),
                                        ("other", "Appearance"), ("tabs", "Tabs")])
def test_reserved(path, title):
    class Invalid(Frames):
        def settings(self, options):
            options.section(path, title)
    with pytest.raises(ValueError, match="Appearance|Duplicate"):
        build(Invalid())


if __name__ == "__main__":
    print(json.dumps([to_tytx(build(page())) for page in (Plain, Custom)]))
