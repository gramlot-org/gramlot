from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:bb9e61bd63e08150a44ed2640fa0fc2b7eb43fb3aab3d1955c6cfb58888ff5b3",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json", "grammar.jsonl",),
)
