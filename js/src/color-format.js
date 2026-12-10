/**
 * Colour display of a text value through `format` (#245): `color`, `color-text`, `color-text-name`.
 * Pure parsing; formatted-content.js renders the swatch.
 *
 * @module
 */
import namedColors from './css-named-colors.json' with {type:'json'};
import {FormattedContent} from './boolean-format.js';

/** The colour formats of a text value. */
export const COLOR_FORMATS = new Set(['color', 'color-text', 'color-text-name']);

// The standard name of each colour, keyed by its computed `rgb()` form: the first name in the asset wins
// (most recent admitted names first).
const RGB_NAMES = new Map([['rgba(0, 0, 0, 0)', 'transparent']]);
for (const [name, hex] of Object.entries(namedColors)) {
    const rgb = `rgb(${[1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)).join(', ')})`;
    if (!RGB_NAMES.has(rgb)) RGB_NAMES.set(rgb, name);
}

/**
 * The standard CSS name of a colour, or null. The browser computes the `rgb()` form of `value` (hex, `rgb()`,
 * `hsl()`, a CSS name, ...) on an element of `document`; that form is the key of the name list.
 */
export function colorName(value, document) {
    const element = document.createElement('span');
    element.style.color = value;
    if (element.style.color === '') return null;
    document.documentElement.append(element);
    const computed = document.defaultView.getComputedStyle(element).color;
    element.remove();
    return RGB_NAMES.get(computed) ?? null;
}

/** The display of a text `value` with a colour `format`: a FormattedContent with one colour part. */
export function colorDisplay(value, format) {
    if (typeof value !== 'string') throw new TypeError(`${format} formatting requires a text value`);
    if (!COLOR_FORMATS.has(format)) throw new RangeError(`Unsupported text format: ${format}`);
    if (value === '') return '';
    return new FormattedContent([{kind:'color', value, text: format !== 'color', named: format === 'color-text-name'}], value);
}
