from gramlot import GramlotCollection
from gramlot.collections.layout import mygramlot as _dependency_0
from gramlot.collections.tree import mygramlot as _dependency_1
from gramlot.collections.grid import mygramlot as _dependency_2
from gramlot.collections.inputs import mygramlot as _dependency_3

mygramlot = GramlotCollection(
    name="catalog",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=("assets/styles/0.css",),
    dependencies=(_dependency_0, _dependency_1, _dependency_2, _dependency_3,),
    build_id="sha256:8766e634dec0a5562347cee5ec5611e9ae74a3293c731caf554887ad2c027bff",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.jsonl",),
)
