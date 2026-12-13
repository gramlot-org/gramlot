import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import {join, relative, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {collectionBuildId, verifyCollectionArtifact} from '../src/index.js';

async function artifact() {
    const root = new URL('../dist/components/systools/', import.meta.url);
    const files = new Map();
    const assetsRoot = new URL('assets/', root);
    for (const path of ['grammar.jsonl', 'commands.json']) files.set(path, await readFile(new URL(path, root)));
    for (const entry of await readdir(assetsRoot, {recursive:true, withFileTypes:true})) {
        if (!entry.isFile()) continue;
        const path = join(entry.parentPath, entry.name);
        files.set('assets/' + relative(fileURLToPath(assetsRoot), path).split(sep).join('/'), await readFile(path));
    }
    // Verify bytes without executing the collection's browser import-map dependencies.
    const wrapper = files.get('assets/index.js').toString();
    const buildId = /export const buildId = "(sha256:[a-f0-9]{64})";/.exec(wrapper)[1];
    return {files, metadata:{name:'systools',grammar:'grammar.jsonl',commands:'commands.json',module:'assets/index.js',
        css:['assets/styles/0.css'],dependencies:['layout','tree','inputs','grid'],files:[...files.keys()],buildId}};
}
test('shared API verifies the same prepared artifact as Python and the generator', async () => {
    const {files, metadata} = await artifact();
    assert.equal(await collectionBuildId(metadata, files), metadata.buildId);
    await verifyCollectionArtifact(metadata, files);
    const reversed = {...metadata, files:[...metadata.files].reverse()};
    assert.equal(await collectionBuildId(reversed, files), metadata.buildId);
});
test('prepared layout exposes its default collection and named component descriptors', async () => {
    const layout = await import('../dist/components/layout/assets/index.js');
    assert.equal(layout.default.name, 'layout');
    assert.ok(layout.ContentPane.base);
    assert.match(layout.buildId, /^sha256:[a-f0-9]{64}$/);
});
test('every byte, wrapper, metadata field and inventory participates in verification', async () => {
    const {files, metadata} = await artifact();
    for (const path of files.keys()) {
        const changed = new Map(files); changed.set(path, new Uint8Array([...files.get(path), 32]));
        await assert.rejects(verifyCollectionArtifact(metadata, changed), /wrapper|fingerprint mismatch/);
    }
    await assert.rejects(verifyCollectionArtifact({...metadata,name:'other'},files), /fingerprint mismatch/);
    await assert.rejects(verifyCollectionArtifact(metadata, new Map([...files, ['extra', new Uint8Array()]])), /inventory/);
    await assert.rejects(collectionBuildId({...metadata,files:[...metadata.files,'../outside']}, files), /inventory/);
});
