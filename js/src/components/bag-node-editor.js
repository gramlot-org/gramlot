import {Bag} from '@genrojs/bag';
import {Container} from './container.js';
import {appendScalarControl, editorLogic, scalarEditor} from './multi-value-editor.js';
import {defineComponent} from './registry.js';

// Source expansion can replace the host. Keep its rendering state on the Source node.
const views = new WeakMap();

export const BagNodeEditor = defineComponent({
    name:'bagNodeEditor', tag:'gramlot-bag-node-editor', base:Container, sourceContext:true, subTags:'*',
    doc:'Edit the value and attributes of the selected Data Bag node.',
    parameters:{
        storepath:{dtype:'T',required:true},
        selectedPath:{dtype:'T',nullable:true,default:null,binding:'read'},
        fields:{dtype:'X',nullable:true,default:null,binding:'read'}
    },
    examples:[{
        title:'Edit the selected record field',
        build(pane) {
            pane.dataSetter({destination_path:'.record.title',value:'Notebook',unit:'text'});
            pane.dataSetter({destination_path:'.record.quantity',value:3,unit:'pieces'});
            pane.tree({storepath:'.record',selectedPath:'^.selection',default_selectedPath:'title'});
            pane.bagNodeEditor({storepath:'.record',selectedPath:'^.selection'});
        }
    }],
    implementation:Base => class extends Base {
        #context;
        setSourceContext(context) { this.#context = context; }
        projectAttributes(attrs,adapt) {
            const rest = super.projectAttributes(attrs,adapt);
            if (this.isConnected) this.#renderSelection();
            return rest;
        }
        connectedCallback() { this.#renderSelection(); }
        #renderSelection() {
            const {sourceNode:node} = this.#context;
            const path = this.#context.attrDatapath('storepath');
            const store = this.#context.getStaticData(path);
            if (store != null && !(store instanceof Bag)) throw new TypeError('bagNodeEditor storepath requires a Data Bag');
            const selection = this.parameters.selectedPath;
            let target = selection && store ? store.getNode(selection) : null;
            // Accept only a Tree path relative to this store, never a parent or attribute selector.
            if (target && target.fullpath !== store.fullpath+'.'+selection) target = null;
            const address = target ? path+'.'+selection : null;
            const value = target?.staticValue;
            const scalar = target && !target.resolver ? scalarEditor(value) : null;
            const fieldsPath = node.getAttr('fields') ? this.#context.attrDatapath('fields') : null;
            const signature = JSON.stringify([address,scalar,fieldsPath]);
            const previous = views.get(node);
            if (previous?.target === target && previous?.signature === signature) return;
            const {builder} = node;
            const fragment = new builder.source.constructor(null,builder);
            const current = node.staticValue?.getNode('detail');
            const pane = builder.wrapSource(fragment);
            const content = current ? pane : pane.div({node_label:'detail'});
            if (target) {
                const detail = content.div({datapath:address,display:'grid',gap:'.5rem'});
                if (scalar) {
                    const cell = detail.div({class:'bag-node-value'});
                    appendScalarControl(cell,{...scalar,label:'Value',spinner:scalar.dtype === 'L'},'^.',editorLogic(node.rootBuilder.binding));
                }
                detail.multiValueEditor({storepath:'.',rowMode:'attributes',...(fieldsPath ? {fields:'^'+fieldsPath} : {})});
            }
            const {src} = node.rootBuilder.binding.gramlot;
            const source = src.prepareSource(fragment);
            src.renderer.validateCandidate(source,{replacingNode:current ?? node});
            views.set(node,{target,signature});
            (current ?? node).setValue(source);
        }
    }
});
