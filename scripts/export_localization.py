"""Export a private grammar for the static collector."""
import json
import sys

from gramlot.localization import observations, signatures, standard_signatures

__all__ = ["observations", "signatures"]

if __name__ == "__main__":
    json.dump(standard_signatures(), sys.stdout, ensure_ascii=False, indent=2)
