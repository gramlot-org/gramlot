from gramlot import GramlotCollection
from gramlot.collections.layout import mygramlot as _dependency_0
from gramlot.collections.tree import mygramlot as _dependency_1

mygramlot = GramlotCollection(
    name="catalog",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(_dependency_0, _dependency_1,),
    build_id="sha256:4014678fbad1e170447938bbb71335467a3f2060b72a7d06aa983f565d50f8ff",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
