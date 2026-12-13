import {standardCollections} from '../../dist/standard-collections.js';

/** Styles that standard widget collections contribute to every hosted page. */
export function collectionStyles(prefix = '') {
    return standardCollections.flatMap(collection => collection.css.map(path => prefix + path));
}
