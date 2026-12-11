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
    build_id="sha256:c1ab692c4b308098925740da8f3a6f84abe1221911296ea9adb3a92ebe76db5c",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json", "grammar.jsonl",),
)
