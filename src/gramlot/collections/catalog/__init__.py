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
    build_id="sha256:0fd418f945f5e3f4ae04294a4fd24ca1f9222dddc7fb771d76419c9c80e4f5bb",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.json",),
)
