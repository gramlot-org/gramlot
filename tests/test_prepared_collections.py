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
    page_collections,
)


def artifact(tmp_path, monkeypatch):
    package = tmp_path / "prepared_example"
    (package / "assets").mkdir(parents=True)
    (package / "__init__.py").write_text("")
    content = {
        "grammar.json": json.dumps(
            {
                "document_format": {"name": "builder_grammar", "version": "1.1"},
                "grammar": {},
                "abstracts": {},
                "elements": {},
            }
        ).encode(),
        "commands.json": b'{"document_format":{"name":"gramlot_commands","version":"1.0"},"groups":{}}',
        "assets/collection.js": b"export default {};\n",
        "assets/style.css": b".sample {color:red}",
        "assets/index.js": _wrapper("__GRAMLOT_BUILD_ID__"),
    }
    metadata = {
        "name": "example",
        "grammar": "grammar.json",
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
    controls = json.loads((Path(__file__).parent / 'fixtures/collections/controls.json').read_text())
    server = GramlotServer()
    loads = []
    def collection_document(collection):
        loads.append(collection)
        return controls
    monkeypatch.setattr(server, '_collection_document', collection_document)
    return server, (mygramlot,), loads


def schema_text(schema):
    """The declarations of a schema as text, without the cache that ``_get_schema_info`` fills."""
    return repr([(node.label, sorted((k, repr(v)) for k, v in node.attr.items() if k != '_cached_info'))
                 for bag in (schema, schema['_abstracts']) for node in bag])


def test_server_shares_the_prepared_schema_but_isolates_builder_state(monkeypatch):
    from gramlot import GramlotBuilder
    server, collections, loads = controls_server(monkeypatch)
    prepared = server._prepared_builder(GramlotBuilder, collections)
    assert server._prepared_builder(GramlotBuilder, collections) is prepared
    assert len(loads) == 1
    left, right = prepared(auth=lambda rule: None), prepared(auth=lambda rule: 'not_authorized')
    assert left._schema is right._schema is prepared._class_schema
    left.root.statusText('left', required_label='Status')
    left.data['secret'] = 'left'
    right.root.statusText('right', required_label='Status')
    assert 'right' not in left.to_tytx() and 'left' not in right.to_tytx()
    assert right.data['secret'] is None
    assert left._auth is not right._auth
    assert GramlotBuilder()._schema is not prepared._class_schema


def test_a_request_that_changes_its_grammar_does_not_change_another_request(monkeypatch):
    from pathlib import Path
    from gramlot import GramlotBuilder
    server, collections, _ = controls_server(monkeypatch)
    prepared = server._prepared_builder(GramlotBuilder, collections)
    before = schema_text(prepared._class_schema)
    extra = json.loads((Path(__file__).parent / 'fixtures/collections/controls.json').read_text())
    extra['elements']['localStatus'] = extra['elements']['statusText']
    changed = prepared()
    changed.load_collection(extra)
    changed.root.localStatus('own', required_label='Status')
    changed.root.statusText('kept', required_label='Status')
    assert changed._schema is not prepared._class_schema
    other = prepared()
    with pytest.raises(AttributeError):
        other.root.localStatus('unavailable')
    assert schema_text(prepared._class_schema) == before


def test_prepared_schema_keeps_only_what_the_builder_reads(monkeypatch):
    from gramlot import GramlotBuilder
    from gramlot.collections.inputs import mygramlot
    from gramlot.server import GramlotServer
    prepared = GramlotServer()._prepared_builder(GramlotBuilder, (mygramlot,))
    node = prepared._class_schema.get_node('textbox')
    assert not {'attributes', 'documentation'} & set(node.attr)
    assert 'examples' not in node.attr['_meta']['gramlot_component']
    assert node.attr['call_args_validations']
    server, collections, _ = controls_server(monkeypatch)
    builder = server._prepared_builder(GramlotBuilder, collections)()
    with pytest.raises(ValueError, match="missing required attributes"):
        builder.root.statusText('without required_label')


def test_prepared_builders_are_separate_per_builder_class_and_collections(monkeypatch):
    from gramlot import GramlotBuilder
    from gramlot.collections.layout import mygramlot as layout
    server, collections, _ = controls_server(monkeypatch)
    class SpecializedBuilder(GramlotBuilder):
        pass
    base = server._prepared_builder(GramlotBuilder, collections)
    specialized = server._prepared_builder(SpecializedBuilder, collections)
    assert issubclass(specialized, SpecializedBuilder) and specialized is not base
    assert server._prepared_builder(GramlotBuilder, (*collections, layout)) is not base
    assert server._prepared_builder(GramlotBuilder, ()) is GramlotBuilder
    assert len(server._prepared_builders) == 3


def test_new_server_reverifies_changed_artifact(tmp_path, monkeypatch):
    from gramlot.server import GramlotServer
    descriptor, package = artifact(tmp_path, monkeypatch)
    server = GramlotServer()
    document = server._collection_document(descriptor)
    path = tmp_path / 'prepared_example/assets/collection.js'
    path.write_text('tampered')
    assert server._collection_document(descriptor) == document
    with pytest.raises(ValueError, match='fingerprint mismatch'):
        GramlotServer()._collection_document(descriptor)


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
    builder = left._prepared_builder(prepared.source_builder, left.page_collections(prepared))('main')
    prepared().main(builder.root)
    assert 'gramlot-textbox' in builder.to_tytx()


def test_selection_trial_is_a_verified_installable_core_collection():
    from gramlot.collections.selection_trial import mygramlot
    from gramlot import GramlotBuilder
    from gramlot.server import GramlotServer

    files = mygramlot.verify()
    grammar = json.loads(files['grammar.json'])
    assert {'selectionTrial', 'windowSelection'} <= grammar['elements'].keys()
    builder = GramlotServer()._prepared_builder(GramlotBuilder, (mygramlot,))()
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
    prepared = server._prepared_builder(GramlotBuilder, server.collections)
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
    assert result['names'] == prepared._schema_tag_names
    assert result['examples'] == []


def test_prepared_schema_equals_the_schema_of_a_builder_that_loads_the_collections():
    """The prepared class schema is the schema of a builder instance that loads the same collections, stripped."""
    from gramlot import GramlotBuilder
    from gramlot.server import GramlotServer
    from gramlot.server.gramlot_server import _strip_prepared_schema
    server = GramlotServer()
    prepared = server._prepared_builder(GramlotBuilder, server.collections)
    builder = GramlotBuilder()
    for collection in server.collections:
        builder.load_collection(server._collection_document(collection))
    _strip_prepared_schema(builder._schema)
    assert schema_text(prepared._class_schema) == schema_text(builder._schema)
    assert prepared._schema_tag_names == builder._schema_tag_names
    assert prepared._class_schema.get_node('menu').attr['_meta']['render_tag'] == 'gramlot-menu'
