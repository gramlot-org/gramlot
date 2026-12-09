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

// The standard name of each hex: the first name in the asset wins (most recent admitted names first).
const HEX_NAMES = new Map();
for (const [name, hex] of Object.entries(namedColors)) if (!HEX_NAMES.has(hex)) HEX_NAMES.set(hex, name);

/** The standard CSS name of a hex colour (`#f00`, `#ff0000`, `#ff0000ff`), or null. */
export function colorName(value) {
    const match = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(value.trim());
    if (!match) return null;
    let digits = match[1].toLowerCase();
    if (digits.length <= 4) digits = [...digits].map(digit => digit + digit).join('');
    if (digits.length === 8) {
        if (digits === '00000000') return 'transparent';
        if (!digits.endsWith('ff')) return null;
        digits = digits.slice(0, 6);
    }
    return HEX_NAMES.get('#' + digits) ?? null;
}

/** The display of a text `value` with a colour `format`: a FormattedContent with one colour part. */
export function colorDisplay(value, format) {
    if (typeof value !== 'string') throw new TypeError(`${format} formatting requires a text value`);
    if (!COLOR_FORMATS.has(format)) throw new RangeError(`Unsupported text format: ${format}`);
    if (value === '') return '';
    const name = format === 'color-text-name' ? colorName(value) : null;
    return new FormattedContent([{kind:'color', value, text: format !== 'color', name}], value);
}
