from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="uploads",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:17fee5eb79f5142a808af09810151b410a7d479333dcbd130757cad72df42f0f",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
