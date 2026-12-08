/** A page-local picker. Selection is Data. Only trusted, self-contained recipes create live examples. */
import {Bag, BagResolver} from '@genrojs/bag';
import {SvgBuilder} from '@genrojs/builders';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {randomId} from '../random-id.js';
import {THEMES} from '../index-theme.js';
import {catalogueAllows} from '../visual-editor-catalogue.js';
import {searchField} from '../search-field.js';
import {appearanceStyles, paletteStyles, themeTokens} from '../index-page-styles.js';
import {densityStyles} from '../density.js';
import standardIcons from '../../themes/gramlot-index/icons.json' with {type:'json'};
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

const roots = [['gramlot', 'Gramlot', 'applications'], ['html', 'HTML', 'code'], ['svg', 'SVG', 'image']];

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

function resources(app) {
    const store = new Bag();
    function branch(name, caption, description, values, labels = {}) {
        store.setItem(name, new CatalogBranch(() => values().map(key => [key, {
            caption:Object.hasOwn(labels, key) ? labels[key] : key, description, resource:key
        }])), {caption, description});
    }
    branch('appearances','Theme','Material surfaces and controls.', () => Object.keys(appearanceStyles), {
        base:'Filled', tonal:'Tonal', outlined:'Outlined', elevated:'Elevated'
    });
    const density = {caption:'Density', description:'Control height and spacing.'};
    store.setItem('densities', new CatalogBranch(() => Object.keys(densityStyles).map(key => {
        const level = Number(key);
        const caption = level > 0 ? '+' + level : key.replace('-', '−');
        return [key, {caption, description:density.description, resource:level}];
    }), ([,a],[,b]) => a.resource - b.resource), density);
    branch('palettes','Palette','Colors shared by all themes.', () => Object.keys(paletteStyles), {
        default:'Blue', indigo:'Indigo', purple:'Purple', green:'Green',
        teal:'Teal', orange:'Orange', red:'Red', neutral:'Neutral'
    });
    branch('themes','Mode','Color mode for the page.', () => [...THEMES]);
    branch('styles','Styles','Semantic CSS properties inherited by the catalog.',
        () => [...new Set(themeTokens.match(/--(?:gramlot|md-(?:sys|comp))-[\w-]+(?=\s*:)/g))]);
    branch('icons','Icons','Standard icons and names registered on this page.',
        () => [...Object.keys(standardIcons), ...Object.keys(app._icons.definitions())]);
    return store;
}

// The same parameters drive the fragment and its displayed Python declaration.
// Never instantiate arbitrary tags from a grammar: they may need services, a parent, or a user gesture.
const samples = {
    inputs: {
        textbox:{value:'^.text', placeholder:'Type here'}, checkbox:{value:'^.checked', label:'Enabled'},
        numberTextBox:{value:'^.number', default:12}, horizontalSlider:{value:'^.level', min:0, max:100, default:65, showValue:true},
        starRating:{value:'^.rating', default:3}, colorpicker:{value:'^.color', default:'#456bc4'},
        passwordbox:{value:'^.password', placeholder:'Password'}, textBoxArea:{value:'^.text', placeholder:'Type here'},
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
        const attrs = variants ? {...args,variant:'^.variant'} : args;
        const widget = buttonLabel ? host[name](buttonLabel,attrs) : host[name](attrs);
        if (dropdown) widget.menu().menuline({caption:'Example'});
    }
    const prefix = svg ? 'root.svg(viewBox="0 0 100 80")' : 'root';
    const params = args ? Object.entries(args).map(([key,v]) => key + '=' +
        (typeof v === 'boolean' ? v ? 'True' : 'False' : JSON.stringify(v))) :
        Object.entries(meta?.parameters ?? {}).filter(([,spec]) => spec.required).map(([key]) => key + '=...');
    if (buttonLabel) params.unshift(JSON.stringify(buttonLabel));
    if (!args) pane.small('Declaration only. Add the required context before using this element.');
    const snippet = {call:`${prefix}.${name}`,params:args || params.length ? params.join(', ') : '...',
        tail:dropdown ? '.menu().menuline(caption="Example")' : ''};
    if (variants) {
        pane.dataFormula({result_path:'.code',func:group+'.code',...snippet,variant:'^.variant',_onBuilt:true});
        pane.pre('^.code',codeStyle);
    } else pane.pre(declaration(snippet),codeStyle);
}

function resourcePreview(pane, section, name, host) {
    if (name == null) return;
    if (section === 'icons') {
        pane.button(name,{icon:name,icon_size:30});
        pane.pre(`icon="${name}"`);
    } else if (section === 'styles') {
        const value = host.ownerDocument.defaultView.getComputedStyle(host).getPropertyValue(name).trim();
        if (host.ownerDocument.defaultView.CSS.supports('color', value)) {
            pane.div({background:`var(${name})`,height:'60px',border:'var(--gramlot-border-width,1px) solid var(--gramlot-border)'});
        }
        pane.pre(`var(${name})\n${value}`,{white_space:'pre-wrap'});
    } else {
        const mode = section === 'themes' && name !== 'auto' ? ` data-theme="${name}"` : '';
        const settings = {appearances:'appearance', densities:'density', palettes:'palette', themes:'theme'};
        const css = [
            themeTokens,
            appearanceStyles[section === 'appearances' ? name : 'base'],
            paletteStyles[section === 'palettes' ? name : 'default'],
            densityStyles[section === 'densities' ? name : 0]
        ].join('\n');
        pane.html_iframe({title:'Theme sample',sandbox:'',width:'100%',height:'140px',border:0,
            srcdoc:`<!doctype html><html${mode}><style>${css}
            body{font-family:var(--gramlot-font-ui);font-size:var(--gramlot-field-font-size);color:var(--gramlot-ink);background:var(--gramlot-background)}
            article{background:var(--gramlot-surface);border:var(--gramlot-border-width,1px) solid var(--gramlot-border);border-radius:var(--gramlot-radius)}
            article>*{display:flex;align-items:center;box-sizing:border-box;min-height:var(--gramlot-field-height);padding:var(--gramlot-field-padding)}
            strong{background:var(--gramlot-selected)}</style>
            <article><span>Sample panel</span><strong>Selected item</strong></article></html>`});
        pane.pre(`${settings[section]}=${JSON.stringify(name)}`);
    }
}

const groups = new WeakMap();
function catalogLogic(binding) {
    if (groups.has(binding)) return groups.get(binding);
    const group = 'catalog_' + randomId();
    class Logic {
        activeRoot({root, key}) { return root === key; }
        chooseRoot(node) {
            const key = node.getAttr('code');
            if (node.getRelativeData('.root') === key) return;
            node.setRelativeData('.selectedPath', null);
            activateRoot(node, key);
        }
        variant({choice}) { return choice === '' ? null : choice; }
        code(params) { return declaration(params); }
        drag(node,{item,dragValues}) {
            if (!item.attr.tag) return false;
            dragValues['app/widget'] = {tag:item.attr.tag};
        }
        select(node,{path,tab}) {
            const target = node.parentNode;
            if (tab === 'components' && path && rootFor(path) !== node.getRelativeData('.root')) {
                activateRoot(node, rootFor(path));
            }
            const item = path ? node.getRelativeData('.store').getNode(path,false) : null;
            const builder = node.builder;
            const fragment = new builder.source.constructor(null,builder);
            const pane = builder.wrapSource(fragment);
            if (item) {
                const {caption,description,tag,resource} = item.attr;
                pane.h3(caption,{margin:'0 0 .5rem',overflow_wrap:'anywhere'});
                pane.p(description,{margin:'0 0 1rem',white_space:'pre-wrap'});
                const section = path.split('.')[0];
                if (tab === 'components') componentPreview(pane,section,tag,node,group);
                else resourcePreview(pane,section,resource,binding.gramlot.dom.getDomNode(target));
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
    name:'gramlotCatalog', tag:'gramlot-catalog',base:Container,sourceContext:true,subTags:'*',
    parameters:{draggable:{dtype:'B',default:false}},
    implementation:Base => class extends Base {
        #context;
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = ':host{height:100%;min-height:0}.control-box{height:100%;min-height:0}';
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context = context; }
        connectedCallback() {
            const node = this.#context.sourceNode;
            if (node.staticValue?.getNode('tabs')) return;
            if (!node.getAttr('datapath')) throw new TypeError('gramlotCatalog requires its own datapath');
            const {builder} = node, binding = node.rootBuilder.binding, app = binding.gramlot;
            const logic = catalogLogic(binding);
            const fragment = new builder.source.constructor(null,builder);
            const tabs = builder.wrapSource(fragment).tabContainer({node_label:'tabs',height:'100%',selectedPage:'^.selectedPage'});
            const scope = node.getRelativeData('.components.scope');
            const available = roots.filter(([key]) => scope == null || components(app,builder,key,scope).length);
            const initial = node.getRelativeData('.components.selectedPath');
            const active = initial ? rootFor(initial) : available[0][0];
            if (!available.some(([key]) => key === active)) throw new Error(`Unavailable catalog root: ${active}`);
            node.setRelativeData('.components.root', active);
            for (const [tab,title,store] of [['components','Components',components(app,builder,active,scope)],
                ['resources','Visual resources',resources(app)]]) {
                node.setRelativeData(`.${tab}.store`,store);
                const page = tabs.borderContainer({pageName:tab,node_label:tab,title,datapath:'.'+tab,height:'100%'});
                const left = page.contentPane({region:'left',width:'40%',minSize:110,splitter:true,
                    display:'flex',flex_direction:'column',padding:'6px',gap:'6px'});
                if (tab === 'components') {
                    const bar = left.menu({presentation:'bar', labelPosition:'tooltip', icon_size:20,
                        aria_label:'Component roots', flex_shrink:0});
                    for (const [key,caption,icon] of available) {
                        left.dataFormula({result_path:'.active.'+key, func:logic+'.activeRoot', root:'^.root', key, _onBuilt:true});
                        bar.menuline({caption, icon, tooltip:caption, checked:'^.active.'+key,
                            action:logic+'.chooseRoot', code:key});
                    }
                }
                const label = 'Search ' + title.toLowerCase();
                searchField(left, '^.searchText', label, {clearLabel:'Clear ' + label.toLowerCase()})
                    .setAttr({flex_shrink:0});
                const drag = tab === 'components' && this.parameters.draggable;
                left.tree({node_label:'tree',storepath:'.store',labelAttribute:'caption',hideValues:true,searchText:'^.searchText',
                    selectedPath:'^.selectedPath',flex:1,min_height:0,overflow:'auto',
                    ...(drag ? {draggable:true,dragTags:'widget',effectAllowed:'copy',onDrag:logic+'.drag'} : {})});
                const detail = page.contentPane({region:'center',padding:'1rem',overflow:'auto'});
                detail.div({node_label:'preview',datapath:'.preview'});
                detail.dataController({func:logic+'.select',path:'^.selectedPath',tab,_onBuilt:true});
            }
            const source = app.src.prepareSource(fragment);
            app.src.renderer.validateCandidate(source);
            node.setValue(source);
        }
    }
});
