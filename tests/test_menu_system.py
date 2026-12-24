"""Provisional menu/frame authoring consumes the JS-generated grammar."""
import json
from importlib.resources import files
import pytest
from gramlot import GramlotBuilder, Page


def builder():
    return GramlotBuilder(collections=[json.loads(files('gramlot').joinpath('collections/layout.json').read_text())])


def test_menu_uses_the_same_widget_enum_pointer_as_a_selector():
    pane = builder().root.groupBox(lbl='Barcode', datapath='.linear')
    options = '=_gramlot.widgets.enum?widget=barCode&property=format'
    menu = pane.menu(value='^.format', values=options)
    assert menu.attr['value'] == '^.format'
    assert menu.attr['values'] == options


def test_regions_are_created_once_and_remain_real_source_nodes():
    frame = builder().root.framePane()
    assert frame.top is frame.top
    assert len(frame.static_value) == 1
    assert frame.top.attr['region'] == 'top'
    assert frame.top.attr['flex_direction'] == 'column'
    assert frame.left.attr['flex_direction'] == 'row'
    frame.center.contentPane(frameTarget=True)
    assert len(frame.static_value) == 3


def test_registered_occurrences_composition_and_resolver_bindings():
    b = builder()
    frame = b.root.framePane()
    bar = frame.top.menu(presentation='bar', orientation='horizontal')
    first = bar.menuline('documenti:save', parameters={'id': '^document.id'}, checked='^checked', disabled='^locked', hidden='^hidden')
    second = bar.menuline('documenti:save', caption='Save a copy')
    assert first.attr['command'] == 'documenti:save'
    assert first.label != second.label
    assert first.static_value is None
    bar.spacer(size=12)
    bar.spacer(flex=1)
    bar.contentPane().menu(presentation='bar', orientation='vertical').menuline('documenti:undo')
    submenu = bar.menuline(caption='Export').menu(resolver='export_menu', resolver_id='^document.id', cacheTime=30)
    assert submenu.attr['resolver'] == 'export_menu'
    assert submenu.attr['resolver_id'] == '^document.id'
    assert len(submenu.static_value) == 0
    assert first.root_builder is b


def test_command_must_not_be_declared_twice():
    with pytest.raises((TypeError, ValueError), match='command'):
        builder().root.menu().menuline('documenti:save', command='documenti:undo')


def test_toolbar_groups_keep_source_ownership_and_overflow_metadata():
    b = builder()
    bar = b.root.framePane().top.menu(presentation='bar')
    editing = bar.menuline(group=True, priority=80)
    save = editing.menuline('documenti:save', disabled='^locked')
    search = bar.menuline(group=True, overflowable=False)
    field = search.input(value='^query', live=True)
    assert editing.attr['group'] is True
    assert editing.attr['priority'] == 80
    assert search.attr['overflowable'] is False
    assert save.parent_node is editing
    assert field.parent_node is search
    assert save.attr['command'] == 'documenti:save'
    assert field.attr['value'] == '^query'



def test_toolbar_label_modes_and_group_overrides_use_generated_grammar():
    b = builder()
    bar = b.root.menu(presentation='bar', labelPosition='below', icon_size=28)
    group = bar.menuline(group=True, labelPosition='tooltip', icon_size=32)
    item = group.menuline('documenti:save', labelPosition='beside')
    assert bar.attr['labelPosition'] == 'below'
    assert bar.attr['icon_size'] == 28
    assert group.attr['labelPosition'] == 'tooltip'
    assert group.attr['icon_size'] == 32
    assert item.attr['labelPosition'] == 'beside'
    assert item.attr['command'] == 'documenti:save'


def test_svg_icon_and_entry_presentation_are_distinct():
    bar = builder().root.menu(presentation='bar', icon_size=28)
    item = bar.menuline('documenti:save', icon='^save_icon', caption='Save copy',
                        class_='save-copy', color='blue', width='140px', height='52px')
    assert item.attr['icon'] == '^save_icon'
    assert item.attr['caption'] == 'Save copy'
    assert item.attr['width'] == '140px'
    assert bar.attr['icon_size'] == 28


def test_menu_slots_without_a_page_and_invalid_declarations():
    root = GramlotBuilder().root
    assert len(root.menu(slots="0,*,|").static_value) == 3
    with pytest.raises(ValueError, match="requires a Page"):
        root.menu(slots="unknown")
    with pytest.raises(AttributeError, match="slot_unknown"):
        GramlotBuilder(page=Page()).root.menu(slots="unknown")
    with pytest.raises(ValueError, match="Invalid menu slot"):
        root.menu(slots="bad.name")
    with pytest.raises(ValueError, match="Invalid menu slot: 'item@01'"):
        GramlotBuilder(page=Page()).root.menu(slots="item@01")
    with pytest.raises(ValueError, match="Invalid menu slot: 'save_all'"):
        GramlotBuilder(page=Page()).root.menu(slots="save_all")
    with pytest.raises(TypeError, match="must be a string"):
        root.menu(slots=["*"])


def test_menu_slot_parameters_come_from_prefixed_menu_attributes():
    calls = []

    class Owner(Page):
        def slot_save(self, bar, **parameters):
            calls.append(("save", parameters))

        def slot_details(self, bar, **parameters):
            calls.append(("details", parameters))

    menu = GramlotBuilder(page=Owner()).root.menu(presentation="bar", slots="save,10,|,*,details",
                                                   save_mode="draft", save_count=2, other_mode="kept")
    assert calls == [("save", {"mode": "draft", "count": 2}), ("details", {})]
    assert [menu.attr.get(name) for name in ("presentation", "slots", "save_mode", "save_count", "other_mode")] == [
        "bar", None, None, None, "kept"]


@pytest.mark.parametrize('allowed', [True, False])
def test_alternate_menu_authorization_filters_the_whole_branch(allowed):
    b = GramlotBuilder(auth=lambda rule: None if allowed and rule == 'developer' else 'not_authorized')
    area = b.root.div()
    area.menu(values='view:View', selected_code='.choice')
    menu = area.menu(title='Technical', modifiers='Shift', auth='developer', action='inspect')
    menu.menuline(caption='Metadata', code='meta')
    menu.menuline(caption='Restricted', auth='admin')
    wire = b.to_tytx()
    assert 'View' in wire
    assert ('Technical' in wire) is allowed
    assert ('Metadata' in wire) is allowed
    assert 'Restricted' not in wire
