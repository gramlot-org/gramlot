/** Synchronous collections for standalone, embedded and direct authoring consumers. */
import {standardModules} from './standard-modules.js';

export const bundledCollections = Object.freeze(Object.values(standardModules).map(module => module.default));

/** Visit each bundled dependency once before the collection that uses it. */
export function dependencyOrder(collections) {
    const active = new Set();
    function add(collection) {
        if (active.has(collection)) return;
        for (const dependency of collection.dependencies) add(dependency);
        active.add(collection);
    }
    for (const collection of collections) add(collection);
    return [...active];
}
