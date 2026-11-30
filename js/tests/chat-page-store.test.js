import test from 'node:test';
import assert from 'node:assert/strict';
import {Bag} from '@genrojs/bag';
import {fromTytx} from '@genrojs/tytx';
import {ChatPageStore} from '../src/server/chat.js';

function request(store, id, text, action = 'send', attachments = new Bag()) {
    return new Promise(resolve => {
        const binderId = crypto.randomUUID();
        store.subscribe(binderId, 'chats.main.response', wire => {
            const response = fromTytx(wire).value;
            if (response?.getItem('id') === id) {
                store.unsubscribe(binderId);
                resolve(response);
            }
        });
        store.data.setItem('chats.main.request', new Bag({id, action, text, attachments}));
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
