from gramlot import GramlotCollection

mygramlot = GramlotCollection(
    name="chat",
    package=__package__,
    grammar="grammar.json",
    commands="commands.json",
    module="assets/index.js",
    css=(),
    dependencies=(),
    build_id="sha256:67436fcc5b08d22f544be01ba0c6b165d330be31e7616e9f32607503561bb42b",
    files=("assets/collection.js", "assets/index.js", "commands.json", "grammar.json",),
)
