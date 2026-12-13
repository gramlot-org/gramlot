import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {RendererBase} from '@genrojs/builders';
import {Gramlot} from '../src/gramlot.js';
import {GramlotBuilderBag} from '../src/builder/source.js';
import {sourceTarget} from '@genrojs/builders';
import html5 from '../../src/gramlot/collections/html5.json' with {type: 'json'};

function setup() {
    const document = new JSDOM('<main id="root"><i id="host"></i></main>').window.document;
    const app = new Gramlot({document, element: document.getElementById('root'), transport: false});
    return {document, builder: app.src.builder, source: app.src.source, renderer: app.src.renderer};
}

function sourceBlock(builder, author) {
    const block = new GramlotBuilderBag(null, builder, null);
    author(builder.wrapSource(block));
    return block;
}

// The HTML void elements come from VOID_TAGS of Builder, by rendered tag (genro-org/genro-builders-js#26):
// collection metadata does not make an element void.
test('HTML void behavior follows the rendered tag, including aliases', () => {
    const collection = {
        document_format: html5.document_format,
        grammar: {...html5.grammar, name: 'void-aliases'},
        abstracts: {},
        elements: {
            linebreak: {...html5.elements.br, _meta: {...html5.elements.br._meta, render_tag: 'void-alias'}},
            hardbreak: {...html5.elements.span, _meta: {...html5.elements.span._meta, render_tag: 'br'}},
            emptyText: {...html5.elements.textarea, _meta: {render_tag: 'span'}},
        },
    };
    const document = new JSDOM('<main id="root"></main>').window.document;
    const {builder, renderer} = new Gramlot({document, element: document.getElementById('root'), transport: false,
        collections: [collection]}).src;
    builder.root.linebreak();
    builder.root.hardbreak();
    builder.root.br();
    builder.root.input();
    builder.root.emptyText();
    for (const br of document.querySelectorAll('br')) assert.equal(br.childNodes.length, 0);
    assert.equal(document.querySelectorAll('br').length, 2);
    assert.equal(document.querySelector('void-alias').childNodes.length, 1);
    assert.equal(document.querySelector('input').childNodes.length, 0);
    assert.equal(document.querySelector('span').childNodes.length, 1);
    assert.equal(document.querySelector('span').firstChild.nodeType, 3);
    assert.equal(document.querySelector('[void], [_meta]'), null);
    renderer.dispose();
});

test('renderer uses the generic traversal and retains reactive mount ownership', () => {
    const {document, builder, source, renderer} = setup();
    assert.ok(renderer instanceof RendererBase);

    const block = sourceBlock(builder, root => {
        const panel = root.div(null, {id: 'panel'});
        builder.reference(panel);
        panel.span('A');
    });
    const panelNode = block.getNodes()[0];
    panelNode.attr.__ref = 'panel-ref';
    source.setItem('main', block);

    assert.equal(document.getElementById('panel').textContent, 'A');
    assert.equal(renderer.records.size, 3); // main fragment, div, span
    assert.equal(renderer.getDomNode(renderer.references.resolve({$gramlotRef: 'panel-ref', kind: 'node'})).id, 'panel');

    const mountedPanel = source.getNode('main').value.getNodes()[0];
    mountedPanel.setAttr({title: 'changed'});
    assert.equal(document.getElementById('panel').title, 'changed');
    assert.equal(document.getElementById('panel').hasAttribute('_meta'), false);
    builder.wrapSource(mountedPanel).strong('B');
    assert.equal(document.getElementById('panel').textContent, 'AB');

    let cleaned = 0;
    renderer.onDispose(mountedPanel, () => cleaned++);
    source.popNode('main');
    assert.equal(cleaned, 1);
    assert.equal(renderer.records.size, 0);
    assert.equal(document.querySelector('#host')?.id, 'host');
    renderer.dispose();
});

test('typed SourceBag nodes keep nodeTag and scalar text through live rendering', () => {
    const {document, builder, renderer} = setup();
    const authored = builder.root.p('plain text', {id: 'plain'});
    const node = sourceTarget(authored);

    assert.equal(node.nodeTag, 'p');
    assert.equal(node.value, 'plain text');
    assert.equal('tag' in node.attr, false);
    assert.equal('_text' in node.attr, false);
    assert.equal(document.getElementById('plain').textContent, 'plain text');
    assert.equal(renderer.records.get(node).node, node);

    node.setAttr({title: 'keeps text', _text: 'stale compatibility text'});
    assert.equal(document.getElementById('plain').title, 'keeps text');
    assert.equal(document.getElementById('plain').textContent, 'plain text');
    node.setValue('replacement');
    assert.equal(document.getElementById('plain').textContent, 'replacement');
    renderer.dispose();
});

test('null stays in Source and becomes empty text only at the DOM boundary', () => {
    const {document, builder, renderer} = setup();
    const node = sourceTarget(builder.root.p(null, {id: 'empty'}));
    const element = document.getElementById('empty');
    assert.equal(node.value, null);
    assert.equal(element.textContent, '');

    for (const [value, text] of [['hello', 'hello'], [null, ''], [0, '0'], [false, 'false']]) {
        node.setValue(value);
        assert.equal(node.value, value);
        assert.equal(document.getElementById('empty'), element);
        assert.equal(element.textContent, text);
    }

    const input = sourceTarget(builder.root.input({id: 'field', value: 'hello'}));
    input.setAttr({value: null});
    assert.equal(input.getAttr('value'), null);
    assert.equal(document.getElementById('field').value, '');
    renderer.dispose();
});

test('candidate validation is read-only and excludes only replaced descendants', () => {
    const {builder, source, renderer} = setup();
    const initial = sourceBlock(builder, root => {
        const target = root.section();
        target.attr.__ref = 'target';
        const old = target.span('old');
        old.attr.__ref = 'old';
    });
    source.setItem('main', initial);
    const mountedTarget = source.getNode('main').value.getNodes()[0];

    const replacement = sourceBlock(builder, root => {
        const fresh = root.strong('new');
        fresh.attr.__ref = 'old';
    });
    assert.equal(renderer.validateCandidate(replacement, {replacingNode: mountedTarget}), replacement);
    assert.equal(renderer.records.size, 3);

    const targetConflict = sourceBlock(builder, root => {
        const bad = root.strong('bad');
        bad.attr.__ref = 'target';
    });
    assert.throws(
        () => renderer.validateCandidate(targetConflict, {replacingNode: mountedTarget}),
        /Duplicate Source reference/,
    );
    assert.equal(mountedTarget.value.getNodes()[0].attr.__ref, 'old');
    renderer.dispose();
});

test('invalid detached candidates do not emit observed events or mutate mounted state', () => {
    const {document, builder, source, renderer} = setup();
    const initial = sourceBlock(builder, root => {
        const stable = root.p('stable');
        stable.attr.__ref = 'stable';
    });
    source.setItem('main', initial);
    const before = document.getElementById('root').innerHTML;
    let events = 0;
    source.subscribe('candidate-test', {any: () => events++});

    const invalid = sourceBlock(builder, root => {
        const one = root.span('one');
        one.attr.__ref = 'stable';
    });
    assert.throws(() => renderer.validateCandidate(invalid), /Duplicate Source reference/);
    assert.equal(events, 0);
    assert.equal(document.getElementById('root').innerHTML, before);
    assert.equal(renderer.references.resolve({$gramlotRef: 'stable', kind: 'node'}).value, 'stable');
    renderer.dispose();
});

test('nested typed branches retain ordering and disposable ownership', () => {
    const {document, builder, source, renderer} = setup();
    const incoming = sourceBlock(builder, root => {
        const panel = root.div('A');
        panel.span('B', {node_label: 'middle'});
        panel.strong('C', {node_label: 'last'});
    });
    source.setItem('main', incoming);
    assert.equal(document.getElementById('root').textContent, 'ABC');

    const panelNode = source.getNode('main').value.getNodes()[0];
    builder.wrapSource(panelNode).em('D', {node_position: '<last'});
    assert.equal(document.getElementById('root').textContent, 'ABDC');
    let cleaned = 0;
    const middleNode = panelNode.value.getNode('middle');
    const unregister = renderer.onDispose(middleNode, () => cleaned++);
    unregister();
    panelNode.value.popNode('middle');
    assert.equal(cleaned, 0);
    assert.equal(document.getElementById('root').textContent, 'ADC');
    renderer.dispose();
});

test('a Source node given as an attribute value becomes a reference when the mounted Source receives it (#241)', () => {
    const {document, builder, renderer} = setup();
    const panel = sourceTarget(builder.root.div('panel', {id: 'panel'}));
    const created = sourceTarget(builder.root.button('Created', {target: panel}));
    const later = sourceTarget(builder.root.button('Later'));
    later.setAttr({target: panel});
    const descriptor = {$gramlotRef: panel.getAttr('__ref'), kind: 'node'};
    assert.deepEqual(created.getAttr('target'), descriptor);
    assert.deepEqual(later.getAttr('target'), descriptor);
    assert.equal(renderer.references.resolve(descriptor), panel);
    assert.equal(renderer.getDomNode(renderer.references.resolve(descriptor)), document.getElementById('panel'));
    assert.equal(document.querySelector('[target]'), null);
});

test('replacement may reuse a removed descendant reference without leaking metadata', () => {
    const {document, builder, source, renderer} = setup();
    const block = sourceBlock(builder, root => root.section().span('old'));
    const section = block.getNodes()[0];
    section.value.getNodes()[0].setAttr({__ref: 'replaceable'});
    source.setItem('main', block);
    const previous = renderer.getDomNode(renderer.references.resolve({$gramlotRef: 'replaceable', kind: 'node'}));
    const replacement = sourceBlock(builder, root => root.span('new'));
    replacement.getNodes()[0].setAttr({__ref: 'replaceable'});
    renderer.validateCandidate(replacement, {replacingNode: section});
    section.setValue(replacement);
    const current = renderer.getDomNode(renderer.references.resolve({$gramlotRef: 'replaceable', kind: 'node'}));
    assert.notEqual(current, previous);
    assert.equal(previous.isConnected, false);
    assert.equal(current.textContent, 'new');
    assert.equal(document.querySelector('[__ref]'), null);
    renderer.dispose();
});

test('native attributes share Source keyword rules and never publish structural metadata', () => {
    const {document, builder, source, renderer} = setup();
    const authored = sourceTarget(builder.root.div('typed', {
        id:'typed', _class:'before', foo_:'literal', datapath:'customer', nodeId:'typed-ref',
    }));
    const typed = document.getElementById('typed');
    assert.equal(typed.className, 'before');
    assert.equal(typed.getAttribute('foo_'), 'literal');
    assert.equal(typed.hasAttribute('foo'), false);
    authored.setAttr({_class:'after', foo_:'changed', datapath:'other'});
    assert.strictEqual(document.getElementById('typed'), typed);
    assert.equal(typed.className, 'after');
    assert.equal(typed.getAttribute('foo_'), 'changed');
    assert.equal(typed.hasAttribute('datapath'), false);
    assert.equal(typed.hasAttribute('nodeId'), false);

    const block = sourceBlock(builder, root => root.div('wire', {
        id:'wire', _class:'wire-before', datapath:'record', nodeId:'wire-ref', updateOn:'blur',
    }));
    const legacy = block.getNodes()[0];
    source.setItem('wireBlock', block);
    const wire = document.getElementById('wire');
    assert.equal(wire.className, 'wire-before');
    legacy.setAttr({_class:'wire-after', datapath:'updated'});
    assert.equal(wire.className, 'wire-after');
    for (const name of ['datapath', 'nodeId', 'updateOn', '_class']) {
        assert.equal(wire.hasAttribute(name), false, name);
    }
    renderer.dispose();
});

test('metadata attributes are removed or restored from Source without replacing the DOM', () => {
    const {document, builder, renderer} = setup();
    const node = sourceTarget(builder.root.div('text', {
        id: 'metadata', title: 'authored',
        _meta: {render_attributes: {title: 'override', 'aria-label': 'temporary'}},
    }));
    const element = document.getElementById('metadata');
    assert.equal(element.title, 'override');
    assert.equal(element.getAttribute('aria-label'), 'temporary');

    node.setAttr({_meta: {render_attributes: {}}});
    assert.strictEqual(document.getElementById('metadata'), element);
    assert.equal(element.title, 'authored');
    assert.equal(element.hasAttribute('aria-label'), false);

    const svg = builder.root.svg();
    const rect = sourceTarget(svg.rect({id: 'rect',
        _meta: {render_attributes: {stroke_width: 2, 'xlink:href': '#old'}},
    }));
    const rectangle = document.getElementById('rect');
    assert.equal(rectangle.getAttribute('stroke-width'), '2');
    assert.equal(rectangle.getAttributeNS('http://www.w3.org/1999/xlink', 'href'), '#old');
    assert.throws(() => rect.setAttr({_meta: {render_attributes: {'bad name': 'invalid'}}}));
    assert.equal(rect.attr._meta.render_attributes['bad name'], 'invalid');
    rect.setAttr({_meta: {render_attributes: {}}});
    assert.strictEqual(document.getElementById('rect'), rectangle);
    assert.equal(rectangle.hasAttribute('stroke-width'), false);
    assert.equal(rectangle.hasAttributeNS('http://www.w3.org/1999/xlink', 'href'), false);
    renderer.dispose();
});

test('DOM creation and updates share generic tag resolution', () => {
    const {document, builder, renderer} = setup();
    const node = sourceTarget(builder.root.del_('removed', {id: 'deleted'}));
    const element = document.getElementById('deleted');
    assert.equal(element.localName, 'del');
    assert.equal(node.nodeTag, 'del_');
    node.setAttr({title: 'same node'});
    assert.strictEqual(document.getElementById('deleted'), element);
    node.setValue('updated');
    assert.strictEqual(document.getElementById('deleted'), element);
    assert.equal(element.textContent, 'updated');

    const literal = sourceTarget(builder.root.div('literal', {
        id: 'literal', _meta: {render_tag: 'custom_'},
    }));
    assert.equal(document.getElementById('literal').localName, 'custom_');
    literal.setAttr({_meta: {render_tag: 'del_'}});
    assert.equal(document.getElementById('literal').localName, 'del');

    const svg = builder.root.svg();
    const prefixed = sourceTarget(svg.g({id: 'prefixed', ns: 's'}));
    const group = document.getElementById('prefixed');
    assert.equal(group.tagName, 's:g');
    assert.equal(group.namespaceURI, 'http://www.w3.org/2000/svg');
    prefixed.setAttr({title: 'same group'});
    assert.strictEqual(document.getElementById('prefixed'), group);
    renderer.dispose();
});

test('candidate nodeIds reject nested duplicates and mounted conflicts without changing Source, DOM or bindings', t => {
    const {document, builder, source, renderer} = setup();
    t.after(() => renderer.dispose());
    const mounted = sourceTarget(builder.root.section({nodeId:'existing'}));
    const before = source.toTytx();
    const beforeDom = document.getElementById('root').innerHTML;
    const beforeIds = [...renderer.binding.nodeIds];
    let events = 0;
    source.subscribe('nodeid-preflight', {any:() => events++});
    const conflicts = [
        sourceBlock(builder, root => root.div().span('conflict').attr.nodeId = 'existing'),
        sourceBlock(builder, root => {
            root.div().attr.nodeId = 'repeated';
            root.section().span('conflict').attr.nodeId = 'repeated';
        }),
        sourceBlock(builder, root => {
            root.dataController({script:''}).attr.nodeId = 'logic';
            root.div().attr.nodeId = 'logic';
        }),
    ];
    for (const candidate of conflicts) {
        assert.throws(() => renderer.validateCandidate(candidate), /Duplicate nodeId/);
        assert.equal(source.toTytx(), before);
        assert.equal(document.getElementById('root').innerHTML, beforeDom);
        assert.deepEqual([...renderer.binding.nodeIds], beforeIds);
        assert.equal(events, 0);
    }
    assert.equal(renderer.binding.nodeIds.get('existing'), mounted);
    assert.equal(renderer.validateCandidate(source), source, 'validating the mounted nodes themselves is allowed');
});

test('replacement candidates may reuse descendant nodeIds but cannot claim the target or outside nodes', t => {
    const {builder, source, renderer} = setup();
    t.after(() => renderer.dispose());
    const target = sourceTarget(builder.root.section({nodeId:'target'}));
    const child = sourceTarget(builder.wrapSource(target).span('old', {nodeId:'child'}));
    builder.wrapSource(target).dataController({nodeId:'oldLogic', script:''});
    builder.root.aside({nodeId:'outside'});
    const candidate = sourceBlock(builder, root => {
        root.strong('new').attr.nodeId = 'child';
        root.dataController({script:''}).attr.nodeId = 'oldLogic';
    });
    const before = source.toTytx();
    assert.equal(renderer.validateCandidate(candidate, {replacingNode:target}), candidate);
    assert.equal(renderer.binding.nodeIds.get('child'), child, 'validation does not reserve IDs');
    for (const nodeId of ['target', 'outside']) {
        const conflict = sourceBlock(builder, root => root.div().attr.nodeId = nodeId);
        assert.throws(() => renderer.validateCandidate(conflict, {replacingNode:target}), /Duplicate nodeId/);
    }
    const duplicate = sourceBlock(builder, root => {
        root.span().attr.nodeId = 'child';
        root.div().span().attr.nodeId = 'child';
    });
    assert.throws(() => renderer.validateCandidate(duplicate, {replacingNode:target}), /Duplicate nodeId/);
    assert.equal(source.toTytx(), before);
    target.setValue(candidate);
    assert.notEqual(renderer.binding.nodeIds.get('child'), child);
    assert.equal(renderer.binding.nodeIds.get('child').value, 'new');
});

test('frozen replacement validation permits former descendant nodeIds without reserving them', t => {
    const {builder, renderer} = setup();
    t.after(() => renderer.dispose());
    const target = sourceTarget(builder.root.section({nodeId:'target'}));
    const old = sourceTarget(builder.wrapSource(target).span('old', {nodeId:'retained'}));
    renderer.freeze(target);
    target.setValue(sourceBlock(builder, root => root.span('pending')));
    assert.ok(renderer.records.has(old));
    assert.equal(renderer.binding.nodeIds.has('retained'), false);
    const replacement = sourceBlock(builder, root => root.span('new').attr.nodeId = 'retained');
    assert.equal(renderer.validateCandidate(replacement, {replacingNode:target}), replacement);
    assert.ok(renderer.records.has(old));
    assert.equal(renderer.binding.nodeIds.has('retained'), false);
});
