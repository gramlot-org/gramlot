// Gramlot documents (GC-230 §020): the JSONL RPC answer and the `.grmlt` file. The fixtures in
// `tests/fixtures/jsonl/` are shared with `tests/test_documents.py`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
import {BagSerializationError} from '@genrojs/bag';
import {fromTytx} from '@genrojs/tytx';
import {Bag, Gramlot, GramlotBuilder} from '../src/index.js';
import {answerEnvelope, encodeLine, isAnswer, readAnswer, readGrmlt, readGrmltx, writeAnswer, writeGrmlt, writeGrmltx} from '../src/documents.js';
import {GramlotBuilderBag} from '../src/builder/source.js';

const fixture = name => readFileSync(new URL(`./fixtures/jsonl/${name}`, import.meta.url), 'utf8');

/** The Source of `main.jsonl`; `tests/test_documents.py` builds the same one. */
function mainSource() {
    const builder = new GramlotBuilder();
    const panel = builder.root.div('homer', {id: 'panel'});
    panel.span('bart', {id: 'child'});
    return builder.wireSource();
}

/** The Source of `page.grmlt`: one pageRoot root row. */
function pageSource() {
    const builder = new GramlotBuilder();
    builder.root.div({node_label: 'pageRoot'}).span('homer', {id: 'name'});
    return builder.wireSource();
}

function startData() {
    const data = new Bag();
    data.setItem('name', 'marge');
    data.setItem('born', fromTytx('1956-03-19::D'));
    return data;
}

function oneBag() {
    const bag = new Bag();
    bag.setItem('a', 1);
    return bag;
}

test('the writer gives the bytes of the wire examples', () => {
    // scalar.jsonl is out: JavaScript writes the decimal 12.50 as 12.5::N. The reader test covers it.
    const cases = {
        'composite.jsonl': [{id: '2', contentType: 'data', value: {a: 1, d: fromTytx('2026-01-15::D')}}, []],
        'bag.jsonl': [{id: '3', contentType: 'data'}, [oneBag()]],
        'error.jsonl': [{id: '4', contentType: 'data', error: {code: 'application_error', name: 'ValueError', message: 'x'}}, []],
        'main.jsonl': [{id: '5', contentType: 'source'}, [mainSource(), startData()]],
    };
    for (const [name, [envelope, blocks]] of Object.entries(cases)) assert.equal(writeAnswer(envelope, blocks), fixture(name), name);
});

test('the grmlt fixture', () => {
    assert.equal(writeGrmlt(pageSource(), startData()), fixture('page.grmlt'));
    const header = encodeLine({__format: 'grmlt', __version: 1, __blocks: 1});
    assert.equal(writeGrmlt(pageSource()), header + [...pageSource().toTytxl()].join(''));
});

test('the reader gives values and blocks', () => {
    const [scalar, scalarBlocks] = readAnswer(fixture('scalar.jsonl'));
    assert.equal(String(scalar.value), '12.5');
    assert.deepEqual(scalarBlocks, []);
    const [composite] = readAnswer(fixture('composite.jsonl'));
    assert.equal(composite.value.a, 1);
    assert.equal(composite.value.d.toISOString().slice(0, 10), '2026-01-15');
    const [bagEnvelope, [bag]] = readAnswer(fixture('bag.jsonl'));
    assert.deepEqual([bagEnvelope, bag.getItem('a')], [{id: '3', contentType: 'data'}, 1]);
    const [error, errorBlocks] = readAnswer(fixture('error.jsonl'));
    assert.deepEqual([error.error.code, errorBlocks], ['application_error', []]);
    const [main, [source, data]] = readAnswer(fixture('main.jsonl'));
    assert.deepEqual(main, {id: '5', contentType: 'source'});
    assert.equal(source.constructor, GramlotBuilderBag);
    assert.equal(source.getNode('div_0').attr._text, 'homer');
    assert.equal(data.getItem('name'), 'marge');
    assert.equal(data.getItem('born').toISOString().slice(0, 10), '1956-03-19');
});

test('the reader accepts CRLF and ignores lines of white space', () => {
    const text = '\r\n \t\r\n' + fixture('bag.jsonl').replaceAll('\n', '\r\n') + '\n  \n';
    const [envelope, [bag]] = readAnswer(text);
    assert.deepEqual([envelope.id, bag.getItem('a')], ['3', 1]);
});

test('the reader errors name the line', () => {
    const bag = fixture('bag.jsonl');
    const cases = [
        ['line 1: missing envelope line', '{"__cls":"Bag"}\n'],
        ['line 2: missing envelope line', '\n["x"]\n'],
        ['line 1: invalid JSON', '{\n'],
        ['line 1: __blocks must be a non-negative integer', '{"__envelope":{"id":"1","__blocks":-1}}\n'],
        ['line 1: __blocks must be a non-negative integer', '{"__envelope":{"id":"1"}}\n'],
        ['line 5: excess content', bag + '{"__cls":"Bag"}\n'],
        ['line 2: excess content', '{"__envelope":{"id":"1","__blocks":0}}\n[]\n'],
        // Fewer blocks than __blocks: the Bag reader reports the end of the input.
        ['line 6: truncated input: end of input before a block header', bag.replace('"__blocks":1', '"__blocks":2')],
    ];
    for (const [message, text] of cases) {
        assert.throws(() => readAnswer(text), error => error instanceof BagSerializationError && error.message === message, message);
    }
});

test('the envelope routes by the first line', () => {
    assert.equal(isAnswer(fixture('main.jsonl')), true);
    assert.equal(isAnswer('{"op":"publish","pageId":"p"}::JS'), false);
    assert.equal(isAnswer('{"__cls":"Bag"}\n'), false);
    assert.deepEqual(answerEnvelope(fixture('main.jsonl')), {id: '5', contentType: 'source', __blocks: 2});
    // Only the first line is read: a broken block does not stop the routing.
    assert.deepEqual(answerEnvelope(fixture('bag.jsonl').replace('[[]', '[[')), {id: '3', contentType: 'data', __blocks: 1});
});

test('readGrmlt gives the Source and the Data', () => {
    const document = readGrmlt(fixture('page.grmlt'));
    assert.equal(document.source.constructor, GramlotBuilderBag);
    assert.deepEqual(document.source.nodes.map(node => node.label), ['pageRoot']);
    assert.equal(document.data.getItem('name'), 'marge');
    const header = encodeLine({__format: 'grmlt', __version: 1, __blocks: 1});
    assert.equal(readGrmlt(header + [...pageSource().toTytxl()].join('')).data, null);
});

test('readGrmlt errors', () => {
    const source = [...pageSource().toTytxl()].join('');
    const cases = [
        ['line 1: missing grmlt header', '{"__format":"grmltx","__version":1,"__blocks":1}\n' + source],
        ['line 1: unknown grmlt version', '{"__format":"grmlt","__version":2,"__blocks":1}\n' + source],
        ['line 1: a grmlt document has 1 or 2 blocks', '{"__format":"grmlt","__version":1,"__blocks":3}\n' + source],
        ['line 6: excess content', '{"__format":"grmlt","__version":1,"__blocks":1}\n' + source + '"more"\n'],
    ];
    for (const [message, text] of cases) {
        assert.throws(() => readGrmlt(text), error => error instanceof BagSerializationError && error.message === message, message);
    }
});

test('readGrmlt refuses a Data block that holds __editor', () => {
    const data = new Bag();
    data.setItem('__editor.filename', 'other.grmlt');
    const text = writeGrmlt(pageSource(), data);
    assert.throws(() => readGrmlt(text), error => error instanceof BagSerializationError &&
        error.message === 'the grmlt Data block holds __editor');
});

test('a page mounts from a JSONL answer: the Source block and the Data block', async () => {
    const document = new JSDOM('<main></main>').window.document;
    const app = new Gramlot({pageId: 'page', element: document.querySelector('main'), transport: {
        close() {},
        dispose() {},
        async call(text) {
            return fixture('main.jsonl').replace('"id":"5"', `"id":${JSON.stringify(fromTytx(text).id)}`);
        },
    }});
    await app.start();
    assert.equal(document.getElementById('panel').textContent, 'homerbart');
    assert.equal(document.getElementById('child').textContent, 'bart');
    assert.equal(app.data.getItem('name'), 'marge');
    assert.equal(app.data.getItem('born').toISOString().slice(0, 10), '1956-03-19');
    app.dispose();
});

test('a main answer with more than one Data block stops the page before the mount', async () => {
    const document = new JSDOM('<main></main>').window.document;
    const app = new Gramlot({pageId: 'page', element: document.querySelector('main'), transport: {
        close() {},
        dispose() {},
        async call(text) {
            return writeAnswer({id: fromTytx(text).id, contentType: 'source'}, [mainSource(), startData(), startData()]);
        },
    }});
    await assert.rejects(app.start(), /main answers a Source block and at most one Data block/);
    assert.equal(document.getElementById('panel'), null);
    assert.equal(app.data.getItem('name'), null);
    app.dispose();
});

// A large Bag: one argument for each line was over the engine limit of a spread call (RangeError).
function largeBag(rows = 150000) {
    const bag = new Bag();
    for (let index = 0; index < rows; index += 1) bag.setItem(`r${index}`, index);
    return bag;
}

test('writeAnswer, writeGrmlt and writeGrmltx write a Bag of 150000 nodes', () => {
    const bag = largeBag();
    const answer = writeAnswer({id: 'r1', contentType: 'data'}, [bag]);
    assert.equal(readAnswer(answer)[1][0].getNodes().length, 150000);
    assert.equal(readGrmlt(writeGrmlt(pageSource(), bag)).data.getNodes().length, 150000);
    assert.equal(readGrmltx(writeGrmltx(pageSource(), bag)).data.getNodes().length, 150000);
});
