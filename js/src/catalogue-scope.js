import {HtmlBuilder} from '@genrojs/builders';

// Resolve against the runtime asset, including when the catalog component
// itself comes from a content-addressed collection directory.
export function catalogModule() { return new URL('./authoring/catalog.js', import.meta.url); }

const htmlTags = new Set(Object.entries(new HtmlBuilder().schema)
    .filter(([, info]) => !info._meta?.data_element && !info._meta?.subbuilder && !info._meta?.container)
    .map(([tag]) => tag));

export function catalogueAllows(catalogue, tag, meta = {}) {
    if (catalogue == null) return true;
    if (Array.isArray(catalogue)) return catalogue.includes(tag);
    return !meta.gramlot_component && !meta.data_element && !meta.subbuilder && !meta.container
        && htmlTags.has(meta.render_tag ?? tag);
}
