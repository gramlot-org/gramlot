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
