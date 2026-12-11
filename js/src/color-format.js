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

/** The CSS-wide keywords: every property accepts them, and they are not colours. */
export const CSS_WIDE_KEYWORDS = new Set(['inherit', 'initial', 'unset', 'revert', 'revert-layer']);

/** Whether `document` reads `value` as a CSS colour: the browser parses it as the `color` property. */
export function isColor(value, document) {
    if (CSS_WIDE_KEYWORDS.has(value.trim().toLowerCase())) return false;
    const style = document.createElement('span').style;
    style.color = value;
    return style.color !== '';
}

/** The computed `color` of `value` on a span inside a parent with the `context` style. */
function computedColor(value, context, document) {
    const parent = document.createElement('div');
    parent.style.cssText = context;
    const element = parent.appendChild(document.createElement('span'));
    element.style.color = value;
    document.documentElement.append(parent);
    const computed = document.defaultView.getComputedStyle(element).color;
    parent.remove();
    return computed;
}

/**
 * The standard CSS name of a colour, or null. The browser computes the `rgb()` form of `value` (hex, `rgb()`,
 * `hsl()`, a CSS name, ...) on an element of `document`; that form is the key of the name list. A colour that
 * changes with its context (`currentcolor`, a system colour, `light-dark()`) has no name.
 */
export function colorName(value, document) {
    if (!isColor(value, document)) return null;
    const computed = computedColor(value, 'color:rgb(1, 2, 3);color-scheme:light', document);
    if (computed !== computedColor(value, 'color:rgb(4, 5, 6);color-scheme:dark', document)) return null;
    return RGB_NAMES.get(computed) ?? null;
}

/** The display of a text `value` with a colour `format`: a FormattedContent with one colour part. */
export function colorDisplay(value, format) {
    if (typeof value !== 'string') throw new TypeError(`${format} formatting requires a text value`);
    if (!COLOR_FORMATS.has(format)) throw new RangeError(`Unsupported text format: ${format}`);
    if (value === '') return '';
    return new FormattedContent([{kind:'color', value, text: format !== 'color', named: format === 'color-text-name'}], value);
}
