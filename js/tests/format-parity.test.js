import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import util from 'node:util';
import {createDecimal} from '@genrojs/tytx';
import {formatValue, fullYearDatePattern} from '../src/format.js';
import {FormattedContent, MetaformatRegistry} from '../src/boolean-format.js';
import {GramlotBuilder} from '../src/index.js';

const python = process.env.GRAMLOT_TEST_PYTHON ?? 'python3';
const CASES_PATH = fileURLToPath(new URL('../../tests/fixtures/format-parity-cases.json', import.meta.url));
const {format: CASES, fullYearDatePattern: LOCALES} = JSON.parse(readFileSync(CASES_PATH, 'utf8'));
// The error class of each language: a JS RangeError or Error is a Python ValueError.
const ERROR_NAMES = {RangeError: 'ValueError', Error: 'ValueError', TypeError: 'TypeError'};

/** The JS value of a case value: `{dtype: text}`, as TYTX types it. */
function caseValue(value) {
    if (value === null) return null;
    const [[dtype, text]] = Object.entries(value);
    if (dtype === 'N') return createDecimal(text);
    if (dtype === 'D') return new Date(`${text}T00:00:00Z`);
    if (dtype === 'H') return new Date(`1970-01-01T${text}Z`);
    if (dtype === 'DHZ') return new Date(text);
    return text;
}

/** The result of one case: the text, the parts of a FormattedContent, or the error. */
function caseResult({value, options, context = {}}) {
    try {
        const result = formatValue(caseValue(value), options, {...context, metaformats: new MetaformatRegistry()});
        return result instanceof FormattedContent ? {parts: result.parts, name: result.name} : {text: result};
    } catch (error) {
        return {error: ERROR_NAMES[error.constructor.name], message: error.message};
    }
}

const PYTHON_CASES = `
import json, sys
from datetime import date, datetime, time
from decimal import Decimal
from gramlot.boolean_format import FormattedContent, MetaformatRegistry
from gramlot.format import IntlFormatters, format_value, full_year_date_pattern

def case_value(value):
    if value is None:
        return None
    [(dtype, text)] = value.items()
    if dtype == "N":
        return Decimal(text)
    if dtype == "D":
        return date.fromisoformat(text)
    if dtype == "H":
        return time.fromisoformat(text)
    if dtype == "DHZ":
        return datetime.fromisoformat(text)
    if dtype == "R":
        return float(text)
    return text

formatters = IntlFormatters()

def case_result(case):
    try:
        result = format_value(case_value(case["value"]), case["options"],
                              {**case.get("context", {}), "metaformats": MetaformatRegistry()}, intl_formatters=formatters)
        return {"parts": result.parts, "name": result.name} if isinstance(result, FormattedContent) else {"text": result}
    except (ValueError, TypeError) as error:
        return {"error": type(error).__name__, "message": str(error)}

fixture = json.load(open(sys.argv[1], encoding="utf-8"))
print(json.dumps({"format": [case_result(case) for case in fixture["format"]],
                  "fullYearDatePattern": [full_year_date_pattern(locale, formatters) for locale in fixture["fullYearDatePattern"]]}))
`;

test('Python format_value gives the text of JS formatValue for the same cases', () => {
    const py = JSON.parse(execFileSync(python, ['-c', PYTHON_CASES, CASES_PATH], {encoding: 'utf8'}));
    const js = CASES.map(caseResult);
    // A case without `python` gives the same result in both languages. A known difference gives the same
    // result, or Python gives one of the two listed texts. The CLDR version of each runtime decides; the
    // browser text of the JavaScript runtime is not checked, because it changes with the ICU of Node.
    const accepted = (item, left, right) => util.isDeepStrictEqual(left, right) || (item.python !== undefined
        && [item.python, item.browser].some(text => util.isDeepStrictEqual(right, text)));
    const differences = CASES.map((item, index) => ({value: item.value, options: item.options, js: js[index], py: py.format[index]}))
        .filter((item, index) => !accepted(CASES[index], item.js, item.py));
    assert.deepEqual(differences, []);
    assert.deepEqual(py.fullYearDatePattern, LOCALES.map(locale => fullYearDatePattern(locale)));
});

test('Python and JavaScript GramlotHtmlRenderer write the same formatted node text', () => {
    const py = execFileSync(python, ['-c', `
from datetime import date
from gramlot import GramlotBuilder
builder = GramlotBuilder()
builder.data.set_item("m.num", 1234.5)
builder.data.set_item("m.day", date(2001, 1, 2))
builder.data.set_item("m.no", False)
builder.root.div("^m.num", format="#,##0.00", locale="it-IT", mask="Totale: {} €")
builder.root.div("^m.day", format="dd/MM/yyyy", locale="it-IT")
builder.root.div("^m.no", format="Sì;No", dtype="B")
builder.root.p(_text="^m.num", format="0.0", locale="en-US").span("x")
builder.root.div("^m.num", mask="Ciao {}")
builder.root.div("^m.num", format="#,##0.00 ¤", locale="it-IT", currency="EUR")
print(builder.render(), end="")
`], {encoding: 'utf8'});
    const js = new GramlotBuilder();
    js.data.setItem('m.num', 1234.5);
    js.data.setItem('m.day', new Date(Date.UTC(2001, 0, 2)));
    js.data.setItem('m.no', false);
    js.root.div('^m.num', {format: '#,##0.00', locale: 'it-IT', mask: 'Totale: {} €'});
    js.root.div('^m.day', {format: 'dd/MM/yyyy', locale: 'it-IT'});
    js.root.div('^m.no', {format: 'Sì;No', dtype: 'B'});
    js.root.p({_text: '^m.num', format: '0.0', locale: 'en-US'}).span('x');
    js.root.div('^m.num', {mask: 'Ciao {}'});
    js.root.div('^m.num', {format: '#,##0.00 ¤', locale: 'it-IT', currency: 'EUR'});
    assert.equal(js.render(), py);
    assert.equal(py, '<div>Totale: 1.234,50 €</div><div>02/01/2001</div><div>No</div><p>1234.5<span>x</span></p>'
        + '<div>Ciao 1234.5</div><div>1.234,50 €</div>');
    const swatch = new GramlotBuilder();
    swatch.data.setItem('c', 'red');
    swatch.root.div('^c', {format: 'color'});
    assert.throws(() => swatch.render(),
        {message: 'A string renderer writes text: elements, markup and colour swatches of a format need the browser'});
});
