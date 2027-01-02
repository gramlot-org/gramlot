/** The generated index contains only the shipped identifiers. */
import {components} from './index.json';

function resource(collection, name, extension) {
    if (!Object.hasOwn(components,collection) || !components[collection].includes(name)) return;
    return new URL(`./v1/${collection}/${name}.${extension}`, import.meta.url);
}

export async function guideFor(collection, name) {
    const url = resource(collection,name,'json');
    if (url) return (await import(url.href, {with:{type:'json'}})).default;
}

export async function exampleFor(collection, name, index) {
    const url = resource(collection,name,'js');
    return (await import(url.href)).default[index];
}
