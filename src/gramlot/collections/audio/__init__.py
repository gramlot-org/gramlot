from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="audio",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:59eb8808204198e634b8376fb4e732e031e1feae98547a856394b4b45039a824",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
