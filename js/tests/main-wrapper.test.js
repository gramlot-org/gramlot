// Optional middleware for the main Source request. Python: tests/test_main_wrapper.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {sourceBagFromTytx} from '@genrojs/builders';
import {toTytx} from '@genrojs/tytx';
import {GramlotServer, Page, GramlotBuilder} from '../src/server/index.js';

class Base extends Page {
    wrapperFrame(root, next) {
        root.h1('before');
        next(root.section({id: 'content'}));
        root.footer('after');
    }
    wrapperOuter(root, next) { return next(root.div({id: 'outer'})); }
    wrapperStop(root, next) { root.p('stopped'); }
    async wrapperWait(root, next) { await next(root); root.footer('done'); }
    wrapperPrivate(root, next) { throw new Error('must not invoke endpoints'); }
    get wrapperTrap() { throw new Error('must not read properties'); }
}

Base.registerEndpoint('wrapperPrivate', {auth: 'admin'});

class Lesson extends Base {
    main(root, {text = 'lesson', ...rest}) {
        assert.deepEqual(rest, {});
        root.p(text);
    }
}

const serverOf = PageClass => new (class extends GramlotServer {
    async resolvePage() { return PageClass; }
    async resolveResources() { return {css: [], js: []}; }
})();

const call = async (server, pageId, name, params = {}) => JSON.parse(await server.call(toTytx(
    {id: 'r1', pageId, contentType: 'source', name, params})));

/** The Source that the server gives for `main` of `PageClass`: depth, tag and value of each node. */
async function mainSource(params = {}, PageClass = Lesson) {
    const server = serverOf(PageClass);
    const opened = await server.openPage('/');
    const answer = await call(server, opened.pageId, 'main', params);
    assert.ok(!('error' in answer), JSON.stringify(answer));
    const rows = (bag, depth = 0) => bag.getNodes().flatMap(node => {
        const inner = node.value instanceof Bag;
        return [[depth, node.label.replace(/_[^_]*$/, ''), inner ? null : node.value], ...(inner ? rows(node.value, depth + 1) : [])];
    });
    return rows(sourceBagFromTytx(answer.value, new GramlotBuilder()));
}

test('wrappers are optional and forward main parameters', async () => {
    assert.deepEqual(await mainSource(), [[0, 'p', 'lesson']]);
    assert.deepEqual(await mainSource({wrapper: 'frame', text: 'inner'}), [
        [0, 'h1', 'before'], [0, 'section', null], [1, 'p', 'inner'], [0, 'footer', 'after']]);
});

test('order, container and short circuit', async () => {
    assert.deepEqual(await mainSource({wrapper: 'outer,frame'}), [
        [0, 'div', null], [1, 'h1', 'before'], [1, 'section', null], [2, 'p', 'lesson'], [1, 'footer', 'after']]);
    assert.deepEqual(await mainSource({wrapper: 'frame,outer'}), [
        [0, 'h1', 'before'], [0, 'section', null], [1, 'div', null], [2, 'p', 'lesson'], [0, 'footer', 'after']]);
    assert.deepEqual(await mainSource({wrapper: 'stop,frame'}), [[0, 'p', 'stopped']]);
});

test('async continuation', async () => {
    class AsyncLesson extends Base {
        async main(root) { await Promise.resolve(); root.p('async'); }
    }
    assert.deepEqual(await mainSource({wrapper: 'wait'}), [[0, 'p', 'lesson'], [0, 'footer', 'done']]);
    assert.deepEqual(await mainSource({wrapper: 'outer,wait'}, AsyncLesson), [
        [0, 'div', null], [1, 'p', 'async'], [1, 'footer', 'done']]);
});

test('only named methods are selectable and not remote sources', async () => {
    const server = serverOf(Lesson);
    const {pageId} = await server.openPage('/');
    assert.equal((await call(server, pageId, 'wrapperFrame')).error.code, 'not_found');
    for (const wrapper of ['stop,missing', 'trap', 'private', 'main', '', 'frame,', 'outer.frame', ' frame', null, ['frame']]) {
        assert.equal((await call(server, pageId, 'main', {wrapper})).error.code, 'not_found');
    }
});
