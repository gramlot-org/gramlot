/** The Catalog reads authoring records only for the selected component. */
import {readGuide, readExample} from './provider.js';

const guides = new Map();
export function guideFor(collection, name) {
    const id = collection+'/'+name;
    if (!guides.has(id)) guides.set(id,readGuide(collection,name).catch(error => {
        guides.delete(id);
        throw error;
    }));
    return guides.get(id);
}

export function exampleFor(collection, name, index) {
    return readExample(collection,name,index);
}
