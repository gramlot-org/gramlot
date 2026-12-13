import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// The Python Sources of the core pages, built by the Python package of this checkout.
const PYTHON_SOURCES = `
import json, sys
from pathlib import Path
from genro_bag import Bag
from gramlot import GramlotBuilder, ChatPane
from gramlot.page.chat import attachment_message
from gramlot.page.index_page import IndexPage
from gramlot.page.ide_page import IdePage
from gramlot.page.multi_frame_page import MultiFramePage
from gramlot.page.visual_editor import VisualEditor
root = Path(sys.argv[1])
def builder():
    return GramlotBuilder(collections=[json.loads((root / f'{name}.json').read_text())
                                       for name in ('inputs', 'layout', 'tree', 'catalog', 'uploads', 'editors', 'grid', 'charts', 'chat')])
navigation = Bag()
navigation.set_item('hello', None, title='Hello', url='/hello')
class App(IndexPage):
    navigation = navigation
sources = {}
b = builder(); App().main(b.root); sources['index'] = b.to_tytx()
b = builder(); IdePage().main(b.root); sources['ide'] = b.to_tytx()
class Frames(MultiFramePage):
    def menubar(self, bar):
        self.openframe(bar, caption='One', icon='play', url='/one/')
        self.openframe(bar, caption='Two', icon='home', url='/two/')
        self.opensettings(bar)
b = builder(); Frames().main(b.root); sources['multiframe'] = b.to_tytx()
b = builder(); VisualEditor(b.root, code_document=dict(key='page', path='page.py', language='python', content='', writable=True))
sources['visual'] = b.to_tytx()
b = builder(); ChatPane(b.root, datapath='chat'); sources['chat'] = b.to_tytx()
b = builder()
frame = b.root.frameGrid(node_label='report', datapath='report', storepath='.rows', rowMode='values', chart='bar', columnFilters=True)
struct = frame.grid.struct()
struct.column(field='code', name='Code')
struct.column(field='amount', name='Amount', dtype='L')
sources['frameGrid'] = b.to_tytx()
attachments = Bag()
attachments.set_item('a_1', Bag(dict(name='^text =with symbols', mediaType='image/png', url='/image.png')))
sources['message'] = attachment_message('^text =with symbols', attachments).to_tytx()
print(json.dumps(sources))
`;

test('strict CSP: every core page and component runs without inline code', () => {
    const js = fileURLToPath(new URL('..', import.meta.url));
    const sources = execFileSync(process.env.GRAMLOT_TEST_PYTHON ?? 'python3',
        ['-c', PYTHON_SOURCES, fileURLToPath(new URL('../../src/gramlot/collections', import.meta.url))], {encoding:'utf8'});
    const output = execFileSync(process.execPath, ['--disallow-code-generation-from-strings', 'tests/helpers/strict-csp-core.mjs'],
        {cwd:js, input:sources, encoding:'utf8', maxBuffer:64 * 1024 * 1024});
    const results = JSON.parse(output);
    assert.equal(Object.keys(results).length, 13);
    for (const [name, result] of Object.entries(results)) {
        assert.deepEqual(result.inline, [], `${name}: inline declarations in the Source`);
        assert.deepEqual(result.compiled, [], `${name}: inline code compiled`);
        assert.deepEqual(result.evalErrors, [], `${name}: EvalError`);
    }
    // A text that starts with a Source symbol stays text.
    for (const name of ['ChatPane (JavaScript)', 'ChatPane (Python)', 'error notification', 'tree inspect dialog']) {
        assert.equal(results[name].text, true, name);
    }
});
