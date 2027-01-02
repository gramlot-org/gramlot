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
    build_id="sha256:14524d5b8d56a9c787019dd440ce241a27581892591bcc04c71a9ec15a1a66b0",
    files=("assets/collection.js", "assets/files/dc672b829e054d6c102da8776d327f26f27edc1f88740c1878a7ca5b9f74da73-lean-qr.txt", "assets/implementation.js", "assets/index.js", "assets/libraries/leanQr.js", "commands.json", "grammar.jsonl",),
)
