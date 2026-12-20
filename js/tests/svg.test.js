import {Bag} from '@genrojs/bag';
import drawingCollection from '../src/components/drawing.js';
import tree from '../src/components/tree.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import {layoutWindow} from './helpers/layout-window.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {SvgBuilder, sourceTarget, sourceBagToTytx} from '@genrojs/builders';
import {Gramlot, GramlotBuilder} from '../src/index.js';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {answerText} from './helpers/rpc-answer.js';

const SVG = 'http://www.w3.org/2000/svg';
const HTML = 'http://www.w3.org/1999/xhtml';
const XLINK = 'http://www.w3.org/1999/xlink';
/** A fake server: `call` answers `main` and the remote Sources from the given functions, in the response envelope. */
function envelope({main, source, ...rest}) {
    return {close() {}, dispose() {}, ...rest, async call(text, signal) {
        const {id, contentType, name, params} = fromTytx(text);
        const value = name === 'main' ? await main() : await source(name, params, signal);
        return answerText({id, contentType, value});
    }};
}

function setup(transport = false) {
    const document = new JSDOM('<main id="gramlot-root"></main>').window.document;
    return {document, app: new Gramlot({document, transport: transport && envelope(transport)})};
}

test('one live renderer mounts nested SVG/HTML, updates native setters, and cleans the subtree', () => {
    const authored = new GramlotBuilder();
    const svg = authored.root.svg({id:'drawing', viewBox:'0 0 100 100'});
    svg.circle({id:'circle', cx:20, cy:20, r:10, stroke_width:2});
    svg.linearGradient({id:'gradient'}).stop({offset:'0%', stop_color:'red'});
    svg.html({id:'foreign', width:80, height:30}).div('Hello', {id:'label'});
    svg.use({id:'use', 'xlink:href':'#circle'});
    const {document, app} = setup();
    app.src.startSource(authored.toTytx());
    const drawing = document.getElementById('drawing');
    const circle = document.getElementById('circle');
    assert.equal(drawing.namespaceURI, SVG);
    assert.equal(drawing.getAttribute('viewBox'), '0 0 100 100');
    assert.equal(circle.namespaceURI, SVG);
    assert.equal(circle.getAttribute('stroke-width'), '2');
    assert.equal(document.getElementById('gradient').localName, 'linearGradient');
    assert.equal(document.getElementById('foreign').localName, 'foreignObject');
    assert.equal(document.getElementById('foreign').namespaceURI, SVG);
    assert.equal(document.getElementById('label').namespaceURI, HTML);
    const use = document.getElementById('use');
    assert.equal(use.getAttributeNS(XLINK, 'href'), '#circle');

    const svgNode = app.src.source.getItem('main').getNodes()[0];
    const circleNode = svgNode.value.getNodes()[0];
    const useNode = svgNode.value.getNodes().at(-1);
    circleNode.setAttr({r:15, stroke_width:4});
    assert.strictEqual(document.getElementById('circle'), circle);
    assert.equal(circle.getAttribute('r'), '15');
    assert.equal(circle.getAttribute('stroke-width'), '4');
    useNode.setAttr({'xlink:href':null});
    assert.equal(use.hasAttributeNS(XLINK,'href'), false);
    assert.throws(() => circleNode.builder.wrapSource(circleNode).g(), /child|allowed/i);
    assert.equal(circle.children.length, 0);
    const rectNode = sourceTarget(svgNode.builder.wrapSource(svgNode).rect({id:'rect', width:5, height:6}));
    assert.equal(document.getElementById('rect').namespaceURI, SVG);
    svgNode.value.popNode(rectNode.label);
    assert.equal(document.getElementById('rect'), null);
    let cleaned = 0;
    app.src.renderer.onDispose(circleNode, () => cleaned++);
    app.src.source.popNode('main');
    assert.equal(cleaned, 1);
    assert.equal(app.src.renderer.records.size, 0);
    assert.equal(document.querySelector('svg'), null);
    app.dispose();
});

test('direct live authoring enters SVG before the insert event is rendered', () => {
    const {document, app} = setup();
    const svg = app.src.builder.root.svg({id:'direct'});
    svg.circle({r:8});
    svg.html({width:20, height:20}).div('HTML');
    assert.equal(document.querySelector('circle').namespaceURI, SVG);
    assert.equal(document.querySelector('foreignObject').namespaceURI, SVG);
    assert.equal(document.querySelector('foreignObject > div').namespaceURI, HTML);
    assert.equal(app.src.renderer.records.size, 4);
    app.dispose();
});

test('remote SVG children use the destination dialect and preserve the existing container', async () => {
    const authored = new GramlotBuilder();
    authored.root.svg({id:'drawing'}).g({id:'slot'}).circle({r:1});
    // The replacement is the SVG branch of a Gramlot Source: GramlotBuilderBag with SVG nodes.
    const replacement = new GramlotBuilder();
    const drawing = replacement.root.svg();
    drawing.rect({id:'new', width:30, height:20});
    const branch = sourceTarget(drawing);
    // R07: a Source produced by SvgBuilder is not a Gramlot Source.
    const generic = new SvgBuilder();
    generic.root.rect({id:'generic', width:30, height:20});
    let wire = sourceBagToTytx(generic.source);
    const {document, app} = setup({main:async () => authored.toTytx(), source:async () => wire});
    await app.start();
    const target = app.src.source.getItem('main').getNodes()[0].value.getNodes()[0];
    const parent = document.getElementById('drawing');
    await assert.rejects(app.src.remoteSource(target, 'details'), /GramlotBuilderBags/);
    assert.ok(document.querySelector('circle'));
    wire = sourceBagToTytx(branch.value);
    await app.src.remoteSource(target, 'details');
    assert.strictEqual(document.getElementById('drawing'), parent);
    assert.equal(document.querySelector('circle'), null);
    assert.equal(document.getElementById('new').namespaceURI, SVG);
    assert.equal(target.value.getNodes()[0].builder.constructor._name, 'svg');
    app.dispose();
});

test('Python Source crosses SVG/HTML boundaries through typed transport into the live DOM', () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
from gramlot import GramlotBuilder
from genro_tytx import to_tytx
b=GramlotBuilder()
s=b.root.svg(viewBox='0 0 10 10')
s.circle(cx=5, cy=5, r=4, stroke_width=2)
s.html(width=10,height=10).div('Python')
print(to_tytx(b.source))
`], {cwd:root, encoding:'utf8'}).trim();
    const {document, app} = setup();
    app.src.startSource(wire);
    assert.equal(document.querySelector('circle').namespaceURI, SVG);
    assert.equal(document.querySelector('circle').getAttribute('stroke-width'), '2');
    assert.equal(document.querySelector('foreignObject').namespaceURI, SVG);
    assert.equal(document.querySelector('foreignObject > div').namespaceURI, HTML);
    assert.equal(document.querySelector('foreignObject > div').textContent, 'Python');
    app.dispose();
});

test('the Python movement lesson binds zoom, selection and layout reset without replacing the SVG', async () => {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const {Logic} = await import('../../docs/public/examples/svg/movement.js');
    const wire = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3', ['-c', `
from gramlot import GramlotBuilder
from genro_tytx import to_tytx
from docs.public.examples.svg.movement import Page
import json
from pathlib import Path
builder = GramlotBuilder(collections=[json.loads(Path(f'src/gramlot/collections/{name}.json').read_text())
                                     for name in ('tree','inputs','layout','drawing')])
Page().main(builder.root)
print(to_tytx(builder.source))
`], {cwd:root, encoding:'utf8'}).trim();
    const {window} = new JSDOM('<main id="gramlot-root"></main>');
    layoutWindow(window);
    const {document} = window;
    const app = new Gramlot({document,transport:false,collections:[tree,inputs,layout,drawingCollection]});
    app.src.logicRegistry.register(Logic,{group:null,resource:'/movement.js'});
    app.src.startSource(wire);
    const svg = document.querySelector('svg');
    assert.equal(svg.parentElement.style.resize,'both');
    assert.equal(svg.parentElement.localName,'gramlot-canvas-svg');
    const tools = svg.parentElement.querySelectorAll('gramlot-menu-line');
    assert.equal(tools.length,8);
    for (const [index,label] of [[5,'Undo'],[6,'Redo']]) {
        assert.equal(tools[index].control.getAttribute('aria-label'),label);
        assert.equal(tools[index].parameters.tooltip,label);
        assert.equal(tools[index].control.disabled,true);
    }
    assert.equal(svg.hasAttribute('moveOffsets'),false);
    assert.equal(svg.querySelector('g').hasAttribute('moveId'),false);
    assert.equal(svg.style.zoom,'1');
    const b = svg.querySelectorAll('g')[1];
    b.dispatchEvent(new window.MouseEvent('mouseenter'));
    assert.equal(app.data.getItem('diagram.hovered'),'B');
    b.querySelector('text').dispatchEvent(new window.MouseEvent('click',{bubbles:true,detail:1}));
    b.querySelector('circle').dispatchEvent(new window.MouseEvent('dblclick',{bubbles:true,detail:2}));
    assert.equal(app.data.getItem('diagram.doubleClicked'),'B');
    b.dispatchEvent(new window.MouseEvent('mouseleave'));
    assert.equal(app.data.getItem('diagram.hovered'),null);
    assert.equal(app.data.getItem('diagram.selected'),'B');
    const offsets = new Bag();
    offsets.setItem('B',new Bag({dx:10,dy:20}));
    app.data.setItem('diagram.offsets',offsets);
    assert.equal(b.getAttribute('transform'),'translate(10 20) translate(290 80)');
    assert.equal(svg.querySelector('line').getAttribute('x2'),'275');
    assert.equal(svg.querySelector('path').getAttribute('d'),'M325 100 C430 100 420 180 525 180');
    app.data.setItem('diagram.zoom',150);
    tools[7].control.click();
    assert.equal(app.data.getItem('diagram.offsets'),null);
    assert.equal(svg.style.zoom,'1.5');
    assert.equal(b.getAttribute('transform'),'translate(290 80)');
    assert.equal(svg.querySelector('path').getAttribute('d'),'M315 80 C420 80 420 180 525 180');
    assert.strictEqual(document.querySelectorAll('g')[1],b);
    app.dispose();
});

test('offset changes, clearing and live SVG replacement use the same local Data binding', () => {
    const builder = new GramlotBuilder();
    const drawing = builder.root.div({datapath:'chart'}).svg({movable:true,moveOffsets:'^.offsets'});
    drawing.g({movable:true,moveId:'A'});
    const {app,document} = setup();
    app.src.startSource(builder.toTytx());
    const svg = document.querySelector('svg');
    const group = svg.querySelector('g');
    const source = app.src.renderer.elements.get(svg).node;
    const offsets = new Bag();
    offsets.setItem('A',new Bag({dx:4,dy:3}));
    app.data.setItem('chart.offsets',offsets);
    assert.equal(group.getAttribute('transform'),'translate(4 3)');
    app.data.setItem('chart.offsets.A.dx',12);
    assert.equal(group.getAttribute('transform'),'translate(12 3)');
    source.value.popNode(source.value.getNodes()[0].label);
    source.builder.wrapSource(source).g({movable:true,moveId:'A'});
    const replacement = svg.querySelector('g');
    assert.notEqual(group,replacement);
    assert.equal(replacement.getAttribute('transform'),'translate(12 3)');
    offsets.clear();
    assert.equal(replacement.hasAttribute('transform'),false);
    app.dispose();
});

test('late movable groups opt in without enabling background gestures on an ordinary SVG', () => {
    const builder = new GramlotBuilder();
    builder.root.svg({width:400,height:200}).circle({r:10});
    const {app,document} = setup();
    app.src.startSource(builder.toTytx());
    const svg = document.querySelector('svg');
    assert.equal(svg.hasAttribute('style'),false);
    const source = app.src.renderer.elements.get(svg).node;
    source.builder.wrapSource(source).g({movable:true,moveId:'late'});
    assert.equal(svg.querySelector('g').style.touchAction,'none');
    assert.notEqual(svg.style.touchAction,'none');
    app.dispose();
});
