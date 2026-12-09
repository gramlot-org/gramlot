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

function temporalText(value, dtype, {pattern = 'short', locale, timeZone}) {
    if (!['short', 'medium', 'long', 'full'].includes(pattern)) {
        throw new RangeError('Temporal formatting currently supports short, medium, long and full only');
    }
    if (dtype === 'DHZ' && (typeof timeZone !== 'string' || !timeZone)) {
        throw new TypeError('DHZ formatting currently requires an explicit timeZone');
    }
    // Civil fields are stored in UTC by TYTX; they must not shift with display timezone.
    const options = {timeZone: dtype === 'DHZ' ? timeZone : 'UTC'};
    if (dtype !== 'H') options.dateStyle = pattern;
    if (dtype !== 'D') options.timeStyle = pattern;
    return intlFormatter(true, locale, options).format(value);
}

function numericSection(section) {
    // Only decimal skeletons and sign/parenthesis affixes are implemented here.
    const match = /^(-|\()?(#,##0|0+)(?:\.(0*#*))?(\))?$/.exec(section);
    if (!match || (match[1] === '(') !== (match[4] === ')') || section.endsWith('.')) {
        throw new RangeError(`Unsupported numeric pattern section: ${section}`);
    }
    const fraction = match[3] ?? '';
    return {
        prefix: match[1] ?? '', suffix: match[4] ?? '',
        intl: {
            useGrouping: match[2].startsWith('#,##') ? 'always' : false,
            minimumIntegerDigits: match[2].replace('#,##', '').length,
            minimumFractionDigits: fraction.replaceAll('#', '').length,
            maximumFractionDigits: fraction.length,
        },
    };
}

function numericPattern(pattern) {
    const sections = pattern.split(';');
    if (sections.length > 3) throw new RangeError('Numeric patterns support at most three sections');
    const positive = numericSection(sections[0]);
    if (positive.prefix || positive.suffix) throw new RangeError('Positive-section affixes are not implemented');
    const zero = sections.length === 3 ? sections[1] : null;
    // The first slice supports the already agreed literal '-' and empty zero branch.
    if (zero !== null && zero !== '' && zero !== '-') numericSection(zero);
    const negative = sections.length > 1 ? numericSection(sections.at(-1)) : null;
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
        if (!['pattern', 'locale', 'mask', 'dtype', 'timeZone'].includes(key)) throw new RangeError(`Unsupported format option: ${key}`);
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
    const {pattern, locale, mask} = options;
    if (!temporal && typeof pattern !== 'string') throw new TypeError('Numeric formatting currently requires an explicit pattern');
    if (typeof locale !== 'string' || !locale) throw new TypeError('Formatting currently requires an explicit locale');
    validateMask(mask);
    if (temporal) {
        const text = temporalText(value, dtype, options);
        return applyMask(text, mask);
    }
    const {positive, zero, negative} = numericPattern(pattern);
    const formatter = intlFormatter(false, locale, positive.intl);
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
            text = section.prefix + intlFormatter(false, locale, section.intl).format(0) + section.suffix;
        }
    } else {
        const affix = negativeValue && negative ? negative : positive;
        const number = decimal ? (negativeValue && negative ? value.abs() : value).toString()
            : negativeValue && negative ? -value : (value === 0 ? 0 : value);
        text = affix.prefix + formatter.format(number) + affix.suffix;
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
        if (!['pattern', 'locale', 'mask', 'dtype', 'timeZone'].includes(key)) throw new RangeError(`Unsupported format option: ${key}`);
    }
    if (options.pattern == null) return value === null ? '' : String(value);
    return booleanDisplay(value, options.pattern, {locale: options.locale ?? context.locale, metaformats: context.metaformats});
}

/** A text value through a named text format: the colour formats (#245). Null shows nothing. */
function formatText(value, options) {
    for (const key of Object.keys(options)) {
        if (!['pattern', 'locale', 'mask', 'dtype', 'timeZone'].includes(key)) throw new RangeError(`Unsupported text format option: ${key}`);
    }
    if (options.mask != null) throw new RangeError('A colour format has no mask');
    if (value === null) return '';
    return colorDisplay(value, options.pattern);
}
