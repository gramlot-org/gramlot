/**
 * Boolean display through `format` (#221): metaformats, segments and the parts of a segment.
 * Pure parsing; formatted-content.js builds the DOM of a FormattedContent.
 *
 * @module
 */

/** The metaformats of Gramlot, the two of legacy GenroPy (`gnrformatter.format_B`). */
export const STANDARD_METAFORMATS = Object.freeze({
    semaphore: "{icon:'circle', icon_color:'var(--gramlot-success)'};"
        + "{icon:'circle', icon_color:'var(--gramlot-error)'};{icon:'circle', icon_color:'grey'}",
    tick: "{icon:'confirm'};",
});

const NAME_PATTERN = /^[A-Za-z][A-Za-z0-9_-]*$/;
const ELEMENT_TAGS = new Set(['span', 'div', 'img']);

/** The metaformat names of one page: the standard ones and the ones added by the page (`addMetaformat`). */
export class MetaformatRegistry {
    #custom = new Map();
    add(name, format) {
        if (typeof name !== 'string' || !NAME_PATTERN.test(name)) throw new TypeError(`Invalid metaformat name: ${name}`);
        if (typeof format !== 'string') throw new TypeError(`Metaformat ${name} must be a format string`);
        if (Object.hasOwn(STANDARD_METAFORMATS, name) || this.#custom.has(name)) throw new Error(`Duplicate metaformat: ${name}`);
        this.#custom.set(name, format);
    }
    resolve(name) {
        const format = this.#custom.get(name) ?? (Object.hasOwn(STANDARD_METAFORMATS, name) ? STANDARD_METAFORMATS[name] : null);
        if (format == null) throw new Error(`Unknown metaformat: #${name}`);
        return format;
    }
    definitions() { return Object.fromEntries(this.#custom); }
    /** Repeated Source responses may carry the same declaration; conflicting definitions fail. */
    receive(definitions) {
        if (!definitions || typeof definitions !== 'object' || Array.isArray(definitions)) throw new TypeError('Invalid metaformat definitions');
        for (const [name, format] of Object.entries(definitions)) {
            if (this.#custom.get(name) === format) continue;
            this.add(name, format);
        }
    }
}

/**
 * The segments of a boolean format: `true`, `true;false` or `true;false;null`.
 * `;` splits outside `[ ]` and outside a `{...}` dict; `[[` and `]]` are literal brackets.
 */
export function booleanSegments(format) {
    const segments = [''];
    let group = false, depth = 0, quote = null;
    for (let index = 0; index < format.length; index += 1) {
        const char = format[index];
        const append = text => { segments[segments.length - 1] += text; };
        if (depth > 0) {
            append(char);
            if (quote) {
                if (char === '\\') { append(format[index + 1] ?? ''); index += 1; }
                else if (char === quote) quote = null;
            } else if (char === "'" || char === '"') quote = char;
            else if (char === '{') depth += 1;
            else if (char === '}') depth -= 1;
            continue;
        }
        if ((char === '[' || char === ']') && format[index + 1] === char) { append(char); index += 1; }
        else if (char === '[' && !group) group = true;
        else if (char === ']' && group) group = false;
        else if (char === ';' && !group) segments.push('');
        else {
            if (char === '{') depth = 1;
            append(char);
        }
    }
    if (segments.length > 3) throw new RangeError(`A boolean format has 1 to 3 segments: ${format}`);
    return segments;
}

/** The end index (exclusive) of the `{...}` that opens at `start`, or -1. Quotes may hold braces. */
function dictEnd(text, start) {
    let depth = 0, quote = null;
    for (let index = start; index < text.length; index += 1) {
        const char = text[index];
        if (quote) {
            if (char === '\\') index += 1;
            else if (char === quote) quote = null;
        } else if (char === "'" || char === '"') quote = char;
        else if (char === '{') depth += 1;
        else if (char === '}' && --depth === 0) return index + 1;
    }
    return -1;
}

/**
 * The object of a `{key:'value', ...}` text, in the form of a JavaScript object literal:
 * keys bare or quoted; values quoted strings, numbers, true, false or null. null when it does not parse.
 */
export function parseDict(text) {
    let index = 0;
    const space = () => { while (/\s/.test(text[index] ?? '')) index += 1; };
    const quoted = () => {
        const quote = text[index];
        let value = '';
        for (index += 1; index < text.length; index += 1) {
            const char = text[index];
            if (char === '\\') { index += 1; value += text[index] ?? ''; }
            else if (char === quote) { index += 1; return value; }
            else value += char;
        }
        return undefined;
    };
    const scalar = () => {
        if (text[index] === "'" || text[index] === '"') return quoted();
        const match = /^(true|false|null|-?\d+(?:\.\d+)?)/.exec(text.slice(index));
        if (!match) return undefined;
        index += match[0].length;
        return match[1] === 'true' ? true : match[1] === 'false' ? false : match[1] === 'null' ? null : Number(match[1]);
    };
    const result = {};
    space();
    if (text[index] !== '{') return null;
    index += 1; space();
    if (text[index] === '}') index += 1;
    else for (;;) {
        space();
        let key;
        if (text[index] === "'" || text[index] === '"') key = quoted();
        else {
            const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(index));
            key = match?.[0];
            if (key) index += key.length;
        }
        if (!key || Object.hasOwn(result, key)) return null;
        space();
        if (text[index] !== ':') return null;
        index += 1; space();
        const value = scalar();
        if (value === undefined) return null;
        result[key] = value;
        space();
        if (text[index] === ',') { index += 1; continue; }
        if (text[index] === '}') { index += 1; break; }
        return null;
    }
    space();
    return index === text.length ? result : null;
}

/**
 * The parts of one segment, in order: `{kind:'text', text}` and `{kind:'element', tag, attrs}`.
 * A `{...}` that does not parse as a dict stays text; a dict with a tag outside span/div/img/false is an error.
 */
export function segmentParts(segment) {
    const parts = [];
    let text = '';
    for (let index = 0; index < segment.length;) {
        const end = segment[index] === '{' ? dictEnd(segment, index) : -1;
        const dict = end > 0 ? parseDict(segment.slice(index, end)) : null;
        if (!dict) { text += segment[index]; index += 1; continue; }
        if (text) { parts.push({kind:'text', text}); text = ''; }
        const {tag = 'span', ...attrs} = dict;
        if (tag !== false && !ELEMENT_TAGS.has(tag)) throw new RangeError(`A boolean format element is span, div, img or false, not ${tag}`);
        parts.push({kind:'element', tag, attrs});
        index = end;
    }
    if (text) parts.push({kind:'text', text});
    return parts;
}

// The accessible name of a segment without text, by language (decision 7 of #221).
const BOOLEAN_TEXTS = {
    en: {true:'true', false:'false', null:'not assigned'},
    it: {true:'vero', false:'falso', null:'non assegnato'},
};

/** The localized word of a boolean value: true, false or not assigned. */
export function booleanText(value, locale) {
    const texts = BOOLEAN_TEXTS[String(locale ?? 'en').split('-')[0].toLowerCase()] ?? BOOLEAN_TEXTS.en;
    return texts[value === null ? 'null' : String(value)];
}

/** A formatted value with parts that are not plain text: formatted-content.js renders it. */
export class FormattedContent {
    constructor(parts, name) {
        this.parts = parts;
        // The localized word read when the segment has no text.
        this.name = name;
        Object.freeze(this);
    }
}

/**
 * The display of a boolean `value` (true, false or null) with `format`: a string when the
 * chosen segment is plain text, otherwise a FormattedContent.
 */
export function booleanDisplay(value, format, {locale, metaformats = null} = {}) {
    if (typeof format !== 'string') throw new TypeError('A boolean format is a string');
    if (format.startsWith('#')) {
        if (!metaformats) throw new Error(`Unknown metaformat: ${format}`);
        format = metaformats.resolve(format.slice(1));
    }
    const segments = booleanSegments(format);
    const segment = value === true ? segments[0] : value === false ? segments[1] ?? '' : segments[2] ?? '';
    const parts = segmentParts(segment);
    if (parts.every(part => part.kind === 'text' && !/[<>]/.test(part.text))) return parts.map(part => part.text).join('');
    return new FormattedContent(parts, booleanText(value, locale));
}
