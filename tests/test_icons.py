import unittest
from gramlot import Page, source
from test_gramlot_server import memory_server, open_page, call

class IconsTest(unittest.TestCase):
    def test_names_are_page_local_and_reject_duplicates(self):
        first, second = Page(), Page()
        first.addIcon('brand', '/brand.svg')
        self.assertNotIn('_icons', second.__dict__)
        for name in ('brand', 'save'):
            with self.assertRaisesRegex(ValueError, 'Duplicate icon'):
                first.addIcon(name, '/other.svg')
        with self.assertRaisesRegex(ValueError, 'Invalid icon asset'):
            first.addIcon('bad', 'javascript:alert(1)')

    def test_main_and_remote_carry_definitions(self):
        class IconPage(Page):
            def main(self, root):
                self.addIcon('brand', '/brand.svg')
                root.button('Brand', icon='brand')
            @source
            def detail(self, root):
                self.addIcon('detail', '/detail.svg')
                root.button('Detail', icon='detail')
        server = memory_server(IconPage)
        page_id = open_page(server)
        for name, expected in [('main', {'brand':'/brand.svg'}), ('detail', {'detail':'/detail.svg'})]:
            response = call(server, page_id, 'source', name)
            self.assertNotIn('error', response)
            self.assertEqual(response['icons'], expected)
        server.close_page(page_id)
