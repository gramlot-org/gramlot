import {isTextInput, textInputDefaults} from '../text-input-defaults.js';
import {bindIcons, renderIcon, projectIconAttributes} from '../icons.js';
import {FormattedContent} from '../boolean-format.js';
import {renderFormatted} from '../formatted-content.js';
import {createLabelbox, projectLabelbox, labelboxStyle} from './labelbox.js';
import {commandFrame, frameRecipient} from './menu-command.js';
import {randomId} from '../random-id.js';
import {SourceBag, resolveRenderTag, sourceAttributeItems, SvgBuilder, pointerTransform} from '@genrojs/builders';
import {ControlAdapter} from './controls.js';
import {META_ATTRIBUTES, SVG_NS, VOID_TAGS, XHTML_NS} from '../renderer/attributes.js';
import {requireNoScriptAttributes, requireStyleClassAttributes} from '../renderer/attributes.js';
import {webcomponentCode} from '../webcomponent.js';

const DEFAULT_TEXT = Symbol('source text');
const ATTRIBUTE_NS = {
    xmlns: 'http://www.w3.org/2000/xmlns/',
    xlink: 'http://www.w3.org/1999/xlink',
    xml: 'http://www.w3.org/XML/1998/namespace',
};

// Attribute presence and native property reflection are DOM concerns. The active grammar owns
// which attributes a declaration accepts.
const BOOLEAN_PROPERTIES = new Set([
    'allowFullscreen', 'async', 'autofocus', 'autoplay', 'checked', 'controls', 'default',
    'defer', 'disabled', 'formNoValidate', 'hidden', 'inert', 'isMap', 'itemscope', 'loop',
    'multiple', 'muted', 'noModule', 'noValidate', 'open', 'playsInline', 'readOnly',
    'required', 'reversed', 'selected',
]);
const REFLECTED_PROPERTIES = new Set(['checked', 'muted', 'selected', 'value']);
const PROPERTY_NAMES = new Map([
    ['allowfullscreen', 'allowFullscreen'], ['formnovalidate', 'formNoValidate'],
    ['ismap', 'isMap'], ['nomodule', 'noModule'], ['novalidate', 'noValidate'],
    ['playsinline', 'playsInline'], ['readonly', 'readOnly'],
]);

function domPropertyName(name) {
    const camel = name.replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
    return PROPERTY_NAMES.get(camel.toLowerCase()) ?? camel;
}

/**
 * HTML elements of an HTML document, including embedded SVG elements. Grammar stays on the builder; attribute
 * names and style arrive adapted by the renderers (GramlotHtmlRenderer, GramlotSvgRenderer).
 */
export class HtmlElement {
    constructor({icons, format, metadataAttributes = [], invokeScript = null, invokeAction = null, callLogic = null, reportError = null, uploadContext = null} = {}) {
        this.icons = icons;
        this.format = format;
        this.uploadContext = uploadContext;
        this.invokeScript = invokeScript;
        this.invokeAction = invokeAction;
        this.callLogic = callLogic;
        this.reportError = reportError;
        this.metadataAttributes = new Set([...META_ATTRIBUTES, '_text', ...metadataAttributes]);
    }

    definition(node) {
        const builder = node.builder;
        const declaration = builder.schema[builder.schemaTag(node.nodeTag)];
        const meta = {...declaration._meta, ...node.getAttr('_meta')};
        const tag = node.nodeTag === 'webcomponent' ? webcomponentCode(node.getAttr()) : resolveRenderTag(node.nodeTag, {
            renderTag: meta.render_tag, ns: node.getAttr('ns'),
            dialectName: builder.constructor._name,
        });
        // A foreignObject is an SVG element even when its descendants use an HTML builder.
        const namespace = tag === 'foreignObject' ? SVG_NS
            : meta.render_attributes?.xmlns ?? node.getAttr('xmlns')
            ?? (builder instanceof SvgBuilder ? SVG_NS : XHTML_NS);
        return {meta, namespace, tag};
    }

    validate(node, builder = node.builder) {
        this.validateLabelbox(node);
        const branch = node.value instanceof SourceBag;
        const text = branch ? node.getAttr('_text') : node.value;
        if (text != null && !['string', 'number', 'boolean'].includes(typeof text)) {
            throw new TypeError('HTML text must be scalar');
        }
        const component = this.definition(node).meta.gramlot_component;
        for (const [key, value] of Object.entries(node.attr)) {
            // Declared component parameters are checked by the builder schema;
            // only ordinary DOM attributes must be scalar.
            if (component && Object.hasOwn(component.parameters, key)) continue;
            if (node.nodeTag === 'menuline' && key === 'parameters') continue;
            if (this.metadataAttributes.has(key) || ['ask', '_ask'].includes(key) || (value && typeof value === 'object' && Object.hasOwn(value, '$gramlotRef'))) continue;
            if (value != null && !['string', 'number', 'boolean'].includes(typeof value)) {
                throw new TypeError(`HTML attribute ${key} must be scalar`);
            }
        }
        const declaredAttrs = Object.fromEntries(Object.entries(node.attr)
            .filter(([key]) => !this.metadataAttributes.has(key)));
        const childTags = branch
            ? node.value.getNodes().map(child => child.nodeTag).filter(Boolean)
            : [];
        builder.validateNode(node, {value: text, attrs: declaredAttrs, childTags});
    }

    hasLabelbox(node) {
        const component = this.definition(node).meta.gramlot_component;
        if (component?.labelbox) return true;
        if (component?.presentationDefaults.length) return Object.hasOwn(node.attr, 'lbl');
        return Object.keys(node.attr).some(name => name === 'lbl' || name.startsWith('lbl_') || name.startsWith('box_'));
    }

    validateLabelbox(node) {
        if (!this.hasLabelbox(node)) return;
        const {tag,namespace} = this.definition(node);
        if ((namespace !== XHTML_NS && tag !== 'svg') || ['html','head','body','style','script','link','meta','title','base','tr','td','th','thead','tbody','tfoot','col','colgroup','caption','option','optgroup','li','dt','dd','source','track','param','area'].includes(tag))
            throw new TypeError('Labelbox requires content that can be placed in an HTML flow container');
        const parent = node.parentNode;
        if (parent?.nodeTag) {
            const definition = this.definition(parent);
            if ((definition.namespace !== XHTML_NS && definition.tag !== 'foreignObject')
                || ['table','thead','tbody','tfoot','tr','colgroup','select','optgroup','ul','ol','dl','p','button','label'].includes(definition.tag))
                throw new TypeError('Labelbox requires an HTML flow container');
        }
    }

    create(node, document, tag = null, attrs = node.attr, visible = null, existing = null) {
        const {tag: defaultTag, namespace, meta} = this.definition(node);
        tag ??= defaultTag;
        const element = existing ?? (namespace === XHTML_NS
            ? document.createElement(tag) : document.createElementNS(namespace, tag));
        bindIcons(element, this.icons);
        if (meta.gramlot_component && element.constructor.gramlotComponent?.tag !== tag) {
            throw new Error(`Component collection must be activated before rendering ${tag}`);
        }
        if (meta.gramlot_component?.dataScope) {
            element.readDataScope = () => {
                if (!node.getAttr('datapath')) throw new Error('Data scope requires an explicit datapath');
                return node.getRelativeData('.');
            };
        }
        if (meta.gramlot_component?.sourceContext) {
            element.setSourceContext({
                sourceNode: node,
                frameRecipient: () => frameRecipient(commandFrame(node)),
                // Open the page of an iframe in a browser window; the window receives the Data paths of the iframe.
                openFrameWindow: (frame, features) => node.rootBuilder.binding.gramlot._frames.openWindow(frame, features),
                locale: node.rootBuilder.binding.gramlot.locale,
                timeZone: node.rootBuilder.binding.gramlot.timeZone,
                collectionView: (path, rowMode) => node.rootBuilder.binding.collectionView(node, path, rowMode),
                format: this.format,
                upload: () => this.uploadContext(),
                terminalUrl: session => {
                    const store = node.rootBuilder.binding.gramlot._pageStore;
                    if (!store) throw new Error('A terminal requires a server with a PageStore channel (websocket)');
                    return store.terminalUrl(session);
                },
                reportError: (error, title) => this.reportError(node, error, title),
                publish: (topic, payload) => node.publish(topic, payload),
                writeParameter: (name, value, attributes = null) => this.writeParameter(node, name, value, attributes),
                attrDatapath: name => this.attrDatapath(node, name),
                getStaticData: path => this.getStaticData(node, path),
                // The value at the Data `path` relative to the node, read without running resolvers, and its write.
                readRelativeData: path => this.getStaticData(node, node.absDatapath(path)),
                setRelativeData: (path, value, attributes = null) => node.setRelativeData(path, value, {attributes}),
                // The tree's store, read from its storepath (`*S`, `*D` or a Data path) at each call.
                treeStore: () => node.rootBuilder.binding.treeStore(node),
                callLogic: (name, keywords) => this.callLogic(node, name, keywords),
                // Run the node's `action` with its resolved attributes and `keywords`, as a button does.
                invokeAction: keywords => this.invokeAction(node, keywords),
            });
        }
        const text = document.createTextNode(this.text(node));
        if (namespace !== XHTML_NS || !VOID_TAGS.has(tag)) element.append(text);
        const record = {element, text, tag, presentation: element};
        if (this.hasLabelbox(node)) {
            this.validateLabelbox(node);
            const controlBox = document.createElement('div'); controlBox.append(element);
            record.labelbox = createLabelbox(document,controlBox);
            record.labelbox.choose = value => {
                if (node.pointerType(node.getAttr('lbl_value'))) this.writeParameter(node, 'lbl_value', value);
                else node.setAttr({lbl_value:value});
            };
            record.presentation = record.labelbox.box;
            record.labelId = `gramlot-label-${randomId()}`;
            record.controlId = `gramlot-control-${randomId()}`;
            const style = document.createElement('style'); style.textContent = labelboxStyle;
            record.presentation.prepend(style);
            if (meta.gramlot_component?.labelbox) element.setLabelbox(record.labelbox);
        }
        this.update(record, node, attrs, DEFAULT_TEXT, visible);
        return record;
    }

    matches(record, node) {
        const {tag, namespace} = this.definition(node);
        return (namespace === XHTML_NS ? record.tag.toLowerCase() === tag.toLowerCase() : record.tag === tag)
            && record.element.namespaceURI === namespace;
    }

    /**
     * Write `value`, produced in the DOM, through the attribute `name` of `node`: the one DOM → Data
     * rule, used by component parameters and by ControlAdapter.commit. Only a plain reactive `^`
     * pointer writes; a literal, a `=` pointer and a pointer with a suffix write nothing (no inverse
     * conversion, 11.81). A value equal (`Object.is`) to the Data value is not written, as the legacy
     * `setAttributeInDatasource` with `lazySet`: a null value on a missing path creates no Data node.
     * `attributes` (legacy `setRelativeData` attributes, such as `_valuelabel`) go on the written Data node.
     */
    writeParameter(node, name, value, attributes = null) {
        const pointer = node.getAttr(name);
        if (node.pointerType(pointer) === '^' && !pointerTransform(pointer)
            && !Object.is(node.getRelativeData(pointer.slice(1)), value)) {
            node.setRelativeData(pointer.slice(1), value, {
                attributes,
                removeNullAttributes: name === 'value' ? node._internal.removeNullAttributes : undefined,
            });
        }
    }

    /**
     * The absolute Data path of the original attribute `name` of `node`, as the legacy
     * `attrDatapath`: a `^`/`=` pointer loses its symbol, a plain string (`storepath`) is a path;
     * relative paths and symbolic anchors resolve in the node's context. A missing attribute and a
     * pointer on a null path (Q7) give null. The path is resolved at each call, never kept.
     */
    attrDatapath(node, name) {
        const value = node.getAttr(name);
        if (value == null) return null;
        if (typeof value !== 'string' || value.startsWith('==')) {
            throw new TypeError(`${node.nodeTag} '${node.label}': attribute '${name}' is not a Data path`);
        }
        return node.absDatapath(value);
    }

    /**
     * The value at the absolute Data `path`, read without running resolvers (Bag `getItem` with
     * `isStatic`); null on a null path (Q7). The caller reads at each use and keeps nothing.
     */
    getStaticData(node, path) {
        if (path === null) return null;
        if (typeof path !== 'string' || !path) throw new TypeError(`A static Data read requires a path: ${path}`);
        return node.data.getItem(path, null, true);
    }

    compose(record, text, children) {
        this.writeText(record, text);
        for (const child of children) record.element.append(child);
    }

    /**
     * Write the node text of `record`. A formatted boolean with elements or markup is rendered in its own
     * span after the text node (#221); any other value is the text node data.
     */
    writeText(record, textValue) {
        const {element, text} = record;
        const formatted = textValue instanceof FormattedContent;
        const nextText = formatted || textValue == null ? '' : String(textValue);
        if (text.data !== nextText) text.data = nextText;
        if (formatted) {
            if (!record.formatted) {
                record.formatted = element.ownerDocument.createElement('span');
                text.after(record.formatted);
            }
            renderFormatted(textValue, record.formatted, element);
        } else if (record.formatted) {
            record.formatted.remove();
            record.formatted = null;
        }
    }

    /**
     * Apply `attrs` and the text; the declaration's `render_attributes` win. `visible === false`
     * sets `style.visibility = 'hidden'` after the attributes, so a `style` change keeps it; any
     * other value gives the current `style` back (V1, legacy genro_wdg.js). The `value` of a form
     * control belongs to its ControlAdapter: neither the attribute nor the property is written here.
     */
    update(record, node, attrs = node.attr, textValue = DEFAULT_TEXT, visible = null, change = null) {
        if (node.nodeTag === 'script') {
            for (const [name, code] of node.codeAttributes()) {
                if (node.activatedCode(name) !== code) {
                    throw new Error(`script '${node.label}': '${name}' runs only as received with the Source`);
                }
            }
        }
        const {element, text} = record;
        if (this.hasLabelbox(node) && !record.labelbox)
            throw new TypeError('Declare lbl or box_* when creating an experimental HTML labelbox');
        const isHtml = element.namespaceURI === XHTML_NS;
        if (element.namespaceURI === SVG_NS) {
            const {movable, moveId, moveParent, moveFrom, moveTo, moveOffsets, zoom, ...native} = attrs;
            attrs = native;
        }
        const renderAttributes = this.definition(node).meta.render_attributes ?? {};
        const previous = record.attrs ?? {};
        const adapt = values => {
            requireNoScriptAttributes(node, values, node.builder.constructor.dialectPrefixes);
            requireStyleClassAttributes(node, values, node.builder.constructor.dialectPrefixes);
            return node.builder.renderer_html.adaptAttrs(values);
        };
        const parent = node.parentNode;
        if (parent?._getMeta('gramlot_component')?.childParameters) {
            const Parent = element.ownerDocument.defaultView.customElements.get(parent._getMeta('render_tag'));
            // A child parameter marked childParameter is offered to the parent's child parameter of the same name;
            // the child keeps it for its own projection.
            const childParameters = parent._getMeta('gramlot_component').childParameters;
            const offered = Object.entries(this.definition(node).meta.gramlot_component?.parameters ?? {})
                .filter(([name, spec]) => spec.childParameter && Object.hasOwn(childParameters, name))
                .map(([name, spec]) => [name, attrs[name] ?? spec.default]);
            const projected = Parent.projectChild(record.presentation, {...attrs, ...Object.fromEntries(offered)}, {
                label: node.label,
                adapt,
                invoke: (name, code, keywords) => this.invokeScript(node, name, code, keywords),
                reportError: (error, title) => this.reportError(node, error, title),
                publish: (topic, payload) => node.publish(topic, payload),
                publishParent: (topic, payload) => parent.publish(topic, payload),
                writeParameter: (name, value) => this.writeParameter(node, name, value),
                remove: () => node.parentBag.popNode(node.label),
            });
            attrs = {...projected, ...Object.fromEntries(offered.filter(([name]) => attrs[name] != null).map(([name]) => [name, attrs[name]]))};
        }
        if (record.labelbox) {
            record.labelbox.box.style.visibility = '';
            const parameters = this.definition(node).meta.gramlot_component?.parameters ?? {};
            const defaults = Object.fromEntries(Object.entries(parameters)
                .filter(([name, spec]) => name.startsWith('lbl_') && Object.hasOwn(spec, 'default'))
                .map(([name, spec]) => [name, spec.default]));
            if (attrs.lbl_variant === 'card' && attrs.lbl_position == null) delete defaults.lbl_position;
            projectLabelbox(record.labelbox, {...defaults, ...attrs}, adapt);
        }
        const iconAttributes = attrs;
        if (this.definition(node).meta.gramlot_component) {
            // A component reads its data and structure by address when it draws; the path of the
            // Data change that asked for the projection (null otherwise) tells it what changed.
            attrs = element.projectAttributes(attrs, adapt, change?.path ?? null);
            const slot = element.shadowRoot?.querySelector('[iconslot=""]');
            if (slot && Object.hasOwn(iconAttributes, 'icon')) {
                renderIcon(element, slot, element.entryIcon ?? iconAttributes.icon);
                attrs = {...attrs}; delete attrs.icon;
            }
        } else if (isHtml && !VOID_TAGS.has(record.tag) && (attrs.icon != null || record.icon)) {
            if (!record.icon) {
                record.icon = element.ownerDocument.createElement("span");
                record.icon.setAttribute("aria-hidden", "true");
                record.icon.style.cssText = "display:inline-flex;vertical-align:middle;margin-inline-end:.35em";
                element.prepend(record.icon);
            }
            renderIcon(element, record.icon, attrs.icon);
            record.icon.hidden = !attrs.icon;
            attrs = {...attrs}; delete attrs.icon;
        }
        if (record.labelbox) {
            attrs = Object.fromEntries(Object.entries(attrs).filter(([name]) =>
                name !== 'lbl' && !name.startsWith('lbl_') && !name.startsWith('box_')));
            if (attrs.slot != null) record.presentation.setAttribute('slot', attrs.slot);
            else if (record.presentationSlot != null) record.presentation.removeAttribute('slot');
            record.presentationSlot = attrs.slot;
            delete attrs.slot;
        }
        attrs = projectIconAttributes(iconAttributes, attrs, element.ownerDocument);
        attrs = Object.fromEntries(sourceAttributeItems({...attrs, ...renderAttributes}));
        if (isHtml && isTextInput(element.localName, String(attrs.type ?? 'text'))) {
            attrs = {...textInputDefaults, ...attrs};
        }
        const controlled = ControlAdapter.classFor(element, attrs) !== null;
        if (textValue === DEFAULT_TEXT) textValue = this.text(node);
        this.writeText(record, textValue);
        const keys = [...new Set([...Object.keys(previous), ...Object.keys(attrs)])];
        // The browser reads `sandbox` when `src` or `srcdoc` starts a navigation: `sandbox` is written first.
        keys.sort((a, b) => (b === 'sandbox') - (a === 'sandbox')
            || (isHtml && element.localName === 'input' ? (b === 'type') - (a === 'type') : 0));
        for (const key of keys) {
            if (this.metadataAttributes.has(key) || ['ask', '_ask'].includes(key) || (controlled && key === 'value')) continue;
            const value = attrs[key];
            if (isHtml && key === 'multiple' && ['input', 'select'].includes(element.localName)) {
                if (element.multiple !== Boolean(value)) element.multiple = Boolean(value);
                continue;
            }
            if (isHtml && element.localName === 'input' && key === 'type') {
                if (!Object.is(previous.type, value)) {
                    if (value == null) element.removeAttribute('type');
                    else element.type = String(value);
                }
                continue;
            }
            const attrName = key;
            const propertyName = domPropertyName(attrName);
            const isBoolean = isHtml && BOOLEAN_PROPERTIES.has(propertyName)
                && typeof element[propertyName] === 'boolean';
            const prefix = attrName === 'xmlns' ? 'xmlns'
                : (attrName.includes(':') ? attrName.split(':')[0] : '');
            const namespace = Object.hasOwn(ATTRIBUTE_NS, prefix) ? ATTRIBUTE_NS[prefix] : null;
            if (!Object.is(previous[key], value)) {
                if (value == null || (isBoolean && !value)) {
                    if (namespace) element.removeAttributeNS(namespace, attrName.split(':').at(-1));
                    else element.removeAttribute(attrName);
                } else if (namespace) element.setAttributeNS(namespace, attrName, String(value));
                else element.setAttribute(attrName, isBoolean ? '' : String(value));
            }
            if (isHtml && (isBoolean || REFLECTED_PROPERTIES.has(propertyName)) && propertyName in element) {
                const target = propertyName === 'value' ? (value == null ? '' : String(value)) : Boolean(value);
                if (element[propertyName] !== target) element[propertyName] = target;
            }
        }
        if (visible === false) {
            if (element.style.visibility !== 'hidden') element.style.visibility = 'hidden';
        } else if (record.visible === false) {
            if (attrs.style == null) element.removeAttribute('style');
            else element.setAttribute('style', String(attrs.style));
        }
        record.visible = visible;
        // Retain what was applied, including metadata, so later updates can remove it.
        if (record.labelbox) {
            const {fieldLabel,labelBox,box} = record.labelbox;
            if (['input','textarea','select','button','output','meter','progress'].includes(record.tag)) {
                if (!element.id) element.id = record.controlId;
                fieldLabel.htmlFor = element.id;
            } else {
                fieldLabel.id = record.labelId;
                if (!this.definition(node).meta.gramlot_component?.labelbox) {
                    box.setAttribute('role','group');
                    if (labelBox.hidden) box.removeAttribute('aria-labelledby');
                    else box.setAttribute('aria-labelledby',fieldLabel.id);
                }
            }
            box.hidden = !!attrs.hidden;
            if (visible === false) box.style.visibility = 'hidden';
        }
        record.attrs = attrs;
    }

    text(node) {
        if (node.value instanceof SourceBag) {
            return node.getAttr('_text') == null ? '' : String(node.attr._text);
        }
        return node.value == null ? '' : String(node.value);
    }
}
