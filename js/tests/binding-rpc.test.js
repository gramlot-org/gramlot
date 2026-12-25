// The `dataRpc` data-element (GC-230, 0.2.14): an RpcProvider whose body is the call of a server
// endpoint through `gramlot.rpc`, on the Provider pipeline of `dataFormula`/`dataController`.
import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM, VirtualConsole} from 'jsdom';
import {sourceTarget} from '@genrojs/builders';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {Gramlot, GramlotBuilder, RpcError} from '../src/index.js';
import {mount} from './fixtures/mount.js';
import {answerText} from './helpers/rpc-answer.js';

/**
 * A page whose transport records every request envelope and answers it with `answer(request)`:
 * a value, or a promise of one. `{error}` answers an error outcome.
 */
function page(answer = request => request.params.value ?? null, language = null) {
    const window = new JSDOM('<main></main>', {virtualConsole: new VirtualConsole(), url:language ? 'https://example.test/?lang=' + language : 'about:blank'}).window;
    const document = window.document;
    const requests = [];
    const transport = {
        close() {},
        dispose() {},
        async call(text, signal) {
            const request = fromTytx(text);
            requests.push({...request, signal});
            const outcome = await answer(request);
            const body = outcome?.error ? {error: outcome.error} : {value: outcome};
            return answerText({id: request.id, contentType: request.contentType, ...body});
        },
    };
    const app = new Gramlot({document, sourceLanguage:language ? 'en' : null, pageId: 'p1', element: document.querySelector('main'), transport});
    return {app, window, document, data: app.data, requests, byId: id => document.getElementById(id)};
}

/** Let the pending calls answer. */
function settle(ms = 0) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/** A promise with its resolve function. */
function deferred() {
    let resolve;
    const promise = new Promise(done => { resolve = done; });
    return {promise, resolve};
}

test('a ^ trigger calls the endpoint: data envelope, author params, typed value at result_path', async () => {
    const day = new Date(Date.UTC(2026, 9, 9));
    const {app, data, requests} = page(request => request.params.value === 1 ? 42 : day);
    app.src.builder.root.dataRpc({method: 'echo', result_path: 'r', value: '^v', extra: 'x', timeout: 1000});
    data.setItem('v', 1);
    await settle();
    assert.equal(requests.length, 1);
    const [request] = requests;
    assert.deepEqual([request.pageId, request.contentType, request.name], ['p1', 'data', 'echo']);
    assert.deepEqual(request.params, {value: 1, extra: 'x'});
    assert.equal(data.getItem('r'), 42);
    data.setItem('v', 2);
    await settle();
    assert.ok(data.getItem('r') instanceof Date);
    assert.equal(data.getItem('r').getTime(), day.getTime());
    app.dispose();
});

test('without result_path the value is not written; method is read from Data through a pointer', async () => {
    const {app, data, requests} = page(() => 'done');
    data.setItem('m', 'first');
    app.src.builder.root.dataRpc({method: '=m', value: '^v'});
    data.setItem('v', 1);
    data.setItem('m', 'second');
    data.setItem('v', 2);
    await settle();
    assert.deepEqual(requests.map(request => request.name), ['first', 'second']);
    assert.deepEqual(requests.map(request => request.params), [{value: 1}, {value: 2}]);
    assert.equal(data.getItem('r'), null);
    app.dispose();
});

test('_if false calls nothing; with _else the _else runs as inline code and does not call', async () => {
    const {app, data, requests} = page();
    mount(app, root => {
        root.dataRpc({method: 'echo', result_path: 'a', value: '^v', _if: 'value > 1'});
        root.dataRpc({method: 'echo', result_path: 'b', value: '^v', _if: 'value > 1', _else: 'this.SET("else", value)'});
    });
    data.setItem('v', 1);
    await settle();
    assert.equal(requests.length, 0);
    assert.equal(data.getItem('else'), 1);
    data.setItem('v', 2);
    await settle();
    assert.equal(requests.length, 2);
    assert.deepEqual([data.getItem('a'), data.getItem('b')], [2, 2]);
    app.dispose();
});

test('_delay debounces: the last call wins, the arguments are read when the call starts', async () => {
    const {app, data, requests} = page();
    app.src.builder.root.dataRpc({method: 'echo', result_path: 'r', value: '^v', _delay: 20});
    data.setItem('v', 1);
    data.setItem('v', 2);
    data.setItem('v', 3);
    await settle(60);
    assert.deepEqual(requests.map(request => request.params.value), [3]);
    assert.equal(data.getItem('r'), 3);
    app.dispose();
});

test('_userChanges: only the node level calls', async () => {
    const {app, data, requests} = page();
    app.src.builder.root.dataRpc({method: 'echo', value: '^c.v', _userChanges: true});
    const writer = sourceTarget(app.src.builder.root.dataController({}));
    writer.SET('c.v', 1);
    writer.SET('c', new (data.constructor)({v: 2}));
    await settle();
    assert.deepEqual(requests.map(request => request.params.value), [1]);
    app.dispose();
});

test('one call in flight: a call during the flight discards its answer; one new call reads the current arguments', async () => {
    const answers = [deferred(), deferred(), deferred()];
    let index = 0;
    const {app, data, requests} = page(() => answers[index++].promise);
    data.setItem('w', 'a');
    mount(app, root => root.dataRpc({method: 'echo', result_path: 'r', value: '^v', other: '^w',
        _onResult: 'this.SET("results", [this.GET("results"), `${result}:${_node.label}`].filter(Boolean).join())'}));
    // A search typed "rom" on a slow server: "r" is in flight, "ro" and the change of `w` only mark the node.
    data.setItem('v', 'r');
    data.setItem('v', 'ro');
    data.setItem('v', 'rom');
    data.setItem('w', 'b');
    await settle();
    assert.equal(requests.length, 1);
    assert.deepEqual(requests[0].params, {value: 'r', other: 'a'});
    assert.equal(requests[0].signal.aborted, false);
    answers[0].resolve('first');
    await settle();
    assert.equal(data.getItem('r'), null);
    // The answer of "r" is discarded. The attributes are read again from the current Data; the trigger fields are those of the last call (`w`).
    assert.equal(requests.length, 2);
    assert.deepEqual(requests[1].params, {value: 'rom', other: 'b'});
    answers[1].resolve('second');
    await settle();
    assert.equal(data.getItem('r'), 'second');
    assert.equal(data.getItem('results'), 'second:w');
    assert.equal(requests.length, 2);
    app.dispose();
});

test('_onCalling false makes no call; cancel() in _onCalling ignores the answer in flight and calls at once', async () => {
    const answers = [deferred(), deferred(), deferred()];
    let index = 0;
    const {app, data, requests} = page(() => answers[index++].promise);
    mount(app, root => root.dataRpc({method: 'echo', result_path: 'r', value: '^v',
        _onCalling: 'if (value === 0) return false; if (value === 3) this.requests.inflight.cancel()'}));
    data.setItem('v', 0);
    await settle();
    assert.equal(requests.length, 0);
    data.setItem('v', 1);
    data.setItem('v', 2);
    data.setItem('v', 3);
    await settle();
    assert.deepEqual(requests.map(request => request.params.value), [1, 3]);
    assert.equal(requests[0].signal.aborted, false);
    answers[1].resolve('third');
    await settle();
    assert.equal(data.getItem('r'), 'third');
    answers[0].resolve('first');
    await settle();
    assert.equal(data.getItem('r'), 'third');
    assert.equal(requests.length, 2);
    app.dispose();
});

test('an empty or malformed method, read from Data, rejects the call; a dotted path is sent as it is', async () => {
    const {app, data, requests} = page(() => 'ok');
    data.setItem('m', '');
    const node = sourceTarget(app.src.builder.root.dataRpc({method: '=m', result_path: 'r'}));
    const provider = app.src.binding.bindingFor(node).providers[0];
    for (const method of ['', null, 'a b', 'a..b', '_private', 'a._b']) {
        data.setItem('m', method);
        await assert.rejects(provider.invoke({kind: 'init', change: null}),
            error => error instanceof TypeError && /Method name must match/.test(error.message));
    }
    data.setItem('m', 'orders.total');
    await provider.invoke({kind: 'init', change: null});
    assert.deepEqual(requests.map(request => request.name), ['orders.total']);
    assert.equal(data.getItem('r'), 'ok');
    app.dispose();
});

test('timeout aborts the call and reports a TimeoutError to _onError', async () => {
    const {app, data, requests} = page(() => new Promise(() => {}));
    mount(app, root => root.dataRpc({method: 'slow', result_path: 'r', value: '^v', timeout: 20,
        _onError: 'this.SET("error", error.name)'}));
    data.setItem('v', 1);
    await settle(60);
    assert.equal(requests[0].signal.aborted, true);
    assert.equal(data.getItem('error'), 'TimeoutError');
    assert.equal(data.getItem('r'), null);
    app.dispose();
});

test('_onCalling, _onResult and _onError receive the kwargs, plus result and error', async () => {
    const {app, data} = page(request => request.params.value > 1
        ? {error: {code: 'application_error', name: 'ValueError', message: 'too big'}} : 'ok');
    mount(app, root => root.dataRpc({method: 'echo', result_path: 'r', value: '^v',
        _onCalling: 'this.SET("calling", value)',
        _onResult: 'this.SET("result", [value, result].join())',
        _onError: 'this.SET("error", [value, error.name, error.code, error.remoteName, error.message].join())'}));
    data.setItem('v', 1);
    await settle();
    assert.equal(data.getItem('calling'), 1);
    assert.equal(data.getItem('result'), '1,ok');
    data.setItem('v', 2);
    await settle();
    assert.equal(data.getItem('calling'), 2);
    assert.equal(data.getItem('error'), '2,RpcError,application_error,ValueError,too big');
    assert.equal(data.getItem('r'), 'ok');
    app.dispose();
});

test('an RpcError without _onError rejects the promise invoke returns; the other kinds return undefined', async () => {
    const {app} = page(() => ({error: {code: 'not_authenticated', name: 'NotAuthenticated', message: 'Access refused: guarded'}}));
    const node = sourceTarget(app.src.builder.root.dataRpc({method: 'guarded'}));
    const provider = app.src.binding.bindingFor(node).providers[0];
    assert.equal(provider.kind, 'rpc');
    await assert.rejects(provider.invoke({kind: 'init', change: null}),
        error => error instanceof RpcError && error.code === 'not_authenticated');
    const controller = sourceTarget(app.src.builder.root.dataController({script: null}));
    assert.equal(app.src.binding.bindingFor(controller).providers[0].invoke({kind: 'init', change: null}), undefined);
    app.dispose();
});

test('the close of the node aborts its call and drops the answer', async () => {
    const answer = deferred();
    const {app, data, requests} = page(() => answer.promise);
    const node = sourceTarget(app.src.builder.root.dataRpc({method: 'echo', result_path: 'r', value: '^v'}));
    data.setItem('v', 1);
    await settle();
    node.parentBag.popNode(node.label);
    assert.equal(requests[0].signal.aborted, true);
    answer.resolve('late');
    await settle();
    assert.equal(data.getItem('r'), null);
    app.dispose();
});

test('a dataRpc child of a button runs on click with the author params; with a dataController it is ambiguous', async () => {
    const {app, data, window, byId, requests} = page();
    mount(app, root => root.button('go', {id: 'b'}).dataRpc({method: 'echo', result_path: 'r', value: 'clicked'}));
    assert.equal(byId('b').getAttribute('type'), 'button');
    byId('b').dispatchEvent(new window.MouseEvent('click', {bubbles: true, cancelable: true}));
    await settle();
    assert.deepEqual(requests.map(request => [request.name, request.params]), [['echo', {value: 'clicked'}]]);
    assert.equal(data.getItem('r'), 'clicked');
    app.dispose();
    const other = page();
    assert.throws(() => mount(other.app, root => {
        const button = root.button('go');
        button.dataRpc({method: 'echo'});
        button.dataController({script: '1'});
    }), /several dataController or dataRpc children/);
});

test('#192: a button with a dataRpc child stays disabled until the request returns', async () => {
    let refuse;
    const answers = [deferred(), {promise: new Promise((_resolve, reject) => { refuse = reject; })}];
    let index = 0;
    const {app, data, window, byId, requests} = page(() => answers[index++].promise);
    mount(app, root => root.button('save', {id: 'b'}).dataRpc({method: 'save', result_path: 'r', value: 'v',
        _onError: 'this.SET("failed", error.message)'}));
    const click = () => byId('b').dispatchEvent(new window.MouseEvent('click', {bubbles: true, cancelable: true}));
    click();
    await settle(250);
    // The 200 ms block has ended; the request in flight keeps the button disabled.
    assert.equal(byId('b').disabled, true);
    click();
    assert.equal(requests.length, 1);
    answers[0].resolve('saved');
    await settle();
    assert.equal(data.getItem('r'), 'saved');
    assert.equal(byId('b').disabled, false);
    click();
    await settle();
    assert.equal(requests.length, 2);
    // An error ends the block too.
    refuse(new Error('refused'));
    await settle(250);
    assert.equal(data.getItem('failed'), 'refused');
    assert.equal(byId('b').disabled, false);
    app.dispose();
});

test('#186: _lockScreen locks the page root at once, shows the layer after the delay and gives the focus back', async () => {
    const answer = deferred();
    const {app, document, requests} = page(() => answer.promise);
    mount(app, root => {
        root.input({id: 'field'});
        root.dataRpc({method: 'save', result_path: 'r', value: '^v', _lockScreen: true});
    });
    const main = document.querySelector('main');
    document.getElementById('field').focus();
    app.data.setItem('v', 1);
    await settle();
    assert.equal(requests.length, 1);
    // The block is at once; the layer waits for the default delay of 200 ms.
    assert.equal(main.hasAttribute('inert'), true);
    assert.equal(main.classList.contains('gramlot-locked'), true);
    assert.equal(main.querySelector('.gramlot-lock-layer'), null);
    await settle(220);
    assert.ok(main.querySelector('.gramlot-lock-layer'));
    document.getElementById('field').blur();
    answer.resolve('saved');
    await settle();
    assert.equal(app.data.getItem('r'), 'saved');
    assert.equal(main.hasAttribute('inert'), false);
    assert.equal(main.classList.contains('gramlot-locked'), false);
    assert.equal(main.querySelector('.gramlot-lock-layer'), null);
    assert.equal(document.activeElement, document.getElementById('field'));
    app.dispose();
});

test('#186: _lockScreen with nodeId, delay and message; locks are counted by reason; an error ends the lock', async () => {
    let refuse;
    const answers = {first: deferred(), second: {promise: new Promise((_resolve, reject) => { refuse = reject; })}};
    const {app, document} = page(request => answers[request.name].promise);
    mount(app, root => {
        root.div({id: 'pane', nodeId: 'pane'});
        root.dataRpc({method: 'first', value: '^a', _lockScreen: {nodeId: 'pane', delay: 0, message: 'Saving'}});
        root.dataRpc({method: 'second', value: '^b', _lockScreen: {nodeId: 'pane', delay: 0},
            _onError: 'this.SET("failed", error.message)'});
    });
    const pane = document.getElementById('pane');
    app.data.setItem('a', 1);
    app.data.setItem('b', 1);
    await settle();
    assert.equal(pane.hasAttribute('inert'), true);
    assert.equal(document.querySelector('main').hasAttribute('inert'), false);
    assert.equal(pane.querySelectorAll('.gramlot-lock-layer').length, 1);
    assert.equal(pane.querySelector('.gramlot-waiting-message').textContent, 'Saving');
    answers.first.resolve('ok');
    await settle();
    // The second lock is still on.
    assert.equal(pane.hasAttribute('inert'), true);
    refuse(new Error('refused'));
    await settle();
    assert.equal(app.data.getItem('failed'), 'refused');
    assert.equal(pane.hasAttribute('inert'), false);
    assert.equal(pane.querySelector('.gramlot-lock-layer'), null);
    app.dispose();
});

test('#186: _lockScreen accepts only nodeId, delay and message, and only on dataRpc', async () => {
    const {app} = page();
    const rpc = sourceTarget(app.src.builder.root.dataRpc({method: 'echo', _lockScreen: {node: 'x'}}));
    const provider = app.src.binding.bindingFor(rpc).providers[0];
    await assert.rejects(provider.invoke({kind: 'init', change: null}), /_lockScreen does not accept 'node'/);
    assert.throws(() => mount(app, root => root.dataController({script: '1', _lockScreen: true})),
        /dataController '.*': '_lockScreen' is allowed only on dataRpc/);
    app.dispose();
});

test('authoring: dataRpc builds in JS, rpc callbacks are refused elsewhere', () => {
    const builder = new GramlotBuilder();
    const node = sourceTarget(builder.root.dataRpc({method: 'm', result_path: 'x', timeout: 500}));
    assert.equal(node.nodeTag, 'dataRpc');
    assert.deepEqual([node.getAttr('method'), node.getAttr('result_path'), node.getAttr('timeout')], ['m', 'x', 500]);
    assert.throws(() => builder.root.dataRpc({method: 'm', result_path: 'x?a'}), /dataRpc: 'result_path' does not accept '\?attr'/);
    for (const [name, owners] of [['_onCalling', 'dataRpc, dataRemote and remote'], ['_onResult', 'dataRpc'], ['_onError', 'dataRpc']]) {
        const {app} = page();
        assert.throws(() => mount(app, root => root.dataController({[name]: 'x'})),
            new RegExp(`dataController '.*': '${name}' is allowed only on ${owners}$`));
        app.dispose();
    }
    for (const name of ['_onResult', '_onError']) {
        const {app} = page();
        assert.throws(() => mount(app, root => root.div({remote: 'details', [name]: 'x'})),
            new RegExp(`div '.*': '${name}' is allowed only on dataRpc$`));
        app.dispose();
    }
});

test('RPC confirmation uses arguments before sending and preserves a live title pointer', async () => {
    const {app, data, window, document, requests} = page();
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    data.setItem('heading', 'Confirm');
    app.src.builder.root.dataRpc({method: 'echo', value: '^value', _ask: 'Send {value}?', _ask_title: '^heading'});
    data.setItem('value', 12);
    assert.equal(document.querySelector('dialog p').textContent, 'Send 12?');
    data.setItem('heading', 'Ready');
    assert.equal(document.querySelector('dialog h2').textContent, 'Ready');
    assert.equal(requests.length, 0);
    document.querySelector('dialog form').dispatchEvent(new window.Event('submit', {bubbles: true, cancelable: true}));
    await settle();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].params.value, 12);
    app.dispose();
});

test('replacing a page isolates late results and failures from the next language', async t => {
    for (const late of ['late', {error:{code:'application_error', name:'Error', message:'late'}}]) {
        const response = deferred();
        const first = page(() => response.promise, 'it');
        const node = {method:'echo', result_path:'r', value:'^v', _onError:'this.SET("failed", error.message)'};
        first.app.src.builder.root.dataRpc({...node});
        first.data.setItem('v', 'A');
        await settle();
        assert.equal(first.requests[0].language, 'it');
        first.window.dispatchEvent(new first.window.PageTransitionEvent('pagehide', {persisted:false}));
        assert.equal(first.requests[0].signal.aborted, true);
        const next = page(() => '新', 'zh');
        t.after(() => { next.app.dispose(); next.window.close(); first.window.close(); });
        next.app.src.builder.root.dataRpc({...node});
        next.data.setItem('v', 'B');
        await settle();
        response.resolve(late);
        await settle();
        assert.equal(next.requests[0].language, 'zh');
        assert.equal(next.data.getItem('r'), '新');
        assert.equal(first.data.getItem('r'), null);
        for (const view of [first, next]) {
            assert.equal(view.data.getItem('failed'), null);
            assert.equal(view.document.querySelector('[role=alert]'), null);
            assert.equal(view.app.rpc.remoteRequests.size, 0);
        }
    }
});

test('RPC language is separate from application parameters and literal error data', async t => {
    const {app, requests, window} = page(request => request.params, 'pl');
    t.after(() => { app.dispose(); window.close(); });
    const params = {language:'it', errors:'Price {#}', count:2};
    assert.deepEqual(await app.rpc.call('data', 'echo', params), params);
    assert.equal(requests[0].language, 'pl');
    assert.deepEqual(requests[0].params, params);
});

test('explicit page disposal isolates users even when both choose the same language', async t => {
    const late = deferred();
    const old = page(() => late.promise, 'it');
    const pending = old.app.rpc.call('data', 'orders');
    old.app.dispose();
    await assert.rejects(pending, {name:'AbortError'});
    assert.equal(old.requests[0].signal.aborted, true);
    const next = page(() => 'new user', 'it');
    t.after(() => { next.app.dispose(); next.window.close(); old.window.close(); });
    const result = await next.app.rpc.call('data', 'orders');
    late.resolve('old user');
    await settle();
    assert.equal(result,'new user');
    assert.equal(old.app.rpc.remoteRequests.size,0);
    assert.equal(next.app.rpc.remoteRequests.size,0);
    assert.equal(next.document.querySelector('[role=alert]'),null);
});
