"""Refresh the hosted Phosphor artwork from the official @phosphor-icons/core tarball."""
import argparse
import hashlib
import json
from pathlib import Path
import tarfile

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "themes/gramlot-index/phosphor"
VERSION = "2.1.1"
SHA256 = "313332be6190b724da24107addd781799b48bf76b13963f24501112ffe1baadd"


def prepare(archive):
    if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
        raise ValueError(f"Expected @phosphor-icons/core {VERSION}")
    names = json.loads((DEST / "names.json").read_text())
    with tarfile.open(archive, "r:gz") as package:
        for name, entry in names.items():
            for weight in ("regular", "fill", "thin", "light", "bold"):
                suffix = "" if weight == "regular" else "-" + weight
                source = f"assets/{weight}/{entry['source']}{suffix}.svg"
                svg = package.extractfile("package/" + source).read().decode().strip()
                start, body = svg.split(">", 1)
                # The standalone image also needs readable ink when displayed without a CSS mask.
                start += ' style="color-scheme:light dark;color:ButtonText">'
                if "rotate" in entry:
                    body = f'<g transform="rotate({entry["rotate"]} 128 128)">' + body.removesuffix("</svg>") + "</g></svg>"
                notice = f"<!-- Phosphor Icons {VERSION}: {source}. MIT; see LICENSE. -->"
                directory = DEST if weight in ("regular", "fill") else DEST / "weights"
                directory.mkdir(exist_ok=True)
                (directory / f"{name}{suffix}.svg").write_text(start + notice + body + "\n")
        (DEST / "LICENSE").write_bytes(package.extractfile("package/LICENSE").read())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    prepare(parser.parse_args().archive)
