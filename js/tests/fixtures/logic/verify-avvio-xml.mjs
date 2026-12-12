/** GC-520 phase 1. Compare the three declarations in avvio.grmt.xml with the actual Python main. */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {sourceBagFromTytx} from '@genrojs/builders';
import {JSDOM} from 'jsdom';
import {readXmlRecipeDocument} from '../../../src/builder/xml-recipe.js';
import {GramlotBuilder} from '../../../src/builder/gramlot-builder.js';
import {GramlotBuilderBag, GramlotBuilderBagNode} from '../../../src/builder/source.js';

const python = process.argv[2] ?? 'python3';
const pythonPage = fileURLToPath(new URL('./avvio.py', import.meta.url));
const referenceWire = execFileSync(python, ['-c', [
    'from gramlot import GramlotBuilder',
    'from runpy import run_path',
    'import sys',
    'builder = GramlotBuilder()',
    'page = run_path(sys.argv[1])["Page"]()',
    'page.main(builder.root)',
    'print(builder.to_tytx())',
].join('\n'), pythonPage], {encoding: 'utf8'}).trimEnd();
const reference = sourceBagFromTytx(referenceWire, new GramlotBuilder());

const xml = readFileSync(new URL('./avvio.grmt.xml', import.meta.url), 'utf8');
const window = new JSDOM().window;
const {source:candidate, data} = readXmlRecipeDocument(xml, new GramlotBuilder(), window.DOMParser);
window.close();
const initializer = reference.popNode('dataSetter_0');
assert.equal(data.getItem(initializer.getAttr('destination_path')), initializer.getAttr('value'));
const tags = ['div', 'dataFormula'];

for (const source of [reference, candidate]) {
    assert.ok(source instanceof GramlotBuilderBag);
    const nodes = source.getNodes();
    assert.deepEqual(nodes.map(node => node.nodeTag), tags);
    assert.ok(nodes.every(node => node instanceof GramlotBuilderBagNode));
}
function leafDeclarations(source) {
    return source.getNodes().map(node => ({
        tag: node.nodeTag, label: node.label, value: node.getValue(), attrs: node.attr,
    }));
}

assert.deepEqual(leafDeclarations(candidate), leafDeclarations(reference));
console.log('avvio.grmt.xml matches the Python main: two ordered Source nodes and the corresponding initial Data.');
