import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {Container} from '../src/components/container.js';
import {defineCollection, defineComponent} from '../src/components/registry.js';

const variants = [
    {name: 'quiet', attributes: {tone: 'muted', title: 'Quiet', hidden: true}},
    {name: 'bright', attributes: {tone: 'strong', title: 'Bright'}},
    {name: 'plain'},
];
const quietCss = '.control-box { display: grid }';
const brightCss = '.control-box { display: flex }';
const definition = {
    name: 'variantProbe', tag: 'test-variant-probe', base: Container,
    variants: [{...variants[0], css: quietCss}, {...variants[1], css: brightCss}, variants[2]],
    parameters: {tone: {dtype: 'T', default: 'normal', binding: 'read'}},
    implementation: Base => class extends Base {
        calls = [];
        setVariant(current, previous) { this.calls.push([current, previous, this.parameters.tone]); }
    },
};
const probe = defineComponent(definition);
const replace = defineComponent({...definition, name: 'replaceProbe', tag: 'test-replace-probe', implementation: Base => class extends Base {}});
const collections = [defineCollection({name: 'probes', components: [probe, replace]})];

function fixture(t, name, attrs = {}) {
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    const app = new Gramlot({document: window.document, transport: false, collections});
    t.after(() => {app.dispose(); window.close();});
    const builder = new GramlotBuilder(null, {collections});
    app.data.setItem('form.kind', 'quiet');
    app.data.setItem('form.tone', 'explicit');
    builder.root.div({node_label: 'form', datapath: 'form'})[name]({node_label: 'probe', id: 'probe', ...attrs});
    app.src.startSource(builder.toTytx());
    return {app, node: app.src.source.getNode('main.form.probe'), element: () => window.document.getElementById('probe')};
}

test('variants generate immutable, portable metadata without new authoring names', () => {
    const document = collections[0].toDocument();
    assert.deepEqual(Object.keys(document.elements), ['variantProbe', 'replaceProbe']);
    const meta = document.elements.variantProbe._meta.gramlot_component;
    assert.deepEqual(meta.variants, variants);
    assert.equal(probe.variants[0].css, quietCss);
    assert.deepEqual(meta.parameters.variant, {dtype:'T', binding:'read', default:null, nullable:true, enum:['quiet','bright','plain']});
    meta.variants[0].attributes.tone = 'changed';
    assert.equal(probe.variants[0].attributes.tone, 'muted');
    assert.ok(Object.isFrozen(probe.variants[0].attributes));
    for (const invalid of [{}, [null], [{}], [{name: ''}], [{name:'a'}, {name:'a'}],
        [{name:'a', attributes:[]}], [{name:'a', attributes:{variant:'b'}}], [{name:'a', alias:'b'}],
        [{name:'a', css:null}], [{name:'a', css:['style.css']}], [{name:'a', css:{}}]]) {
        assert.throws(() => defineComponent({...definition, variants: invalid}), /variant/);
    }
    assert.throws(() => defineComponent({...definition, parameters:{variant:{dtype:'T'}}}), /variant/);
});

test('the builder validates literal variants and defers pointers and expressions', () => {
    const builder = new GramlotBuilder(null, {collections});
    for (const variant of ['quiet', null, '^kind', '=kind', '=="quiet"']) {
        assert.equal(builder.root.variantProbe({variant}).getAttr('variant'), variant);
    }
    for (const variant of ['unknown', 'Quiet', '', 1, false]) {
        assert.throws(() => builder.root.variantProbe({variant}), /variant/);
    }
});

test('a setter observes the new parameters once per change and defaults never enter Source', t => {
    const {app, node, element} = fixture(t, 'variantProbe', {variant:'^.kind', hidden:false});
    const first = element();
    assert.deepEqual(first.calls, [['quiet', null, 'muted']]);
    assert.equal(first.title, 'Quiet');
    assert.equal(first.hidden, false);
    assert.equal(first.hasAttribute('variant'), false);
    app.data.setItem('form.kind', 'bright');
    assert.equal(element(), first);
    assert.equal(first.title, 'Bright');
    node.setAttr({title: 'Explicit'});
    app.data.setItem('form.kind', 'quiet');
    assert.equal(first.title, 'Explicit');
    app.data.setItem('form.kind', null);
    assert.deepEqual(first.calls, [['quiet', null, 'muted'], ['bright', 'quiet', 'strong'],
        ['quiet', 'bright', 'muted'], [null, 'quiet', 'normal']]);
    assert.equal(node.getAttr('variant'), '^.kind');
    assert.equal(Object.hasOwn(node.attr, 'tone'), false);
    assert.equal(app.data.getItem('form.tone'), 'explicit');
});

test('the base component has no initial callback and explicit bindings override variant defaults', t => {
    const {app, node, element} = fixture(t, 'variantProbe', {tone:'^.tone'});
    const first = element();
    assert.equal(first.parameters.variant, null);
    assert.deepEqual(first.calls, []);
    node.setAttr({variant:'quiet'});
    app.data.setItem('form.tone', 'edited');
    assert.equal(first.parameters.tone, 'edited');
    assert.deepEqual(first.calls, [['quiet', null, 'explicit']]);
    node.setAttr({variant:'plain'});
    assert.equal(first.title, '');
    assert.equal(first.hidden, false);
    assert.equal(first.parameters.tone, 'edited');
});

test('without a setter only a resolved change rebuilds, preserving Source, Data and NodeBinding', t => {
    const {app, node, element} = fixture(t, 'replaceProbe', {
        variant:'==kind === "quiet" ? "quiet" : "bright"', kind:'^.kind',
    });
    const first = element(), binding = app.src.binding.bindingFor(node);
    assert.equal(first.parameters.tone, 'muted');
    app.data.setItem('form.kind', 'other');
    const second = element();
    assert.notEqual(second, first);
    assert.equal(first.isConnected, false);
    assert.equal(second.parameters.tone, 'strong');
    assert.equal(second.title, 'Bright');
    app.data.setItem('form.kind', 'bright');
    assert.equal(element(), second);
    assert.equal(app.src.source.getNode('main.form.probe'), node);
    assert.equal(app.src.binding.bindingFor(node), binding);
    assert.equal(app.data.getItem('form.kind'), 'bright');
    assert.equal(Object.hasOwn(node.attr, 'title'), false);
    app.data.setItem('form.kind', 'quiet');
    assert.notEqual(element(), second);
    assert.equal(element().parameters.tone, 'muted');
});

test('variant CSS follows the resolved name in the shadow root with and without a setter', t => {
    for (const name of ['variantProbe', 'replaceProbe']) {
        const {app, node, element} = fixture(t, name, {variant:'^.kind', tone:'^.tone'});
        const first = element();
        const styles = () => [...element().shadowRoot.querySelectorAll('style')].map(style => style.textContent);
        const base = styles()[0];
        assert.deepEqual(styles(), [base, quietCss]);
        const rule = first.shadowRoot.lastElementChild;
        app.data.setItem('form.tone', 'changed');
        assert.equal(element().shadowRoot.lastElementChild, rule);
        app.data.setItem('form.kind', 'bright');
        assert.equal(element() === first, name === 'variantProbe');
        assert.deepEqual(styles(), [base, brightCss]);
        assert.equal(Object.hasOwn(node.attr, 'css'), false);
        app.data.setItem('form.kind', 'plain');
        assert.deepEqual(styles(), [base]);
        app.data.setItem('form.kind', 'quiet');
        app.data.setItem('form.kind', null);
        assert.deepEqual(styles(), [base]);
    }
});

test('resolved variant names are checked before changing the element', t => {
    const {app, element} = fixture(t, 'replaceProbe', {variant:'^.kind'});
    const first = element();
    assert.throws(() => app.data.setItem('form.kind', 'unknown'), /variant/);
    assert.equal(element(), first);
    assert.equal(first.parameters.variant, 'quiet');
});

test('an initially empty binding stays on the base component until a name is supplied', t => {
    const {app, element} = fixture(t, 'variantProbe', {variant:'^.empty'});
    const first = element();
    assert.equal(first.parameters.variant, null);
    assert.deepEqual(first.calls, []);
    app.data.setItem('form.empty', 'bright');
    app.data.setItem('form.empty', null);
    assert.deepEqual(first.calls, [['bright', null, 'strong'], [null, 'bright', 'normal']]);
    assert.equal(first.title, '');
});
