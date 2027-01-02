import {HtmlBuilder} from '@genrojs/builders';

// Hosted pages expose packaged resources at the server's mount prefix.
// Standalone distributions keep authoring next to the runtime module.
export function catalogModule(doc) {
    const root = doc.documentElement.getAttribute('data-gramlot-theme-root');
    return root === null ? new URL('./authoring/catalog.js', import.meta.url)
        : new URL(root + 'authoring/catalog.js', doc.baseURI);
}

const htmlTags = new Set(Object.entries(new HtmlBuilder().schema)
    .filter(([, info]) => !info._meta?.data_element && !info._meta?.subbuilder && !info._meta?.container)
    .map(([tag]) => tag));

export function catalogueAllows(catalogue, tag, meta = {}) {
    if (catalogue == null) return true;
    if (Array.isArray(catalogue)) return catalogue.includes(tag);
    return !meta.gramlot_component && !meta.data_element && !meta.subbuilder && !meta.container
        && htmlTags.has(meta.render_tag ?? tag);
}
