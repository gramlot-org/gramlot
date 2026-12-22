import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GramlotBuilder} from '../src/builder/gramlot-builder.js';
import buttons from '../src/components/buttons.js';
import charts from '../src/components/charts.js';
import grid from '../src/components/grid.js';
import layout from '../src/components/layout.js';
import tree from '../src/components/tree.js';
import uploads from '../src/components/uploads.js';

// Display text parameters carry the intl_str qualification in the exported grammar.
const qualified = [
    [buttons, 'menuline', 'parameters', ['caption', 'tooltip']],
    [charts, 'gauge', 'parameters', ['caption']],
    [grid, 'grid', 'parameters', ['delrow_label', 'emptyText']],
    [layout, 'borderContainer', 'childParameters', ['title', 'drawer_label']],
    [layout, 'framePane', 'childParameters', ['title', 'drawer_label']],
    [layout, 'stackContainer', 'childParameters', ['title']],
    [layout, 'tabContainer', 'childParameters', ['title']],
    [layout, 'dialog', 'parameters', ['title']],
    [layout, 'floatingPane', 'parameters', ['title']],
    [tree, 'tree', 'parameters', ['favoritesLabel']],
    [uploads, 'uploader', 'parameters', ['caption']],
];

test('display text parameters export the intl_str qualification and keep dtype T', () => {
    for (const [collection, element, group, names] of qualified) {
        const metadata = collection.toDocument().elements[element]._meta.gramlot_component[group];
        for (const name of names) {
            assert.equal(metadata[name].dtype, 'T', `${element}.${name}`);
            assert.equal(metadata[name].qualification, 'intl_str', `${element}.${name}`);
        }
    }
});

test('technical text parameters stay without qualification', () => {
    const unqualified = [
        [buttons, 'menuline', 'parameters', ['command', 'code', 'badge_color']],
        [grid, 'grid', 'parameters', ['storepath', 'delrow', 'selectedLabel']],
        [layout, 'tabContainer', 'childParameters', ['pageName', 'icon']],
        [tree, 'tree', 'parameters', ['searchText', 'labelAttribute']],
        [uploads, 'uploader', 'parameters', ['operation', 'accept']],
    ];
    for (const [collection, element, group, names] of unqualified) {
        const metadata = collection.toDocument().elements[element]._meta.gramlot_component[group];
        for (const name of names) assert.equal(metadata[name].qualification, undefined, `${element}.${name}`);
    }
});

test('positional captions keep their qualification when the node gains children', () => {
    const builder = new GramlotBuilder();
    for (const tag of ['button', 'toggleButton', 'dropDownButton']) {
        const node = builder.root[tag]('Open');
        const spec = {dtype: 'T', qualification: 'intl_str'};
        assert.deepEqual(node._getMeta('gramlot_component')._text, spec);
        assert.equal(node.getValue(), 'Open');
        assert.equal(node.getAttr('_text'), null);
        node.span('…');
        assert.equal(node.getAttr('_text'), 'Open');
        assert.deepEqual(node._getMeta('gramlot_component')._text, spec);
        assert.equal(builder.schema[tag].attributes.parameters.some(p => p.name === '_text'), false);
        assert.equal(builder.root[tag]('^.caption').getValue(), '^.caption');
    }
    assert.equal(builder.schema.menuline._meta.gramlot_component._text, undefined);
    assert.equal(charts.toDocument().elements.gauge._meta.gramlot_component._text, undefined);
});

test('component grammars qualify only the accessible name among ARIA attributes', async () => {
    const grammar = name => JSON.parse(readFileSync(new URL(
        `../../src/gramlot/collections/${name}.json`, import.meta.url), 'utf8'));
    for (const name of ['buttons', ...grammar('standard'), ...grammar('declared')]) {
        const {default: collection} = await import(`../src/components/${name}.js`);
        const {elements} = collection.toDocument();
        const shipped = grammar(name).elements;
        for (const entry of collection.components) {
            const meta = elements[entry.name]._meta.gramlot_component;
            assert.deepEqual(shipped[entry.name]._meta.gramlot_component['aria-label'], meta['aria-label'], entry.name);
            assert.deepEqual(meta['aria-label'], {dtype: 'T', qualification: 'intl_str'});
            assert.equal(Object.hasOwn(meta.parameters, 'aria_label'), false);
            assert.equal(Object.hasOwn(meta.parameters, 'aria-label'), false);
            assert.equal(Object.hasOwn(meta, 'aria-labelledby'), false);
            assert.equal(Object.hasOwn(meta, 'aria-describedby'), false);
        }
    }
});

test('Grid structural signatures qualify captions and accessible titles, never field or group IDs', () => {
    const builder = new GramlotBuilder(null, {collections: [grid.toDocument()]});
    for (const [tag, expected] of [['column', ['name', 'title']], ['colgroup', ['name']]]) {
        const {parameters} = builder.schema[tag].attributes;
        const qualified = parameters.filter(p => p.annotation.metadata?.some(m =>
            m.kind === 'value' && m.value === 'intl_str'));
        assert.deepEqual(qualified.map(p => p.name), expected);
        for (const p of qualified) assert.equal(p.annotation.base.dtype, 'T');
    }
    const struct = builder.root.grid({storepath:'rows', rowMode:'values'}).struct();
    const group = struct.colgroup({code:'amounts', name:'Amounts'});
    const column = group.column({field:'price', name:'Price', title:'Unit price'});
    assert.deepEqual([group.attr.code, group.attr.name, column.attr.field, column.attr.name, column.attr.title],
        ['amounts', 'Amounts', 'price', 'Price', 'Unit price']);
    assert.throws(() => group.column({field:'weight', name:17}), /invalid value for attribute 'name'/);
});
