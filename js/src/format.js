import {getDateType, isDecimal} from '@genrojs/tytx';
import {booleanDisplay} from './boolean-format.js';
import {COLOR_FORMATS, colorDisplay} from './color-format.js';
/** Bounded numeric patterns and temporal styles for Gramlot's formatting contract. */

// Intl construction is expensive. Reuse configuration, never formatted values or
// row data. The bound also limits retention when pages use many locales/patterns.
const intlFormatters = new Map();
function intlFormatter(temporal, locale, options) {
    const key = JSON.stringify([temporal, locale, options]);
    let formatter = intlFormatters.get(key);
    if (formatter) intlFormatters.delete(key);
    else {
        const Type = temporal ? Intl.DateTimeFormat : Intl.NumberFormat;
        if (!Type.supportedLocalesOf([locale]).length) throw new RangeError(`Unsupported format locale: ${locale}`);
        formatter = new Type(locale, options);
        if (intlFormatters.size === 64) intlFormatters.delete(intlFormatters.keys().next().value);
    }
    intlFormatters.set(key, formatter);
    return formatter;
}

export function validateMask(mask) {
    if (mask != null && (typeof mask !== 'string' || /[{}]/.test(mask.replaceAll('{}', '')))) {
        throw new RangeError('This formatter mask supports only {} placeholders');
    }
}

/** Shared composition for formatted values and plain display text. */
export function applyMask(text, mask) {
    validateMask(mask);
    return mask == null ? text : mask.replaceAll('{}', () => text);
}

function inferredType(value) {
    // TYTX's documented inference; dtype can override this ambiguity.
    if (typeof value === 'boolean') return 'B';
    if (value instanceof Date) return getDateType(value);
    if (isDecimal(value)) return 'N';
    if (typeof value === 'number') return Number.isInteger(value) ? 'L' : 'R';
    throw new TypeError('Formatting requires finite JavaScript numbers, TYTX Decimal values or valid Date objects');
}

const TEMPORAL_STYLES = ['short', 'medium', 'long', 'full'];
// The bounded LDML date pattern subset (#107): the field letter and its supported lengths.
const DATE_FIELDS = {y: [1, 2, 4], M: [1, 2, 3, 4], d: [1, 2], E: [1, 2, 3, 4]};
const TIME_FIELDS = {H: [1, 2], m: [1, 2], s: [1, 2]};

/** The fields and literals of an explicit date pattern, such as `dd/MM/yyyy`. */
function datePattern(pattern, dtype) {
    const fields = {...(dtype === 'H' ? {} : DATE_FIELDS), ...(dtype === 'D' ? {} : TIME_FIELDS)};
    const items = [];
    const tokens = [...pattern.matchAll(/'(?:[^']|'')+'|''|([A-Za-z])\1*|[^A-Za-z']+/g)].map(([token]) => token);
    if (tokens.join('') !== pattern) throw new RangeError(`Unclosed quote in date pattern: ${pattern}`);
    for (const token of tokens) {
        if (token === "''") items.push("'");
        else if (token.startsWith("'")) items.push(token.slice(1, -1).replaceAll("''", "'"));
        else if (/^[A-Za-z]/.test(token)) {
            if (!fields[token[0]]?.includes(token.length)) throw new RangeError(`Unsupported ${dtype} pattern field: ${token}`);
            items.push({field: token[0], length: token.length});
        } else items.push(token);
    }
    return items;
}

function patternText(value, dtype, pattern, locale, timeZone) {
    const items = datePattern(pattern, dtype);
    // Field values in the display zone, with Latin digits; the locale writes the digits.
    const parts = intlFormatter(true, 'en-US', {timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric',
        day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric'}).formatToParts(value);
    const number = type => Number(parts.find(part => part.type === type).value);
    const digits = (field, length) => {
        let n = {y: number('year'), M: number('month'), d: number('day'), H: number('hour'), m: number('minute'), s: number('second')}[field];
        if (field === 'y' && length === 2) n %= 100;
        const size = field === 'y' && length === 4 ? 4 : length;
        return intlFormatter(false, locale, {useGrouping: false, minimumIntegerDigits: size}).format(n);
    };
    return items.map(item => {
        if (typeof item === 'string') return item;
        const {field, length} = item;
        if (field === 'M' && length > 2) return intlFormatter(true, locale, {timeZone, month: length === 3 ? 'short' : 'long'}).format(value);
        if (field === 'E') return intlFormatter(true, locale, {timeZone, weekday: length === 4 ? 'long' : 'short'}).format(value);
        return digits(field, length);
    }).join('');
}

function temporalText(value, dtype, {pattern = 'short', locale, timeZone}) {
    if (typeof pattern !== 'string' || !pattern) throw new RangeError('A temporal pattern must be a style or a date pattern');
    if (dtype === 'DHZ' && (typeof timeZone !== 'string' || !timeZone)) {
        throw new TypeError('DHZ formatting currently requires an explicit timeZone');
    }
    // Civil fields are stored in UTC by TYTX; they must not shift with display timezone.
    const zone = dtype === 'DHZ' ? timeZone : 'UTC';
    if (!TEMPORAL_STYLES.includes(pattern)) return patternText(value, dtype, pattern, locale, zone);
    const options = {timeZone: zone};
    if (dtype !== 'H') options.dateStyle = pattern;
    if (dtype !== 'D') options.timeStyle = pattern;
    return intlFormatter(true, locale, options).format(value);
}

/**
 * The `short` date pattern of a locale with a four-digit year, as legacy dijit date boxes
 * (fullYear): it-IT `dd/MM/yyyy`, en-US `M/d/yyyy`. The dateTextBox shows its value with it.
 */
export function fullYearDatePattern(locale) {
    const parts = intlFormatter(true, locale, {dateStyle: 'short', timeZone: 'UTC'}).formatToParts(new Date(Date.UTC(2001, 0, 2)));
    const letters = {year: 'yyyy', month: 'M', day: 'd'};
    return parts.map(({type, value}) => {
        if (type === 'literal') return /[A-Za-z']/.test(value) ? `'${value.replaceAll("'", "''")}'` : value;
        if (type === 'year') return 'yyyy';
        if ((type === 'month' || type === 'day') && /^\p{Nd}+$/u.test(value)) return letters[type].repeat(value.length);
        throw new RangeError(`Unsupported short date part for ${locale}: ${type}`);
    }).join('');
}

function numericSection(section) {
    // Only decimal skeletons, sign/parenthesis affixes and one currency sign ¤ are implemented here.
    const match = /^(-|\()?(¤[ \u00a0]?)?(#,##0|0+)(?:\.(0*#*))?([ \u00a0]?¤)?(\))?$/.exec(section);
    if (!match || (match[1] === '(') !== (match[6] === ')') || (match[2] && match[5]) || section.endsWith('.')
        || (match[5] && match[4] === '')) {
        throw new RangeError(`Unsupported numeric pattern section: ${section}`);
    }
    const fraction = match[4] ?? '';
    return {
        prefix: match[1] ?? '', suffix: match[6] ?? '',
        // The text before and after the digits that holds ¤, the currency symbol (CLDR).
        currencyPrefix: match[2] ?? '', currencySuffix: match[5] ?? '',
        intl: {
            useGrouping: match[3].startsWith('#,##') ? 'always' : false,
            minimumIntegerDigits: match[3].replace('#,##', '').length,
            minimumFractionDigits: fraction.replaceAll('#', '').length,
            maximumFractionDigits: fraction.length,
        },
    };
}

/** The symbol of the ISO 4217 `currency` in `locale`, as Intl writes it: `€` for EUR in it-IT. */
function currencySymbol(locale, currency) {
    if (currency == null) throw new TypeError('A currency pattern requires an explicit currency');
    if (typeof currency !== 'string' || !/^[A-Za-z]{3}$/.test(currency)) throw new RangeError(`Unsupported currency code: ${currency}`);
    return intlFormatter(false, locale, {style: 'currency', currency: currency.toUpperCase()}).formatToParts(0)
        .find(part => part.type === 'currency').value;
}

/** The text of a section around the formatted digits `number`: sign affixes and the currency symbol. */
function sectionText(section, number, symbol) {
    return section.prefix + section.currencyPrefix.replace('¤', symbol) + number
        + section.currencySuffix.replace('¤', symbol) + section.suffix;
}

function numericPattern(pattern) {
    const sections = pattern.split(';');
    if (sections.length > 3) throw new RangeError('Numeric patterns support at most three sections');
    const positive = numericSection(sections[0]);
    if (positive.prefix || positive.suffix) throw new RangeError('Positive-section affixes are not implemented');
    const zero = sections.length === 3 ? sections[1] : null;
    // The first slice supports the already agreed literal '-' and empty zero branch.
    if (zero !== null && zero !== '' && zero !== '-') numericSection(zero);
    // CLDR: the implicit negative section is '-' before the positive section, so the sign comes before ¤.
    const negative = sections.length > 1 ? numericSection(sections.at(-1))
        : positive.currencyPrefix ? {...positive, prefix: '-'} : null;
    // Unicode negative sections supply affixes; digit settings come from the positive section.
    return {positive, zero, negative};
}

/** Internal implementation; the only public entry point is Gramlot.format. */
export function formatValue(value, options = {}, context = {}) {
    if (typeof options === 'string') options = {pattern: options};
    // A boolean format has a segment for null (#221).
    if (options?.dtype === 'B') return formatBoolean(value, options, context);
    // A text value has named formats: the colour formats (#245).
    if (typeof value === 'string' && COLOR_FORMATS.has(options?.pattern) || options?.dtype === 'T') return formatText(value, options);
    // A null value bypasses both the pattern and the mask, by contract.
    if (value === null) return '';
    if (!options || typeof options !== 'object' || Array.isArray(options)) {
        throw new TypeError('Format options must be a pattern string or an options object');
    }
    for (const key of Object.keys(options)) {
        if (!['pattern', 'locale', 'mask', 'dtype', 'timeZone', 'currency'].includes(key)) throw new RangeError(`Unsupported format option: ${key}`);
    }
    options = {...options, locale: options.locale ?? context.locale, timeZone: options.timeZone ?? context.timeZone};
    const dtype = options.dtype === undefined ? inferredType(value) : options.dtype;
    if (dtype === 'B') return formatBoolean(value, options, context);
    const temporal = ['D', 'H', 'DHZ'].includes(dtype);
    if (!temporal && !['L', 'R', 'N'].includes(dtype)) throw new RangeError(`Unsupported format dtype: ${dtype}`);
    if (temporal) {
        if (!(value instanceof Date) || !Number.isFinite(value.getTime())) throw new TypeError(`${dtype} requires a valid Date object`);
    } else if (!(typeof value === 'number' && Number.isFinite(value)) && !(isDecimal(value) && !['NaN', 'Infinity', '-Infinity'].includes(value.toString()))) {
        throw new TypeError(`${dtype} formatting requires finite JavaScript numbers or TYTX Decimal values`);
    }
    if (dtype === 'L' && !Number.isInteger(value)) throw new TypeError('L formatting requires an integer');
    const {pattern, locale, mask, currency} = options;
    if (!temporal && typeof pattern !== 'string') throw new TypeError('Numeric formatting currently requires an explicit pattern');
    if (typeof locale !== 'string' || !locale) throw new TypeError('Formatting currently requires an explicit locale');
    validateMask(mask);
    if (temporal) {
        const text = temporalText(value, dtype, options);
        return applyMask(text, mask);
    }
    const {positive, zero, negative} = numericPattern(pattern);
    const formatter = intlFormatter(false, locale, positive.intl);
    // A pattern with ¤ writes the currency symbol of the currency option.
    const symbol = pattern.includes('¤') ? currencySymbol(locale, currency) : '';
    const decimal = isDecimal(value);
    const zeroValue = decimal ? value.eq(0) : value === 0;
    const negativeValue = decimal ? value.lt(0) : value < 0;
    if (decimal && intlFormatter(false, 'en', {useGrouping: false}).format('9007199254740993') !== '9007199254740993') throw new Error('This browser cannot format Decimal without precision loss');
    let text;
    if (zeroValue && zero !== null) {
        if (zero === '') return '';
        if (zero === '-') text = '-';
        else {
            const section = numericSection(zero);
            text = sectionText(section, intlFormatter(false, locale, section.intl).format(0), symbol);
        }
    } else {
        const affix = negativeValue && negative ? negative : positive;
        const number = decimal ? (negativeValue && negative ? value.abs() : value).toString()
            : negativeValue && negative ? -value : (value === 0 ? 0 : value);
        text = sectionText(affix, formatter.format(number), symbol);
    }
    return applyMask(text, mask);
}

/**
 * A boolean value (true, false or null) through its format (#221): a string, or a FormattedContent
 * when the segment holds elements or markup. A boolean format has no mask.
 */
function formatBoolean(value, options, context) {
    if (value !== null && typeof value !== 'boolean') throw new TypeError('B formatting requires a boolean or null');
    if (options.mask != null) throw new RangeError('A boolean format has no mask');
    for (const key of Object.keys(options)) {
        if (!['pattern', 'locale', 'mask', 'dtype', 'timeZone', 'currency'].includes(key)) throw new RangeError(`Unsupported format option: ${key}`);
    }
    if (options.pattern == null) return value === null ? '' : String(value);
    return booleanDisplay(value, options.pattern, {locale: options.locale ?? context.locale, metaformats: context.metaformats});
}

/** A text value through a named text format: the colour formats (#245). Null shows nothing. */
function formatText(value, options) {
    for (const key of Object.keys(options)) {
        if (!['pattern', 'locale', 'mask', 'dtype', 'timeZone', 'currency'].includes(key)) throw new RangeError(`Unsupported text format option: ${key}`);
    }
    if (options.mask != null) throw new RangeError('A colour format has no mask');
    if (value === null) return '';
    return colorDisplay(value, options.pattern);
}
