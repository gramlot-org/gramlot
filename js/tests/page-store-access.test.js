import assert from 'node:assert/strict';
import test from 'node:test';
import {Bag} from '@genrojs/bag';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Page, PageStore} from '../src/server/page.js';
import {GramlotServer} from '../src/server/gramlot-server.js';
import {decodeAnswer} from './helpers/rpc-answer.js';

class AreaStore extends PageStore {
    main(root) {
        root.dataSetter({destination_path:'shape',value:new Bag({base:1, height:2})});
        root.dataFormula({result_path:'shape.area',func:'area',base:'^shape.base',height:'=shape.height'});
    }
    area({base, height}) { return base * height; }
}

function areaStore(t) {
    const store = new AreaStore();
    store.start();
    t.after(() => store.close());
    return store;
}

test('nested access mirrors typed changes, attributes, deletions and derived values only while bound', async t => {
    const store = areaStore(t), owner = {}, events = [];
    store.subscribe('observer','shape', wire => events.push(fromTytx(wire)));
    const detached = await store.access(owner, 'shape', async shape => {
        assert.ok(shape instanceof Bag);
        assert.notEqual(shape, store.data.getItem('shape'));
        shape.setItem('base', 3);
        assert.equal(shape.getItem('area'), 6);
        assert.deepEqual(events.slice(1).map(m => [m.path, m.value]), [['base',3], ['area',6]]);
        await store.access(owner, undefined, root => {
            root.setItem('shape.extra.x', 4);
            assert.equal(shape.getItem('extra.x'), 4);
            shape.getNode('extra.x').setAttr({unit:'m'});
            assert.deepEqual(root.getNode('shape.extra.x').attr, {unit:'m'});
            shape.popNode('extra.x');
            assert.equal(root.getNode('shape.extra.x'), null);
        });
        return shape;
    });
    detached.setItem('base', 10);
    assert.equal(store.data.getItem('shape.base'), 3);
    store.data.setItem('shape.height', 5);
    assert.equal(detached.getItem('height'), 2);
});

test('one atomic replacement and no echo for either root or branch', async t => {
    const store = areaStore(t), owner = {}, events = [];
    store.subscribe('observer','nested.branch', wire => events.push(fromTytx(wire)));
    await store.access(owner, 'nested.branch', branch => store.access(owner, undefined, root => {
        assert.equal(root.getNode('nested'), null);
        branch.replace(new Bag({x:5}));
        assert.equal(root.getItem('nested.branch.x'), 5);
        const replacement = new Bag();
        replacement.setItem('nested.branch.x', 9);
        root.replace(replacement);
        assert.equal(branch.getItem('x'), 9);
        root.popNode('nested');
        assert.equal(branch.getNode('x'), null);
        assert.equal(events.length, 4);
    }));
});

test('a suspended callback excludes another request and incoming binder changes, errors release the store', async t => {
    const store = areaStore(t), order = [];
    store.subscribe('ws','shape', () => {});
    const {promise, resolve} = Promise.withResolvers();
    const first = store.access({}, 'shape', async shape => {
        shape.setItem('base', 4);
        await promise;
        assert.equal(shape.getItem('base'), 4);
        order.push('first');
        throw new Error('boom');
    });
    const change = store.change('ws', {evt:'upd_value', path:'base', value:9, attr:{}});
    const second = store.access({}, 'other', () => {
        assert.equal(store.data.getItem('shape.area'), 18);
        order.push('second');
    });
    assert.deepEqual(order, []);
    assert.equal(store.data.getItem('shape.base'), 4);
    resolve();
    await Promise.all([assert.rejects(first, /boom/), change, second]);
    assert.deepEqual(order, ['first','second']);
    await assert.rejects(store.access({}, 'shape.base', () => {}), /Bag branch/);
    await store.access({}, 'shape', shape => assert.equal(shape.getItem('base'), 9));
});

test('closing a store rejects queued access', async t => {
    const store = areaStore(t);
    const {promise, resolve} = Promise.withResolvers();
    const first = store.access({}, undefined, () => promise);
    const second = store.access({}, undefined, () => assert.fail('closed store acquired'));
    store.close();
    resolve();
    await Promise.all([first, assert.rejects(second, /closed/)]);
});

// An access callback that awaits holds the target store. Shared-path operations queue.
function holdStore(store) {
    const {promise, resolve} = Promise.withResolvers();
    return {held:store.access({}, undefined, () => promise), release:resolve};
}

function noUnhandledRejections(t) {
    const rejections = [];
    const collect = error => rejections.push(error);
    process.on('unhandledRejection', collect);
    t.after(() => process.off('unhandledRejection', collect));
    return async () => {
        await new Promise(done => setTimeout(done, 10));
        assert.deepEqual(rejections, []);
    };
}

test('a write to a held shared path reaches the target and the page mirror after release', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    page.bindPath('view', target, 'shape', {authorize:() => true, writable:true});
    page.subscribe('client', 'view', () => {});
    const {held, release} = holdStore(target);
    const written = page.change('client', {path:'base', evt:'upd_value', value:5, attr:{}});
    assert.ok(written instanceof Promise);
    assert.equal(target.data.getItem('shape.base'), 1);
    release();
    await Promise.all([held, written]);
    assert.equal(target.data.getItem('shape.base'), 5);
    assert.equal(page.data.getItem('view.base'), 5);
    assert.equal(page.data.getItem('view.area'), 10);
    await settled();
});

test('a write to a held shared path gives its error to the caller', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    page.bindPath('view', target, 'shape', {authorize:() => true, writable:true});
    page.subscribe('client', 'view', () => {});
    const {held, release} = holdStore(target);
    const written = page.change('client', {path:'base', evt:'upd_value', value:5, attr:{}});
    target.close();
    release();
    await held;
    await assert.rejects(written, /closed/);
    await settled();
});

test('an access write to a held shared path resolves after the target applies it', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    page.bindPath('view', target, 'shape', {authorize:() => true, writable:true});
    const {held, release} = holdStore(target);
    let done = false;
    const accessed = page.access({}, 'view', bag => { bag.setItem('base', 5); }).then(() => { done = true; });
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(done, false);
    assert.equal(target.data.getItem('shape.base'), 1);
    release();
    await Promise.all([held, accessed]);
    assert.equal(target.data.getItem('shape.base'), 5);
    await settled();
});

test('an access write to a held shared path gives its error to the caller when the target closes', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    page.bindPath('view', target, 'shape', {authorize:() => true, writable:true});
    const {held, release} = holdStore(target);
    const accessed = page.access({}, 'view', bag => { bag.setItem('base', 5); });
    target.close();
    release();
    await held;
    await assert.rejects(accessed, /closed/);
    await settled();
});

test('an access whose callback fails ends after its writes to a held shared path', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    page.bindPath('view', target, 'shape', {authorize:() => true, writable:true});
    const {held, release} = holdStore(target);
    let ended = false;
    const accessed = page.access({}, 'view', bag => {
        bag.setItem('base', 5);
        throw new Error('callback failed');
    }).finally(() => { ended = true; });
    accessed.catch(() => {});
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(ended, false);
    release();
    await held;
    await assert.rejects(accessed, /callback failed/);
    // The write is applied before the access ends, never after.
    assert.equal(target.data.getItem('shape.base'), 5);
    await settled();
});

/** A page with `count` writable bindings `v0`, `v1`, ... to held targets, for the rules of queued access writes. */
function heldBindings(t, count) {
    const page = areaStore(t);
    const targets = Array.from({length:count}, (_, index) => {
        const target = areaStore(t);
        page.bindPath('v' + index, target, 'shape', {authorize:() => true, writable:true});
        return {target, ...holdStore(target)};
    });
    return {page, targets};
}

const tick = () => new Promise(resolve => setImmediate(resolve));

for (const failed of [0, 1, 2]) {
    test(`an access ends after all its queued writes when write ${failed} of 3 fails`, async t => {
        const settled = noUnhandledRejections(t);
        const {page, targets} = heldBindings(t, 3);
        let ended = false;
        const accessed = page.access({}, undefined, bag => {
            targets.forEach((_, index) => bag.setItem(`v${index}.base`, 10 + index));
        }).finally(() => { ended = true; });
        accessed.catch(() => {});
        // The failed write settles first; the access waits for the others.
        targets[failed].target.close();
        targets[failed].release();
        await targets[failed].held;
        await tick();
        assert.equal(ended, false);
        const others = targets.filter((_, index) => index !== failed);
        for (const other of others) {
            assert.equal(ended, false);
            assert.equal(other.target.data.getItem('shape.base'), 1);
            other.release();
            await other.held;
            await tick();
        }
        await assert.rejects(accessed, /closed/);
        targets.forEach(({target}, index) => {
            if (index !== failed) assert.equal(target.data.getItem('shape.base'), 10 + index);
        });
        await settled();
    });
}

test('an access with failed first and last writes ends only after the middle write', async t => {
    const settled = noUnhandledRejections(t);
    const {page, targets} = heldBindings(t, 3);
    let ended = false;
    const accessed = page.access({}, undefined, bag => {
        targets.forEach((_, index) => bag.setItem(`v${index}.base`, 10 + index));
    }).finally(() => { ended = true; });
    accessed.catch(() => {});
    for (const index of [2, 0]) {
        targets[index].target.close();
        targets[index].release();
        await targets[index].held;
    }
    await tick();
    assert.equal(ended, false);
    targets[1].release();
    await targets[1].held;
    await assert.rejects(accessed, /closed/);
    assert.equal(targets[1].target.data.getItem('shape.base'), 11);
    await settled();
});

test('an access gives the callback error before a write error and ends after all its writes', async t => {
    const settled = noUnhandledRejections(t);
    const {page, targets} = heldBindings(t, 3);
    let ended = false;
    const accessed = page.access({}, undefined, bag => {
        targets.forEach((_, index) => bag.setItem(`v${index}.base`, 10 + index));
        throw new Error('callback failed');
    }).finally(() => { ended = true; });
    accessed.catch(() => {});
    targets[0].target.close();
    for (const {release, held} of targets) {
        assert.equal(ended, false);
        release();
        await held;
        await tick();
    }
    await assert.rejects(accessed, /callback failed/);
    assert.deepEqual([1, 2].map(index => targets[index].target.data.getItem('shape.base')), [11, 12]);
    await settled();
});

test('a failed shared write does not end the access before another queued write settles', async t => {
    const settled = noUnhandledRejections(t);
    const {page, targets:[left, right]} = heldBindings(t, 2);
    let ended = false;
    const accessed = page.access({}, undefined, bag => {
        bag.setItem('v0.base', 55);
        bag.setItem('v1.base', 77);
    }).finally(() => { ended = true; });
    const rejected = assert.rejects(accessed, /closed/);
    left.target.close();
    left.release();
    await left.held;
    await tick();
    const endedBeforeRelease = ended;
    assert.equal(right.target.data.getItem('shape.base'), 1);
    right.release();
    await Promise.all([right.held, rejected]);
    assert.equal(right.target.data.getItem('shape.base'), 77);
    assert.equal(endedBeforeRelease, false, 'access ended before the right write');
    await settled();
});

test('binding a held target gives the identifier after release, or the error and no binding', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    const first = holdStore(target);
    const bound = page.bindPath('view', target, 'shape', {authorize:() => true});
    assert.ok(bound instanceof Promise);
    first.release();
    await first.held;
    assert.match(await bound, /^bound_/);
    assert.equal(page.data.getItem('view.base'), 1);

    const closing = areaStore(t), other = areaStore(t);
    const second = holdStore(closing);
    const failed = other.bindPath('view', closing, 'shape', {authorize:() => true});
    closing.close();
    second.release();
    await second.held;
    await assert.rejects(failed, /closed/);
    assert.equal(other.isPathBound('view'), false);
    await settled();
});

test('unbinding from a held target completes when the target closes', async t => {
    const settled = noUnhandledRejections(t);
    const target = areaStore(t), page = areaStore(t);
    page.bindPath('view', target, 'shape', {authorize:() => true});
    const {held, release} = holdStore(target);
    const unbound = page.unbindPath('view');
    assert.ok(unbound instanceof Promise);
    assert.equal(page.data.getNode('view'), null);
    target.close();
    release();
    await held;
    await unbound;
    await settled();
});

test('a plain HTTP page can access its own store or another owned page', async t => {
    class Plain extends Page {
        main(root) {}
        increment({target}) {
            return this.pageStore(bag => {
                const n = (bag.getItem('n') ?? 0) + 1;
                bag.setItem('n', n);
                return n;
            }, {pageId:target, path:'counter'});
        }
    }
    Plain.registerEndpoint('increment');
    const server = new (class extends GramlotServer {
        async resolvePage() { return Plain; }
        async resolveResources() { return {css:[], js:[]}; }
    })();
    t.after(() => server.closeAll());
    const open = async owner => (await server.openPage('/', {owner, websocketUrl:null})).pageId;
    const call = async (owner, pageId, params = {}) => decodeAnswer(await server.call(toTytx(
        {id:'r', pageId, contentType:'data', name:'increment', params}), {owner}));
    const alice = await open('a'), other = await open('a'), bob = await open('b');
    assert.equal((await call('a', alice, {target:other})).value, 1);
    assert.equal((await call('a', other)).value, 2);
    assert.equal((await call('a', alice, {target:bob})).error.code, 'page_expired');
    const anonymous = await open(null);
    assert.equal((await call(null, anonymous)).value, 1);
    assert.equal((await call(null, anonymous, {target:await open(null)})).error.code, 'page_expired');
});
