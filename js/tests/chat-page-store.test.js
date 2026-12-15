import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {fromTytx} from '@genrojs/tytx';
import {ChatPane, ChatPageStore} from '../src/server/chat.js';
import {GramlotBuilder} from '../src/index.js';
import inputs from '../src/components/inputs.js';
import layout from '../src/components/layout.js';
import chat from '../src/components/chat.js';

function* walk(bag) {
    for (const node of bag.getNodes()) {
        yield node;
        if (node.value instanceof Bag) yield* walk(node.value);
    }
}

function pane(options = {}) {
    const builder = new GramlotBuilder(null, {collections:[layout, chat, inputs]});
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
            await feedback('Processing');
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
        // The failed request keeps the user message and its empty assistant message.
        assert.equal(messages.length, 4);
        const forged = new Bag({a1:new Bag({ref:'from-another-page'})});
        assert.equal((await request(store, '3', 'file', 'send', forged)).getItem('accepted'), false);
        assert.equal(messages.length, 4);
        assert.equal((await request(store, '4', '', 'reset')).getItem('accepted'), true);
        assert.equal(store.conversationMessages('main').length, 0);
    } finally { store.close(); }
});

test('ChatPane has no top region until the page authors one, and Enter sends from the editor', () => {
    const {ui, nodes} = pane();
    const frame = nodes[0];
    assert.deepEqual(frame.value.getNodes().filter(n => n.nodeTag === 'contentPane').map(n => n.attr.region), ['center', 'bottom']);
    assert.equal(ui.modelSelector, null);
    assert.equal(ui.history, null);
    assert.equal(ui.topTools, null);
    assert.equal(ui.editor.attr.connect_onkeydown, 'chatDraftKey');
    assert.equal(ui.sendButton.attr.title, 'Send message (Enter)');
    assert.equal(ui.sendButton.attr.icon, 'send');
    assert.deepEqual(ui.sendButton.value.getNodes().map(n => n.nodeTag), ['dataController']);
    assert.deepEqual(nodes.filter(n => n.nodeTag === 'dataFormula'), []);
    assert.equal(nodes.filter(n => n.attr.func === 'gramlot_chat.chatComposerState').length, 1);
    ui.frame.top.h2('Chat');
    const top = frame.value.getNodes().filter(n => n.attr.region === 'top');
    assert.equal(top.length, 1);
    assert.equal(top[0].attr.height, undefined);
});

test('ChatPane history shares the top bar and keeps the composer inside Chat', () => {
    const {ui, builder} = pane({history:true});
    ui.history.div('Filter applied');
    ui.topTools.checkbox({value:'^.details', lbl:'Details'});
    const regions = ui.frame.value.getNodes().filter(n => n.nodeTag === 'contentPane');
    assert.deepEqual(regions.map(n => n.attr.region), ['top', 'center']);
    const [bar] = regions[0].value.getNodes();
    const [selector, tools] = bar.value.getNodes();
    const [stack] = regions[1].value.getNodes();
    assert.equal(tools.value, ui.topTools.value);
    assert.equal(selector.attr.value, '^.chatView');
    assert.equal(stack.attr.selectedPage, '^.chatView');
    const [conversation, history] = stack.value.getNodes();
    assert.equal(history.value, ui.history.value);
    assert.equal(conversation.attr.pageName, 'chat');
    assert.equal(history.attr.pageName, 'history');
    assert.ok(builder.toTytx());
    assert.throws(() => pane({history:'false'}), /history/);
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

test('processMessage receives the model of the request and the reply node of the active request', async () => {
    const seen = [];
    class Store extends ChatPageStore {
        async processMessage(text, {model}) { seen.push([model, this.replyNode.attr.role]); return text; }
    }
    const store = new Store();
    try {
        store.start();
        await request(store, '1', 'hi', 'send', new Bag(), 'sonnet');
        await request(store, '2', 'no model');
        assert.deepEqual(seen, [['sonnet', 'assistant'], [null, 'assistant']]);
        assert.throws(() => store.replyNode, /active/);
    } finally { store.close(); }
});

test('processMessage must be async', () => {
    class Store extends ChatPageStore { processMessage(text) { return text; } }
    const store = new Store();
    assert.throws(() => store.start(), /async/);
});

test('the reply appears in parts after the user message', async () => {
    let release;
    class Store extends ChatPageStore {
        async processMessage(text) {
            let reply = '';
            for (const part of ['One', ' two', ' three']) {
                reply += part;
                await this.runSync(() => this.replyNode.setValue(reply));
                await new Promise(resolve => { release = resolve; });
            }
        }
    }
    const store = new Store();
    try {
        store.start();
        const updates = [];
        store.subscribe('parts', 'chats.main.messages', wire => {
            const message = fromTytx(wire);
            if (typeof message.value === 'string' && message.value.startsWith('One')) updates.push(message.value);
        });
        const done = request(store, 'parts', 'count');
        const messages = store.conversationMessages('main');
        const seen = [];
        for (let step = 0; step < 3; step++) {
            while (!release) await new Promise(resolve => setTimeout(resolve, 0));
            assert.deepEqual(messages.getNodes().map(n => n.attr.role), ['user', 'assistant']);
            assert.equal(messages.getNodes()[0].value, 'count');
            assert.equal(store.data.getItem('chats.main.response'), null);
            seen.push(messages.getNodes()[1].value);
            const next = release; release = null; next();
        }
        assert.equal((await done).getItem('accepted'), true);
        assert.deepEqual(seen, ['One', 'One two', 'One two three']);
        assert.deepEqual(updates, seen);
    } finally { store.close(); }
});

test('the requests of a page run one at a time', async () => {
    const started = [];
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    class Store extends ChatPageStore {
        static chatIds = ['main', 'other'];
        async processMessage(text) { started.push(text); await gate; return text.toUpperCase(); }
    }
    const store = new Store();
    try {
        store.start();
        const other = new Promise(resolve => store.subscribe('other', 'chats.other.response', wire => {
            if (fromTytx(wire).value?.getItem('id') === 'other') resolve();
        }));
        const main = request(store, 'main', 'main');
        store.data.setItem('chats.other.request', new Bag({id:'other', action:'send', text:'other', attachments:new Bag(), model:null}));
        while (!started.length) await new Promise(resolve => setTimeout(resolve, 0));
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.deepEqual(started, ['main']);
        release();
        await main; await other;
        assert.deepEqual(started, ['main', 'other']);
        assert.equal(store.conversationMessages('other').getNodes().at(-1).value, 'OTHER');
    } finally { store.close(); }
});

test('a closed page writes nothing after the running request', async () => {
    let release;
    class Store extends ChatPageStore {
        async processMessage(text) { await new Promise(resolve => { release = resolve; }); return 'late'; }
    }
    const store = new Store();
    store.start();
    store.data.setItem('chats.main.request', new Bag({id:'wait', action:'send', text:'wait', attachments:new Bag(), model:null}));
    while (!release) await new Promise(resolve => setTimeout(resolve, 0));
    const messages = store.conversationMessages('main');
    store.close();
    release();
    await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(messages.getNodes()[1].value, '');
});
