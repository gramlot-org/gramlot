"""Site-owned icon settings shared by the mounts of a configured file host."""
import json
import os
import re
from pathlib import Path
from tempfile import NamedTemporaryFile

from .files import THEMES

ASSETS = THEMES / "gramlot-index" / "phosphor"


class SiteIconSettings:
    def __init__(self, directory):
        self.directory = Path(directory)
        self.contract = json.loads((ASSETS / "preset.json").read_text())
        self.names = json.loads((ASSETS / "names.json").read_text())
        self.base = {name for group in json.loads((ASSETS / "base-groups.json").read_text()).values() for name in group}
        self.sectors = {sector for icon in self.names.values() for sector in icon.get("sectors", [])}

    def _read(self, name):
        try:
            return json.loads((self.directory / (name + ".json")).read_text())
        except FileNotFoundError:
            return None

    def _write(self, name, value):
        self.directory.mkdir(mode=0o700, parents=True, exist_ok=True)
        with NamedTemporaryFile(mode="w", dir=self.directory, delete=False) as tmp:
            try:
                json.dump(value, tmp, indent=2)
                tmp.write("\n")
                tmp.flush()
                os.replace(tmp.name, self.directory / (name + ".json"))
            finally:
                Path(tmp.name).unlink(missing_ok=True)

    def bootstrap(self, initial):
        selection = self._read("selection")
        presets = {name: preset for name in self.contract["themes"] if (preset := self._read(name)) is not None}
        for preset in presets.values():
            preset["iconHover"].pop("size", None)
            for group in ("iconSelected", "boxSelected", "iconChecked", "boxChecked"):
                preset.setdefault(group, self.contract["defaults"][group].copy())
            preset["box"].setdefault("padding", 0)
            for group in ("boxHover", "boxSelected", "boxChecked"):
                preset[group].pop("radius", None)
                preset[group].pop("padding", None)
        return {"siteIcons": (initial or {}) if selection is None else selection, "siteIconPresets": presets}

    def save_selection(self, selection):
        if not isinstance(selection, dict) or set(selection) != {"sets", "names", "assets"}:
            raise ValueError("Invalid site icon selection")
        for field, allowed in (("sets", self.sectors), ("names", self.names)):
            values = selection[field]
            if not isinstance(values, list) or not all(isinstance(v, str) and v in allowed for v in values):
                raise ValueError("Invalid site icon " + field)
        occupied = self.base.union(selection["names"])
        occupied.update(name for name, icon in self.names.items() if set(selection["sets"]).intersection(icon.get("sectors", ())))
        assets = selection["assets"]
        if not isinstance(assets, dict):
            raise ValueError("Invalid site icon assets")
        for name, url in assets.items():
            if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_-]*", name) or name in occupied:
                raise ValueError("Invalid or duplicate site icon name")
            if not isinstance(url, str) or not url or url != url.strip() or not (
                re.match(r"^(?:https?:|data:image/)", url, re.I) or
                (not re.match(r"^[a-z][a-z0-9+.-]*:", url, re.I) and re.search(r"[/.]", url))
            ):
                raise ValueError("Site artwork requires a persistent image URL")
        self._write("selection", selection)

    def save_preset(self, theme, preset):
        defaults = self.contract["defaults"]
        if theme not in self.contract["themes"] or not isinstance(preset, dict) or preset.keys() != defaults.keys():
            raise ValueError("Invalid icon theme or preset")
        for group, fields in defaults.items():
            block = preset[group]
            if not isinstance(block, dict) or block.keys() != fields.keys():
                raise ValueError("Invalid icon preset block")
            for key, default in fields.items():
                value = block[key]
                if type(value) is not type(default):
                    raise ValueError("Invalid icon preset " + key)
                if isinstance(default, str) and value not in self.contract["colors"]:
                    raise ValueError("Unknown theme color")
                if key in self.contract["limits"]:
                    low, high = self.contract["limits"][key]
                    if not low <= value <= high:
                        raise ValueError("Icon preset value outside range")
        self._write(theme, preset)
