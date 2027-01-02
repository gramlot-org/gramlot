/** The prepared grammar of the standard collections (GC-325 §165). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {dependencyOrder} from '../src/bundled-collections.js';
import {readFileSync, existsSync} from 'node:fs';
import {GramlotBuilder, bundledCollections, defineCollection, defineComponent} from '../src/index.js';
import {GramlotServer} from '../src/server/index.js';
import {SourceHandler} from '../src/handlers/source-handler.js';
import {Container} from '../src/components/container.js';

const byName = new Map(bundledCollections.map(collection => [collection.name, collection]));
const standard = () => dependencyOrder(bundledCollections);

test('compose once on first use in server order and isolate subsequent pages', t => {
    const collections = standard();
    assert.deepEqual(collections.map(c => c.name), new GramlotServer().collections.map(c => c.name));
    const composed = new GramlotBuilder(null, {collections});
    const spy = t.mock.method(collections[0].constructor.prototype, 'toDocument');
    const first = SourceHandler.pageBuilder(collections);
    const calls = spy.mock.callCount();
    assert.ok(calls > 0);
    const second = SourceHandler.pageBuilder(collections);
    assert.equal(spy.mock.callCount(), calls);
    for (const page of [first, second]) {
        assert.deepEqual(page._collection.toDocument(), composed._collection.toDocument());
        assert.deepEqual(page.schemaTagNames, composed.schemaTagNames);
        // Resolved schemas also hold functions compiled separately per Builder.
        assert.equal(JSON.stringify(page.schema), JSON.stringify(composed.schema));
    }
    assert.notEqual(first.data, second.data);
    assert.notEqual(first.source, second.source);
    assert.notEqual(first.schema.textbox._meta, second.schema.textbox._meta);
    first.root.textbox({value:'^.field'});
    assert.throws(() => second.root.horizontalSlider({min:'notNumeric'}), /invalid value/);
});

test('the browser distribution contains no serialized standard document', () => {
    assert.equal(existsSync(new URL('../dist/standard-grammar.js', import.meta.url)), false);
    for (const name of ['gramlot.js','gramlot.min.js','gramlot-embed.js']) {
        const text = readFileSync(new URL('../dist/'+name, import.meta.url),'utf8');
        assert.ok(!text.includes(JSON.stringify(standard().map(c => c.name)) + ',"document":'), name);
    }
});

test('the page builder loads the prepared grammar and composes only the collections after the standard ones', () => {
    const custom = defineCollection({name: 'trial', components: [defineComponent({name: 'trialPanel', tag: 'gramlot-trial-panel',
        base: Container, subTags: '*', implementation: Base => class extends Base {}})]});
    const collections = [...standard(), custom];
    const prepared = SourceHandler.pageBuilder(collections, undefined);
    const composed = new GramlotBuilder(null, {collections});
    assert.deepEqual(prepared._collection.toDocument(), composed._collection.toDocument());
    assert.deepEqual(prepared.schemaTagNames, composed.schemaTagNames);
    assert.equal(prepared.schemaTag('trialpanel'), 'trialPanel');
    assert.equal(prepared.schemaTag('chartbar'), 'chartBar');
});

test('a page builder whose collections do not start with the standard ones composes each collection', () => {
    const collections = [byName.get('layout'), byName.get('inputs')];
    const builder = SourceHandler.pageBuilder(collections, undefined);
    assert.deepEqual(builder._collection.toDocument(), new GramlotBuilder(null, {collections})._collection.toDocument());
    assert.equal(builder.schemaTag('chartbar'), null);
});

test('a child refused under dialog or iframe names the html_* element', () => {
    for (const parent of ['dialog', 'iframe']) {
        const builder = new GramlotBuilder(null, {collections: standard()});
        assert.throws(() => builder.root[parent]().tr(),
            new RegExp(`'tr' not allowed as child of '${parent}'; for the HTML element use \`html_${parent}\``));
    }
    const builder = new GramlotBuilder(null, {collections: standard()});
    assert.throws(() => builder.root.html_dialog().tr(), error => !error.message.includes('for the HTML element'));
});

test('html_colgroup takes the colgroup slot of a table', () => {
    const builder = new GramlotBuilder(null, {collections: standard()});
    const group = builder.root.table().html_colgroup();
    group.col({span: 2});
    assert.equal(group.nodeTag, 'html_colgroup');
});
