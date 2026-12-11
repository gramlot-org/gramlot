"""Trial converter: write grammar.jsonl beside each collection grammar.json."""
import glob, json, sys
from genro_tytx import to_tytx_iter, json_dumps

def records(document):
    yield {"document_format": document["document_format"], "grammar": document["grammar"],
           **({"custom_types": document["custom_types"]} if "custom_types" in document else {})}
    for name, declaration in document["abstracts"].items():
        yield {"abstract": name, "declaration": declaration}
    for name, declaration in document["elements"].items():
        yield {"element": name, "declaration": declaration}

for path in sorted(glob.glob(sys.argv[1] + "/*/grammar.json")):
    document = json.load(open(path, encoding="utf-8"))
    with open(path[:-len(".json")] + ".jsonl", "wb") as out:
        for record in to_tytx_iter(records(document)):
            out.write(json_dumps(record) + b"\n")
    print(path, "->", path[:-5] + ".jsonl")
