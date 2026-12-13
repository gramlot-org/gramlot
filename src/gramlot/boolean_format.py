"""Boolean display through ``format`` (#221): metaformats, segments and the parts of a segment.

The translation of ``js/src/boolean-format.js``: the same functions, steps, names and error texts.
A JS ``RangeError`` or ``Error`` is a ``ValueError``, a JS ``TypeError`` is a ``TypeError``.
Pure parsing; the browser module formatted-content.js builds the DOM of a FormattedContent.
"""

from __future__ import annotations

import re
from types import MappingProxyType

# The metaformats of Gramlot, the two of legacy GenroPy (``gnrformatter.format_B``).
STANDARD_METAFORMATS = MappingProxyType({
    "semaphore": "{icon:'circle', icon_color:'var(--gramlot-success)'};"
                 "{icon:'circle', icon_color:'var(--gramlot-error)'};{icon:'circle', icon_color:'grey'}",
    "tick": "{icon:'confirm'};",
})

NAME_PATTERN = re.compile(r"[A-Za-z][A-Za-z0-9_-]*")
ELEMENT_TAGS = frozenset({"span", "div", "img"})


class MetaformatRegistry:
    """The metaformat names of one page: the standard ones and the ones added by the page (``addMetaformat``)."""

    def __init__(self):
        self._custom = {}

    def add(self, name, format):
        if not isinstance(name, str) or not NAME_PATTERN.fullmatch(name):
            raise TypeError(f"Invalid metaformat name: {name}")
        if not isinstance(format, str):
            raise TypeError(f"Metaformat {name} must be a format string")
        if name in STANDARD_METAFORMATS or name in self._custom:
            raise ValueError(f"Duplicate metaformat: {name}")
        self._custom[name] = format

    def resolve(self, name):
        format = self._custom.get(name, STANDARD_METAFORMATS.get(name))
        if format is None:
            raise ValueError(f"Unknown metaformat: #{name}")
        return format

    def definitions(self):
        return dict(self._custom)

    def receive(self, definitions):
        """Repeated Source responses may carry the same declaration; conflicting definitions fail."""
        if not isinstance(definitions, dict):
            raise TypeError("Invalid metaformat definitions")
        for name, format in definitions.items():
            if self._custom.get(name) == format:
                continue
            self.add(name, format)


def boolean_segments(format):
    """The segments of a boolean format: ``true``, ``true;false`` or ``true;false;null``.

    ``;`` splits outside ``[ ]`` and outside a ``{...}`` dict; ``[[`` and ``]]`` are literal brackets.
    """
    segments = [""]
    group, depth, quote = False, 0, None
    index = 0
    while index < len(format):
        char = format[index]
        following = format[index + 1] if index + 1 < len(format) else ""
        if depth > 0:
            segments[-1] += char
            if quote:
                if char == "\\":
                    segments[-1] += following
                    index += 1
                elif char == quote:
                    quote = None
            elif char in ("'", '"'):
                quote = char
            elif char == "{":
                depth += 1
            elif char == "}":
                depth -= 1
            index += 1
            continue
        if char in ("[", "]") and following == char:
            segments[-1] += char
            index += 1
        elif char == "[" and not group:
            group = True
        elif char == "]" and group:
            group = False
        elif char == ";" and not group:
            segments.append("")
        else:
            if char == "{":
                depth = 1
            segments[-1] += char
        index += 1
    if len(segments) > 3:
        raise ValueError(f"A boolean format has 1 to 3 segments: {format}")
    return segments


def dict_end(text, start):
    """The end index (exclusive) of the ``{...}`` that opens at ``start``, or -1. Quotes may hold braces."""
    depth, quote = 0, None
    index = start
    while index < len(text):
        char = text[index]
        if quote:
            if char == "\\":
                index += 1
            elif char == quote:
                quote = None
        elif char in ("'", '"'):
            quote = char
        elif char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                return index + 1
        index += 1
    return -1


SCALAR = re.compile(r"(true|false|null|-?\d+(?:\.\d+)?)", re.ASCII)
KEY = re.compile(r"[A-Za-z_][A-Za-z0-9_]*")
# The Python value that tells a value that does not parse: the JS ``undefined``.
UNDEFINED = object()


def parse_dict(text):
    """The object of a ``{key:'value', ...}`` text, in the form of a JavaScript object literal:
    keys bare or quoted; values quoted strings, numbers, true, false or null. None when it does not parse.
    """
    index = 0

    def at(position):
        return text[position] if position < len(text) else ""

    def space():
        nonlocal index
        while at(index) and at(index).isspace():
            index += 1

    def quoted():
        nonlocal index
        quote = text[index]
        value = ""
        index += 1
        while index < len(text):
            char = text[index]
            if char == "\\":
                index += 1
                value += at(index)
            elif char == quote:
                index += 1
                return value
            else:
                value += char
            index += 1
        return UNDEFINED

    def scalar():
        nonlocal index
        if at(index) in ("'", '"'):
            return quoted()
        match = SCALAR.match(text, index)
        if not match:
            return UNDEFINED
        index += len(match[0])
        if match[1] in ("true", "false", "null"):
            return {"true": True, "false": False, "null": None}[match[1]]
        # The JS Number: one numeric type.
        number = float(match[1])
        return int(number) if number.is_integer() else number

    result = {}
    space()
    if at(index) != "{":
        return None
    index += 1
    space()
    if at(index) == "}":
        index += 1
    else:
        while True:
            space()
            if at(index) in ("'", '"'):
                key = quoted()
            else:
                match = KEY.match(text, index)
                key = match[0] if match else None
                if key:
                    index += len(key)
            if key is UNDEFINED or not key or key in result:
                return None
            space()
            if at(index) != ":":
                return None
            index += 1
            space()
            value = scalar()
            if value is UNDEFINED:
                return None
            result[key] = value
            space()
            if at(index) == ",":
                index += 1
                continue
            if at(index) == "}":
                index += 1
                break
            return None
    space()
    return result if index == len(text) else None


def segment_parts(segment):
    """The parts of one segment, in order: ``{kind:'text', text}`` and ``{kind:'element', tag, attrs}``.

    A ``{...}`` that does not parse as a dict stays text; a dict with a tag outside span/div/img/false is an error.
    """
    parts = []
    text = ""
    index = 0
    while index < len(segment):
        end = dict_end(segment, index) if segment[index] == "{" else -1
        parsed = parse_dict(segment[index:end]) if end > 0 else None
        if not parsed:
            text += segment[index]
            index += 1
            continue
        if text:
            parts.append({"kind": "text", "text": text})
            text = ""
        attrs = dict(parsed)
        tag = attrs.pop("tag", "span")
        if tag is not False and tag not in ELEMENT_TAGS:
            raise ValueError(f"A boolean format element is span, div, img or false, not {tag}")
        parts.append({"kind": "element", "tag": tag, "attrs": attrs})
        index = end
    if text:
        parts.append({"kind": "text", "text": text})
    return parts


# The accessible name of a segment without text, by language (decision 7 of #221).
BOOLEAN_TEXTS = MappingProxyType({
    "en": {"true": "true", "false": "false", "null": "not assigned"},
    "it": {"true": "vero", "false": "falso", "null": "non assegnato"},
})


def boolean_text(value, locale):
    """The localized word of a boolean value: true, false or not assigned."""
    texts = BOOLEAN_TEXTS.get(str(locale if locale is not None else "en").split("-")[0].lower(), BOOLEAN_TEXTS["en"])
    return texts["null" if value is None else ("true" if value else "false")]


class FormattedContent:
    """A formatted value with parts that are not plain text: the browser module formatted-content.js renders it."""

    __slots__ = ("parts", "name")

    def __init__(self, parts, name):
        object.__setattr__(self, "parts", parts)
        # The localized word read when the segment has no text.
        object.__setattr__(self, "name", name)

    def __setattr__(self, name, value):
        # Object.freeze of boolean-format.js.
        raise AttributeError("FormattedContent is frozen")


def boolean_display(value, format, *, locale=None, metaformats=None):
    """The display of a boolean ``value`` (true, false or None) with ``format``: a string when the
    chosen segment is plain text, otherwise a FormattedContent.
    """
    if not isinstance(format, str):
        raise TypeError("A boolean format is a string")
    if format.startswith("#"):
        if not metaformats:
            raise ValueError(f"Unknown metaformat: {format}")
        format = metaformats.resolve(format[1:])
    segments = boolean_segments(format)
    segment = segments[0] if value is True else (segments[1] if len(segments) > 1 else "") if value is False \
        else (segments[2] if len(segments) > 2 else "")
    parts = segment_parts(segment)
    if all(part["kind"] == "text" and not re.search(r"[<>]", part["text"]) for part in parts):
        return "".join(part["text"] for part in parts)
    return FormattedContent(parts, boolean_text(value, locale))
