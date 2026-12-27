import test from 'node:test';
import assert from 'node:assert/strict';
import * as runtime from '../src/index.js';
import * as page from '../src/server/page.js';

test('Studio editing is outside the runtime, page and builder APIs', () => {
    for (const name of ['VisualEditor', 'SourceImport', 'VisualEditorLogic', 'visualEditorScope', 'SourcePicker']) {
        assert.equal(name in runtime, false);
        assert.equal(name in page, false);
    }
    assert.equal(runtime.GramlotBuilder.containers.includes('VisualEditor'), false);
});
