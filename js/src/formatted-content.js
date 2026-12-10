/**
 * The DOM and the text of a FormattedContent (#221): element dicts, sanitized markup and plain text.
 *
 * @module
 */
import createDOMPurify from 'dompurify';
import {HtmlBuilder, HtmlRenderer} from '@genrojs/builders';
import {FormattedContent} from './boolean-format.js';
import {colorName} from './color-format.js';
import {projectIconAttributes, renderIcon} from './icons.js';
import {domNames, requireNoScriptAttributes, withCssVariables} from './renderer/attributes.js';

const ICON_KEYS = ['icon', 'icon_size', 'icon_color', 'icon_opacity'];
// The attributes a `tag:false` element set on its host, removed at the next render of the host.
const hostAttributes = new WeakMap();

/** The node that names a format element in the errors of requireNoScriptAttributes. */
function formatNode(tag) {
    return {nodeTag: String(tag), label: 'format', parentNode: null, _getMeta: () => undefined};
}

/** The DOM attributes of an element dict: the same style shortcuts and `--name` rule as the Source renderer. */
function elementAttributes(tag, attrs) {
    const renderer = new HtmlRenderer(new HtmlBuilder());
    requireNoScriptAttributes(formatNode(tag), attrs);
    return domNames(renderer.adaptAttrs(withCssVariables(attrs, name => renderer._isStyleContribution(name))));
}

/** The node list of a text part: well-formed markup (it contains < or >) sanitized with DOMPurify, otherwise text. */
function textNodes(text, document) {
    if (/[<>]/.test(text)) {
        const parsed = new document.defaultView.DOMParser().parseFromString(`<root>${text}</root>`, 'application/xml');
        if (!parsed.getElementsByTagName('parsererror').length) {
            const template = document.createElement('template');
            template.innerHTML = createDOMPurify(document.defaultView).sanitize(text, {USE_PROFILES:{html:true}});
            return [...template.content.childNodes];
        }
    }
    return [document.createTextNode(text)];
}

/** The plain text of one text part: the text of well-formed markup, otherwise the text itself. */
function partText(text, document) {
    return textNodes(text, document).map(node => node.textContent).join('');
}

/** The text of a colour part: the value, then its standard name when the format asks for it (#245). */
function colorText(part, document) {
    const name = part.named ? colorName(part.value, document) : null;
    return name ? `${part.value} ${name}` : part.value;
}

/** Whether the document reads `value` as a CSS colour: the browser parses it as the `color` property. */
function isColor(value, document) {
    const style = document.createElement('span').style;
    style.color = value;
    return style.color !== '';
}

/**
 * The text of a display value for text-only consumers: a string as it is, a FormattedContent as its
 * text (a colour without its swatch) or its name.
 */
export function displayText(value, document) {
    if (!(value instanceof FormattedContent)) return value == null ? '' : String(value);
    const text = value.parts.map(part => part.kind === 'text' ? partText(part.text, document)
        : part.kind === 'color' ? colorText(part, document) : '').join('');
    return text.trim() ? text : value.name;
}

/**
 * The nodes of a colour part: a swatch before the text, or the swatch alone with the value as its
 * accessible name. A value that is not a colour is text only.
 */
function colorNodes(part, document) {
    if (!isColor(part.value, document)) return [document.createTextNode(colorText(part, document))];
    const swatch = document.createElement('span');
    swatch.style.cssText = 'display:inline-block;width:.8em;height:.8em;vertical-align:middle;'
        + 'border:1px solid currentColor;box-sizing:border-box';
    swatch.style.background = part.value;
    if (!part.text) {
        swatch.setAttribute('role', 'img');
        swatch.setAttribute('aria-label', part.value);
        return [swatch];
    }
    swatch.setAttribute('aria-hidden', 'true');
    swatch.style.marginInlineEnd = '.3em';
    return [swatch, document.createTextNode(colorText(part, document))];
}

/**
 * Replace the children of `host` with the parts of `content`. `iconContext` is the element whose icon
 * registry resolves icon names. A `tag:false` element sets its attributes on `host`. A segment without
 * text is read by its localized name.
 */
export function renderFormatted(content, host, iconContext = host) {
    const document = host.ownerDocument;
    for (const name of hostAttributes.get(host) ?? []) host.removeAttribute(name);
    hostAttributes.delete(host);
    const nodes = [];
    let hasText = false;
    for (const part of content.parts) {
        if (part.kind === 'color') {
            hasText = true;
            nodes.push(...colorNodes(part, document));
            continue;
        }
        if (part.kind === 'text') {
            const parsed = textNodes(part.text, document);
            hasText ||= parsed.some(node => node.textContent.trim());
            nodes.push(...parsed);
            continue;
        }
        const {attrs, tag} = part;
        const icon = Object.fromEntries(ICON_KEYS.filter(key => attrs[key] != null).map(key => [key, attrs[key]]));
        const rest = Object.fromEntries(Object.entries(attrs).filter(([key]) => !ICON_KEYS.includes(key)));
        if (tag === false && icon.icon != null) throw new RangeError('A boolean format element with tag:false has no icon');
        const element = tag === false ? host : document.createElement(tag);
        const written = Object.entries(elementAttributes(tag || 'span', rest)).filter(([, value]) => value != null);
        for (const [name, value] of written) element.setAttribute(name, value === true ? '' : String(value));
        if (tag === false) hostAttributes.set(host, written.map(([name]) => name));
        if (icon.icon != null) renderIcon(iconContext, element, icon.icon);
        const style = projectIconAttributes(icon, {style: element.getAttribute('style') ?? ''}, document).style;
        if (style) element.setAttribute('style', style);
        if (tag !== false) nodes.push(element);
    }
    if (hasText) host.replaceChildren(...nodes);
    else {
        const named = document.createElement('span');
        named.setAttribute('role', 'img');
        named.setAttribute('aria-label', content.name);
        named.append(...nodes);
        host.replaceChildren(named);
    }
}
