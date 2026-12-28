import {editorText} from './editor-messages.js';
import {controlElement} from './bases.js';
import {loadLibrary} from '../libraries.js';
import {defineComponent} from './registry.js';
import {Labelbox} from './labelbox.js';
import {FieldState} from './field-state.js';

const languages = ['text', 'gramlot-py', 'gramlot-js', 'gramlot-rs', 'python', 'rust', 'javascript', 'typescript', 'json', 'html', 'css', 'xml', 'markdown', 'sql', 'typst', 'yaml'];
const themes = ['light', 'dark', 'one-dark', 'dracula', 'monokai', 'solarized'];
let engineModule;
function EditorControl(HTMLElement) {
    return class extends controlElement(HTMLElement) {
        #value = '';
        #generation = 0;
        constructor() {
            super();
            this.control = this.ownerDocument.createElement('div');
            this.control.id = 'control'; this.control.className = 'editor-control';
            this.controlBox.append(this.control);
            const style = this.ownerDocument.createElement('style');
            style.textContent = `:host{display:block;height:300px;min-height:0;min-width:0}
                .control-box,.editor-control{height:100%;min-height:0;min-width:0}
                .editor-control{border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,GrayText);border-radius:var(--gramlot-radius-sm,4px);overflow:hidden}
                :host([data-editor-disabled]) .editor-control{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38)}
                .editor-status{padding:1em;color:var(--gramlot-text-secondary,GrayText)}`;
            this.shadowRoot.append(style);
            // Engine transactions emit one normalized control event. Native contenteditable
            // input events must not produce a second binding write.
            for (const type of ['input','change']) this.control.addEventListener(type, event => {
                if (event.target !== this.control) event.stopImmediatePropagation();
            });
            this.control.addEventListener('focusout', () => this.#emit('change'));
        }
        setSourceContext(context) { this.componentBuilder = context.sourceNode.rootBuilder; }
        get liveWrites() { return true; }
        connectedCallback() {
            const generation = ++this.#generation;
            this.control.textContent = editorText(this.ownerDocument, 'Loading editor…');
            this.ready = (engineModule ??= loadLibrary('codemirror',this.ownerDocument,()=>import('./code-mirror-engine.js'))).then(module => {
                if (generation !== this.#generation || !this.isConnected) return;
                this.control.textContent = '';
                this.editor = module.createEditor(this);
                this.editor.publishHistory();
            }).catch(error => {
                if (generation !== this.#generation) return;
                this.control.textContent = editorText(this.ownerDocument, 'Could not start {editor}.', {editor: 'CodeMirror'});
                this.control.setAttribute('role','alert');
                throw error;
            });
            // Keep the rejected ready promise inspectable without an unhandled rejection.
            this.ready.catch(error => console.error(error));
        }
        releaseControl() { ++this.#generation; this.editor?.destroy(); this.editor = null; super.releaseControl(); }
        projectAttributes(attrs) {
            const rest = super.projectAttributes(attrs), p = this.parameters;
            if (p.theme !== null && !themes.includes(p.theme)) throw new TypeError(`Unsupported CodeMirror theme: ${p.theme}`);
            if (!languages.includes(p.language)) throw new TypeError(`Unsupported CodeMirror language: ${p.language}`);
            if (!Number.isInteger(p.indentUnit) || p.indentUnit < 1 || p.indentUnit > 16) throw new TypeError('indentUnit must be an integer from 1 to 16');
            if (!Number.isFinite(p.fontSize) || p.fontSize < 8 || p.fontSize > 48) throw new TypeError('fontSize must be from 8 to 48');
            this.control.disabled = p.disabled; this.control.readOnly = p.readonly;
            this.toggleAttribute('data-editor-disabled', p.disabled);
            this.control.style.fontFamily = p.fontFamily === 'monospace'
                ? 'var(--gramlot-sys-typescale-code-font, monospace)' : p.fontFamily;
            this.control.style.fontSize = `${p.fontSize}px`;
            this.editor?.configure();
            return rest;
        }
        #emit(type) {this.control.dispatchEvent(new this.ownerDocument.defaultView.Event(type, {bubbles:true}));}
        editorChanged(value) {this.#value = value; this.#emit('input');}
        readControlValue() {return this.#value;}
        writeControlValue(value) {
            if (typeof value !== 'string') throw new TypeError('CodeMirror value must be a string');
            if (value === this.#value) return;
            this.#value = value; this.editor?.replace(value);
        }
        focus() {if (!this.parameters.disabled) this.editor?.view.focus();}
        setDiagnostics(items) {this.editor.diagnostics(items);}
        revealPosition(position) {this.editor.reveal(position);}
        undo() {return this.editor ? this.editor.undo() : false;}
        redo() {return this.editor ? this.editor.redo() : false;}
    };
}
EditorControl.parameters = {
    disabled:{dtype:'B', default:false, binding:'read'}, readonly:{dtype:'B', default:false, binding:'read'},
    live:{dtype:'B', default:true, binding:'read'}
};
const toggle = {dtype:'B', default:true, binding:'read'};
export const CodeMirror = defineComponent({examples:[{
        title: "Edit a JSON document",
        build(pane) {
            pane.codeMirror({value:'^.text',default:'{"title":"Reading list"}',language:'json',height:'140px',lbl:'Document'});
        }
    }],
    name:'codeMirror', tag:'gramlot-code-mirror', base:EditorControl, sourceContext:true, mixins:[Labelbox,FieldState],
    parameters:{value:{dtype:'T', default:'', binding:'twoWay'}, language:{dtype:'T', default:'text', binding:'read', enum:languages},
        theme:{dtype:'T', nullable:true, default:null, binding:'read', enum:themes},
        lineNumbers:toggle, lineWrapping:toggle, indentUnit:{dtype:'L',default:4,binding:'read'},
        fontSize:{dtype:'L',default:14,binding:'read'}, fontFamily:{dtype:'T',default:'monospace',binding:'read'},
        folding:toggle, bracketMatching:toggle, autoCloseBrackets:toggle, autoIndent:toggle, autocompletion:toggle, highlightActiveLine:toggle, highlightSelectionMatches:toggle},
    implementation:Base => class extends Base {}
});
