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

    def test_site_selection_is_in_each_mounted_bootstrap(self):
        import asyncio
        import json
        import re
        config = {"sets": ["sport"], "names": ["bus"], "assets": {"crest": "assets/crest.svg"}}
        class ClubPage(Page):
            def main(self, root):
                root.button("Bus", icon="bus")

        server_class = type(memory_server(ClubPage))
        server = server_class(site_icons=config)
        for path in ("/", "/roster"):
            opened = asyncio.run(server.open_page(path, prefix="/club"))
            bootstrap = json.loads(re.search(r"new PageBootstrap\((.+?)\)\.run\(", opened.html).group(1))
            self.assertEqual(bootstrap["config"]["siteIcons"], config)
            self.assertIn('data-gramlot-theme-root="/club/themes/"', opened.html)
            server.close_page(opened.page_id)
        with self.assertRaisesRegex(ValueError, "Duplicate icon"):
            Page().addIcon("bank", "/other.svg")


def test_persistent_icon_settings_through_page_rpc(tmp_path):
    import json
    from test_gramlot_server import PAGES
    from gramlot.server import GramlotFileServer
    from gramlot.server.site_icon_settings import ASSETS

    class Site(GramlotFileServer):
        def evaluate_auth(self, rule, *, owner, identity):
            if rule is None or rule == "admin" and identity == "administrator":
                return None
            return "not_authorized" if identity else "not_authenticated"

    host = Site(PAGES, site_icon_directory=tmp_path)
    page = open_page(host, owner="session")
    def rpc(name, params=None, identity=None):
        return call(host, page, "data", name, params, owner="session", identity=identity)

    selection = {"sets": ["sport"], "names": ["bus"], "assets": {}}
    preset = json.loads((ASSETS / "preset.json").read_text())["defaults"]
    preset["icon"]["size"] = 10
    preset["box"]["radius"] = 0
    preset["box"]["padding"] = 12
    assert rpc("canSaveSiteIcons")["value"] is False
    assert rpc("canSaveSiteIcons", identity="administrator")["value"] is True
    assert rpc("saveSiteIcons", {"selection":selection})["error"]["code"] == "not_authenticated"
    assert rpc("saveThemeIconPreset", {"theme":"base", "preset":preset}, "viewer")["error"]["code"] == "not_authorized"
    assert not list(tmp_path.iterdir())
    assert "error" not in rpc("saveSiteIcons", {"selection":selection}, "administrator")
    assert "error" not in rpc("saveThemeIconPreset", {"theme":"base", "preset":preset}, "administrator")
    invalid = {**preset, "icon": {**preset["icon"], "size": 9}}
    assert "error" in rpc("saveThemeIconPreset", {"theme":"base", "preset":invalid}, "administrator")
    invalid = {**preset, "boxHover": {**preset["boxHover"], "radius": 4}}
    assert "error" in rpc("saveThemeIconPreset", {"theme":"base", "preset":invalid}, "administrator")
    invalid = {**preset, "icon": {**preset["icon"], "color":"#fff"}}
    assert "error" in rpc("saveThemeIconPreset", {"theme":"base", "preset":invalid}, "administrator")
    new = Site(PAGES, site_icon_directory=tmp_path)
    import asyncio
    import re
    html = asyncio.run(new.open_page("/", owner="other", prefix="/mounted")).html
    config = json.loads(re.search(r"new PageBootstrap\((.+?)\)\.run\(", html, re.S)[1])["config"]
    assert config["siteIcons"] == selection
    assert config["siteIconPresets"] == {"base":preset}


def test_previous_theme_preset_keeps_its_colors_and_uses_zero_padding(tmp_path):
    import json
    from gramlot.server.site_icon_settings import SiteIconSettings

    settings = SiteIconSettings(tmp_path)
    preset = json.loads(json.dumps(settings.contract["defaults"]))
    preset["icon"]["color"] = "primary"
    boxes = ("boxHover", "boxSelected", "boxChecked")
    del preset["box"]["padding"]
    preset["box"]["radius"] = 14
    for key in boxes:
        preset[key]["radius"] = 3
    preset["boxSelected"]["padding"] = 7
    (tmp_path / "base.json").write_text(json.dumps(preset))
    restored = settings.bootstrap({})["siteIconPresets"]["base"]
    assert restored["icon"]["color"] == "primary"
    assert restored["box"]["padding"] == 0
    assert restored["box"]["radius"] == 14
    assert all(restored[key] == settings.contract["defaults"][key] for key in boxes)


class MetaformatsTest(unittest.TestCase):
    def test_names_are_page_local_and_reject_duplicates(self):
        first, second = Page(), Page()
        first.addMetaformat('onoff', "{icon:'confirm'};{icon:'cancel'}")
        self.assertNotIn('_metaformats', second.__dict__)
        for name in ('onoff', 'tick', 'semaphore'):
            with self.assertRaisesRegex(ValueError, 'Duplicate metaformat'):
                first.addMetaformat(name, 'x')
        with self.assertRaisesRegex(ValueError, 'Invalid metaformat name'):
            first.addMetaformat('1bad', 'x')

    def test_main_carries_definitions(self):
        class FormatPage(Page):
            def main(self, root):
                self.addMetaformat('onoff', "{icon:'confirm'};{icon:'cancel'}")
                root.div('x')
        server = memory_server(FormatPage)
        page_id = open_page(server)
        response = call(server, page_id, 'source', 'main')
        self.assertNotIn('error', response)
        self.assertEqual(response['metaformats'], {'onoff': "{icon:'confirm'};{icon:'cancel'}"})
        server.close_page(page_id)
