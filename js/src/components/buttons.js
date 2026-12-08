import {renderIcon, iconSource} from '../icons.js';
import {labelboxContent} from '../view/labelbox.js';
import {choiceFieldStyles} from './choice-field-styles.js';
/** Built-in command surfaces. Execution stays in ButtonBinding, state in ControlAdapter. */
import {defineComponent, defineCollection} from './registry.js';
import {controlElement} from './bases.js';
import {projectParameters} from './parameters.js';
import {toolbarIconParameters} from './toolbar-icon-style.js';
import {MenuContainer, menuLine} from './menus.js';

const buttonVariants = [{name: 'standard'}, {name: 'primary'}, {name: 'secondary'}, {name: 'quiet'}];

function Command(HTMLElement) {
    return class extends controlElement(HTMLElement) {
        #actionPresentation = null;
        #captionObserver;
        // The active blocks of `blockCommand`.
        #blocks = 0;
        constructor() {
            super();
            const doc = this.ownerDocument;
            this.control = doc.createElement('button');
            this.control.type = 'button';
            this.control.id = 'control';
            this.icon = doc.createElement('span');
            this.icon.className = 'icon'; this.icon.setAttribute('iconslot', '');
            this.icon.setAttribute('aria-hidden', 'true');
            this.caption = doc.createElement('slot');
            this.control.append(this.icon, this.caption);
            this.controlBox.append(this.control);
            const style = doc.createElement('style');
            style.textContent = `:host{vertical-align:middle} :host([hidden]){display:none} .control-box{display:flex;align-items:stretch}
                button{display:inline-flex;align-items:center;justify-content:center;gap:var(--gramlot-button-gap,.35em);font:inherit;font-size:var(--gramlot-field-font-size,inherit);line-height:var(--gramlot-field-line-height,1.25);box-sizing:border-box;
                    color:var(--gramlot-button-color,var(--gramlot-ink,CanvasText));background:var(--gramlot-button-background,color-mix(in srgb,var(--gramlot-surface,Canvas) 84%,currentColor));
                    border:var(--gramlot-button-border,0);border-radius:var(--gramlot-radius-sm,4px);
                    min-block-size:max(var(--gramlot-button-height,24px),var(--gramlot-touch-target,0px));min-inline-size:var(--gramlot-touch-target,0px);
                    padding:var(--gramlot-button-padding,2px 8px);cursor:pointer}
                button:where(:not(.arrow)):hover:not(:disabled){background:var(--gramlot-button-hover,color-mix(in srgb,var(--gramlot-surface,Canvas) 74%,currentColor))}
                button:active:not(:disabled){filter:brightness(.9)}
                @media(prefers-contrast:more){button{border:2px solid currentColor}}
                .control-box[data-variant=primary]{color:var(--gramlot-surface,HighlightText)}
                [data-variant=primary] #control{
                    background:var(--gramlot-action,Highlight);color:inherit;border-color:transparent}
                [data-variant=primary] #control:hover:not(:disabled){
                    background:var(--gramlot-action-hover,Highlight)}
                :host(:is(.button--secondary,.button--quiet)) .control-box:not([data-variant]),.control-box:is([data-variant=secondary],[data-variant=quiet]){
                    color:var(--gramlot-action,CanvasText)}
                :host(.button--secondary) .control-box:not([data-variant]) #control,[data-variant=secondary] #control{
                    background:var(--gramlot-selected,Highlight);color:inherit;border-color:transparent}
                :host(.button--quiet) .control-box:not([data-variant]) #control,[data-variant=quiet] #control{
                    background:transparent;color:inherit;border:0}
                :host(:is(.button--secondary,.button--quiet)) .control-box:not([data-variant]) #control:hover:not(:disabled),
                :is([data-variant=secondary],[data-variant=quiet]) #control:hover:not(:disabled){
                    background:var(--gramlot-selected,Highlight);color:var(--gramlot-action-hover,CanvasText);border-color:var(--gramlot-action,CanvasText)}
                button:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,1px)}
                button:disabled,button[aria-disabled=true]{opacity:.55;cursor:not-allowed} .icon:empty{display:none} .icon img{display:block;width:100%;height:100%;object-fit:contain} .icon:has(img){width:1em;height:1em}
                .led{display:inline-block;width:.6em;height:.6em;border-radius:50%;background:var(--gramlot-button-led-off,#888)}
                [aria-pressed=true] .led{background:var(--gramlot-button-led-on,#2b9a46)}
                .arrow{border-start-start-radius:0;border-end-start-radius:0;border-inline-start:0}
                .split{border-start-end-radius:0;border-end-end-radius:0}
                .popup{position:fixed;inset:auto;margin:0;padding:var(--gramlot-popup-padding,4px);overflow:auto;
                    max-width:var(--gramlot-popup-available-width);max-height:var(--gramlot-popup-available-height);
                    border:1px solid var(--gramlot-border-control,#888);border-radius:var(--gramlot-radius-sm,4px);
                    color:var(--gramlot-ink,CanvasText);background:var(--gramlot-field-background,Canvas);box-shadow:0 3px 12px #0003}
                :host(:is([role=menuitem],[role=menuitemcheckbox])){display:block} :host(:is([role=menuitem],[role=menuitemcheckbox])) button:not(.standard-button){width:100%;justify-content:start;border:0;background:transparent}
                :host([role=separator]){display:block;border-top:1px solid var(--gramlot-border-control,#888);margin:.25em}
                :host([role=separator]) button{display:none}
                `;
            style.textContent += `
                #control:where(.icon-only){gap:0;padding:var(--gramlot-button-icon-padding,5px);
                    min-width:max(var(--gramlot-button-height,0px),calc(var(--gramlot-button-icon-size,24px) + 2 * var(--gramlot-button-icon-padding,6px)),var(--gramlot-touch-target,0px));
                    min-height:max(var(--gramlot-button-height,0px),calc(var(--gramlot-button-icon-size,24px) + 2 * var(--gramlot-button-icon-padding,6px)),var(--gramlot-touch-target,0px));
                    background:transparent;border:0;line-height:1}
                #control.icon-only .icon{display:inline-flex;align-items:center;justify-content:center;flex:none;
                    width:var(--gramlot-button-icon-size,24px);height:var(--gramlot-button-icon-size,24px);
                    font-size:var(--gramlot-button-icon-size,24px);line-height:1}
                #control:where(.icon-only):hover:not(:disabled){background:var(--gramlot-selected,Highlight)}
                #control.icon-only:is([aria-pressed=true],[aria-checked=true],[aria-expanded=true]){background:var(--gramlot-selected,Highlight);color:var(--gramlot-action,CanvasText)}
                #control.icon-only .led{display:none}
                @media(forced-colors:active){
                    #control:not(.menu-row){background:ButtonFace!important;color:ButtonText!important;border:1px solid ButtonText!important;filter:none}
                    #control.icon-only:is([aria-pressed=true],[aria-checked=true],[aria-expanded=true]){background:Highlight!important;color:HighlightText!important}}
            `;
            this.shadowRoot.append(style);
            this.#captionObserver = new this.ownerDocument.defaultView.MutationObserver(() => this.refreshIconOnly());
        }
        connectedCallback() {
            super.connectedCallback();
            const options = {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['hidden','slot']};
            this.#captionObserver.observe(this, options);
            this.#captionObserver.observe(this.control, options);
            this.refreshIconOnly();
        }
        disconnectedCallback() { this.#captionObserver.disconnect(); }
        releaseControl() { this.#captionObserver.disconnect(); super.releaseControl(); }
        refreshIconOnly() {
            const hasContent = node => node.nodeType === 3 ? Boolean(node.textContent.trim())
                : node.nodeType === 1 && !node.hidden && node.getAttribute('slot') !== 'menu';
            const slottedCaption = !this.caption.hidden && this.caption.assignedNodes().some(hasContent);
            const extraCaption = [...this.control.children].some(node =>
                node !== this.icon && node !== this.caption && !node.hidden &&
                !node.matches('.led,.menu-check,.menu-arrow') &&
                !(node.matches('.menu-caption') && this.control.classList.contains('toolbar-tooltip')) &&
                Boolean(node.textContent.trim()));
            this.control.classList.toggle('icon-only', !this.control.classList.contains('menu-row') &&
                Boolean(this.icon.textContent || this.icon.firstElementChild) && !slottedCaption && !extraCaption);
        }
        /** Whether the command runs nothing: the authored `disabled`, or a block of `blockCommand` (#192). */
        get disabled() { return this.control.disabled || this.#blocks > 0; }
        set disabled(value) { this.control.disabled = Boolean(value); }
        /**
         * Block the control until the returned function runs (#192). The block does not set the native
         * `disabled`, so the focus stays on the control: it sets `aria-disabled`, and the ButtonBinding
         * stops each click with `stopBlockedClick`.
         * The authored `disabled` stays native, as before.
         */
        blockCommand() {
            this.#blocks++;
            this.control.setAttribute('aria-disabled', 'true');
            return () => {
                this.#blocks--;
                if (this.#blocks === 0) this.control.removeAttribute('aria-disabled');
            };
        }
        /** Stop a click during a block: the listeners after the ButtonBinding get nothing (#192). */
        stopBlockedClick(event) {
            if (this.#blocks === 0) return;
            event.preventDefault();
            event.stopImmediatePropagation();
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            this.control.disabled = Boolean(this.parameters.disabled);
            this.control.readOnly = Boolean(this.parameters.readonly);
            this.renderIcon(this.parameters.icon);
            if (attrs['aria-label'] != null) this.control.setAttribute('aria-label', attrs['aria-label']);
            else this.control.removeAttribute('aria-label');
            if (this.#actionPresentation) this.setActionPresentation(this.#actionPresentation);
            return rest;
        }
        setVariant(variant) {
            if (variant === null) delete this.controlBox.dataset.variant;
            else this.controlBox.dataset.variant = variant;
        }
        renderIcon(icon) { renderIcon(this, this.icon, icon); this.refreshIconOnly(); }
        get entryIcon() { return this.parameters.icon; }
        get entryIconSrc() { return iconSource(this, this.entryIcon); }
        setActionPresentation(presentation) {
            this.#actionPresentation = presentation;
            this.hidden = presentation.hidden;
            this.renderIcon(presentation.icon);
            this.title = presentation.title;
            this.control.setAttribute('aria-label', presentation.title);
            this.refreshIconOnly();
        }
        attachCommand() {}
        releaseCommand() {}
        commandTarget() { return this; }
        prepareCommand() { return !this.disabled; }
    };
}
Command.parameters = {
    action: {dtype: 'T', nullable: true},
    disabled: {dtype: 'B', default: false, binding: 'read'},
    icon: {dtype: 'T', default: '', binding: 'read'}
};
export const Button = defineComponent({name: 'button', tag: 'gramlot-button', base: Command, variants: buttonVariants,
    command: true, subTags: '*', implementation: Base => class extends Base {}});
export const ToggleButton = defineComponent({name: 'toggleButton', tag: 'gramlot-toggle-button', base: Command, variants: buttonVariants,
    command: true, subTags: '*', parameters: {value: {dtype: 'B', default: false, binding: 'twoWay'},
        readonly: {dtype: 'B', default: false, binding: 'read'}},
    implementation: Base => class extends Base {
        #value = false;
        constructor() {
            super();
            const led = this.ownerDocument.createElement('span');
            led.className = 'led'; led.setAttribute('aria-hidden', 'true');
            this.control.prepend(led);
            this.writeControlValue(false);
        }
        get commitOnChange() { return true; }
        readControlValue() { return this.#value; }
        writeControlValue(value) {
            this.#value = value;
            this.control.setAttribute('aria-pressed', String(value));
        }
        prepareCommand(event) {
            if (!super.prepareCommand(event) || this.control.readOnly) return false;
            this.writeControlValue(!this.#value);
            this.control.dispatchEvent(new this.ownerDocument.defaultView.Event('change'));
            return true;
        }
    }
});

export const Menu = defineComponent({name:'menu',tag:'gramlot-menu',base:MenuContainer,
    subTags:'menuline,spacer,contentPane',parameters:{
        ...toolbarIconParameters,
        showTooltip:{dtype:'B',nullable:true,binding:'read'},
        presentation:{dtype:'T',default:'popup',enum:['popup','bar']},
        orientation:{dtype:'T',default:'horizontal',enum:['horizontal','vertical']},
        modifiers:{dtype:'T',nullable:true},
        labelPosition:{dtype:'T',binding:'read',default:'beside',enum:['beside','below','tooltip']},icon_size:{dtype:'R',binding:'read',default:24},
        resolver:{dtype:'T',nullable:true},cacheTime:{dtype:'R',default:-1},sync:{dtype:'B',default:false}
    },implementation:Base=>class extends Base {}});
export const MenuLine = defineComponent({name:'menuline',tag:'gramlot-menu-line',base:Command,
    command:true,subTags:'*',parameters:{
        command:{dtype:'T',nullable:true},caption:{dtype:'T',nullable:true,binding:'read'},code:{dtype:'T',nullable:true},
        checked:{dtype:'B',nullable:true,binding:'read'},tooltip:{dtype:'T',nullable:true,binding:'read'},
        labelPosition:{dtype:'T',binding:'read',nullable:true,enum:['beside','below','tooltip']},icon_size:{dtype:'R',binding:'read',nullable:true},
        ...toolbarIconParameters,
        badge:{dtype:['T','L','R'],nullable:true,binding:'read'},badge_color:{dtype:'T',nullable:true,binding:'read'},
        expandInBar:{dtype:'R',nullable:true},group:{dtype:'B',default:false},
        parameters:{annotation:{kind:'type',module:'builtins',name:'dict'},nullable:true},favorite:{dtype:'B',default:false}
    },implementation:menuLine});
export const Spacer = defineComponent({name:'spacer',tag:'gramlot-spacer',base:HTMLElement=>class extends HTMLElement {
    projectAttributes(attrs) {
        const rest=projectParameters(this,attrs),{size,flex}=this.parameters;
        if (size!=null && flex!=null) throw new TypeError('spacer accepts size or flex, not both');
        if (size!=null && (!Number.isFinite(size)||size<0) || flex!=null && (!Number.isFinite(flex)||flex<=0)) throw new TypeError('Invalid spacer size/flex');
        this.style.flex=flex!=null?`${flex} 1 0px`:`0 0 ${size??0}px`;
        this.setAttribute('aria-hidden','true');return rest;
    }
},parameters:{size:{dtype:'R',nullable:true},flex:{dtype:'R',nullable:true}},implementation:Base=>class extends Base {}});
export const DropDownButton = defineComponent({name:'dropDownButton',tag:'gramlot-drop-down-button',base:Command, variants: buttonVariants,
    command:true,subTags:'*',parameters:{persist:{dtype:'B',default:false}},
    implementation:Base=>class extends Base {
        #selected=null; #observer; #storageKey=null; #arrow; #chosenCaption;
        constructor() {
            super();const doc=this.ownerDocument;
            this.control.classList.add('split');
            this.controlBox.classList.add('choice-field');
            const affordance=doc.createElement('style');
            affordance.textContent=choiceFieldStyles + `
                .choice-field{inline-size:fit-content;color:var(--gramlot-button-color,var(--gramlot-ink,CanvasText))}
                .choice-field>.arrow{inset-block:0}
                #control.split{border-radius:var(--gramlot-radius-sm,4px);padding-inline-end:calc(var(--gramlot-choice-toggle-width,1.6em) + .5em)}
            `;
            this.shadowRoot.append(affordance);
            this.#chosenCaption=doc.createElement('span');this.#chosenCaption.hidden=true;this.control.append(this.#chosenCaption);
            this.#arrow=doc.createElement('button');this.#arrow.type='button';this.#arrow.className='arrow choice-toggle';
            this.#arrow.setAttribute('aria-label','Open menu');this.#arrow.setAttribute('aria-haspopup','menu');this.#arrow.setAttribute('aria-expanded','false');
            this.controlBox.append(this.#arrow);
            const slot=doc.createElement('slot');slot.name='menu';this.shadowRoot.append(slot);
            this.#arrow.addEventListener('click',event=>{event.stopPropagation();if(this.menu.opened)this.closeMenu();else this.openMenu();});
            this.#arrow.addEventListener('keydown',event=>{if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();this.openMenu(event.key==='ArrowUp');}});
        }
        get menu(){return [...this.children].map(labelboxContent).find(child=>child.localName==='gramlot-menu');}
        get menuItems(){return this.menu?.items??[];}
        projectAttributes(attrs,adapt){const rest=super.projectAttributes(attrs,adapt);this.#arrow.disabled=this.control.disabled;
            if(this.control.disabled)this.menu?.close(false);this.#refreshCaption();return rest;}
        attachCommand(){
            if(this.parameters.persist){
                if(!this.id)throw new TypeError('dropDownButton persist requires an explicit id');
                this.#storageKey=`gramlot:command:${this.ownerDocument.location.pathname}${this.ownerDocument.location.search}:${this.id}`;
                try{this.#selected=this.ownerDocument.defaultView.localStorage.getItem(this.#storageKey);}catch{/* storage may be disabled */}
            }
            this.#refreshCaption();this.#observer=new this.ownerDocument.defaultView.MutationObserver(()=>this.#refreshCaption());
            this.#observer.observe(this,{childList:true,subtree:true,characterData:true});
        }
        releaseCommand(){this.#observer?.disconnect();this.menu?.close(false);}
        commandTarget(event){if(event?.composedPath().includes(this.menu))return null;
            return this.menuItems.find(item=>item.occurrence===this.#selected)??this;}
        selectCommand(item,remember){if(remember){this.#selected=item.occurrence;
            if(this.#storageKey)try{this.ownerDocument.defaultView.localStorage.setItem(this.#storageKey,this.#selected);}catch{/* keep in-memory choice */}
            this.#refreshCaption();}this.closeMenu();}
        #refreshCaption(){
            const codes=this.menuItems.map(item=>item.occurrence).filter(Boolean);
            if(new Set(codes).size!==codes.length)throw new TypeError('Dropdown menu codes must be unique');
            const target=this.commandTarget(),selected=target!==this;
            this.caption.hidden=selected;this.#chosenCaption.hidden=!selected;
            this.#chosenCaption.textContent=selected?target.entryCaption:'';
            this.renderIcon(target.entryIcon, target.entryIconSrc);
        }
        openMenu(last=false){if(!this.disabled)this.menu?.open(this.#arrow,last);}
        closeMenu(){this.menu?.close();}
    }
});
export default defineCollection({name:'buttons',components:[Button,ToggleButton,DropDownButton,Menu,MenuLine,Spacer]});
