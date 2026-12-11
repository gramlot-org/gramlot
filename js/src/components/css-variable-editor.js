import {Bag} from '@genrojs/bag';
import catalog from '../../themes/css_variables.json' with {type:'json'};
import metadata from '../../themes/css_variables_meta.json' with {type:'json'};
import {watchTheme} from '../theme.js';
import {randomId} from '../random-id.js';
import {Container} from './container.js';
import {defineComponent} from './registry.js';

function variablePaths(catalog) {
    const paths = new Map();
    function visit(group, parents) {
        for (const [key, entry] of Object.entries(group)) {
            const segments = [...parents, key];
            if (key.startsWith('--')) paths.set(key, {...entry, path:segments.join('›')});
            else visit(entry, segments);
        }
    }
    visit(catalog, []);
    return paths;
}

// Declarations without a document-wide value retain their selector and enclosing conditions.
function collectScoped(rules, scope, computed, result, targets) {
    for (const rule of rules) {
        const context = rule.selectorText ?? rule.cssText.split('{', 1)[0].trim();
        if (rule.style) {
            for (const name of Array.from(rule.style)) {
                if (name.startsWith('--') && !Object.hasOwn(computed, name)) {
                    const key = JSON.stringify([...scope, context, name]);
                    result[key] = rule.style.getPropertyValue(name).trim();
                    targets.set(key, rule.style);
                }
            }
        }
        if (rule.cssRules?.length) collectScoped(rule.cssRules, [...scope, context], computed, result, targets);
    }
}

function readVariables(doc, targets) {
    const style = doc.defaultView.getComputedStyle(doc.documentElement);
    const computed = Object.fromEntries(Array.from(style).filter(name => name.startsWith('--'))
        .sort().map(name => [name, style.getPropertyValue(name).trim()]));
    targets.clear();
    const result = {...computed};
    const root = new URL(doc.documentElement.getAttribute('data-gramlot-theme-root') ?? '/themes/', doc.baseURI);
    for (const sheet of doc.styleSheets) {
        if (sheet.disabled || sheet.media?.mediaText === 'not all') continue;
        if (sheet.href && !sheet.href.startsWith(root.href)) continue;
        if (sheet.href && new URL(sheet.href).origin !== doc.location.origin) continue;
        const source = sheet.href ? sheet.href.slice(root.href.length) : 'Page styles';
        collectScoped(sheet.cssRules, [source], computed, result, targets);
    }
    return result;
}

const properties = {
    length:'width', time:'transition-duration', image:'background-image', shadow:'box-shadow',
    number:'opacity', 'easing-function':'transition-timing-function'
};

function cellOptions(spec, value) {
    if (spec?.choices && spec.choices.map(String).includes(value)) {
        return {editor:'filteringSelect', choices:spec.choices.join(',')};
    }
    if (spec?.type === 'opacity' && value !== '' && Number.isFinite(Number(value))) {
        return {editor:'horizontalSlider', minimum:spec.min, maximum:spec.max, step:0.001};
    }
    if (spec?.type === 'color' && /^#[0-9a-f]{6}$/i.test(value)) return {editor:'colorpicker'};
    if (spec?.type === 'font-weight') {
        return {editor:'comboBox', choices:'100,200,300,400,500,600,700,800,900,normal,bold'};
    }
    const units = spec?.units ?? (['length','line-height','border-radius','padding','gap'].includes(spec?.type)
        ? ['px','rem','em','%'] : null);
    const magnitude = units && /^([+-]?(?:\d+\.?\d*|\.\d+))(?:[a-z%]+)?$/i.exec(value);
    if (magnitude) return {editor:'comboBox', choices:units.map(unit => magnitude[1] + unit).join(',')};
    return {editor:'textbox'};
}

const paths = variablePaths(catalog);
const groups = new WeakMap();

// Grid validation callbacks receive the Source of the individual cell editor.
function variableLogic(binding) {
    if (groups.has(binding)) return groups.get(binding);
    const group = 'css_variables_' + randomId();
    function field(node) {
        const {row} = node.rowField(node.absDatapath(node.getAttr('value')));
        let owner = node;
        while (owner.nodeTag !== 'cssVariableEditor') owner = owner.parentNode;
        return {row, host:binding.gramlot.dom.getDomNode(owner)};
    }
    class Logic {
        validate(node, {value}) {
            const {row,host} = field(node);
            return host.validateVariable(row, value);
        }
        apply(node, {value}) {
            const {row,host} = field(node);
            host.applyVariable(row, value);
        }
    }
    binding.logicRegistry.register(Logic, {group, resource:'gramlot:systools'});
    groups.set(binding, group);
    return group;
}

export const CssVariableEditor = defineComponent({
    name:'cssVariableEditor', tag:'gramlot-css-variable-editor', base:Container, sourceContext:true, subTags:'*',
    doc:'Browse and edit theme CSS variables in a searchable hierarchical Grid. Omit variables to show all or supply a list of CSS property names.',
    parameters:{variables:{
        annotation:{kind:'generic', origin:{kind:'type',module:'builtins',name:'list'}, arguments:[{kind:'dtype',dtype:'T'}]},
        nullable:true, default:null, binding:'read'
    }},
    examples:[{
        title:'Edit the border width',
        build(pane) { pane.cssVariableEditor({variables:['--gramlot-border-width'], height:'14rem'}); }
    }],
    implementation:Base => class extends Base {
        #context;
        #release;
        #filter;
        #entries = new Map();
        #targets = new Map();
        #read = () => readVariables(this.ownerDocument, this.#targets);
        #refresh = () => this.#publish(this.#read());
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = ':host{height:24rem}.control-box{height:100%;min-height:0}';
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context = context; }
        projectAttributes(attrs,adapt) {
            const rest = super.projectAttributes(attrs,adapt);
            if (this.#release && this.#filter !== JSON.stringify(this.parameters.variables)) this.#refresh();
            return rest;
        }
        connectedCallback() {
            const node = this.#context.sourceNode;
            const {builder} = node;
            const data = node.workspaceDatapath;
            node.data.setItem(data+'.rows_meta', new Bag(metadata));
            this.#refresh();
            if (!node.staticValue?.getNode('body')) {
                const group = variableLogic(node.rootBuilder.binding);
                const fragment = new builder.source.constructor(null,builder);
                const body = builder.wrapSource(fragment).div({node_label:'body', datapath:data, height:'100%'});
                const frame = body.frameGrid({storepath:'.rows', rowMode:'attributes', searchOn:true, height:'100%'});
                const columns = frame.grid.struct();
                columns.column({field:'path', name:'Variable', hierarchical:'›', width:'60%'});
                columns.column({field:'value', name:'Value', white_space:'normal', edit:{
                    tag:'=#ROW.editor', values:'=#ROW.choices', min:'=#ROW.minimum', max:'=#ROW.maximum',
                    step:'=#ROW.step', validate_call:group+'.validate', validate_onAccept:group+'.apply'
                }});
                const {src} = node.rootBuilder.binding.gramlot;
                const source = src.prepareSource(fragment);
                src.renderer.validateCandidate(source);
                node.setValue(source);
            }
            this.#release = watchTheme(this, this.#read, values => this.#publish(values));
            this.ownerDocument.addEventListener('gramlot:css-variable-preview', this.#refresh);
        }
        disconnectedCallback() {
            this.#release?.();
            this.#release = null;
            this.ownerDocument.removeEventListener('gramlot:css-variable-preview', this.#refresh);
        }
        #publish(values) {
            const list = this.parameters.variables;
            if (list != null && !Array.isArray(list)) throw new TypeError('cssVariableEditor variables requires a list of CSS variable names');
            this.#filter = JSON.stringify(list);
            const filter = list == null ? null : new Set(list);
            const rows = new Bag();
            this.#entries.clear();
            for (const [key,value] of Object.entries(values)) {
                const scoped = !key.startsWith('--');
                const scope = scoped ? JSON.parse(key) : [];
                const name = scoped ? scope.at(-1) : key;
                if (filter && !filter.has(name)) continue;
                const spec = paths.get(name);
                const label = scoped ? 'scope_' + encodeURIComponent(key).replaceAll('.', '%2E') : key;
                const path = scoped ? ['Scoped declarations', ...scope].join('›') : spec?.path ?? 'Other›' + key;
                this.#entries.set(label, {key,name,spec,value});
                const options = cellOptions(spec, value);
                rows.setItem(label, null, {path,value:options.editor === 'horizontalSlider' ? Number(value) : value,...options});
            }
            const node = this.#context.sourceNode;
            node.data.setItem(node.workspaceDatapath+'.rows', rows);
        }
        validateVariable(row, value) {
            const {spec} = this.#entries.get(row);
            const text = String(value ?? '').trim();
            if (!text) return {errorcode:'empty', message:'Enter a CSS value.'};
            if (spec?.choices && !spec.choices.map(String).includes(text)) return {errorcode:'choice', message:'Choose a listed value.'};
            if (spec?.type && !this.ownerDocument.defaultView.CSS.supports(properties[spec.type] ?? spec.type, text)) {
                return {errorcode:'css', message:'Invalid CSS value for ' + spec.type + '.'};
            }
            return true;
        }
        applyVariable(row, value) {
            const entry = this.#entries.get(row);
            const text = String(value).trim();
            if (entry.value === text) return;
            const doc = this.ownerDocument;
            const style = entry.key === entry.name ? doc.documentElement.style : this.#targets.get(entry.key);
            style.setProperty(entry.name, text, style.getPropertyPriority(entry.name));
            queueMicrotask(() => doc.dispatchEvent(new doc.defaultView.Event('gramlot:css-variable-preview')));
        }
    }
});
