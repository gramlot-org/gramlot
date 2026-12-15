import assert from 'node:assert/strict';
import test from 'node:test';
import {JSDOM} from 'jsdom';
import {Gramlot} from '../src/index.js';
import {bundledCollections} from '../src/bundled-collections.js';
import buttons from '../src/components/buttons.js';
import typst from '../src/components/typst.js';
import barcodes from '../src/components/barcodes.js';

test('each shipped widget declares examples that build valid Source in the catalog context', t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document:window.document,transport:false,collections:[...bundledCollections,typst,barcodes]});
    t.after(() => { app.dispose(); window.close(); });
    const builder = app.src.builder;
    for (const collection of [buttons,...bundledCollections,typst,barcodes]) {
        for (const component of collection.components) {
            assert.ok(component.examples.length, component.name + ' has no catalog example');
            for (const example of component.examples) {
                const fragment = new builder.source.constructor(null,builder);
                const pane = builder.wrapSource(fragment).div({datapath:'.example'});
                assert.doesNotThrow(() => {
                    example.build(pane);
                    app.src.renderer.validateCandidate(app.src.prepareSource(fragment));
                }, component.name + ': ' + example.title);
            }
        }
    }
});
