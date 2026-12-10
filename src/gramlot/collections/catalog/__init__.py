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
    build_id="sha256:9c4146dd5b60ad32af1fe0f773cbd28bd6875c4df687231c5eb3c5e41f9926bd",
    files=("assets/collection.js", "assets/index.js", "assets/styles/0.css", "commands.json", "grammar.json",),
)
