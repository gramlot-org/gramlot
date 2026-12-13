"""The Python counterpart of the ECMA-402 ``Intl`` objects that ``js/src/format.js`` uses, on Babel.

``format.js`` calls ``Intl.NumberFormat`` and ``Intl.DateTimeFormat`` with a small set of options.
This module gives the same two objects for these options only; another option is an error. Babel
and the browser both read CLDR, so the locale data is the same, apart from the CLDR version.
"""

from __future__ import annotations

import copy
import decimal
from zoneinfo import ZoneInfo

from babel import Locale, UnknownLocaleError
from babel.dates import DateTimeFormat as BabelDateTimeFormat
from babel.dates import tokenize_pattern
from babel.numbers import format_currency, get_currency_symbol, get_minus_sign_symbol

# Intl.NumberFormat options that format.js passes.
NUMBER_OPTIONS = ("useGrouping", "minimumIntegerDigits", "minimumFractionDigits", "maximumFractionDigits", "style", "currency")
# Intl.DateTimeFormat options that format.js passes.
DATE_TIME_OPTIONS = ("timeZone", "hourCycle", "year", "month", "day", "hour", "minute", "second", "weekday",
                     "dateStyle", "timeStyle")
# The LDML field of each Intl.DateTimeFormat component option and value.
DATE_TIME_FIELDS = {
    ("year", "numeric"): "y", ("month", "numeric"): "M", ("day", "numeric"): "d",
    ("hour", "numeric"): "H", ("minute", "numeric"): "m", ("second", "numeric"): "s",
    ("month", "short"): "LLL", ("month", "long"): "LLLL", ("weekday", "short"): "ccc", ("weekday", "long"): "cccc",
}
# The formatToParts type of each LDML field letter.
PART_TYPES = {
    "G": "era", "y": "year", "Y": "year", "u": "year", "M": "month", "L": "month", "d": "day",
    "E": "weekday", "e": "weekday", "c": "weekday", "a": "dayPeriod", "b": "dayPeriod", "B": "dayPeriod",
    "h": "hour", "H": "hour", "K": "hour", "k": "hour", "m": "minute", "s": "second",
    "z": "timeZoneName", "Z": "timeZoneName", "v": "timeZoneName", "V": "timeZoneName",
    "O": "timeZoneName", "x": "timeZoneName", "X": "timeZoneName",
}


def supported_locale(locale):
    """The Babel locale of a BCP 47 ``locale``, as ``Intl.supportedLocalesOf``; None when CLDR has no data.

    The lookup of ECMA-402 removes the last subtag until a locale has data: ``it-XX`` reads ``it``.
    """
    tag = locale
    while tag:
        try:
            return Locale.parse(tag, sep="-")
        except (UnknownLocaleError, ValueError):
            tag = tag.rpartition("-")[0]
    return None


class IntlNumberFormat:
    """``Intl.NumberFormat`` for the options of format.js: grouping, integer digits and fraction digits,
    or ``style: 'currency'`` with a ``currency`` code, read through ``format_to_parts``.

    Rounding is half away from zero, as ECMA-402 ``halfExpand``, on the shortest decimal text of a
    float, as the browser does: 1.005 rounds to 1.01. The minus sign is the one of the locale.
    Babel writes no native digits: the digits and the symbols are the Latin ones (``latn``).
    """

    def __init__(self, locale, options):
        unknown = set(options) - set(NUMBER_OPTIONS)
        if unknown:
            raise ValueError(f"Unsupported Intl.NumberFormat options: {sorted(unknown)}")
        self.currency = None
        if options.get("style") == "currency":
            self.locale = supported_locale(locale)
            self.currency = options["currency"]
            return
        grouping = options.get("useGrouping")
        if grouping not in ("always", False):
            raise ValueError(f"Unsupported Intl.NumberFormat useGrouping: {grouping}")
        self.locale = supported_locale(locale)
        minimum_fraction = options.get("minimumFractionDigits", 0)
        self.maximum_fraction = options.get("maximumFractionDigits", max(minimum_fraction, 3))
        minimum_integer = options.get("minimumIntegerDigits", 1)
        pattern = copy.copy(self.locale.decimal_formats[None])
        minus = get_minus_sign_symbol(self.locale)
        pattern.prefix = (pattern.prefix[0], pattern.prefix[1].replace("-", minus))
        pattern.suffix = (pattern.suffix[0], pattern.suffix[1].replace("-", minus))
        # Babel's group_separator=False also drops the integer padding: a group wider than any number keeps it.
        pattern.grouping = pattern.grouping if grouping == "always" else (1000, 1000)
        pattern.int_prec = (minimum_integer, minimum_integer)
        pattern.frac_prec = (minimum_fraction, self.maximum_fraction)
        self.pattern = pattern

    def format_to_parts(self, number):
        """The parts of ``number`` in the currency style. Only the ``currency`` part has its Intl type;
        the text around it is one ``literal`` part on each side.
        """
        text = format_currency(number, self.currency, locale=self.locale)
        symbol = get_currency_symbol(self.currency, locale=self.locale)
        before, _, after = text.partition(symbol)
        return [{"type": "literal", "value": before}, {"type": "currency", "value": symbol}, {"type": "literal", "value": after}]

    def format(self, number):
        """The text of ``number`` (int, float or Decimal) in the locale."""
        value = number if isinstance(number, decimal.Decimal) else decimal.Decimal(repr(number))
        context = decimal.Context(prec=max(28, value.adjusted() + self.maximum_fraction + 2))
        with decimal.localcontext(context):
            rounded = value.quantize(decimal.Decimal(1).scaleb(-self.maximum_fraction), rounding=decimal.ROUND_HALF_UP)
            return self.pattern.apply(rounded, self.locale)


class IntlDateTimeFormat:
    """``Intl.DateTimeFormat`` for the options of format.js: date and time styles, or component fields.

    ``format`` and ``format_to_parts`` take a timezone-aware ``datetime``, the instant of a JS ``Date``.
    CLDR writes U+202F in some patterns (``3:04\u202fPM``). V8 (Chrome, Node) writes a space in
    ``format`` and keeps U+202F in ``formatToParts``, and so does this class.
    """

    def __init__(self, locale, options):
        unknown = set(options) - set(DATE_TIME_OPTIONS)
        if unknown:
            raise ValueError(f"Unsupported Intl.DateTimeFormat options: {sorted(unknown)}")
        self.locale = supported_locale(locale)
        self.time_zone = ZoneInfo(options["timeZone"])
        date_style, time_style = options.get("dateStyle"), options.get("timeStyle")
        if date_style or time_style:
            date = self.locale.date_formats[date_style].pattern if date_style else None
            time = self.locale.time_formats[time_style].pattern if time_style else None
            self.pattern = (self.locale.datetime_formats[date_style].replace("{1}", date).replace("{0}", time)
                            if date and time else date or time)
            return
        if options.get("hourCycle", "h23") != "h23":
            raise ValueError(f"Unsupported Intl.DateTimeFormat hourCycle: {options['hourCycle']}")
        fields = [DATE_TIME_FIELDS[(name, options[name])] for name in DATE_TIME_OPTIONS if (name, options.get(name)) in DATE_TIME_FIELDS]
        if not fields:
            raise ValueError("Intl.DateTimeFormat needs a style or a component option")
        self.pattern = " ".join(fields)

    def format_to_parts(self, value):
        """The parts of ``value`` as ``formatToParts``: dicts with ``type`` and ``value``."""
        fields = BabelDateTimeFormat(value.astimezone(self.time_zone), self.locale)
        parts = []
        for kind, token in tokenize_pattern(self.pattern):
            if kind == "chars":
                parts.append({"type": "literal", "value": token})
            else:
                letter, count = token
                parts.append({"type": PART_TYPES[letter], "value": fields[letter * count]})
        return parts

    def format(self, value):
        """The text of ``value`` in the locale and the time zone."""
        return "".join(part["value"] for part in self.format_to_parts(value)).replace("\u202f", " ")


def utc_instant(value):
    """The instant of ``value`` as a timezone-aware datetime: a naive datetime is UTC, as TYTX writes it."""
    return value if value.tzinfo is not None else value.replace(tzinfo=ZoneInfo("UTC"))


__all__ = ["IntlDateTimeFormat", "IntlNumberFormat", "supported_locale", "utc_instant"]
