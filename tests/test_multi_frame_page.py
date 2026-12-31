"""MultiFramePage: the bar of icons, one panel for each frame, the settings and the files of the class."""
import asyncio
import hashlib
import json
import re
from importlib.resources import files

import pytest
from gramlot import GramlotBuilder, MultiFramePage
from gramlot.server import GramlotFileServer

PAGE = '''from gramlot import MultiFramePage
class Page(MultiFramePage):
    def menubar(self, bar):
        self.openframe(bar, caption="One", icon="play", url="/one/")
        self.openframe(bar, caption="Two", icon="home", url="/two/", tip="Second")
        bar.spacer(flex=1)
        self.opensettings(bar)
'''


class Frames(MultiFramePage):
    def menubar(self, bar):
        self.openframe(bar, caption="One", icon="play", url="/one/")
        self.openframe(bar, caption="Two", icon="home", url="/two/", tip="Second")
        bar.spacer(flex=1)
        self.opensettings(bar)


def built(page):
    collections = [json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
                   for name in ("layout", "tree", "inputs", "buttons")]
    builder = GramlotBuilder(collections=collections, page=page)
    page.main(builder.source)
    return builder


def nodes(bag, found=None):
    """Every node below ``bag``, the nodes of the inner Bags included."""
    found = [] if found is None else found
    for node in bag.nodes:
        found.append(node)
        if hasattr(node.value, "nodes"):
            nodes(node.value, found)
    return found


def by_id(builder):
    return {node.attr["id"]: node for node in nodes(builder.source) if node.attr.get("id")}


def start_values(every):
    """The values that the page gives to its Data at start, by path."""
    return {node.attr["destination_path"]: node.attr.get("value") for node in every if node.attr.get("destination_path")}


def test_declared_menubar_builds_the_same_frames_and_settings_as_the_method():
    class Declared(MultiFramePage):
        menubar = "one,two,*,settings"

        def slot_one(self, bar):
            self.openframe(bar, caption="One", icon="play", url="/one/")

        def slot_two(self, bar):
            self.openframe(bar, caption="Two", icon="home", url="/two/", tip="Second")

    assert built(Declared()).to_tytx() == built(Frames()).to_tytx()


def test_settings_only_and_unknown_menu_slot():
    class SettingsOnly(MultiFramePage):
        menubar = "*,settings"

    page = SettingsOnly()
    ids = by_id(built(page))
    assert page.frames == []
    assert ids["multiframe-settings-button"].attr["action"] == "gramlot.frameManager.toggleSettings"

    class Unknown(MultiFramePage):
        menubar = "unknown"

    with pytest.raises(AttributeError, match="slot_unknown"):
        built(Unknown())


def test_openframe_adds_one_icon_and_one_panel_for_each_frame():
    page = Frames()
    ids = by_id(built(page))
    assert page.frames == [{"code": "frame_0", "caption": "One", "url": "/one/"},
                           {"code": "frame_1", "caption": "Two", "url": "/two/"}]
    one, two = ids["multiframe-frame_0"], ids["multiframe-frame_1"]
    assert one.attr["action"] == two.attr["action"] == "gramlot.frameManager.open"
    assert (one.attr["caption"], one.attr["icon"], one.attr["checked"]) == ("One", "play", "^.selected.frame_0")
    assert one.attr["parameters"] == {"frame": "frame_0"}
    # The other keywords of openframe are attributes of the menuline.
    assert two.attr["tip"] == "Second"
    # The iframe has no page at start: the browser sets it at the first show of the panel.
    assert ids["multiframe-frame_0-iframe"].attr["src"] == "^.opened.frame_0"
    assert ids["multiframe-frame_1-iframe"].attr["src"] == "^.opened.frame_1"
    # The page of each frame receives the settings of this page in its own ``_gramlot.settings``.
    assert ids["multiframe-frame_0-iframe"].attr["copy_paths"] == "_gramlot.settings"


def test_start_values_settings_and_controllers():
    builder = built(Frames())
    every = nodes(builder.source)
    values = start_values(every)
    assert values[".active"] == "frame_0"
    assert values[".showTabs"] is True
    assert values[".settingsOpen"] is False
    assert dict(values[".urls"].items()) == {"frame_0": "/one/", "frame_1": "/two/"}
    ids = by_id(builder)
    assert ids["multiframe-settings-button"].attr["action"] == "gramlot.frameManager.toggleSettings"
    # The fields of FramePage, then the field of the tabs.
    for name in ("baseTheme", "density", "palette", "labelPosition", "showTabs"):
        assert f"multiframe-{name}" in ids
    assert ids["multiframe-theme"].attr["value"] == "^.theme"
    assert ids["multiframe-theme"].attr["values"] == "auto:System,light:Light,dark:Dark"
    pad = ids["multiframe-density"].attr
    assert (pad["min"], pad["max"], pad["step"], pad["curve"]) == (-50, 50, 0.1, "quadratic")
    assert ids["multiframe-density"].node_tag == "slider2d"
    assert ids["multiframe-density"].attr["point"] == "^.spacing"
    assert ids["multiframe-showTabs"].attr["value"] == "^.showTabs"
    panels = [node for node in every if node.attr.get("pageName")]
    assert [p.attr["pageName"] for p in panels] == ["frame_0", "frame_1", "tabs", "appearance.theme", "appearance.style", "appearance.widgets"]
    panels = panels[:2]
    assert [(panel.attr["pageName"], panel.attr["title"], panel.attr["detachable"]) for panel in panels] == [
        ("frame_0", "One", True), ("frame_1", "Two", True)]
    funcs = {node.attr["func"] for node in every if node.attr.get("func")}
    assert funcs == {"gramlot.frameManager.mount", "gramlot.frameManager.frameSelected",
                     "gramlot.frameManager.framesClass", "gramlot_index.indexWidgetStep",
                     "gramlot_index.indexWidgetStepLabel", "gramlot_index.indexSetWidgetStep"}


def test_show_tabs_of_the_class_is_the_start_value():
    class Hidden(Frames):
        show_tabs = False
    assert start_values(nodes(built(Hidden()).source))[".showTabs"] is False


def test_a_page_without_menubar_and_a_frame_without_url_are_errors():
    with pytest.raises(NotImplementedError, match="defines menubar"):
        built(MultiFramePage())

    class NoUrl(MultiFramePage):
        def menubar(self, bar):
            self.openframe(bar, caption="One")
    with pytest.raises(ValueError, match="needs the url"):
        built(NoUrl())


def test_the_files_of_the_class_are_beside_it_and_the_server_serves_them(tmp_path):
    (tmp_path / "index.py").write_text(PAGE)
    server = GramlotFileServer(tmp_path)
    html = asyncio.run(server.open_page("/")).html
    resources = json.loads(re.search(r'"resources":(\{.*?\})\}\)', html).group(1))
    folder = "/gramlot/requires/gramlot.page.multi_frame_page"
    version = hashlib.sha256(files("gramlot.page").joinpath("multi_frame_page.js").read_bytes()).hexdigest()[:16]
    assert resources["js"] == [{"url": f"{folder}/multi_frame_page.js?v={version}", "group": "multi_frame_page"}]
    assert resources["css"][-1] == f"{folder}/multi_frame_page.css"
    beside = files("gramlot.page")
    for suffix in ("js", "css"):
        served = server.companion_file(f"{folder}/multi_frame_page.{suffix}")
        assert served.read_text() == beside.joinpath(f"multi_frame_page.{suffix}").read_text()


def test_app_switcher_catalog():
    from genro_bag import Bag
    from gramlot import AppSwitcher

    class Launcher(AppSwitcher):
        def apps(self):
            return catalog

    catalog = Bag()
    assert start_values(nodes(built(Launcher()).source))[".active"] is None
    catalog.set_item("ide", None, title="IDE", icon="code", description="Edit", url="/ide/")
    launcher = Launcher()
    assert start_values(nodes(built(launcher).source))[".active"] == "ide"
    launcher.home = lambda pane: pane.welcomePane()
    builder = built(launcher)
    values = start_values(nodes(builder.source))
    assert values[".active"] == "home"
    assert values[".urls"].keys() == ["ide"]
    iframe = by_id(builder)["multiframe-ide-iframe"]
    assert iframe.attr["src"] == "^.opened.ide"
    assert "copy_paths" not in iframe.attr
    catalog.set_item("home", None, title="Home", url="/")
    with pytest.raises(ValueError, match="key"):
        built(launcher)
