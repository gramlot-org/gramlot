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
    css=(),
    dependencies=(_dependency_0, _dependency_1, _dependency_2, _dependency_3, _dependency_4,),
    build_id="sha256:d80396cc03e1118787524c7b8789fa68523d9cfb9021b6b70f348d0bd20d6326",
    files=("assets/collection.js", "assets/implementation.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
