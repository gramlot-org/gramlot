"""Colour display of a text value through ``format`` (#245): ``color``, ``color-text``, ``color-text-name``.

The translation of the parsing part of ``js/src/color-format.js``. ``isColor``, ``computedColor`` and
``colorName`` read a browser ``document``: they have no Python counterpart. The browser module
formatted-content.js renders the swatch.
"""

from __future__ import annotations

from .boolean_format import FormattedContent

# The colour formats of a text value.
COLOR_FORMATS = frozenset({"color", "color-text", "color-text-name"})

# The CSS-wide keywords: every property accepts them, and they are not colours.
CSS_WIDE_KEYWORDS = frozenset({"inherit", "initial", "unset", "revert", "revert-layer"})


def color_display(value, format):
    """The display of a text ``value`` with a colour ``format``: a FormattedContent with one colour part."""
    if not isinstance(value, str):
        raise TypeError(f"{format} formatting requires a text value")
    if format not in COLOR_FORMATS:
        raise ValueError(f"Unsupported text format: {format}")
    if value == "":
        return ""
    return FormattedContent([{"kind": "color", "value": value, "text": format != "color",
                              "named": format == "color-text-name"}], value)
