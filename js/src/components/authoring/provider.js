/** Source-tree tests use the authoring originals. The browser build supplies a separate provider. */
import notes from '../catalog-notes.json' with {type:'json'};
const sources = import.meta.resolve('../../../authoring/');
async function entry(collection,name) {
    if (!Object.hasOwn(notes.collections, collection)) return;
    return (await import(new URL(collection+'.js',sources).href)).default[name];
}

export async function readGuide(collection,name) {
    const item = await entry(collection,name);
    if (!item) return;
    return {doc:item.doc ?? notes.components[name], examples:item.examples.map(({title,build})=>({title,source:build.toString()}))};
}

export async function readExample(collection,name,index) {
    return (await entry(collection,name)).examples[index].build;
}
