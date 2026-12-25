import {navigationText} from './navigation-messages.js';
import {Wizard} from './wizard.js';
import {renderIcon, projectIconAttributes} from '../icons.js';
/** Shared selection keeps panel Source and light DOM mounted until explicit closing. */
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {createTabBar, outsideTabStrip, tabBarStyles} from './tab-bar.js';
import {WindowSurface} from './window-surface.js';

function SelectedContainer(HTMLElement) {
    // Named as its factory: inside the body `SelectedContainer` is this class, owner of the static state.
    return class SelectedContainer extends Container(HTMLElement) {
        // The panel configuration of each child element and the count of the panel slots made, for this class
        // in this window (ComponentCollection.register).
        static #selectionPanels = new WeakMap();
        static #panelSequence = 0;
        static projectChild(element, attrs, actions) {
            const {pageName = null, title = '', icon = '', icon_size = null, icon_color = null, icon_opacity = null, badge = null, badge_color = '', caption_color = null, tab_align = 'start', closable = false, reloadable = false, detachable = false, onClose, hidden = false, disabled = false, ...rest} = attrs;
            if (pageName !== null && typeof pageName !== 'string') throw new TypeError('pageName must be a string');
            if (typeof closable !== 'boolean') throw new TypeError('closable must be a boolean');
            if (typeof reloadable !== 'boolean') throw new TypeError('reloadable must be a boolean');
            if (typeof detachable !== 'boolean') throw new TypeError('detachable must be a boolean');
            if (caption_color != null && typeof caption_color !== 'string') throw new TypeError('caption_color must be text');
            if (!['start','end'].includes(tab_align)) throw new TypeError('Invalid tab_align');
            const buttonAttrs = {};
            if (this.gramlotComponent.name === 'stackContainer') {
                for (const key of Object.keys(rest)) {
                    if (!key.startsWith('stackbutton_')) continue;
                    buttonAttrs[key.slice(12)] = rest[key];
                    delete rest[key];
                }
                if (rest.iconTitle) buttonAttrs.iconTitle = rest.iconTitle;
                delete rest.iconTitle;
            }
            const {iconTitle, disabled:buttonDisabled, ...captionAttrs} = buttonAttrs;
            const panels = SelectedContainer.#selectionPanels;
            const slot = panels.get(element)?.slot ?? `panel-${++SelectedContainer.#panelSequence}`;
            panels.set(element, {pageName, title, iconTitle, buttonDisabled,
                buttonAttrs:Object.keys(captionAttrs).length ? actions.adapt(captionAttrs) : {},
                icon, icon_size, icon_color, icon_opacity, badge, badge_color, caption_color, tab_align, closable, reloadable, detachable, hidden, disabled, slot,
                remove: actions.remove, allowClose: () => onClose == null ? true : actions.invoke('onClose', onClose, {})});
            rest.slot = slot;
            if (element.parentElement) element.parentElement.scheduleSelection();
            return rest;
        }
        #panels = new Map();
        #selected = null;
        #initialized = false;
        #scheduled = false;
        #requested = {selectedPage: null, selected: null};
        #observer;
        #context;
        constructor() {
            super();
            this.control.replaceChildren();
            this.control.className = 'control-box selection';
            const style = this.ownerDocument.createElement('style');
            style.textContent = `:host{min-height:0;overflow:hidden}.selection{height:100%;min-height:0;display:flex;flex-direction:column}
                .panels{flex:1;min-height:0;min-width:0;position:relative}.panel{height:100%;min-height:0;overflow:auto}
                .panel[hidden]{display:none}::slotted(*){height:100%;min-height:0}`;
            this.panelArea = this.ownerDocument.createElement('div'); this.panelArea.className = 'panels';
            this.control.append(this.panelArea); this.shadowRoot.append(style);
            this.#observer = new this.ownerDocument.defaultView.MutationObserver(() => this.scheduleSelection());
        }
        setSourceContext(context) { this.#context = context; }
        connectedCallback() { this.#observer.observe(this, {childList:true}); this.scheduleSelection(); }
        disconnectedCallback() {
            this.#observer.disconnect();
            for (const record of this.#panels.values()) this.reattachPanel(record, false);
        }
        scheduleSelection() {
            if (this.#scheduled) return;
            this.#scheduled = true;
            queueMicrotask(() => {
                this.#scheduled = false;
                if (this.isConnected) this.#sync();
            });
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const {selected, selectedPage} = this.parameters;
            if (selected != null && (!Number.isInteger(selected) || selected < 0)) throw new TypeError('selected must be a nonnegative index or null');
            if (selectedPage != null && typeof selectedPage !== 'string') throw new TypeError('selectedPage must be a string or null');
            this.scheduleSelection();
            return rest;
        }
        #sync(preferPrevious = false) {
            const records = [], names = new Set();
            for (const child of this.children) {
                const config = SelectedContainer.#selectionPanels.get(child);
                if (!config) continue;
                if (config.pageName != null && names.has(config.pageName)) throw new Error(`Duplicate pageName: ${config.pageName}`);
                names.add(config.pageName);
                let record = this.#panels.get(child);
                if (!record) {
                    const viewport = this.ownerDocument.createElement('div'); viewport.className = 'panel'; viewport.hidden = true;
                    viewport.id = config.slot; viewport.setAttribute('role', 'group');
                    const slot = this.ownerDocument.createElement('slot'); slot.name = config.slot; viewport.append(slot);
                    this.panelArea.append(viewport);
                    record = {child, viewport, config, index:records.length}; this.#panels.set(child, record);
                }
                record.config = config;
                if (record.surface) {
                    if (!config.detachable || config.hidden || config.disabled) this.reattachPanel(record, false);
                    else record.surface.configure({...record.surface.parameters, title:config.title || config.pageName || 'Panel'});
                }
                records.push(record);
            }
            const previousIndex = this.#selected?.index ?? 0;
            for (const [child, record] of this.#panels) {
                if (!records.includes(record)) { this.reattachPanel(record, false); record.viewport.remove(); this.#panels.delete(child); }
            }
            records.forEach((record, index) => { record.index = index; });
            this.#panels = new Map(records.map(record => [record.child, record]));
            const {selectedPage, selected} = this.parameters;
            const nameChanged = !Object.is(selectedPage, this.#requested.selectedPage);
            const indexChanged = !Object.is(selected, this.#requested.selected);
            this.#requested = {selectedPage, selected};
            const available = record => record && !record.surface && !record.config.hidden && !record.config.disabled;
            let target = this.#selected;
            if (!this.#initialized || nameChanged || indexChanged) {
                const requested = (nameChanged || !this.#initialized && selectedPage != null)
                    ? records.find(record => record.config.pageName === selectedPage) : records[selected];
                if (available(requested) && this.allowSelection(requested)) target = requested;
            }
            if (!records.includes(target) || !available(target)) {
                const next = records.slice(previousIndex).find(available);
                const previous = records.slice(0, previousIndex).reverse().find(available);
                target = (preferPrevious ? previous ?? next : next ?? previous) ?? null;
            }
            this.renderTabs(records, target);
            if (records.length || this.#initialized) this.#select(target);
        }
        allowSelection() { return true; }
        renderTabs() {}
        selectPanel(record) {
            if (record.config.hidden || record.config.disabled) return;
            if (record.surface) { record.surface.focus(); return; }
            this.#select(record);
        }
        #payload(record, selected) {
            const page = record.config.pageName ?? record.index;
            return {page, index:record.index, selected, change:`${page}_${selected ? 'show' : 'hide'}`};
        }
        #writeSelection(target) {
            this.#context.writeParameter('selectedPage', target?.config.pageName ?? null);
            this.#context.writeParameter('selected', target?.index ?? null);
        }
        #select(target) {
            const previous = this.#selected, initial = !this.#initialized;
            if (!initial && target === previous) {
                this.#writeSelection(target);
                return;
            }
            if (!initial) {
                if (previous) this.#context.publish('hiding', {pageName:previous.config.pageName, index:previous.index});
                if (target) this.#context.publish('showing', {pageName:target.config.pageName, index:target.index});
            }
            this.#selected = target; this.#initialized = true;
            for (const record of this.#panels.values()) record.viewport.hidden = !record.surface && record !== target;
            this.renderTabs([...this.#panels.values()], target);
            this.#writeSelection(target);
            if (!initial && previous) this.#context.publish('selected', this.#payload(previous, false));
            if (target) this.#context.publish('selected', this.#payload(target, true));
        }
        /**
         * Open the page of the panel in a separate browser window. The panel stays in its tab.
         * The window receives the paths of `publish_paths` and `copy_paths` of the iframe.
         * The page is the `src` of the iframe of the panel. Returns false when the panel has no iframe with a page.
         */
        openPanelWindow(record) {
            const frame = record.child.localName === 'iframe' ? record.child : record.child.querySelector('iframe');
            if (!frame?.getAttribute('src')) return false;
            const rect = this.getBoundingClientRect();
            this.#context.openFrameWindow(frame, `popup,width=${Math.round(rect.width)},height=${Math.round(rect.height)}`);
            return true;
        }
        /** Detach the panel: a window inside the page, or with `separate` a browser window for its page. */
        detachPanel(record, position = null, separate = false) {
            if (!record.config.detachable || record.config.hidden || record.config.disabled) return;
            if (separate && this.openPanelWindow(record)) return;
            if (record.surface) { record.surface.focus(); return; }
            const doc = this.ownerDocument, mount = doc.createElement('div');
            this.shadowRoot.append(mount);
            const surface = new WindowSurface(this, mount, {modal:false, validateContent:() => {
                if (record.viewport.parentNode !== surface.body) throw new Error('Detached panel lost its presentation');
            }});
            record.surface = surface; record.mount = mount;
            surface.body.replaceChildren(record.viewport);
            record.viewport.style.cssText = 'flex:1;min-width:0;height:100%;';
            record.viewport.hidden = false;
            surface.setSourceContext({
                writeParameter:(name,value) => { surface.parameters[name] = value; },
                publish:topic => { if (topic === 'closed') this.reattachPanel(record, true); },
                callLogic:(name,kwargs) => this.#context.callLogic(name,kwargs),
            });
            const rect = this.getBoundingClientRect();
            surface.configure({title:record.config.title || record.config.pageName || 'Panel', open:true,
                movable:true, resizable:true, collapsible:false, maximizable:false, maximized:false,
                collapsed:false, closable:true, beforeClose:null,
                width:`${Math.max(320, Math.min(rect.width, 720))}px`, height:`${Math.max(240, Math.min(rect.height, 560))}px`,
                left:position ? `${position.left}px` : null, top:position ? `${position.top}px` : null,
                minWidth:'220px', minHeight:'140px'});
            surface.connect();
            if (record === this.#selected) this.#select([...this.#panels.values()].find(r => r !== record && !r.surface && !r.config.hidden && !r.config.disabled) ?? null);
            else this.renderTabs([...this.#panels.values()], this.#selected);
        }
        reattachPanel(record, select = true) {
            if (!record.surface) return;
            const surface = record.surface; record.surface = null;
            // Move only the viewport/slot, never the Source-owned content DOM.
            this.panelArea.append(record.viewport); record.viewport.style.cssText = '';
            surface.disconnect(); record.mount.remove(); record.mount = null;
            record.viewport.hidden = record !== this.#selected;
            if (select && record.child.isConnected) {
                this.#select(record);
                this.tabStrip.querySelector(`#tab-${record.config.slot}`).focus();
            }
        }
        closePanel(record) {
            if (!record.config.closable) return;
            const allowed = record.config.allowClose();
            if (typeof allowed !== 'boolean') throw new TypeError('onClose must return a synchronous boolean');
            if (!allowed) return;
            this.removePanel(record);
        }
        removePanel(record, preferPrevious = false) {
            const payload = {pageName:record.config.pageName, index:record.index, wasSelected:record === this.#selected};
            this.#context.publish('closing', payload);
            record.config.remove();
            this.#sync(preferPrevious);
            this.#context.publish('closed', payload);
        }
    };
}
SelectedContainer.parameters = {
    selectedPage: {dtype:'T', default:null, nullable:true, binding:'twoWay'},
    selected: {dtype:'L', default:null, nullable:true, binding:'twoWay'},
};

const selectionChildParameters = {
    pageName: {dtype:'T', nullable:true, unique:true},
    title: {dtype:'T', qualification:'intl_str', default:''},
    onClose: {inline: []},
    hidden: {dtype:'B', default:false, binding:'read'},
    disabled: {dtype:'B', default:false, binding:'read'},
};
// Tab presentation of a child pane: only a tabContainer draws a strip.
const tabChildParameters = {
    closable: {dtype:'B', default:false, binding:'read'},
    reloadable: {dtype:'B', default:false, binding:'read'},
    icon: {dtype:'T', default:'', binding:'read'},
    icon_size: {dtype:'R', nullable:true, binding:'read'},
    icon_color: {dtype:'T', nullable:true, binding:'read'},
    icon_opacity: {dtype:'R', nullable:true, binding:'read'},
    badge: {dtype:['T','L','R'], nullable:true, binding:'read'},
    badge_color: {dtype:'T', default:'', binding:'read'},
    caption_color: {dtype:'T', nullable:true, binding:'read'},
    tab_align: {dtype:'T', default:'start', binding:'read', enum:['start','end']},
};

export const StackContainer = defineComponent({
    examples:[{
        title: "Switch between two pages",
        build(pane) {
            pane.filteringSelect({value:'^.page',default:'notes',values:'notes:Notes,preview:Preview',lbl:'Page'});
            const pages = pane.stackContainer({selectedPage:'^.page',default_selectedPage:'notes',height:'10rem'});
            pages.contentPane({pageName:'notes',title:'Notes'}).textBoxArea({value:'^.notes', default:'Review chapter one', lbl:'Notes'});
            pages.contentPane({pageName:'preview',title:'Preview'}).p('^.notes');
        }
    }],
    name:'stackContainer', tag:'gramlot-stack-container', base:SelectedContainer, subTags:'*',
    sourceContext: true, childParameterPattern:'^stackbutton_[A-Za-z_][A-Za-z0-9_]*$',
    childParameters: {...selectionChildParameters, closable:tabChildParameters.closable,
        iconTitle:{dtype:'T', default:'', binding:'read'}},
    variants: [{name:'wizard'}],
    parameters: {
        onFinish:{dtype:'T', nullable:true, default:null},
        onCancel:{dtype:'T', nullable:true, default:null},
        cancelLabel:{dtype:'T', qualification:'intl_str', default:'Cancel'},
        backLabel:{dtype:'T', qualification:'intl_str', default:'Back'},
        nextLabel:{dtype:'T', qualification:'intl_str', default:'Next'},
        finishLabel:{dtype:'T', qualification:'intl_str', default:'Finish'},
    },
    implementation: Base => class extends Base {
        #controls = new Set();
        #confirming = new Set();
        attachButtons(control) {
            this.#controls.add(control);
            this.scheduleSelection();
        }
        detachButtons(control) { this.#controls.delete(control); }
        async closePanel(record) {
            if (!record.config.closable || record.config.disabled || this.#confirming.has(record)) return;
            const answer = record.config.allowClose();
            if (typeof answer === 'string') {
                const node = this.#context.sourceNode, runtime = node.rootBuilder.binding;
                this.#confirming.add(record);
                try {
                    const ok = await runtime.askDialog.show(runtime.bindingFor(node), answer, {}, record.config.title);
                    if (!ok || !this.isConnected || record.child.parentElement !== this ||
                        !record.config.closable || record.config.disabled) return;
                } finally { this.#confirming.delete(record); }
            } else if (typeof answer !== 'boolean') throw new TypeError('Stack onClose must return a boolean or text');
            else if (!answer) return;
            this.removePanel(record, true);
        }
        #wizard;
        #context;
        setSourceContext(context) { super.setSourceContext(context); this.#context = context; }
        allowSelection(record) {
            return this.parameters.variant !== 'wizard' || this.#wizard?.canVisit(record);
        }
        renderTabs(records, target) {
            if (this.parameters.variant === 'wizard' && target) {
                this.#wizard ??= new Wizard(this, this.#context);
                this.#wizard.update(records, target);
            } else {
                this.#wizard?.dispose();
                this.#wizard = null;
            }
            for (const control of this.#controls) control.renderButtons(records, target);
        }
        disconnectedCallback() {
            for (const control of this.#controls) control.stackDisconnected();
            this.#wizard?.dispose();
            this.#wizard = null;
            super.disconnectedCallback();
        }
    },
});

// A lazy frame receives its source on first display. Never guess between multiple frames.
function reloadTarget(panel) {
    const frames = panel.localName === 'iframe' ? [panel] : panel.querySelectorAll('iframe');
    if (frames.length !== 1) return null;
    const frame = frames[0];
    return frame.hasAttribute('srcdoc') || frame.getAttribute('src') ? frame : null;
}

export const TabContainer = defineComponent({
    examples:[{
        title: "Switch between two pages",
        build(pane) {
            const pages = pane.tabContainer({selectedPage:'^.page',default_selectedPage:'notes',height:'10rem'});
            pages.contentPane({pageName:'notes',title:'Notes'}).textBoxArea({value:'^.notes', default:'Review chapter one', lbl:'Notes'});
            pages.contentPane({pageName:'preview',title:'Preview'}).p('^.notes');
        }
    }],
    name:'tabContainer', tag:'gramlot-tab-container', base:SelectedContainer, subTags:'*',
    sourceContext: true, childParameters: {...selectionChildParameters, title:{...selectionChildParameters.title, required:true}, detachable:{dtype:'B'}, ...tabChildParameters},
    parameters: {
        tabMode: {dtype:'T', default:'tabs', binding:'read', enum:['tabs','underline','tabBar']},
        tabPosition: {dtype:'T', default:'top', binding:'read', enum:['top','bottom','left','right']},
        tabAlign: {dtype:'T', default:'start', binding:'read', enum:['start','center','end']},
    },
    implementation: Base => class extends Base {
        #tabs = new Map();
        #tabBar;
        constructor() {
            super();
            const doc = this.ownerDocument;
            this.tabStrip = doc.createElement('div'); this.tabStrip.className = 'tabs'; this.tabStrip.setAttribute('role', 'tablist');
            this.control.prepend(this.tabStrip);
            this.addEventListener('load', event => {
                if (event.target.localName !== 'iframe') return;
                for (const [record, entry] of this.#tabs) {
                    if (entry.reload && record.child.contains(event.target)) {
                        entry.reload.disabled = record.config.disabled || !reloadTarget(record.child);
                    }
                }
            }, true);
            const style = doc.createElement('style');
            style.textContent = `
                .selection{min-width:0;--tab-border:var(--gramlot-tab-border,var(--gramlot-border,ButtonBorder));
                    --tab-radius:var(--gramlot-tab-radius,var(--gramlot-sys-shape-corner-extra-small,4px));--tab-indicator:var(--gramlot-tab-indicator-color,var(--gramlot-color-primary,Highlight))}
                .panels{background:var(--gramlot-color-bg-container,Canvas)}
                .tabs{display:var(--gramlot-tab-strip-display,flex);flex:none;align-items:stretch;gap:var(--gramlot-tab-gap,3px);min-width:0;min-height:0;
                    padding:var(--gramlot-tab-strip-padding,4px);overflow:auto;overscroll-behavior:contain;
                    border-bottom:var(--gramlot-border-width,1px) solid var(--tab-border);background:var(--gramlot-tab-background,var(--gramlot-color-bg-layout,Canvas))}
                [data-align=center] .tabs{justify-content:safe center}
                [data-align=end] .tabs{justify-content:safe flex-end}
                .tab-entry[data-tab-align=end]{order:1}
                .tab-entry:nth-child(1 of [data-tab-align=end]:not([hidden]):not([data-overflow])){margin-inline-start:auto}
                :is([data-position=left],[data-position=right]) .tab-entry:nth-child(1 of [data-tab-align=end]:not([hidden]):not([data-overflow])){margin-inline-start:0;margin-block-start:auto}
                .tab-entry{position:relative;display:flex;flex:none;align-items:stretch;border:var(--gramlot-border-width,1px) solid transparent;border-bottom:0;
                    border-radius:var(--tab-radius) var(--tab-radius) 0 0;color:var(--gramlot-tab-color,var(--gramlot-color-text-secondary,CanvasText))}
                .tab-entry:has([aria-selected=true]){border-color:var(--tab-border);color:var(--gramlot-tab-selected-color,var(--gramlot-color-text,CanvasText));
                    background:var(--gramlot-tab-selected-background,var(--gramlot-color-bg-container,Canvas))}
                .tabs button{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:var(--gramlot-tab-content-gap,.4em);
                    font:inherit;line-height:1.2;color:inherit;border:0;background:transparent;cursor:pointer;white-space:nowrap;min-width:0;
                    padding:var(--gramlot-tab-padding,4px 10px);min-height:max(var(--gramlot-touch-target,0px),var(--gramlot-tab-height,28px));border-radius:inherit}
                .tabs button[aria-selected=true]{font-weight:var(--gramlot-sys-typescale-emphasized-label-large-weight,600)}
                .icon.standard-icon{--gramlot-icon-original:hidden;--gramlot-icon-default-color:currentColor}
                .icon,.badge{flex:none}.icon:empty{display:none}.caption{overflow:hidden;text-overflow:ellipsis}
                @media(hover:hover){.tabs button:not(:disabled,:active):hover{
                    background:var(--gramlot-tab-hover-background,color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),var(--gramlot-tab-background,var(--gramlot-color-bg-layout,Canvas))))}}
                .tabs button:not(:disabled):active{background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-pressed-state-layer-opacity,.10) * 100%),transparent)}
                .tabs button:disabled{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);cursor:default}
                .tabs button:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-3px)}
                .tab-entry[data-detachable] [role=tab]{touch-action:none;user-select:none;cursor:grab}
                .tabs .reload{align-self:center;flex:none;padding:0;min-width:var(--gramlot-touch-target,24px);margin-inline-start:3px}
                .tabs .reload .icon{pointer-events:none}
                .close{align-self:center;flex:none;min-height:var(--gramlot-touch-target,20px);min-width:var(--gramlot-touch-target,20px);
                    padding:0;margin-inline-end:3px;border-radius:var(--tab-radius);font-size:1.15em}
                [hidden]{display:none!important}
                [data-position=top] .tabs{padding-bottom:0}
                [data-position=bottom]{flex-direction:column-reverse}
                [data-position=bottom] .tabs{border-bottom:0;border-top:var(--gramlot-border-width,1px) solid var(--tab-border);padding-top:0}
                [data-position=bottom] .tab-entry{border-bottom:var(--gramlot-border-width,1px) solid transparent;border-top:0;border-radius:0 0 var(--tab-radius) var(--tab-radius)}
                [data-position=left]{flex-direction:row}[data-position=right]{flex-direction:row-reverse}
                :is([data-position=left],[data-position=right]) .tabs{flex-direction:column;max-width:min(40%,var(--gramlot-tab-side-width,12rem));border-bottom:0}
                :is([data-position=left],[data-position=right]) .tabs button[role=tab]{flex:1;justify-content:flex-start}
                [data-position=left] .tabs{border-right:var(--gramlot-border-width,1px) solid var(--tab-border);padding-right:0}
                [data-position=right] .tabs{border-left:var(--gramlot-border-width,1px) solid var(--tab-border);padding-left:0}
                [data-position=left] .tab-entry{border-bottom:var(--gramlot-border-width,1px) solid transparent;border-right:0;border-radius:var(--tab-radius) 0 0 var(--tab-radius)}
                [data-position=right] .tab-entry{border-bottom:var(--gramlot-border-width,1px) solid transparent;border-left:0;border-radius:0 var(--tab-radius) var(--tab-radius) 0}
                .tab-entry:has([aria-selected=true]){border-color:var(--tab-border)}
                [data-mode=underline] .tabs{background:transparent}
                [data-mode=underline] .tab-entry{border:0;border-radius:0;background:transparent}
                [data-mode=underline] .tab-entry:has([aria-selected=true]){color:var(--gramlot-color-primary,Highlight)}
                .tab-entry:has([aria-selected=true])::after{content:'';position:absolute;pointer-events:none;
                    border-radius:var(--gramlot-sys-shape-corner-full,999px);background:var(--tab-indicator);height:var(--gramlot-tab-indicator-size,2px);bottom:0;left:0;right:0}
                [data-position=bottom] .tab-entry::after{top:0;bottom:auto}
                :is([data-position=left],[data-position=right]) .tab-entry::after{height:auto;width:var(--gramlot-tab-indicator-size,2px);top:0;bottom:0}
                [data-position=left] .tab-entry::after{left:auto;right:0}
                [data-position=right] .tab-entry::after{left:0;right:auto}
                @media(forced-colors:active){
                    .tab-entry:has([aria-selected=true])::after{forced-color-adjust:none;background:Highlight}
                    .icon.standard-icon>span{forced-color-adjust:none}
                    .tabs button:disabled{opacity:1;color:GrayText}}`;
            style.textContent += tabBarStyles;
            this.shadowRoot.append(style);
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const {tabMode, tabPosition, tabAlign} = this.parameters;
            if (!['tabs','underline','tabBar'].includes(tabMode)) throw new TypeError('Invalid tabMode');
            if (!['top','bottom','left','right'].includes(tabPosition)) throw new TypeError('Invalid tabPosition');
            if (!['start','center','end'].includes(tabAlign)) throw new TypeError('Invalid tabAlign');
            this.control.dataset.mode = tabMode; this.control.dataset.position = tabPosition;
            this.control.dataset.align = tabAlign;
            if (tabMode === 'tabBar' && !this.#tabBar) {
                this.#tabBar = createTabBar(this.ownerDocument);
                this.#tabBar.detachTab = (root, position, separate) => {
                    for (const [record, entry] of this.#tabs) {
                        if (entry.root === root) { this.detachPanel(record, position, separate); break; }
                    }
                };
                this.tabStrip.replaceWith(this.#tabBar);
                this.#tabBar.append(this.tabStrip);
            } else if (tabMode !== 'tabBar' && this.#tabBar) {
                for (const entry of this.tabStrip.querySelectorAll('[data-overflow]')) entry.removeAttribute('data-overflow');
                this.#tabBar.replaceWith(this.tabStrip);
                this.#tabBar = null;
            }
            const orientation = ['left','right'].includes(tabPosition) ? 'vertical' : 'horizontal';
            this.tabStrip.setAttribute('aria-orientation', orientation);
            if (this.#tabBar) this.#tabBar.dataset.position = orientation;
            return rest;
        }
        #focusAfterClose() {
            const active = this.tabStrip.querySelector('[aria-selected=true]');
            if (!active) return;
            if (this.#tabBar?.hasAttribute('inert')) {
                const panel = this.shadowRoot.getElementById(active.getAttribute('aria-controls'));
                panel.tabIndex = -1;
                panel.focus();
            } else active.focus();
        }
        renderTabs(records, selected) {
            for (const [record, entry] of this.#tabs) {
                if (records.includes(record)) continue;
                if (this.#tabBar && !entry.root.hidden && !entry.root.hasAttribute('data-overflow') && !this.#tabBar.hasAttribute('inert')) {
                    const spacer = this.ownerDocument.createElement('div');
                    spacer.className = 'tab-entry closing';
                    spacer.inert = true;
                    spacer.setAttribute('aria-hidden', 'true');
                    entry.root.replaceWith(spacer);
                    // End with the actual CSS animation, including cancellation or reduced motion.
                    Promise.allSettled(spacer.getAnimations().map(animation => animation.finished)).then(() => spacer.remove());
                } else entry.root.remove();
                this.#tabs.delete(record);
            }
            let visibleCount = 0;
            for (const [index, record] of records.entries()) {
                let entry = this.#tabs.get(record);
                if (!entry) {
                    const doc = this.ownerDocument, root = doc.createElement('div'), button = doc.createElement('button'), close = doc.createElement('button');
                    root.className = 'tab-entry'; button.type = close.type = 'button'; button.setAttribute('role', 'tab');
                    button.id = `tab-${record.config.slot}`; button.setAttribute('aria-controls', record.viewport.id);
                    record.viewport.setAttribute('role', 'tabpanel');
                    record.viewport.setAttribute('aria-labelledby', button.id);
                    const icon = doc.createElement('span'), caption = doc.createElement('span'), badge = doc.createElement('span');
                    icon.className = 'icon'; icon.setAttribute('iconslot', ''); icon.setAttribute('aria-hidden', 'true'); caption.className = 'caption'; badge.className = 'badge';
                    button.append(icon, caption, badge);
                    close.className = 'close'; close.textContent = '×';
                    let pointerId = null;
                    let suppressClick = false;
                    // tabBar owns its preview and reorder gesture. Plain strips only detach.
                    button.addEventListener('pointerdown', event => {
                        suppressClick = false;
                        if (this.#tabBar || !root.hasAttribute('data-detachable') || button.disabled ||
                            event.button !== 0 || !event.isPrimary) return;
                        pointerId = event.pointerId;
                        button.setPointerCapture(pointerId);
                    });
                    button.addEventListener('pointerup', event => {
                        if (event.pointerId !== pointerId) return;
                        pointerId = null;
                        const vertical = this.tabStrip.getAttribute('aria-orientation') === 'vertical';
                        if (!this.#tabBar && outsideTabStrip(this.tabStrip, vertical, event)) {
                            suppressClick = true;
                            this.detachPanel(record, {left:event.clientX-12, top:event.clientY-12}, event.shiftKey);
                        }
                    });
                    for (const type of ['pointercancel','lostpointercapture']) {
                        button.addEventListener(type, event => {
                            if (event.pointerId === pointerId) pointerId = null;
                        });
                    }
                    button.addEventListener('click', event => {
                        if (!suppressClick || !event.detail) this.selectPanel(record);
                        suppressClick = false;
                    });
                    close.addEventListener('click', () => {
                        this.closePanel(record);
                        if (!close.isConnected) this.#focusAfterClose();
                    });
                    button.addEventListener('keydown', event => {
                        if (event.key === 'Escape' && pointerId !== null) {
                            button.releasePointerCapture(pointerId);
                            pointerId = null;
                            return;
                        }
                        if (event.key === 'Delete') { event.preventDefault(); this.closePanel(record); this.#focusAfterClose(); return; }
                        const vertical = ['left','right'].includes(this.parameters.tabPosition);
                        const previous = vertical ? 'ArrowUp' : 'ArrowLeft', nextKey = vertical ? 'ArrowDown' : 'ArrowRight';
                        if (![previous,nextKey,'Home','End'].includes(event.key)) return;
                        event.preventDefault();
                        const available = [...this.tabStrip.querySelectorAll('.tab-entry:not([hidden]):not([data-overflow]) [role=tab]:not(:disabled)')];
                        let index = available.indexOf(button);
                        index = event.key === 'Home' ? 0 : event.key === 'End' ? available.length - 1
                            : (index + (event.key === nextKey ? 1 : -1) + available.length) % available.length;
                        const next = available[index];
                        if (!this.#tabBar) next.click();
                        next.focus();
                        next.scrollIntoView({block:'nearest',inline:'nearest'});
                    });
                    root.append(button, close); this.tabStrip.append(root); entry = {root,button,close,icon,caption,badge}; this.#tabs.set(record, entry);
                }
                if (!this.#tabBar && this.tabStrip.children[index] !== entry.root) this.tabStrip.insertBefore(entry.root, this.tabStrip.children[index] ?? null);
                entry.root.hidden = !!record.config.hidden || !!(this.#tabBar && record.surface);
                if (!entry.root.hidden) visibleCount++;
                entry.root.toggleAttribute('data-detachable', record.config.detachable && !record.surface);
                const caption = record.config.title || record.config.pageName || String(record.index + 1);
                entry.caption.textContent = caption;
                entry.caption.style.color = record.config.caption_color ?? '';
                if (record.config.tab_align === 'end') entry.root.dataset.tabAlign = 'end';
                else delete entry.root.dataset.tabAlign;
                entry.button.title = entry.root.hasAttribute('data-detachable') ? `${caption} · Drag out to detach` : caption;
                renderIcon(this, entry.icon, record.config.icon);
                entry.icon.style.cssText = projectIconAttributes(record.config, {style:entry.icon.style.cssText}, this.ownerDocument).style;
                entry.badge.textContent = record.config.badge ?? '';
                entry.badge.hidden = record.config.badge == null || record.config.badge === '';
                entry.badge.style.backgroundColor = record.config.badge_color;
                entry.badge.style.color = record.config.badge_color
                    ? `var(--gramlot-tab-badge-color,contrast-color(${record.config.badge_color}))` : '';
                entry.button.setAttribute('aria-label', entry.badge.hidden ? caption : `${caption} ${record.config.badge}`);
                entry.button.disabled = !!record.config.disabled;
                entry.button.setAttribute('aria-selected', String(record === selected));
                entry.button.tabIndex = record === selected ? 0 : -1;
                if (record.config.reloadable && !entry.reload) {
                    const reload = this.ownerDocument.createElement('button');
                    reload.type = 'button';
                    reload.className = 'reload';
                    const icon = this.ownerDocument.createElement('span');
                    icon.className = 'icon';
                    reload.append(icon);
                    renderIcon(this, icon, 'refresh');
                    reload.addEventListener('click', () => {
                        const frame = reloadTarget(record.child);
                        if (!frame) return;
                        const attr = frame.hasAttribute('srcdoc') ? 'srcdoc' : 'src';
                        const content = frame.getAttribute(attr);
                        if (attr === 'src' && content.includes('#')) {
                            // Reapplying a URL with a fragment only scrolls the current document. Inserting
                            // the same element again loads it, also when the page is cross-origin.
                            const {parentNode, nextSibling} = frame;
                            frame.remove();
                            parentNode.insertBefore(frame, nextSibling);
                        } else frame.setAttribute(attr, content);
                    });
                    entry.root.prepend(reload);
                    entry.reload = reload;
                }
                if (entry.reload) {
                    entry.reload.hidden = !record.config.reloadable;
                    entry.reload.disabled = record.config.disabled || !reloadTarget(record.child);
                    entry.reload.title = navigationText(this.ownerDocument, 'Reload {label}', {label: caption});
                    entry.reload.setAttribute('aria-label', entry.reload.title);
                }
                entry.close.hidden = !record.config.closable;
                entry.close.disabled = !!record.config.disabled;
                entry.close.setAttribute('aria-label', navigationText(this.ownerDocument, 'Close {label}', {label: caption}));
            }
            this.#tabBar?.update(visibleCount, this.#tabs.get(selected)?.root);
        }
    },
});
