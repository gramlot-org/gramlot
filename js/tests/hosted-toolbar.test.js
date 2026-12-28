// The protocol of the hosted toolbar between two pages. The pages have a small Data, router and family connection,
// so the test needs no package. `hosted-toolbar-frames.test.js` runs the same feature on two Gramlot pages.
import test from 'node:test';
import assert from 'node:assert/strict';
import {HostedToolbar} from '../src/hosted-toolbar.js';

const ORIGIN = 'https://studio.test';

/** One page with the members that HostedToolbar uses. `sent` has each message that the page sent. */
class PageFixture {
    values = new Map();
    listeners = [];
    calls = [];
    sent = [];
    connections = [];
    origin = ORIGIN;
    app;

    constructor(logic = {}) {
        const page = this;
        const router = {register({path, recipient}) {
            const entry = {path, recipient};
            page.listeners.push(entry);
            return {close() { page.listeners.splice(page.listeners.indexOf(entry), 1); }};
        }};
        this.app = {
            state: 'started',
            data: {
                getItem: path => this.values.get(path),
                setItem: (path, value, attr, position, updattr, removeNull, reason = null) => this.write(path, value, reason),
            },
            dom: {getDomNode: node => node.frame},
            src: {binding: {
                router,
                bindingFor: node => ({track: release => node.releases.push(release)}),
                logicRegistry: {resolve: name => ({group: null, method: logic[name] ?? ((node, params) => page.calls.push([name, params]))})},
            }},
        };
        this.toolbar = new HostedToolbar(this.app, this);
    }

    write(path, value, reason = null) {
        this.values.set(path, value);
        for (const {path: watched, recipient} of [...this.listeners]) if (watched === path) recipient.receive({reason});
    }
    read(path) { return this.values.get(path); }
    /** A Source node with the datapath `datapath`. `close` ends its life. */
    node(datapath) {
        const releases = [];
        return {releases, absDatapath: path => path === '.' ? datapath : path.startsWith('.') ? datapath + path : path,
            close() { for (const release of releases.splice(0)) release(); }};
    }

    // The part of FrameMessages that HostedToolbar uses.
    registerChannel(name) { this.channel = name; }
    isConnected(window) { return this.connections.some(peer => peer.window === window); }
    frameElement(id) { return this.connections.find(peer => peer.node?.frame.id === id)?.node.frame ?? null; }
    send(window, channel, message) {
        assert.equal(channel, this.channel);
        assert.ok(this.isConnected(window));
        this.sent.push(message);
        window.queue.push(structuredClone(message));
    }
    connect(peer) { this.connections.push(peer); this.toolbar.changed(peer); }
    disconnect(peer) { this.connections.splice(this.connections.indexOf(peer), 1); this.toolbar.disconnected(peer); }
}

const COMMANDS = {save: {action: 'editor.save', enabled: '.canSave'}, run: {action: 'editor.run'}, secret: {action: 'editor.secret'}};

/** A host page and a child page in its iframe `app`. `deliver` runs the messages in their order. */
function family({logic, peer = {}} = {}) {
    const host = new PageFixture(), child = new PageFixture(logic);
    child.write('editor.canSave', true);
    child.write('editor.wrap', true);
    child.write('editor.size', 12);
    const toChild = {kind: 'iframe', parent: false, origin: ORIGIN, ready: true, known: true, channels: {hostedToolbar: true},
        node: {frame: {id: 'app'}}, window: {queue: []}, ...peer};
    const toHost = {kind: 'iframe', parent: true, origin: ORIGIN, ready: true, known: true, channels: {hostedToolbar: true},
        window: {queue: []}};
    const deliver = () => {
        while (toChild.window.queue.length || toHost.window.queue.length) {
            for (const message of toChild.window.queue.splice(0)) child.toolbar.receive(toHost, message);
            for (const message of toHost.window.queue.splice(0)) host.toolbar.receive(toChild, message);
        }
    };
    const connect = () => { child.connect(toHost); host.connect(toChild); deliver(); };
    const hostNode = host.node('studio'), childNode = child.node('editor');
    const declareHost = (options = {}) => host.toolbar.host(hostNode, {iframe: 'app', path: '.editor',
        commands: 'save, run, print', states: 'dirty', preferences: 'wrap,size', ...options});
    const declareChild = (options = {}) => child.toolbar.offer(childNode, {accepted_path: '.hosted', commands: COMMANDS,
        states: {dirty: '.dirty', internal: '.internal'}, preferences: {wrap: '.wrap', size: '.size', theme: '.theme'}, ...options});
    const activate = command => host.toolbar.activate(host.node('studio.editor'), command);
    return {host, child, toChild, toHost, deliver, connect, hostNode, childNode, declareHost, declareChild, activate};
}
function accepted(options) {
    const f = family(options);
    f.declareHost();
    f.declareChild();
    f.connect();
    return f;
}
function assertReset(host) {
    assert.equal(host.read('studio.editor.accepted'), false);
    for (const id of ['save', 'run', 'print']) {
        assert.equal(host.read(`studio.editor.commands.${id}.hidden`), true);
        assert.equal(host.read(`studio.editor.commands.${id}.disabled`), true);
    }
    assert.equal(host.read('studio.editor.states.dirty'), false);
    assert.equal(host.read('studio.editor.preferences.wrap'), null);
    assert.equal(host.read('studio.editor.preferences.size'), null);
}

test('the child hides its bar only after the acceptance; the host writes only the listed IDs', () => {
    const f = family();
    f.declareHost();
    f.declareChild();
    assertReset(f.host);
    assert.equal(f.child.read('editor.hosted'), false);
    f.child.connect(f.toHost);
    f.host.connect(f.toChild);
    assert.equal(f.child.read('editor.hosted'), false);
    f.deliver();
    assert.equal(f.child.read('editor.hosted'), true);
    const read = path => f.host.read(`studio.editor.${path}`);
    assert.equal(read('accepted'), true);
    assert.deepEqual([read('commands.save.hidden'), read('commands.save.disabled')], [false, false]);
    // The page does not offer `print`.
    assert.deepEqual([read('commands.print.hidden'), read('commands.print.disabled')], [true, true]);
    assert.deepEqual([read('preferences.wrap'), read('preferences.size')], [true, 12]);
    assert.ok([...f.host.values.keys()].every(path => !/secret|internal|theme/.test(path)));
    // No Data path and no action of the child crosses the frame.
    assert.ok(!JSON.stringify(f.child.sent).includes('editor.'));
});

test('the order of the two declarations and of the connection does not matter', () => {
    for (const order of [['connect', 'declareHost', 'declareChild'], ['connect', 'declareChild', 'declareHost'],
        ['declareChild', 'connect', 'declareHost'], ['declareHost', 'connect', 'declareChild']]) {
        const f = family();
        for (const step of order) { f[step](); f.deliver(); }
        assert.equal(f.child.read('editor.hosted'), true, order.join());
        assert.equal(f.host.read('studio.editor.accepted'), true, order.join());
        assert.equal(f.host.sent.filter(message => message.op === 'request').length, 1);
        assert.equal(f.host.sent.filter(message => message.op === 'accept').length, 1);
    }
});

test('a page with no host sends nothing and keeps its bar', () => {
    const f = family();
    f.declareChild();
    f.connect();
    f.child.write('editor.dirty', true);
    assert.deepEqual([f.child.sent, f.host.sent], [[], []]);
    assert.equal(f.child.read('editor.hosted'), false);
});

test('one activation runs the action of the child once', () => {
    const f = accepted();
    f.activate('save');
    f.deliver();
    assert.deepEqual(f.child.calls, [['editor.save', {command: 'save'}]]);
    // The child disables the command while the click is in flight.
    f.activate('save');
    f.child.write('editor.canSave', false);
    f.deliver();
    assert.equal(f.child.calls.length, 1);
    assert.equal(f.host.read('studio.editor.commands.save.disabled'), true);
    assert.throws(() => f.activate('secret'), /does not accept/);
    assert.throws(() => f.host.toolbar.activate(f.host.node('studio.other'), 'save'), /No hosted toolbar/);
    // A listed ID that the page does not offer runs nothing.
    f.activate('print');
    assert.throws(() => f.deliver(), /does not offer/);
    assert.equal(f.child.calls.length, 1);
});

test('states go to the host and preferences go both ways', () => {
    const f = accepted();
    f.child.write('editor.dirty', true);
    f.child.write('editor.size', 14);
    f.deliver();
    assert.equal(f.host.read('studio.editor.states.dirty'), true);
    assert.equal(f.host.read('studio.editor.preferences.size'), 14);
    const before = f.host.sent.length;
    f.host.write('studio.editor.preferences.wrap', false);
    f.deliver();
    assert.equal(f.child.read('editor.wrap'), false);
    // One write gives one message; the answer of the child gives none.
    assert.equal(f.host.sent.length, before + 1);
    assert.throws(() => f.host.write('studio.editor.preferences.size', {code: 1}), /scalar/);
    assert.throws(() => f.child.write('editor.size', new Date()), /scalar/);
    f.child.write('editor.size', 14);
    assert.throws(() => f.child.write('editor.dirty', 'yes'), /boolean/);
});

test('an offer that crosses a host write does not restore the old preference', () => {
    const f = accepted();
    f.child.write('editor.dirty', true);
    f.host.write('studio.editor.preferences.size', 20);
    f.host.write('studio.editor.preferences.size', 21);
    // The host reads the old offer first.
    for (const message of f.toHost.window.queue.splice(0)) f.host.toolbar.receive(f.toChild, message);
    assert.equal(f.host.read('studio.editor.states.dirty'), true);
    assert.equal(f.host.read('studio.editor.preferences.size'), 21);
    f.deliver();
    assert.equal(f.child.read('editor.size'), 21);
    assert.equal(f.host.read('studio.editor.preferences.size'), 21);
    // The two pages write at the same time: they end with one value.
    f.host.write('studio.editor.preferences.size', 30);
    f.child.write('editor.size', 31);
    f.deliver();
    assert.equal(f.host.read('studio.editor.preferences.size'), f.child.read('editor.size'));
});

test('the loss of the child resets the host; a reload starts a new acceptance', () => {
    const f = accepted();
    f.host.disconnect(f.toChild);
    assertReset(f.host);
    assert.throws(() => f.activate('save'), /not connected/);
    const reloaded = {...f.toChild, window: f.toChild.window};
    const next = new PageFixture();
    next.toolbar.offer(next.node('next'), {accepted_path: '.hosted', commands: {run: {action: 'next.run'}}});
    next.connect(f.toHost);
    f.host.connect(reloaded);
    for (const message of reloaded.window.queue.splice(0)) next.toolbar.receive(f.toHost, message);
    for (const message of f.toHost.window.queue.splice(0)) f.host.toolbar.receive(reloaded, message);
    for (const message of reloaded.window.queue.splice(0)) next.toolbar.receive(f.toHost, message);
    assert.equal(next.read('next.hosted'), true);
    assert.equal(f.host.read('studio.editor.commands.run.disabled'), false);
    assert.equal(f.host.read('studio.editor.commands.save.hidden'), true);
});

test('the loss of the host shows the bar of the child again', () => {
    const lost = accepted();
    lost.child.disconnect(lost.toHost);
    assert.equal(lost.child.read('editor.hosted'), false);

    const f = accepted();
    f.hostNode.close();
    assertReset(f.host);
    f.deliver();
    assert.equal(f.child.read('editor.hosted'), false);
    assert.equal(f.host.listeners.length, 0);
    f.host.toolbar.host(f.hostNode, {iframe: 'app', path: '.editor', commands: 'run'});
    // The connection is the same: the new declaration asks again.
    f.deliver();
    assert.equal(f.child.read('editor.hosted'), true);
});

test('the end of the offer resets the host; a new offer is accepted again', () => {
    const f = accepted();
    f.childNode.close();
    f.deliver();
    assertReset(f.host);
    assert.equal(f.child.read('editor.hosted'), false);
    assert.equal(f.child.listeners.length, 0);
    f.declareChild();
    f.deliver();
    assert.equal(f.child.read('editor.hosted'), true);
    assert.equal(f.host.read('studio.editor.accepted'), true);
});

test('a disposed page writes and sends nothing', () => {
    const f = accepted();
    const sent = f.child.sent.length;
    f.child.app.state = 'disposed';
    f.childNode.close();
    assert.equal(f.child.sent.length, sent);
    f.host.app.state = 'disposed';
    f.host.disconnect(f.toChild);
    assert.equal(f.host.read('studio.editor.accepted'), true);
});

test('another iframe, a popup, another origin and an opaque origin are not hosted', () => {
    for (const peer of [{node: {frame: {id: 'other'}}}, {kind: 'popup', node: undefined}, {origin: 'https://other.test'}, {origin: 'null'}]) {
        const f = accepted({peer});
        assert.deepEqual(f.host.sent, []);
        assertReset(f.host);
    }
    const f = accepted();
    const offer = {op: 'offer', sequence: 0, commands: {save: true}, states: {}, preferences: {}};
    assert.throws(() => f.host.toolbar.receive({...f.toChild, origin: 'https://other.test'}, offer), /same origin/);
    assert.throws(() => f.child.toolbar.receive({...f.toHost, origin: 'null'}, {op: 'request'}), /same origin/);
    // Another connection does not answer for the declared page.
    f.host.toolbar.receive({...f.toChild, node: {frame: {id: 'other'}}}, {...offer, commands: {}});
    assert.equal(f.host.read('studio.editor.commands.save.disabled'), false);
});

test('invalid messages and declarations are errors', () => {
    const f = accepted();
    const offer = {op: 'offer', sequence: 0, commands: {}, states: {}, preferences: {}};
    for (const change of [{commands: {save: 'yes'}}, {commands: ['save']}, {commands: {'a.b': true}}, {states: {dirty: 1}},
        {preferences: {size: {}}}, {preferences: {size: Infinity}}, {sequence: 'x'}, {op: 'accept'}]) {
        assert.throws(() => f.host.toolbar.receive(f.toChild, {...offer, ...change}), Error, JSON.stringify(change));
    }
    assert.throws(() => f.child.toolbar.receive(f.toHost, {op: 'preference', id: 'editor.size', value: 1, sequence: 1}), /does not offer/);
    assert.throws(() => f.child.toolbar.receive(f.toHost, {op: 'eval'}), /Unknown/);
    assert.throws(() => f.declareChild(), /one hosted toolbar offer/);
    assert.throws(() => f.declareHost({path: '.second'}), /own iframe/);
    assert.throws(() => f.declareHost({iframe: 'second'}), /own iframe/);
    for (const commands of ['save,', 'a.b', '1a', ['save']]) assert.throws(() => family().declareHost({commands}), TypeError);
    for (const commands of [{save: 'editor.save'}, {save: {action: 'alert(1)'}}, {save: {action: 'x', enabled: '^.a'}}, {'a.b': {action: 'x'}}]) {
        assert.throws(() => family().declareChild({commands}), TypeError);
    }
    assert.throws(() => family().declareChild({accepted_path: undefined}), TypeError);
});
