"""format_value: the translation of ``js/src/format.js``.

The expected texts are the ones of ``js/tests/format.test.js``. ``js/tests/format-parity.test.js`` runs
the cases of ``tests/fixtures/format-parity-cases.json`` in both languages and compares the results.
"""
import json
import unittest
from datetime import date, datetime, time, timezone
from decimal import Decimal
from pathlib import Path

from gramlot.boolean_format import FormattedContent, MetaformatRegistry
from gramlot.format import IntlFormatters, format_value, full_year_date_pattern

CASES = Path(__file__).parent / "fixtures" / "format-parity-cases.json"


def formatted(value, options, context=None, formatters=None):
    return format_value(value, options, context or {}, intl_formatters=formatters or IntlFormatters())


class NumberTests(unittest.TestCase):
    def test_numbers_with_explicit_locale_grouping_and_decimal_precision(self):
        self.assertEqual(formatted(12345.5, {"pattern": "#,##0.00", "locale": "it-IT"}), "12.345,50")
        self.assertEqual(formatted(12345.5, {"pattern": "#,##0.00", "locale": "en-US"}), "12,345.50")
        self.assertEqual(formatted(1234.5, {"pattern": "0.00", "locale": "it-IT", "mask": "Totale: {} €"}), "Totale: 1234,50 €")
        self.assertEqual(formatted(1.236, {"pattern": "0.00", "locale": "en-US"}), "1.24")
        self.assertEqual(formatted(12, {"pattern": "0000.0##", "locale": "en-US"}), "0012.0")
        self.assertEqual(formatted(-12.5, {"pattern": "0.00", "locale": "en-US"}), "-12.50")

    def test_invoice_grouping(self):
        pattern = {"pattern": "#,###.00", "locale": "it-IT"}
        self.assertEqual([formatted(value, pattern) for value in (0, 0.25, -0.25, -5502.36)],
                         ["0,00", "0,25", "-0,25", "-5.502,36"])

    def test_sections_and_decimal_values(self):
        two = {"pattern": "#,##0.00;(#,##0.00)", "locale": "it-IT"}
        three = {**two, "pattern": "#,##0.00;-;(#,##0.00)"}
        self.assertEqual([formatted(value, two) for value in (12.5, 0, -12.5)], ["12,50", "0,00", "(12,50)"])
        self.assertEqual([formatted(value, three) for value in (12.5, 0, -12.5)], ["12,50", "-", "(12,50)"])
        self.assertEqual(formatted(Decimal("9007199254740993.25"), {"pattern": "#,##0.00", "locale": "en-US"}),
                         "9,007,199,254,740,993.25")

    def test_currency_sign_writes_the_symbol_of_the_currency_option(self):
        self.assertEqual(formatted(1234.5, {"pattern": "#,##0.00 ¤", "locale": "it-IT", "currency": "EUR"}), "1.234,50 €")
        self.assertEqual(formatted(1234.5, {"pattern": "¤#,##0.00", "locale": "en-US", "currency": "USD"}), "$1,234.50")
        self.assertEqual(formatted(-1234.5, {"pattern": "¤#,##0.00", "locale": "en-US", "currency": "USD"}), "-$1,234.50")
        self.assertEqual(formatted(-1234.5, {"pattern": "¤#,##0.00;(¤#,##0.00)", "locale": "en-US", "currency": "USD"}),
                         "($1,234.50)")
        self.assertEqual(formatted(1234.5, {"pattern": "¤ #,##0.00", "locale": "it-IT", "currency": "USD"}), "USD 1.234,50")
        with self.assertRaisesRegex(TypeError, "^A currency pattern requires an explicit currency$"):
            formatted(1, {"pattern": "¤ #,##0.00", "locale": "it-IT"})
        with self.assertRaisesRegex(ValueError, "^Unsupported currency code: EURO$"):
            formatted(1, {"pattern": "¤ #,##0.00", "locale": "it-IT", "currency": "EURO"})

    def test_rounding_follows_the_browser(self):
        self.assertEqual(formatted(1.005, {"pattern": "0.00", "locale": "en-US"}), "1.01")
        self.assertEqual(formatted(2.5, {"pattern": "0", "locale": "en-US"}), "3")
        self.assertEqual(formatted(-2.5, {"pattern": "0", "locale": "en-US"}), "-3")

    def test_errors_keep_the_reference_texts(self):
        with self.assertRaisesRegex(ValueError, r"^Unsupported numeric pattern section: ¤¤ #,##0\.00$"):
            formatted(1, {"pattern": "¤¤ #,##0.00", "locale": "it-IT", "currency": "EUR"})
        with self.assertRaisesRegex(TypeError, "^Formatting currently requires an explicit locale$"):
            formatted(1, "0")
        with self.assertRaisesRegex(ValueError, "^Unsupported format locale: xx$"):
            formatted(1, {"pattern": "0", "locale": "xx"})
        with self.assertRaisesRegex(TypeError, "^L formatting requires an integer$"):
            formatted(1.5, {"pattern": "0", "locale": "en-US", "dtype": "L"})


class TemporalTests(unittest.TestCase):
    def test_dates_times_and_instants(self):
        day = date(2001, 1, 2)
        self.assertEqual(formatted(day, {"pattern": "dd/MM/yyyy", "locale": "it-IT"}), "02/01/2001")
        self.assertEqual(formatted(day, {"pattern": "EEEE d MMMM y", "locale": "it-IT"}), "martedì 2 gennaio 2001")
        self.assertEqual(formatted(time(15, 4, 5), {"pattern": "short", "locale": "en-US"}), "3:04 PM")
        instant = datetime(2001, 1, 2, 23, 30, tzinfo=timezone.utc)
        self.assertEqual(formatted(instant, {"pattern": "dd/MM/yyyy HH:mm", "locale": "it-IT", "timeZone": "Europe/Rome"}),
                         "03/01/2001 00:30")
        with self.assertRaisesRegex(TypeError, "^DHZ formatting currently requires an explicit timeZone$"):
            formatted(instant, {"pattern": "short", "locale": "it-IT"})

    def test_full_year_date_pattern(self):
        formatters = IntlFormatters()
        self.assertEqual(full_year_date_pattern("it-IT", formatters), "dd/MM/yyyy")
        self.assertEqual(full_year_date_pattern("en-US", formatters), "M/d/yyyy")


class BooleanAndColorTests(unittest.TestCase):
    def test_boolean_segments_and_metaformats(self):
        self.assertEqual([formatted(value, {"pattern": "Sì;No;-", "dtype": "B"}) for value in (True, False, None)],
                         ["Sì", "No", "-"])
        tick = format_value(True, {"pattern": "#tick"}, {"metaformats": MetaformatRegistry()},
                            intl_formatters=IntlFormatters())
        self.assertIsInstance(tick, FormattedContent)
        self.assertEqual(tick.parts, [{"kind": "element", "tag": "span", "attrs": {"icon": "confirm"}}])
        self.assertEqual(tick.name, "true")

    def test_boolean_accessible_names_are_independent_of_locale(self):
        pattern = "{icon:'confirm'};{icon:'cancel'};{icon:'circle'}"
        for locale in ('it-IT', 'en-US', 'fr-FR'):
            names = [formatted(value, {'dtype': 'B', 'pattern': pattern}, {'locale': locale}).name
                     for value in (True, False, None)]
            self.assertEqual(names, ['true', 'false', 'not assigned'])

    def test_color_formats(self):
        swatch = formatted("red", "color-text")
        self.assertEqual(swatch.parts, [{"kind": "color", "value": "red", "text": True, "named": False}])
        with self.assertRaisesRegex(ValueError, "^A colour format has no mask$"):
            formatted("red", {"pattern": "color", "mask": "{}"})


class DocumentedDifferenceTests(unittest.TestCase):
    def test_python_gives_one_of_the_two_texts_of_each_known_difference(self):
        formatters = IntlFormatters()
        values = {"R": float, "N": Decimal, "D": date.fromisoformat, "H": time.fromisoformat,
                  "DHZ": datetime.fromisoformat}
        for case in json.loads(CASES.read_text(encoding="utf-8"))["format"]:
            if "python" not in case:
                continue
            [(dtype, text)] = case["value"].items()
            with self.subTest(case=case):
                result = formatted(values.get(dtype, lambda item: item)(text), case["options"], case.get("context"), formatters)
                # The CLDR version of Babel decides: the Babel text or the browser text.
                self.assertIn({"text": result}, (case["python"], case["browser"]))


if __name__ == "__main__":
    unittest.main()
