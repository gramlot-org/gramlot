from gramlot import GramlotCollection
from gramlot.collections.layout import mygramlot as _dependency_0
from gramlot.collections.tree import mygramlot as _dependency_1
from gramlot.collections.grid import mygramlot as _dependency_2
from gramlot.collections.inputs import mygramlot as _dependency_3

mygramlot = GramlotCollection(
    name="catalog",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=("assets/styles/0.css",),
    dependencies=(_dependency_0, _dependency_1, _dependency_2, _dependency_3,),
    build_id="sha256:6e5351885495d800cab873f0ce2958833c6121c045b9179bcbefa6b1113935ea",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.json", "grammar.jsonl",),
)
