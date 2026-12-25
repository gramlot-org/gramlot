import {editorText} from './editor-messages.js';
import {defineComponent} from './registry.js';
import {loadLibrary} from '../libraries.js';
import {projectParameters} from './parameters.js';

function PreviewElement(HTMLElement){
    return class extends HTMLElement {
        #revision=0;
        #timer;
        #compiler;
        #loading;
        #busy=false;
        #urls=[];
        constructor(){
            super();
            const root=this.attachShadow({mode:'open'}),doc=this.ownerDocument;
            const style=doc.createElement('style');
            style.textContent=`:host{display:block;height:100%;min-height:0;color:var(--gramlot-ink,CanvasText)}
                .preview{display:flex;flex-direction:column;height:100%;background:var(--gramlot-surface-subtle,Canvas)}
                .tools{display:flex;gap:16px;align-items:center;padding:8px 12px;font:inherit;background:var(--gramlot-surface,Canvas)}
                a{display:inline-flex;align-items:center;box-sizing:border-box;min-height:var(--gramlot-touch-target,0px);color:var(--gramlot-action,LinkText);border-radius:var(--gramlot-radius-sm,4px);padding:4px 8px;text-decoration:underline;white-space:nowrap}
                a[href]:hover{color:var(--gramlot-action-hover,LinkText);background:var(--gramlot-selected,Canvas)}
                a:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,0px)}
                a[aria-disabled=true]{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);pointer-events:none}
                .status{white-space:pre-wrap;font-size:var(--gramlot-sys-typescale-body-small-size,12px);overflow:auto;max-height:8em}
                .pages{flex:1;min-height:0;overflow:auto;padding:16px}
                img{display:block;width:100%;height:auto;background:white;box-shadow:var(--gramlot-sys-elevation-shadow-1,none)}
                img[hidden]{display:none}`;
            const pane=doc.createElement('div');pane.className='preview';
            const tools=doc.createElement('div');tools.className='tools';
            this.download=doc.createElement('a');this.download.textContent=editorText(this.ownerDocument, 'Download PDF');
            this.status=doc.createElement('span');this.status.className='status';this.status.setAttribute('role','status');
            const pages=doc.createElement('div');pages.className='pages';
            this.image=doc.createElement('img');this.image.alt=editorText(this.ownerDocument, 'Typst document preview');this.image.hidden=true;
            pages.append(this.image);tools.append(this.download,this.status);pane.append(tools,pages);root.append(style,pane);
            this.#invalidate();
        }
        #invalidate(){
            this.download.removeAttribute('href');this.download.setAttribute('aria-disabled','true');this.download.tabIndex=-1;
            this.image.hidden=true;this.image.removeAttribute('src');
            for(const url of this.#urls)this.ownerDocument.defaultView.URL.revokeObjectURL(url);
            this.#urls=[];
        }
        connectedCallback(){this.#schedule();}
        disconnectedCallback(){
            ++this.#revision;clearTimeout(this.#timer);this.#compiler?.release();this.#compiler=null;
            this.#invalidate();
        }
        projectAttributes(attrs){
            const previous=this.parameters?.value,rest=projectParameters(this,attrs);
            this.download.download=this.parameters.filename;
            if(previous!==this.parameters.value){++this.#revision;this.#invalidate();this.#schedule();}
            return rest;
        }
        #schedule(){
            clearTimeout(this.#timer);
            if(!this.isConnected || !this.parameters)return;
            this.status.textContent=editorText(this.ownerDocument, 'Preparing preview…');
            this.#timer=setTimeout(()=>{this.ready=this.#render();},350);
        }
        async #render(){
            if(this.#busy)return;
            const revision=this.#revision;
            this.#busy=true;
            try{
                this.#loading??=loadLibrary('typst',this.ownerDocument,()=>import('./typst-client.js'));
                const module=await this.#loading;
                if(!this.isConnected || revision!==this.#revision)return;
                this.#compiler??=module.acquireCompiler();
                this.status.textContent=editorText(this.ownerDocument, 'Compiling…');
                const result=await this.#compiler.compile(this.parameters.value);
                if(!this.isConnected || revision!==this.#revision)return;
                if (result.error) {
                    this.status.textContent = result.diagnostics.join('\n');
                    return;
                }
                const {URL,Blob}=this.ownerDocument.defaultView;
                const svg=URL.createObjectURL(new Blob([result.svg],{type:'image/svg+xml'}));
                const pdf=URL.createObjectURL(new Blob([result.pdf],{type:'application/pdf'}));
                this.#urls=[svg,pdf];this.image.src=svg;this.image.hidden=false;
                this.download.href=pdf;this.download.setAttribute('aria-disabled','false');this.download.tabIndex=0;
                this.status.textContent=result.diagnostics.length ? result.diagnostics.join('\n') : editorText(this.ownerDocument, 'Preview and PDF are up to date');
            }catch(error){
                if(this.isConnected && revision===this.#revision)this.status.textContent=editorText(this.ownerDocument, 'Could not generate the Typst preview.');
            }finally{
                this.#busy=false;
                if(this.isConnected && revision!==this.#revision)this.#schedule();
            }
        }
    };
}
export const TypstPreview=defineComponent({examples:[{
        title: "Typeset a heading",
        build(pane) {
            pane.textBoxArea({value:'^.document',default:'= Reading list\nFirst edition',lbl:'Typst source',rows:3});
            pane.typstPreview({value:'^.document',height:'260px'});
        }
    }],
    name:'typstPreview',tag:'gramlot-typst-preview',base:PreviewElement,
    parameters:{value:{dtype:'T',default:'',binding:'read'},filename:{dtype:'T',default:'document.pdf',binding:'read'}},
    implementation:Base=>class extends Base {}});
