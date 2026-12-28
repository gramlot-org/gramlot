import {navigationText} from './navigation-messages.js';
/** Slotted layout components; Source owns children and Data owns field values. */
import {defineComponent, defineCollection} from './registry.js';
import {Labelbox} from './labelbox.js';
import {WelcomePane} from './welcome-pane.js';
export {WelcomePane};
import {Container} from './container.js';
import {randomId} from '../random-id.js';
import {BorderContainer, ContentPane, FramePane} from './border-container.js';
export {BorderContainer, ContentPane, FramePane};
import {StackContainer, TabContainer} from './selected-container.js';
import {StackButtons} from './stack-buttons.js';
export {StackContainer, StackButtons, TabContainer};
import {positionPopup} from './popup.js';
import {FormletLabels} from './formlet-labels.js';
import {Dialog, FloatingPane} from './windows.js';
export {Dialog, FloatingPane};
import {TrayPane} from './tray-pane.js';
import {FormTrayPane} from './form-tray-pane.js';
export {TrayPane, FormTrayPane};

import {TransformPane} from './transform-pane.js';
export {TransformPane};

const COPY_FEEDBACK_DURATION = 1600;


export const Formlet = defineComponent({
    examples:[{
        title: "Lay out a two-field form",
        build(pane) {
            const form = pane.formlet({columns:2});
            form.textbox({lbl:'Title',value:'^.title'});
            form.numberTextBox({lbl:'Copies',value:'^.copies',default:1});
        }
    }],
    name: 'formlet', tag: 'gramlot-formlet', base: Container, subTags: '*', presentationDefaults: ['lbl_', 'box_'],
    parameters: {
        columns: {dtype: ['L', 'T'], default: 1, binding: 'read'},
        col_min_width: {dtype: 'T', nullable: true, binding: 'read'},
    },
    implementation: Base => class extends Base {
        #labels;
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = `.control-box{display:grid;gap:inherit;align-items:start}
                :host{gap:var(--gramlot-formlet-gap,var(--gramlot-space-2,8px) var(--gramlot-space-4,16px))}`;
            this.shadowRoot.append(style);
            this.#labels = new FormletLabels(this);
        }
        connectedCallback() { this.#labels.connect(); }
        disconnectedCallback() { this.#labels.disconnect(); }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const {columns, col_min_width} = this.parameters;
            if (typeof columns === 'number' && (!Number.isInteger(columns) || columns < 1)) {
                throw new TypeError('formlet columns must be a positive integer or CSS track list');
            }
            this.control.style.gridTemplateColumns = col_min_width
                ? `repeat(auto-fit, minmax(min(100%, ${col_min_width}), 1fr))`
                : typeof columns === 'number' ? `repeat(${columns}, minmax(0, 1fr))` : columns;
            this.#labels.schedule();
            // Presentation defaults belong to descendants, not this container's DOM.
            return Object.fromEntries(Object.entries(rest).filter(([name]) => !/^(lbl_|box_)/.test(name)));
        }
    }
});

export const GroupBox = defineComponent({
    examples:[{
        title: "Group a contact field",
        build(pane) {
            const contact = pane.groupBox({lbl:'Contact',datapath:'.contact'});
            contact.textbox({lbl:'Email',value:'^.email'});
        }
    }],
    name: 'groupBox', tag: 'gramlot-group-box', base: Container, subTags: '*', dataScope: true, mixins: [Labelbox],
    parameters: {
        copy: {dtype: 'B', default: false, binding: 'read'},
        lbl_variant: {dtype: 'T', default: 'bar', binding: 'read', enum: ['bar', 'underline', 'card']},
    },
    implementation: Base => class extends Base {
        #generation = 0;
        #timer;
        #busy = false;
        #menuEvents;
        #menuOpen = false;
        constructor() {
            super();
            this.control.setAttribute('role', 'group');
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = `.gramlot-group-labelbox{gap:0;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,var(--gramlot-color-border,ButtonBorder));border-radius:var(--gramlot-radius-sm,4px)}
                .gramlot-group-labelbox>.label-box{display:flex;align-items:center;gap:.4em;padding:var(--gramlot-group-header-padding,.35em .65em);background:var(--gramlot-surface-subtle,var(--gramlot-color-bg-container,Canvas));color:var(--gramlot-label-color,var(--gramlot-color-text,CanvasText))}
                .gramlot-group-labelbox>.label-box[hidden]{display:none}.gramlot-group-labelbox>.label-box label{flex:1;min-width:0}
                .gramlot-group-labelbox>.control-box{padding:var(--gramlot-group-padding,.65em)}.gramlot-group-labelbox[data-variant=underline]{border:0}
                .gramlot-group-labelbox[data-variant=underline]>.label-box{background:transparent;border-bottom:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,var(--gramlot-color-border,ButtonBorder))}
                .gramlot-group-labelbox>.label-box>.actions{display:flex;align-items:center}.gramlot-group-labelbox>.label-box>.actions[hidden]{display:none}
                .gramlot-group-labelbox>.label-box>.actions button{font:inherit;color:inherit;cursor:pointer;border:0;border-radius:var(--gramlot-radius-sm,4px);background:transparent;
                    padding:var(--gramlot-group-action-padding,.2em .4em);min-width:var(--gramlot-touch-target,var(--gramlot-group-action-size,24px));min-height:var(--gramlot-touch-target,var(--gramlot-group-action-size,24px))}
                .gramlot-group-labelbox>.label-box>.actions button:hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}.gramlot-group-labelbox>.label-box>.actions button:disabled{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38)}
                .gramlot-group-labelbox>.label-box>.actions button:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,0px)}
                .gramlot-group-labelbox>.copy-menu{max-width:var(--gramlot-popup-available-width,100vw);position:fixed;inset:auto;margin:0;padding:var(--gramlot-popup-padding,4px);max-height:var(--gramlot-popup-available-height,100vh);overflow:auto;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,var(--gramlot-color-border,ButtonBorder));
                    background:var(--gramlot-comp-menu-container-color,var(--gramlot-color-bg-container,Canvas));color:var(--gramlot-color-text,CanvasText);
                    border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);box-shadow:var(--gramlot-sys-elevation-shadow-2)}
                .gramlot-group-labelbox>.copy-menu button{display:block;width:100%;text-align:left;min-height:var(--gramlot-touch-target,24px);
                    border:0;border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);background:transparent;color:inherit;font:inherit;cursor:pointer}
                .gramlot-group-labelbox>.copy-menu button:hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}
                .gramlot-group-labelbox>.copy-menu button:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
                .gramlot-group-labelbox :is(.copy-menu,.actions) button:active{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-pressed-state-layer-opacity,.10)),transparent)}
                .gramlot-group-labelbox>.label-box>.actions>.status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}`;
            this.actions = doc.createElement('span'); this.actions.className = 'actions';
            this.copyButton = doc.createElement('button'); this.copyButton.type = 'button';
            this.copyButton.textContent = '⧉'; this.copyButton.title = navigationText(this.ownerDocument, 'Copy TYTX');
            this.copyButton.setAttribute('aria-label', navigationText(this.ownerDocument, 'Copy TYTX'));
            this.menuButton = doc.createElement('button'); this.menuButton.type = 'button';
            this.menuButton.textContent = '▾'; this.menuButton.setAttribute('aria-label', navigationText(this.ownerDocument, 'Choose copy format'));
            this.menuButton.setAttribute('aria-expanded', 'false');
            this.copyMenu = doc.createElement('div'); this.copyMenu.className = 'copy-menu';
            this.copyMenu.id = `copy-menu-${randomId()}`; this.copyMenu.setAttribute('popover', 'auto');
            this.menuButton.setAttribute('aria-controls', this.copyMenu.id);
            for (const format of ['TYTX', 'JSON']) {
                const button = doc.createElement('button'); button.type = 'button'; button.textContent = navigationText(this.ownerDocument, 'Copy {format}', {format});
                button.addEventListener('click', () => { this.closeCopyMenu(); this.copyData(format); });
                this.copyMenu.append(button);
            }
            this.status = doc.createElement('span'); this.status.className = 'status';
            this.status.setAttribute('role', 'status');
            this.copyButton.addEventListener('click', () => this.copyData('TYTX'));
            this.menuButton.addEventListener('click', () => {
                if (this.#menuOpen) { this.closeCopyMenu(); return; }
                this.copyMenu.showPopover(); this.#menuOpen = true;
                positionPopup(this.copyMenu, this.menuButton, {align: 'end'});
                const view = doc.defaultView;
                this.#menuEvents = new view.AbortController();
                const options = {capture: true, signal: this.#menuEvents.signal};
                view.addEventListener('scroll', event => {
                    if (!event.composedPath().includes(this.copyMenu)) this.closeCopyMenu();
                }, options);
                view.addEventListener('resize', () => this.closeCopyMenu(), options);
                this.copyMenu.firstElementChild.focus();
            });
            this.copyMenu.addEventListener('toggle', event => {
                this.menuButton.setAttribute('aria-expanded', String(event.newState === 'open'));
                if (event.newState === 'closed') {
                    this.#menuOpen = false; this.#menuEvents?.abort(); this.#menuEvents = null;
                }
            });
            this.actions.append(this.copyButton, this.menuButton, this.status);
            // The renderer supplies the shared Labelbox after construction.
            this.labelboxStyle = style;
        }
        setLabelbox(layout) {
            super.setLabelbox(layout);
            layout.box.classList.add('gramlot-group-labelbox');
            this.labelBox.append(this.actions);
            layout.box.append(this.labelboxStyle, this.copyMenu);
        }
        closeCopyMenu() {
            if (this.#menuOpen) this.copyMenu.hidePopover();
            this.#menuOpen = false;
            this.#menuEvents?.abort(); this.#menuEvents = null;
            this.menuButton.setAttribute('aria-expanded', 'false');
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            if (!this.constructor.gramlotComponent.parameters.lbl_variant.enum.includes(this.parameters.lbl_variant)) throw new TypeError('groupBox lbl_variant must be bar, underline or card');
            this.box.classList.add('gramlot-group-labelbox');
            this.box.dataset.variant = this.parameters.lbl_variant;
            this.actions.hidden = !this.parameters.copy;
            if (!this.parameters.copy) this.closeCopyMenu();
            this.labelBox.hidden = this.labelBox.hidden && !this.parameters.copy;
            this.copyButton.disabled = this.#busy;
            this.menuButton.disabled = this.#busy;
            return rest;
        }
        async copyData(format = 'TYTX') {
            if (!['TYTX', 'JSON'].includes(format)) throw new TypeError('Copy format must be TYTX or JSON');
            if (!this.parameters.copy || this.#busy || !this.isConnected) return;
            const generation = ++this.#generation;
            this.copyButton.title = navigationText(this.ownerDocument, 'Copy TYTX');
            this.copyButton.textContent = '⧉'; this.status.textContent = '';
            this.#busy = true; this.copyButton.disabled = this.menuButton.disabled = true;
            this.ownerDocument.defaultView.clearTimeout(this.#timer);
            try {
                const bag = this.readDataScope();
                const text = format === 'TYTX' ? bag.toTytx() : JSON.stringify(bag.asDict(false, false, true), null, 2);
                await this.ownerDocument.defaultView.navigator.clipboard.writeText(text);
                if (generation !== this.#generation || !this.isConnected) return;
                this.copyButton.textContent = '✓'; this.status.textContent = navigationText(this.ownerDocument, 'Copied {format}', {format});
                this.#timer = this.ownerDocument.defaultView.setTimeout(() => {
                    this.copyButton.textContent = '⧉'; this.status.textContent = '';
                }, COPY_FEEDBACK_DURATION);
            } catch (error) {
                if (generation !== this.#generation || !this.isConnected) return;
                this.copyButton.textContent = '!';
                this.copyButton.title = this.status.textContent = navigationText(this.ownerDocument, 'Could not copy to the clipboard.');
            } finally {
                if (generation === this.#generation) {
                    this.#busy = false; this.copyButton.disabled = this.menuButton.disabled = false;
                }
            }
        }
        disconnectedCallback() {
            this.closeCopyMenu();
            this.#generation++; this.#busy = false;
            this.ownerDocument.defaultView.clearTimeout(this.#timer);
        }
    }
});
export default defineCollection({name: 'layout', components: [WelcomePane, TransformPane, Dialog, FloatingPane, FramePane, TrayPane, FormTrayPane, Formlet, GroupBox, ContentPane, BorderContainer, StackContainer, StackButtons, TabContainer]});
