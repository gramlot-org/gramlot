import {Gramlot} from './gramlot.js';
import {GramlotBuilder} from './builder/gramlot-builder.js';
import {GramlotBuilderBag} from './builder/source.js';
import {bundledCollections} from './bundled-collections.js';
import {readGrmlt} from './documents.js';
import {HorizontalSlider, VerticalSlider, Textbox} from './components/inputs.js';

function activate(names) {
    const active = new Set();
    function add(collection) {
        if (active.has(collection)) return;
        for (const dependency of collection.dependencies) add(dependency);
        active.add(collection);
    }
    for (const name of names?.split(/\s+/).filter(Boolean) ?? []) {
        const collection = bundledCollections.find(item => item.name === name);
        if (!collection) throw new Error('Unknown Gramlot collection: ' + name);
        add(collection);
    }
    return [...active];
}

function scope(value) {
    if (!/^[A-Za-z_]\w*$/.test(value ?? '') || Object.hasOwn(Object.prototype, value))
        throw new Error('Expected a simple datapath');
    return value;
}

function readBlock(text) {
    const {source, data} = readGrmlt(text);
    if (data !== null || !(source instanceof GramlotBuilderBag) ||
        source.getNodes().length !== 1 || source.getNodes()[0].label !== 'pageRoot')
        throw new Error('Expected a single pageRoot Source with inline defaults');
    return source;
}

// Share bytes, never live nodes. Evict failures so the same URL can be retried.
function acquire(files, element) {
    const url = new URL(element.getAttribute('src'), element.baseURI);
    if (url.origin !== element.ownerDocument.location.origin || !/^https?:$/.test(url.protocol) ||
        !url.pathname.endsWith('.grmlt')) throw new Error('Expected a same-origin .grmlt URL');
    const key = url.href;
    let file = files.get(key);
    if (!file) {
        const controller = new AbortController();
        file = {users:0, controller};
        files.set(key, file);
        file.text = fetch(url, {redirect:'error', signal:controller.signal}).then(async response => {
            if (!response.ok) throw new Error('Document unavailable (' + response.status + ')');
            return response.text();
        }).catch(error => {
            if (files.get(key) === file) files.delete(key);
            throw error;
        });
    }
    file.users++;
    return {
        async read() {
            const text = await file.text;
            try { return readBlock(text); }
            catch (error) {
                if (files.get(key) === file) files.delete(key);
                throw error;
            }
        },
        release() {
            if (--file.users === 0) {
                file.controller.abort();
                if (files.get(key) === file) files.delete(key);
            }
        }
    };
}

function attributes(element, component) {
    const attrs = {};
    for (const {name, value} of element.attributes) {
        if (name === 'datapath') attrs.datapath = scope(value);
        else if (['lbl','placeholder'].includes(name)) attrs[name] = value;
        else if (['live','disabled','readonly','thin','show-value'].includes(name)) {
            if (!['','true','false'].includes(value)) throw new Error('Invalid boolean ' + name);
            attrs[name === 'show-value' ? 'showValue' : name] = value !== 'false';
        } else if (['min','max','step','default','value'].includes(name)) {
            if (component === Textbox || /^[=^]/.test(value)) attrs[name] = value;
            else {
                if (!value.trim() || !Number.isFinite(Number(value))) throw new Error('Invalid number ' + name);
                attrs[name] = Number(value);
            }
        }
    }
    return attrs;
}

/** One Data space per host document. The document author trusts the code in each Source. */
export function installEmbedded(document, names) {
    const collections = activate(names);
    const realm = document.defaultView;
    const app = new Gramlot({embedded:true, element:document.createElement('div'), transport:false, collections});
    const builder = () => new GramlotBuilder(null, {collections});
    app.src.startSource(builder().source);
    const branches = app.src.source.getItem('main');
    const renderer = app.src.renderer;
    const files = new Map();
    let sequence = 0;
    function mount(candidate, destination, host) {
        const source = app.src.prepareSource(candidate.source);
        renderer.validateCandidate(source);
        const label = 'embedded_' + ++sequence;
        renderer.embedFragment(branches, label, source, destination, host);
        return () => branches.popNode(label);
    }

    class GramlotGrmlt extends realm.HTMLElement {
        static observedAttributes = ['src','datapath'];
        #pending;
        #active;
        #remove;
        #fallback;
        connectedCallback() {
            this.#fallback = [...this.children].filter(child => !child.hidden);
            this.#load();
        }
        attributeChangedCallback(name, before, after) {
            if (this.isConnected && this.#fallback && before !== after) this.#load();
        }
        disconnectedCallback() {
            this.#pending?.release();
            this.#pending = null;
            this.#remove?.();
            this.#remove = null;
            this.#active?.release();
            this.#active = null;
            for (const child of this.#fallback) child.hidden = false;
            this.#fallback = null;
            this.removeAttribute('aria-busy');
            this.removeAttribute('data-status');
        }
        openInspector() { return app.dev.openInspector(); }
        async #load() {
            this.#pending?.release();
            this.#pending = null;
            this.setAttribute('aria-busy','true');
            let request = null;
            try {
                const path = scope(this.getAttribute('datapath'));
                request = this.#pending = acquire(files, this);
                const source = await request.read();
                if (request !== this.#pending) return;
                const candidate = builder();
                candidate.root.div({datapath:path}).setValue(source);
                const remove = mount(candidate, this);
                this.#remove?.();
                this.#active?.release();
                this.#active = request;
                this.#remove = remove;
                for (const child of this.#fallback) child.hidden = true;
            } catch (error) {
                if (request !== this.#pending) return;
                request?.release();
                this.#finish('error', {detail:error.message});
                return;
            }
            this.#finish('load');
        }
        #finish(type, init) {
            this.#pending = null;
            this.removeAttribute('aria-busy');
            this.setAttribute('data-status', type === 'load' ? 'ready' : 'error');
            this.dispatchEvent(new realm.CustomEvent(type, init));
        }
    }
    realm.customElements.define('gramlot-grmlt', GramlotGrmlt);

    if (app.getCollection('inputs')) {
        const components = new Map([HorizontalSlider,VerticalSlider,Textbox].map(item => [item.tag,item]));
        const selector = [...components.keys()].join(',');
        const controls = new Map();
        function attach(element) {
            if (!element.isConnected || controls.has(element) || renderer.elements.has(element) || element.pageContext?.isActive()) return;
            try {
                const component = components.get(element.localName);
                const candidate = builder();
                candidate.root[component.name](attributes(element, component));
                const remove = mount(candidate, element.parentNode, element);
                controls.set(element, remove);
                element.dispatchEvent(new realm.Event('load'));
            } catch (error) {
                element.dispatchEvent(new realm.CustomEvent('error',{detail:error.message}));
            }
        }
        const observer = new realm.MutationObserver(changes => {
            for (const [element, remove] of controls) {
                const box = renderer.elements.get(element).presentation;
                if (element.isConnected && box.contains(element)) continue;
                if (box.contains(element)) box.before(element);
                remove();
                controls.delete(element);
            }
            for (const change of changes) for (const node of change.addedNodes) {
                if (node.nodeType !== 1 || !node.isConnected) continue;
                if (node.matches(selector)) attach(node);
                node.querySelectorAll(selector).forEach(attach);
            }
        });
        document.querySelectorAll(selector).forEach(attach);
        observer.observe(document, {subtree:true, childList:true});
        app.abort.signal.addEventListener('abort', () => observer.disconnect(), {once:true});
    }
    return app;
}
