import {catalogModule} from '../catalogue-scope.js';
import {defineComponent} from './registry.js';
import {Container} from './container.js';

export const GramlotCatalog = defineComponent({
    name:'gramlotCatalog', tag:'gramlot-catalog',base:Container,sourceContext:true,subTags:'*',
    parameters:{draggable:{dtype:'B',default:false}},
    implementation:Base => class extends Base {
        #context;
        #revision = 0;
        #catalog;
        #observer;
        #loadPreset = () => this.#catalog.loadIconPreset(this.#context.sourceNode,this.#context.sourceNode.rootBuilder.binding.gramlot._iconPresets);
        disconnectedCallback() { ++this.#revision; this.#observer.disconnect(); this.ownerDocument.removeEventListener('gramlot:icon-theme',this.#loadPreset); }
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = ':host{height:100%;min-height:0}.control-box{height:100%;min-height:0}';
            this.shadowRoot.append(style);
        }
        setSourceContext(context) { this.#context = context; }
        connectedCallback() {
            const revision = ++this.#revision;
            this.#observer = new this.ownerDocument.defaultView.IntersectionObserver(entries => {
                if (revision !== this.#revision || !entries.some(entry => entry.isIntersecting)) return;
                this.#observer.disconnect();
                this.#open(revision);
            });
            this.#observer.observe(this);
        }
        async #open(revision) {
            const node = this.#context.sourceNode;
            if (!node.getAttr('datapath')) throw new TypeError('gramlotCatalog requires its own datapath');
            const url = catalogModule(this.ownerDocument);
            const catalog = await import(url.href);
            if (revision !== this.#revision || !this.isConnected) return;
            catalog.loadStyles(this.ownerDocument);
            this.#catalog = catalog;
            this.ownerDocument.addEventListener('gramlot:icon-theme',this.#loadPreset);
            if (node.staticValue?.getNode('tabs')) { this.#loadPreset(); return; }
            catalog.mount(node, this.parameters.draggable);
        }
    }
});
