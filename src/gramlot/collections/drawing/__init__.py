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
    build_id="sha256:28384604faf300e14af8bf5d71e976c7f4683597e7fc0b453571024755f754ce",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
