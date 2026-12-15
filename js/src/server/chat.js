import {Bag} from '@genrojs/bag';
import {GramlotBuilderBag} from '../builder/source.js';
import {PageStore} from './page-store.js';
import {ChatAttachments} from './chat-attachments.js';

const identifier = /^[A-Za-z][A-Za-z0-9_]*$/;
const conversation = ready => new Bag({messages: new Bag(), ready, request: null, response: null, feedback: ''});

export class ChatPane {
    constructor(parent, {datapath, chat_id = 'main', models = null, history = false, ...attributes}) {
        if (typeof chat_id !== 'string' || !identifier.test(chat_id)) throw new TypeError('Invalid chat_id');
        if (models !== null && (typeof models !== 'object' || Array.isArray(models) || !Object.keys(models).length
                || !Object.values(models).every(caption => typeof caption === 'string'))) {
            throw new TypeError('models must map model values to captions');
        }
        if (typeof history !== 'boolean') throw new TypeError('history must be a boolean');
        const frame = this.frame = parent.framePane({datapath, ...attributes});
        const defaults = {
            conversation: conversation(false), messageData: new Bag(), draft: '', pending: false,
            requestId: '', error: '', attachments: new Bag(), picking: false, composerHeight: 96,
            model: models ? Object.keys(models)[0] : null,
        };
        for (const [name, value] of Object.entries(defaults)) {
            frame.dataSetter({destination_path: '.' + name, value});
        }
        frame.dataBinder({destination_path: '.conversation', server_path: 'chats.' + chat_id});
        frame.dataController({func:'chatCompleted', response:'^.conversation.response'});
        this.history = this.topTools = null;
        let conversationFrame = frame;
        if (history) {
            frame.dataSetter({destination_path:'.chatView', value:'chat'});
            const bar = frame.top.div({display:'flex', align_items:'center', gap:'10px', padding:'4px 10px'});
            bar.radioButtonText({value:'^.chatView', values:'chat:Chat,history:History', cols:2,
                aria_label:'Chat view', flex_shrink:0});
            this.topTools = bar.div({display:'flex', align_items:'center', gap:'8px',
                flex:1, min_width:0, overflow_x:'auto'});
            const views = frame.center.stackContainer({selectedPage:'^.chatView', height:'100%'});
            conversationFrame = views.framePane({pageName:'chat', height:'100%'});
            this.history = views.contentPane({pageName:'history', height:'100%', overflow:'auto'});
        }
        this.messages = conversationFrame.center.chatMessages({height:'100%', min_height:0});
        this.messages.dataController({func:'chatRender', messages:'^.conversation.messages', _onBuilt:true});
        conversationFrame.bottom.setAttr({height:'^.composerHeight', splitter:false});
        this.composer = conversationFrame.bottom.framePane({height:'100%', 'data-chat-composer':true});
        this.composer.top.setAttr({height:'2px', 'data-chat-top':true});
        this.composer.bottom.setAttr({height:'44px'});
        const pane = this.composer.center.contentPane({overflow:'hidden'});
        const center = pane.div({display:'flex', flex_direction:'column', padding:'4px 10px', gap:'4px'});
        center.dataController({func:'gramlot_chat.chatComposerState', pending:'^.pending', feedback:'^.conversation.feedback',
            picking:'^.picking', ready:'^.conversation.ready', draft:'^.draft',
            attachments:'^.attachments', error:'^.error', _init:true});
        center.div('^.status', {node_label:'chatFeedback', class:'gramlot-chat-status', role:'status',
            aria_live:'polite', display:'^.statusDisplay', 'data-pending':'^.pending',
            height:'22px', min_height:'22px', overflow:'hidden', white_space:'nowrap',
            text_overflow:'ellipsis', font_size:'13px'});
        this.editor = center.textarea({value:'^.draft', live:true, aria_label:'Message', placeholder:'Write a message…',
            class:'gramlot-chat-editor', connect_onkeydown:'chatDraftKey', rows:1, min_height:'44px', height:'44px', line_height:'20px',
            resize:'none', width:'100%', box_sizing:'border-box', border_radius:'18px', padding:'10px 14px'});
        const previews = center.div({display:'flex', gap:'6px', overflow_x:'auto', max_height:'76px'});
        previews.dataController({func:'chatRenderAttachments', attachments:'^.attachments', _onBuilt:true});
        center.dataController({func:'chatResize', draft:'^.draft', status:'^.status', error:'^.error',
            attachments:'^.attachments', _onBuilt:true});
        center.span('^.error', {role:'alert', hidden:'^.errorHidden', font_size:'12px'});
        const actions = this.composer.bottom.div({class:'gramlot-chat-toolbar', role:'toolbar',
            'data-chat-toolbar':true, aria_label:'Chat controls', display:'flex', align_items:'center',
            gap:'8px', height:'44px', padding:'0 14px', box_sizing:'border-box'});
        this.attachmentButton = actions.button({icon:'new', aria_label:'Add files or images', title:'Add files or images',
            class:'button--quiet', font_size:'24px', width:'36px', height:'36px',
            style:'--gramlot-touch-target:36px;--gramlot-button-padding:0;--gramlot-field-height:36px;',
            disabled:'^.attachDisabled'});
        this.attachmentButton.dataController({func:'chatPickAttachments'});
        this.modelSelector = null;
        if (models) {
            this.modelSelector = actions.select({value:'^.model', aria_label:'Model', title:'Model', width:'auto',
                flex_shrink:0, disabled:'^.pending'});
            for (const [model, caption] of Object.entries(models)) this.modelSelector.option(caption, {value:model});
        }
        this.toolbar = actions.div({display:'flex', align_items:'center', gap:'10px', flex:1, min_width:0, overflow_x:'auto'});
        this.sendButton = actions.button({icon:'send', aria_label:'Send', title:'Send message (Enter)', class:'gramlot-chat-send',
            font_size:'16px', flex_shrink:0, width:'36px', height:'36px', chat_id,
            style:'--gramlot-radius-sm:50%;--gramlot-button-padding:9px;--gramlot-button-gap:0px;--gramlot-field-height:36px;--gramlot-touch-target:36px;',
            disabled:'^.sendDisabled'});
        this.sendButton.dataController({func:'chatSend', chat_id});
    }
}

const AsyncFunction = (async () => {}).constructor;

/**
 * One page's chats. Override the async processMessage; provider dependencies stay outside core.
 * The requests of all the chats of a page run one at a time, in arrival order. processMessage writes
 * Data through runSync, as in Python.
 */
export class ChatPageStore extends PageStore {
    static chatIds = ['main'];
    #queue = null;
    #active = null;
    attachments = new ChatAttachments();

    main(root) {
        if (!(this.processMessage instanceof AsyncFunction)) throw new TypeError('processMessage must be an async method');
        for (const chatId of this.constructor.chatIds) {
            if (typeof chatId !== 'string' || !identifier.test(chatId)) throw new TypeError('Invalid chatId');
            this.data.setItem('chats.' + chatId, conversation(true));
            root.dataController({func:'chatRequest', chatId, request:'^chats.' + chatId + '.request'});
        }
    }

    close() {
        super.close();
        this.attachments.close();
        this.#queue = null;
    }

    attachmentContents(refs) { return this.attachments.contents(refs); }
    imageUrl(png) { return this.attachments.imageUrl(png); }
    conversationMessages(chatId) { return this.data.getItem('chats.' + chatId + '.messages'); }
    resetConversation(chatId) { this.data.setItem('chats.' + chatId + '.messages', new Bag()); }
    conversationAuthors() { return ['You', 'Assistant']; }
    /** Return text or Gramlot Source, or nothing after writing replyNode. The base implementation is echo. */
    async processMessage(text, context) { return text; }

    /** The node of the assistant message of the active request; write it through runSync. */
    get replyNode() {
        if (this.#active === null) throw new Error('replyNode requires an active processMessage call');
        return this.#active;
    }

    chatRequest(node, {chatId, request}) {
        if (!(request instanceof Bag)) return;
        const previous = this.#queue ?? Promise.resolve();
        const next = previous.then(() => this.#handle(chatId, request));
        this.#queue = next;
        next.finally(() => { if (this.#queue === next) this.#queue = null; });
    }

    async #handle(chatId, request) {
        if (this.closed) return;
        const base = 'chats.' + chatId;
        const id = request.getItem('id');
        const text = request.getItem('text');
        if (typeof id !== 'string' || !id
                || await this.runSync(() => this.data.getItem(base + '.response.id')) === id) return;
        let accepted = false;
        let error = '';
        try {
            const action = request.getItem('action');
            if (action === 'reset') {
                await this.runSync(() => this.resetConversation(chatId));
                accepted = true;
            } else if (action !== 'send') {
                error = 'Unknown chat action.';
            } else {
                const refs = request.getItem('attachments');
                if (!(refs instanceof Bag) || refs.length > 5) throw new TypeError('Invalid attachments');
                if (typeof text !== 'string' || (!text.trim() && !refs.length)) {
                    error = 'Enter a message.';
                } else {
                    const attachments = this.attachments.references(refs);
                    const reply = await this.runSync(() => this.#openTurn(chatId, text, attachments));
                    const feedback = async status => {
                        if (typeof status !== 'string') throw new TypeError('Feedback must be text');
                        await this.runSync(() => this.data.setItem(base + '.feedback', status));
                    };
                    const model = request.getItem('model') ?? null;
                    this.#active = reply;
                    let result;
                    try {
                        result = await this.processMessage(text, {chatId, attachments, feedback, model});
                    } finally {
                        this.#active = null;
                    }
                    if (this.closed) return;
                    if (result !== undefined && result !== null) {
                        if (typeof result !== 'string' && !(result instanceof GramlotBuilderBag)) throw new TypeError('Invalid reply');
                        await this.runSync(() => reply.setValue(result));
                    }
                    accepted = true;
                }
            }
        } catch {
            error = 'The server could not process the message. Your draft has been kept.';
        }
        if (this.closed) return;
        await this.runSync(() => this.#closeTurn(chatId, id, text, accepted, error));
    }

    /** Show the user message and an empty assistant message at once; return the assistant node. */
    #openTurn(chatId, text, attachments) {
        const messages = this.conversationMessages(chatId);
        const [user, assistant] = this.conversationAuthors();
        const label = () => 'm_' + crypto.randomUUID().replaceAll('-', '');
        messages.setItem(label(), this.#attachmentMessage(text, attachments), {role:'user', author:user});
        const reply = label();
        messages.setItem(reply, '', {role:'assistant', author:assistant});
        return messages.getNode(reply);
    }

    #closeTurn(chatId, id, text, accepted, error) {
        const base = 'chats.' + chatId;
        this.data.setItem(base + '.feedback', '');
        this.data.setItem(base + '.response', new Bag({id, submitted:text, accepted, error}));
    }

    #attachmentMessage(text, attachments) {
        if (!attachments.length) return text;
        const builder = this.sourceBuilder();
        // The texts are literal Data of the message, so a text that starts with '^' or '=' stays text.
        builder.root.dataSetter({destination_path:'.text', value:text});
        builder.root.div('^.text', {white_space:'pre-wrap'});
        for (const node of attachments.getNodes()) {
            const file = node.value;
            const name = `.files.${node.label}`;
            builder.root.dataSetter({destination_path:name, value:file.getItem('name')});
            builder.root.div(`^${name}`, {font_size:'13px'});
            if (file.getItem('mediaType').startsWith('image/')) {
                builder.root.img({src:file.getItem('url'), alt:`^${name}`, max_width:'240px', max_height:'160px'});
            }
        }
        return builder.source;
    }
}
