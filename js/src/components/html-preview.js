import {editorText} from './editor-messages.js';
import {defineComponent} from './registry.js';
import {projectParameters} from './parameters.js';
import {loadLibrary} from '../libraries.js';

function PreviewElement(HTMLElement) {
    return class extends HTMLElement {
        constructor() {
            super();
            const root=this.attachShadow({mode:'open'});
            const style=this.ownerDocument.createElement('style');
            style.textContent=':host{display:block;height:100%;min-height:0}iframe{display:block;width:100%;height:100%;border:0;background:white}';
            this.frame=this.ownerDocument.createElement('iframe');
            this.frame.setAttribute('sandbox','');
            this.frame.title=editorText(this.ownerDocument, 'HTML preview');
            root.append(style,this.frame);
        }
        renderDocument(value) {return value ?? '';}
        render() {
            const html=this.renderDocument(this.parameters.value);
            if (this.frame.srcdoc === html) return;
            // A srcdoc change on a loaded iframe adds a session history entry (#183).
            // The first load of a new iframe replaces its initial about:blank and adds no entry.
            const frame=this.frame.cloneNode(false);
            frame.srcdoc=html;
            this.frame.replaceWith(frame);
            this.frame=frame;
        }
        projectAttributes(attrs) {
            const rest=projectParameters(this,attrs);
            this.render();
            return rest;
        }
    };
}
export const HtmlPreview=defineComponent({examples:[{
        title: "Preview edited text",
        build(pane) {
            pane.textBoxArea({value:'^.text',default:'<h2>Reading list</h2><p>First edition</p>',lbl:'Source',rows:3,live:true});
            pane.htmlPreview({value:'^.text',height:'140px'});
        }
    }],
    name:'htmlPreview',tag:'gramlot-html-preview',base:PreviewElement,
    parameters:{value:{dtype:'T',default:'',binding:'read'}},implementation:Base=>class extends Base {}});

export const MarkdownPreview=defineComponent({examples:[{
        title: "Preview edited text",
        build(pane) {
            pane.textBoxArea({value:'^.text',default:'## Reading list\n\nFirst edition',lbl:'Source',rows:3,live:true});
            pane.markdownPreview({value:'^.text',height:'140px'});
        }
    }],
    name:'markdownPreview',tag:'gramlot-markdown-preview',base:PreviewElement,
    parameters:{value:{dtype:'T',default:'',binding:'read'},allowHtml:{dtype:'B',default:false,binding:'read'}},implementation:Base=>class extends Base {
        #renderDocument;
        constructor(){
            super();
            this.frame.title=editorText(this.ownerDocument, 'Markdown preview');
            const style=this.ownerDocument.createElement('style');
            style.textContent='.markdown-preview-status{padding:8px 12px;color:var(--gramlot-text-secondary,GrayText)}.markdown-preview-status:empty{display:none}iframe[hidden]{display:none}';
            this.status=this.ownerDocument.createElement('div');
            this.status.className='markdown-preview-status';
            this.shadowRoot.append(style);
            this.frame.before(this.status);
        }
        connectedCallback(){this.render();}
        render() {
            if (this.#renderDocument) {super.render();return;}
            if (this.ready) return;
            this.ready=loadLibrary('markdownIt',this.ownerDocument,()=>import('./markdown-document.js')).then(module=>{
                this.#renderDocument=module.renderMarkdownDocument;
                if(this.isConnected) this.render();
            },error=>{
                // A failed renderer load is shown in the pane instead of an empty frame; the details go to the console.
                this.status.textContent=editorText(this.ownerDocument, 'The Markdown preview could not load.');
                this.status.setAttribute('role','alert');
                this.frame.hidden=true;
                throw error;
            });
            this.ready.catch(error=>console.error(error));
        }
        renderDocument(value){return this.#renderDocument(value,{allowHtml:this.parameters.allowHtml,document:this.ownerDocument});}
    }});
