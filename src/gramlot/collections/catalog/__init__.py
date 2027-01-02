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
    build_id="sha256:e600720a694d813d258a2a7d20b881cad438710c4f11aee37fff39c84cb93fc8",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
