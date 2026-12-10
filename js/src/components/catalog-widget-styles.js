import inventory from './catalog-widget-styles.json' with {type:'json'};
import {watchTheme} from '../theme.js';
import {addStyleReferences, readShadowReferences} from './catalog-style-references.js';

/** Stylesheets of the page may style the host or its exposed shadow parts. */
function pageReferences(names, element, doc) {
    function visit(rules) {
        for (const rule of rules) {
            if (rule.selectorText && rule.style) {
                // ::part is matched through the host, whose theme supplies the custom properties.
                const selector = rule.selectorText.replace(/::part\([\w-]+\)/g,'');
                if (element.matches(selector)) addStyleReferences(names,rule.style.cssText);
            } else if (rule.cssRules) visit(rule.cssRules);
        }
    }
    for (const sheet of doc.styleSheets) {
        if (sheet.disabled) continue;
        try { visit(sheet.cssRules); }
        catch (error) { if (error.name !== 'SecurityError') throw error; }
    }
}

export function inspectWidgetStyles(panel, sample, component, publish) {
    const context = sample ?? panel;
    const doc = context.ownerDocument;
    const base = new Set();
    for (let descriptor = component; descriptor; descriptor = descriptor.extends) {
        for (const name of inventory[descriptor.tag] ?? []) base.add(name);
        if (descriptor.css) addStyleReferences(base,descriptor.css);
    }
    // A native, inert element can match type selectors without running a custom component.
    const selectorTarget = sample ?? doc.createElement('template').content.ownerDocument.createElement(component.tag);
    const read = () => {
        const names = new Set(base);
        const variant = component.variants?.find(item => item.name === panel.dataset.variant);
        if (variant?.css) addStyleReferences(names,variant.css);
        if (sample) readShadowReferences(names,sample);
        pageReferences(names, selectorTarget, doc);
        const style = doc.defaultView.getComputedStyle(context);
        return Object.fromEntries([...names].sort().map(name => [name,style.getPropertyValue(name).trim()]));
    };
    let previous;
    const update = values => {
        if (previous && Object.keys(values).length === Object.keys(previous).length &&
            Object.keys(values).every(name => values[name] === previous[name])) return;
        previous = values;
        publish(values);
    };
    const refresh = () => update(read());
    refresh();
    const unwatch = watchTheme(context,read,update);
    // A catalog can be built inside a closed floating pane. Read again when it becomes visible.
    const resize = new doc.defaultView.ResizeObserver(refresh);
    resize.observe(panel);
    const observer = new doc.defaultView.MutationObserver(refresh);
    observer.observe(panel,{attributes:true,attributeFilter:['data-variant']});
    if (sample?.shadowRoot) observer.observe(sample.shadowRoot,{childList:true});
    return () => { resize.disconnect(); observer.disconnect(); unwatch(); };
}
