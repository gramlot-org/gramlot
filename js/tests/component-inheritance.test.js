import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {Container} from '../src/components/container.js';
import {defineCollection, defineComponent} from '../src/components/registry.js';

const Egg = defineComponent({
    name: 'egg', tag: 'test-egg', base: Container, subTags: '*',
    css: '.control-box { display: flex }',
    parameters: {count: {dtype: 'L', default: 1}, titleText: {dtype: 'T', default: 'Egg'}},
    childParameters: {side: {dtype: 'T'}},
    childParameterPattern: '^side_[a-z]+$', descendantParameters: {marker: {dtype: 'B', default: false}},
    variants: [{name: 'row', attributes: {titleText: 'Row'}, css: '.control-box { gap: 1px }'}],
    implementation: Base => class extends Base {
        calls = [];
        describe() { return this.parameters.titleText; }
        setVariant(name) { this.calls.push(['egg', name]); }
    }
});
const Foo = defineComponent({
    name: 'foo', tag: 'test-foo', extends: Egg,
    parameters: {count: {dtype: 'L', default: 2}},
    css: '.control-box { display: grid }',
    variants: [{name: 'stack', css: '.control-box { gap: 4px }'}, {name: 'plain'}]
});
const Bar = defineComponent({
    name: 'bar', tag: 'test-bar', extends: Foo,
    variants: [{name: 'row', css: '.control-box { gap: 8px }'}],
    implementation: Base => class extends Base {
        describe() { return super.describe() + ' Bar'; }
        setVariant(name) { this.calls.push(['bar', name]); }
    }
});
const Plain = defineComponent({name: 'plainEgg', tag: 'test-plain-egg', extends: Egg});
const family = defineCollection({name: 'family', components: [Bar, Foo, Plain, Egg]});

test('derived grammar inherits effective parameters and exposes only local variants', () => {
    const {elements} = family.toDocument();
    const meta = name => elements[name]._meta.gramlot_component;
    assert.equal(elements.foo.sub_tags, '*');
    assert.deepEqual(meta('bar').childParameters, Egg.childParameters);
    assert.equal(meta('bar').childParameterPattern, '^side_[a-z]+$');
    assert.deepEqual(meta('bar').descendantParameters, {marker: {dtype: 'B', default: false}});
    assert.equal(meta('bar').parameters.count.default, 2);
    assert.equal(meta('egg').parameters.count.default, 1);
    assert.deepEqual(meta('foo').parameters.variant.enum, ['stack', 'plain']);
    assert.deepEqual(meta('bar').variants, [{name: 'row'}]);
    assert.equal(Object.hasOwn(meta('plainEgg').parameters, 'variant'), false);
    assert.equal(Object.hasOwn(meta('plainEgg'), 'variants'), false);
    assert.equal(JSON.stringify(elements).includes('.control-box'), false);
    const builder = new GramlotBuilder(null, {collections: [family]});
    assert.throws(() => builder.root.foo({variant: 'row'}), /Unknown component variant/);
});

test('local hooks and technical styles follow the concrete component across reactive changes', t => {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const collections = [family];
    const app = new Gramlot({document: window.document, transport: false, collections});
    t.after(() => { app.dispose(); window.close(); });
    const builder = new GramlotBuilder(null, {collections});
    builder.root.egg({id: 'egg', variant: 'row'});
    builder.root.foo({id: 'foo', variant: '^kind'});
    builder.root.bar({id: 'bar', variant: '^mode'});
    builder.root.plainEgg({id: 'plain'});
    app.data.setItem('kind', 'stack');
    app.data.setItem('mode', 'row');
    app.src.startSource(builder.toTytx());
    const get = id => window.document.getElementById(id);
    const styles = el => [...el.shadowRoot.querySelectorAll('style')].slice(1).map(s => s.textContent);
    const egg = get('egg'), foo = get('foo'), bar = get('bar');
    assert.ok(bar instanceof foo.constructor && foo instanceof egg.constructor);
    assert.equal(get('plain').setVariant, undefined);
    assert.equal(foo.parameters.count, 2);
    assert.equal(bar.describe(), 'Egg Bar');
    assert.deepEqual(egg.calls, [['egg', 'row']]);
    assert.deepEqual(styles(egg), [Egg.css, Egg.variants[0].css]);
    assert.deepEqual(styles(foo), [Egg.css, Foo.css, Foo.variants[0].css]);
    assert.deepEqual(styles(bar), [Egg.css, Foo.css, Bar.variants[0].css]);
    app.data.setItem('kind', 'plain');
    assert.notEqual(get('foo'), foo);
    assert.deepEqual(foo.calls, []);
    assert.deepEqual(styles(get('foo')), [Egg.css, Foo.css]);
    app.data.setItem('mode', null);
    assert.equal(get('bar'), bar);
    assert.deepEqual(bar.calls, [['bar', 'row'], ['bar', null]]);
    assert.deepEqual(styles(bar), [Egg.css, Foo.css]);
});

test('parent class is shared within a window without implicit tag registration', () => {
    const children = defineCollection({name: 'children', components: [Foo]});
    const parents = defineCollection({name: 'parents', components: [Egg]});
    const constructors = new Set();
    for (const parentFirst of [true, false]) {
        const {window} = new JSDOM();
        if (parentFirst) parents.register(window);
        children.register(window);
        if (!parentFirst) assert.equal(window.customElements.get(Egg.tag), undefined);
        parents.register(window);
        const child = window.document.createElement(Foo.tag);
        assert.ok(child instanceof window.customElements.get(Egg.tag));
        assert.ok(child instanceof window.HTMLElement);
        constructors.add(child.constructor);
        window.close();
    }
    assert.equal(constructors.size, 2);
});

test('invalid parents, ambiguous bases and non-text CSS fail at definition', () => {
    const child = {name: 'bad', tag: 'test-bad', extends: Egg};
    assert.throws(() => defineComponent({...child, extends: Container}), /descriptor/);
    assert.throws(() => defineComponent({...child, base: Container}), /base or extends/);
    assert.throws(() => defineComponent({...child, tag: Egg.tag}), /own tag/);
    assert.throws(() => defineComponent({...child, css: {}}), /CSS/);
});

test('a local mixin and hook specialize the parent without retaining its instance hook', () => {
    const Parent = defineComponent({
        name: 'fieldHook', tag: 'test-field-hook', base: Container,
        variants: [{name: 'full'}],
        implementation: Base => class extends Base {
            setVariant = () => { throw new Error('Parent hook leaked'); };
        }
    });
    const extra = Base => class extends Base {
        caption() { return this.parameters.caption; }
    };
    extra.parameters = {caption: {dtype: 'T', default: 'short'}};
    const Child = defineComponent({
        name: 'localHook', tag: 'test-local-hook', extends: Parent, mixins: [extra],
        variants: [{name: 'small'}],
        implementation: Base => class extends Base {
            setVariant(name) { this.captionText = this.caption() + ' ' + name; }
        }
    });
    const {window} = new JSDOM();
    defineCollection({name: 'hooks', components: [Child]}).register(window);
    const child = window.document.createElement(Child.tag);
    child.projectAttributes({variant: 'small'});
    assert.equal(child.captionText, 'short small');
    window.close();
});

test('Python authors the derived tag with the exported local variant contract', t => {
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
import json, sys
from gramlot import GramlotBuilder
b = GramlotBuilder(collections=[json.load(sys.stdin)])
try:
    b.root.foo(variant='row')
except ValueError as error:
    assert 'variant' in str(error)
else:
    raise AssertionError('The parent variant was accepted')
b.root.foo(id='derived', titleText='From Python', variant='stack')
print(b.to_tytx())
`], {cwd: new URL('../../', import.meta.url), input: JSON.stringify(family.toDocument()), encoding: 'utf8'});
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document: window.document, transport: false, collections: [family]});
    t.after(() => { app.dispose(); window.close(); });
    app.src.startSource(wire.trim());
    const child = window.document.getElementById('derived');
    assert.equal(child.localName, Foo.tag);
    assert.equal(child.describe(), 'From Python');
    assert.equal(child.parameters.variant, 'stack');
    assert.equal(child.shadowRoot.lastElementChild.textContent, Foo.variants[0].css);
});
