from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:de7ac7dd67fae01d46063764b3b9729277a131004f153f31471b5cc5c70802d6",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
