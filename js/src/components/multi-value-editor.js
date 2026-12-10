/** A flat property list. The generated inputs edit the original Data, including node attributes. */
import {Bag} from '@genrojs/bag';
import {createDecimal, getDateType, isDecimal} from '@genrojs/tytx';
import {Container} from './container.js';
import {parseChoices} from './choices.js';
import {defineComponent} from './registry.js';
import {randomId} from '../random-id.js';
import {propertyStyles} from './multi-value-editor-styles.js';

const widgets = {T:'textbox', B:'checkbox', L:'numberTextBox', R:'numberTextBox', N:'numberTextBox',
    D:'dateTextBox', H:'timeTextBox'};
const groups = new WeakMap();
// The initial Source installation replaces the host. A later structural change replaces
// only its row list. Keep the rendering signature on the Source lifetime in both cases.
const signatures = new WeakMap();

// A property is a single literal path segment, never a path expression or an inherited member.
function safeName(name) {
    return typeof name === 'string' && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(name) &&
        name !== 'prototype' && !Object.hasOwn(Object.prototype,name);
}

function scalarType(value) {
    if (value == null || typeof value === 'string') return 'T';
    if (typeof value === 'boolean') return 'B';
    if (Number.isFinite(value)) return 'R';
    if (isDecimal(value)) return 'N';
    if (value instanceof Date && Number.isFinite(value.getTime())) return getDateType(value);
    return null;
}

function field(name, value, metadata) {
    const inferred = scalarType(value);
    if (!safeName(name) || !inferred) return null;
    const {dtype = inferred, widget, values, label = name} = metadata;
    if (typeof dtype !== 'string' || !Object.hasOwn(widgets,dtype)) return null;
    if (widget != null && widget !== 'colorpicker' && widget !== 'filteringSelect') return null;
    if (typeof label !== 'string' || /^[=^]/.test(label)) return null;
    if (widget === 'filteringSelect' && (typeof values !== 'string' || !values || /^[=^]/.test(values))) return null;
    return {name, label, dtype, tag:widget ?? widgets[dtype], values:widget === 'filteringSelect' ? values : undefined};
}

function initialValue({tag,dtype,values}) {
    if (tag === 'filteringSelect') return parseChoices(values)[0].id;
    if (tag === 'colorpicker') return '#000000';
    if (dtype === 'N') return createDecimal('0');
    if (tag === 'numberTextBox') return 0;
    if (dtype === 'B') return false;
    return dtype === 'T' ? '' : null;
}

function editorLogic(binding) {
    if (groups.has(binding)) return groups.get(binding);
    const group = 'multi_value_' + randomId();
    const host = node => binding.gramlot.dom.getDomNode(node.attributeOwnerNode('storepath'));
    class Logic {
        insert(node) {
            if (host(node).insertProperty(node.GET('#WORKSPACE.name'), node.GET('#WORKSPACE.dtype'))) {
                node.SET('#WORKSPACE.name',null);
            }
        }
        remove(node) { host(node).removeProperty(node.getAttr('propertyName')); }
    }
    binding.logicRegistry.register(Logic,{group,resource:'gramlot:inputs'});
    groups.set(binding,group);
    return group;
}

function row(pane, spec, attributes, group) {
    const {name,label,dtype,tag,values} = spec;
    const line = pane.div({class:'multi-value-row', ...propertyStyles.row});
    line.span(label,{class:'multi-value-name', title:name, ...propertyStyles.name});
    line[tag]({class:'multi-value-control', ...propertyStyles.control, lbl:label, box_l_display:'none', box_gap:0,
        value:attributes ? '^.?' + name : '^.' + name,
        ...(tag === 'numberTextBox' ? {dtype} : {}), ...(values === undefined ? {} : {values})});
    line.button('×',{class:'multi-value-remove', ...propertyStyles.remove, variant:'quiet',
        'aria-label':'Remove ' + label, title:'Remove ' + label, propertyName:name, action:group+'.remove'});
}

export const MultiValueEditor = defineComponent({
    name:'multiValueEditor', tag:'gramlot-multi-value-editor', base:Container, sourceContext:true, subTags:'*',
    doc:'Edit scalar values of a flat Bag or attributes of a Data node.',
    parameters:{
        storepath:{dtype:'T',required:true},
        rowMode:{dtype:'T',default:'values',enum:['values','attributes']},
        fields:{dtype:'X',nullable:true,default:null,binding:'read'}
    },
    implementation:Base => class extends Base {
        #context;
        setSourceContext(context) { this.#context = context; }
        projectAttributes(attrs,adapt) {
            const rest = super.projectAttributes(attrs,adapt);
            if (this.isConnected) this.#sync();
            return rest;
        }
        connectedCallback() { this.#sync(); }
        get #attributes() { return this.parameters.rowMode === 'attributes'; }
        get #target() {
            const path = this.#context.attrDatapath('storepath');
            return path === null ? null : this.#context.sourceNode.data.getNode(path);
        }
        #fields() {
            const path = this.#context.attrDatapath('fields');
            const fields = path === null ? null : this.#context.getStaticData(path);
            if (fields != null && !(fields instanceof Bag)) throw new TypeError('multiValueEditor fields must be a Bag');
            return new Map(fields?.getNodes().map(node => [node.label,node.getAttr()]));
        }
        #sync() {
            if (!['values','attributes'].includes(this.parameters.rowMode)) throw new TypeError('Invalid multiValueEditor rowMode');
            const node = this.#context.sourceNode, target = this.#target;
            const bag = target?.staticValue;
            if (!this.#attributes && bag != null && !(bag instanceof Bag)) throw new TypeError('multiValueEditor values require a Bag');
            const fields = this.#fields();
            const entries = this.#attributes ? Object.entries(target?.getAttr() ?? {})
                : (bag?.getNodes() ?? []).map(item => [item.label,item.resolver ? undefined : item.staticValue,item.resolver]);
            const present = new Set(entries.map(([name])=>name));
            const rows = entries.map(([name,value,resolver])=>resolver ? null : field(name,value,fields.get(name) ?? {})).filter(Boolean);
            const suggestions = [...fields.keys()].filter(name=>safeName(name) && !present.has(name)).join(',');
            const {builder} = node, binding = node.rootBuilder.binding;
            const group = editorLogic(binding);
            const current = node.staticValue?.getNode('rows');
            const signature = JSON.stringify([this.parameters.rowMode,rows]);
            if (current) {
                const names = node.staticValue.getNode('add.names');
                if (names.getAttr('values') !== suggestions) names.setAttr({values:suggestions});
                if (current.getAttr('datapath') !== this.parameters.storepath) current.setAttr({datapath:this.parameters.storepath});
                if (signatures.get(node) === signature) return;
            }
            const fragment = new builder.source.constructor(null,builder);
            const pane = builder.wrapSource(fragment);
            const list = current ? pane : pane.div({node_label:'rows',datapath:this.parameters.storepath,
                class:'multi-value-rows',...propertyStyles.rows});
            for (const spec of rows) row(list,spec,this.#attributes,group);
            if (!current) {
                const add = pane.div({node_label:'add',_workspace:true,class:'multi-value-add',...propertyStyles.add});
                add.comboBox({node_label:'names',value:'^#WORKSPACE.name',values:suggestions,placeholder:'Property name',
                    lbl:'Property name',box_l_display:'none',box_gap:0,...propertyStyles.newName});
                add.filteringSelect({value:'^#WORKSPACE.dtype',values:'T:Text,R:Number,B:Boolean', default:'T',
                    lbl:'Property type',box_l_display:'none',box_gap:0,...propertyStyles.newType});
                add.button('+',{class:'multi-value-insert',...propertyStyles.insert,action:group+'.insert',
                    'aria-label':'Add property',title:'Add property'});
            }
            const source = binding.gramlot.src.prepareSource(fragment);
            binding.gramlot.src.renderer.validateCandidate(source,{replacingNode:current ?? node});
            signatures.set(node,signature);
            (current ?? node).setValue(source);
        }
        insertProperty(name,dtype) {
            if (!safeName(name)) return false;
            const target = this.#target;
            if (this.#attributes ? target?.hasAttr(name) : target?.staticValue?.getNode(name)) return false;
            const metadata = this.#fields().get(name) ?? {dtype};
            const spec = field(name,null,metadata);
            if (!spec) return false;
            const value = initialValue(spec);
            const node = this.#context.sourceNode;
            const path = this.#context.attrDatapath('storepath');
            if (path === null) return false;
            if (this.#attributes) {
                node.data.getNode(path,true,true).setAttr({[name]:value},true,true,false);
            } else {
                if (target?.staticValue == null) {
                    const properties = new Bag();
                    properties.setItem(name,value);
                    if (target) target.setValue(properties);
                    else node.data.setItem(path,properties);
                } else target.staticValue.setItem(name,value);
            }
            return true;
        }
        removeProperty(name) {
            if (!safeName(name)) return;
            const target = this.#target;
            if (this.#attributes) {
                const remaining = {...target.getAttr()};
                delete remaining[name];
                target.setAttr(remaining,true,false,false);
            } else target.staticValue.popNode(name);
        }
    }
});
