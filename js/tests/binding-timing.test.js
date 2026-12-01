// Phase S08: provider timers on a virtual clock (node:test mock.timers): `_delay` debounce,
// `_timing` interval with stop and restart, `_onStart` and `_onBuilt` delays (P22), and no
// execution after the node leaves the Source (source plan §4.8).
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {sourceTarget} from '@genrojs/builders';
import {Gramlot, GramlotBuilder} from '../src/index.js';

function page(t) {
    t.mock.timers.enable({apis: ['setTimeout', 'setInterval']});
    const document = new JSDOM('<main></main>').window.document;
    const app = new Gramlot({document, pageId: 'test', element: document.querySelector('main'), transport: false});
    return {app, data: app.data, clock: t.mock.timers};
}

/** Register `methods` as the page companion (the root logic group). */
function companion(app, methods) {
    const Logic = class {};
    for (const [name, method] of Object.entries(methods)) {
        Object.defineProperty(Logic.prototype, name, {value: method, writable: true, configurable: true});
    }
    app.src.logicRegistry.register(Logic, {group: null, resource: '/test_aux.js'});
}

function authored(author) {
    const builder = new GramlotBuilder();
    author(builder.root);
    return builder.source;
}

const counting = calls => (...args) => { calls.push(args.at(-1)); };

test('_delay debounces: the last call wins and the arguments are read when the body runs', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    app.src.builder.root.dataController({func: 'go', a: '^a', b: '=b', _delay: 50});
    data.setItem('a', 1);
    clock.tick(30);
    data.setItem('a', 2);
    clock.tick(30);
    data.setItem('a', 3);
    data.setItem('b', 'late');
    assert.deepEqual(calls, []);
    clock.tick(49);
    assert.deepEqual(calls, []);
    clock.tick(1);
    assert.deepEqual(calls.map(kwargs => [kwargs.a, kwargs.b, kwargs._reason]), [[3, 'late', 'node']]);
    clock.tick(500);
    assert.equal(calls.length, 1);
    app.dispose();
});

test('_delay=1: several writes give one invocation, counted directly', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    app.src.builder.root.dataController({func: 'go', a: '^a', _delay: 1});
    for (let value = 0; value < 5; value++) data.setItem('a', value);
    clock.tick(1);
    assert.equal(calls.length, 1);
    app.dispose();
});

test('_userChanges is evaluated at trigger time, before the _delay', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    data.setItem('c.v', 0);
    app.src.builder.root.dataController({func: 'go', v: '^c.v', _delay: 10, _userChanges: true});
    data.setItem('c.v', 1);
    data.setItem('c.v.deep', 2);
    clock.tick(10);
    assert.deepEqual(calls.map(kwargs => kwargs._reason), ['node']);
    app.dispose();
});

test('_timing: an interval in seconds; null or 0 stops it; a new value restarts it', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {tick: counting(calls)});
    data.setItem('every', 2);
    app.src.builder.root.dataController({func: 'tick', _timing: '^every'});
    clock.tick(1999);
    assert.equal(calls.length, 0);
    clock.tick(1);
    assert.deepEqual(calls.map(kwargs => [kwargs._reason, kwargs._node, kwargs._triggerpars]),
        [['timing', null, {kw: null, trigger_reason: 'timing'}]]);
    clock.tick(4000);
    assert.equal(calls.length, 3);
    data.setItem('every', 0);
    clock.tick(10000);
    assert.equal(calls.length, 3);
    data.setItem('every', 1);
    clock.tick(1000);
    assert.equal(calls.length, 4);
    data.setItem('every', null);
    clock.tick(5000);
    assert.equal(calls.length, 4);
    data.setItem('every', 3);
    clock.tick(1000);
    data.setItem('every', 3); // an equal value emits nothing: no restart
    clock.tick(2000);
    assert.equal(calls.length, 5);
    app.dispose();
});

test('_timing with a literal value, and a rebinding restarts it from the new context', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {tick: counting(calls)});
    data.setItem('one.every', 1);
    data.setItem('two.every', 5);
    data.setItem('sel', 'one');
    app.src.builder.root.dataController({func: 'tick', _timing: 1});
    app.src.builder.root.div({datapath: '^sel'}).dataController({func: 'tick', _timing: '^.every', which: 'context'});
    clock.tick(1000);
    assert.equal(calls.filter(kwargs => kwargs.which).length, 1);
    data.setItem('sel', 'two');
    clock.tick(4999);
    assert.equal(calls.filter(kwargs => kwargs.which).length, 1);
    clock.tick(1);
    assert.equal(calls.filter(kwargs => kwargs.which).length, 2);
    assert.equal(calls.filter(kwargs => !kwargs.which).length, 6);
    data.setItem('sel', null);
    clock.tick(20000);
    assert.equal(calls.filter(kwargs => kwargs.which).length, 2);
    app.dispose();
});

test('no execution after removal: the pending _delay, the _timing and the delayed _onStart of a removed node', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    app.src.startSource(authored(root => {
        const box = root.section();
        box.dataController({func: 'go', a: '^a', _delay: 100});
        box.dataController({func: 'go', _timing: 1});
        box.dataController({func: 'go', _onStart: 500});
    }));
    data.setItem('a', 1);
    const box = app.src.source.getItem('main').getNodes()[0];
    box.parentBag.popNode(box.label);
    clock.tick(10000);
    assert.deepEqual(calls, []);
    app.dispose();
});

test('the same three timers run when the node stays', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    app.src.startSource(authored(root => {
        const box = root.section();
        box.dataController({func: 'go', a: '^a', _delay: 100});
        box.dataController({func: 'go', _timing: 1});
        box.dataController({func: 'go', _onStart: 500});
    }));
    data.setItem('a', 1);
    clock.tick(1000);
    assert.deepEqual(calls.map(kwargs => kwargs._reason).sort(), ['node', 'start', 'timing']);
    app.dispose();
});

test('dispose stops every timer of the page', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    app.src.builder.root.dataController({func: 'go', a: '^a', _delay: 100});
    app.src.builder.root.dataController({func: 'go', _timing: 1});
    data.setItem('a', 1);
    app.dispose();
    clock.tick(10000);
    assert.deepEqual(calls, []);
});

test('P22: _onStart true and 0 run at start with no delay; a number is a delay in ms that leaves _delay alone', t => {
    const {app, data, clock} = page(t);
    const calls = [];
    companion(app, {go: (node, kwargs) => { calls.push([node.getAttr('name'), kwargs._reason]); }});
    app.src.startSource(authored(root => {
        root.dataController({func: 'go', name: 'true', _onStart: true});
        root.dataController({func: 'go', name: 'zero', _onStart: 0});
        root.dataController({func: 'go', name: 'later', _onStart: 200, a: '^a'});
        root.dataController({func: 'go', name: 'off', _onStart: false});
    }));
    assert.deepEqual(calls, [['true', 'start'], ['zero', 'start']]);
    data.setItem('a', 1);
    assert.deepEqual(calls.at(-1), ['later', 'node']);
    clock.tick(199);
    assert.equal(calls.length, 3);
    clock.tick(1);
    assert.deepEqual(calls.at(-1), ['later', 'start']);
    app.dispose();
});

test('P22: a negative or non-finite _onStart is an error at registration', t => {
    for (const value of [-1, Infinity, NaN]) {
        const {app} = page(t);
        assert.throws(() => app.src.startSource(authored(root => root.dataController({func: 'go', _onStart: value}))),
            /dataController '.*': _onStart must be true or a delay in ms not below 0/);
        app.dispose();
        t.mock.timers.reset();
    }
});

test('_onBuilt with a number runs that many ms after the build', t => {
    const {app, clock} = page(t);
    const calls = [];
    companion(app, {go: counting(calls)});
    app.src.startSource(authored(root => root.div().dataController({func: 'go', _onBuilt: 30})));
    assert.deepEqual(calls, []);
    clock.tick(30);
    assert.deepEqual(calls.map(kwargs => kwargs._reason), ['built']);
    app.dispose();
});

test('FIRE_AFTER from a provider body is owned by the provider node and cancelled at its removal', t => {
    const {app, data, clock} = page(t);
    const seen = [];
    companion(app, {
        later(node) { node.FIRE_AFTER('shot', 'v', 50); },
        seen: (node, kwargs) => { seen.push(kwargs.shot); },
    });
    app.src.builder.root.dataController({func: 'seen', shot: '^shot'});
    const node = sourceTarget(app.src.builder.root.dataController({func: 'later', go: '^go'}));
    data.setItem('go', 1);
    clock.tick(50);
    assert.deepEqual(seen, ['v']);
    data.setItem('go', 2);
    node.parentBag.popNode(node.label);
    clock.tick(100);
    assert.deepEqual(seen, ['v']);
    app.dispose();
});

test('FIRE_AFTER cancels the pending fire of the same absolute path, also from another node (legacy pendingCallAfter)', t => {
    const {app, data, clock} = page(t);
    const seen = [];
    companion(app, {seen: (node, kwargs) => { seen.push(kwargs.shot); }});
    app.src.builder.root.dataController({func: 'seen', shot: '^shot'});
    const first = sourceTarget(app.src.builder.root.div());
    const second = sourceTarget(app.src.builder.root.div());
    const cancelFirst = first.FIRE_AFTER('shot', 'a', 50);
    clock.tick(20);
    second.FIRE_AFTER('shot', 'b', 50);
    clock.tick(40);
    assert.deepEqual(seen, [], 'the first fire was replaced, the second is not due');
    clock.tick(10);
    assert.deepEqual(seen, ['b']);
    cancelFirst();
    first.FIRE_AFTER('shot', 'c', 10);
    first.FIRE_AFTER('shot', 'd', 10);
    first.FIRE_AFTER('other', 'x', 10);
    clock.tick(10);
    assert.deepEqual(seen, ['b', 'd'], 'rapid calls on one path give one fire; another path is independent');
    assert.equal(data.getItem('other'), null);
    app.dispose();
});

test('FIRE_AFTER replacement keeps the node-close cancellation and the cancel of the replaced call is harmless', t => {
    const {app, clock} = page(t);
    const seen = [];
    companion(app, {seen: (node, kwargs) => { seen.push(kwargs.shot); }});
    app.src.builder.root.dataController({func: 'seen', shot: '^shot'});
    const node = sourceTarget(app.src.builder.root.div());
    const cancelOld = node.FIRE_AFTER('shot', 'old', 50);
    node.FIRE_AFTER('shot', 'new', 50);
    cancelOld();
    node.parentBag.popNode(node.label);
    clock.tick(100);
    assert.deepEqual(seen, [], 'closing the node cancelled the replacing fire');
    app.dispose();
});

test('watch runs the action at once when the condition is already true', t => {
    const {app} = page(t);
    const node = sourceTarget(app.src.builder.root.div());
    const calls = [];
    node.watch('w', () => true, () => calls.push('action'));
    assert.deepEqual(calls, ['action']);
    app.dispose();
});

test('watch polls every delay (default 200)', t => {
    const {app, clock} = page(t);
    const node = sourceTarget(app.src.builder.root.div());
    let polls = 0;
    node.watch('w', () => { polls += 1; return false; });
    assert.equal(polls, 1);
    clock.tick(199);
    assert.equal(polls, 1);
    clock.tick(1);
    assert.equal(polls, 2);
    node.unwatch('w');
    app.dispose();
});

// Real timers: Node 22 mock timers ignore a clearInterval made inside the interval callback.
test('watch unwatches then runs the action once when the condition becomes true', async t => {
    const {app} = page(t);
    t.mock.timers.reset();
    const node = sourceTarget(app.src.builder.root.div());
    let ready = false;
    let polls = 0;
    const calls = [];
    node.watch('w', () => { polls += 1; return ready; }, () => calls.push('action'), 10);
    await new Promise(resolve => setTimeout(resolve, 35));
    assert.deepEqual(calls, []);
    ready = true;
    await new Promise(resolve => setTimeout(resolve, 25));
    assert.deepEqual(calls, ['action']);
    const seen = polls;
    await new Promise(resolve => setTimeout(resolve, 50));
    assert.equal(polls, seen, 'the watch stopped');
    assert.deepEqual(calls, ['action']);
    app.dispose();
});

test('watch with the same id replaces the first, an explicit delay applies and unwatch stops it', t => {
    const {app, clock} = page(t);
    const node = sourceTarget(app.src.builder.root.div());
    const calls = [];
    node.watch('w', () => false, () => calls.push('first'), 50);
    node.watch('w', () => false, () => calls.push('second'), 30);
    node.unwatch('unknown');
    clock.tick(300);
    assert.deepEqual(calls, []);
    let ready = false;
    node.watch('w', () => ready, () => calls.push('third'), 30);
    ready = true;
    node.unwatch('w');
    clock.tick(300);
    assert.deepEqual(calls, []);
    app.dispose();
});

test('watch without an action runs its condition until unwatch', t => {
    const {app, clock} = page(t);
    const node = sourceTarget(app.src.builder.root.div());
    let polls = 0;
    node.watch('w', () => { polls += 1; return false; }, null, 10);
    clock.tick(50);
    assert.equal(polls, 6);
    node.unwatch('w');
    clock.tick(50);
    assert.equal(polls, 6);
    app.dispose();
});

test('the watches of a node stop when the node closes', t => {
    const {app, clock} = page(t);
    const node = sourceTarget(app.src.builder.root.div());
    let polls = 0;
    node.watch('w', () => { polls += 1; return false; }, null, 10);
    clock.tick(20);
    assert.equal(polls, 3);
    node.parentBag.popNode(node.label);
    clock.tick(100);
    assert.equal(polls, 3);
    app.dispose();
});

test('fireNode runs the provider of the node now with runKwargs over its arguments and trigger kind fireNode', t => {
    const {app, data} = page(t);
    const calls = [];
    companion(app, {go: (node, kwargs) => { calls.push({a: kwargs.a, b: kwargs.b, reason: kwargs._reason}); }});
    data.setItem('a', 1);
    const node = sourceTarget(app.src.builder.root.dataController({func: 'go', a: '^a', b: 'own'}));
    assert.deepEqual(calls, []);
    node.fireNode({b: 'run', extra: 1});
    assert.deepEqual(calls, [{a: 1, b: 'run', reason: 'fireNode'}]);
    node.fireNode();
    assert.deepEqual(calls.at(-1), {a: 1, b: 'own', reason: 'fireNode'});
    app.dispose();
});

test('fireNode of a node without provider is an error and a closed node runs nothing', t => {
    const {app} = page(t);
    const calls = [];
    companion(app, {go: () => { calls.push('go'); }});
    const plain = sourceTarget(app.src.builder.root.div());
    assert.throws(() => plain.fireNode(), /has no provider/);
    const node = sourceTarget(app.src.builder.root.dataController({func: 'go'}));
    node.parentBag.popNode(node.label);
    node.fireNode();
    assert.deepEqual(calls, []);
    app.dispose();
});
