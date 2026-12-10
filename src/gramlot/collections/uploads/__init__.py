from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:db7662366e9cf2b804e7763435a11ad88286d4f59eb90585773a109f9a92772d",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
