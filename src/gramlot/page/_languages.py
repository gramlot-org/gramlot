"""Language selector labels, read once on first use."""

import json
from importlib.resources import files

LANGUAGE_NAMES = json.loads(files(__package__).joinpath("languages.json").read_text(encoding="utf-8"))
