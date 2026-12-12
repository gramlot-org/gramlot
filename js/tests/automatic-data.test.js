// The core does not load foo_data.tytx by itself (amendment 11.113).
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, writeFile, rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {Bag} from '@genrojs/bag';
import {toTytx, fromTytx} from '@genrojs/tytx';
import {GramlotFileServer} from '../src/server/gramlot-file-server.js';
import {decodeAnswer} from './helpers/rpc-answer.js';

const pageModule = new URL('../src/server/page.js', import.meta.url).href;

async function response(server, pageId, name = 'main', kind = 'source') {
    return decodeAnswer(await server.call(toTytx({id: 'r', pageId, contentType: kind, name, params: {}})));
}

test('a data file beside the page is not loaded and is not public', async t => {
    const folder = await mkdtemp(join(tmpdir(), 'gramlot-data-file-'));
    t.after(() => rm(folder, {recursive: true, force: true}));
    await writeFile(join(folder, 'foo.js'), `import {Page as BasePage} from ${JSON.stringify(pageModule)};
export class Page extends BasePage {
    main(root) {
        root.input({value: '^customer.name', default: 'Default'});
    }
}`);
    const data = new Bag();
    data.setItem('customer.name', 'Ada');
    await writeFile(join(folder, 'foo_data.tytx'), toTytx(data));
    const server = new GramlotFileServer(folder);
    const {pageId} = await server.openPage('/foo');
    const reply = await response(server, pageId);
    assert.ok('value' in reply && !('error' in reply));
    assert.ok(!('data' in reply));
    assert.equal('resolveData' in server, false);
    assert.equal(await server.companionFile('/foo_data.tytx'), null);
    server.closeAll();
});
