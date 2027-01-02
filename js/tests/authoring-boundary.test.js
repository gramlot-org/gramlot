import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bundledCollections} from '../src/bundled-collections.js';
import buttons from '../src/components/buttons.js';
import typst from '../src/components/typst.js';
import barcodes from '../src/components/barcodes.js';
import {SourceHandler} from '../src/handlers/source-handler.js';
import {dependencyOrder} from '../src/bundled-collections.js';

const markers = ['Adjust a number', 'A bounded numeric range displayed horizontally.',
    'Compare weekly activity', 'Edit button attributes', 'Browse a second catalog', 'catalog_example_cities'];

test('ordinary descriptors, declaration grammars and production bundles exclude authoring content', () => {
    const document = SourceHandler.pageBuilder(dependencyOrder(bundledCollections))._collection.toDocument();
    for (const collection of [buttons,...bundledCollections,typst,barcodes]) {
        const {elements} = collection.toDocument();
        for (const component of collection.components) {
            assert.ok(!Object.hasOwn(component, 'examples'), component.name);
            assert.ok(!Object.hasOwn(component, 'doc'), component.name);
            const file = '../dist/authoring/v1/'+collection.name+'/'+component.name+'.json';
            const guide = JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'));
            markers.push(guide.doc,...guide.examples.map(example => example.title));
            const declaration = elements[component.name];
            assert.equal(declaration.doc, null);
            assert.ok(!Object.hasOwn(declaration._meta.gramlot_component, 'examples'));
            const prepared = document.elements[component.name];
            if (collection === typst || collection === barcodes) {
                assert.equal(prepared, undefined);
            } else {
                assert.equal(prepared.doc, null);
                assert.ok(!Object.hasOwn(prepared._meta.gramlot_component, 'examples'));
            }
        }
    }
    for (const file of ['gramlot.js','gramlot.min.js','gramlot-embed.js',
        'authoring/catalog.js','standard-collections.js','declared-collections.js','components/typst/assets/collection.js',
        'components/barcodes/assets/collection.js']) {
        const source = readFileSync(new URL('../dist/'+file, import.meta.url), 'utf8');
        for (const marker of markers) assert.equal(source.includes(marker), false, file+' contains '+marker);
    }
});
