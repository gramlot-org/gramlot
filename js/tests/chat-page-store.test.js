import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {fromTytx} from '@genrojs/tytx';
import {ChatPane, ChatPageStore} from '../src/server/chat.js';
import {GramlotBuilder} from '../src/index.js';
import layout from '../src/components/layout.js';
import chat from '../src/components/chat.js';

function* walk(bag) {
    for (const node of bag.getNodes()) {
        yield node;
        if (node.value instanceof Bag) yield* walk(node.value);
    }
}

function pane(options = {}) {
    const builder = new GramlotBuilder(null, {collections:[layout, chat]});
    const ui = new ChatPane(builder.root, {datapath:'chat', ...options});
    return {builder, ui, nodes:[...walk(builder.source)]};
}

function request(store, id, text, action = 'send', attachments = new Bag(), model = null) {
    return new Promise(resolve => {
        const binderId = crypto.randomUUID();
        store.subscribe(binderId, 'chats.main.response', wire => {
            const response = fromTytx(wire).value;
            if (response?.getItem('id') === id) {
                store.unsubscribe(binderId);
                resolve(response);
            }
        });
        store.data.setItem('chats.main.request', new Bag({id, action, text, attachments, model}));
    });
}

test('chat reports feedback and retains a draft on failure, with replay-safe transcript and reset', async () => {
    class Store extends ChatPageStore {
        async processMessage(text, {feedback}) {
            feedback('Processing');
            await Promise.resolve();
            if (text === 'fail') throw new Error('provider failed');
            return text;
        }
    }
    const store = new Store();
    try {
        store.start();
        const feedback = [];
        store.subscribe('feedback', 'chats.main.feedback', wire => feedback.push(fromTytx(wire).value));
        assert.equal((await request(store, '1', 'hello')).getItem('accepted'), true);
        assert.deepEqual(feedback, ['', 'Processing', '']);
        const messages = store.conversationMessages('main');
        assert.deepEqual(messages.getNodes().map(n => [n.attr.role, n.value]), [['user','hello'], ['assistant','hello']]);
        await request(store, '1', 'hello');
        assert.equal((await request(store, '2', 'fail')).getItem('submitted'), 'fail');
        assert.equal(store.data.getItem('chats.main.response.accepted'), false);
        const forged = new Bag({a1:new Bag({ref:'from-another-page'})});
        assert.equal((await request(store, '3', 'file', 'send', forged)).getItem('accepted'), false);
        assert.equal(messages.length, 2);
        assert.equal((await request(store, '4', '', 'reset')).getItem('accepted'), true);
        assert.equal(store.conversationMessages('main').length, 0);
    } finally { store.close(); }
});

test('ChatPane has no top region until the page authors one, and Enter sends from the editor', () => {
    const {ui, nodes} = pane();
    const frame = nodes[0];
    assert.deepEqual(frame.value.getNodes().filter(n => n.nodeTag === 'contentPane').map(n => n.attr.region), ['center', 'bottom']);
    assert.equal(ui.modelSelector, null);
    assert.equal(ui.editor.attr.connect_onkeydown, 'chatDraftKey');
    assert.equal(ui.sendButton.attr.title, 'Send message (Enter)');
    const formulas = nodes.filter(n => n.nodeTag === 'dataFormula').map(n => n.attr.formula);
    assert.deepEqual(formulas, ['feedback || (pending ? "Sending to the server…" : "")']);
    ui.frame.top.h2('Chat');
    const top = frame.value.getNodes().filter(n => n.attr.region === 'top');
    assert.equal(top.length, 1);
    assert.equal(top[0].attr.height, undefined);
});

test('ChatPane model selector sits beside the attachment button and writes .model', () => {
    const {ui, nodes} = pane({models:{haiku:'Haiku', sonnet:'Sonnet'}});
    const selector = ui.modelSelector;
    assert.equal(selector.nodeTag, 'select');
    assert.equal(selector.attr.value, '^.model');
    assert.equal(selector.attr.disabled, '^.pending');
    assert.deepEqual(selector.value.getNodes().map(n => [n.value, n.attr.value]), [['Haiku', 'haiku'], ['Sonnet', 'sonnet']]);
    const toolbar = nodes.find(n => n.attr.role === 'toolbar');
    assert.deepEqual(toolbar.value.getNodes().map(n => n.nodeTag), ['button', 'select', 'div', 'button']);
    assert.equal(toolbar.value.getNodes()[0].attr.aria_label, 'Add files or images');
    const model = nodes.filter(n => n.nodeTag === 'dataSetter' && n.attr.destination_path === '.model').map(n => n.attr.value);
    assert.deepEqual(model, ['haiku']);
    for (const models of [{}, ['haiku'], {haiku:1}]) {
        assert.throws(() => pane({models}), /models/);
    }
});

test('processMessage receives the model of the request', async () => {
    const seen = [];
    class Store extends ChatPageStore {
        processMessage(text, {model}) { seen.push(model); return text; }
    }
    const store = new Store();
    try {
        store.start();
        await request(store, '1', 'hi', 'send', new Bag(), 'sonnet');
        await request(store, '2', 'no model');
        assert.deepEqual(seen, ['sonnet', null]);
    } finally { store.close(); }
});
