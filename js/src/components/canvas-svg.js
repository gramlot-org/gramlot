import {Bag} from '@genrojs/bag';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {randomId} from '../random-id.js';

const defaultStep = 10;
const groups = new WeakMap();

// Resolve the current SVG at command time, including after a Source replacement.
function movement(canvas) {
    const svg = canvas.value.getNodes().find(child => child.nodeTag === 'svg');
    return canvas.rootBuilder.binding.gramlot.src.renderer.records.get(svg)?.movement;
}

function toolbarLogic(binding) {
    if (!groups.has(binding)) {
        const group = `canvasSvg_${randomId()}`;
        class Logic {
            zoomOut(node) { movement(node.parentNode.parentNode)?.zoomBy(0.8); }
            zoomIn(node) { movement(node.parentNode.parentNode)?.zoomBy(1.25); }
            undo(node) { movement(node.parentNode.parentNode)?.undo(); }
            redo(node) { movement(node.parentNode.parentNode)?.redo(); }
            restoreLayout(node) { movement(node.parentNode.parentNode)?.restoreLayout(); }
            grid(node) { node.setRelativeData('.grid', !node.getRelativeData('.grid')); }
            snap(node) { node.setRelativeData('.snap', !node.getRelativeData('.snap')); }
        }
        binding.logicRegistry.register(Logic, {group, resource:'gramlot:canvasSvg'});
        groups.set(binding,group);
    }
    return groups.get(binding);
}

/** A scrolling viewport for one ordinary Source SVG. The toolbar owns no geometry. */
export const CanvasSvg = defineComponent({
    name:'canvasSvg', tag:'gramlot-canvas-svg', base:Container, sourceContext:true, subTags:'*',
    parameters:{gridStep:{dtype:'R',binding:'twoWay',default:defaultStep}},
    examples:[{
        title:'Move a circle on a grid',
        build(pane) {
            const canvas = pane.canvasSvg({height:'240px'});
            const svg = canvas.svg({movable:true,width:640,height:320,viewBox:'0 0 640 320'});
            svg.g({movable:true,moveId:'A',transform:'translate(100 80)'}).circle({r:18,fill:'teal'});
        }
    }],
    implementation:Base => class extends Base {
        #node;
        #context;
        #registration;
        #observer;
        #slot;

        constructor() {
            super();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = `
                :host{min-height:0}
                .control-box{height:100%;display:flex;flex-direction:column}
                ::slotted(gramlot-menu){flex:none;background:var(--gramlot-surface-subtle,Canvas);border-bottom:1px solid var(--gramlot-border,ButtonBorder)}
                .viewport{flex:1;min-height:0;overflow:auto}
                ::slotted(svg){display:block;max-width:none}
                .grid .viewport{
                    background-attachment:local;
                    --line:color-mix(in srgb,currentColor 10%,transparent);
                    background-image:linear-gradient(to right,var(--line) 1px,transparent 1px),
                                     linear-gradient(to bottom,var(--line) 1px,transparent 1px);
                    background-size:var(--step-x) var(--step-y);
                    background-position:var(--origin-x) var(--origin-y);
                }`;
            const bar = doc.createElement('slot');
            bar.name = 'toolbar';
            const view = doc.createElement('div');
            view.className = 'viewport';
            this.#slot = doc.createElement('slot');
            this.#slot.addEventListener('slotchange', () => this.#observe());
            view.append(this.#slot);
            this.controlBox.replaceChildren(bar,view);
            this.shadowRoot.append(style);
        }

        setSourceContext(context) {
            this.#context = context;
            this.#node = context.sourceNode;
        }

        get #state() { return this.#node.data.getItem(this.#node.workspaceDatapath); }

        projectAttributes(attrs,adapt) {
            const rest = super.projectAttributes(attrs,adapt);
            const step = this.parameters.gridStep;
            if (!Number.isFinite(step) || step <= 0) throw new RangeError('gridStep must be a positive number');
            if (this.isConnected && this.#state.getItem('gridStep') !== step)
                this.#state.setItem('gridStep',step);
            return rest;
        }

        connectedCallback() {
            const node = this.#node, path = node.workspaceDatapath;
            const builder = node.rootBuilder;
            if (!node.data.getItem(path)) node.data.setItem(path,new Bag({grid:false,snap:false,
                gridStep:this.parameters.gridStep,undoDisabled:true,redoDisabled:true}));
            if (!node.value?.getNode('bar')) {
                const logic = toolbarLogic(builder.binding);
                const bar = builder.wrapSource(node).menu({node_label:'bar',slot:'toolbar',datapath:path,
                    presentation:'bar',aria_label:'SVG tools',labelPosition:'tooltip'});
                bar.menuline({caption:'Show grid',tooltip:'Show grid',icon:'grid',checked:'^.grid',action:`${logic}.grid`});
                const spacing = bar.contentPane({width:'10em'}).div({display:'flex',align_items:'center'});
                spacing.horizontalSlider({value:'^.gridStep',min:1,max:100,step:1,thin:true,live:true,
                    showValue:true,aria_label:'Grid step (SVG units)',width:'7.5em',min_width:0});
                spacing.div('^.gridStep',{width:'2.5em',text_align:'center'});
                bar.menuline({caption:'Snap to grid',tooltip:'Snap to grid',icon:'pin',checked:'^.snap',action:`${logic}.snap`});
                bar.menuline('-');
                bar.menuline({caption:'Zoom out',tooltip:'Zoom out',icon:'zoom-out',action:`${logic}.zoomOut`});
                bar.contentPane({width:'68px'}).div('^.zoom',{text_align:'center',aria_label:'Zoom'});
                bar.menuline({caption:'Zoom in',tooltip:'Zoom in',icon:'zoom-in',action:`${logic}.zoomIn`});
                bar.spacer({flex:1});
                bar.menuline({caption:'Undo',tooltip:'Undo',icon:'undo',disabled:'^.undoDisabled',action:`${logic}.undo`});
                bar.menuline({caption:'Redo',tooltip:'Redo',icon:'redo',disabled:'^.redoDisabled',action:`${logic}.redo`});
                bar.menuline({caption:'Restore layout',tooltip:'Restore layout',icon:'refresh',action:`${logic}.restoreLayout`});
            }
            this.#registration = builder.binding.router.register({path,subtree:true,
                recipient:{receive:() => {
                    const value = this.#state.getItem('gridStep');
                    if (!Number.isFinite(value) || value <= 0) {
                        this.#state.setItem('gridStep',this.parameters.gridStep);
                        return;
                    }
                    if (value !== this.parameters.gridStep) this.#context.writeParameter('gridStep',value);
                    this.#paint();
                }}});
            this.#observer = new this.ownerDocument.defaultView.ResizeObserver(() => this.#paint());
            this.#observe();
        }

        disconnectedCallback() {
            this.#registration?.close();
            this.#observer?.disconnect();
        }

        showHistory(canUndo,canRedo) {
            const state = this.#state;
            if (state.getItem('undoDisabled') !== !canUndo) state.setItem('undoDisabled',!canUndo);
            if (state.getItem('redoDisabled') !== !canRedo) state.setItem('redoDisabled',!canRedo);
        }

        showZoom(percent) {
            const state = this.#node.data.getItem(this.#node.workspaceDatapath);
            const label = `${percent}%`;
            if (state.getItem('zoom') !== label) state.setItem('zoom',label);
        }

        get snapStep() {
            return this.#state.getItem('snap') ? this.#state.getItem('gridStep') : 0;
        }

        #observe() {
            if (!this.isConnected) return;
            this.#observer.disconnect();
            const [svg] = this.#slot.assignedElements();
            if (svg) {
                this.#observer.observe(svg);
                const controller = movement(this.#node);
                this.showZoom(controller.zoom);
                this.showHistory(controller.canUndo,controller.canRedo);
            } else this.showHistory(false,false);
            this.#paint();
        }

        #paint() {
            const [svg] = this.#slot.assignedElements();
            const show = this.#state.getItem('grid');
            const step = this.#state.getItem('gridStep');
            this.controlBox.classList.toggle('grid',show && !!svg);
            if (!show || !svg) return;
            // Anchor the repeating background in scrollable content coordinates.
            // The viewport also covers the area beyond a zoomed-out SVG.
            const matrix = svg.getScreenCTM();
            if (!matrix) return;
            const view = this.#slot.parentElement;
            const rect = view.getBoundingClientRect();
            const style = view.style;
            style.setProperty('--step-x',`${matrix.a*step}px`);
            style.setProperty('--step-y',`${matrix.d*step}px`);
            style.setProperty('--origin-x',`${matrix.e-rect.left+view.scrollLeft}px`);
            style.setProperty('--origin-y',`${matrix.f-rect.top+view.scrollTop}px`);
        }
    }
});
