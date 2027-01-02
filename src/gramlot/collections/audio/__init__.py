from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="audio",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:4eee29d103105bf57798f788b20845691eec5708292cb44763f165a49901b5f0",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
