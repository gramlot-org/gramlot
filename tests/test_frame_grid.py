"""frameGrid composes the current frame and optional grid without a second runtime."""
import json
from pathlib import Path
from runpy import run_path

import pytest
from gramlot import GramlotBuilder

COLLECTIONS = [json.loads((Path(__file__).parents[1] / f'src/gramlot/collections/{name}.json').read_text())
               for name in ('layout', 'grid')]


def test_frame_grid_keeps_real_nodes_and_shared_frame_accessors():
    builder = GramlotBuilder(collections=COLLECTIONS)
    frame = builder.root.frameGrid(storepath='.rows', rowMode='attributes', datapath='orders', height='320px')
    assert frame.node_tag == 'framePane'
    assert frame.grid is frame.grid
    assert frame.grid.parent_node is frame.center
    assert frame.grid.attr['storepath'] == '.rows'
    assert frame.grid.attr['frameTarget'] is True
    assert 'storepath' not in frame.attr
    frame.grid.struct().column('name')
    frame.toolbar.menuline('orders:refresh')
    frame.bottom.menu(presentation='bar').menuline(group=True).span('Ready')
    wire = builder.to_tytx()
    assert 'frameGrid' not in wire
    assert 'framePane' in wire and 'orders:refresh' in wire


def test_the_presentation_variant_belongs_to_the_grid():
    frame = GramlotBuilder(collections=COLLECTIONS).root.frameGrid(
        storepath='.rows', rowMode='values', variant='^.variant')
    assert frame.grid.attr['variant'] == '^.variant'
    assert 'variant' not in frame.attr


def test_the_list_template_example_builds_its_source():
    root = Path(__file__).parents[1]
    collections = [json.loads((root / f'src/gramlot/collections/{name}.json').read_text())
                   for name in ('layout', 'grid', 'inputs', 'buttons')]
    page = run_path(str(root / 'docs/public/examples/grid/list_templates.py'))['Page']()
    builder = GramlotBuilder(page=page, collections=collections)
    page.main(builder.root)
    wire = builder.to_tytx()
    assert wire.count('cellTemplate') >= 2
    assert 'handle,avatar' in wire


def test_external_structure_and_nested_frames_have_independent_grids():
    b = GramlotBuilder(collections=COLLECTIONS)
    outer = b.root.framePane()
    one = outer.center.frameGrid(storepath='a', rowMode='values', structpath='columns')
    two = outer.center.frameGrid(storepath='b', rowMode='attributes', structpath='columns')
    assert one.grid is not two.grid
    assert one.grid.attr['structpath'] == 'columns'
    assert two.grid.attr['rowMode'] == 'attributes'


@pytest.mark.parametrize('collections', [[], COLLECTIONS[:1], COLLECTIONS[1:]])
def test_required_collections_are_explicit(collections):
    b = GramlotBuilder(collections=collections)
    with pytest.raises(ValueError, match='frameGrid requires'):
        b.root.frameGrid(storepath='rows', rowMode='values')
    assert len(b.source) == 0


def test_an_ordinary_frame_without_grid_does_not_gain_an_implicit_grid():
    b = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(AttributeError, match='no central grid'):
        _ = b.root.framePane().grid


@pytest.mark.parametrize('attrs', [dict(storepath=None, rowMode='values'),
                                   dict(storepath='rows', rowMode='invalid')])
def test_invalid_grid_parameters_do_not_leave_a_partial_frame(attrs):
    b = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(ValueError):
        b.root.frameGrid(**attrs)
    assert len(b.source) == 0


def test_search_on_composes_a_real_toolbar_and_keeps_store_binding_on_the_grid():
    b = GramlotBuilder(collections=COLLECTIONS)
    frame = b.root.frameGrid(storepath='.rows', rowMode='values', searchOn='Name:name,Count:qty')
    wire = b.to_tytx()
    assert 'searchBox' in wire and 'Name:name,Count:qty' in wire
    assert 'searchOn' not in frame.attr
    assert frame.grid.attr['storepath'] == '.rows'


def test_frame_grid_owns_one_toolbar_with_optional_search_and_shared_command_access():
    for search in (False, True):
        b = GramlotBuilder(collections=COLLECTIONS)
        frame = b.root.frameGrid(storepath='rows', rowMode='values', searchOn=search)
        bar = frame.toolbar
        bar.menuline(caption='Chart', icon='▥')
        assert frame.toolbar is bar
        assert len(frame.top.static_value) == 1
        assert bar.attr['class'] == 'gramlot-grid-toolbar'
        assert (bar.static_value.get_node('search') is not None) == search
    with pytest.raises(AttributeError, match='no toolbar'):
        _ = b.root.framePane().toolbar


def test_search_help_requires_explicit_opt_in():
    b = GramlotBuilder(collections=COLLECTIONS)
    for enabled in (False, True):
        frame = b.root.frameGrid(storepath='rows', rowMode='values', searchOn=True, searchHelp=enabled)
        search = list(frame.toolbar.static_value.get_node('search').static_value)[0]
        assert search.attr['searchHelp'] is enabled


def test_chart_uses_frame_data_scope_and_shared_window():
    charts = json.loads((Path(__file__).parents[1] / 'src/gramlot/collections/charts.json').read_text())
    b = GramlotBuilder(collections=[*COLLECTIONS, charts])
    frame = b.root.frameGrid(datapath='report', storepath='.rows', rowMode='values',
                            searchOn=True, chart='bar', chart_engine='plotly')
    chart = frame.toolbar.static_value.get_node('chart')
    # The toolbar tool is the grid:chart command; its definition names the shared icon.
    assert chart.attr['command'] == 'grid:chart'
    assert frame.grid.attr['nodeId']
    wire = b.to_tytx()
    assert '._chart' in wire and 'configDefaults' in wire and 'plotly' in wire
    assert 'chart_engine' not in wire
    assert frame.attr['datapath'] == 'report'


@pytest.mark.parametrize('options', [dict(chart=True), dict(chart=42, datapath='r'),
                                     dict(chart=False, chart_engine='echarts')])
def test_chart_invalid_options_leave_no_partial_source(options):
    b = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(ValueError):
        b.root.frameGrid(storepath='rows', rowMode='values', **options)
    assert len(b.source) == 0


def test_grid_parameters_route_to_the_grid_and_prefixes_force_the_target():
    b = GramlotBuilder(collections=COLLECTIONS)
    frame = b.root.frameGrid(storepath='.rows', rowMode='values', datapath='orders',
                             footer=True, rowHeaders=True, sortedBy='name:a',
                             grid_datapath='.inner', grid_height='80%', grid_class='compact',
                             frame_height='300px', frame_persist=True)
    grid = frame.grid
    assert {key: grid.attr[key] for key in ('footer', 'rowHeaders', 'sortedBy', 'datapath')} == {
        'footer': True, 'rowHeaders': True, 'sortedBy': 'name:a', 'datapath': '.inner'}
    assert grid.attr['height'] == '80%'
    assert grid.attr['class'] == 'compact'
    assert frame.attr['datapath'] == 'orders'
    assert frame.attr['persist'] is True
    assert frame.attr['height'] == '300px'
    assert not {'footer', 'rowHeaders', 'sortedBy'} & set(frame.attr)


def test_auto_height_routes_to_the_grid_and_max_height_to_the_frame():
    b = GramlotBuilder(collections=COLLECTIONS)
    frame = b.root.frameGrid(storepath='.rows', rowMode='attributes', datapath='lines',
                             autoHeight=True, max_height='20em')
    assert frame.grid.attr['autoHeight'] is True
    assert 'autoHeight' not in frame.attr
    assert frame.attr['max_height'] == '20em'
    assert 'max_height' not in frame.grid.attr


def test_frame_grid_routing_rejects_duplicates_and_composed_grid_names():
    b = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(ValueError, match="'footer' is given twice"):
        b.root.frameGrid(storepath='rows', rowMode='values', footer=True, grid_footer=False)
    with pytest.raises(ValueError, match="'height' is given twice"):
        b.root.frameGrid(storepath='rows', rowMode='values', height='1px', frame_height='2px')
    with pytest.raises(ValueError, match="'storepath' is given twice"):
        b.root.frameGrid(storepath='rows', rowMode='values', grid_storepath='other')
    with pytest.raises(ValueError, match="'structpath' is given twice"):
        b.root.frameGrid(storepath='rows', rowMode='values', structpath='a', grid_structpath='b')
    for key in ('grid_node_label', 'grid_frameTarget', 'grid_nodeId'):
        with pytest.raises(ValueError, match=f"'{key}' is composed by frameGrid"):
            b.root.frameGrid(storepath='rows', rowMode='values', **{key: 'x'})


TOOL_COLLECTIONS = [json.loads((Path(__file__).parents[1] / f'src/gramlot/collections/{name}.json').read_text())
                    for name in ('inputs', 'layout', 'grid')]


def test_toolbar_tools_are_command_menulines_of_the_grid_namespace():
    b = GramlotBuilder(collections=TOOL_COLLECTIONS)
    frame = b.root.frameGrid(storepath='.rows', rowMode='values', datapath='orders', export=True, printRows=True,
                             advancedTools=True, addrow=True, addrow_defaults={'quantity': 1}, gridsemaphore=True)
    bar = frame.top.value.get_node('bar').value
    assert [(node.label, node.attr.get('command')) for node in bar.nodes] == [
        ('addrow', 'grid:addrow'), ('export', 'grid:export'), ('printRows', 'grid:printRows'),
        ('advancedTools', None), ('semaphore', None)]
    assert bar.get_node('addrow').attr['parameters'] == {'defaults': {'quantity': 1}}
    assert bar.get_node('export').attr['parameters'] == {'formats': ['csv', 'json', 'tytx', 'xml', 'xlsx']}
    menu = bar.get_node('advancedTools').value.nodes[0].value
    assert [node.attr.get('command') for node in menu.nodes] == ['grid:lineNumbers', 'grid:export', 'grid:printRows']
    restricted = b.root.frameGrid(storepath='rows', rowMode='values', export='csv,json')
    assert restricted.top.value.get_node('bar').value.get_node('export').attr['parameters'] == {'formats': ['csv', 'json']}
    assert bar.get_node('semaphore').value.nodes[0].node_tag == 'editingStatus'
    assert frame.attr['form'] is True


@pytest.mark.parametrize('attrs, message', [
    ({'export': 'csv,yes'}, "export format 'yes' is not one of"),
    ({'export': 1}, 'export requires a boolean or a list of formats'),
    ({'addrow_defaults': {'a': 1}}, 'addrow_defaults requires addrow'),
    ({'gridsemaphore': True}, 'gridsemaphore frameGrid requires its own datapath'),
])
def test_toolbar_tool_switches_are_checked_during_authoring(attrs, message):
    with pytest.raises(ValueError, match=message):
        GramlotBuilder(collections=TOOL_COLLECTIONS).root.frameGrid(storepath='rows', rowMode='values', **attrs)


def test_selection_parameters_are_grid_parameters_routed_by_frame_grid():
    b = GramlotBuilder(collections=TOOL_COLLECTIONS)
    frame = b.root.frameGrid(storepath='.rows', rowMode='values', datapath='orders', selectionMode='single',
                             selectedPkeys='^.pkeys', selected_kind='^.kinds', grid_selected_name='^.names', duprow=True, delrow=True)
    assert {key: frame.grid.attr[key] for key in ('selectionMode', 'selectedId', 'selectedPkeys', 'selected_kind')} == {
        'selectionMode': 'single', 'selectedId': '^.selectedId', 'selectedPkeys': '^.pkeys', 'selected_kind': '^.kinds'}
    assert frame.grid.attr['selected_name'] == '^.names'
    assert 'selected_kind' not in frame.attr, 'the declared selected_<field> family routes to the grid'
    bar = frame.top.value.get_node('bar').value
    assert [node.attr.get('command') for node in bar.nodes] == ['grid:duprow', 'grid:delrow']
    plain = b.root.frameGrid(storepath='rows', rowMode='values')
    assert 'selectedId' not in plain.grid.attr, 'the .selectedId default needs the frame datapath'
    with pytest.raises(ValueError, match='duprow requires a boolean'):
        b.root.frameGrid(storepath='rows', rowMode='values', duprow='yes')


def test_row_delete_mode_and_overrides():
    b = GramlotBuilder(collections=TOOL_COLLECTIONS)
    frame = b.root.frameGrid(storepath='rows', rowMode='values', addrow=True,
                             addrow_label='New plan', delrow='row', delrow_label='Delete plan')
    bar = frame.top.value.get_node('bar').value
    assert bar.get_node('addrow').attr['caption'] == 'New plan'
    assert bar.get_node('delrow') is None
    assert frame.grid.attr['delrow'] == 'row'
    assert frame.grid.attr['delrow_label'] == 'Delete plan'
    with pytest.raises(ValueError, match='delrow requires'):
        b.root.frameGrid(storepath='rows', rowMode='values', delrow='each')


def test_grid_slots_with_presets_and_page_command():
    from gramlot import Page

    class Owner(Page):
        def slot_note(self, bar):
            bar.menuline(caption="Note", node_label="note")

    builder = GramlotBuilder(page=Owner(), collections=COLLECTIONS)
    frame = builder.root.frameGrid(storepath=".rows", rowMode="values", datapath="orders",
                                   toolbar="note,addrow,duprow,delrow,*,searchOn",
                                   addrow_defaults=[("Standard", {"qty": 1}), ("Bulk", {"qty": 10})])
    bar = frame.toolbar.value
    assert [n.label for n in bar.nodes if n.node_tag == "menuline"] == ["note", "addrow", "duprow", "delrow", "search"]
    root = bar.get_node("addrow")
    assert not root.attr.get("command")
    lines = root.value.nodes[0].value.nodes
    assert [(n.attr["caption"], n.attr["command"], n.attr["parameters"]["defaults"]) for n in lines] == [
        ("Standard", "grid:addrow", {"qty": 1}), ("Bulk", "grid:addrow", {"qty": 10})]
    assert bar.get_node("search").value.nodes[0].attr["searchOn"] is True


@pytest.mark.parametrize("bad", [[], [("Missing",)], [(" ", {})], [["Wrong", 3]], "x"])
def test_grid_preset_validation_before_mount(bad):
    builder = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(ValueError, match="addrow_defaults"):
        builder.root.frameGrid(storepath="rows", rowMode="values", toolbar="addrow", addrow_defaults=bad)
    assert not builder.root.nodes


def test_grid_slots_require_a_central_grid_and_unambiguous_commands():
    from gramlot import Page
    b = GramlotBuilder(page=Page(), collections=COLLECTIONS)
    with pytest.raises(ValueError, match="requires a Grid toolbar"):
        b.root.framePane().top.menu(presentation="bar", slots="addrow")
    with pytest.raises(ValueError, match="Duplicate"):
        b.root.frameGrid(storepath="rows", rowMode="values", toolbar="addrow,*,addrow")
    with pytest.raises(ValueError, match="row deletion"):
        b.root.frameGrid(storepath="rows", rowMode="values", toolbar="delrow", delrow="row")


@pytest.mark.parametrize('options', [dict(configurable=True), dict(toolbar='*,configurable')])
def test_configurable_toolbar_switch_and_slot(options):
    from gramlot import Page
    for page in (None, Page()):
        b = GramlotBuilder(page=page, collections=COLLECTIONS)
        frame = b.root.frameGrid(storepath='.rows', rowMode='values', **options)
        frame.grid.struct().column('name')
        item = frame.top.value.get_node('bar').value.get_node('configurable')
        assert item.attr['command'] == 'grid:configurable'
        assert item.attr['labelPosition'] == 'tooltip'
        assert 'grid:configurable' in b.to_tytx()
        assert 'configurable' not in frame.attr


def test_configurable_requires_boolean():
    b = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(ValueError, match='configurable'):
        b.root.frameGrid(storepath='.rows', rowMode='values', configurable='yes')


def test_grid_save_slot_targets_the_grid_rpc():
    b = GramlotBuilder(collections=COLLECTIONS)
    frame = b.root.frameGrid(storepath='rows', rowMode='attributes', toolbar='saveChangedRows',
                            saveMethod='saveLines')
    assert frame.grid.attr['saveMethod'] == 'saveLines'
    assert frame.toolbar.value.get_node('saveChangedRows').attr['command'] == 'grid:saveChangedRows'
    assert 'grid:saveChangedRows' in b.to_tytx()


def test_complete_and_quick_configurators_are_independent_slots():
    b = GramlotBuilder(collections=COLLECTIONS)
    frame = b.root.frameGrid(storepath='rows', rowMode='attributes', toolbar='configuratorPalette,configurable')
    assert frame.toolbar.value.get_node('configurable').attr['command'] == 'grid:configurable'
    menu = frame.toolbar.value.get_node('configuratorPalette').value.get_nodes()[0].value
    assert [n.attr['parameters']['action'] for n in menu.get_nodes()] == ['edit', 'save', 'load', 'delete']


def test_table_fields_tree_is_separate_from_view():
    tree = json.loads((Path(__file__).parents[1] / 'src/gramlot/collections/tree.json').read_text())
    inputs = json.loads((Path(__file__).parents[1] / 'src/gramlot/collections/inputs.json').read_text())
    from gramlot import Page

    class ModelPage(Page):
        def fieldsTree(self, parent, *, table, datapath, tree_attributes):
            assert table == 'shop.order'
            assert tree_attributes['onDrag'] == 'gridFields.field'
            return parent.div(datapath=datapath).tree(storepath='.store', **tree_attributes)

    b = GramlotBuilder(page=ModelPage(), collections=[*COLLECTIONS, tree, inputs])
    tags = set()
    for name in ('orders', 'returns'):
        frame = b.root.frameGrid(datapath=name, storepath='.rows', rowMode='attributes',
                                 table='shop.order', configurable=True, groupable=True, structpath='.view')
        assert frame.toolbar.value.get_node('groupable').attr['icon'] == 'panel-left'
        assert frame.left.attr['hidden'] == '^._groups.open:=!{}'
        assert 'selection_groups' in b.to_tytx()
        tags.add(frame.grid.attr['dragTags'])
        assert frame.grid.attr['onDrop'] == 'gridFields.place'
        assert frame.grid.attr['dropTags'] == frame.grid.attr['dragTags']
        assert frame.toolbar.value.get_node('configurable').attr['icon'] == 'panel-right'
        assert frame.toolbar.value.get_node('configurable').attr['labelPosition'] == 'tooltip'
    assert len(tags) == 2
    assert 'fieldsTree.shop.order' not in b.to_tytx()


def test_groupable_requires_the_table_and_frame_context_before_insertion():
    b = GramlotBuilder(collections=COLLECTIONS)
    for options in (dict(table="shop.order"), dict(datapath="orders")):
        with pytest.raises(ValueError, match="table and datapath"):
            b.root.frameGrid(storepath=".rows", rowMode="attributes", groupable=True, **options)
    assert not b.source.get_nodes()


def test_picker_slot_routes_the_catalog_to_one_target():
    builder = GramlotBuilder(collections=COLLECTIONS)
    frame = builder.root.frameGrid(storepath=".lines", rowMode="values", picker="product_id",
        toolbar="picker,addrow,*,searchOn", picker_storepath=".products", picker_identifier="id",
        picker_columns="code,description", picker_searchOn="code,description", picker_nodup=False,
        picker_mapping={"code": "sku"}, picker_defaults={"quantity": 1})
    line = frame.toolbar.value.get_node("picker")
    assert line.attr["command"] == "grid:picker"
    assert line.attr["parameters"] == dict(target="product_id", storepath=".products", identifier="id",
        columns="code,description", searchOn="code,description", nodup=False,
        mapping={"code": "sku"}, defaults={"quantity": 1})
    assert frame.grid.attr["onDrop"] == "gridPicker.drop"
    assert frame.grid.attr["dropTypes"] == "picker"
    assert "picker" not in frame.attr
    builder.to_tytx()


@pytest.mark.parametrize("options", [dict(toolbar="picker"), dict(picker="product_id"),
    dict(picker_nodup=True), dict(picker="id", picker_identifier="id", picker_storepath=".catalog",
                                 picker_columns="name", picker_nodup="false")])
def test_picker_rejects_incomplete_declarations(options):
    builder = GramlotBuilder(collections=COLLECTIONS)
    with pytest.raises(ValueError, match="picker"):
        builder.root.frameGrid(storepath=".rows", rowMode="attributes", **options)
