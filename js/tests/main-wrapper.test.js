// `mainWrapper`: a base class acts around the `main` of its subclasses. Python: tests/test_main_wrapper.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {sourceBagFromTytx} from '@genrojs/builders';
import {toTytx} from '@genrojs/tytx';
import {GramlotServer, Page, GramlotBuilder} from '../src/server/index.js';

class Plain extends Page {
    main(root) { root.p('plain'); }
}

class Base extends Page {
    mainWrapper(root) {
        root.h1('before');
        this.main(root.section({id: 'content'}));
        root.footer('after');
    }
}

class Lesson extends Base {
    main(root) { root.p('lesson'); }
}

class Outer extends Base {
    mainWrapper(root) { super.mainWrapper(root.div({id: 'outer'})); }
}

class Nested extends Outer {
    main(root) { root.p('nested'); }
}

const serverOf = PageClass => new (class extends GramlotServer {
    async resolvePage() { return PageClass; }
    async resolveResources() { return {css: [], js: []}; }
})();

const call = async (server, pageId, name) => JSON.parse(await server.call(toTytx(
    {id: 'r1', pageId, contentType: 'source', name, params: {}})));

/** The Source that the server gives for `main` of `PageClass`: depth, tag and value of each node. */
async function mainSource(PageClass) {
    const server = serverOf(PageClass);
    const opened = await server.openPage('/');
    const answer = await call(server, opened.pageId, 'main');
    assert.ok(!('error' in answer), JSON.stringify(answer));
    const rows = (bag, depth = 0) => bag.getNodes().flatMap(node => {
        const inner = node.value instanceof Bag;
        return [[depth, node.label.replace(/_[^_]*$/, ''), inner ? null : node.value], ...(inner ? rows(node.value, depth + 1) : [])];
    });
    return rows(sourceBagFromTytx(answer.value, new GramlotBuilder()));
}

test('a page with no mainWrapper gets its main', async () => {
    assert.equal(Plain.prototype.mainWrapper, null);
    assert.deepEqual(await mainSource(Plain), [[0, 'p', 'plain']]);
});

test('the server calls mainWrapper and mainWrapper calls main', async () => {
    assert.deepEqual(await mainSource(Lesson), [[0, 'h1', 'before'], [0, 'section', null], [1, 'p', 'lesson'], [0, 'footer', 'after']]);
});

test('a base class above another calls super', async () => {
    assert.deepEqual(await mainSource(Nested), [[0, 'div', null], [1, 'h1', 'before'], [1, 'section', null], [2, 'p', 'nested'],
        [1, 'footer', 'after']]);
});

test('mainWrapper is not a Source method of the browser', async () => {
    const server = serverOf(Lesson);
    const opened = await server.openPage('/');
    assert.equal((await call(server, opened.pageId, 'mainWrapper')).error.code, 'not_found');
});
