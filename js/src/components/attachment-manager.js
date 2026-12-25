import {navigationText} from './navigation-messages.js';
/** Application-owned attachment operations, composed with the shared upload queue. */
import {buttonStyle} from './button-styles.js';
import {Bag} from '@genrojs/bag';
import {toTytx} from '@genrojs/tytx';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {readUploadContext} from './upload-engine.js';

export const AttachmentManager = defineComponent({
    examples:[{
        title: "Inspect an attachment panel before selecting a record",
        build(pane) {
            pane.dataSetter({destination_path:'.queue',value:new Bag()});
            pane.attachmentManager({storepath:'.queue',contextPath:'.record',operation:'receive',ready:false,
                listMethod:'list_attachments',readMethod:'read_attachment',removeMethod:'remove_attachment'});
        }
    }],
    name:'attachmentManager', tag:'gramlot-attachment-manager', base:Container, sourceContext:true,
    parameters:{operation:{dtype:'T'},storepath:{dtype:'T'},contextPath:{dtype:'T'},
        ready:{dtype:'B',default:false,binding:'read'},listMethod:{dtype:'T'},readMethod:{dtype:'T'},removeMethod:{dtype:'T'},
        accept:{dtype:'T',default:'',binding:'read'},disabled:{dtype:'B',default:false,binding:'read'},
        selectedPath:{dtype:'T',nullable:true,default:null,binding:'twoWay'}},
    implementation: Base => class extends Base {
        // The router registration on the contextPath address: a change of the shared context reaches the manager by path.
        #context; #contextRegistration=null; #generation=0; #listSequence=0; #previewSequence=0; #disposed=false; #removeToken=null;
        /** The manager state lives in the private Data area of its node (`workspaceDatapath`), read and written by path. */
        get #statePath() { return this.#context.sourceNode.workspaceDatapath; }
        #state(key) { return this.#context.getStaticData(`${this.#statePath}.${key}`); }
        #setState(key, value) { this.#context.sourceNode.data.setItem(`${this.#statePath}.${key}`, value); }
        get #contextKey() { return this.#state('contextKey'); }
        set #contextKey(value) { this.#setState('contextKey', value); }
        get #selected() { return this.#state('selected'); }
        set #selected(value) { this.#setState('selected', value); }
        get #list() { return this.#state('items'); }
        set #list(value) { this.#setState('items', value); }
        constructor() {
            super(); this.control.replaceChildren(); const doc=this.ownerDocument;
            const style=doc.createElement('style');
            style.textContent=':host{display:block} .attachments{display:grid;gap:.75em} .attachment-list{padding-inline-start:1.2em} .preview img{max-width:100%;max-height:240px} .preview pre{font-family:var(--gramlot-sys-typescale-code-font,monospace)} .preview a{color:var(--gramlot-action,LinkText)}' + buttonStyle('.attachments button');
            const box=doc.createElement('div'); box.className='attachments';
            this.uploader=doc.createElement('gramlot-uploader');
            const heading=doc.createElement('strong'); heading.textContent=navigationText(this.ownerDocument, 'Attachments');
            this.list=doc.createElement('ul'); this.list.className='attachment-list'; this.list.setAttribute('aria-label',navigationText(this.ownerDocument, 'Attachments'));
            this.preview=doc.createElement('div'); this.preview.className='preview'; this.preview.setAttribute('aria-label',navigationText(this.ownerDocument, 'Attachment preview'));
            this.removeButton=doc.createElement('button'); this.removeButton.type='button'; this.removeButton.textContent=navigationText(this.ownerDocument, 'Remove attachment');
            this.message=doc.createElement('div'); this.message.setAttribute('role','status');
            box.append(this.uploader,heading,this.list,this.preview,this.removeButton,this.message); this.control.append(box); this.shadowRoot.append(style);
            this.removeButton.addEventListener('click',()=>void this.#remove());
        }
        setSourceContext(context) {
            this.#context=context;
            // The private area keeps the state of an earlier element of the same node (DOM relocation, rebuild).
            if (!(this.#list instanceof Bag)) context.sourceNode.data.setItem(this.#statePath, new Bag({
                contextKey:null, selected:null, items:new Bag(), preview:null, message:''
            }));
            this.#message(this.#state('message'));
            this.#renderPreview();
            this.uploader.setSourceContext({...context,callLogic:()=>this.#refresh()});
        }
        projectAttributes(attrs,adapt) {
            const rest=super.projectAttributes(attrs,adapt), p=this.parameters;
            for (const name of ['operation','contextPath','listMethod','readMethod','removeMethod']) {
                if (typeof p[name] !== 'string' || !p[name]) throw new TypeError(`attachmentManager requires ${name}`);
            }
            this.uploader.projectAttributes({operation:p.operation,storepath:p.storepath,contextPath:p.contextPath,
                accept:p.accept,multiple:true,autoUpload:Boolean(p.ready),manualUpload:false,disabled:p.disabled,
                selectedPath:p.selectedPath,onComplete:'attachmentComplete'},adapt);
            if (this.isConnected) this.#observeContext();
            this.#syncContext(); this.#render(); return rest;
        }
        connectedCallback() {
            this.#disposed=false;
            if (this.#context && this.parameters) this.#observeContext();
            this.#syncContext();
        }
        /** Observe the shared context at the contextPath address; a new address moves the registration. */
        #observeContext() {
            const path=this.#context.attrDatapath('contextPath');
            if (this.#contextRegistration?.path === path) return;
            this.#contextRegistration?.close();
            this.#contextRegistration=this.#context.sourceNode.rootBuilder.binding.router.register({path,subtree:true,
                recipient:{receive:()=>this.#syncContext()}});
        }
        disconnectedCallback() {
            // DOM relocation into a floating keeps the same Source owner and resources.
            this.ownerDocument.defaultView.queueMicrotask(() => {
                if (this.isConnected) return;
                this.#disposed=true; this.#generation++;
                this.#contextRegistration?.close(); this.#contextRegistration=null;
            });
        }
        #message(value) { this.#setState('message',value); this.message.textContent=value; }
        #renderPreview() {
            this.preview.replaceChildren();
            const result=this.#state('preview');
            if (!result) return;
            if (result.getItem('kind') === 'image') {
                const image=this.ownerDocument.createElement('img'); image.src=result.getItem('src');
                image.alt=navigationText(this.ownerDocument, 'Attachment preview'); this.preview.append(image);
            } else if (result.getItem('kind') === 'link') {
                this.preview.append(this.#downloadLink(result.getItem('href'),result.getItem('filename'),result.getItem('filename') || navigationText(this.ownerDocument, 'Download attachment')));
            } else {
                const pre=this.ownerDocument.createElement('pre'); pre.textContent=result.getItem('text'); this.preview.append(pre);
            }
        }
        #downloadLink(href,filename,text) {
            const link=this.ownerDocument.createElement('a'); link.href=href; link.textContent=text;
            if (filename !== undefined && filename !== null) link.setAttribute('download',filename);
            return link;
        }
        #value() { return readUploadContext(this.#context.sourceNode,this.parameters.contextPath); }
        #syncContext() {
            if (!this.parameters || !this.#context || !this.isConnected || this.#disposed) return;
            if (!this.parameters.ready) {
                if (this.#contextKey !== null) { this.#contextKey=null; this.#generation++; this.#removeToken=null; this.#selected=null; this.#list=new Bag(); this.#setState('preview',null); this.#renderPreview(); this.#render(); }
                return;
            }
            try {
                const context=this.#value(), key=toTytx(context);
                if (key !== this.#contextKey) { this.#contextKey=key; this.#generation++; this.#removeToken=null; this.#selected=null; this.#list=new Bag(); this.#setState('preview',null); this.#renderPreview(); this.#render(); void this.#refresh(); }
            } catch (error) {
                if (this.#contextKey !== null) {
                    this.#contextKey=null; this.#generation++; this.#removeToken=null; this.#selected=null;
                    this.#list=new Bag(); this.#setState('preview',null); this.#renderPreview(); this.#render();
                }
                this.#message(navigationText(this.ownerDocument, 'Could not load attachments.'));
            }
        }
        async #refresh() {
            if (!this.parameters.ready || this.#disposed || !this.isConnected) return;
            const generation=this.#generation, sequence=++this.#listSequence;
            try {
                const result=await this.#context.upload().gramlot.rpc.call('data',this.parameters.listMethod,{context:this.#value()});
                if (generation !== this.#generation || sequence !== this.#listSequence || this.#disposed) return;
                if (!(result instanceof Bag)) throw new TypeError('Attachment list must be a Bag');
                for (const node of result.getNodes()) {
                    if (typeof node.getAttr('caption') !== 'string') throw new TypeError('Attachment caption must be text');
                    const href=node.getAttr('href'), download=node.getAttr('download');
                    if (href !== undefined && href !== null && (typeof href !== 'string' || !href)) throw new TypeError('Attachment href must be non-empty text');
                    if (download !== undefined && download !== null && typeof download !== 'string') throw new TypeError('Attachment download must be text');
                }
                this.#list=result;
                if (this.#selected && !this.#list.getNode(this.#selected)) { this.#selected=null; this.#previewSequence++; this.#setState('preview',null); this.#renderPreview(); }
                this.#message(''); this.#render();
            } catch (error) { if (generation === this.#generation && sequence === this.#listSequence && !this.#disposed) this.#message(navigationText(this.ownerDocument, 'Could not load attachments.')); }
        }
        #render() {
            if (!this.parameters || !this.#context) return;
            this.list.replaceChildren();
            for (const node of this.#list.getNodes()) {
                const item=this.ownerDocument.createElement('li'), button=this.ownerDocument.createElement('button');
                button.type='button'; button.textContent=node.getAttr('caption'); button.setAttribute('aria-pressed',String(node.label===this.#selected));
                button.disabled=Boolean(this.parameters.disabled || !this.parameters.ready || this.#removeToken);
                button.addEventListener('click',()=>void this.#read(node.label)); item.append(button);
                const href=node.getAttr('href');
                if (href) item.append(' ',this.#downloadLink(href,node.getAttr('download'),'Download'));
                this.list.append(item);
            }
            this.removeButton.disabled=Boolean(this.parameters.disabled || !this.parameters.ready || !this.#selected || this.#removeToken);
        }
        async #read(selected) {
            if (!this.parameters.ready || this.parameters.disabled) return;
            this.#selected=selected; this.#render(); this.#setState('preview',null); this.#renderPreview(); const generation=this.#generation, sequence=++this.#previewSequence;
            try {
                const result=await this.#context.upload().gramlot.rpc.call('data',this.parameters.readMethod,{context:this.#value(),selected});
                if (generation !== this.#generation || sequence !== this.#previewSequence || this.#disposed) return;
                if (!(result instanceof Bag)) throw new TypeError('Attachment preview must be a Bag');
                const kind=result.getItem('kind'), text=result.getItem('text'), src=result.getItem('src');
                const href=result.getItem('href'), filename=result.getItem('filename');
                if (!((kind === 'image' && typeof src === 'string' && src) ||
                    (kind === 'link' && typeof href === 'string' && href && (filename === undefined || filename === null || typeof filename === 'string')) ||
                    (['text','message'].includes(kind) && typeof text === 'string'))) throw new TypeError('Invalid attachment preview');
                this.#setState('preview',result); this.#renderPreview();
                this.#message('');
            } catch (error) { if (generation === this.#generation && sequence === this.#previewSequence && !this.#disposed) this.#message(navigationText(this.ownerDocument, 'Could not preview the attachment.')); }
        }
        async #remove() {
            if (!this.#selected || !this.parameters.ready || this.parameters.disabled || this.#removeToken) return;
            const selected=this.#selected, generation=this.#generation, token=this.#removeToken={};
            this.#previewSequence++; this.#render();
            try {
                const removed=await this.#context.upload().gramlot.rpc.call('data',this.parameters.removeMethod,{context:this.#value(),selected});
                if (generation !== this.#generation || this.#disposed) return;
                if (removed !== true) throw new Error('Attachment was not removed');
                this.#selected=null; this.#setState('preview',null); this.#renderPreview(); await this.#refresh();
            } catch (error) { if (generation === this.#generation && !this.#disposed) this.#message(navigationText(this.ownerDocument, 'Attachment was not removed.')); }
            finally { if (this.#removeToken === token) { this.#removeToken=null; this.#render(); } }
        }
    }
});
