import {fileTypes} from './chat-file-types.js';
/** Shared chat behavior. Pages delegate their named Logic methods here. */
import {Bag} from '@genrojs/bag';
import {SourceBag, sourceTarget} from '@genrojs/builders';
import {GramlotBuilderBag} from './builder/source.js';
import {GramlotBuilder} from './builder/gramlot-builder.js';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {sendUploadBlocks} from './components/upload-blocks.js';
import {randomId} from './random-id.js';

const LABEL = /^m_[a-f0-9]+$/;

/**
 * The composer state derived from its Data: the status text and its display, the error visibility and the
 * disabled state of the attachment and Send buttons.
 */
export function chatComposerState(page, node, {pending, feedback, picking, ready, draft, attachments, error}) {
    const status = feedback || (pending ? 'Sending to the server…' : '');
    node.SET('.status', status);
    node.SET('.statusDisplay', status ? 'flex' : 'none');
    node.SET('.errorHidden', !error);
    node.SET('.attachDisabled', Boolean(pending || picking));
    node.SET('.sendDisabled', Boolean(pending || picking || !ready || (!draft.trim() && !attachments.length)));
}

/** Reconcile message Source, preserving older fragments and their interactive Data. */
export function chatRender(page, node, {messages}) {
    // A suspended binder removes its local snapshot until the page reconnects.
    if (messages == null && page._pageStore?.reconnecting) return;
    if (!(messages instanceof Bag) || messages instanceof SourceBag) throw new TypeError('Chat messages require a Data Bag');
    const target = node.parentNode;
    const viewport = page.dom.getDomNode(target);
    if (!viewport) return;
    // Rendered rows by label, as plain values on the target node (GC-225 `_internal`).
    let state = target._internal.chatRows;
    if (!state) {
        state = target._internal.chatRows = {rows:{}, active:true};
        page.src.renderer.onDispose(target, () => {
            state.active=false;
            for (const label of Object.keys(state.rows)) target.getRelativeData('.messageData').popNode(label);
            state.rows = {}; delete target._internal.chatRows;
        });
    }
    // Prepare all incoming content before changing the mounted conversation.
    const incoming = messages.getNodes();
    for (const message of incoming) {
        if (!LABEL.test(message.label) || !['user','assistant'].includes(message.attr.role)
                || typeof message.attr.author !== 'string'
                || !(typeof message.staticValue === 'string' || message.staticValue instanceof GramlotBuilderBag)) {
            throw new TypeError('Chat messages require a stable label, role, author and string or Gramlot Source');
        }
    }
    // Follow when the view is near the bottom; a message read back stays in place.
    let follow = viewport.scrollHeight-viewport.clientHeight-viewport.scrollTop < 48;
    const plans = [];
    for (const message of incoming) {
        const old = state.rows[message.label];
        // Compare by content: a message Source changed in place renders again.
        const content = typeof message.staticValue === 'string' ? message.staticValue : message.staticValue.toTytx();
        if (old && old.kind === typeof message.staticValue && old.content === content
                && old.role === message.attr.role && old.author === message.attr.author) continue;
        const fragment = new GramlotBuilder();
        const article = fragment.root.article({node_label:message.label,
            datapath:target.absDatapath('.messageData.'+message.label),'data-role':message.attr.role,
            'aria-label':message.attr.author});
        const body = sourceTarget(article.div());
        if (typeof message.staticValue === 'string') {
            // The text is Data of the message, so a text that starts with '^' or '=' stays text.
            fragment.wrapSource(body).div('^.text', {white_space:'pre-wrap'});
        } else {
            // Clone the typed fragment: never bind/move Source owned by the server Data Bag.
            body.setValue(page.src.prepareSource(message.staticValue.toTytx()));
        }
        const prepared = page.src.prepareSource(fragment.source);
        page.src.renderer.validateCandidate(prepared);
        plans.push({message,old,content,child:prepared.getNode(message.label)});
        // A new message of the user is always shown, with the reply that follows it.
        if (!old && message.attr.role === 'user') follow = true;
    }
    const labels = new Set(incoming.map(message=>message.label));
    for (const label of Object.keys(state.rows)) if (!labels.has(label)) {
        target.value.popNode(label);
        target.getRelativeData('.messageData').popNode(label);
        delete state.rows[label];
    }
    for (const {message,old,content,child} of plans) {
        // A rendered-again message keeps its place in the conversation.
        const position = old ? '#'+target.value.keys().indexOf(message.label) : '>';
        if (old) target.value.popNode(message.label);
        if (!old) target.setRelativeData('.messageData.'+message.label,new Bag());
        if (typeof message.staticValue === 'string') target.setRelativeData('.messageData.'+message.label+'.text',message.staticValue);
        // SourceBag insertion retains the same page renderer, bindings and Logic registry.
        page.src.builder.setChild(target.value,child.nodeTag,child.value,{...child.attr,node_label:message.label,node_position:position});
        state.rows[message.label] = {kind:typeof message.staticValue,content,role:message.attr.role,author:message.attr.author};
    }
    if (follow) queueMicrotask(()=>{if(state.active) viewport.scrollTop=viewport.scrollHeight;});
}

function send(node, action, text=null) {
    if (node.getRelativeData('.pending') || node.getRelativeData('.picking') || !node.getRelativeData('.conversation.ready')) return;
    const id=randomId();
    node.SET('.requestId',id); node.SET('.pending',true); node.SET('.error','');
    // One atomic Data write; the normal binder carries it to the PageStore recipe.
    const attachments=new Bag();
    if(action === 'send') for(const file of node.getRelativeData('.attachments').getNodes()) {
        attachments.setItem(file.label,new Bag({ref:file.staticValue.getItem('ref')}));
    }
    const model=node.getRelativeData('.model') ?? null;
    node.SET('.conversation.request',new Bag({id,action,text,attachments,model}));
}
export function chatSend(page,node) {
    const text=node.getRelativeData('.draft');
    if(typeof text !== 'string' || (!text.trim() && !node.getRelativeData('.attachments').length)) return;
    send(node,'send',text);
}
/**
 * Composer keydown: Enter without modifiers runs the page Logic `chatSend`, so the send button
 * conditions apply (a refused send inserts no newline); Shift+Enter and the other keys keep their
 * default. Enter during an IME composition confirms the composition and never sends.
 */
export function chatDraftKey(page,node,event) {
    if(event.key!=='Enter' || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const {group,method}=page.src.logicRegistry.resolve('chatSend',node);
    method.call(group,node);
}
export function chatReset(page,node) {send(node,'reset');}
export function chatCompleted(page,node,{response}) {
    if(response === null) return;
    if(!(response instanceof Bag)) throw new TypeError('Chat response requires a Data Bag');
    if(response.getItem('id') !== node.getRelativeData('.requestId')) return;
    if(response.getItem('accepted') && response.getItem('submitted') === node.getRelativeData('.draft')) node.SET('.draft','');
    if(response.getItem('accepted') && response.getItem('submitted') !== null) node.SET('.attachments',new Bag());
    node.SET('.pending',false);node.SET('.error',response.getItem('error'));
}


// The composer layout lives on the composer body element it measures; the symbol is a constant key.
const COMPOSER_LAYOUT = Symbol('chat composer layout');
/** Shared geometry: grow with wrapped text and content, cap the editor, release observers. */
export function chatResize(page,node) {
    const source=node.parentNode;
    const body=page.dom.getDomNode(source);
    // Data setters can notify before mounting; _onBuilt installs the layout.
    if(!body)return;
    let layout=body[COMPOSER_LAYOUT];
    if(!layout) {
        const composer=body.closest('[data-chat-composer]');
        const editor=body.querySelector('textarea');
        const top=composer.querySelector('[data-chat-top]');
        const toolbar=composer.querySelector('[data-chat-toolbar]');
        const win=body.ownerDocument.defaultView;
        let frame=0,active=true;
        const measure=()=>{
            frame=0;if(!active)return;
            editor.style.height='0px';
            const css=win.getComputedStyle(editor);
            const border=parseFloat(css.borderTopWidth)+parseFloat(css.borderBottomWidth);
            const height=Math.max(44,Math.min(180,editor.scrollHeight+border));
            editor.style.height=height+'px';
            editor.style.overflowY=editor.scrollHeight+border>height?'auto':'hidden';
            const total=Math.ceil(body.getBoundingClientRect().height+top.getBoundingClientRect().height+toolbar.getBoundingClientRect().height+2);
            if(node.getRelativeData('.composerHeight')!==total) node.SET('.composerHeight',total);
        };
        const schedule=()=>{if(active&&!frame)frame=win.requestAnimationFrame(measure);};
        const observer=new win.ResizeObserver(schedule);
        for(const element of [body,top,toolbar]) observer.observe(element);
        page.src.renderer.onDispose(source,()=>{active=false;observer.disconnect();if(frame)win.cancelAnimationFrame(frame);delete body[COMPOSER_LAYOUT];});
        layout=body[COMPOSER_LAYOUT]={schedule};
    }
    layout.schedule();
}

export async function chatPickAttachments(page,node) {
    if(node.getRelativeData('.pending')||node.getRelativeData('.picking'))return;
    const doc=page.dom.getDomNode(node.parentNode).ownerDocument;
    const input=doc.createElement('input');input.type='file';input.multiple=true;
    input.accept=Object.keys(fileTypes).map(ext=>'.'+ext).join(',');
    input.style.display='none';doc.body.append(input);
    let active=true,finish;
    const controller=new AbortController();
    const release=page.src.renderer.onDispose(node.parentNode,()=>{active=false;controller.abort();input.remove();finish([]);});
    node.SET('.picking',true);node.SET('.error','');
    try {
        const files=await new Promise(resolve=>{
            finish=resolve;
            input.addEventListener('cancel',()=>resolve([]),{once:true});
            input.addEventListener('change',()=>resolve([...input.files]),{once:true});
            input.click();
        });
        if(!active||!files.length)return;
        const attachments=fromTytx(toTytx(node.getRelativeData('.attachments')));
        if(attachments.length+files.length>5)throw new Error('Choose at most 5 files.');
        for(const file of files) {
            const mediaType=fileTypes[file.name.split('.').pop().toLowerCase()];
            if(!mediaType || !file.size)throw new Error('Choose a nonempty PNG, JPEG, WebP, PDF or UTF-8 text file.');
            const grant=await page.rpc.call('upload','prepare',{operation:'chat_files.receive',
                metadata:{name:file.name,mediaType,size:file.size,fields:{},context:{}}});
            try {
                const outcome=await sendUploadBlocks(page,file,grant,{window:doc.defaultView,signal:controller.signal});
                if(outcome.state !== 'completed')throw new Error('Could not save the attachment.');
                attachments.setItem('a_'+randomId(),new Bag(outcome.result));
            } catch(error) {
                await page.rpc.call('upload','cancel',{transferId:grant.transferId});
                throw error;
            }
        }
        if(active)node.SET('.attachments',attachments);
    } catch(error) {if(active)node.SET('.error',error.message);}
    finally {release();input.remove();if(active)node.SET('.picking',false);}
}
export function chatRemoveAttachment(page,node) {
    if(!node.getRelativeData('.pending'))node.getRelativeData('.attachments').popNode(node.getAttr('attachment_id'));
}
export function chatRenderAttachments(page,node,{attachments}) {
    const target=node.parentNode;
    for(const child of [...target.value.getNodes()])if(child.label.startsWith('a_'))target.value.popNode(child.label);
    const builder=new GramlotBuilder();
    for(const attachment of attachments.getNodes()) {
        const file=attachment.staticValue;
        const item=builder.root.div({node_label:attachment.label,display:'flex',align_items:'center',gap:'6px',
            padding:'4px 8px',border:'var(--gramlot-border-width,1px) solid var(--gramlot-border-control,#aaa)',border_radius:'10px',flex_shrink:0});
        if(file.getItem('mediaType').startsWith('image/')) item.img({src:file.getItem('url'),
            alt:'Attachment preview',width:'36px',height:'36px',object_fit:'cover',border_radius:'6px'});
        item.span(`^.attachments.${attachment.label}.name`,{font_size:'12px',max_width:'180px',overflow:'hidden',text_overflow:'ellipsis',white_space:'nowrap'});
        item.button({icon:'cancel','aria-label':'Remove '+file.getItem('name'),disabled:'^.pending',class:'button--quiet'})
            .dataController({func:'chatRemoveAttachment',attachment_id:attachment.label});
    }
    const prepared=page.src.prepareSource(builder.source);
    page.src.renderer.validateCandidate(prepared);
    for(const child of prepared.getNodes())page.src.builder.setChild(target.value,child.nodeTag,child.value,{...child.attr,node_label:child.label});
}
