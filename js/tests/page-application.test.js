// The page reaches the application that serves it: `application` and `storage`. Python: tests/test_page_application.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {toTytx} from '@genrojs/tytx';
import {GramlotServer, Page} from '../src/server/index.js';
import {decodeAnswer} from './helpers/rpc-answer.js';

class Storage {
    node(path) { return `node of ${path}`; }
}

class Application {
    storage = new Storage();
}

const APPLICATION = new Application();

class StoragePage extends Page {
    main(root) { root.div('ok'); }
    read({path}) { return this.storage.node(path); }
    sameApplication() { return this.application === APPLICATION; }
}
StoragePage.registerEndpoint('read');
StoragePage.registerEndpoint('sameApplication');

class MemoryServer extends GramlotServer {
    async resolvePage() { return StoragePage; }
    async resolveResources() { return {css: [], js: []}; }
}

const call = async (server, pageId, name, params = {}) => decodeAnswer(await server.call(toTytx(
    {id: 'r1', pageId, contentType: 'data', name, params})));

test('the server gives its application to the page', async () => {
    const server = new MemoryServer();
    server.application = APPLICATION;
    const opened = await server.openPage('/');
    assert.equal((await call(server, opened.pageId, 'sameApplication')).value, true);
    assert.equal((await call(server, opened.pageId, 'read', {path: 'lessons:a.txt'})).value, 'node of lessons:a.txt');
});

test('the server keeps a weak reference to its application', () => {
    const server = new MemoryServer();
    const application = new Application();
    server.application = application;
    assert.equal(server.application, application);
    assert.ok(server._application instanceof WeakRef);
    server.application = null;
    assert.equal(server.application, null);
});

test('storage without an application is an error', async () => {
    const server = new MemoryServer();
    const opened = await server.openPage('/');
    const response = await call(server, opened.pageId, 'read', {path: 'lessons:a.txt'});
    assert.equal(response.error.message, 'This page host does not provide an application');
});

test('a page outside a server has no application', () => {
    assert.equal(new StoragePage().application, null);
});
