from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="audio",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:1e26fcc4683251f21ed91bee8d591a0bb28e1058c44d9b4b9de79df08596bdd9",
    files=("assets/collection.js", "assets/implementation.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
