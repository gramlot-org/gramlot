/** A page-local picker. Selection is Data. Only trusted, self-contained recipes create live examples. */
import {Bag, BagResolver} from '@genrojs/bag';
import {SvgBuilder} from '@genrojs/builders';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {randomId} from '../random-id.js';
import {themeDirectory} from '../theme.js';
import {catalogueAllows} from '../visual-editor-catalogue.js';
import {searchField} from '../search-field.js';
import {disclosure, describeProperties, propertyGroups, mountPropertyTest, renderPropertyTest} from './catalog-properties.js';
import {inspectWidgetStyles} from './catalog-widget-styles.js';
import {iconPresetContract, iconStateGroups, themeInk, validateIconPreset} from '../icon-presets.js';
import {initialIconDraft, changeIconDraft, iconDraftRows, iconDraftSelection, iconDraftText} from './catalog-icon-selection.js';
import notes from './catalog-notes.json' with {type:'json'};

class CatalogBranch extends BagResolver {
    constructor(items, compare = ([a],[b]) => a.localeCompare(b)) {
        super({cacheTime:-1});
        this.items = items;
        this.compare = compare;
    }
    load() {
        const children = new Bag();
        for (const [label, attributes] of this.items().sort(this.compare)) {
            children.setItem(label, null, {caption:label, ...attributes});
        }
        return children;
    }
}

const roots = [['html', 'HTML'], ['svg', 'SVG'], ['gramlot', 'Gramlot']];

function rootFor(path) {
    const section = path.split('.')[0];
    return section === 'html' || section === 'svg' ? section : 'gramlot';
}

function components(app, builder, root, scope) {
    const store = new Bag();
    if (root === 'gramlot') {
        for (const {name, components} of app._activeCollections()) {
            const entries = components.filter(({name:tag}) => catalogueAllows(scope, tag, builder.schema[tag]._meta));
            if (!entries.length) continue;
            store.setItem(name, new CatalogBranch(() => entries.map(({name:tag, doc}) => [tag, {
                tag, description:doc || notes.components[tag] || `Component provided by ${name}.`
            }])), {caption:name, description:notes.collections[name]?.description || `Components provided by ${name}.`});
        }
        return store;
    }
    const svg = root === 'svg';
    if (svg && scope === 'html') return store;
    const schema = svg ? new SvgBuilder().schema : builder.schema;
    const dialect = root.toUpperCase();
    const tags = Object.entries(schema).filter(([tag, info]) => {
        const meta = info._meta ?? {};
        return !tag.startsWith('_') && !meta.data_element && !meta.gramlot_component &&
            !meta.subbuilder && !meta.container && tag !== 'webcomponent' && catalogueAllows(scope, tag, meta);
    });
    if (tags.length) store.setItem(root, new CatalogBranch(() => tags.map(([tag, info]) => [tag, {
        tag, description:info.doc || `${dialect} <${info._meta?.render_tag ?? tag}> element.`
    }])), {caption:dialect, description:svg ? 'Vector graphics inside an SVG container.' :
        'Native HTML elements, using their Gramlot authoring names.'});
    return store;
}

function activateRoot(node, root) {
    const store = components(node.rootBuilder.binding.gramlot, node.builder, root, node.getRelativeData('.scope'));
    if (!store.length) throw new Error(`Unavailable catalog root: ${root}`);
    node.setRelativeData('.root', root);
    node.setRelativeData('.store', store);
}

function loadIconPreset(node, settings) {
    const preset = settings.presets[settings.theme] ?? iconPresetContract.defaults;
    for (const [group,block] of Object.entries(preset)) for (const [key,value] of Object.entries(block))
        node.setRelativeData('.icons.'+group+'.'+key,value);
    node.setRelativeData('.icons.theme',settings.theme);
}

function iconsPage(tabs, node, app, group) {
    loadIconPreset(node,app._iconPresets);
    const custom = app._icons.definitions();
    const directory = themeDirectory(app.src.renderer.destination.ownerDocument) + 'gramlot-index/phosphor/';
    const draft = initialIconDraft(app._icons);
    const {rows,metadata,checked} = iconDraftRows(draft,app._icons,directory);
    node.setRelativeData('.icons.draft',draft);
    node.setRelativeData('.icons.rows_meta',metadata);
    node.setRelativeData('.icons.rows',rows);
    node.setRelativeData('.icons.checked',checked);
    const page = tabs.borderContainer({pageName:'icons', title:'Icons', datapath:'.icons', height:'100%'});
    const options = page.contentPane({region:'right', width:'210px', splitter:true, drawer:'close', drawer_label:'Options',
        drawer_icon:'settings', drawer_minimize:false, padding:'12px', overflow:'auto'});
    const center = page.contentPane({region:'center', min_width:0, min_height:0, class:'gramlot-catalog-preview',
        'data-preview-scheme':'^.scheme', 'data-theme':'^.scheme'});
    const frame = center.frameGrid({height:'100%', storepath:'.rows', rowMode:'attributes', searchOn:'Name:path'});
    const grid = frame.grid;
    grid.setAttr({_workspace_path:'.gridWorkspace',class:'gramlot-catalog-icons', style:'^.previewStyle'});
    const previewInputs = {};
    for (const [block,fields] of Object.entries(iconPresetContract.defaults))
        for (const key of Object.keys(fields)) previewInputs[block+'_'+key] = '^.'+block+'.'+key;
    frame.dataFormula({result_path:'.previewStyle', func:group+'.iconStyle', state:'^.previewState',
        ...previewInputs, _onBuilt:true});
    const columns = grid.struct();
    columns.column({field:'path', name:'Name', hierarchical:'>', width:'200px'});
    columns.column({field:'regular', name:'Regular', title:'Phosphor Regular', format:'icon', align:'center', width:'110px'});
    columns.column({field:'fill', name:'Fill', title:'Phosphor Fill', format:'icon', align:'center', width:'110px'});
    if (Object.keys(custom).length) columns.column({field:'original', name:'Original', format:'icon', align:'center', width:'100px'});
    columns.column({field:'membership',name:'Nel sito',align:'center',width:'75px',check:'multiple',
        checked:'^.checked',checkedField:'member',checkStateField:'checkState'});
    frame.dataController({func:group+'.chooseIcons',checked:'^.checked'});
    const toolbar = frame.toolbar;
    const sizeControl = toolbar.menuline({group:true});
    sizeControl.span('Icon size (px)');
    const [minSize,maxSize] = iconPresetContract.limits.size;
    sizeControl.horizontalSlider({value:'^.icon.size',aria_label:'Icon size in pixels',min:minSize,max:maxSize,
        step:1,thin:true,live:true,showValue:true,width:'8em'});
    if (app._iconPresets.enabled) {
        node.setRelativeData('.icons.saveDisabled',true);
        frame.dataController({func:group+'.checkIconAccess',_onBuilt:true});
        toolbar.menuline({caption:'Salva set del sito',icon:'save',action:group+'.saveSiteIcons',disabled:'^.saveDisabled'});
        options.div('^.theme',{aria_label:'Current theme'});
        options.button('Salva preset tema',{action:group+'.saveThemePreset',disabled:'^.saveDisabled'});
    }
    toolbar.menuline({caption:'Copia site_icons',icon:'copy',action:group+'.copySiteIcons'});
    toolbar.menuline({group:true}).span('^.copyStatus', {role:'status'});
    toolbar.setAttr({flex_wrap:'wrap'});
    toolbar.menuline({group:true}).radioButtonText({value:'^.scheme', default:'light',
        values:'light:Light,dark:Dark', cols:2, aria_label:'Preview scheme'});
    const labelLayout = {columns:1, lbl_position:'L', lbl_width:'4.5em', gap:'3px'};
    options.radioButtonText({value:'^.previewState',default:'normal',values:'normal:Normal,hover:Hover,selected:Selected,checked:Checked',
        cols:2,aria_label:'Icon preview state'});
    function section(title, datapath, open = false) {
        const panel = options.details(open ? {open:true} : {});
        panel.summary(title);
        return panel.formlet({...labelLayout, datapath});
    }
    function fields(form, group) {
        for (const [key,initial] of Object.entries(iconPresetContract.defaults[group])) {
            if (key === 'size') continue;
            const value = '^.'+key;
            const lbl = {color:'Color',opacity:'Opacity %',background:'Fill',border:'Border',
                outline:'Stroke',radius:'Radius px',padding:'Padding px'}[key];
            if (typeof initial === 'string')
                form.filteringSelect({value,lbl,values:iconPresetContract.colors.join(','),validate_select:true,width:'100%'});
            else if (typeof initial === 'boolean') form.checkbox({value,lbl,mode:'switch'});
            else {
                const [min,max] = iconPresetContract.limits[key];
                form.horizontalSlider({value,lbl,min,max,step:1,thin:true,live:true,showValue:true,width:'100%',min_width:0});
            }
        }
    }
    for (const [state,[icon,box]] of Object.entries(iconStateGroups)) {
        const suffix = state === 'normal' ? '' : ' '+state;
        fields(section('Icon'+suffix,'.'+icon,state === 'normal'),icon);
        fields(section('Icon box'+suffix,'.'+box),box);
    }
}

// The same parameters drive the fragment and its displayed Python declaration.
// Never instantiate arbitrary tags from a grammar: they may need services, a parent, or a user gesture.
const samples = {
    inputs: {
        textbox:{value:'^.text', placeholder:'Type here'}, checkbox:{value:'^.checked', label:'Enabled'},
        numberTextBox:{value:'^.number', default:12}, horizontalSlider:{value:'^.level', min:0, max:100, default:65, showValue:true},
        starRating:{value:'^.rating', default:3}, colorpicker:{value:'^.color', default:'#456bc4'},
        passwordbox:{value:'^.password', placeholder:'Password', reveal:true}, textBoxArea:{value:'^.text', placeholder:'Type here'},
        radioButtonText:{value:'^.choice', values:'A:Alpha,B:Beta'}, filteringSelect:{value:'^.choice',values:'A:Alpha,B:Beta'}
    },
    buttons:{button:{}, toggleButton:{value:'^.toggle'}, dropDownButton:{}},
    html:{input:{placeholder:'Type here'},progress:{max:100,value:65},meter:{max:100,value:65},hr:{},html_button:{title:'Button'}},
    svg:{circle:{cx:50,cy:40,r:30,fill:'currentColor'},rect:{x:10,y:15,width:80,height:50,fill:'currentColor'},
        line:{x1:10,y1:10,x2:90,y2:70,stroke:'currentColor',stroke_width:3}}
};
const buttonLabels = {button:'Button',toggleButton:'Toggle',dropDownButton:'Actions'};
const snippets = {inputs:'horizontalSlider', buttons:'button', html:'progress', svg:'circle'};
const codeStyle = {white_space:'pre-wrap',overflow_wrap:'anywhere',margin_top:'1rem'};
function declaration({call,params,tail,variant}) {
    const args = variant ? [params, 'variant=' + JSON.stringify(variant)].filter(Boolean).join(', ') : params;
    return `${call}(${args})${tail}`;
}

function componentPreview(pane, section, tag, node, group) {
    const name = tag ?? snippets[section];
    const example = notes.collections[section]?.example;
    const meta = node.builder.schema[name]?._meta?.gramlot_component;
    const variants = tag && meta?.variants;
    if (!name || (!variants && !samples[section]?.[name] && example?.includes('.' + name + '('))) {
        if (example) pane.pre(example,codeStyle);
        return;
    }
    const args = samples[section]?.[name];
    const svg = section === 'svg';
    if (variants) {
        // A native select writes the empty string for Default. The component expects null.
        node.setRelativeData('.preview.choice','');
        const field = pane.div({display:'flex',gap:'.5rem',align_items:'center',margin_bottom:'1rem'});
        const label = field.html_label('Variant',{display:'flex',gap:'.5rem',align_items:'center'});
        const select = label.select({value:'^.choice',aria_label:'Variant'});
        select.option('Default',{value:''});
        for (const {name} of variants) select.option(name,{value:name});
        pane.dataFormula({result_path:'.variant',func:group+'.variant',choice:'^.choice',_onBuilt:true});
    }
    const buttonLabel = section === 'buttons' ? buttonLabels[name] : null;
    const dropdown = section === 'buttons' && name === 'dropDownButton';
    if (args) {
        const host = svg ? pane.svg({viewBox:'0 0 100 80',height:'96px'}) : pane;
        const attrs = {...args, 'data-catalog-sample':'', ...(variants ? {variant:'^.variant'} : {})};
        const widget = buttonLabel ? host[name](buttonLabel,attrs) : host[name](attrs);
        if (dropdown) widget.menu().menuline({caption:'Example'});
    }
    const prefix = svg ? 'root.svg(viewBox="0 0 100 80")' : 'root';
    const params = args ? Object.entries(args).map(([key,v]) => key + '=' +
        (typeof v === 'boolean' ? v ? 'True' : 'False' : JSON.stringify(v))) :
        Object.entries(meta?.parameters ?? {}).filter(([,spec]) => spec.required).map(([key]) => key + '=...');
    if (buttonLabel) params.unshift(JSON.stringify(buttonLabel));
    if (!args && !meta?.examples) pane.small('Declaration only. Add the required context before using this element.');
    const snippet = {call:`${prefix}.${name}`,params:args || params.length ? params.join(', ') : '...',
        tail:dropdown ? '.menu().menuline(caption="Example")' : ''};
    if (variants) {
        pane.dataFormula({result_path:'.code',func:group+'.code',...snippet,variant:'^.variant',_onBuilt:true});
        pane.pre('^.code',codeStyle);
    } else pane.pre(declaration(snippet),codeStyle);
}

function componentPanel(page, logic, drag) {
    const left = page.contentPane({region:'left',width:'40%',minSize:110,splitter:true,
        display:'flex',flex_direction:'column',padding:'6px',gap:'6px'});
    const label = 'Search components';
    searchField(left, '^.searchText', label, {clearLabel:'Clear ' + label.toLowerCase()})
        .setAttr({flex_shrink:0});
    left.tree({node_label:'tree',storepath:'.store',labelAttribute:'caption',hideValues:true,searchText:'^.searchText',
        selectedPath:'^.selectedPath',flex:1,min_height:0,overflow:'auto',
        ...(drag ? {draggable:true,dragTags:'widget',effectAllowed:'copy',onDrag:logic+'.drag'} : {})});
    const detail = page.contentPane({region:'center',padding:'1rem',overflow:'auto'});
    detail.div({node_label:'preview',datapath:'.preview',height:'100%',display:'flex',flex_direction:'column'});
    detail.dataController({func:logic+'.select',path:'^.selectedPath',_onBuilt:true});
}

const groups = new WeakMap();
function catalogLogic(binding) {
    if (groups.has(binding)) return groups.get(binding);
    const group = 'catalog_' + randomId();
    function recipeFor(collection,tagName) {
        const component = binding.gramlot.getCollection(collection).components.find(item => item.name === tagName);
        const args = samples[collection]?.[tagName];
        return component.examples[0]?.build ?? (args && (pane => {
            const label = collection === 'buttons' && buttonLabels[tagName];
            const widget = label ? pane[tagName](label,args) : pane[tagName](args);
            if (tagName === 'dropDownButton') widget.menu().menuline({caption:'Example'});
        }));
    }
    const mountedExamples = new WeakMap();
    class Logic {
        switchPage(controller,{page,draggable}) {
            const catalog = controller.parentNode;
            const previous = catalog.getRelativeData('.components.root');
            if (!page || page === 'icons' || page === previous) return;
            const tabs = catalog.value.getNode('tabs');
            const panel = tabs.value.getNode(page);
            const old = tabs.value.getNode(previous);
            const {builder} = catalog;
            const empty = () => new builder.source.constructor(null,builder);
            old.setValue(binding.gramlot.src.prepareSource(empty()));
            const path = panel.getRelativeData('.selectedPath');
            if (path && rootFor(path) !== page) panel.setRelativeData('.selectedPath',null);
            activateRoot(panel,page);
            const fragment = empty();
            componentPanel(builder.wrapSource(fragment),group,draggable);
            const source = binding.gramlot.src.prepareSource(fragment);
            binding.gramlot.src.renderer.validateCandidate(source,{replacingNode:panel});
            panel.setValue(source);
        }
        variant({choice}) { return choice === '' ? null : choice; }
        code(params) { return declaration(params); }
        drag(node,{item,dragValues}) {
            if (!item.attr.tag) return false;
            dragValues['app/widget'] = {tag:item.attr.tag};
        }
        chooseIcons(node,{checked}) {
            const app = binding.gramlot;
            const draft = changeIconDraft(node.getRelativeData('.draft'),checked);
            if (!draft) return;
            const directory = themeDirectory(app.src.renderer.destination.ownerDocument) + 'gramlot-index/phosphor/';
            const projection = iconDraftRows(draft,app._icons,directory);
            node.setRelativeData('.draft',draft);
            node.setRelativeData('.copyStatus','');
            node.setRelativeData('.rows_meta',projection.metadata);
            node.setRelativeData('.rows',projection.rows);
            if (projection.checked !== checked) node.setRelativeData('.checked',projection.checked);
        }
        async checkIconAccess(node) {
            try {
                const allowed = await binding.gramlot.rpc.call('data','canSaveSiteIcons');
                node.setRelativeData('.saveDisabled',!allowed);
                if (!allowed) node.setRelativeData('.copyStatus','Sola lettura · accesso admin richiesto');
            } catch (error) { node.setRelativeData('.copyStatus',error.message); }
        }
        async saveSiteIcons(node) {
            const app = binding.gramlot, doc = app.src.renderer.destination.ownerDocument;
            const selection = iconDraftSelection(node.getRelativeData('.draft'),app._icons,doc);
            try {
                await app.rpc.call('data','saveSiteIcons',{selection});
                app._icons.applySiteConfiguration(selection,doc);
                node.setRelativeData('.copyStatus','Set del sito salvato');
            } catch (error) { node.setRelativeData('.copyStatus','Salvataggio non riuscito: '+error.message); }
        }
        async saveThemePreset(node) {
            const app = binding.gramlot, theme = node.getRelativeData('.theme');
            const preset = {};
            for (const [group,fields] of Object.entries(iconPresetContract.defaults))
                preset[group] = Object.fromEntries(Object.keys(fields).map(key => [key,node.getRelativeData('.'+group+'.'+key)]));
            try {
                validateIconPreset(theme,preset);
                await app.rpc.call('data','saveThemeIconPreset',{theme,preset});
                app._iconPresets.saved(theme,preset);
                node.setRelativeData('.copyStatus','Preset salvato per '+theme);
            } catch (error) { node.setRelativeData('.copyStatus','Salvataggio non riuscito: '+error.message); }
        }
        async copySiteIcons(node) {
            const app = binding.gramlot;
            const text = iconDraftText(node.getRelativeData('.draft'),app._icons,app.src.renderer.destination.ownerDocument);
            try {
                await app.utl.inout.copyText(text);
                node.setRelativeData('.copyStatus','Copiato');
            } catch {
                node.setRelativeData('.copyStatus','Copia non riuscita');
            }
        }
        iconStyle(values) {
            function properties(prefix, state) {
                const [icon,box] = iconStateGroups[state];
                const stroke = values[box+'_border'] ? themeInk(values[box+'_outline']) : 'transparent';
                return prefix+'ink:'+themeInk(values[icon+'_color'])+';'+prefix+'opacity:'+values[icon+'_opacity']/100+';'+
                    prefix+'surface:'+themeInk(values[box+'_background'])+';'+prefix+'outline:'+stroke+';'+
                    prefix+'radius:'+values[box+'_radius']+'px;'+prefix+'padding:'+values[box+'_padding']+'px;';
            }
            const state = values.state ?? 'normal';
            return '--gramlot-icon-original:hidden;--catalog-preview-size:'+values.icon_size+'px;'+
                properties('--catalog-preview-',state)+properties('--catalog-preview-hover-',state === 'normal' ? 'hover' : state);
        }
        showExample(node, {collection, tagName:tag, choice, page}) {
            if (page !== 'examples') return;
            const component = binding.gramlot.getCollection(collection).components.find(item => item.name === tag);
            const example = /^\d+$/.test(choice) && component.examples[choice];
            const target = node.parentNode.staticValue.getNode('body.example');
            if (mountedExamples.get(target) === choice) return;
            const builder = node.builder;
            const fragment = new builder.source.constructor(null, builder);
            const pane = builder.wrapSource(fragment);
            if (example) {
                const live = pane.div({datapath: '.item' + choice, display:'grid', gap:'.5rem'});
                example.build(live);
                const code = pane.details({margin_top:'.75rem'});
                code.summary('JavaScript');
                const {source} = builder.schema[tag]._meta.gramlot_component.examples[choice];
                code.pre(source, codeStyle);
            }
            const source = binding.gramlot.src.prepareSource(fragment);
            binding.gramlot.src.renderer.validateCandidate(source, {replacingNode:target});
            target.setValue(source);
            mountedExamples.set(target,choice);
        }
        testPage(node,{page,collection,tagName}) {
            const target = node.parentNode.staticValue.getNode('test');
            if (page !== 'test' || target.staticValue?.length) return;
            mountPropertyTest(node,target,tagName,recipeFor(collection,tagName),collection,group);
        }
        renderTest(node,{groups,collection,tagName}) {
            renderPropertyTest(node,groups,tagName,recipeFor(collection,tagName));
        }
        widgetStyles(node,{tagName}) {
            const panel = binding.gramlot.dom.getDomNode(node.parentNode);
            const sample = panel.parentElement.querySelector('[data-catalog-sample]');
            const component = panel.ownerDocument.defaultView.customElements.get(tagName).gramlotComponent;
            const release = inspectWidgetStyles(panel, sample, component, values => {
                const rows = new Bag();
                for (const [name,value] of Object.entries(values)) {
                    rows.setItem(name,null,{name,value:value || 'Unset'});
                }
                node.setRelativeData('.cssRows',rows);
            });
            binding.gramlot.src.renderer.onDispose(node.parentNode,release);
        }
        select(node,{path}) {
            const target = node.parentNode;
            if (path && rootFor(path) !== node.getRelativeData('.root')) {
                const tabs = target.parentNode.parentNode;
                tabs.setRelativeData('.selectedPage',rootFor(path));
                return;
            }
            const item = path ? node.getRelativeData('.store').getNode(path,false) : null;
            const builder = node.builder;
            const fragment = new builder.source.constructor(null,builder);
            const pane = builder.wrapSource(fragment);
            if (item) {
                const {caption,description,tag} = item.attr;
                pane.h3(caption,{margin:'0 0 .5rem',overflow_wrap:'anywhere'});
                const section = path.split('.')[0];
                const meta = tag && builder.schema[tag]?._meta?.gramlot_component;
                let reference = pane;
                if (meta) {
                    const tabs = pane.tabContainer({selectedPage:'^.detailPage',default_selectedPage:'reference',
                        tabMode:'underline', flex:1, min_height:0});
                    reference = tabs.contentPane({title:'Reference',pageName:'reference',padding:'.5rem',overflow:'auto'});
                    const {examples} = meta;
                    if (examples) {
                        const panel = tabs.contentPane({title:'Examples',pageName:'examples',
                            padding:'.5rem',overflow:'auto'});
                        const body = panel.div({node_label:'body',datapath:'.examples.' + tag});
                        if (examples.length > 1) {
                            const select = body.select({aria_label:'Example', value:'^.choice', default:'0'});
                            examples.forEach(({title}, index) => select.option(title, {value:String(index)}));
                        } else body.p(examples[0].title);
                        body.div({node_label:'example', margin_top:'.75rem'});
                        panel.dataController({func:group+'.showExample', collection:section, tagName:tag,
                            page:'^.detailPage', choice:examples.length > 1 ? '^.examples.'+tag+'.choice' : '0', _onBuilt:true});
                    }
                    const test = tabs.contentPane({title:'Test',pageName:'test',padding:'.5rem',overflow:'auto'});
                    test.div({node_label:'test',datapath:'.test.' + tag});
                    test.dataController({func:group+'.testPage',page:'^.detailPage',collection:section,tagName:tag,_onBuilt:true});
                }
                disclosure(reference,'Description',{open:true}).p(description,{margin:0,white_space:'pre-wrap'});
                if (tag || snippets[section] || notes.collections[section]?.example) {
                    componentPreview(disclosure(reference,'Preview',{open:true}),section,tag,node,group);
                }
                if (meta) {
                    describeProperties(disclosure(reference,'Properties'), propertyGroups(meta));
                    node.setRelativeData('.preview.cssRows',new Bag());
                    const panel = disclosure(reference,'CSS variables',{'data-variant':'^.variant'});
                    const live = Boolean(samples[section]?.[tag]);
                    panel.p(live ? 'Theme values on the preview widget.' : 'Theme values in this catalog.');
                    const frame = panel.frameGrid({storepath:'.cssRows',rowMode:'attributes',searchOn:'Variable:name',
                        height:'16rem',emptyText:'No CSS variable references found.'});
                    frame.grid.setAttr({_workspace_path:'.gridWorkspace'});
                    const columns = frame.grid.struct();
                    columns.column({field:'name',name:'Variable',width:'64%',white_space:'normal'});
                    columns.column({field:'value',name:'Value',white_space:'normal'});
                    panel.dataController({func:group+'.widgetStyles',tagName:builder.schema[tag]._meta.render_tag,_onBuilt:true});
                }
            } else pane.p('Select a group or an item to see its details.');
            const preview = target.value.getNode('preview');
            const source = binding.gramlot.src.prepareSource(fragment);
            binding.gramlot.src.renderer.validateCandidate(source,{replacingNode:preview});
            preview.setValue(source);
        }
    }
    binding.logicRegistry.register(Logic,{group,resource:'gramlot:catalog'});
    groups.set(binding,group);
    return group;
}

export const GramlotCatalog = defineComponent({
    examples:[{
        title: "Browse a second catalog",
        build(pane) {
            pane.gramlotCatalog({datapath:'.browser',height:'320px'});
        }
    }],
    name:'gramlotCatalog', tag:'gramlot-catalog',base:Container,sourceContext:true,subTags:'*',
    parameters:{draggable:{dtype:'B',default:false}},
    implementation:Base => class extends Base {
        #context;
        #loadPreset = () => loadIconPreset(this.#context.sourceNode,this.#context.sourceNode.rootBuilder.binding.gramlot._iconPresets);
        disconnectedCallback() { this.ownerDocument.removeEventListener('gramlot:icon-theme',this.#loadPreset); }
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = ':host{height:100%;min-height:0}.control-box{height:100%;min-height:0}';
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context = context; }
        connectedCallback() {
            const node = this.#context.sourceNode;
            this.ownerDocument.addEventListener('gramlot:icon-theme',this.#loadPreset);
            if (node.staticValue?.getNode('tabs')) { this.#loadPreset(); return; }
            if (!node.getAttr('datapath')) throw new TypeError('gramlotCatalog requires its own datapath');
            const {builder} = node, binding = node.rootBuilder.binding, app = binding.gramlot;
            const logic = catalogLogic(binding);
            const fragment = new builder.source.constructor(null,builder);
            const tabs = builder.wrapSource(fragment).tabContainer({node_label:'tabs',height:'100%',selectedPage:'^.selectedPage'});
            const scope = node.getRelativeData('.components.scope');
            const available = roots.filter(([key]) => scope == null || components(app,builder,key,scope).length);
            const initial = node.getRelativeData('.components.selectedPath');
            const requested = node.getRelativeData('.selectedPage');
            const preferred = available.some(([key]) => key === 'gramlot') ? 'gramlot' : available[0][0];
            const active = initial ? rootFor(initial) : requested && requested !== 'icons' ? requested : preferred;
            if (!available.some(([key]) => key === active)) throw new Error(`Unavailable catalog root: ${active}`);
            node.setRelativeData('.components.root',active);
            node.setRelativeData('.components.store',components(app,builder,active,scope));
            node.setRelativeData('.selectedPage',requested ?? active);
            for (const [key,title] of available) {
                const panel = tabs.borderContainer({pageName:key,node_label:key,title,datapath:'.components',height:'100%'});
                if (key === active) componentPanel(panel,logic,this.parameters.draggable);
            }
            iconsPage(tabs,node,app,logic);
            builder.wrapSource(fragment).dataController({func:logic+'.switchPage',page:'^.selectedPage',
                draggable:this.parameters.draggable,_onBuilt:true});
            const source = app.src.prepareSource(fragment);
            app.src.renderer.validateCandidate(source);
            node.setValue(source);
        }
    }
});
