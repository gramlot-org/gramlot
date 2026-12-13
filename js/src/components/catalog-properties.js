import {Bag} from '@genrojs/bag';
import {styleParameters, labelboxParameters, parameterThemes, parameterTheme} from '../widget-properties.js';

export function disclosure(pane, title, attrs = {}) {
    const section = pane.details({margin_bottom:'.4rem', ...attrs});
    section.summary(title);
    return section;
}

export function propertyGroups(meta) {
    const groups = new Map(parameterThemes.map(([key,title]) => [key, {key,title,entries:[]}]));
    const specs = {...styleParameters, ...(meta.labelbox ? labelboxParameters : {}), ...meta.parameters};
    if (meta.labelbox) groups.set('labels',{key:'labels',title:'Label and box',entries:[]});
    const parentFields = new Set();
    for (const [name,spec] of Object.entries(specs)) {
        const group = meta.labelbox && /^(lbl|box)(_|$)/.test(name) ? 'labels' : parameterTheme(name,parentFields);
        groups.get(group).entries.push([name,spec]);
    }
    return [...groups.values()].filter(group => group.entries.length);
}

export function describeProperties(pane, groups) {
    for (const {title,entries} of groups) {
        const list = disclosure(pane,title).dl({display:'grid',grid_template_columns:'minmax(0, 1fr) minmax(0, 2fr)',
            gap:'.25rem .75rem', margin:'0', overflow_wrap:'anywhere'});
        for (const [name,spec] of entries) {
            list.dt(name);
            const types = [spec.dtype].flat().filter(Boolean).join(' | ');
            const info = [types, spec.required && 'required', spec.enum?.join(' / '),
                Object.hasOwn(spec,'default') && 'default ' + JSON.stringify(spec.default)];
            list.dd(info.filter(Boolean).join(' · '), {margin:0});
        }
    }
}

// Read the original Source from the declared recipe, including its context widgets and bindings.
function findWidget(bag, tag) {
    for (const node of bag.getNodes()) {
        if (node.nodeTag === tag) return node;
        if (node.staticValue instanceof bag.constructor) {
            const found = findWidget(node.staticValue,tag);
            if (found) return found;
        }
    }
}

function recipe(builder, build, tag) {
    const fragment = new builder.source.constructor(null,builder);
    if (build) build(builder.wrapSource(fragment));
    return {fragment, widget:findWidget(fragment,tag)};
}

function fieldMetadata(name, spec, value) {
    const types = [spec.dtype].flat();
    if (spec.enum?.length && spec.enum.every(item => typeof item === 'string' && !/[:,]/.test(item))) {
        return {widget:'filteringSelect',values:spec.enum.join(',')};
    }
    // A pointer stays editable as authored text, including for structured Data or numeric bindings.
    if (typeof value === 'string') return {dtype:'T'};
    const dtype = types.find(type => ['T','B','L','R','N','D','H'].includes(type)) ?? 'T';
    return {dtype};
}

function replaceContent(node, fragment) {
    const {src} = node.rootBuilder.binding.gramlot;
    const source = src.prepareSource(fragment);
    src.renderer.validateCandidate(source,{replacingNode:node});
    node.setValue(source);
}

export function mountPropertyTest(controller, target, tag, build, collection, logic) {
    const builder = controller.builder;
    const meta = builder.schema[tag]._meta.gramlot_component;
    const groups = propertyGroups(meta);
    if (!target.GET('.groups')) {
        const {widget} = recipe(builder,build,tag);
        const state = new Bag();
        for (const {key,entries} of groups) {
            const values = new Bag(), fields = new Bag();
            for (const [name,spec] of entries) {
                const value = widget?.getAttr(name) ?? spec.default ?? null;
                values.setItem(name,value);
                fields.setItem(name,null,fieldMetadata(name,spec,value));
            }
            state.setItem(key,new Bag({values,fields}));
        }
        target.SET('.groups',state);
        target.SET('.group',groups[0].key);
    }
    const fragment = new builder.source.constructor(null,builder);
    const pane = builder.wrapSource(fragment);
    const columns = pane.div({node_label:'columns',display:'grid',grid_template_columns:'repeat(auto-fit, minmax(min(100%, 20rem), 1fr))',
        gap:'.75rem',align_items:'start'});
    const controls = columns.section({min_width:0});
    const label = controls.html_label('Properties',{display:'grid',gap:'.25rem'});
    const select = label.select({aria_label:'Property group',value:'^.group'});
    for (const {key,title} of groups) select.option(title,{value:key});
    controls.div({datapath:'^.group:.groups.{}'}).multiValueEditor({storepath:'.values', fields:'^.fields'});
    const preview = columns.section({node_label:'preview',min_width:0});
    preview.h4('Live preview');
    preview.div({node_label:'sample',datapath:'.sample'});
    preview.p('^.error',{role:'status'});
    pane.dataController({func:logic+'.renderTest', groups:'^.groups', collection, tagName:tag, _onBuilt:true});
    replaceContent(target,fragment);
}

export function renderPropertyTest(controller, state, tag, build) {
    const target = controller.parentNode;
    const builder = controller.builder;
    const groups = propertyGroups(builder.schema[tag]._meta.gramlot_component);
    const sample = target.staticValue.getNode('columns.preview.sample');
    try {
        const {fragment, widget} = recipe(builder,build,tag);
        const attrs = widget ? {...widget.getAttr()} : {};
        for (const {key,entries} of groups) {
            const values = state.getItem(key).getItem('values');
            const specs = new Map(entries);
            for (const [name,spec] of entries) {
                if (spec.required && (values.getItem(name) == null || values.getItem(name) === '')) {
                    throw new Error('Set the required property ' + name + '.');
                }
                if (!values.getNode(name)) delete attrs[name];
            }
            for (const row of values.getNodes()) {
                const value = row.staticValue;
                if (value == null) delete attrs[row.label];
                else if (value !== specs.get(row.label)?.default || Object.hasOwn(attrs,row.label)) {
                    attrs[row.label] = value;
                }
            }
        }
        if (widget) widget.setAttr(attrs,true,false,false);
        else {
            const pane = builder.wrapSource(fragment);
            pane.p('This widget needs an example with its required context. Current declaration:');
            pane.pre('pane.' + tag + '(' + JSON.stringify(attrs,null,2) + ')', {white_space:'pre-wrap',overflow_wrap:'anywhere'});
        }
        replaceContent(sample,fragment);
        target.SET('.error',null);
    } catch (error) {
        target.SET('.error',error.message);
    }
}
