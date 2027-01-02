"""Prepared artifact integrity and declaration inheritance regressions."""

import importlib
import json
from dataclasses import replace
from typing import ClassVar

import pytest

from gramlot import GramlotCollection, Page
from gramlot.collection import (
    _fingerprint,
    _wrapper,
    collection_graph,
    grammar_document,
    page_collections,
)


def artifact(tmp_path, monkeypatch):
    package = tmp_path / "prepared_example"
    (package / "assets").mkdir(parents=True)
    (package / "__init__.py").write_text("")
    content = {
        "grammar.jsonl": json.dumps(
            {"document_format": {"name": "builder_grammar", "version": "1.1"}, "grammar": {}}
        ).encode() + b"\n",
        "commands.json": b'{"document_format":{"name":"gramlot_commands","version":"1.0"},"groups":{}}',
        "assets/collection.js": b"export default {};\n",
        "assets/style.css": b".sample {color:red}",
        "assets/index.js": _wrapper("__GRAMLOT_BUILD_ID__"),
    }
    metadata = {
        "name": "example",
        "grammar": "grammar.jsonl",
        "commands": "commands.json",
        "module": "assets/index.js",
        "css": ["assets/style.css"],
        "dependencies": [],
        "files": sorted(content),
    }
    build_id = _fingerprint(metadata, content)
    content["assets/index.js"] = _wrapper(build_id)
    for path, data in content.items():
        (package / path).write_bytes(data)
    monkeypatch.syspath_prepend(str(tmp_path))
    importlib.invalidate_caches()
    import sys

    sys.modules.pop("prepared_example", None)
    return GramlotCollection(
        **{
            **metadata,
            "package": "prepared_example",
            "build_id": build_id,
            "css": tuple(metadata["css"]),
            "dependencies": (),
            "files": tuple(metadata["files"]),
        }
    ), package


def test_fingerprint_checks_all_bytes_and_exact_wrapper(tmp_path, monkeypatch):
    descriptor, package = artifact(tmp_path, monkeypatch)
    assert descriptor.verify()["assets/style.css"] == b".sample {color:red}"
    (package / "assets/style.css").write_text(".sample {color:blue}")
    with pytest.raises(ValueError, match="fingerprint mismatch"):
        descriptor.verify()
    (package / "assets/index.js").write_text("export default {};")
    with pytest.raises(ValueError, match="invalid build wrapper"):
        descriptor.verify()


def test_resource_paths_and_inventory_are_strict(tmp_path, monkeypatch):
    descriptor, package = artifact(tmp_path, monkeypatch)
    with pytest.raises(ValueError, match="Invalid collection resource"):
        descriptor.resource("../secret")
    with pytest.raises(ValueError, match="Unlisted"):
        descriptor.resource("__init__.py")
    with pytest.raises(ValueError, match="inventory omits"):
        replace(descriptor, files=("assets/index.js",))
    (package / "assets/style.css").unlink()
    outside = tmp_path / "outside.css"
    outside.write_text("secret")
    (package / "assets/style.css").symlink_to(outside)
    with pytest.raises(ValueError, match="leaves package"):
        descriptor.verify()


def test_dependency_first_identity_and_cumulative_inheritance(tmp_path, monkeypatch):
    base, _ = artifact(tmp_path, monkeypatch)
    derived = replace(base, name="derived", dependencies=(base,))

    class Parent(Page):
        gramlots: ClassVar[list] = [base]

    class Child(Parent):
        gramlots: ClassVar[list] = [derived, base]

    assert page_collections(Child) == (base, derived)
    with pytest.raises(ValueError, match="Conflicting collection identity"):
        collection_graph([base, replace(base, package="different")])
    object.__setattr__(derived, "dependencies", (derived,))
    with pytest.raises(ValueError, match="cycle"):
        collection_graph([derived])


def controls_server(monkeypatch):
    """A GramlotServer whose collection ``inputs`` serves the grammar of the controls fixture; it counts the loads."""
    from pathlib import Path
    from gramlot.collections.inputs import mygramlot
    from gramlot.server import GramlotServer
    from genro_builders.builder._grammar_load import _declarations
    from gramlot.server import gramlot_server
    from gramlot import GramlotBuilder
    controls = json.loads((Path(__file__).parent / 'fixtures/collections/controls.json').read_text())
    # The fixture predates the data elements of GramlotBuilder; a collection declares only its own names.
    controls['elements'] = {name: value for name, value in controls['elements'].items()
                            if name not in GramlotBuilder._class_schema}
    server = GramlotServer()
    loads = []
    # This fixture replaces the actual package grammar, so give it a fresh process index.
    import weakref
    monkeypatch.setattr(gramlot_server, '_collection_index', weakref.WeakValueDictionary())
    original = gramlot_server._grammar_lines
    def grammar_lines(path):
        loads.append(path)
        if path != mygramlot.resource(mygramlot.grammar):
            yield from original(path)
            return
        yield _declarations(controls)
    monkeypatch.setattr(gramlot_server, '_grammar_lines', grammar_lines)
    return server, (mygramlot,), loads


def schema_text(schema):
    """The declarations of a schema as text, without the cache that ``_get_schema_info`` fills."""
    return repr([(node.label, sorted((k, repr(v)) for k, v in node.attr.items() if k != '_cached_info'))
                 for bag in (schema, schema['_abstracts']) for node in bag])


def test_server_shares_the_prepared_schema_but_isolates_builder_state(monkeypatch):
    from gramlot import GramlotBuilder
    server, collections, loads = controls_server(monkeypatch)
    schema, _ = server._page_schema(GramlotBuilder, collections)
    left = server._page_builder(GramlotBuilder, collections, auth=lambda rule: None)
    right = server._page_builder(GramlotBuilder, collections, auth=lambda rule: 'not_authorized')
    assert len(loads) == 1
    assert left._schema is right._schema is schema
    left.root.statusText('left', required_label='Status')
    left.data['secret'] = 'left'
    right.root.statusText('right', required_label='Status')
    assert 'right' not in left.to_tytx() and 'left' not in right.to_tytx()
    assert right.data['secret'] is None
    assert left._auth is not right._auth
    assert GramlotBuilder()._schema is not schema


def test_a_request_that_changes_its_grammar_does_not_change_another_request(monkeypatch):
    from pathlib import Path
    from gramlot import GramlotBuilder
    server, collections, _ = controls_server(monkeypatch)
    schema, _ = server._page_schema(GramlotBuilder, collections)
    before = schema_text(schema)
    extra = json.loads((Path(__file__).parent / 'fixtures/collections/controls.json').read_text())
    extra['elements'] = {'localStatus': extra['elements']['statusText']}
    changed = server._page_builder(GramlotBuilder, collections)
    changed.load_collection(extra)
    changed.root.localStatus('own', required_label='Status')
    changed.root.statusText('kept', required_label='Status')
    assert changed._schema is not schema
    other = server._page_builder(GramlotBuilder, collections)
    with pytest.raises(AttributeError):
        other.root.localStatus('unavailable')
    assert schema_text(schema) == before


def test_prepared_schema_keeps_only_what_the_builder_reads(monkeypatch):
    from gramlot import GramlotBuilder
    from gramlot.collections.inputs import mygramlot
    from gramlot.server import GramlotServer
    schema, _ = GramlotServer()._page_schema(GramlotBuilder, (mygramlot,))
    node = schema.get_node('textbox')
    assert not {'attributes', 'documentation'} & set(node.attr)
    assert 'examples' not in node.attr['_meta']['gramlot_component']
    assert node.attr['call_args_validations']
    server, collections, _ = controls_server(monkeypatch)
    builder = server._page_builder(GramlotBuilder, collections)
    with pytest.raises(ValueError, match="missing required attributes"):
        builder.root.statusText('without required_label')


def test_page_schemas_are_separate_per_builder_class_and_collections(monkeypatch):
    from gramlot import GramlotBuilder
    from gramlot.collections.layout import mygramlot as layout
    server, collections, loads = controls_server(monkeypatch)
    class SpecializedBuilder(GramlotBuilder):
        pass
    base = server._page_schema(GramlotBuilder, collections)
    assert server._page_schema(GramlotBuilder, collections) is base
    assert server._page_schema(SpecializedBuilder, collections) is not base
    assert server._page_schema(GramlotBuilder, (*collections, layout)) is not base
    assert server._page_builder(GramlotBuilder, ())._schema is GramlotBuilder._class_schema
    assert len(server._page_schemas) == 3
    assert len(loads) == 2


def test_a_collection_replaces_a_class_element_only_when_its_html_element_stays_reachable(monkeypatch):
    from gramlot import GramlotBuilder
    from gramlot.collections.grid import mygramlot as grid
    from gramlot.collections.layout import mygramlot as layout
    from gramlot.server import GramlotServer
    server = GramlotServer()
    schema, _ = server._page_schema(GramlotBuilder, (layout, grid))
    assert schema.get_node('dialog').attr is not GramlotBuilder._class_schema.get_node('dialog').attr
    assert schema.get_node('html_dialog') is not None and schema.get_node('html_colgroup') is not None
    from gramlot.server._collection_schema import CollectionSchema
    abstracts, elements = server._collection_schema(grid).sections
    duplicate = CollectionSchema((abstracts, (*elements, ('span', dict(elements)['colgroup']))))
    monkeypatch.setattr(server, '_collection_schema', lambda collection: duplicate)
    with pytest.raises(ValueError, match="'span' is already declared by GramlotBuilder"):
        GramlotServer._page_schema(server, GramlotBuilder, (grid,))


def test_server_loads_a_collection_grammar_once_without_a_fingerprint_check(tmp_path, monkeypatch):
    """Amendment 11.160: the server does not recompute the fingerprint; the browser checks the buildId."""
    from gramlot.server import GramlotServer
    descriptor, package = artifact(tmp_path, monkeypatch)
    server = GramlotServer()
    schema = server._collection_schema(descriptor)
    (package / 'assets/collection.js').write_text('tampered')
    assert server._collection_schema(descriptor) is schema
    assert GramlotServer()._collection_schema(descriptor) is schema
    other = replace(descriptor, build_id='sha256:' + '1' * 64)
    assert GramlotServer()._collection_schema(other) is not schema


def test_environment_page_has_all_included_collections_without_changing_module_class():
    from gramlot import Page
    from gramlot.collections.inputs import mygramlot as inputs
    from gramlot.collections.layout import mygramlot as layout
    from gramlot.server import GramlotServer
    from gramlot.collection import page_collections

    class Example(Page):
        def main(self, root):
            root.div(lbl='Name').textBox(value='^.name')

    left = GramlotServer(collections=[inputs, layout])
    right = GramlotServer(collections=[layout])
    prepared = left._environment_page(Example)
    assert prepared is left._environment_page(Example)
    assert issubclass(prepared, Example)
    assert page_collections(prepared) == left.collections
    assert page_collections(right._environment_page(Example)) == right.collections
    assert not page_collections(Example)
    builder = left._page_builder(prepared.source_builder, left.page_collections(prepared), 'main')
    prepared().main(builder.root)
    assert 'gramlot-textbox' in builder.to_tytx()


def test_selection_trial_is_a_verified_installable_core_collection():
    from gramlot.collections.selection_trial import mygramlot
    from gramlot import GramlotBuilder
    from gramlot.server import GramlotServer

    files = mygramlot.verify()
    grammar = grammar_document(files['grammar.jsonl'])
    from gramlot.collections.grid import mygramlot as grid
    assert 'selectionTrial' in grammar['elements']
    assert 'windowSelection' not in grammar['elements']
    assert 'windowSelection' in grammar_document(grid.verify()['grammar.jsonl'])['elements']
    builder = GramlotServer()._page_builder(GramlotBuilder, (mygramlot,))
    builder.root.selectionTrial(url='/gramlot/selection-trial', method='records',
                                limit='100', result='^.selection')
    assert 'gramlot-selection-trial' in builder.to_tytx()


def test_python_and_js_servers_prepare_the_same_elements():
    """Both servers prepare the standard collections into the same element names, without the examples."""
    import subprocess
    from pathlib import Path
    from gramlot import GramlotBuilder
    from gramlot.server import GramlotServer
    server = GramlotServer()
    _, tag_names = server._page_schema(GramlotBuilder, server.collections)
    module = (Path(__file__).parents[1] / 'js/src/server/gramlot-server.js').as_uri()
    builder_module = (Path(__file__).parents[1] / 'js/src/builder/gramlot-builder.js').as_uri()
    script = f'''
        const {{GramlotServer}} = await import({json.dumps(module)});
        const {{GramlotBuilder}} = await import({json.dumps(builder_module)});
        const server = new GramlotServer();
        const Prepared = server.preparedBuilder(GramlotBuilder, server.collections);
        const schema = Prepared._classSchema;
        console.log(JSON.stringify({{names: Prepared._tagNames, examples: Object.keys(schema)
            .filter(name => Object.hasOwn(schema[name]._meta?.gramlot_component ?? {{}}, 'examples'))}}));
    '''
    result = json.loads(subprocess.run(['node', '--input-type=module', '-e', script], check=True,
                                       capture_output=True, text=True).stdout)
    assert result['names'] == tag_names
    assert result['examples'] == []


def test_page_schema_equals_the_schema_of_a_builder_that_loads_the_collections():
    """The page schema is the schema of a builder instance that loads the same collections, stripped."""
    from gramlot import GramlotBuilder
    from gramlot.server import GramlotServer
    from gramlot.server.gramlot_server import _strip_prepared_schema
    server = GramlotServer()
    schema, tag_names = server._page_schema(GramlotBuilder, server.collections)
    builder = GramlotBuilder()
    for collection in server.collections:
        builder.load_collection(grammar_document(collection.resource(collection.grammar).read_bytes()))
    _strip_prepared_schema(builder._schema)
    from gramlot.server._collection_schema import CollectionSchema
    assert CollectionSchema.compile(schema) == CollectionSchema.compile(builder._schema)
    assert tag_names == builder._schema_tag_names
    assert schema.get_node('menu').attr['_meta']['render_tag'] == 'gramlot-menu'


def test_concurrent_servers_share_only_frozen_collection_data(monkeypatch):
    from concurrent.futures import ThreadPoolExecutor
    from threading import Barrier
    from gramlot import GramlotBuilder
    from gramlot.server import GramlotServer

    first, collections, loads = controls_server(monkeypatch)
    servers = [first, GramlotServer(), GramlotServer(), GramlotServer()]
    ready = Barrier(8)

    def build(i):
        ready.wait(timeout=10)
        builder = servers[i % 4]._page_builder(GramlotBuilder, collections)
        builder.root.statusText(str(i), required_label='Status')
        builder.data['owner'] = i
        return builder

    with ThreadPoolExecutor(8) as pool:
        builders = list(pool.map(build, range(8)))
    assert len(loads) == 1
    assert len({id(b._schema) for b in builders}) == 4
    assert [b.data['owner'] for b in builders] == list(range(8))
    nodes = [b._schema.get_node('statusText') for b in builders[:4]]
    assert len({id(n.attr) for n in nodes}) == 4
    assert len({id(n.attr['_cached_info']) for n in nodes}) == 4
    shared = nodes[0].attr['call_args_validations']
    assert all(n.attr['call_args_validations'] is shared for n in nodes)
    with pytest.raises(TypeError):
        shared['required_label'] = None
    nodes[0].attr['_cached_info']['local'] = True
    assert all('local' not in n.attr['_cached_info'] for n in nodes[1:])


def test_failed_build_is_not_cached_and_last_server_releases_schema(tmp_path, monkeypatch):
    import gc
    import weakref
    from gramlot.server import GramlotServer

    descriptor, package = artifact(tmp_path, monkeypatch)
    server = GramlotServer()
    path = package / descriptor.grammar
    data = path.read_bytes()
    path.write_bytes(b'not JSON\n')
    with pytest.raises(ValueError):
        server._collection_schema(descriptor)
    path.write_bytes(data)
    ref = weakref.ref(server._collection_schema(descriptor))
    assert ref() is not None
    del server
    gc.collect()
    assert ref() is None


def test_prepared_frame_grid_routes_view_store_to_grid():
    """Configured views must not silently become browser-local on a prepared server."""
    from gramlot import GramlotBuilder
    from gramlot.collections.grid import mygramlot as grid
    from gramlot.collections.layout import mygramlot as layout
    from gramlot.server import GramlotServer

    builder = GramlotServer()._page_builder(GramlotBuilder, (layout, grid))
    frame = builder.root.frameGrid(storepath='.rows', rowMode='attributes', viewStore='views')
    assert frame.grid.attr['viewStore'] == 'views'
    assert 'viewStore' not in frame.grid.parent_node.parent_node.attr


def test_implicit_buttons_and_shipped_grammars_exclude_authoring_material():
    from importlib.resources import files
    from gramlot import GramlotBuilder

    collections = files('gramlot') / 'collections'
    standard = json.loads((collections / 'standard.json').read_text())
    for name in ['buttons', *standard, 'barcodes', 'typst']:
        grammar = json.loads((collections / (name + '.json')).read_text())
        for component, spec in grammar['elements'].items():
            assert spec['doc'] is None, component
            meta = spec['_meta']
            if 'data_element' in meta:
                assert 'examples' not in meta, component
            else:
                assert 'examples' not in meta['gramlot_component'], component
    builder = GramlotBuilder()
    builder.root.button('Start')
    wire = builder.to_tytx()
    assert 'Count button presses' not in wire
    assert '"examples"' not in wire
