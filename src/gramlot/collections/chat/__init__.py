from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="chat",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:d5024b75bf22d150e1c8921d1311bbb7958e9f2eedde67c9e3163fe36cad1ced",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
