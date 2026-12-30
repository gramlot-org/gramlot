"""Python consumes the generated JS component grammar, without executing JS."""
import json
from importlib.resources import files
import unittest
from gramlot import GramlotBuilder
from rpc_answer import decode_answer


class ComponentTests(unittest.TestCase):
    def setUp(self):
        self.grammar = json.loads(files('gramlot').joinpath('collections/inputs.json').read_text())
        self.builder = GramlotBuilder(collections=[self.grammar])
        self.pane = self.builder.root.div(datapath='form')

    def test_same_case_insensitive_names_and_render_tags(self):
        for name, tag, attrs in [
            ('TEXTBOX', 'gramlot-textbox', {'value': '^.name', 'lbl': 'Customer'}),
            ('checkBox', 'gramlot-checkbox', {'value': '^.enabled', 'label': 'Newsletter'}),
            ('radioButtonText', 'gramlot-radio-button-text', {'value': '^.choice', 'values': 'a:A,b:B'}),
            ('COMBOBOX', 'gramlot-combo-box', {'value': '^.city', 'values': 'Rome,Paris'}),
            ('CHECKBOXTEXT', 'gramlot-check-box-text', {'value': '^.choices', 'values': 'a:A,b:B'}),
        ]:
            with self.subTest(name=name):
                node = getattr(self.pane, name)(**attrs)
                self.assertEqual(node.attr['_meta']['render_tag'], tag)
        self.assertIn('<gramlot-textbox', self.builder.render())

    def test_explicit_null_keeps_its_declared_type_contract(self):
        self.pane.textbox(value=None)
        self.pane.radioButtonText(value=None)
        self.pane.checkBoxText(value=None)
        self.pane.comboBox(value=None)
        with self.assertRaises((ValueError, TypeError)):
            self.pane.checkbox(value=None)

    def test_shared_metadata_and_bound_parameters(self):
        for name in ('textbox', 'checkbox', 'radioButtonText'):
            meta = self.grammar['elements'][name]['_meta']['gramlot_component']['parameters']
            self.assertEqual(meta['lbl']['dtype'], 'T')
            self.assertEqual(meta['lbl']['qualification'], 'intl_str')
            self.assertEqual(meta['lbl_position']['default'], 'TL')
            getattr(self.pane, name)(value='^.value', lbl_position='^.position', disabled='^.disabled')
        self.pane.radioButtonText(cols='^.columns')
        self.assertNotIn('textbox', GramlotBuilder()._schema_tag_names)

    def test_display_text_parameters_ship_intl_str_qualification(self):
        for collection, element, group, names in [
            ('buttons', 'menuline', 'parameters', ('caption', 'tooltip')),
            ('charts', 'gauge', 'parameters', ('caption',)),
            ('grid', 'grid', 'parameters', ('delrow_label', 'emptyText')),
            ('layout', 'borderContainer', 'childParameters', ('title', 'drawer_label')),
            ('layout', 'framePane', 'childParameters', ('title', 'drawer_label')),
            ('layout', 'stackContainer', 'childParameters', ('title',)),
            ('layout', 'tabContainer', 'childParameters', ('title',)),
            ('layout', 'dialog', 'parameters', ('title',)),
            ('layout', 'floatingPane', 'parameters', ('title',)),
            ('tree', 'tree', 'parameters', ('favoritesLabel',)),
            ('uploads', 'uploader', 'parameters', ('caption',)),
        ]:
            grammar = json.loads(files('gramlot').joinpath(f'collections/{collection}.json').read_text())
            meta = grammar['elements'][element]['_meta']['gramlot_component'][group]
            for name in names:
                with self.subTest(element=element, name=name):
                    self.assertEqual(meta[name]['dtype'], 'T')
                    self.assertEqual(meta[name]['qualification'], 'intl_str')

    def test_literal_types_and_value_suffix_rejection(self):
        for name, attrs in [('textbox', {'value': '^name:{}px'})]:
            with self.subTest(name=name), self.assertRaises((TypeError, ValueError)):
                getattr(self.pane, name)(**attrs)

    @unittest.expectedFailure
    def test_upstream_annotated_regex_inside_union(self):
        """Builders Python still ignores Regex in a Union branch (confirmed on 0.29.0; JS rejects it).

        Direct dependency reproduction; no consumer validation workaround.
        Remove expectedFailure once upstream validates nested Annotated metadata.
        """
        from typing import Annotated, Union
        from genro_builders.builder._utilities import _check_type
        from genro_builders.builder._validators import Regex
        declaration = Union[bool, Annotated[str, Regex(r"^[\^=].+")]]
        self.assertFalse(_check_type("arbitrary", declaration, strict_json_primitives=True))

class ApplicationCollectionTests(unittest.TestCase):
    def test_layout_collection_is_available_to_browser_modules(self):
        import asyncio
        from gramlot import Page
        from gramlot.collections.layout import mygramlot
        from gramlot.server import GramlotServer

        class Lesson(Page):
            def main(self, root):
                root.p('Hello')

        class Server(GramlotServer):
            def resolve_page(self, path):
                return Lesson

            def resolve_resources(self, path, cls):
                return {'css': [], 'js': []}

            def collection_url(self, collection, path):
                return '/collections/' + collection.name + '/' + path

        opened = asyncio.run(Server(collections=[mygramlot]).open_page('/', prefix='/demo'))
        url = '/demo/collections/layout/assets/index.js'
        self.assertIn('"@gramlot/collections/layout":"' + url + '"', opened.html)

    def test_application_loads_json_for_main_and_fragments_and_announces_browser_module(self):
        import asyncio
        from gramlot import Page, source
        from gramlot.server import GramlotServer
        from genro_tytx import to_tytx

        class InputsPage(Page):
            def main(self, root):
                root.textbox(value='^name', lbl='Name')

            @source
            def more(self, root):
                root.checkbox(value=False, lbl='Contact')

        class Server(GramlotServer):
            def resolve_page(self, path):
                return InputsPage

            def resolve_resources(self, path, cls):
                return {'css': [], 'js': []}

        from gramlot.collections.inputs import mygramlot
        Server.collection_url = lambda self, collection, path: '/components/'+path
        server = Server(collections=[mygramlot])
        opened = asyncio.run(server.open_page('/', prefix='/demo'))
        self.assertIn('"name":"inputs","url":"/demo/components/assets/index.js","buildId":"'+mygramlot.build_id+'"', opened.html)
        for name, tag in [('main', 'gramlot-textbox'), ('more', 'gramlot-checkbox')]:
            text = asyncio.run(server.call(to_tytx({
                'id':'1', 'pageId':opened.page_id, 'contentType':'source', 'name':name, 'params':{}})))
            self.assertNotIn('error', decode_answer(text))
            self.assertIn(tag, text)


class ButtonComponentTests(unittest.TestCase):
    def test_portable_button_variants(self):
        pane = GramlotBuilder().root.div(datapath='commands')
        names = ['standard', 'primary', 'secondary', 'quiet']
        for name in ['button', 'toggleButton', 'dropDownButton']:
            with self.subTest(name=name):
                command = getattr(pane, name)
                node = command('Save', variant='primary')
                meta = node.attr['_meta']['gramlot_component']
                self.assertEqual(meta['variants'], [{'name': value} for value in names])
                self.assertEqual(meta['parameters']['variant']['enum'], names)
                self.assertEqual(node.attr['variant'], 'primary')
                self.assertEqual(command('Save', variant='^.tone').attr['variant'], '^.tone')
                with self.assertRaisesRegex(ValueError, 'Unknown component variant'):
                    command('Save', variant='unknown')
                with self.assertRaises(AttributeError):
                    getattr(pane, name + 'Primary')

    def test_accessible_name_is_qualified_without_consuming_dom_attributes(self):
        for spelling in ('aria_label', 'aria-label'):
            with self.subTest(spelling=spelling):
                builder = GramlotBuilder()
                node = builder.root.button(**{spelling: 'Settings', 'aria_labelledby': 'heading'})
                meta = node.attr['_meta']['gramlot_component']
                self.assertEqual(meta['aria-label'], {'dtype': 'T', 'qualification': 'intl_str'})
                self.assertNotIn('aria-labelledby', meta)
                self.assertNotIn('aria-describedby', meta)
                self.assertNotIn(spelling, meta['parameters'])
                self.assertEqual(node.attr[spelling], 'Settings')
                markup = builder.render()
                self.assertIn('aria-label="Settings"', markup)
                self.assertIn('aria-labelledby="heading"', markup)

    def test_positional_caption_qualification(self):
        builder = GramlotBuilder()
        spec = {'dtype': 'T', 'qualification': 'intl_str'}
        for tag in ('button', 'toggleButton', 'dropDownButton'):
            with self.subTest(tag=tag):
                button = getattr(builder.root, tag)
                node = button('Open')
                self.assertEqual(node.attr['_meta']['gramlot_component']['_text'], spec)
                self.assertEqual(node.value, 'Open')
                self.assertNotIn('_text', node.attr)
                node.span('…')
                self.assertEqual(node.attr['_text'], 'Open')
                self.assertEqual(node.attr['_meta']['gramlot_component']['_text'], spec)
                self.assertEqual(button('^.caption').value, '^.caption')
        line = builder.root.dropDownButton('Export').menu().menuline('export:csv')
        self.assertNotIn('_text', line.attr['_meta']['gramlot_component'])
        self.assertEqual(line.attr['command'], 'export:csv')

    def test_builtin_family_without_opt_in_collections(self):
        builder = GramlotBuilder()
        for name, tag, attrs in [
            ('button', 'gramlot-button', {'action': '1', 'ask': 'Continue?'}),
            ('TOGGLEBUTTON', 'gramlot-toggle-button', {'value': '^enabled', 'ask': 'Continue?'}),
            ('dropDownButton', 'gramlot-drop-down-button', {'persist': True, 'id': 'export'}),
        ]:
            with self.subTest(name=name):
                node = getattr(builder.root, name)('Caption', **attrs)
                self.assertEqual(node.attr['_meta']['render_tag'], tag)
        menu = builder.root.dropDownButton('Export').menu()
        menu.menuline(caption='CSV', code='csv', action='1')
        menu.menuline('-')
        builder.root.html_button('Plain', type='submit')
        rendered = builder.render()
        self.assertIn('<gramlot-menu-line', rendered)
        self.assertIn('<button', rendered)
        with self.assertRaises((TypeError, ValueError)):
            builder.root.toggleButton(value='^x:{}')


class CodeMirrorComponentTests(unittest.TestCase):
    def test_editor_options_open_in_a_dialog_without_a_drawer(self):
        from gramlot.page import code_mirror_with_options
        collections = files('gramlot').joinpath('collections')
        builder = GramlotBuilder(collections=[json.loads(collections.joinpath(f'{name}.json').read_text())
                                              for name in ('inputs', 'layout', 'editors')])
        code_mirror_with_options(builder.root, datapath='document', value='^.source')
        rows = json.JSONDecoder().raw_decode(builder.to_tytx())[0]['rows']
        attrs = {row[2]: row[4] for row in rows}
        self.assertEqual(attrs['toggleButton']['icon'], 'settings')
        self.assertEqual(attrs['toggleButton']['value'], '^.optionsOpen')
        self.assertEqual(attrs['dialog']['open'], '^.optionsOpen')
        self.assertIn('col_min_width', attrs['formlet'])
        self.assertEqual(attrs['textbox']['box_grid_column'], '1 / -1')
        self.assertEqual(sum(row[2] == 'checkbox' for row in rows), 9)
        self.assertEqual(attrs['codeMirror']['value'], '^.source')
        self.assertEqual(attrs['codeMirror']['theme'], '^.settings.theme')
        theme = next(row[4] for row in rows if row[2] == 'filteringSelect' and row[4].get('lbl') == 'Theme')
        self.assertEqual(theme['value'], attrs['codeMirror']['theme'])
        self.assertEqual(theme['placeholder'], 'Follow application')
        self.assertFalse(any('drawer' in row[4] for row in rows))

    def test_theme_grammar_and_binding(self):
        grammar = json.loads(files('gramlot').joinpath('collections/editors.json').read_text())
        theme = grammar['elements']['codeMirror']['_meta']['gramlot_component']['parameters']['theme']
        self.assertEqual(theme['enum'], ['light', 'dark', 'one-dark', 'dracula', 'monokai', 'solarized'])
        self.assertIsNone(theme['default'])
        self.assertTrue(theme['nullable'])
        self.assertEqual(theme['binding'], 'read')
        builder = GramlotBuilder(collections=[grammar])
        builder.root.div(datapath='document').codeMirror(value='^.source', theme='^.theme')
        rows = json.JSONDecoder().raw_decode(builder.to_tytx())[0]['rows']
        self.assertEqual(next(row[4]['theme'] for row in rows if row[2] == 'codeMirror'), '^.theme')

    def test_yaml_is_a_declared_language(self):
        grammar = json.loads(files('gramlot').joinpath('collections/editors.json').read_text())
        meta = grammar['elements']['codeMirror']['_meta']['gramlot_component']['parameters']
        self.assertIn('yaml', meta['language']['enum'])
        builder = GramlotBuilder(collections=[grammar])
        builder.root.codeMirror(value='^document.source', language='yaml')
        self.assertIn('language="yaml"', builder.render())


def test_package_language_marks_only_qualified_source_literals():
    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text())
                   for name in ('inputs', 'layout', 'grid')]
    for language in ('it', 'fr'):
        package = {'sourceLanguage': language}
        b = GramlotBuilder(collections=collections, **package)
        suffix = '::[' + language + ']'
        button = b.root.button('OK', aria_label='Open', action='run()')
        assert button.value == 'OK' + suffix
        assert button.attr['aria_label'] == 'Open' + suffix
        assert button.attr['action'] == 'run()'
        button.span('child')
        assert button.attr['_text'] == 'OK' + suffix
        for text in ('^.caption', '=.caption', '==1+2', 'Dare::[it/cont]', 'Open::[en]', ' '):
            assert b.root.button(text).value == text
        field = b.root.textbox(value='^.name', lbl='Name', **{'aria-label': 'Name'})
        assert field.attr['lbl'] == field.attr['aria-label'] == 'Name' + suffix
        assert field.attr['value'] == '^.name'
        assert b.root.div(title='Title').attr['title'] == 'Title'
        assert b.root.tabContainer().div(title='Title').attr['title'] == 'Title' + suffix
        group = b.root.grid(storepath='rows', rowMode='values').struct().colgroup('cost', name='Cost')
        column = group.column('price', name='Price', title='Unit')
        assert (group.attr['code'], group.attr['name']) == ('cost', 'Cost' + suffix)
        assert (column.attr['field'], column.attr['name'], column.attr['title']) == (
            'price', 'Price' + suffix, 'Unit' + suffix)
    assert GramlotBuilder().root.button('OK').value == 'OK'


def test_source_projection_localizes_only_authorized_text_in_both_formats():
    from genro_bag import Bag
    from genro_tytx import from_tytx

    b = GramlotBuilder(sourceLanguage='it', auth=lambda rule: None if rule == 'user' else 'denied')
    b.root.div(auth='admin').button('Secret')
    b.root.div(auth='user').button('Dare', aria_label='Dare::[it/cont]').span('…')
    b.root.button('^.caption')
    b.root.button('Missing')
    data = Bag()
    data.set_item('row', 'Dare::[it]', _attributes={'auth': 'admin'})
    b.source.set_item('data', data, node_tag='data')
    before = b.source.to_tytx()
    seen = []

    def translate(key):
        seen.append(key)
        return {'Dare::[it]': 'Give', 'Dare::[it/cont]': 'Debit'}.get(key)

    for lookup, expected in ((translate, ('Give', 'Debit')), (None, ('Dare', 'Dare'))):
        for result in (from_tytx(b.to_tytx(lookup)), Bag.from_tytxl(b.wire_source(lookup).to_tytxl())[1]):
            parent, binding, missing, stored = result.nodes
            button = parent.value.nodes[0]
            assert 'auth' not in parent.attr
            assert (button.attr['_text'], button.attr['aria_label']) == expected
            assert binding.value == '^.caption' and missing.value == 'Missing'
            assert stored.value.nodes[0].value == expected[0]
            assert stored.value.nodes[0].attr['auth'] == 'admin'
    assert sorted(seen) == sorted(['Dare::[it]', 'Dare::[it/cont]', 'Missing::[it]', 'Dare::[it]'] * 2)
    assert b.source.to_tytx() == before
    plain = GramlotBuilder(sourceLanguage='fr')
    plain.root.button('Ouvrir')
    assert from_tytx(plain.to_tytx()).nodes[0].value == 'Ouvrir'
    assert from_tytx(plain.to_tytx(lambda key: '')).nodes[0].value == 'Ouvrir'
    explicit = GramlotBuilder()
    explicit.root.button('Salva::[it]')
    assert from_tytx(explicit.to_tytx()).nodes[0].value == 'Salva'


def test_builder_collects_distinct_literals_before_authorization_without_a_service():
    from genro_bag import Bag

    b = GramlotBuilder(sourceLanguage='it', auth=lambda rule: 'denied')
    b.root.button('Salva', aria_label='Salva')
    b.root.div(auth='admin').button('Elimina', aria_label='Elimina::[it/admin]')
    b.root.button('Salva').span('Details::[en]')
    b.root.button('^.caption', aria_label='==label::[it]')
    b.root.dataSetter('record', value=Bag({'text': 'Private::[en]'}))
    expected = {'Salva::[it]', 'Elimina::[it]', 'Elimina::[it/admin]', 'Details::[en]'}
    assert b._intl_strings == expected
    for wire in (b.to_tytx(), ''.join(b.wire_source().to_tytxl())):
        assert 'Elimina' not in wire and '_intl_strings' not in wire
    assert b._intl_strings == expected
    other = GramlotBuilder()
    assert not other._intl_strings
    other.root.button('Open::[en]')
    assert other._intl_strings == {'Open::[en]'}
    assert b._intl_strings == expected


def test_source_iterators_isolate_locales_and_skip_denied_references():
    from genro_bag import Bag

    rules = []
    b = GramlotBuilder(sourceLanguage='it', auth=lambda rule: rules.append(rule) or 'denied')
    panel = b.root.div()
    b.root.div(auth='admin').button('Secret', auth='nested', target=panel)
    b.root.button('Salva')
    first = b.wire_source(lambda key: 'Save::D').to_tytxl()
    second = b.wire_source(lambda key: 'Enregistrer').to_tytxl()
    lines = list(zip(first, second, strict=True))
    assert [Bag.from_tytxl(iter(stream))[1].nodes[-1].value for stream in zip(*lines)] == [
        'Save::D', 'Enregistrer']
    assert rules == ['admin', 'admin']
    assert '__ref' not in panel.attr
    assert b.source.nodes[-1].value == 'Salva::[it]'


def test_localization_export_uses_real_builder_signatures_and_private_observations():
    from gramlot.localization import observations, signatures

    builder = GramlotBuilder(sourceLanguage='it')
    schema = signatures(builder)
    assert '_text' in schema['button']['fields']
    assert schema['html_label'] == schema['label']
    builder.root.button('Salva')
    builder.root.button('^.value')
    assert observations(builder, 'controlled') == {'scenario': 'controlled', 'messages': ['Salva::[it]']}
