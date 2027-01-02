from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="chat",
    package=__package__,
    grammar="grammar.jsonl",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:d8171612638bf8a4dfbcdbccbaf7209baf7fb668d6a745bcefbcc2bcd4274281",
    files=("assets/collection.js", "assets/implementation.js", "assets/index.js", "commands.json", "grammar.jsonl",),
)
