from gramlot import GramlotCollection
from gramlot.collections.inputs import mygramlot as _dependency_0
from gramlot.collections.layout import mygramlot as _dependency_1

mygramlot = GramlotCollection(
    name="drawing",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(_dependency_0, _dependency_1,),
    build_id="sha256:6bc22e9e28f86f6d2ff768454bae8f7897691faa5f0403e2504fd037482a4e57",
    files=("assets/collection.js", "assets/files/dc672b829e054d6c102da8776d327f26f27edc1f88740c1878a7ca5b9f74da73-lean-qr.txt", "assets/index.js", "assets/libraries/leanQr.js", "commands.json", "grammar.jsonl",),
)
