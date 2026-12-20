/** Apply defaults to the resolved projection only, before HTML attribute adaptation. */
export function variantAttributes(component, attrs) {
    if (!component?.variants || attrs.variant == null) return attrs;
    const variant = component.variants.find(item => item.name === attrs.variant);
    if (!variant) throw new TypeError(`Unknown component variant: ${attrs.variant}`);
    return variant.attributes ? {...variant.attributes, ...attrs} : attrs;
}

const variantStyles = new WeakMap();

export function appendComponentStyle(element, css) {
    if (!element.shadowRoot) throw new TypeError('Component CSS requires an open shadow root');
    const style = element.ownerDocument.createElement('style');
    style.textContent = css;
    element.shadowRoot.append(style);
    return style;
}

/** Keep the active variant's rules local to this instance, after its structural styles. */
function applyVariantStyle(element, variants, name) {
    const previous = variantStyles.get(element);
    if (previous) {
        previous.remove();
        variantStyles.delete(element);
    }
    if (name == null) return;
    const {css} = variants.find(variant => variant.name === name);
    if (css === undefined) return;
    variantStyles.set(element, appendComponentStyle(element, css));
}

/** Resolve descriptor defaults and return attributes owned by other layers. */
export function projectParameters(element, attrs) {
    const component = element.constructor.gramlotComponent;
    const previous = element.parameters?.variant ?? null;
    element.parameters = parameterValues(component, attrs);
    if (component.variants && element.parameters.variant !== previous) {
        if (element.parameters.variant == null) element.removeAttribute('data-variant');
        else element.setAttribute('data-variant',element.parameters.variant);
        applyVariantStyle(element, component.variants, element.parameters.variant);
        if (typeof element.setVariant === 'function') element.setVariant(element.parameters.variant, previous);
    }
    return Object.fromEntries(Object.entries(attrs).filter(([name]) => !Object.hasOwn(element.parameters, name)));
}

export function parameterValues(component,attrs) {
    return Object.fromEntries(Object.entries(component.parameters)
        .map(([name,spec]) => [name,Object.hasOwn(attrs,name) ? attrs[name] : spec.default]));
}
