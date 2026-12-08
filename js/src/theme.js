/** Notify non-CSS renderers only when their resolved theme values change. */
export function watchTheme(element, read, redraw) {
    const doc = element.ownerDocument;
    const media = doc.defaultView.matchMedia('(prefers-color-scheme: dark)');
    let previous = read();
    const update = () => {
        const next = read();
        if (Object.keys(next).every(key => next[key] === previous[key])) return;
        previous = next;
        redraw(next);
    };
    const observer = new doc.defaultView.MutationObserver(update);
    const attributes = {attributes:true, attributeFilter:['data-theme', 'class', 'style']};
    observer.observe(doc.documentElement, attributes);
    observer.observe(element, attributes);
    doc.addEventListener('index:theme-applied', update);
    media.addEventListener('change', update);
    return () => {
        observer.disconnect();
        doc.removeEventListener('index:theme-applied', update);
        media.removeEventListener('change', update);
    };
}
