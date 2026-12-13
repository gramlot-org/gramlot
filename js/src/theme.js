/** Directory used by the host for the installed theme assets. */
export function themeDirectory(doc) {
    return doc.documentElement.getAttribute('data-gramlot-theme-root')
        ?? (doc.defaultView.location.protocol === 'file:' ? 'themes/' : '/themes/');
}

/** Notify non-CSS renderers only when their resolved theme values change. */
/** @template {Record<string, unknown>} T
 * @param {Element} element
 * @param {() => T} read
 * @param {(values: T) => void} redraw
 */
export function watchTheme(element, read, redraw) {
    const doc = element.ownerDocument;
    const media = doc.defaultView.matchMedia('(prefers-color-scheme: dark)');
    let previous = read();
    const update = () => {
        const next = read();
        if (Object.keys(next).length === Object.keys(previous).length &&
            Object.keys(next).every(key => next[key] === previous[key])) return;
        previous = next;
        redraw(next);
    };
    const observer = new doc.defaultView.MutationObserver(update);
    const attributes = {attributes:true, attributeFilter:['data-theme', 'data-gramlot-touch', 'class', 'style']};
    observer.observe(doc.documentElement, attributes);
    observer.observe(element, attributes);
    doc.addEventListener('index:theme-applied', update);
    const loaded = event => {
        if (event.target.localName === 'link' && event.target.relList.contains('stylesheet')) update();
    };
    doc.addEventListener('load', loaded, true);
    media.addEventListener('change', update);
    doc.defaultView.addEventListener('resize', update);
    return () => {
        observer.disconnect();
        doc.removeEventListener('index:theme-applied', update);
        media.removeEventListener('change', update);
        doc.defaultView.removeEventListener('resize', update);
        doc.removeEventListener('load', loaded, true);
    };
}
