from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="audio",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:1d70ab7c3fd3611cc8ca7cd5534232a5e6a38debd031c14adadeb0073da1dfc9",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
