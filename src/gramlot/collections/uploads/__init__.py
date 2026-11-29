from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:0390c0a70e6f9ee08e44a51a3fe62e38ff34b88c2b6a0f7beb8758a2f85e1354",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
