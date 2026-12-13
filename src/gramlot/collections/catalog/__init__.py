from gramlot import GramlotCollection
from gramlot.collections.layout import mygramlot as _dependency_0
from gramlot.collections.tree import mygramlot as _dependency_1
from gramlot.collections.grid import mygramlot as _dependency_2
from gramlot.collections.inputs import mygramlot as _dependency_3
from gramlot.collections.systools import mygramlot as _dependency_4

mygramlot = GramlotCollection(
    name="catalog",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=("assets/styles/0.css",),
    dependencies=(_dependency_0, _dependency_1, _dependency_2, _dependency_3, _dependency_4,),
    build_id="sha256:2c5391c82866f7df92aca73e4d389fc602aea01be8626b15807c0e6eb20389be",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.jsonl",),
)
