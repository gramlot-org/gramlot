/** CSS variable reads, including nested fallbacks. Ignore private implementation slots. */
export function addStyleReferences(names, text) {
    for (const match of text.matchAll(/var\(\s*(--[\w-]+)/g)) {
        if (!match[1].startsWith('--_')) names.add(match[1]);
    }
}

export function readShadowReferences(names, element) {
    const shadow = element.shadowRoot;
    if (!shadow) return;
    for (const style of shadow.querySelectorAll('style')) addStyleReferences(names,style.textContent);
    for (const item of shadow.querySelectorAll('[style]')) addStyleReferences(names,item.style.cssText);
}
