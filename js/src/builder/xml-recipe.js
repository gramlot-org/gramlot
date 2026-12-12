import {fromTytx, fromTytxIter, getRegisteredType, toTytx} from '@genrojs/tytx';
import {Bag} from '@genrojs/bag';
import {SourceBagNode, sourceTarget} from '@genrojs/builders';
import {GramlotBuilderBag} from './source.js';

// Decode a scalar using the registered TYTX suffix, preserving unsuffixed XML text.
function scalar(text) {
    const [value] = fromTytxIter([text]);
    return value;
}

function isCompound(value) {
    if (Array.isArray(value)) return true;
    if (!value || typeof value !== 'object') return false;
    const prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
}

function attributeValue(text) {
    if (!text.endsWith('::JS')) return scalar(text);
    const value = fromTytx(text);
    if (!isCompound(value)) throw new TypeError('A ::JS recipe attribute requires a JSON object or array');
    return value;
}

/** The element children of `element`; text other than whitespace is an error. */
function elementChildren(element, where) {
    const children = [];
    for (const child of element.childNodes) {
        if (child.nodeType === 1) children.push(child);
        else if ((child.nodeType === 3 || child.nodeType === 4) && child.data.trim()) {
            throw new TypeError(`Unexpected text inside ${where}`);
        }
    }
    return children;
}

/**
 * A builder container (a method that writes Source, such as frameGrid) runs on `parent` with the
 * attributes, as `parent.frameGrid(attrs)` does in JS. Each child element names an accessor of the
 * returned node (`grid`, `top`, `bottom`, `toolbar`); its own children go into that node.
 */
function appendContainer(element, method, attrs, parent, builder) {
    const name = element.tagName;
    const result = builder[method](builder.wrapSource(parent), attrs);
    for (const accessor of elementChildren(element, `<${name}>`)) {
        if (accessor.namespaceURI || accessor.attributes.length) {
            throw new TypeError(`<${accessor.tagName}> inside <${name}> names an accessor and takes no attributes`);
        }
        if (result === undefined) throw new TypeError(`<${name}> does not accept accessors`);
        const target = sourceTarget(result[accessor.tagName]);
        if (!(target instanceof SourceBagNode)) {
            throw new TypeError(`<${name}> has no accessor <${accessor.tagName}>`);
        }
        for (const child of elementChildren(accessor, `<${name}><${accessor.tagName}>`)) {
            appendElement(child, target, target.builder);
        }
    }
}

function appendElement(element, parent, builder) {
    if (element.namespaceURI) throw new TypeError(`Unknown recipe element <${element.tagName}>`);
    const tag = builder.schemaTag(element.tagName);
    const attrs = Object.fromEntries(Array.from(element.attributes, attr => [attr.name, attributeValue(attr.value)]));
    if (!tag) {
        const method = builder.containerMethod(element.tagName);
        if (!method) throw new TypeError(`Unknown recipe element <${element.tagName}>`);
        appendContainer(element, method, attrs, parent, builder);
        return;
    }
    const children = [];
    let text = '';
    for (const child of element.childNodes) {
        if (child.nodeType === 1) children.push(child);
        else if (child.nodeType === 3 || child.nodeType === 4) {
            if (!children.length) text += child.data;
            else if (child.data.trim()) throw new TypeError(`Unexpected text after a child of <${tag}>`);
        }
    }
    // Builder preserves a scalar prefix when the first child promotes its parent to a branch.
    const value = text.length && (!children.length || text.trim()) ? scalar(text) : null;
    const node = parent instanceof GramlotBuilderBag
        ? builder.bagCall(parent, tag, value, attrs)
        : builder.commandOnNode(parent, tag, value, attrs);
    for (const child of children) appendElement(child, node, node.builder);
}

function recipeSections(xml, DOMParser) {
    if (typeof xml !== 'string') throw new TypeError('XML Source requires a document string');
    const document = new DOMParser().parseFromString(xml, 'application/xml');
    const root = document.documentElement;
    if (document.doctype || root.namespaceURI || root.tagName !== 'gramlot' ||
            document.getElementsByTagNameNS('*', 'parsererror').length) {
        throw new TypeError('Expected a well-formed Gramlot XML Recipe with a <gramlot> root');
    }
    const sections = name => Array.from(root.children).filter(child => !child.namespaceURI && child.tagName === name);
    const mains = sections('main'), data = sections('data');
    if (mains.length !== 1) throw new TypeError('Gramlot XML Recipe requires one direct <main> section');
    if (data.length > 1) throw new TypeError('Gramlot XML Recipe accepts one direct <data> section');
    return {main:mains[0], data:data[0]};
}

function readSource(main, builder) {
    const source = new GramlotBuilderBag(null, builder);
    source.setBackref();
    for (const child of main.childNodes) {
        if (child.nodeType === 1) appendElement(child, source, builder);
        else if ((child.nodeType === 3 || child.nodeType === 4) && child.data.trim()) {
            throw new TypeError('Expected Source elements inside <main>');
        }
    }
    return source;
}

/** A remote fragment contributes only Source. Initial Data belongs to the page document. */
export function readXmlRecipe(xml, builder, DOMParser) {
    return readSource(recipeSections(xml, DOMParser).main, builder);
}

function readData(element) {
    // Use Bag's XML label, attribute and nested Bag conventions. Recipe leaf values
    // and scalar attributes use the same TYTX suffixes as Source attributes.
    const bag = Bag.fromXml(element.outerHTML);
    function decode(branch) {
        for (const node of branch.getNodes()) {
            const attrs = Object.fromEntries(Object.entries(node.attr ?? {}).map(([key, value]) =>
                [key, typeof value === 'string' ? scalar(value) : value]));
            node.setAttr(attrs, false, false, false);
            if (node.staticValue instanceof Bag) decode(node.staticValue);
            else if (typeof node.staticValue === 'string') node.setValue(scalar(node.staticValue), false);
        }
    }
    decode(bag);
    return bag;
}

/** Decode a complete startup or editor document before applying any page state. */
export function readXmlRecipeDocument(xml, builder, DOMParser) {
    const {main, data} = recipeSections(xml, DOMParser);
    return {
        source:readSource(main, builder),
        data:data ? readData(data) : null,
        get dataText() {
            if (!data) return '';
            const {start, end} = sectionSpan(xml, data);
            return xml.slice(start, end);
        },
    };
}

function scalarText(value) {
    if (typeof value === 'string') {
        const suffix = value.split('::').at(-1);
        if (!value || (value.includes('::') && (suffix === 'NN' || getRegisteredType(suffix)))) return value + '::T';
        return value;
    }
    const text = toTytx(value, null, {_forceSuffix:true});
    const suffix = text.slice(text.lastIndexOf('::') + 2);
    if (suffix !== 'NN' && !getRegisteredType(suffix)) throw new TypeError('Recipe value requires a registered TYTX scalar');
    return text;
}

// Nested strings pass through TYTX hydration as well. Quote literal suffixes
// before handing the object to TYTX so a text leaf keeps its original type.
function compoundValue(value) {
    if (typeof value === 'string' && value.includes('::')) return value + '::T';
    if (Array.isArray(value)) return value.map(compoundValue);
    if (isCompound(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, compoundValue(item)]));
    }
    return value;
}

function attributeText(value) {
    if (typeof value === 'string' && value.endsWith('::JS')) return value + '::T';
    if (!isCompound(value)) return scalarText(value);
    const text = toTytx(compoundValue(value));
    return text.endsWith('::JS') ? text : text + '::JS';
}

// Omit labels the Builder will recreate. Keep custom labels and labels of moved siblings.
function writeChildren(document, source, parentSchema) {
    const seen = new Set();
    const next = new Map();
    return source.getNodes().map(node => {
        const tag = node.nodeTag;
        let index = next.get(tag) ?? 0;
        while (seen.has(`${tag}_${index}`)) index++;
        next.set(tag, index);
        const defaultLabel = node.builder.schema[tag]?.node_label ?? `${tag}_${index}`;
        seen.add(node.label);
        const fixed = parentSchema?.collection_key || parentSchema?._subSpec?.get(tag)?.max === 1;
        return writeElement(document, node, !fixed && node.label !== defaultLabel);
    });
}

function writeElement(document, node, explicitLabel) {
    if (node.resolver) throw new TypeError(`Cannot export unresolved Source at ${node.label}`);
    const element = document.createElement(node.nodeTag);
    if (explicitLabel) element.setAttribute('node_label', node.label);
    for (const [name, value] of Object.entries(node.getAttr())) {
        if (name !== '_meta') element.setAttribute(name, attributeText(value));
    }
    const value = node.staticValue;
    if (value instanceof GramlotBuilderBag) {
        for (const child of writeChildren(document, value, node.builder.schema[node.nodeTag])) element.append(child);
    } else if (value != null) {
        element.textContent = scalarText(value);
    }
    return element;
}

// DOM parsing validates the document. Source offsets let an editor preserve the
// original encoding declaration, whitespace, namespaces and surrounding sections.
function sectionSpan(xml, element) {
    const index = Array.from(element.parentNode.children).indexOf(element);
    const markup = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<\/?[^\s/>]+(?:[^>"']|"[^"]*"|'[^']*')*>/g;
    let depth = 0, childIndex = 0, start, openEnd;
    for (const token of xml.matchAll(markup)) {
        const tag = token[0];
        if (tag.startsWith('<!') || tag.startsWith('<?')) continue;
        if (tag.startsWith('</')) {
            depth--;
            if (depth === 1 && start !== undefined) return {start, openEnd, close:token.index, end:token.index + tag.length};
        } else {
            const empty = tag.endsWith('/>');
            if (depth === 1 && childIndex++ === index) {
                start = token.index;
                openEnd = start + tag.length;
                if (empty) return {start, openEnd, close:null, end:openEnd};
            }
            if (!empty) depth++;
        }
    }
    throw new Error(`Cannot locate recipe section ${element.tagName}`);
}

/** Serialize only authored Source and the optional explicit Data draft. */
export function writeXmlRecipe(source, original, window, dataText) {
    let xml = original ?? '<gramlot>\n  <main/>\n</gramlot>\n';
    const {main, data} = recipeSections(xml, window.DOMParser);
    const serializer = new window.XMLSerializer();
    const elements = source ? writeChildren(main.ownerDocument, source).map(element => serializer.serializeToString(element)) : [];
    const content = elements.length ? '\n    ' + elements.join('\n    ') + '\n  ' : '';
    const span = sectionSpan(xml, main);
    const opening = xml.slice(span.start, span.openEnd);
    const mainText = span.close === null ? opening.slice(0, -2) + '>' + content + '</main>'
        : opening + content + xml.slice(span.close, span.end);
    const edits = [{start:span.start, end:span.end, text:mainText}];
    const dataSpan = data && sectionSpan(xml, data);
    const originalData = dataSpan ? xml.slice(dataSpan.start, dataSpan.end) : '';
    if (dataText !== undefined && dataText !== originalData) {
        if (dataText.trim()) {
            const draft = new window.DOMParser().parseFromString(dataText, 'application/xml');
            const root = draft.documentElement;
            if (draft.doctype || root.tagName !== 'data' || root.namespaceURI ||
                Array.from(draft.childNodes).some(node => node !== root) ||
                draft.getElementsByTagNameNS('*', 'parsererror').length) {
                throw new Error('Initial Data must be a single <data> element');
            }
            readData(root);
        }
        if (dataSpan) edits.push({...dataSpan, text:dataText});
        else if (dataText.trim()) edits[0].text = dataText + '\n  ' + mainText;
    }
    for (const edit of edits.sort((a,b) => b.start - a.start)) {
        xml = xml.slice(0, edit.start) + edit.text + xml.slice(edit.end);
    }
    recipeSections(xml, window.DOMParser);
    return xml;
}
