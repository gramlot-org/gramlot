"""Provider-independent chat composition and PageStore processing hook."""
import re
import base64
from contextvars import ContextVar
from uuid import uuid4
from genro_bag import Bag
from .page_store import PageStore
from .source import GramlotBuilderBag

_ACTIVE_CHAT = ContextVar("gramlot_chat_request", default=None)

_CHAT_ID = re.compile(r"^[A-Za-z][A-Za-z0-9_]*$")


class ChatPane:
    """Compose real frames. Page Logic delegates the chat* handlers to core."""

    def __init__(self, parent, *, datapath, chat_id="main", models=None, **attributes):
        if not _CHAT_ID.fullmatch(chat_id):
            raise ValueError("chat_id must be a literal identifier")
        if models is not None and (not isinstance(models, dict) or not models
                                   or not all(isinstance(key, str) and isinstance(caption, str)
                                              for key, caption in models.items())):
            raise TypeError("models must map model values to captions")
        self.frame = parent.framePane(datapath=datapath, **attributes)
        frame = self.frame
        frame.dataSetter('.conversation', Bag(dict(messages=Bag(), ready=False, request=None, response=None, feedback="")))
        frame.dataSetter('.messageData', Bag())
        frame.dataSetter('.draft', '')
        frame.dataSetter('.pending', False)
        frame.dataSetter('.requestId', '')
        frame.dataSetter('.error', '')
        frame.dataSetter('.attachments', Bag())
        frame.dataSetter('.picking', False)
        frame.dataSetter('.composerHeight', 96)
        frame.dataSetter('.model', next(iter(models)) if models else None)
        frame.dataBinder('.conversation', f'chats.{chat_id}')
        frame.dataController(func='chatCompleted', response='^.conversation.response')
        self.messages = frame.center.chatMessages(height='100%', min_height=0)
        self.messages.dataController(func='chatRender', messages='^.conversation.messages', _onBuilt=True)
        frame.bottom.set_attr(height='^.composerHeight', splitter=False)
        self.composer = frame.bottom.framePane(height='100%', **{'data-chat-composer': True})
        self.composer.top.set_attr(height='2px', **{'data-chat-top': True})
        self.composer.bottom.set_attr(height='44px')
        pane = self.composer.center.contentPane(overflow='hidden')
        center = pane.div(display='flex', flex_direction='column', padding='4px 10px', gap='4px')
        center.dataController(func='gramlot_chat.chatComposerState', pending='^.pending', feedback='^.conversation.feedback',
                              picking='^.picking', ready='^.conversation.ready', draft='^.draft',
                              attachments='^.attachments', error='^.error', _init=True)
        center.div('^.status', node_label='chatFeedback',
                   class_='gramlot-chat-status', role='status', aria_live='polite',
                   display='^.statusDisplay',
                   **{'data-pending': '^.pending'}, height='22px', min_height='22px',
                   overflow='hidden', white_space='nowrap', text_overflow='ellipsis', font_size='13px')
        self.editor = center.textarea(value='^.draft', live=True, aria_label='Message',
                        placeholder='Write a message…', class_='gramlot-chat-editor',
                        connect_onkeydown='chatDraftKey',
                        rows=1, min_height='44px', height='44px', line_height='20px', resize='none', width='100%', box_sizing='border-box',
                        border_radius='18px', padding='10px 14px')
        previews = center.div(display='flex', gap='6px', overflow_x='auto', max_height='76px')
        previews.dataController(func='chatRenderAttachments', attachments='^.attachments', _onBuilt=True)
        center.dataController(func='chatResize', draft='^.draft', status='^.status',
                              error='^.error', attachments='^.attachments', _onBuilt=True)
        center.span('^.error', role='alert', hidden='^.errorHidden', font_size='12px')
        actions = self.composer.bottom.div(class_='gramlot-chat-toolbar', role='toolbar',
                       **{'data-chat-toolbar': True},
                       aria_label='Chat controls', display='flex', align_items='center',
                       gap='8px', height='44px', padding='0 14px', box_sizing='border-box')
        self.attachmentButton = actions.button(icon='new', aria_label='Add files or images', title='Add files or images',
                       class_='button--quiet', font_size='24px', width='36px', height='36px',
                       style='--gramlot-touch-target:36px;--gramlot-button-padding:0;--gramlot-field-height:36px;',
                       disabled='^.attachDisabled')
        self.attachmentButton.dataController(func='chatPickAttachments')
        self.modelSelector = None
        if models:
            self.modelSelector = actions.select(value='^.model', aria_label='Model', title='Model', width='auto',
                                                flex_shrink=0, disabled='^.pending')
            for model, caption in models.items():
                self.modelSelector.option(caption, value=model)
        self.toolbar = actions.div(display='flex', align_items='center', gap='10px',
                                   flex=1, min_width=0, overflow_x='auto')
        self.sendButton = actions.button(aria_label='Send', title='Send message (Enter)',
                       class_='gramlot-chat-send', font_size='16px', flex_shrink=0,
                       style='--gramlot-radius-sm:50%;--gramlot-button-padding:9px;--gramlot-button-gap:0px;--gramlot-field-height:36px;--gramlot-touch-target:36px;',
                       width='36px', height='36px', chat_id=chat_id,
                       disabled='^.sendDisabled')
        self.sendButton.span(class_='gramlot-chat-send-icon', aria_hidden='true')
        self.sendButton.dataController(func='chatSend', chat_id=chat_id)


class ChatPageStore(PageStore):
    """One page's chats. Override process_message; provider dependencies stay outside core."""

    chat_ids = ('main',)

    def __init__(self):
        super().__init__()
        from .chat_attachments import ChatAttachments
        self.attachments = ChatAttachments()

    def close(self):
        super().close()
        self.attachments.close()

    def image_url(self, png):
        raw = base64.b64decode(png, validate=True)
        target = self.attachments.receive(dict(name='image.png', mediaType='image/png', size=len(raw)))
        try:
            target.write(raw)
            return target.finish()['result']['url']
        except BaseException:
            target.abort()
            raise

    def main(self, root):
        super().main(root)
        for chat_id in self.chat_ids:
            if not isinstance(chat_id, str) or not _CHAT_ID.fullmatch(chat_id):
                raise ValueError('chat_ids must contain literal identifiers')
            root.dataSetter(f'chats.{chat_id}', Bag(dict(messages=Bag(), ready=True,
                            request=None, response=None, feedback='')))
            root.dataController(func='chat_request', chat_id=chat_id,
                                request=f'^chats.{chat_id}.request')

    @property
    def request_attachments(self):
        active = _ACTIVE_CHAT.get()
        if active is None or active[0] is not self:
            raise RuntimeError('request_attachments requires an active process_message call')
        return self.attachment_contents(active[2])

    @property
    def request_attachment_refs(self):
        active = _ACTIVE_CHAT.get()
        if active is None or active[0] is not self:
            raise RuntimeError('Attachment references require an active chat request')
        return active[2]

    @property
    def request_model(self):
        """The model chosen in the composer for the active request, or None without a model selector."""
        active = _ACTIVE_CHAT.get()
        if active is None or active[0] is not self:
            raise RuntimeError('request_model requires an active process_message call')
        return active[3]

    def attachment_contents(self, refs):
        resolved = Bag()
        for item in refs:
            record, path = self.attachments.files[item.value.get_item('ref')]
            resolved.set_item(item.label, Bag(dict(record, data=base64.b64encode(path.read_bytes()).decode('ascii'))))
        return resolved

    def conversation_messages(self, chat_id):
        """The authoritative message Bag; applications may return a shared store branch."""
        return self.data.get_item(f'chats.{chat_id}.messages')

    def conversation_authors(self):
        return 'You', 'Assistant'

    def process_message(self, text):
        """Return plain text or Gramlot Source. The base implementation is echo."""
        return text

    def feedback(self, text):
        """Replace the current request's transient status through ordinary Data."""
        active = _ACTIVE_CHAT.get()
        if active is None or active[0] is not self:
            raise RuntimeError('feedback requires an active process_message call')
        if not isinstance(text, str):
            raise TypeError('feedback must be text')
        self.data.set_item(f'chats.{active[1]}.feedback', text)

    def chat_request(self, node, chat_id, request):
        if not isinstance(request, Bag):
            return
        request_id = request.get_item('id')
        action = request.get_item('action')
        text = request.get_item('text')
        if not isinstance(request_id, str) or not request_id:
            raise ValueError('Chat requests require an ID')
        base = f'chats.{chat_id}'
        previous = self.data.get_item(base+'.response')
        if isinstance(previous, Bag) and previous.get_item('id') == request_id:
            return
        accepted, error = False, ''
        attachments = request.get_item('attachments')
        files = Bag()
        token = _ACTIVE_CHAT.set((self, chat_id, files, request.get_item('model')))
        try:
            if action == 'reset':
                self.data.set_item(base+'.messages', Bag())
                accepted = True
            elif action != 'send':
                error = 'Unknown chat action.'
            elif not isinstance(text, str) or (not text.strip() and not attachments):
                error = 'Enter a message.'
            else:
                if not isinstance(attachments, Bag) or len(attachments) > 5:
                    raise ValueError('Invalid attachment list')
                for item in attachments:
                    record, _ = self.attachments.files[item.value.get_item('ref')]
                    files.set_item(item.label, Bag(record))
                result = self.process_message(text)
                if not isinstance(result, (str, GramlotBuilderBag)):
                    raise TypeError('process_message must return text or Gramlot Source')
                messages = self.conversation_messages(chat_id)
                user_author, assistant_author = self.conversation_authors()
                messages.set_item('m_'+uuid4().hex, attachment_message(text, files),
                                  _attributes=dict(role='user', author=user_author))
                messages.set_item('m_'+uuid4().hex, result, _attributes=dict(role='assistant', author=assistant_author))
                accepted = True
        except Exception:
            error = 'The server could not process the message. Your draft has been kept.'
        finally:
            _ACTIVE_CHAT.reset(token)
            self.data.set_item(base+'.feedback', '')
        self.data.set_item(base+'.response', Bag(dict(id=request_id, submitted=text,
                           accepted=accepted, error=error)))


def attachment_message(text, attachments):
    if not len(attachments):
        return text
    from .builder import GramlotBuilder
    b = GramlotBuilder()
    # The texts are literal Data of the message, so a text that starts with '^' or '=' stays text.
    b.root.dataSetter('.text', text)
    b.root.div('^.text', white_space='pre-wrap')
    for node in attachments:
        file = node.value
        name = f'.files.{node.label}'
        b.root.dataSetter(name, file.get_item('name'))
        b.root.div(f'^{name}', font_size='13px')
        if file.get_item('mediaType').startswith('image/'):
            b.root.img(src=file.get_item('url'),
                       alt=f'^{name}', max_width='240px', max_height='160px')
    return b.source
