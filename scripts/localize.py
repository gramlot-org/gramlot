"""Synchronize declared controls and core package messages before runtime bundling."""
import json
from pathlib import Path

from gramlot.localization import build, standard_signatures

ROOT = Path(__file__).resolve().parents[1]
manifest = ROOT / "js/scripts/control-messages.json"

if __name__ == "__main__":
    modules = json.loads(manifest.read_text(encoding="utf-8"))
    schema = standard_signatures()
    labels = [(module, text) for module, texts in modules.items() for text in texts]
    labels.extend((f"default:{tag}.{name}", text) for tag, spec in schema.items()
                  for name, text in spec["defaults"].items()
                  if text.strip() and not text.startswith(("^", "=")))
    raise SystemExit(build(ROOT / "src/gramlot", declarations=labels, schema=schema))
