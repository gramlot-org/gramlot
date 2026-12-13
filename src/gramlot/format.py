"""Bounded numeric patterns and temporal styles for Gramlot's formatting contract.

The translation of ``js/src/format.js``: the same functions, steps, names and error texts.
A JS ``RangeError`` is a ``ValueError``, a JS ``TypeError`` is a ``TypeError``. The ``Intl``
objects come from ``gramlot.intl``, on Babel.
"""

from __future__ import annotations

import math
import re
from datetime import date, datetime, time
from decimal import Decimal
from zoneinfo import ZoneInfo

from genro_tytx.registry import get_type_entry

from .boolean_format import boolean_display
from .color_format import COLOR_FORMATS, color_display
from .intl import IntlDateTimeFormat, IntlNumberFormat, supported_locale, utc_instant

class IntlFormatters:
    """The bounded cache of ``Intl`` objects: the module ``Map`` ``intlFormatters`` of format.js.

    Python state lives in an instance, so the owner of the formatting (a renderer) holds the cache.
    """

    def __init__(self):
        self.formatters = {}

    def intl_formatter(self, temporal, locale, options):
        """``intlFormatter`` of format.js.

        Intl construction is expensive. Reuse configuration, never formatted values or
        row data. The bound also limits retention when pages use many locales/patterns.
        """
        key = (temporal, locale, tuple(options.items()))
        formatter = self.formatters.pop(key, None)
        if formatter is None:
            format_type = IntlDateTimeFormat if temporal else IntlNumberFormat
            if supported_locale(locale) is None:
                raise ValueError(f"Unsupported format locale: {locale}")
            formatter = format_type(locale, options)
            if len(self.formatters) == 64:
                del self.formatters[next(iter(self.formatters))]
        self.formatters[key] = formatter
        return formatter


def validate_mask(mask):
    if mask is not None and (not isinstance(mask, str) or re.search(r"[{}]", mask.replace("{}", ""))):
        raise ValueError("This formatter mask supports only {} placeholders")


def apply_mask(text, mask):
    """Shared composition for formatted values and plain display text."""
    validate_mask(mask)
    return text if mask is None else mask.replace("{}", text)


def inferred_type(value):
    # TYTX's documented inference; dtype can override this ambiguity.
    entry = get_type_entry(value)
    if entry is not None and entry[0] in ("B", "D", "DHZ", "H", "N", "L", "R"):
        return entry[0]
    raise TypeError("Formatting requires finite JavaScript numbers, TYTX Decimal values or valid Date objects")


def date_object(value):
    """The instant that the JS ``Date`` of ``value`` holds; format.js has no counterpart, a ``Date`` is one.

    TYTX writes D as midnight UTC, H as 1970-01-01 UTC and a naive datetime as UTC.
    """
    if isinstance(value, datetime):
        return utc_instant(value)
    if isinstance(value, date):
        return datetime(value.year, value.month, value.day, tzinfo=ZoneInfo("UTC"))
    return datetime(1970, 1, 1, value.hour, value.minute, value.second, value.microsecond, tzinfo=ZoneInfo("UTC"))


TEMPORAL_STYLES = ("short", "medium", "long", "full")
# The bounded LDML date pattern subset (#107): the field letter and its supported lengths.
DATE_FIELDS = {"y": (1, 2, 4), "M": (1, 2, 3, 4), "d": (1, 2), "E": (1, 2, 3, 4)}
TIME_FIELDS = {"H": (1, 2), "m": (1, 2), "s": (1, 2)}


def date_pattern(pattern, dtype):
    """The fields and literals of an explicit date pattern, such as ``dd/MM/yyyy``."""
    fields = {**({} if dtype == "H" else DATE_FIELDS), **({} if dtype == "D" else TIME_FIELDS)}
    items = []
    tokens = [match[0] for match in re.finditer(r"'(?:[^']|'')+'|''|([A-Za-z])\1*|[^A-Za-z']+", pattern)]
    if "".join(tokens) != pattern:
        raise ValueError(f"Unclosed quote in date pattern: {pattern}")
    for token in tokens:
        if token == "''":
            items.append("'")
        elif token.startswith("'"):
            items.append(token[1:-1].replace("''", "'"))
        elif re.match(r"[A-Za-z]", token):
            if len(token) not in fields.get(token[0], ()):
                raise ValueError(f"Unsupported {dtype} pattern field: {token}")
            items.append({"field": token[0], "length": len(token)})
        else:
            items.append(token)
    return items


def pattern_text(value, dtype, pattern, locale, time_zone, intl_formatters):
    items = date_pattern(pattern, dtype)
    # Field values in the display zone, with Latin digits; the locale writes the digits.
    parts = intl_formatters.intl_formatter(True, "en-US", {
        "timeZone": time_zone, "hourCycle": "h23", "year": "numeric", "month": "numeric",
        "day": "numeric", "hour": "numeric", "minute": "numeric", "second": "numeric"}).format_to_parts(value)

    def number(part_type):
        return int(next(part for part in parts if part["type"] == part_type)["value"])

    def digits(field, length):
        n = {"y": number("year"), "M": number("month"), "d": number("day"), "H": number("hour"),
             "m": number("minute"), "s": number("second")}[field]
        if field == "y" and length == 2:
            n %= 100
        size = 4 if field == "y" and length == 4 else length
        return intl_formatters.intl_formatter(False, locale, {"useGrouping": False, "minimumIntegerDigits": size}).format(n)

    def text(item):
        if isinstance(item, str):
            return item
        field, length = item["field"], item["length"]
        if field == "M" and length > 2:
            return intl_formatters.intl_formatter(True, locale, {
                "timeZone": time_zone, "month": "short" if length == 3 else "long"}).format(value)
        if field == "E":
            return intl_formatters.intl_formatter(True, locale, {
                "timeZone": time_zone, "weekday": "long" if length == 4 else "short"}).format(value)
        return digits(field, length)

    return "".join(text(item) for item in items)


def temporal_text(value, dtype, options, intl_formatters):
    pattern = options.get("pattern", "short")
    locale, time_zone = options.get("locale"), options.get("timeZone")
    if not isinstance(pattern, str) or not pattern:
        raise ValueError("A temporal pattern must be a style or a date pattern")
    if dtype == "DHZ" and (not isinstance(time_zone, str) or not time_zone):
        raise TypeError("DHZ formatting currently requires an explicit timeZone")
    # Civil fields are stored in UTC by TYTX; they must not shift with display timezone.
    zone = time_zone if dtype == "DHZ" else "UTC"
    if pattern not in TEMPORAL_STYLES:
        return pattern_text(value, dtype, pattern, locale, zone, intl_formatters)
    options = {"timeZone": zone}
    if dtype != "H":
        options["dateStyle"] = pattern
    if dtype != "D":
        options["timeStyle"] = pattern
    return intl_formatters.intl_formatter(True, locale, options).format(value)


def full_year_date_pattern(locale, intl_formatters):
    """The ``short`` date pattern of a locale with a four-digit year, as legacy dijit date boxes
    (fullYear): it-IT ``dd/MM/yyyy``, en-US ``M/d/yyyy``. The dateTextBox shows its value with it.
    """
    parts = intl_formatters.intl_formatter(True, locale, {"dateStyle": "short", "timeZone": "UTC"}).format_to_parts(
        datetime(2001, 1, 2, tzinfo=ZoneInfo("UTC")))
    letters = {"year": "yyyy", "month": "M", "day": "d"}

    def letter(part):
        part_type, value = part["type"], part["value"]
        if part_type == "literal":
            return "'" + value.replace("'", "''") + "'" if re.search(r"[A-Za-z']", value) else value
        if part_type == "year":
            return "yyyy"
        if part_type in ("month", "day") and value.isdecimal():
            return letters[part_type] * len(value)
        raise ValueError(f"Unsupported short date part for {locale}: {part_type}")

    return "".join(letter(part) for part in parts)


def numeric_section(section):
    # Only decimal skeletons, sign/parenthesis affixes and one currency sign ¤ are implemented here.
    match = re.fullmatch(r"(-|\()?(¤[ \u00a0]?)?(#,##0|0+)(?:\.(0*#*))?([ \u00a0]?¤)?(\))?", section)
    if not match or (match[1] == "(") != (match[6] == ")") or (match[2] and match[5]) or section.endswith(".") \
            or (match[5] and match[4] == ""):
        raise ValueError(f"Unsupported numeric pattern section: {section}")
    fraction = match[4] or ""
    return {
        "prefix": match[1] or "", "suffix": match[6] or "",
        # The text before and after the digits that holds ¤, the currency symbol (CLDR).
        "currencyPrefix": match[2] or "", "currencySuffix": match[5] or "",
        "intl": {
            "useGrouping": "always" if match[3].startswith("#,##") else False,
            "minimumIntegerDigits": len(match[3].replace("#,##", "")),
            "minimumFractionDigits": len(fraction.replace("#", "")),
            "maximumFractionDigits": len(fraction),
        },
    }


def currency_symbol(locale, currency, intl_formatters):
    """The symbol of the ISO 4217 ``currency`` in ``locale``, as Intl writes it: ``€`` for EUR in it-IT."""
    if currency is None:
        raise TypeError("A currency pattern requires an explicit currency")
    if not isinstance(currency, str) or not re.fullmatch(r"[A-Za-z]{3}", currency):
        raise ValueError(f"Unsupported currency code: {currency}")
    parts = intl_formatters.intl_formatter(False, locale, {"style": "currency", "currency": currency.upper()}).format_to_parts(0)
    return next(part for part in parts if part["type"] == "currency")["value"]


def section_text(section, number, symbol):
    """The text of a section around the formatted digits ``number``: sign affixes and the currency symbol."""
    return (section["prefix"] + section["currencyPrefix"].replace("¤", symbol) + number
            + section["currencySuffix"].replace("¤", symbol) + section["suffix"])


def numeric_pattern(pattern):
    sections = pattern.split(";")
    if len(sections) > 3:
        raise ValueError("Numeric patterns support at most three sections")
    positive = numeric_section(sections[0])
    if positive["prefix"] or positive["suffix"]:
        raise ValueError("Positive-section affixes are not implemented")
    zero = sections[1] if len(sections) == 3 else None
    # The first slice supports the already agreed literal '-' and empty zero branch.
    if zero is not None and zero != "" and zero != "-":
        numeric_section(zero)
    # CLDR: the implicit negative section is '-' before the positive section, so the sign comes before ¤.
    negative = numeric_section(sections[-1]) if len(sections) > 1 \
        else {**positive, "prefix": "-"} if positive["currencyPrefix"] else None
    # Unicode negative sections supply affixes; digit settings come from the positive section.
    return positive, zero, negative


def format_value(value, options={}, context={}, *, intl_formatters):  # noqa: B006 - never changed, as the JS defaults
    """Internal implementation; the only public entry point is Gramlot.format.

    ``intl_formatters`` is the IntlFormatters instance that holds the bounded cache.
    """
    if isinstance(options, str):
        options = {"pattern": options}
    option_dtype = options.get("dtype") if isinstance(options, dict) else None
    # A boolean format has a segment for null (#221).
    if option_dtype == "B":
        return format_boolean(value, options, context)
    # A text value has named formats: the colour formats (#245).
    if isinstance(value, str) and (options.get("pattern") if isinstance(options, dict) else None) in COLOR_FORMATS \
            or option_dtype == "T":
        return format_text(value, options)
    # A null value bypasses both the pattern and the mask, by contract.
    if value is None:
        return ""
    if not isinstance(options, dict):
        raise TypeError("Format options must be a pattern string or an options object")
    for key in options:
        if key not in ("pattern", "locale", "mask", "dtype", "timeZone", "currency"):
            raise ValueError(f"Unsupported format option: {key}")
    options = {**options, "locale": options.get("locale") if options.get("locale") is not None else context.get("locale"),
               "timeZone": options.get("timeZone") if options.get("timeZone") is not None else context.get("timeZone")}
    dtype = inferred_type(value) if options.get("dtype") is None else options["dtype"]
    if dtype == "B":
        return format_boolean(value, options, context)
    temporal = dtype in ("D", "H", "DHZ")
    if not temporal and dtype not in ("L", "R", "N"):
        raise ValueError(f"Unsupported format dtype: {dtype}")
    if temporal:
        if not isinstance(value, (date, time)):
            raise TypeError(f"{dtype} requires a valid Date object")
        value = date_object(value)
    # A Python bool is an int; in JavaScript it is not a number.
    elif not (isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)) \
            and not (isinstance(value, Decimal) and value.is_finite()):
        raise TypeError(f"{dtype} formatting requires finite JavaScript numbers or TYTX Decimal values")
    if dtype == "L" and not (isinstance(value, int) or isinstance(value, float) and value.is_integer()):
        raise TypeError("L formatting requires an integer")
    pattern, locale, mask, currency = options.get("pattern"), options.get("locale"), options.get("mask"), options.get("currency")
    if not temporal and not isinstance(pattern, str):
        raise TypeError("Numeric formatting currently requires an explicit pattern")
    if not isinstance(locale, str) or not locale:
        raise TypeError("Formatting currently requires an explicit locale")
    validate_mask(mask)
    if temporal:
        text = temporal_text(value, dtype, options, intl_formatters)
        return apply_mask(text, mask)
    positive, zero, negative = numeric_pattern(pattern)
    formatter = intl_formatters.intl_formatter(False, locale, positive["intl"])
    # A pattern with ¤ writes the currency symbol of the currency option.
    symbol = currency_symbol(locale, currency, intl_formatters) if "¤" in pattern else ""
    decimal = isinstance(value, Decimal)
    zero_value = value == 0
    negative_value = value < 0
    # formatValue of format.js checks here that the browser formats a Decimal without precision loss.
    # Babel formats a Decimal exactly: the check has no Python counterpart.
    if zero_value and zero is not None:
        if zero == "":
            return ""
        if zero == "-":
            text = "-"
        else:
            section = numeric_section(zero)
            text = section_text(section, intl_formatters.intl_formatter(False, locale, section["intl"]).format(0), symbol)
    else:
        affix = negative if negative_value and negative else positive
        if decimal:
            number = abs(value) if negative_value and negative else value
        else:
            number = -value if negative_value and negative else (0 if value == 0 else value)
        text = section_text(affix, formatter.format(number), symbol)
    return apply_mask(text, mask)


def format_boolean(value, options, context):
    """A boolean value (true, false or null) through its format (#221): a string, or a FormattedContent
    when the segment holds elements or markup. A boolean format has no mask.
    """
    if value is not None and not isinstance(value, bool):
        raise TypeError("B formatting requires a boolean or null")
    if options.get("mask") is not None:
        raise ValueError("A boolean format has no mask")
    for key in options:
        if key not in ("pattern", "locale", "mask", "dtype", "timeZone", "currency"):
            raise ValueError(f"Unsupported format option: {key}")
    if options.get("pattern") is None:
        return "" if value is None else ("true" if value else "false")
    return boolean_display(value, options["pattern"],
                           locale=options.get("locale") if options.get("locale") is not None else context.get("locale"),
                           metaformats=context.get("metaformats"))


def format_text(value, options):
    """A text value through a named text format: the colour formats (#245). Null shows nothing."""
    for key in options:
        if key not in ("pattern", "locale", "mask", "dtype", "timeZone", "currency"):
            raise ValueError(f"Unsupported text format option: {key}")
    if options.get("mask") is not None:
        raise ValueError("A colour format has no mask")
    if value is None:
        return ""
    return color_display(value, options.get("pattern"))
