/** A flat property list. The generated inputs edit the original Data, including node attributes. */
import {Bag} from '@genrojs/bag';
import {sourceTarget} from '@genrojs/builders';
import {createDecimal, getDateType, isDecimal} from '@genrojs/tytx';
import {Container} from './container.js';
import {parseChoices} from './choices.js';
import {defineComponent} from './registry.js';
import {randomId} from '../random-id.js';

const widgets = {T:'textbox', B:'checkbox', L:'numberTextBox', R:'numberTextBox', N:'numberTextBox',
    D:'dateTextBox', H:'timeTextBox'};
const typeNames = {T:'Text', L:'Integer', R:'Real', N:'Decimal', B:'Boolean', D:'Date', H:'Time'};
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

export function scalarEditor(value) {
    const dtype = Number.isSafeInteger(value) ? 'L' : scalarType(value);
    return Object.hasOwn(widgets,dtype) ? {dtype,tag:widgets[dtype]} : null;
}

function field(name, value, metadata) {
    const inferred = scalarType(value);
    if (!safeName(name) || !inferred) return null;
    const {dtype = inferred, widget, values, label = name} = metadata;
    if (typeof dtype !== 'string' || !Object.hasOwn(widgets,dtype)) return null;
    if (widget != null && widget !== 'colorpicker' && widget !== 'filteringSelect') return null;
    if (typeof label !== 'string' || /^[=^]/.test(label)) return null;
    if (widget === 'filteringSelect' && (typeof values !== 'string' || !values || /^[=^]/.test(values))) return null;
    const spinner = widget == null && (dtype === 'L' || (metadata.dtype == null && Number.isSafeInteger(value)));
    return {name, label, dtype, spinner, tag:widget ?? widgets[dtype], values:widget === 'filteringSelect' ? values : undefined};
}

// A user-selected type disambiguates empty values and whole-valued real numbers.
function matchesType(value,dtype) {
    if (value == null) return true;
    if (dtype === 'L') return Number.isSafeInteger(value);
    return scalarType(value) === dtype;
}

function initialValue({tag,dtype,values}) {
    if (tag === 'filteringSelect') return parseChoices(values)[0].id;
    if (tag === 'colorpicker') return '#000000';
    if (dtype === 'N') return createDecimal('0');
    if (tag === 'numberTextBox') return 0;
    if (dtype === 'B') return false;
    return dtype === 'T' ? '' : null;
}

export function editorLogic(binding) {
    if (groups.has(binding)) return groups.get(binding);
    const group = 'multi_value_' + randomId();
    const host = node => binding.gramlot.dom.getDomNode(node.attributeOwnerNode('storepath'));
    class Logic {
        insert(node) { host(node).commitDraft(); }
        draftKey(node,event) {
            if (event.isComposing) return;
            if (event.key === 'Escape') {
                event.preventDefault();
                host(node).clearDraft();
            } else if (event.key === 'Enter' && node.label === 'names' && !event.repeat) {
                host(node).focusType();
            }
        }
        step(cell, direction) {
            const field = binding.gramlot.dom.getDomNode(cell.staticValue.getNode('field'));
            let current;
            try { current = field.readDraftValue(); }
            catch { return; } // Preserve invalid text for correction.
            const next = (current ?? 0) + direction;
            if (Number.isSafeInteger(next)) field.selectControlValue(next);
        }
        stepClick(node) {
            this.step(node.parentNode.parentNode, node.getAttr('direction'));
        }
        stepKey(node, event) {
            if (event.isComposing || event.defaultPrevented || !['ArrowUp','ArrowDown'].includes(event.key)) return;
            event.preventDefault();
            this.step(node.parentNode, event.key === 'ArrowUp' ? 1 : -1);
        }
        remove(node) { host(node).removeProperty(node.getAttr('propertyName')); }
    }
    binding.logicRegistry.register(Logic,{group,resource:'gramlot:systools'});
    groups.set(binding,group);
    return group;
}

export function appendScalarControl(cell, {tag,label,dtype,values,spinner}, value, group, presentation = {}) {
    const control = cell[tag]({node_label:'field', ...presentation,
        ...(spinner ? {connect_onkeydown:group+'.stepKey'} : {}), lbl:label,
        value,
        ...(tag === 'numberTextBox' ? {dtype} : {}), ...(values === undefined ? {} : {values})});
    if (spinner) {
        const steps = cell.div({class:'multi-value-steps'});
        for (const [direction, caption, action] of [[1,'▴','Increase'], [-1,'▾','Decrease']]) {
            steps.html_button(caption, {type:'button', direction, tabindex:-1,
                aria_label:action+' '+label, title:action+' '+label, connect_onclick:group+'.stepClick'});
        }
    }
    return control;
}

function row(pane, spec, attributes, group) {
    const {name,label,dtype,spinner} = spec;
    const line = pane.div({node_label:name,class:'multi-value-row'});
    line.span(label,{class:'multi-value-name', title:name});
    const type = line.div({class:'multi-value-type', node_label:'type'});
    const code = spinner && dtype === 'R' ? 'L' : dtype;
    type.span(code,{class:'multi-value-badge',title:typeNames[code]});
    const cell = line.div({node_label:'cell',class:'multi-value-cell'});
    const control = appendScalarControl(cell,spec,attributes ? '^.?' + name : '^.' + name,group,
        {class:'multi-value-control',box_l_display:'none',box_gap:0});
    if (attributes) sourceTarget(control)._internal.removeNullAttributes = false;
    cell.button({icon:'delete',class:'multi-value-remove', variant:'quiet',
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
    examples: [
        {
            title: 'Edit button attributes',
            build(pane) {
                pane.button('Add a book', {
                    title: '^.button?title', default_title: 'Add to the reading list',
                    disabled: '^.button?disabled', default_disabled: false
                });
                pane.multiValueEditor({storepath: '.button', rowMode: 'attributes'});
            }
        },
        {
            title: 'Edit counter values',
            build(pane) {
                pane.numberTextBox({lbl: 'Count', value: '^.counter.count', default: 12});
                pane.multiValueEditor({storepath: '.counter'});
            }
        }
    ],
    implementation:Base => class extends Base {
        #context;
        #types = new Map();
        #typeStore;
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
            const store = this.#attributes ? target : bag;
            if (store !== this.#typeStore) {
                this.#typeStore = store;
                this.#types.clear();
            }
            for (const name of this.#types.keys()) if (!present.has(name)) this.#types.delete(name);
            const rows = [];
            for (const [name,value,resolver] of entries) {
                if (resolver) continue;
                const hint = this.#types.get(name);
                const metadata = fields.get(name) ?? {};
                if (hint && (metadata.dtype || metadata.widget || !matchesType(value,hint.dtype))) this.#types.delete(name);
                const local = this.#types.get(name);
                const useHint = local && (!local.inferred || value === null);
                const spec = field(name,value,useHint ? {...metadata,dtype:local.dtype} : metadata);
                if (!spec) continue;
                // Keep the inferred numeric control while its attribute is empty.
                if (useHint && local.inferred) spec.spinner = local.spinner;
                if (this.#attributes && !useHint && !metadata.dtype && spec.tag === 'numberTextBox') {
                    this.#types.set(name,{dtype:spec.dtype,spinner:spec.spinner,inferred:true});
                }
                rows.push(spec);
            }
            const suggestions = [...fields.keys()].filter(name=>safeName(name) && !present.has(name)).join(',');
            const {builder} = node, binding = node.rootBuilder.binding;
            const group = editorLogic(binding);
            const current = node.staticValue?.getNode('sheet.rows');
            const signature = JSON.stringify([this.parameters.rowMode,rows]);
            if (current) {
                const names = node.staticValue.getNode('sheet.add.names');
                if (names.getAttr('values') !== suggestions) names.setAttr({values:suggestions});
                if (current.getAttr('datapath') !== this.parameters.storepath) current.setAttr({datapath:this.parameters.storepath});
                if (signatures.get(node) === signature) return;
            }
            const fragment = new builder.source.constructor(null,builder);
            const pane = builder.wrapSource(fragment);
            let list = pane;
            if (!current) {
                const sheet = pane.div({node_label:'sheet', class:'multi-value-sheet'});
                const header = sheet.div({node_label:'heading', class:'multi-value-heading'});
                header.span('Properties');
                list = sheet.div({node_label:'rows',datapath:this.parameters.storepath,class:'multi-value-rows'});
                const add = sheet.div({node_label:'add',class:'multi-value-add'});
                const events = {connect_onchange:group+'.insert',connect_onkeydown:group+'.draftKey'};
                add.comboBox({node_label:'names',values:suggestions,placeholder:'Name',
                    lbl:'Name',box_l_display:'none',box_gap:0,...events});
                const select = add.select({node_label:'picker',class:'multi-value-picker',
                    aria_label:'Type',title:'Type',...events});
                select.option('Type',{value:''});
                for (const [key,caption] of Object.entries(typeNames)) {
                    select.option(key+' · '+caption,{value:key});
                }
                sheet.div({node_label:'error',class:'multi-value-error',role:'status'});
            }
            for (const spec of rows) row(list,spec,this.#attributes,group);
            const source = binding.gramlot.src.prepareSource(fragment);
            binding.gramlot.src.renderer.validateCandidate(source,{replacingNode:current ?? node});
            signatures.set(node,signature);
            (current ?? node).setValue(source);
        }
        #draftControl(key) {
            const node = this.#context.sourceNode;
            return node.rootBuilder.binding.gramlot.dom.getDomNode(node.staticValue.getNode('sheet.add.'+key));
        }
        clearDraft() {
            this.#draftControl('names').restoreFormValue(null);
            this.#draftControl('picker').value = '';
            this.#context.sourceNode.staticValue.getNode('sheet.error').setValue(null);
        }
        focusType() {
            if (this.#draftControl('names').readControlValue()) this.#draftControl('picker').focus();
        }
        commitDraft() {
            const name = this.#draftControl('names').readControlValue();
            if (!name) return;
            const dtype = this.#draftControl('picker').value;
            const metadata = this.#fields().get(name) ?? {};
            if (!dtype && !metadata.dtype && !metadata.widget) return;
            if (!this.insertProperty(name,dtype,metadata)) {
                this.#context.sourceNode.staticValue.getNode('sheet.error').setValue('Choose a valid, unused property name.');
                return;
            }
            this.clearDraft();
            this.focusProperty(name);
        }
        insertProperty(name,dtype,metadata) {
            if (!safeName(name)) return false;
            const target = this.#target;
            if (this.#attributes ? target?.hasAttr(name) : target?.staticValue?.getNode(name)) return false;
            const spec = field(name,null,metadata.dtype || metadata.widget ? metadata : {...metadata,dtype});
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
            if (!metadata.widget && !metadata.dtype) this.#types.set(name,{dtype:spec.dtype});
            this.#sync();
            return true;
        }
        focusProperty(name) {
            const source = this.#context.sourceNode;
            const row = source.staticValue.getNode('sheet.rows').staticValue.getNode(name);
            const control = row.staticValue.getNode('cell.field');
            const dom = source.rootBuilder.binding.gramlot.dom;
            // Wait for the browser to finish the Tab or blur that committed the name.
            setTimeout(() => {
                const element = dom.getDomNode(control);
                if (this.isConnected && element?.isConnected) element.focus();
            }, 0);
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
