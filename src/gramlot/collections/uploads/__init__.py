from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:77ceddfc8085c3021881ba8cf213c1535eccaa24d6a7700d344ed7a26394c24f",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
