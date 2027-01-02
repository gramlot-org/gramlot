import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {Gramlot} from '../src/index.js';
import {bundledCollections} from '../src/bundled-collections.js';
import buttons from '../src/components/buttons.js';
import typst from '../src/components/typst.js';
import barcodes from '../src/components/barcodes.js';

test('each shipped widget has separate examples that build valid Source in the catalog context', async t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:window.document,transport:false,collections:[...bundledCollections,typst,barcodes]});
    t.after(() => { app.dispose(); window.close(); });
    const builder = app.src.builder;
    for (const collection of [buttons,...bundledCollections,typst,barcodes]) {
        const {default: guides} = await import('../authoring/' + collection.name + '.js');
        for (const component of collection.components) {
            assert.equal(Object.hasOwn(component, 'examples'), false);
            const {examples} = guides[component.name];
            assert.ok(examples.length, component.name + ' has no catalog example');
            const base = '../dist/authoring/v1/'+collection.name+'/'+component.name;
            const {default: guide} = await import(base+'.json',{with:{type:'json'}});
            const {default: builds} = await import(base+'.js');
            assert.equal(guide.schema,1);
            assert.equal(guide.name,component.name);
            assert.equal(guide.collection,collection.name);
            assert.ok(guide.doc && guide.guide.startsWith('### `'+component.name+'`'));
            assert.ok(guide.guide.includes('Collection: **'+collection.name+'**'));
            assert.equal(guide.guide.match(/^### `\w+`$/gm).length,1);
            assert.equal(builds.length,examples.length);
            assert.deepEqual(guide.examples,examples.map(({title,build}) => ({title,source:build.toString()})));
            for (const [index,example] of examples.entries()) {
                const fragment = new builder.source.constructor(null,builder);
                const pane = builder.wrapSource(fragment).div({datapath:'.example'});
                assert.doesNotThrow(() => {
                    builds[index](pane);
                    app.src.renderer.validateCandidate(app.src.prepareSource(fragment));
                }, component.name + ': ' + example.title);
            }
        }
    }
});
