/** DOM-free component definitions and their portable Builder declarations. */
import {webcomponentCode} from '../webcomponent.js';
import {appendComponentStyle} from './parameters.js';

// Parent and child may be registered by different collections, in either order.
const componentClasses = new WeakMap();

function freeze(value) {
    for (const child of Object.values(value)) if (child && typeof child === 'object') freeze(child);
    return Object.freeze(value);
}
function annotation(parameter) {
    if (!parameter.annotation && typeof parameter.dtype !== 'string' && !Array.isArray(parameter.dtype)) throw new TypeError('Component parameter requires dtype');
    const alternatives = parameter.annotation ? [structuredClone(parameter.annotation)]
        : (Array.isArray(parameter.dtype) ? parameter.dtype : [parameter.dtype]).map(dtype => ({kind: 'dtype', dtype}));
    if (parameter.nullable) alternatives.push({kind: 'dtype', dtype: 'NN'});
    if (parameter.binding && parameter.dtype !== 'T') alternatives.push({kind: 'annotated',
        base: {kind: 'dtype', dtype: 'T'},
        metadata: [{kind: 'regex', pattern: '^[\\^=].+', flags: 0}]});
    return alternatives.length === 1 ? alternatives[0] : {kind: 'union', items: alternatives};
}

/** Compose effective metadata without invoking a DOM class factory. */
export function defineComponent({
    name, tag, base, extends: parent, _text = parent?._text, css, doc = null, mixins = [], parameters = {}, variants = [], examples = [],
    subTags = parent?.subTags ?? '', presentationDefaults = parent?.presentationDefaults ?? [],
    dataScope = parent?.dataScope ?? false, command = parent?.command ?? false, childParameters = {},
    childParameterPattern = parent?.childParameterPattern ?? null, descendantParameters = {},
    sourceContext = parent?.sourceContext ?? false, dragSource = parent?.dragSource ?? false, implementation
}) {
    webcomponentCode({code: tag});
    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(name)) throw new TypeError('Invalid component authoring name');
    if (parent !== undefined) {
        if (!componentClasses.has(parent)) throw new TypeError('extends requires a component descriptor');
        if (base !== undefined) throw new TypeError('Choose either base or extends');
        if (tag === parent.tag) throw new TypeError('A derived component requires its own tag');
    } else if (typeof base !== 'function') throw new TypeError('A component requires a base factory or extends');
    if ((!parent || implementation !== undefined) && typeof implementation !== 'function') {
        throw new TypeError('Component implementation must be a class factory');
    }
    if (css !== undefined && typeof css !== 'string') throw new TypeError('Component CSS must be text');
    if (childParameterPattern !== null && typeof childParameterPattern !== 'string') throw new TypeError('childParameterPattern must be regular expression text');
    if (!Array.isArray(examples) || examples.some(example => !example ||
        typeof example.title !== 'string' || !example.title.trim() || typeof example.build !== 'function')) {
        throw new TypeError('Component examples must be a list of {title, build} entries');
    }
    const effective = {...(parent ?? base).parameters};
    if (parent?.variants) delete effective.variant;
    for (const mixin of mixins) {
        for (const [key, spec] of Object.entries(mixin.parameters)) {
            if (Object.hasOwn(effective, key)) throw new Error(`Duplicate mixin parameter: ${key}`);
            effective[key] = spec;
        }
    }
    Object.assign(effective, parameters);
    if (!Array.isArray(variants)) throw new TypeError('Component variants must be a list');
    if (variants.length) {
        if (Object.hasOwn(effective, 'variant')) throw new TypeError('Duplicate component parameter: variant');
        const names = new Set();
        for (const variant of variants) {
            if (!variant || typeof variant.name !== 'string' || !variant.name.trim() ||
                Object.keys(variant).some(key => !['name', 'attributes', 'css'].includes(key)) ||
                (Object.hasOwn(variant, 'css') && typeof variant.css !== 'string') ||
                (Object.hasOwn(variant, 'attributes') && (!variant.attributes ||
                    Object.getPrototypeOf(variant.attributes) !== Object.prototype || Object.hasOwn(variant.attributes, 'variant')))) {
                throw new TypeError('A component variant requires a name and accepts an attributes dictionary and CSS text');
            }
            if (names.has(variant.name)) throw new TypeError(`Duplicate component variant: ${variant.name}`);
            names.add(variant.name);
        }
        effective.variant = {dtype: 'T', binding: 'read', nullable: true, default: null, enum: [...names]};
    }
    for (const spec of Object.values(effective)) {
        annotation(spec);
        if (spec.required !== undefined && (spec.required !== true || Object.hasOwn(spec, 'default'))) throw new TypeError('A required component parameter is true and has no default');
    }
    const component = Object.freeze({name, tag, ...(parent ? {extends: parent} : {base}),
        ...(css !== undefined ? {css} : {}), doc, subTags, presentationDefaults: Object.freeze([...presentationDefaults]),
        dataScope, command, mixins: Object.freeze([...mixins]),
        ...(variants.length ? {variants: freeze(structuredClone(variants))} : {}),
        labelbox: parent?.labelbox || mixins.some(mixin => mixin.labelbox === true),
        examples: Object.freeze(examples.map(({title, build}) => Object.freeze({title, build}))),
        ...(_text ? {_text: freeze(structuredClone(_text))} : {}),
        parameters: freeze(structuredClone(effective)),
        childParameters: freeze(structuredClone({...parent?.childParameters, ...childParameters})),
        childParameterPattern,
        descendantParameters: freeze(structuredClone({...parent?.descendantParameters, ...descendantParameters})),
        sourceContext, dragSource, implementation});
    componentClasses.set(component, new WeakMap());
    return component;
}

function componentClass(component, window) {
    const classes = componentClasses.get(component);
    if (classes.has(window)) return classes.get(window);
    let Base;
    if (component.extends) {
        const Parent = componentClass(component.extends, window);
        // Hide the parent hook before applying local mixins and implementation.
        Base = class extends Parent {
            constructor() {
                super();
                // A parent may also install its hook as an instance field.
                delete this.setVariant;
            }
        };
        Object.defineProperty(Base.prototype, 'setVariant', {value: undefined, writable: true});
    } else {
        Base = component.base(window.HTMLElement);
    }
    for (const mixin of component.mixins) Base = mixin(Base);
    if (component.implementation) Base = component.implementation(Base);
    const Class = component.css === undefined ? Base : class extends Base {
        constructor() {
            super();
            appendComponentStyle(this, component.css);
        }
    };
    Object.defineProperty(Class, 'gramlotComponent', {value: component});
    classes.set(window, Class);
    return Class;
}

export class ComponentCollection {
    #classes = new WeakMap();
    constructor({name, components, dependencies = [], css = [], assets = {}, registerCommands = () => {}}) {
        if (typeof name !== 'string' || !name) throw new TypeError('Collection name must be nonempty');
        if (!Array.isArray(dependencies) || dependencies.some(item => !(item instanceof ComponentCollection))) {
            throw new TypeError('Collection dependencies must be collection objects');
        }
        if (!Array.isArray(css) || css.some(url => !(url instanceof URL)) ||
                !assets || typeof assets !== 'object' || Array.isArray(assets) ||
                Object.values(assets).some(url => !(url instanceof URL))) {
            throw new TypeError('Collection css/assets require URL objects');
        }
        if (typeof registerCommands !== 'function') throw new TypeError('registerCommands must be a function');
        this.dependencies = Object.freeze([...dependencies]);
        this.css = Object.freeze([...css]);
        this.assets = Object.freeze({...assets});
        this.registerCommands = registerCommands;
        this.name = name;
        this.components = Object.freeze([...components]);
        const names = new Set(), tags = new Set();
        for (const component of components) {
            if (names.has(component.name.toLowerCase()) || tags.has(component.tag)) {
                throw new Error(`Duplicate component: ${component.name}`);
            }
            names.add(component.name.toLowerCase()); tags.add(component.tag);
        }
    }
    /** Same JSON consumed by Python and JavaScript Builders. */
    toDocument() {
        return {document_format: {name: 'builder_grammar', version: '1.1'},
            grammar: {name: this.name, version: null, title: this.name, description: null},
            abstracts: {}, elements: Object.fromEntries(this.components.map(component => [component.name, {
                doc: component.doc, sub_tags: component.subTags, parent_tags: null, inherits_from: null, ns: null,
                node_label: null, collection_key: null,
                attributes: {parameters: [
                    // A parameter with `required: true` has no default: the Builders reject the element without it.
                    ...Object.entries(component.parameters).map(([name, spec]) => ({name,
                        kind: 'keyword_only', role: 'attribute', annotation: annotation(spec),
                        ...(spec.required ? {has_default: false} : {has_default: true, default: spec.default ?? null})})),
                    {name: 'attr', kind: 'var_keyword', role: 'attribute',
                        annotation: {kind: 'any'}, has_default: false}],
                    accepts_var_keyword: true, accepts_var_positional: false},
                _meta: {render_tag: component.tag, gramlot_component: {parameters: structuredClone(component.parameters),
                    // Both authoring spellings project to this DOM name. A component parameter would consume it.
                    'aria-label': {dtype: 'T', qualification: 'intl_str'},
                    // Positional content stays separate from keyword attributes, even after promotion.
                    ...(component._text ? {_text: structuredClone(component._text)} : {}),
                    // Capture the authored method while preparing the grammar, before browser minification.
                    ...(component.examples.length ? {examples:component.examples.map(({title, build}) =>
                        ({title, source:build.toString()}))} : {}),
                    ...(component.variants ? {variants: structuredClone(component.variants.map(({css, ...metadata}) => metadata))} : {}),
                    presentationDefaults: [...component.presentationDefaults], dataScope: component.dataScope, command: component.command,
                    ...(Object.keys(component.childParameters).length ? {childParameters: structuredClone(component.childParameters)} : {}),
                    ...(component.childParameterPattern !== null ? {childParameterPattern: component.childParameterPattern} : {}),
                    ...(Object.keys(component.descendantParameters).length ? {descendantParameters: structuredClone(component.descendantParameters)} : {}),
                    ...(component.sourceContext ? {sourceContext: true} : {}),
                    ...(component.labelbox ? {labelbox: true} : {}),
                    ...(component.dragSource ? {dragSource: true} : {})}}
            }]))};
    }
    /** Register once per document realm, only when the collection is activated. */
    register(window) {
        if (this.#classes.has(window)) return;
        const classes = [];
        for (const component of this.components) {
            if (window.customElements.get(component.tag)) throw new Error(`Custom element already registered: ${component.tag}`);
            classes.push([component.tag, componentClass(component, window)]);
        }
        for (const [tag, Class] of classes) window.customElements.define(tag, Class);
        this.#classes.set(window, classes);
    }
}

export function defineCollection(options) { return new ComponentCollection(options); }
