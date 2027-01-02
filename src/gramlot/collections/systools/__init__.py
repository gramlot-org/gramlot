from gramlot import GramlotCollection
from gramlot.collections.layout import mygramlot as _dependency_0
from gramlot.collections.tree import mygramlot as _dependency_1
from gramlot.collections.inputs import mygramlot as _dependency_2
from gramlot.collections.grid import mygramlot as _dependency_3

mygramlot = GramlotCollection(
    name="systools",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=("assets/styles/0.css",),
    dependencies=(_dependency_0, _dependency_1, _dependency_2, _dependency_3,),
    build_id="sha256:fac418f0a3856a0ac4befa83270c73123c1d65a76fca7c326e65556b68bef697",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.jsonl",),
)
