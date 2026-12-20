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


if __name__ == "__main__":
    b = builder()
    if "shell" in sys.argv:
        Page().main(b.root)
    else:
        for name in ("one", "two"):
            Page.editors(OptionsPane(b.root, datapath=name, title=name, height="340px"))
    print(to_tytx(b.source))
