from gramlot import GramlotCollection
from gramlot.collections.inputs import mygramlot as _dependency_0
from gramlot.collections.layout import mygramlot as _dependency_1

mygramlot = GramlotCollection(
    name="drawing",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(_dependency_0, _dependency_1,),
    build_id="sha256:b6824f221d431179f180c5cd238c815c015061ca014a302371cf776a377c833e",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
