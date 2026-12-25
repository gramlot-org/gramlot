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

test('the authoring package language marks only qualified Source literals', async () => {
    const {default: inputs} = await import('../src/components/inputs.js');
    for (const sourceLanguage of ['it', 'fr']) {
        const metadata = {sourceLanguage};
        const b = new GramlotBuilder(null, {...metadata, collections: [inputs, layout, grid]});
        const suffix = '::[' + sourceLanguage + ']';
        const button = b.root.button('OK', {aria_label: 'Open', action: 'run()'});
        assert.equal(button.getValue(), 'OK' + suffix);
        assert.equal(button.getAttr('aria_label'), 'Open' + suffix);
        assert.equal(button.getAttr('action'), 'run()');
        button.span('child');
        assert.equal(button.getAttr('_text'), 'OK' + suffix);
        for (const text of ['^.caption', '=.caption', '==1+2', 'Dare::[it/cont]', 'Open::[en]', ' ']) {
            assert.equal(b.root.button(text).getValue(), text);
        }
        const field = b.root.textbox({value: '^.name', lbl: 'Name', 'aria-label': 'Name'});
        assert.equal(field.getAttr('lbl'), 'Name' + suffix);
        assert.equal(field.getAttr('aria-label'), 'Name' + suffix);
        assert.equal(field.getAttr('value'), '^.name');
        assert.equal(b.root.div({title:'Title'}).getAttr('title'), 'Title');
        assert.equal(b.root.tabContainer().div({title:'Title'}).getAttr('title'), 'Title' + suffix);
        const group = b.root.grid({storepath:'rows', rowMode:'values'}).struct().colgroup({code:'cost', name:'Cost'});
        const column = group.column({field:'price', name:'Price', title:'Unit'});
        assert.equal(group.getAttr('code'), 'cost');
        assert.equal(group.getAttr('name'), 'Cost' + suffix);
        assert.equal(column.getAttr('field'), 'price');
        assert.equal(column.getAttr('name'), 'Price' + suffix);
        assert.equal(column.getAttr('title'), 'Unit' + suffix);
    }
    assert.equal(new GramlotBuilder().root.button('OK').getValue(), 'OK');
});

test('Source projection localizes only authorized text in TYTX and TYTXL', async () => {
    const {Bag} = await import('@genrojs/bag');
    const {fromTytx} = await import('@genrojs/tytx');
    const b = new GramlotBuilder(null, {sourceLanguage:'it', auth: rule => rule === 'user' ? null : 'denied'});
    b.root.div({auth:'admin'}).button('Secret');
    b.root.div({auth:'user'}).button('Dare', {aria_label:'Dare::[it/cont]'}).span('…');
    b.root.button('^.caption');
    b.root.button('Missing');
    const data = new Bag();
    data.setItem('row', 'Dare::[it]', {auth:'admin'});
    b.source.setItem('data', data);
    const before = b.source.toTytx();
    const seen = [];
    function translate(key) {
        seen.push(key);
        return {'Dare::[it]':'Give', 'Dare::[it/cont]':'Debit'}[key];
    }
    for (const [lookup, expected] of [[translate, ['Give','Debit']], [null, ['Dare','Dare']]]) {
        for (const result of [fromTytx(b.toTytx(lookup)), Bag.fromTytxl(b.wireSource(lookup).toTytxl())[1]]) {
            const [parent, binding, missing, stored] = result.nodes;
            assert.equal(result.nodes.length, 4);
            const button = parent.value.nodes[0];
            assert.equal(parent.getAttr('auth'), null);
            assert.deepEqual([button.attr._text, button.attr.aria_label], expected);
            assert.equal(binding.value, '^.caption');
            assert.equal(missing.value, 'Missing');
            assert.equal(stored.value.nodes[0].value, expected[0]);
            assert.equal(stored.value.nodes[0].attr.auth, 'admin');
        }
    }
    const keys = ['Dare::[it]', 'Dare::[it/cont]', 'Missing::[it]', 'Dare::[it]'];
    assert.deepEqual(seen.sort(), keys.concat(keys).sort());
    assert.equal(b.source.toTytx(), before);
    const plain = new GramlotBuilder(null, {sourceLanguage:'fr'});
    plain.root.button('Ouvrir');
    assert.equal(fromTytx(plain.toTytx()).nodes[0].value, 'Ouvrir');
    assert.equal(fromTytx(plain.toTytx(() => '')).nodes[0].value, 'Ouvrir');
    const explicit = new GramlotBuilder();
    explicit.root.button('Salva::[it]');
    assert.equal(fromTytx(explicit.toTytx()).nodes[0].value, 'Salva');
});

test('each Builder collects distinct literals before authorization without a service', async () => {
    const {Bag} = await import('@genrojs/bag');
    const b = new GramlotBuilder(null, {sourceLanguage:'it', auth: () => 'denied'});
    b.root.button('Salva', {aria_label:'Salva'});
    b.root.div({auth:'admin'}).button('Elimina', {aria_label:'Elimina::[it/admin]'});
    b.root.button('Salva').span('Details::[en]');
    b.root.button('^.caption', {aria_label:'==label::[it]'});
    b.root.dataSetter({destination_path:'record', value:new Bag({text:'Private::[en]'})});
    const expected = new Set(['Salva::[it]', 'Elimina::[it]', 'Elimina::[it/admin]', 'Details::[en]']);
    assert.deepEqual(b._intlStrings, expected);
    for (const wire of [b.toTytx(), [...b.wireSource().toTytxl()].join('')]) {
        assert.doesNotMatch(wire, /Elimina|_intlStrings/);
    }
    assert.deepEqual(b._intlStrings, expected);
    const other = new GramlotBuilder();
    assert.equal(other._intlStrings.size, 0);
    other.root.button('Open::[en]');
    assert.deepEqual(other._intlStrings, new Set(['Open::[en]']));
    assert.deepEqual(b._intlStrings, expected);
});

test('interleaved streams isolate locales and skip denied references', async () => {
    const {Bag} = await import('@genrojs/bag');
    const rules = [];
    const b = new GramlotBuilder(null, {sourceLanguage:'it', auth: rule => {
        rules.push(rule);
        return 'denied';
    }});
    const panel = b.root.div();
    b.root.div({auth:'admin'}).button('Secret', {auth:'nested', target:panel});
    b.root.button('Salva');
    const first = b.wireSource(() => 'Save::D').toTytxl();
    const second = b.wireSource(() => 'Enregistrer').toTytxl();
    const lines = [[], []];
    for (const line of first) {
        lines[0].push(line);
        lines[1].push(second.next().value);
    }
    assert.equal(second.next().done, true);
    assert.deepEqual(lines.map(stream => Bag.fromTytxl(stream)[1].nodes.at(-1).value), ['Save::D', 'Enregistrer']);
    assert.deepEqual(rules, ['admin', 'admin']);
    assert.equal(panel.getAttr('__ref'), null);
    assert.equal(b.source.nodes.at(-1).value, 'Salva::[it]');
});
