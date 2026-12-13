// The `.grmltx` file, the serverless package (GC-230 §020). The fixtures `tests/fixtures/jsonl/page.grmltx` and
// `icons.grmltx` are shared with `tests/test_grmltx.py`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BagSerializationError} from '@genrojs/bag';
import {fromTytx} from '@genrojs/tytx';
import {Bag, GramlotBuilder} from '../src/index.js';
import {readGrmltx, writeGrmltx} from '../src/documents.js';

const fixture = name => readFileSync(new URL(`./fixtures/jsonl/${name}`, import.meta.url), 'utf8');

/** The Source of `page.grmltx`: one pageRoot root row. */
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

/** One resource of each realm. The worker text holds a literal `::` and non-ASCII text; the window text ends
 * like a TYTX date, and stays a string. */
function resources() {
    return [
        {path: 'assets/workers/index.js', realm: 'worker', encoding: 'text', content: 'const label = "a::D";\n// città\n'},
        {path: 'page_aux.js', realm: 'window', encoding: 'text', content: 'export const tag = 1; // x::D'},
        {path: 'images/dot.png', realm: 'asset', encoding: 'base64', content: 'iVBORw0KGgo='},
    ];
}

test('the grmltx fixture', () => {
    assert.equal(writeGrmltx(pageSource(), startData(), resources()), fixture('page.grmltx'));
});

/** The `icons` and `metaformats` of `icons.grmltx`, as the main answer envelope carries them. */
const meta = {icons: {logo: 'images/dot.png'}, metaformats: {yesno: 'Yes;No'}};

test('the grmltx fixture with icons and metaformats', () => {
    assert.equal(writeGrmltx(pageSource(), null, resources().slice(2), meta), fixture('icons.grmltx'));
});

test('readGrmltx gives the icons and the metaformats of the header', () => {
    const document = readGrmltx(fixture('icons.grmltx'));
    assert.deepEqual(document.icons, meta.icons);
    assert.deepEqual(document.metaformats, meta.metaformats);
    assert.deepEqual(document.resources, resources().slice(2));
    const plain = readGrmltx(fixture('page.grmltx'));
    assert.equal(plain.icons, null);
    assert.equal(plain.metaformats, null);
});

test('readGrmltx gives the Source, the Data and the resources', () => {
    const document = readGrmltx(fixture('page.grmltx'));
    assert.equal(document.source.getItem('pageRoot').getItem('#0'), 'homer');
    assert.equal(document.data.getItem('name'), 'marge');
    assert.deepEqual(document.resources, resources());
    const empty = readGrmltx(writeGrmltx(pageSource()));
    assert.equal(empty.data, null);
    assert.deepEqual(empty.resources, []);
});

test('writeGrmltx refuses an invalid resource', () => {
    const one = {path: 'a.js', realm: 'window', encoding: 'text', content: ''};
    const cases = [
        ['resource 1: invalid resource path', [{...one, path: '/a.js'}]],
        ['resource 1: invalid resource path', [{...one, path: 'a/../b.js'}]],
        ['resource 2: duplicate resource path a.js', [one, one]],
        ['resource 1: unknown realm of a.js', [{...one, realm: 'page'}]],
        ['resource 1: unknown encoding of a.js', [{...one, encoding: 'utf8'}]],
        ['resource 1: the content of a.js is not a string', [{...one, content: 1}]],
    ];
    for (const [message, list] of cases) {
        assert.throws(() => writeGrmltx(pageSource(), null, list),
            error => error instanceof BagSerializationError && error.message === message, message);
    }
});

test('readGrmltx errors', () => {
    const source = [...pageSource().toTytxl()].join('');
    const header = '{"__format":"grmltx","__version":1,"__blocks":1,"__resources":1}\n';
    const resource = '{"__resource":"a.js","__realm":"window","__encoding":"text"}\n"x"\n';
    const cases = [
        ['line 1: missing grmltx header', '{"__format":"grmlt","__version":1,"__blocks":1}\n' + source],
        ['line 1: unknown grmltx version', '{"__format":"grmltx","__version":2,"__blocks":1,"__resources":0}\n' + source],
        ['line 1: a grmltx document has 1 or 2 blocks', '{"__format":"grmltx","__version":1,"__blocks":3,"__resources":0}\n' + source],
        ['line 1: __resources must be a non-negative integer', '{"__format":"grmltx","__version":1,"__blocks":1}\n' + source],
        ['line 7: missing resource header', header + source],
        ['line 6: missing resource header', header + source + '{"__resource":"a.js","__realm":"window"}\n"x"\n'],
        ['line 8: missing resource content', header + source + '{"__resource":"a.js","__realm":"window","__encoding":"text"}\n'],
        ['line 6: unknown realm of a.js', header + source + resource.replace('window', 'page')],
        ['line 8: excess content', header + source + resource + '"more"\n'],
    ];
    for (const [message, text] of cases) {
        assert.throws(() => readGrmltx(text), error => error instanceof BagSerializationError && error.message === message, message);
    }
});
