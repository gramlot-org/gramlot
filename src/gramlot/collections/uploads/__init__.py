from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:dcf38c7bc89e5a835140c89761b50569dd5f3139cd15640e813acbb7c8e1d52e",
    files=("assets/collection.js", "assets/implementation.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
