"""OptionsPane contract and Python-authored browser fixture."""
import json
import sys
from importlib.resources import files
from pathlib import Path
from runpy import run_path

import pytest
from genro_tytx import to_tytx
from gramlot import GramlotBuilder, OptionsPane

Page = run_path(str(Path(__file__).parents[1] / "docs/public/examples/toolbars/options_pane.py"))["Page"]


def builder():
    return GramlotBuilder(page=Page(), collections=[
        json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
        for name in ("layout", "tree", "inputs", "buttons")])


def test_documented_page():
    b = builder()
    Page().main(b.root)
    wire = to_tytx(b.source)
    for token in ("connections.proxy", "appearance", "settingsOpen", "focusRing"):
        assert token in wire


def test_paths():
    b = builder()
    options = OptionsPane(b.root, datapath="one", title="Settings")
    options.section("general", "General")
    for path in ("missing.child", "general", "a..b", "#0", ".root"):
        with pytest.raises(ValueError):
            options.section(path, "Invalid")


def test_toolbar_contract():
    root = builder().root
    with pytest.raises(TypeError, match="boolean"):
        OptionsPane(root, datapath="one", title="Settings", toolbar="false")
    options = OptionsPane(root, datapath="one", title="Settings", toolbar=False)
    with pytest.raises(ValueError, match="toolbar"):
        options.section("general", "General", tools=lambda bar: bar.spacer(flex=1))


if __name__ == "__main__":
    b = builder()
    if "shell" in sys.argv:
        Page().main(b.root)
    else:
        for name in ("one", "two"):
            Page().settings(OptionsPane(b.root, datapath=name, title=name, height="340px",
                                        toolbar="toolbar" in sys.argv))
    print(to_tytx(b.source))
