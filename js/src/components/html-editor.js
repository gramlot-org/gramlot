import {editorText} from './editor-messages.js';
import {controlElement} from './bases.js';
import {loadLibrary} from '../libraries.js';
import {defineComponent} from './registry.js';
import {Labelbox} from './labelbox.js';
import {FieldState} from './field-state.js';
import {EditorCommands} from './editor-commands.js';
import {HTML_EDITOR_COMMANDS} from './html-editor-commands.js';

let engineModule;
function HtmlControl(HTMLElement) {
    return class extends controlElement(HTMLElement) {
        #value='';
        #generation=0;
        constructor() {
            super();
            this.control=this.ownerDocument.createElement('div');
            this.control.className='html-editor-control';
            this.controlBox.append(this.control);
            const style=this.ownerDocument.createElement('style');
            style.textContent=':host{display:block;height:400px;min-height:0}.control-box,.html-editor-control{height:100%;min-height:0}.html-editor-control{overflow:hidden}.html-editor-status{font:inherit;color:var(--gramlot-text-secondary,GrayText)}.html-editor-status:empty{display:none}';
            this.shadowRoot.append(style);
            for (const type of ['input','change']) this.control.addEventListener(type,event=>{
                if (event.target!==this.control) event.stopImmediatePropagation();
            });
        }
        get liveWrites() {return true;}
        setSourceContext(context) {
            this.commands=new EditorCommands(context,'htmlEditor',Object.fromEntries(Object.keys(HTML_EDITOR_COMMANDS)
                .map(name=>[name,message=>this.engine?.execute(name,message)])));
        }
        connectedCallback() {this.commands.connect();this.load();}
        load() {
            const generation=++this.#generation;
            this.engine?.destroy();this.engine=null;
            this.control.textContent=editorText(this.ownerDocument, 'Loading HTML editor…');
            this.ready=(engineModule ??= loadLibrary('jodit',this.ownerDocument,()=>import('./jodit-engine.js'))).then(module=>{
                if (generation!==this.#generation || !this.isConnected) return;
                this.control.textContent='';
                this.engine=module.createHtmlEditor(this);
                this.editorStateChanged();
            }).catch(error=>{
                if (generation!==this.#generation) return;
                this.control.textContent=editorText(this.ownerDocument, 'Could not start {editor}.', {editor: editorText(this.ownerDocument, 'HTML editor')});
                this.control.setAttribute('role','alert');
                throw error;
            });
            this.ready.catch(error=>console.error(error));
        }
        projectAttributes(attrs) {
            const rest=super.projectAttributes(attrs);
            this.control.disabled=this.parameters.disabled;
            this.control.readOnly=this.parameters.readonly;
            this.engine?.configure();
            return rest;
        }
        readControlValue() {return this.#value;}
        writeControlValue(value) {
            if (typeof value!=='string') throw new TypeError('HTML editor value must be a string');
            if (value===this.#value) return;
            this.#value=value;
            this.engine?.replace(value);
        }
        editorChanged(value) {
            this.#value=value;
            this.control.dispatchEvent(new this.ownerDocument.defaultView.Event('input',{bubbles:true}));
        }
        /** Write the state of the frame's htmlEditor commands. Called by the engine after a selection or history change. */
        editorStateChanged() {if(this.engine)this.commands.refresh((name,parameters)=>this.engine.commandState(name,parameters));}
        /** The element where a command popup opens: the activated menuline, or the editing area when it is not shown (toolbar overflow). */
        commandAnchor(sender) {
            const element=this.commands.runtime.renderer.getDomNode(sender);
            return element?.getClientRects().length ? element : this.control;
        }
        editorBlurred() {this.control.dispatchEvent(new this.ownerDocument.defaultView.Event('change',{bubbles:true}));}
        undo() {return this.engine ? this.engine.undo() : false;}
        redo() {return this.engine ? this.engine.redo() : false;}
        focus() {if (!this.parameters.disabled) this.engine?.focus();}
        releaseControl() {++this.#generation;this.commands.disconnect();this.engine?.destroy();this.engine=null;super.releaseControl();}
    };
}
HtmlControl.parameters={disabled:{dtype:'B',default:false,binding:'read'},readonly:{dtype:'B',default:false,binding:'read'},live:{dtype:'B',default:true,binding:'read'}};
/** The editing area of `htmlEditor`, which composes it in the center of a framePane with the htmlEditor toolbar. */
export const HtmlEditorCanvas=defineComponent({examples:[{
        title: "Edit a document",
        build(pane) {
            pane.htmlEditorCanvas({value:'^.text',default:'<h2>Reading list</h2><p>First edition</p>',height:'200px',lbl:'Document'});
        }
    }],
    name:'htmlEditorCanvas',tag:'gramlot-html-editor-canvas',base:HtmlControl,sourceContext:true,mixins:[Labelbox,FieldState],
    parameters:{value:{dtype:'T',default:'',binding:'twoWay'}},implementation:Base=>class extends Base {}});
