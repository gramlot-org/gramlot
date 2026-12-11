from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="audio",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:56d49e2fa04c1b7c3b0e04cd61e163d1abe630bfcfcc649d1341624ad9d3ea50",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json", "grammar.jsonl",),
)
