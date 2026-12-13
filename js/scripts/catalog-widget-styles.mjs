/** Index the CSS installed by trusted core constructors without connecting widgets or starting engines. */
import {JSDOM} from 'jsdom';
import {writeFile} from 'node:fs/promises';
import {readShadowReferences, addStyleReferences} from '../src/components/catalog-style-references.js';
import {CHART_THEME_TOKENS} from '../src/components/chart-theme.js';

export async function writeCatalogStyles(collections, destination) {
    const {window} = new JSDOM();
    window.ResizeObserver = class {};
    try {
        const inventory = {};
        for (const collection of collections) {
            collection.register(window);
            for (const component of collection.components) {
                const Class = window.customElements.get(component.tag);
                const names = new Set();
                readShadowReferences(names,new Class());
                // Include reads performed when a control changes state or draws into an external engine.
                for (let ctor = Class; ctor !== window.HTMLElement; ctor = Object.getPrototypeOf(ctor)) {
                    const source = Function.prototype.toString.call(ctor);
                    addStyleReferences(names,source);
                    for (const read of source.matchAll(/(?:getPropertyValue|\bread)\(\s*['"](--[\w-]+)['"]/g)) names.add(read[1]);
                    if (/\bchartTheme\(this\)/.test(source)) {
                        for (const token of Object.values(CHART_THEME_TOKENS)) names.add(token);
                    }
                }
                inventory[component.tag] = [...names].sort();
            }
        }
        await writeFile(destination,JSON.stringify(inventory,null,2) + '\n');
    } finally { window.close(); }
}
