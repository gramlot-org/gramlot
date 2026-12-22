import asyncio
import base64
from collection_styles import collection_styles
from gramlot import Page, FramePage, IndexPage, GramlotBuilder
from genro_bag import Bag
from importlib.resources import files
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from gramlot.server import GramlotServer, PageNotFound
import pytest

class Root(IndexPage):
    installable = True
    app_icon = '/icon.png'
    navigation = Bag()

class Server(GramlotServer):
    def resolve_page(self,path): return Root
    def resolve_resources(self,path,cls): return {'css':[], 'js':[]}

def css_links(server):
    return json.loads(re.search(r'"css":(\[.*?\])', asyncio.run(server.open_page('/')).html).group(1))

def test_index_chrome_loads_after_the_selected_host_theme():
    class Listing(Server):
        def resolve_resources(self,path,cls): return {'css':list(cls.css), 'js':[]}
    index_css = '/themes/gramlot-index/theme.css'
    assert IndexPage.css == (index_css,)
    assert css_links(Listing()) == ['/themes/gramlot-base/theme.css', *collection_styles(), index_css]
    assert css_links(Listing(css_theme='fixture-theme')) == ['/themes/fixture-theme/theme.css', *collection_styles(), index_css]
    assert css_links(Listing(css_theme=False)) == [*collection_styles(), index_css]

def test_manifest_mount_and_root_only():
    server=Server()
    manifest=asyncio.run(server.page_manifest(prefix='/demo'))
    assert manifest['icons'][0]['src']=='/demo/icon.png'
    assert manifest['scope']=='/demo/'
    assert not server._pages
    html = asyncio.run(server.open_page('/',prefix='/demo')).html
    assert 'href="/demo/app.webmanifest"' in html
    assert 'data-gramlot-theme-root="/demo/themes/"' in html
    assert 'rel="manifest"' not in asyncio.run(server.open_page('/child')).html

def test_override_and_disabled():
    class Custom(Root):
        def manifest(self,*,base_url='./'):
            return {**super().manifest(base_url=base_url),'description':'custom'}
    server=Server();server.resolve_page=lambda path:Custom
    assert asyncio.run(server.page_manifest())['description']=='custom'
    server.resolve_page=lambda path:Page
    with pytest.raises(PageNotFound):asyncio.run(server.page_manifest())

def test_source_custom_bottom():
    class Custom(Root):
        def bottom(self, pane):
            pane.set_attr({"height": "100px", "drawer": "close"})
            pane.p('Custom bottom')
    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text()) for name in ('layout', 'tree', 'inputs', 'buttons')]
    b = GramlotBuilder(collections=collections)
    assert Custom().main(b.source) is None
    text = b.render()
    assert 'Custom bottom' in text
    assert 'index-baseTheme' in text
    assert 'index-navigation-button' in text
    assert 'index-settings-button' in text
    assert 'iframe' not in text


def test_frame_regions_inherit_and_omit_undefined_hooks():
    class Parent(FramePage):
        def top(self, pane): pane.p('Title')
    class Child(Parent):
        def right(self, pane): pane.p('Tools')
    collections = [json.loads(files('gramlot').joinpath('collections/layout.json').read_text())]
    b = GramlotBuilder(collections=collections)
    Child().main(b.source)
    shell = b.source.nodes[0]
    assert [n.attr['region'] for n in shell.value.get_node('frame').value.nodes] == ['top', 'right', 'center']


def test_index_opens_urls_without_a_source_endpoint():
    assert not hasattr(Root, "index_panel")


def test_openframe_adds_the_frame_of_a_page_with_the_settings():
    b = GramlotBuilder(); Root().openframe(b.source, caption='One', url='/one', id='one-frame')
    attr = b.source.nodes[0].attr
    assert (attr['src'], attr['title'], attr['id']) == ('/one', 'One', 'one-frame')
    assert attr['copy_paths'] == '_gramlot.settings'
    with pytest.raises(ValueError, match='IndexPage.openframe needs the url of the page'):
        Root().openframe(b.source, caption='One')


def test_index_import_and_icons_without_generated_browser_resources(tmp_path):
    source = Path(__file__).resolve().parents[1] / "src" / "gramlot"
    shutil.copytree(source, tmp_path / "gramlot", ignore=shutil.ignore_patterns("resources", "assets", "__pycache__"))
    artwork = source.parents[1] / "themes/gramlot-index/phosphor"
    base = sorted(name for names in json.loads((artwork / "base-groups.json").read_text()).values() for name in names)
    expected = {name: "data:image/svg+xml;base64," + base64.b64encode((artwork / f"{name}.svg").read_bytes()).decode()
                for name in base}
    assert {"applications", "chart", "inspector", "layers", "logout", "navigation", "settings"} <= expected.keys()
    program = (
        "import sys, json; from pathlib import Path; sys.path.insert(0, sys.argv[1]); "
        "import gramlot; from gramlot import IndexPage; "
        "assert Path(gramlot.__file__).is_relative_to(sys.argv[1]); "
        "from importlib.resources import files; print(files('gramlot.page').joinpath('index_icons.json').read_text())"
    )
    result = subprocess.run([sys.executable, "-I", "-c", program, str(tmp_path)], check=True,
                            cwd=tmp_path, capture_output=True, text=True)
    assert json.loads(result.stdout) == expected


def test_sidebar_tool_selection_order_and_empty_rail():
    class Custom(Root):
        sidebar_tools = ("settings", {"caption": "Project notes", "publish": "showNotes"})

    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text())
                   for name in ('layout', 'tree', 'inputs', 'buttons')]

    def render():
        builder = GramlotBuilder(collections=collections)
        Custom().main(builder.root)
        return builder.render()

    html = render()
    assert html.index('index-settings-button') < html.index('Project notes')
    assert 'index-navigation-button' not in html
    Custom.sidebar_tools = ()
    assert 'index-rail-region' not in render()


def test_the_search_field_of_the_index_writes_the_search_text_of_the_tree():
    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text())
                   for name in ('layout', 'tree', 'inputs', 'buttons')]
    builder = GramlotBuilder(collections=collections)
    Root().main(builder.root)
    field = builder.source.get_node_by_attr("id", "index-navigation-search")
    assert field.node_tag == "input" and field.attr["type"] == "search"
    assert field.attr["value"] == "^.navigationSearch" and field.attr["placeholder"] == "Search"
    tree = builder.source.get_node_by_attr("searchText", "^.navigationSearch")
    assert tree.node_tag == "tree" and tree.attr["storepath"] == ".navigation"
    wrapper = field.parent_node
    assert wrapper.attr["class_"] == "gramlot-search-field gramlot-index-search-field"
    assert wrapper.attr["connect_onkeydown"] == "gramlot_search.clear"
    assert field.attr["class_"] == "gramlot-index-search" and field.attr["live"] is True
    icon, query, clear = wrapper.value.nodes
    assert query is field
    assert icon.node_tag == "span" and icon.attr["aria_hidden"] == "true"
    assert icon.attr["class_"] == "gramlot-search-icon"
    assert clear.node_tag == "html_button" and clear.attr["type"] == "button"
    assert clear.attr["class_"] == "gramlot-search-clear"
    assert clear.attr["aria_label"] == clear.attr["title"] == "Clear search"
    assert clear.attr["connect_onclick"] == "gramlot_search.clear"
    assert wrapper.parent_bag is tree.parent_bag
    labels = [node.label for node in tree.parent_bag.nodes]
    assert labels.index(wrapper.label) < labels.index(tree.label)


def test_index_url_fills_the_center_while_no_page_is_open():
    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text())
                   for name in ('layout', 'tree', 'inputs', 'buttons')]

    def source(page_class):
        builder = GramlotBuilder(collections=collections)
        page_class().main(builder.root)
        return builder.source

    class Welcome(Root):
        title = 'Catalog'
        index_url = '/welcome'

    built = source(Welcome)
    frame = built.get_node_by_attr("id", "index-index")
    assert frame.node_tag == "iframe"
    assert (frame.attr["src"], frame.attr["title"]) == ("/welcome", "Catalog")
    # The page in the frame receives the settings, as each frame of ``openframe``.
    assert frame.attr["copy_paths"] == "_gramlot.settings"
    assert frame.attr["hidden"] == "^.indexHidden"
    tabs = built.get_node_by_attr("selectedPage", "^.active")
    assert tabs.node_tag == "tabContainer" and tabs.attr["hidden"] == "^.tabsHidden"
    # The frame and the tabs are in the same pane; the frame has no tab.
    assert frame.parent_bag is tabs.parent_bag
    formulas = {node.attr["func"]: node.attr for node in frame.parent_bag.nodes if node.node_tag == "dataFormula"}
    assert set(formulas) == {"gramlot_index.indexHidden", "gramlot_index.indexTabsHidden"}
    assert all(attr["active"] == "^.active" and attr["_init"] is True for attr in formulas.values())
    # With no ``index_url`` the center has only the tabs.
    assert Root.index_url is None
    plain = source(Root)
    assert plain.get_node_by_attr("id", "index-index") is None
    tabs = plain.get_node_by_attr("selectedPage", "^.active")
    assert "hidden" not in tabs.attr
    assert [node.node_tag for node in tabs.parent_bag.nodes] == ["tabContainer"]


def test_page_locale_and_time_zone_are_optional_text():
    from typing import get_type_hints
    hints = get_type_hints(Page)
    assert hints["locale"] == str | None
    assert hints["time_zone"] == str | None


def test_index_texts_stay_in_english_regardless_of_page_locale():
    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text())
                   for name in ('layout', 'tree', 'inputs', 'buttons')]

    def attributes(page_class):
        builder = GramlotBuilder(collections=collections)
        page_class().main(builder.root)
        return lambda node_id: builder.source.get_node_by_attr("id", node_id).attr

    class Italian(Root):
        locale = "it-IT"
    attr = attributes(Italian)
    assert attr("index-brightness")["thin"] is True
    assert attr("index-brightness")["lbl"] == "Brightness"
    assert attr("index-tint")["lbl"] == "Tint"
    assert attr("index-navigation-button")["caption"] == "Navigation"
    assert attr("index-settings-button")["caption"] == "Settings"
    assert attr("index-navigation-search")["placeholder"] == "Search"
    assert attr("index-rail")["aria_label"] == "Application tools"
    assert attr("index-settings")["title"] == "Settings"
    for field in ("baseTheme", "palette", "labelPosition"):
        assert attr(f"index-{field}")["width"] == "min(100%, 12rem)"
    assert attr("index-widget-preview")["lbl"] == "Name"
    assert attr("index-widget-variant")["value"] == "^.widgets.variant"
    for field in ("radius", "shadow"):
        assert attr(f"index-widget-{field}")["value"] == f"^.{field}Step"
        assert attr(f"index-widget-{field}")["thin"] is True
    assert attr("index-baseTheme")["lbl"] == "Base theme"
    assert attr("index-baseTheme")["value"] == "^.name"
    assert attr("index-palette")["hidden"] == "^.locked.palette"
    assert [attr("index-density")[key] for key in ("point", "min", "max", "curve")] == [
        "^.spacing", -50, 50, "quadratic"]
    for field in ("roundness", "fontSize"):
        slider = attr(f"index-{field}")
        assert slider["width"] == "min(100%, 10rem)"
        assert [slider[key] for key in ("min", "max", "step", "live")] == [
            f"^.min.{field}", f"^.max.{field}", 1, True]
    assert attr("index-motion")["mode"] == "switch"
    assert attr("index-focusRing")["lbl"] == "Focus ring"
    assert attr("index-focusRing")["value"] == "^.focusRing"
    assert attr("index-focusRing")["values"] == "none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom"
    for name in ("width", "style", "color", "offset"):
        assert attr(f"index-outline-{name}")["value"] == f"^.{name}"

    class French(Root):
        locale = "fr-FR"
    assert attributes(French)("index-settings-button")["caption"] == "Settings"


def test_navigation_without_drawer_uses_the_rail_and_a_flush_tab_inset():
    class Custom(Root):
        navigation_drawer = False

    collections = [json.loads(files('gramlot').joinpath(f'collections/{name}.json').read_text())
                   for name in ('layout', 'tree', 'inputs', 'buttons')]
    builder = GramlotBuilder(collections=collections)
    Custom().main(builder.root)
    left = builder.source.get_node_by_attr("nodeId", "indexNavigation")
    assert "drawer" not in left.attr and left.attr["hidden"] == "^.navigationHidden"
    assert left.attr["splitter"] is True
    formula = builder.source.get_node_by_attr("func", "gramlot_index.indexNavigationHidden")
    assert formula.attr["open"] == "^.navigationOpen"
    assert builder.source.get_node_by_attr("func", "gramlot_index.indexNavigationDrawer") is None
    frame = builder.source.get_node_by_attr("id", "index-frame")
    assert frame.attr["style"] == "--gramlot-tab-inset: 0px"
    assert builder.source.get_node_by_attr("id", "index-navigation-button") is not None


def test_navigation_without_drawer_needs_the_navigation_tool():
    class Custom(Root):
        navigation_drawer = False
        sidebar_tools = ("settings",)

    builder = GramlotBuilder(collections=[])
    with pytest.raises(ValueError, match="needs the navigation sidebar tool"):
        Custom().main(builder.root)
    Custom.navigation_drawer = "no"
    with pytest.raises(TypeError, match="must be a boolean"):
        Custom().main(GramlotBuilder(collections=[]).root)
