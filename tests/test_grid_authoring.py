"""Public Python grammar contracts for the bounded, read-only Bag grid."""
import json
from pathlib import Path

import pytest
from gramlot import GramlotBuilder

COLLECTION = json.loads((Path(__file__).parents[1] / "src/gramlot/collections/grid.json").read_text())


def builder():
    return GramlotBuilder(collections=[COLLECTION])


def test_nested_struct_and_groups_have_explicit_field_identity():
    b = builder()
    g = b.root.grid(storepath="rows", rowMode="attributes")
    s = g.struct()
    s.column("code", name="Code")
    group = s.colgroup("amounts", name="Amounts")
    group.column("price", dtype="N", format="0.00")
    assert group.attr["code"] == "amounts"
    assert "price" in b.to_tytx()
    assert b.data.get_node("rows") is None


def test_external_structure_requires_no_builder_content():
    b = builder()
    grid = b.root.grid(storepath="rows", structpath="columns", rowMode="values")
    assert grid.attr["structpath"] == "columns"


@pytest.mark.parametrize("attrs", [{"storepath": "rows"}, {"rowMode": "values"},
                                  {"storepath": "rows", "rowMode": "auto"}])
def test_row_representation_and_data_path_are_explicit(attrs):
    with pytest.raises((TypeError, ValueError)):
        builder().root.grid(**attrs)


def test_formula_and_totals_are_declared_as_in_javascript():
    g = builder().root.grid(storepath="rows", rowMode="values", footer="Total")
    s = g.struct()
    total = s.column("total", formula="quantity * price * rate", formula_rate="^.rate",
                     calculated=True, totalize=True, footer_format="#,##0.00")
    s.column("position", formula="#", hidden=True)
    s.column("share", formula="%=total", totalize=".summary.share", footer_value="%")
    assert g.attr["footer"] == "Total"
    assert total.attr["formula_rate"] == "^.rate"
    assert total.attr["calculated"] is True


@pytest.mark.parametrize("attrs", [{"sum": True}, {"formula-rate": 1}, {"formulas_rate": 1}, {"formula_": 1}])
def test_column_rejects_unknown_attributes(attrs):
    s = builder().root.grid(storepath="rows", rowMode="values").struct()
    assert s.column("total", formula="a * rate", formula_rate=2).attr["formula_rate"] == 2
    with pytest.raises((TypeError, ValueError), match="unknown attribute"):
        s.column("other", formula="a * rate", **attrs)


@pytest.mark.parametrize("attrs", [{"calculated": "yes"}, {"hidden": 1}, {"totalize": 3}, {"footer_format": 2}])
def test_formula_options_are_checked_during_authoring(attrs):
    s = builder().root.grid(storepath="rows", rowMode="values").struct()
    with pytest.raises((TypeError, ValueError)):
        s.column("total", formula="quantity * price", **attrs)


@pytest.mark.parametrize("attrs", [{"dtype": "UNKNOWN"}, {"align": "left"}, {"width": "wide"}])
def test_column_options_are_checked_during_authoring(attrs):
    s = builder().root.grid(storepath="rows", rowMode="values").struct()
    with pytest.raises((TypeError, ValueError)):
        s.column("code", **attrs)


def test_legacy_style_names_remain_explicit_in_source():
    group = builder().root.grid(storepath="rows", rowMode="attributes").struct().colgroup(
        "delivery", background="var(--gramlot-success)", color="var(--gramlot-success-background)")
    column = group.column("notes", white_space="pre-wrap")
    assert column.attr["white_space"] == "pre-wrap"
    assert group.attr["background"] == "var(--gramlot-success)"
    with pytest.raises((TypeError, ValueError)):
        group.column("bad", white_space="unknown")


def test_local_editors_use_boolean_or_dictionary_options():
    s = builder().root.grid(storepath='rows', rowMode='values').struct()
    assert s.column('name', edit=True).attr['edit'] is True
    assert s.column('totalize', dtype='B', edit=True, editDisabled='^#ROW.locked').attr['editDisabled'] == '^#ROW.locked'
    assert s.column('fixed', edit=True, editDisabled=True).attr['editDisabled'] is True
    assert s.column('amount', dtype='L', edit=dict(validate_min=0)).attr['edit'] == {'validate_min': 0}
    with pytest.raises((TypeError, ValueError)):
        s.column('bad', edit='yes')


@pytest.mark.parametrize("height", ["96px", "6rem", "4.5em"])
def test_column_max_height_is_a_shared_struct_option(height):
    column = builder().root.grid(storepath="rows", rowMode="values").struct().column(
        "notes", white_space="pre-wrap", max_height=height, edit={"tag": "textBoxArea"})
    assert column.attr["max_height"] == height


@pytest.mark.parametrize("height", ["-1px", "50%", "auto", "calc(2rem)", 96])
def test_column_max_height_rejects_unsupported_lengths(height):
    with pytest.raises((TypeError, ValueError)):
        builder().root.grid(storepath="rows", rowMode="values").struct().column("notes", max_height=height)


def test_selection_mode_and_publication_paths_are_declared():
    g = builder().root.grid(storepath="rows", rowMode="values", selectionMode="multi", selectedId="^.id",
                            selectedIndex="^.index", selectedPkeys="^.pkeys", selectedNodes="^.nodes")
    assert g.attr["selectionMode"] == "multi"
    assert g.attr["selectedNodes"] == "^.nodes"


def test_grid_header_text_qualifications_preserve_field_and_group_ids():
    b = builder()
    for tag, expected in [('column', ['name', 'title']), ('colgroup', ['name'])]:
        params = b._get_schema_info(tag)['attributes']['parameters']
        marked = [p for p in params if {'kind': 'value', 'value': 'intl_str'}
                  in p['annotation'].get('metadata', [])]
        assert [p['name'] for p in marked] == expected
        assert all(p['annotation']['base'] == {'kind': 'dtype', 'dtype': 'T'} for p in marked)
    struct = b.root.grid(storepath='rows', rowMode='values').struct()
    group = struct.colgroup('amounts', name='Amounts')
    column = group.column('price', name='Price', title='Unit price')
    assert (group.attr['code'], group.attr['name']) == ('amounts', 'Amounts')
    assert (column.attr['field'], column.attr['name'], column.attr['title']) == ('price', 'Price', 'Unit price')
    with pytest.raises(ValueError, match='name'):
        group.column('weight', name=17)


def test_relation_column_retains_key_and_caption_field():
    b = builder()
    column = b.root.grid(storepath='rows', rowMode='attributes').struct().column(
        'customer_id', field_getter='_customer_id_account_name', dtype='T')
    assert column.attr['field'] == 'customer_id'
    assert column.attr['field_getter'] == '_customer_id_account_name'
    assert 'field_getter' in b.to_tytx()


def test_named_cell_ranges_and_columnset_styles():
    s = builder().root.grid(storepath="rows", rowMode="values").struct()
    group = s.colgroup(code="tot", name="Totals", cells_background="rgba(255,107,107,0.3)")
    total = group.column("total", range_low="value<1000", range_low_color="red",
                         range_very_high_condition="value>10000 && customer_id",
                         range_very_high_font_weight="bold")
    assert group.attr['cells_background'] == "rgba(255,107,107,0.3)"
    assert total.attr["range_low_color"] == "red"
    assert total.attr["range_very_high_condition"] == "value>10000 && customer_id"


def test_sub_bag_cell_accepts_relative_controls():
    inputs = json.loads((Path(__file__).parents[1] / "src/gramlot/collections/inputs.json").read_text())
    b = GramlotBuilder(collections=[COLLECTION, inputs])
    struct = b.root.grid(storepath="rows", rowMode="values").struct()
    pane = struct.subBagCell("address", name="Address")
    city = pane.textbox(value="^.city", lbl="City")
    assert pane.attr["field"] == "address"
    assert city.attr["value"] == "^.city"


def test_cell_template_accepts_source_and_declares_its_fields():
    b = builder()
    grid = b.root.grid(storepath="rows", rowMode="values", variant="list")
    template = grid.struct().column("name").cellTemplate(fields="handle,avatar")
    handle = template.div("^.handle")
    assert grid.attr["variant"] == "list"
    assert template.attr["fields"] == "handle,avatar"
    assert handle.node_tag == "div"
    assert "cellTemplate" in b.to_tytx()


def test_cell_template_belongs_to_a_column():
    with pytest.raises((TypeError, ValueError)):
        builder().root.grid(storepath="rows", rowMode="values").struct().cellTemplate()


def test_grid_rejects_an_unknown_variant():
    with pytest.raises(ValueError, match="Unknown component variant"):
        builder().root.grid(storepath="rows", rowMode="values", variant="cards")
