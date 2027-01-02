import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder, bundledCollections} from '../src/index.js';
import {PageCollections} from '../src/page-collections.js';
import {dependencyOrder} from '../src/bundled-collections.js';

const inventory = Object.fromEntries(bundledCollections.map(c => [c.name, {
    tags:Object.keys(c.toDocument().elements), commands:c.name === 'grid' ? ['grid'] : [],
    dependencies:c.dependencies.map(d => d.name)
}]));

function page(t) {
    const {window} = new JSDOM('<div id="gramlot-root"></div>', {url:'https://test.invalid/'});
    const app = new Gramlot({document:window.document, transport:false});
    t.after(() => { app.dispose(); window.close(); });
    return app;
}

test('a late nested Source activates each dependency once across concurrent answers', async t => {
    const app = page(t);
    const loaded = [];
    const loader = new PageCollections(inventory,bundledCollections,async c => { loaded.push(c.name); return c; });
    const main = new GramlotBuilder();
    main.root.div('Ready');
    await loader.prepare(app,main.source);
    assert.deepEqual(loaded,[]);
    const later = new GramlotBuilder(null,{collections:dependencyOrder(bundledCollections)});
    later.root.div().textbox({value:'^.name'});
    await Promise.all([loader.prepare(app,later.source),loader.prepare(app,later.source)]);
    assert.deepEqual(loaded,['tree','inputs']);
    assert.ok(app.src.builder.schema.textbox);
    assert.ok(app.src.createPageBuilder().schema.textbox);
    assert.equal(app.getCollection('grid'), undefined);
    const command = new GramlotBuilder();
    command.root.button({command:'grid:export'});
    await loader.prepare(app, command.source);
    assert.ok(app.commands.get('grid:export'));
    assert.equal(loaded.filter(name=>name==='inputs').length,1);
});

test('a failed import activates no part of the batch and can be retried', async t => {
    const app = page(t);
    let fail = true;
    const loader = new PageCollections(inventory,bundledCollections, async c => {
        if (fail && c.name === 'inputs') throw new Error('module unavailable');
        return c;
    });
    const builder = new GramlotBuilder(null,{collections:dependencyOrder(bundledCollections)});
    builder.root.textbox();
    await assert.rejects(loader.prepare(app,builder.source), /module unavailable/);
    assert.equal(app.getCollection('tree'),undefined);
    fail = false;
    await loader.prepare(app,builder.source);
    assert.ok(app.getCollection('inputs'));
});
