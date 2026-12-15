"""Provider-free chat server contract and Python composition."""
import asyncio
import base64
import json
import threading
from pathlib import Path
from uuid import uuid4
import pytest
from genro_bag import Bag
from genro_tytx import from_tytx, to_tytx
from gramlot import GramlotBuilder, ChatPane, ChatPageStore, Page
from gramlot.server import GramlotServer


class EmptyPage(Page):
    def main(self, root):
        root.div('Chat test')


class ChatServer(GramlotServer):
    def __init__(self, store_class):
        super().__init__(websocket_url='/gramlot/store', css_theme=False)
        self.store_class = store_class

    def resolve_page(self, path):
        return EmptyPage

    def resolve_page_store(self, page_class):
        return self.store_class

    def resolve_resources(self, path, cls):
        return {'css': [], 'js': []}


def chat(cls=ChatPageStore):
    """Run ``check(instance, events)`` against a store opened by GramlotServer on a real loop."""
    def run(check):
        async def main():
            server = ChatServer(cls)
            try:
                page_id = (await server.open_page('/', owner='owner')).page_id
                instance = server.page_store(page_id, owner='owner')
                events = []
                instance.subscribe('client', 'chats', lambda wire: events.append(from_tytx(wire)))
                await check(instance, events)
            finally:
                server.close_all()
        asyncio.run(main())
    return run


async def settle(instance):
    """Wait until the queued chat requests have finished."""
    await asyncio.sleep(0)
    while instance._queue is not None and not instance._queue.done():
        await asyncio.wait({instance._queue})


async def send(instance, text, chat_id='main', **fields):
    instance.change('client', dict(path=f'{chat_id}.request', evt='upd_value', attr={},
                    value=Bag(dict(id=uuid4().hex, action='send', text=text, attachments=Bag(), **fields))))
    await settle(instance)


def test_echo_and_reset():
    async def check(instance, events):
        await send(instance, 'hello')
        assert [node.value for node in instance.data.get_item('chats.main.messages')] == ['hello', 'hello']
        assert instance.data.get_item('chats.main.response.accepted') is True
        instance.data.set_item('chats.main.request', Bag(dict(id='reset', action='reset', text=None)))
        await settle(instance)
        assert len(instance.data.get_item('chats.main.messages')) == 0
    chat()(check)


def test_process_message_must_be_async():
    class Sync(ChatPageStore):
        def process_message(self, text):
            return text
    async def main():
        server = ChatServer(Sync)
        try:
            with pytest.raises(TypeError, match='async'):
                await server.open_page('/', owner='owner')
        finally:
            server.close_all()
    asyncio.run(main())


def test_reply_appears_in_parts_after_the_user_message():
    class Parts(ChatPageStore):
        async def process_message(self, text):
            reply = ''
            for part in ('One', ' two', ' three'):
                reply += part
                await self.run_sync(self.reply_node.set_value, reply)
                await self.gate.wait()
                self.gate.clear()
    async def check(instance, events):
        instance.gate = asyncio.Event()
        instance.change('client', dict(path='main.request', evt='upd_value', attr={},
                        value=Bag(dict(id='parts', action='send', text='count', attachments=Bag()))))
        messages = instance.data.get_item('chats.main.messages')
        seen = []
        for _ in range(3):
            while len(messages) < 2 or messages.nodes[1].value in seen + ['']:
                await asyncio.sleep(0)
            assert messages.nodes[0].value == 'count' and messages.nodes[0].attr['role'] == 'user'
            assert messages.nodes[1].attr['role'] == 'assistant'
            assert instance.data.get_item('chats.main.response') is None
            seen.append(messages.nodes[1].value)
            instance.gate.set()
        await settle(instance)
        assert seen == ['One', 'One two', 'One two three']
        assert instance.data.get_item('chats.main.response.accepted') is True
        updates = [e['value'] for e in events if e.get('evt') == 'upd_value' and isinstance(e.get('value'), str)
                   and e['value'].startswith('One')]
        assert updates == seen
    chat(Parts)(check)


def test_requests_of_a_page_run_one_at_a_time_outside_the_store_lock():
    class Slow(ChatPageStore):
        chat_ids = ('main', 'other')
        async def process_message(self, text):
            self.started.append(text)
            await self.gate.wait()
            return text.upper()
    async def check(instance, events):
        instance.started, instance.gate = [], asyncio.Event()
        for chat_id in ('main', 'other'):
            instance.change('client', dict(path=f'{chat_id}.request', evt='upd_value', attr={},
                            value=Bag(dict(id=chat_id, action='send', text=chat_id, attachments=Bag()))))
        while not instance.started:
            await asyncio.sleep(0)
        # The store lock is free while process_message waits: a binder change runs at once.
        instance.change('client', dict(path='main.draft', evt='upd_value', attr={}, value='typing'))
        assert instance.data.get_item('chats.main.draft') == 'typing'
        assert instance.started == ['main']
        instance.gate.set()
        await settle(instance)
        assert instance.started == ['main', 'other']
        assert instance.data.get_item('chats.other.messages').nodes[-1].value == 'OTHER'
    chat(Slow)(check)


def test_closing_the_page_cancels_the_running_request():
    class Waiting(ChatPageStore):
        async def process_message(self, text):
            self.entered.set()
            try:
                await asyncio.Event().wait()
            except asyncio.CancelledError:
                self.cancelled = True
                raise
    async def check(instance, events):
        instance.entered, instance.cancelled = asyncio.Event(), False
        instance.change('client', dict(path='main.request', evt='upd_value', attr={},
                        value=Bag(dict(id='wait', action='send', text='wait', attachments=Bag()))))
        await asyncio.wait_for(instance.entered.wait(), 2)
        instance.close()
        await asyncio.sleep(0)
        await asyncio.gather(instance._queue, return_exceptions=True)
        assert instance.cancelled is True
    chat(Waiting)(check)


def test_source_result_roundtrip_and_chat_isolation():
    class Rich(ChatPageStore):
        chat_ids = ('main', 'other')
        async def process_message(self, text):
            b = GramlotBuilder(); b.root.dataSetter('.count', 0)
            b.root.button('Increment').dataController(func='increment')
            return b.source
    async def check(instance, events):
        await send(instance, 'rich')
        messages = instance.data.get_item('chats.main.messages')
        restored = from_tytx(to_tytx(messages))
        assert restored.nodes[-1].value.nodes[-1].node_tag == 'button'
        assert len(instance.data.get_item('chats.other.messages')) == 0
        assert events[-1]['path'] == 'main.response'
    chat(Rich)(check)


def test_invalid_result_and_failure_keep_the_draft_and_the_received_parts():
    class Invalid(ChatPageStore):
        async def process_message(self, text):
            if text == 'exception':
                await self.run_sync(self.reply_node.set_value, 'partial')
                raise RuntimeError('private provider detail')
            return Bag(dict(text='not approved'))
    async def check(instance, events):
        for text in ('invalid', 'exception'):
            await send(instance, text)
            assert instance.data.get_item('chats.main.response.accepted') is False
            assert 'private' not in instance.data.get_item('chats.main.response.error')
        assert [node.value for node in instance.data.get_item('chats.main.messages')] == \
            ['invalid', '', 'exception', 'partial']
        await send(instance, '   ')
        assert instance.data.get_item('chats.main.response.error') == 'Enter a message.'
        assert len(instance.data.get_item('chats.main.messages')) == 4
    chat(Invalid)(check)


def test_composition_exposes_real_frames_and_customizable_regions():
    path=Path(__file__).parents[1]/'src/gramlot/collections'
    b=GramlotBuilder(collections=[json.loads((path/(name+'.json')).read_text()) for name in ('layout','chat')])
    ui=ChatPane(b.root,datapath='chat')
    ui.frame.top.h2('Chat');ui.composer.top.span('Above');ui.composer.bottom.span('Below')
    assert ui.frame.node_tag=='framePane' and ui.composer.node_tag=='framePane'
    assert ui.messages.node_tag=='chatMessages'
    assert ui.editor.attr['connect_onkeydown']=='chatDraftKey'
    assert ui.modelSelector is None
    assert ui.sendButton.attr['icon']=='send' 
    assert [node.node_tag for node in ui.sendButton.value.nodes]==['dataController']
    assert b.to_tytx()


def test_composition_has_no_top_region_until_the_page_authors_one():
    path=Path(__file__).parents[1]/'src/gramlot/collections'
    b=GramlotBuilder(collections=[json.loads((path/(name+'.json')).read_text()) for name in ('layout','chat')])
    ui=ChatPane(b.root,datapath='chat')
    regions=[node.attr.get('region') for node in ui.frame.value.nodes if node.node_tag=='contentPane']
    assert regions==['center','bottom']
    assert ui.history is None and ui.topTools is None
    ui.frame.top.h2('Chat')
    top=[node for node in ui.frame.value.nodes if node.attr.get('region')=='top']
    assert len(top)==1 and 'height' not in top[0].attr


def test_history_uses_the_outer_top_and_keeps_the_composer_in_chat():
    path = Path(__file__).parents[1] / 'src/gramlot/collections'
    b = GramlotBuilder(collections=[json.loads((path / (name+'.json')).read_text())
                                    for name in ('layout', 'chat', 'inputs')])
    ui = ChatPane(b.root, datapath='chat', history=True)
    ui.history.div('Filter applied')
    ui.topTools.checkbox(value='^.details', lbl='Details')
    regions = {n.attr['region']: n for n in ui.frame.value.nodes if n.node_tag == 'contentPane'}
    assert set(regions) == {'top', 'center'}
    bar, = regions['top'].value.nodes
    selector, tools = bar.value.nodes
    stack, = regions['center'].value.nodes
    assert tools is ui.topTools
    assert selector.attr['value'] == stack.attr['selectedPage'] == '^.chatView'
    conversation, history = stack.value.nodes
    assert history is ui.history
    assert conversation.attr['pageName'] == 'chat' and history.attr['pageName'] == 'history'
    assert b.to_tytx()
    with pytest.raises(TypeError, match='history'):
        ChatPane(b.root, datapath='other', history='false')


def test_status_shows_feedback_also_when_not_pending():
    path=Path(__file__).parents[1]/'src/gramlot/collections'
    b=GramlotBuilder(collections=[json.loads((path/(name+'.json')).read_text()) for name in ('layout','chat')])
    ChatPane(b.root,datapath='chat')
    assert [node for node in b.root.traverse() if node.node_tag=='dataFormula']==[]
    # chatComposerState writes the status from the feedback, with or without a pending request.
    state=[node for node in b.root.traverse() if node.attr.get('func')=='gramlot_chat.chatComposerState']
    assert len(state)==1
    assert state[0].attr['feedback']=='^.conversation.feedback' and state[0].attr['pending']=='^.pending'


def test_model_selector_beside_the_attachment_button_writes_the_model():
    path=Path(__file__).parents[1]/'src/gramlot/collections'
    b=GramlotBuilder(collections=[json.loads((path/(name+'.json')).read_text()) for name in ('layout','chat')])
    ui=ChatPane(b.root,datapath='chat',models={'haiku':'Haiku','sonnet':'Sonnet'})
    selector=ui.modelSelector
    assert selector.node_tag=='select' and selector.attr['value']=='^.model'
    assert selector.attr['disabled']=='^.pending'
    assert [(node.value,node.attr['value']) for node in selector.value.nodes]==[('Haiku','haiku'),('Sonnet','sonnet')]
    toolbar=next(node for node in b.root.traverse() if node.attr.get('role')=='toolbar')
    assert [node.node_tag for node in toolbar.value.nodes]==['button','select','div','button']
    assert toolbar.value.nodes[0].attr['aria_label']=='Add files or images'
    model=[node.attr['value'] for node in b.root.traverse()
           if node.node_tag=='dataSetter' and node.attr['destination_path']=='.model']
    assert model==['haiku']
    assert b.to_tytx()
    for models in ({}, ['haiku'], {'haiku': 1}):
        with pytest.raises(TypeError, match='models'):
            ChatPane(b.root,datapath='other',models=models)


def test_request_model_and_reply_node_are_scoped_to_the_active_request():
    seen = []
    class Models(ChatPageStore):
        async def process_message(self, text):
            seen.append((self.request_model, self.reply_node.attr['role']))
            return text
    async def check(instance, events):
        await send(instance, 'hi', model='sonnet')
        await send(instance, 'no model')
        assert seen == [('sonnet', 'assistant'), (None, 'assistant')]
        for name in ('request_model', 'reply_node'):
            with pytest.raises(RuntimeError, match='active'):
                getattr(instance, name)
    chat(Models)(check)


def test_feedback_is_emitted_during_processing_replaces_one_field_and_clears():
    class Progress(ChatPageStore):
        chat_ids = ('main', 'other')
        async def process_message(self, text):
            await self.feedback('Working')
            assert self.events[-1]['path'] == 'other.feedback'
            assert self.events[-1]['value'] == 'Working'
            await self.feedback('Finishing')
            assert self.events[-1]['value'] == 'Finishing'
            if text == 'fail':
                raise RuntimeError('private')
            return text
    async def check(instance, events):
        instance.events = events
        await send(instance, 'hello', 'other')
        feedback = [e['value'] for e in events if e.get('path') == 'other.feedback']
        assert feedback == ['Working', 'Finishing', '']
        assert len(instance.data.get_item('chats.other.messages')) == 2
        assert len(instance.data.get_item('chats.main.messages')) == 0
        await send(instance, 'fail', 'other')
        assert instance.data.get_item('chats.other.feedback') == ''
        assert instance.data.get_item('chats.other.response.accepted') is False
        with pytest.raises(RuntimeError, match='active'):
            await instance.feedback('outside')
    chat(Progress)(check)


def test_same_text_can_be_sent_twice_but_completed_request_is_not_replayed():
    async def check(instance, events):
        await send(instance, 'same'); await send(instance, 'same')
        assert len(instance.data.get_item('chats.main.messages')) == 4
        request = instance.data.get_item('chats.main.request')
        instance.data.set_item('chats.main.request', from_tytx(to_tytx(request)))
        await settle(instance)
        assert len(instance.data.get_item('chats.main.messages')) == 4
    chat()(check)


def test_attachment_validation_and_scoped_hook():
    class Reader(ChatPageStore):
        async def process_message(self, text):
            return self.request_attachments.nodes[0].value.get_item('name')
    payload = b'Hello attachment'
    async def check(instance, events):
        target = instance.attachments.receive(dict(name='note.txt', mediaType='text/plain', size=len(payload)))
        target.write(payload)
        files = Bag(dict(a_one=Bag(target.finish()['result'])))
        instance.change('client', dict(path='main.request', evt='upd_value', attr={},
            value=Bag(dict(id='file', action='send', text='', attachments=files))))
        await settle(instance)
        assert instance.data.get_item('chats.main.response.accepted') is True
        assert instance.data.get_item('chats.main.messages').nodes[-1].value == 'note.txt'
        assert isinstance(instance.data.get_item('chats.main.messages').nodes[0].value, type(GramlotBuilder().source))
        with pytest.raises(RuntimeError):
            _ = instance.request_attachments
    chat(Reader)(check)


@pytest.mark.parametrize('name,media,payload', [
    ('bad.png','image/png',b'not an image'),
    ('bad.pdf','application/pdf',b'not a pdf'),
    ('bad.txt','text/plain',b'\xff\x00'),
    ('code.exe','text/plain',b'unsupported'),
])
def test_invalid_attachments_never_enter_processing(name,media,payload):
    calls = []
    class Reader(ChatPageStore):
        async def process_message(self,text):
            calls.append(text)
            return text
    async def check(instance, events):
        with pytest.raises((ValueError, UnicodeError)):
            target = instance.attachments.receive(dict(name=name,mediaType=media,size=len(payload)))
            try:
                target.write(payload)
                target.finish()
            finally:
                target.abort()
        files=Bag(dict(a_one=Bag(dict(name=name,mediaType=media,size=len(payload),data=base64.b64encode(payload).decode()))))
        instance.change('client',dict(path='main.request',evt='upd_value',attr={},value=Bag(dict(id='bad',action='send',text='Read',attachments=files))))
        await settle(instance)
        assert instance.data.get_item('chats.main.response.accepted') is False
        assert len(instance.data.get_item('chats.main.messages')) == 0
        assert calls == []
    chat(Reader)(check)


def test_open_chat_attachment_opens_a_committed_image_only_for_the_page_owner():
    from gramlot import PageStore
    from gramlot.server import PageExpired
    png = b'\x89PNG\r\n\x1a\n\x01\x02\x03'

    def commit(instance, name, media, payload):
        target = instance.attachments.receive(dict(name=name, mediaType=media, size=len(payload)))
        target.write(payload)
        return target.finish()['result']['ref']

    async def main():
        server = ChatServer(ChatPageStore)
        plain = ChatServer(PageStore)
        try:
            page_id = (await server.open_page('/', owner='owner')).page_id
            instance = server.page_store(page_id, owner='owner')
            image = commit(instance, 'a.png', 'image/png', png)
            text = commit(instance, 'a.txt', 'text/plain', b'plain')
            stream, media = server.open_chat_attachment(page_id, image, owner='owner')
            with stream:
                assert (stream.read(), media) == (png, 'image/png')
            with pytest.raises(ValueError):
                server.open_chat_attachment(page_id, text, owner='owner')
            with pytest.raises(KeyError):
                server.open_chat_attachment(page_id, 'unknown', owner='owner')
            with pytest.raises(PageExpired):
                server.open_chat_attachment(page_id, image, owner='other')
            other = (await plain.open_page('/', owner='owner')).page_id
            assert plain.open_chat_attachment(other, image, owner='owner') is None
        finally:
            server.close_all()
            plain.close_all()
    asyncio.run(main())
