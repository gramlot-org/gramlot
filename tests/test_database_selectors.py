"""Portable database selector authoring and endpoint contracts."""
import json
from importlib.resources import files

import pytest

from gramlot import GramlotBuilder, Page
from gramlot.db import DbPage
from gramlot.page import db_capabilities, storage_capabilities
from gramlot.server import GramlotServer, PageNotFound
from gramlot.page.base import endpoint_methods


def test_database_input_grammar_preserves_typed_keys_and_model_names():
    grammar = json.loads(files('gramlot').joinpath('collections/inputs.json').read_text())
    builder = GramlotBuilder(collections=[grammar])
    pane = builder.root.div(datapath='form')
    for value in (0, 12, 'code', None, '^.customer'):
        node = pane.DBSELECT(value=value, table='invc.customer', select_method='eligible', condition_country='^.country',
                             selected_email='.email', lbl='Customer', templateNull='—')
        assert node.attr['_meta']['render_tag'] == 'gramlot-db-select'
        assert node.attr.get('value') == value
        assert node.attr['templateNull'] == '—'
    assert pane.dbComboBox(value='New name').attr['_meta']['render_tag'] == 'gramlot-db-combo-box'
    with pytest.raises((TypeError, ValueError)):
        pane.dbComboBox(value=12)
    assert builder.to_tytx()


def test_selector_template_is_a_declared_read_bound_presentation_parameter():
    grammar = json.loads(files('gramlot').joinpath('collections/inputs.json').read_text())
    builder = GramlotBuilder(collections=[grammar])
    for name in ('dbSelect', 'dbComboBox', 'remoteSelect'):
        for template in ('<b>{name}</b><br>{city}', '^.template'):
            node = getattr(builder.root, name)(value='^.choice', template=template, templateNull='^.missing',
                                               select_method='eligible', hiddenColumns='city')
            assert node.attr['templateNull'] == '^.missing'
            assert node.attr['template'] == template
    assert builder.to_tytx()


class Database:
    def __init__(self):
        self.calls = []

    def pkey(self, table):
        return "id"

    def caption_field(self, table):
        return "name"

    def query(self, table, columns, where, order_by, limit):
        self.calls.append([table, columns, where, order_by, limit])
        fields = {
            "id": ("id", "invc.customer.id", None, None),
            "name": ("name", "invc.customer.name", "Customer", None),
            "code": ("code", None, None, None),
            "@state.name": ("_state_name", "invc.state.name", "State name", "State"),
        }
        descriptors = [
            dict(name=key, source=source, name_long=label, name_short=short, dtype=None)
            for field in columns if field != "_state_name"
            for key, source, label, short in [fields[field]]
        ]

        class Query:
            def __bool__(self):
                raise AssertionError("Test the fetched rows")

            def fetch(self):
                if any(term[0] == "state" or term[1] == "istartswith" or term[2] == "absent" for term in where):
                    return []
                row = {"id": 0, "name": "Rome", "code": "RM", "_state_name": None}
                return [{col["name"]: row[col["name"]] for col in descriptors}]

        query = Query()
        query.columns = descriptors
        return query


def test_default_endpoint_searches_on_the_base_contract():
    assert "dbSelect" in endpoint_methods(DbPage)
    page = DbPage()
    db = Database()
    page.application = type("App", (), {"db": db})()
    result = page.dbSelect(table="invc.customer", select_qs="om", condition="$state=:state",
                           state="MI", weakCondition=True, auxColumns="@state.name", hiddenColumns="code")
    assert result["rows"] == [{"id": 0, "name": "Rome", "_state_name": None, "code": "RM"}]
    assert result["headers"] == ["Customer", "State"]
    assert result["columns"] == ["name", "_state_name"]
    assert db.calls[0][2] == [["state", "exact", "MI"], ["name", "istartswith", "om"]]
    assert db.calls[-1] == ["invc.customer", ["id", "name", "@state.name", "code"],
                            [["name", "icontains", "om"]], ["name", "id"], 10]
    result = page.dbSelect(table="invc.customer", select_id=0, condition="$state=:state", state="MI")
    assert result["errors"] == "Current value does not fit condition."
    assert db.calls[-1][2:] == [[["id", "exact", 0]], ["name", "id"], 1]
    page.dbSelect(table="invc.customer", select_qs="", caption_field="code", order_by="-code", limit=None)
    assert db.calls[-1] == ["invc.customer", ["id", "code"], [], ["-code"], None]


@pytest.mark.parametrize("lookup", [{"select_qs": ""}, {"select_id": 0},
                                    {"select_qs": "absent"}, {"select_id": "absent"}])
def test_visible_result_metadata_survives_empty_and_nullable_rows(lookup):
    db = Database()
    page = DbPage()
    page.application = type("App", (), {"db": db})()
    result = page.dbSelect(table="invc.customer", columns="name,code", auxColumns="@state.name",
                           hiddenColumns="_state_name", **lookup)
    assert db.calls[-1][1] == ["id", "name", "code", "@state.name", "_state_name"]
    assert result["columns"] == ["name", "code", "_state_name"]
    assert result["headers"] == ["Customer", "code", "State"]
    assert result["rows"] == ([] if "absent" in lookup.values() else [
        {"id": 0, "name": "Rome", "code": "RM", "_state_name": None}
    ])


@pytest.mark.parametrize(("short", "long"), [("", "State name"), (None, "")])
def test_selector_preserves_empty_labels(short, long):
    class EmptyLabelDatabase(Database):
        def query(self, table, columns, where, order_by, limit):
            query = super().query(table, columns, where, order_by, limit)
            query.columns[-1].update(name_short=short, name_long=long)
            return query

    page = DbPage()
    page.application = type("App", (), {"db": EmptyLabelDatabase()})()
    result = page.dbSelect(table="invc.customer", select_qs="absent", auxColumns="@state.name")
    assert result["rows"] == []
    assert result["headers"] == ["Customer", ""]


def test_hidden_physical_collision_is_a_provider_error():
    class Collision(Database):
        def query(self, table, columns, where, order_by, limit):
            assert columns == ["id", "name", "@state.name", "_state_name"]
            raise ValueError("Ambiguous projection")

    page = DbPage()
    page.application = type("App", (), {"db": Collision()})()
    with pytest.raises(ValueError, match="Ambiguous projection"):
        page.dbSelect(table="invc.customer", select_qs="Rome", auxColumns="@state.name",
                      hiddenColumns="_state_name")


@pytest.mark.parametrize("extra", [{"where":"sql"}, {"condition":"$state=:state OR 1=1", "state":"MI"},
                                   {"select_qs":"a"}, {"select_more":0}, {"columns":"$code AS name"},
                                   {"order_by":"$state DESC"}, {"_querystring":"a"}])
def test_db_select_rejects_unbound_or_non_model_parameters(extra):
    page = DbPage()
    db = Database()
    page.application = type("App", (), {"db": db})()
    with pytest.raises(ValueError):
        page.dbSelect(table="invc.customer", select_id=1, **extra)
    assert not db.calls


def test_requirements_accumulate_and_block_registration():
    import asyncio

    class Invoice(DbPage):
        requires = {"db": ["extended.table"], "storage": ["base.node"], "server": ["upload"]}

    class Server(GramlotServer):
        capabilities = ["upload"]

        def resolve_page(self, path):
            return Invoice

    server = Server()
    assert not server.supports_page(Invoice)
    with pytest.raises(PageNotFound):
        asyncio.run(server.open_page("/"))
    assert not server._pages
    class App:
        db_capabilities = db_capabilities(extended=["table"])
        storage = type("Storage", (), {"capabilities": storage_capabilities(base=True)})()

    app = App()
    server.application = app
    assert not server.supports_page(Invoice)
    app.db_capabilities = db_capabilities(base=True, extended=["table"])
    assert server.supports_page(Invoice)
    app.storage.capabilities = storage_capabilities()
    assert not server.supports_page(Invoice)
    server.close_all()


def test_remote_select_uses_an_application_endpoint_without_a_table():
    grammar = json.loads(files('gramlot').joinpath('collections/inputs.json').read_text())
    builder = GramlotBuilder(collections=[grammar])
    pane = builder.root.div(datapath='weather')
    for key in (0, '0', None, '^.place'):
        node = pane.remoteSelect(value=key, select_method='searchPlaces', searchDelay=350, lbl='Place',
                                 enrich_method='placeWeather', maxResults='^.maxResults', template='{name}', templateNull='—',
                                 filter='matchesWeather', filter_weather='^.weather')
        assert node.attr['filter'] == 'matchesWeather'
        assert node.attr['filter_weather'] == '^.weather'
        assert node.attr['enrich_method'] == 'placeWeather'
        assert node.attr['maxResults'] == '^.maxResults'
        assert node.attr['templateNull'] == '—'
        assert node.attr['_meta']['render_tag'] == 'gramlot-remote-select'
        assert node.attr.get('value') == key
        assert node.attr['select_method'] == 'searchPlaces'
        assert 'table' not in node.attr
    assert builder.to_tytx()


def test_record_access_requires_explicit_page_endpoints():
    from genro_bag import Bag

    assert not set(endpoint_methods(DbPage)) & {"getRecord", "saveRecord", "deleteRecord", "deleteSelection"}

    class Writer(Database):
        def save_record(self, table, pkey, data):
            assert (table, pkey, data) == ("invc.customer", 0, {"name": "Rome"})
            return pkey

        def delete_record(self, table, pkey):
            return int(pkey == 0)

        def delete_selection(self, table, pkeys):
            return len(pkeys)

    page = DbPage()
    page.application = type("App", (), {"db": Writer()})()
    args = dict(table="invc.customer", pkey=0)
    data = page._getRecord(**args, columns=["name"])
    assert page._saveRecord(**args, data=data) == {"pkey": 0}
    data.set_item("children", Bag())
    with pytest.raises(ValueError, match="flat"):
        page._saveRecord(**args, data=data)
    assert page._deleteRecord(**args) == {"deleted": 1}
    assert page._deleteSelection(table="invc.customer", pkeys=[0, 1]) == {"deleted": 2}


def test_python_frame_form_record_uses_typed_start_key():
    builder = GramlotBuilder(collections=[
        json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
        for name in ("inputs", "layout", "grid")
    ])
    form = builder.root.div(datapath="demo").frameForm(
        frameCode="customer", datapath=".customer", store="record", table="app.customer", store_startKey=0)
    form.record.textbox(value="^.name")
    options = form.value.get_node("formStore").attr
    assert (options["handler"], options["table"], options["startKey"]) == ("record", "app.customer", 0)


def test_rpc_collection_methods_on_linked_form():
    builder = GramlotBuilder(collections=[
        json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
        for name in ("inputs", "layout", "grid")
    ])
    pane = builder.root.div(datapath="demo")
    pane.dataRpc("record_list", result_path=".rows", reload="^.reload")
    frame = pane.frameGrid(storepath=".rows", rowMode="values")
    frame.grid.struct().column("name")
    methods = dict(loadMethod="record_values", saveMethod="save_record", deleteMethod="delete_record")
    form = frame.grid.linkedForm(frameCode="record", datapath=".form", store="rpc", **methods)
    form.record.textbox(value="^.name")
    options = form.value.get_node("formStore").attr
    assert (options["handler"], options["storeType"]) == ("rpc", "Collection")
    assert methods.items() <= options.items()
    for bad in (dict(loadMethod=None), dict(saveMethod="^.method"), dict(deleteMethod=""), dict(table="notes")):
        with pytest.raises(ValueError, match="rpc store"):
            form.formStore(handler="rpc", storeType="Collection", parentStore="g", **(methods | bad))
    with pytest.raises(ValueError, match="rpc store"):
        form.formStore(handler="memory", storeType="Collection", parentStore="g", **methods)


def test_contextual_form_slots_and_page_override():
    class Owner(Page):
        def slot_save(self, bar):
            bar.button("Custom save", node_label="custom")

    builder = GramlotBuilder(page=Owner(), collections=[
        json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
        for name in ("inputs", "layout", "grid")
    ])
    pane = builder.root.div(datapath="demo")
    frame = pane.frameGrid(storepath=".rows", rowMode="values")
    form = frame.grid.linkedForm(frameCode="ticket", datapath=".form", store="memory",
                                 toolbar="navigation,*,semaphore,|,formcommands,locker")
    bar = form.toolbar.value
    assert [n.label for n in bar.get_node("navigation").value.nodes] == ["first", "prev", "next", "last"]
    assert [n.label for n in bar.get_node("formcommands").value.nodes] == ["delete", "add", "revert", "custom"]
    assert bar.get_node("formcommands.delete").value.nodes[0].attr["_ask"] == "Delete this record?"
    other = form.bottom.menu(presentation="bar", slots="dismiss,first,prev,10,next,last,discard")
    assert other.value.get_node("dismiss.button").value.nodes[0].attr["func"] == "gramlot_form.formStoreDismiss"
    assert other.value.get_node("prev.button").value.nodes[0].attr["command"] == "prev"
    with pytest.raises(ValueError, match="requires a Form"):
        frame.bottom.menu(presentation="bar", slots="navigation")
    item = pane.frameForm(frameCode="item", datapath=".item", store="memory", toolbar="")
    item.top.menu(presentation="bar", slots="locker,*,semaphore,discard,revert")
    with pytest.raises(ValueError, match="collection Form"):
        item.bottom.menu(presentation="bar", slots="next")
    with pytest.raises(ValueError, match="store with deletion"):
        item.bottom.menu(presentation="bar", slots="delete")


def test_linked_form_palette():
    builder = GramlotBuilder(page=Page(), collections=[
        json.loads(files("gramlot").joinpath(f"collections/{name}.json").read_text())
        for name in ("inputs", "layout", "grid")
    ])
    pane = builder.root.div(datapath="demo")
    grid = pane.frameGrid(storepath=".rows", rowMode="values").grid
    options = dict(frameCode="ticket", datapath=".form", store="memory",
                   handlerType="palette", attachTo=pane, toolbar="")
    with pytest.raises(ValueError, match="palette_beforeClose"):
        grid.linkedForm(**options, palette_beforeClose="override")
    with pytest.raises(ValueError, match="dialog_title"):
        grid.linkedForm(**options, dialog_title="Edit row")
    form = grid.linkedForm(**options, palette_title="Edit row")
    window = form.parent_node
    assert window.node_tag == "floatingPane"
    assert window.attr["title"] == "Edit row"
    assert window.attr["open"] == "^.controller.open"
    assert window.attr["beforeClose"] == "gramlot_form.formStoreBeforeClose"


def test_db_select_localizes_marked_model_headers_on_the_wire():
    import asyncio
    from genro_tytx import to_tytx
    from gramlot.documents import read_answer

    class Model(Database):
        def query(self, table, columns, where, order_by, limit):
            query = super().query(table, columns, where, order_by, limit)
            query.columns[1].update(name_long="Customer::[en]")
            query.columns[2].update(name_short="State::[en]", name_long="State name::[en]")
            return query

    class Server(GramlotServer):
        sourceLanguage = "en"

        @staticmethod
        def localizer(language):
            messages = {"Customer::[en]": "Cliente", "State::[en]": "Stato"}
            return lambda key: messages[key] if language == "it" else None

        def resolve_page(self, path):
            return DbPage

        def resolve_resources(self, path, cls):
            return {"css": [], "js": []}

    async def verify():
        server = Server()
        application = type("App", (), {"db": Model(), "db_capabilities": db_capabilities(base=True)})()
        server.application = application
        page_id = (await server.open_page("/")).page_id
        for language, headers in (("it", ["Cliente", "Stato"]), ("en", ["Customer", "State"])):
            request = dict(id="1", pageId=page_id, contentType="data", name="dbSelect", language=language,
                           params=dict(table="invc.customer", select_id=0, auxColumns="@state.name"))
            answer, _ = read_answer(await server.call(to_tytx(request)))
            result = answer["value"]
            assert result["headers"] == headers
            assert result["columns"] == ["name", "_state_name"]
            assert result["identifier"] == "id" and result["caption"] == "name"
            assert result["rows"] == [{"id": 0, "name": "Rome", "_state_name": None}]
        server.close_all()

    asyncio.run(verify())
