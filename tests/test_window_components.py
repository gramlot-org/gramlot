from gramlot import GramlotBuilder
import json
from importlib.resources import files


def test_python_window_frame_and_native_dialog_are_distinct():
    b = GramlotBuilder(collections=[json.loads(files('gramlot').joinpath('collections/layout.json').read_text())])
    window = b.root.dialog(title="Modal", open="^open", width="400px", maximizable=True, maximized="^maximized")
    assert window.frame is window.frame
    assert window.frame.top is window.frame.top
    assert window.frame.node_tag == "framePane"
    assert len(window.static_value) == 1
    assert b.root.html_dialog().node_tag == "html_dialog"
    floating = b.root.floatingPane(open="^floating", maximizable=True, maximized="^float_maximized")
    floating.frame.center.div("Tools")
    assert floating.node_tag == "floatingPane"


def test_python_floating_pane_accepts_titlebar_like_javascript():
    b = GramlotBuilder(collections=[json.loads(files('gramlot').joinpath('collections/layout.json').read_text())])
    floating = b.root.floatingPane(open=True, docked="^docked", titlebar=False)
    floating.frame.top.div("Name")
    assert floating.attr["titlebar"] is False


def test_dialog_sizing_is_preserved_in_python_source():
    layout = json.loads(files('gramlot').joinpath('collections/layout.json').read_text())
    b = GramlotBuilder(collections=[layout])
    dialog = b.root.dialog(autoSize=True, windowRatio=0.75, resizable=True)
    dialog.frame.center.div('Content')
    assert dialog.attr['autoSize'] is True
    assert dialog.attr['windowRatio'] == 0.75
    child = b.root.dialog(autoSize="height", width="360px", parentRatio="^ratio")
    assert child.attr['autoSize'] == 'height'
    assert child.attr['parentRatio'] == '^ratio'


def test_floating_constraint_uses_the_existing_source_reference_or_node_id():
    layout = json.loads(files('gramlot').joinpath('collections/layout.json').read_text())
    b = GramlotBuilder(collections=[layout])
    area = b.root.div(nodeId='tools')
    local = b.root.floatingPane(constrainTo=area, movable=False, parentRatio=0.6)
    assert local.attr['constrainTo'] is area
    b.to_tytx()
    assert local.attr['constrainTo'] == {'$gramlotRef': area.attr['__ref'], 'kind': 'node'}
    assert local.attr['movable'] is False
    assert local.attr['parentRatio'] == 0.6
    named = area.floatingPane(constrainTo='tools', autoSize=True, windowRatio=0.8)
    assert named.attr['constrainTo'] == 'tools'
    assert named.attr['autoSize'] is True
    assert named.attr['windowRatio'] == 0.8
