"""The attribute families of legacy ``objectExtract`` (``gnrlang.js:709``), as ``objectExtract`` of the
JS core (``js/src/object-extract.js``)."""

from __future__ import annotations

from typing import Any


def object_extract(obj: dict[str, Any], keys: str, *, pop: bool = True, slice: bool = True) -> dict[str, Any]:
    """The entries of ``obj`` named by ``keys``, as a new dict.

    ``keys`` is a prefix followed by ``*`` (``'tooltip_*'``: every entry whose name starts with
    ``tooltip_``, named without the prefix unless ``slice`` is false) or a comma-separated list of
    names (``'width, height'``: the names present in ``obj``). The extracted entries leave ``obj``
    unless ``pop`` is false.
    """
    if keys.endswith("*"):
        prefix = keys[:-1]
        names = [name for name in obj if name.startswith(prefix)]
        result = {(name[len(prefix):] if slice else name): obj[name] for name in names}
    else:
        names = [name for name in (key.strip() for key in keys.split(",")) if name in obj]
        result = {name: obj[name] for name in names}
    if pop:
        for name in names:
            del obj[name]
    return result
