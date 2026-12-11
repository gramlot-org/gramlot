from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="chat",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:4c9d51a19180a9ac9eff223f38e10b57195e60c7055daf2324640702b9a8d0fd",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json", "grammar.jsonl",),
)
