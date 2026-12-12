import {fromTytx, fromTytxIter} from '@genrojs/tytx';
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
        if (accessor.namespaceURI) {
            throw new TypeError(`<${accessor.tagName}> inside <${name}> must name an unnamespaced accessor`);
        }
        if (result === undefined) throw new TypeError(`<${name}> does not accept accessors`);
        const target = sourceTarget(result[accessor.tagName]);
        if (!(target instanceof SourceBagNode)) {
            throw new TypeError(`<${name}> has no accessor <${accessor.tagName}>`);
        }
        const accessorAttrs = Object.fromEntries(Array.from(accessor.attributes,
            attr => [attr.name, attributeValue(attr.value)]));
        if (Object.keys(accessorAttrs).length) target.setAttr(accessorAttrs);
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
    };
}
