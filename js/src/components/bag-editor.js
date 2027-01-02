import {Container} from './container.js';
import {defineComponent} from './registry.js';

const layouts = new WeakMap();

export const BagEditor = defineComponent({
    name:'bagEditor', tag:'gramlot-bag-editor', base:Container, sourceContext:true, subTags:'*',
    parameters:{
        storepath:{dtype:'T',required:true},
        selectedPath:{dtype:'T',nullable:true,default:null,binding:'twoWay'},
        fields:{dtype:'X',nullable:true,default:null,binding:'read'}
    },
    implementation:Base => class extends Base {
        #context;
        setSourceContext(context) { this.#context = context; }
        projectAttributes(attrs,adapt) {
            const rest = super.projectAttributes(attrs,adapt);
            if (this.isConnected) this.#compose();
            return rest;
        }
        connectedCallback() { this.#compose(); }
        #compose() {
            const {sourceNode:node} = this.#context;
            const storepath = this.#context.attrDatapath('storepath');
            const fieldsPath = this.#context.attrDatapath('fields');
            const shared = node.pointerType(node.getAttr('selectedPath')) === '^';
            const selectedPath = shared ? '^'+this.#context.attrDatapath('selectedPath') : '^#WORKSPACE.selection';
            const initial = shared ? null : this.parameters.selectedPath;
            const signature = JSON.stringify([storepath,selectedPath,initial,fieldsPath]);
            if (layouts.get(node) === signature) return;
            const {builder} = node;
            const fragment = new builder.source.constructor(null,builder);
            const pane = builder.wrapSource(fragment).div({_workspace:true,display:'grid',gap:'.625rem'});
            pane.tree({storepath,selectedPath,...(initial == null ? {} : {default_selectedPath:initial})});
            pane.bagNodeEditor({storepath,selectedPath,...(fieldsPath ? {fields:'^'+fieldsPath} : {})});
            const {src} = node.rootBuilder.binding.gramlot;
            const source = src.prepareSource(fragment);
            src.renderer.validateCandidate(source,{replacingNode:node});
            layouts.set(node,signature);
            node.setValue(source);
        }
    }
});
