from gramlot import GramlotCollection
from gramlot.collections.layout import mygramlot as _dependency_0
from gramlot.collections.tree import mygramlot as _dependency_1
from gramlot.collections.inputs import mygramlot as _dependency_2
from gramlot.collections.grid import mygramlot as _dependency_3

mygramlot = GramlotCollection(
    name="systools",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=("assets/styles/0.css",),
    dependencies=(_dependency_0, _dependency_1, _dependency_2, _dependency_3,),
    build_id="sha256:c0628020c2309bc4515c3993a3ad92592383f4add29ce11e954e63cc6d0b0465",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.json",),
)
