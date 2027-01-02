from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="chat",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:82f49cc2d5ad36c16ab78f7ca5a56d7d8d2d70d83f3d64cad87948dc183adee6",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
