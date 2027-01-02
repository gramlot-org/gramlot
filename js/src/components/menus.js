import {navigationText} from './navigation-messages.js';
/** Shared popup/permanent menu presentation. Source and execution stay in bindings. */
import {labelboxContent, labelboxPresentation} from '../view/labelbox.js';
import {projectToolbarIconStyle} from './toolbar-icon-style.js';
import {projectParameters} from './parameters.js';
import {positionPopup} from './popup.js';
import {commandStyle} from '../icon-presets.js';
import {attachTouchDrag} from './menu-touch.js';
import {ToolbarOverflow} from './toolbar-overflow.js';

const statusText = {loading:'Loading…', empty:'No items', error:'Could not load'};

// Keyboard navigation and presentation follow the visible bar. Command binding
// and Source ownership continue to follow the original menu hierarchy.
function containingMenu(element) {
    const menu = element.parentElement?.closest('gramlot-menu');
    return menu?.hasAttribute('data-menu-inline') ? menu.parentMenu : menu ?? null;
}

export function MenuContainer(HTMLElement) {
    return class extends HTMLElement {
        #events; #observer; #active = null; #previous = []; #opener = null;
        #overflow; #message; #retry; #slot; #opened = false; #attachment; #attachmentEvents;
        constructor() {
            super();
            const doc = this.ownerDocument, shadow = this.attachShadow({mode: 'open'});
            const style = doc.createElement('style');
            style.textContent = `:host{box-sizing:border-box;color:var(--gramlot-ink,CanvasText)}
                :host([role=menu]){position:fixed;inset:auto;margin:0;padding:3px;min-width:0;width:max-content;font:inherit;
                  max-width:min(28rem,var(--gramlot-popup-available-width));max-height:var(--gramlot-popup-available-height);overflow:auto;
                  background:var(--gramlot-comp-menu-container-color,var(--gramlot-color-bg-container,Canvas));color:var(--gramlot-color-text,CanvasText);
                  border:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder);border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);box-shadow:var(--gramlot-sys-elevation-shadow-2)}
                :host([role=toolbar][aria-orientation=vertical]){flex-direction:column;align-items:stretch}
                :host([role=toolbar]){display:flex;box-shadow:var(--gramlot-toolbar-bevel,none);gap:var(--gramlot-toolbar-gap,4px);align-items:center;
                  --gramlot-toolbar-icon-size:var(--gramlot-button-icon-size,24px)}
                :host([role=menu]) ::slotted([role=separator]){margin:5px 7px 5px 2.5rem;border-top:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder))}
                :host([role=toolbar][aria-orientation=horizontal]) ::slotted([role=separator]){border-top:0;border-left:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder));align-self:stretch;margin:4px}
                :host([role=toolbar][aria-orientation=vertical]) ::slotted([role=separator]){border-left:0;border-top:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder));align-self:stretch;margin:4px}
                :host([data-menu-inline]){display:inline-flex;position:static;inset:auto;align-items:center;gap:var(--gramlot-toolbar-gap,4px);margin:0;padding:0;border:0;box-shadow:none;background:transparent;width:max-content;max-width:none;max-height:none;overflow:visible}
                :host([data-menu-inline=vertical]){flex-direction:column}
                :host([data-menu-inline]) ::slotted(*){flex-shrink:0}
                :host([hidden]){display:none!important} slot{display:contents} .status{padding:.4em;color:var(--gramlot-color-text-secondary,CanvasText)}
                .status:empty{display:none} button{font:inherit}`;
            this.#slot = doc.createElement('slot');
            this.#message = doc.createElement('span'); this.#message.className = 'status'; this.#message.setAttribute('role', 'status');
            this.#retry = doc.createElement('button'); this.#retry.hidden = true;
            this.#retry.addEventListener('click', event => { event.stopPropagation(); this.menuBinding.load(true); });
            shadow.append(style, this.#slot, this.#message, this.#retry);
            this.#overflow=new ToolbarOverflow(this,this.#slot);
            this.addEventListener('keydown', event => this.#key(event));
            this.addEventListener('focusin', event => {
                const item = event.composedPath().find(node => this.items.includes(node));
                if (item) { this.#active = item; this.refreshItems(); }
            });
        }
        get permanent() { return this.parameters.presentation === 'bar'; }
        // Only a declared size overrides the live density token.
        get toolbarIconSize() {
            return this.menuBinding?.node.hasAttr('icon_size') ? this.parameters.icon_size : null;
        }
        get opened() { return this.permanent || this.#opened; }
        get items() { return [...this.querySelectorAll('gramlot-menu-line')].filter(item => item.menuOwner===this && !item.parameters.group && !item.hasAttribute('data-menu-expanded')); }
        get overflow() { return this.#overflow; }
        isOverflowed(item) { return this.#overflow.contains(item); }
        get visibleItems() { return this.items.filter(item => labelboxPresentation(item).slot!=='suppressed' && !item.hidden && !item.closest('[hidden]') && item.getAttribute('role') !== 'separator'); }
        get usableItems() { return this.visibleItems.filter(item => !item.disabled); }
        #alternateParent = null;
        #alternates = [];
        get parentMenu() { return this.#alternateParent ?? containingMenu(this); }
        #clearAlternates() {
            for (const line of this.#alternates) {
                line.submenu.close(false);
                line.submenu.#alternateParent=null;
                line.remove();
            }
            this.#alternates=[];
        }
        #touchAlternates(owner) {
            this.#clearAlternates();
            for (const other of owner.children) {
                if (other.localName!=='gramlot-menu' || other.hidden || other.permanent ||
                    other.parameters.modifiers==null || other.parameters.modifiers==='*') continue;
                if (!other.visibleItems.length && !other.parameters.resolver && !other.parameters.storepath) continue;
                const line=this.ownerDocument.createElement('gramlot-menu-line');
                line.alternate=other;
                line.projectAttributes({caption:other.menuBinding.node.getAttr('title') || other.parameters.modifiers});
                line.addEventListener('click',event=>line.prepareCommand(event));
                this.append(line);
                this.#alternates.push(line);
                other.#alternateParent=this;
                line.attachCommand();
            }
        }
        #updateStyle = () => {this.refreshItems();this.#overflow.schedule();};
        connectedCallback() {
            this.ownerDocument.addEventListener('gramlot:icon-theme',this.#updateStyle);
            this.#observer = new this.ownerDocument.defaultView.MutationObserver(() => {this.refreshItems();this.#overflow.schedule();});
            this.#observer.observe(this, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['hidden','disabled']});
            this.refreshItems();
            this.#attachOpening();
            this.#overflow.connect();
            if (this.permanent) this.menuBinding?.load();
        }
        disconnectedCallback() { this.#clearAlternates(); this.ownerDocument.removeEventListener('gramlot:icon-theme',this.#updateStyle); this.#overflow.disconnect(); this.#observer?.disconnect(); this.#events?.abort(); this.#attachmentEvents?.abort(); this.#attachment=null; this.#opened = false; }
        projectAttributes(attrs) {
            const rest = projectParameters(this, attrs);
            this.#modifierKeys();
            if(!Number.isFinite(this.parameters.icon_size)||this.parameters.icon_size<=0)throw new TypeError('menu icon_size must be positive');
            this.setAttribute('role', this.permanent ? 'toolbar' : 'menu');
            this.setAttribute('aria-orientation', this.permanent ? this.parameters.orientation : 'vertical');
            // tabindex=-1 on a shadow host also removes its slotted commands from sequential focus.
            if (this.permanent || this.hasAttribute('data-menu-inline')) this.removeAttribute('tabindex');
            else this.tabIndex = -1;
            if (this.permanent) this.removeAttribute('popover');
            else this.setAttribute('popover','manual');
            this.refreshItems();
            this.#overflow.schedule();
            return projectToolbarIconStyle(this, rest);
        }
        #modifierKeys() {
            const value=this.parameters.modifiers;
            if (value==null) return null;
            if (value==='*') return [];
            const keys=value.trim().toLowerCase().split(/[,\s]+/);
            if (!keys.length || keys.some(key=>!['shift','ctrl','alt','meta'].includes(key)) || new Set(keys).size!==keys.length) {
                throw new TypeError('Menu modifiers require *, or a combination of Shift, Ctrl, Alt and Meta');
            }
            return keys;
        }
        #attachOpening() {
            const owner=labelboxPresentation(this).parentElement;
            if (this.permanent || !owner) return;
            if (['gramlot-menu-line','gramlot-drop-down-button'].includes(owner.localName)) { labelboxPresentation(this).slot='menu'; return; }
            if (owner.localName==='gramlot-grouplet-card') { labelboxPresentation(this).slot='card-menu'; return; }
            labelboxPresentation(this).removeAttribute('slot');
            if (owner.localName==='gramlot-menu') return;
            this.#attachment=owner;
            this.#attachmentEvents=new this.ownerDocument.defaultView.AbortController();
            const options={signal:this.#attachmentEvents.signal};
            const open=(event,path=event.composedPath())=>{
                if (this.hidden || this.permanent || path.some(node=>node.localName==='gramlot-menu')) return;
                if (path.some(node=>node instanceof this.ownerDocument.defaultView.Element && (node.disabled===true || node.getAttribute('aria-disabled')==='true'))) return;
                const keys=this.#modifierKeys();
                if (event.type==='click') {
                    if (keys===null || event.button!==0 || ['shift','ctrl','alt','meta'].some(key=>Boolean(event[key+'Key'])!==keys.includes(key))) return;
                } else if (keys!==null) return;
                if (event.type!=='pointerdown') { event.preventDefault(); event.stopPropagation(); }
                const context=this.menuBinding.contextFor(event,path);
                if (!this.menuBinding.prepare(context)) return;
                this.#clearAlternates();
                if (event.pointerType==='touch') this.#touchAlternates(owner);
                const keyboard=event.type==='keydown';
                const rect=keyboard ? owner.getBoundingClientRect() : null;
                this.open(owner,false,keyboard ? {x:this.matches(':dir(rtl)') ? rect.right-8 : rect.left+8,y:rect.top+8} : {x:event.clientX,y:event.clientY});
            };
            if (this.parameters.modifiers==null) attachTouchDrag(owner,options.signal,this,open);
            owner.addEventListener('click',open,{...options,capture:this.parameters.modifiers!=null});
            owner.addEventListener('contextmenu',open,options);
            owner.addEventListener('keydown',event=>{
                if (event.key==='ContextMenu' || event.key==='F10' && event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) open(event);
            },options);
        }
        setStatus(status) {
            this.status = status;
            this.#message.textContent = statusText[status] ? navigationText(this.ownerDocument, statusText[status]) : '';
            this.#retry.textContent = navigationText(this.ownerDocument, 'Retry');
            this.#retry.hidden = status !== 'error';
            this.setAttribute('aria-busy', String(status === 'loading'));
            for (const item of this.items) item.refreshAvailability();
            this.refreshItems();
        }
        refreshItems() {
            if (this.hasAttribute('data-menu-inline')) return;
            for(const group of this.querySelectorAll('gramlot-menu-line'))if(group.menuOwner===this && group.parameters.group)group.refreshAvailability();
            for(const item of this.items)item.refreshAvailability();
            const usable = this.usableItems;
            // Reserve only the adornments used by this menu; keep captions aligned.
            for (const [part, present, width] of [
                ['check', this.visibleItems.some(item => item.parameters.checked != null), '1.4em'],
                ['icon', this.visibleItems.some(item => item.entryIcon || item.entryIconSrc), '1.5em'],
                ['arrow', this.visibleItems.some(item => item.submenu), '.9em'],
            ]) this.style.setProperty(`--gramlot-menu-${part}-track`, present ? width : '0px');
            if (this.#active && !usable.includes(this.#active)) {
                const index = this.#previous.indexOf(this.#active);
                const next = this.#previous.slice(index+1).find(item => usable.includes(item))
                    ?? this.#previous.slice(0,index).reverse().find(item => usable.includes(item));
                this.#active = next ?? null;
                if (this.opened && this.contains(this.ownerDocument.activeElement) && this.status !== 'loading') {
                    if (next) next.focus();
                    else if (this.permanent) this.focus(); else this.close();
                }
            }
            const visible=usable.filter(item=>!this.isOverflowed(item));
            for (const item of this.items) item.control.tabIndex = this.permanent && item === (visible.includes(this.#active)?this.#active:visible[0]) ? 0 : -1;
            this.#previous = this.items;
        }
        open(opener, last = false, point = null) {
            if (this.permanent) return;
            this.#opener = opener;
            if (!this.#opened) { this.showPopover(); this.#opened = true; }
            opener.setAttribute('aria-expanded','true');
            this.#events?.abort();
            this.#events = new this.ownerDocument.defaultView.AbortController();
            const options = {signal:this.#events.signal};
            const place = () => positionPopup(this, opener, {point,placement:this.parentMenu && (!this.parentMenu.permanent || this.parentMenu.parameters.orientation==='vertical' || this.parentMenu.isOverflowed(this.parentElement)) ? 'side' : 'bottom'});
            place();
            this.ownerDocument.addEventListener('scroll',place,{...options,capture:true});
            // The open chain closes when the window resizes, loses focus or becomes hidden.
            this.ownerDocument.defaultView.addEventListener('resize',() => this.closeChain(false),options);
            this.ownerDocument.defaultView.addEventListener('blur',() => this.closeChain(false),options);
            this.ownerDocument.addEventListener('visibilitychange',() => {
                if (this.ownerDocument.visibilityState==='hidden') this.closeChain(false);
            },options);
            this.ownerDocument.addEventListener('pointerdown',event => {
                if (!event.composedPath().includes(this) && !this.#alternates.some(line=>event.composedPath().includes(line.submenu)) && (opener===this.#attachment || !event.composedPath().includes(opener))) this.closeChain(false);
            },options);
            this.menuBinding?.load().then(() => {
                if (this.#opened && (this.ownerDocument.activeElement === this || !this.contains(this.ownerDocument.activeElement))) this.focusEntry(last);
                if (this.#opened) place();
            });
            this.focusEntry(last);
        }
        focusEntry(last = false) {
            const usable = this.usableItems;
            const target = usable[last ? usable.length-1 : 0];
            if (target) { this.#active=target; target.focus(); }
            else (this.querySelector('[autofocus]') ?? this).focus();
        }
        close(restore = true) {
            for (const child of this.querySelectorAll('gramlot-menu')) if (!child.permanent) child.close(false);
            if (this.permanent) {this.#overflow.close(restore);return;}
            if (!this.#opened) return;
            this.#clearAlternates();
            if(this.menuBinding) this.menuBinding.context=null;
            this.hidePopover(); this.#opened = false; this.#events?.abort();
            this.#opener?.setAttribute('aria-expanded','false');
            if (restore && this.#opener?.isConnected) this.#opener.focus();
        }
        closeChain(restore = true) {
            const parent = this.parentMenu;
            this.close(restore && !parent);
            if (parent && !parent.permanent) parent.closeChain(restore);
            else if(parent?.isOverflowed(this.parentElement))parent.overflow.close(restore);
            else if (restore && this.#opener?.isConnected) this.#opener.focus();
        }
        #key(event) {
            if (event.defaultPrevented || event.composedPath().find(node => node.localName === 'gramlot-menu' && !node.hasAttribute('data-menu-inline')) !== this) return;
            const item = event.composedPath().find(node => this.items.includes(node));
            // Embedded editors retain their editing and Tab behavior.
            if (!item && event.target !== this && (event.key !== 'Escape' || this.permanent)) return;
            const inOverflow=item && this.isOverflowed(item);
            const items=this.usableItems.filter(entry=>this.isOverflowed(entry)===Boolean(inOverflow)), index=items.indexOf(item);
            const rtl = this.matches(':dir(rtl)');
            const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
            const back = rtl ? 'ArrowRight' : 'ArrowLeft';
            const horizontal = this.permanent && !inOverflow && this.parameters.orientation === 'horizontal';
            const nextKey = horizontal ? forward : 'ArrowDown';
            const prevKey = horizontal ? back : 'ArrowUp';
            let next;
            if (event.key===nextKey) next=Math.min(items.length-1,index+1);
            if (event.key===prevKey) next=Math.max(0,index-1);
            if (event.key==='Home') next=0;
            if (event.key==='End') next=items.length-1;
            if (next!==undefined) { event.preventDefault(); event.stopPropagation(); items[next]?.focus(); return; }
            if ((!this.permanent || inOverflow) && event.key===forward && item?.submenu) {
                event.preventDefault(); event.stopPropagation(); item.openSubmenu();
            } else if ((event.key==='Escape' && (!this.permanent || this.overflow.opened || this.items.some(entry=>entry.submenu?.opened))) || (!this.permanent && event.key===back && this.parentMenu)) {
                event.preventDefault(); event.stopPropagation(); this.close();
            } else if (event.key==='Tab') this.closeChain(false);
        }
    };
}

export function menuLine(Base) {
    return class extends Base {
        #accessibleLabel; #group; #caption; #check; #arrow; #hover; #registry = null; #authoredDisabled = false;
        constructor() {
            super();
            const doc=this.ownerDocument;
            this.#caption=doc.createElement('span'); this.#check=doc.createElement('span');
            this.#caption.className='menu-caption'; this.#check.className='menu-check';
            this.#arrow=doc.createElement('span'); this.#arrow.className='menu-arrow';
            this.#arrow.setAttribute('aria-hidden','true');
            this.#check.setAttribute('aria-hidden','true');
            this.control.prepend(this.#check); this.control.append(this.#caption,this.#arrow);
            const style=doc.createElement('style');
            style.textContent=`:host{color:var(--gramlot-ink,CanvasText)} .control-box{height:100%} .control-box:has(.toolbar-button){color:inherit}
                .menu-check:empty,.menu-arrow:empty{display:none}
                button.menu-row{--_container-color:transparent;color:var(--gramlot-comp-menu-list-item-label-text-color,var(--gramlot-color-text,CanvasText));display:grid;grid-template-columns:var(--gramlot-menu-check-track,0px) var(--gramlot-menu-icon-track,0px) minmax(0,1fr) var(--gramlot-menu-arrow-track,0px);column-gap:0;
                  align-items:center;width:100%;min-height:max(calc(var(--gramlot-button-height,20px) + 4px),var(--gramlot-touch-target,0px));padding:var(--gramlot-button-padding,2px 7px);
                  line-height:1.3;text-align:start;border:0;border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);background:var(--_container-color);cursor:default}
                .menu-row .menu-check,.menu-row .icon,.menu-row .menu-arrow{display:flex;align-items:center;justify-content:start;min-width:0}
                .menu-row .menu-check{grid-column:1}.menu-row .icon{grid-column:2}
                .menu-row .menu-caption{grid-column:3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
                .menu-row .menu-arrow{grid-column:4;font-size:1.2em;line-height:1}
                #control.menu-row:is([aria-checked=true],[aria-expanded=true]){
                  --_container-color:var(--gramlot-color-secondary-bg,Highlight);color:var(--gramlot-color-secondary-bg-ink,HighlightText)}
                #control:is(.menu-row,.toolbar-button):focus-visible:not(:hover,:active){
                  background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-focus-state-layer-opacity,.10) * 100%),var(--_container-color))}
                #control:is(.menu-row,.toolbar-button):focus-visible{
                  outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
                #control:is(.menu-row,.toolbar-button):is([aria-checked=true],[aria-expanded=true]):focus-visible{
                  outline-color:var(--gramlot-focus-custom-color,currentColor)}
                button.menu-row:disabled{cursor:default}
                :host button.toolbar-button{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:var(--gramlot-button-gap,6px);
                  box-sizing:border-box;width:100%;height:100%;min-width:max(var(--gramlot-field-height,38px),var(--gramlot-touch-target,0px));min-height:max(var(--gramlot-field-height,38px),var(--gramlot-touch-target,0px));padding:var(--gramlot-button-padding,6px 5px);border:0;border-radius:var(--gramlot-comp-button-small-container-shape-square,var(--gramlot-radius-sm,4px));
                  --_container-color:transparent;background:var(--_container-color);cursor:pointer;line-height:1.2;white-space:nowrap}
                :host button.toolbar-button .icon{display:inline-flex;align-items:center;justify-content:center;
                  width:var(--gramlot-toolbar-icon-size,24px);height:var(--gramlot-toolbar-icon-size,24px);font-size:var(--gramlot-toolbar-icon-size,24px);line-height:1}
                #control.toolbar-button.icon-only{justify-content:center;--gramlot-button-icon-size:var(--gramlot-toolbar-icon-size,24px);
                  border-radius:var(--gramlot-comp-icon-button-small-container-shape-square,var(--gramlot-radius-sm,4px))}
                #control.toolbar-button.icon-only:where(:not(:disabled,[aria-disabled=true])){color:inherit}
                :host(:not([data-menu-group-rows])) #control.toolbar-button.icon-only{
                  min-height:max(var(--gramlot-field-height,0px),calc(var(--gramlot-toolbar-icon-size,24px) + 2 * var(--gramlot-button-icon-padding,4px)),var(--gramlot-touch-target,0px));padding-block:var(--gramlot-button-icon-padding,3px)}
                #control.toolbar-button:is([aria-checked=true],[aria-expanded=true]){
                  --_container-color:var(--gramlot-comp-toolbar-selected-background,var(--gramlot-selected,var(--gramlot-color-secondary-bg,Highlight)));
                  color:var(--gramlot-comp-toolbar-selected-color,var(--gramlot-ink,HighlightText));
                  border-radius:var(--gramlot-comp-toolbar-selected-shape,var(--gramlot-comp-icon-button-small-container-shape-square,4px))}
                @media(forced-colors:active){
                  #control.menu-row:is([aria-expanded=true],[aria-checked=true],:hover,:focus-visible){
                    forced-color-adjust:none;background:Highlight;color:HighlightText}
                  #control.menu-row:disabled{color:GrayText;opacity:1}}
                .icon{position:relative;color:var(--gramlot-toolbar-icon-color,inherit)}
                .menu-caption{opacity:var(--gramlot-icon-opacity,1)}
                .icon[data-badge]::after{content:attr(data-badge);position:absolute;inset-block-start:-.3em;inset-inline-end:-.6em;
                  min-width:var(--gramlot-comp-badge-large-size,16px);padding:0 .22em;box-sizing:border-box;border-radius:var(--gramlot-comp-badge-large-shape,999px);text-align:center;
                  font:var(--gramlot-sys-typescale-label-small-weight,500) var(--gramlot-sys-typescale-label-small-size,11px)/var(--gramlot-comp-badge-large-size,16px) var(--gramlot-sys-typescale-label-small-font,sans-serif);
                  background:var(--gramlot-icon-badge-background,var(--gramlot-tab-badge-background,var(--gramlot-comp-badge-large-color,Highlight)));
                  color:var(--gramlot-tab-badge-color,var(--_badge-color,var(--gramlot-comp-badge-large-label-text-color,HighlightText)));pointer-events:none}
                :host button.toolbar-button .icon:empty{display:none}
                :host button.toolbar-button:disabled{cursor:default}
                :host button.toolbar-below{flex-direction:column;gap:3px;min-width:54px}
                :host button.toolbar-below .menu-caption{font-size:var(--gramlot-sys-typescale-label-small-size,11px);line-height:1.2}
                :host button.toolbar-tooltip .menu-caption{display:none}
                :host button.toolbar-button .menu-check{display:none}
                :host button.toolbar-button .icon > .menu-arrow{position:absolute;inset-inline-end:0;bottom:1px;
                  width:0;height:0;border-inline:4px solid transparent;border-top:5px solid currentColor;
                  font-size:0;pointer-events:none}`;
            style.textContent+=`
                :host([role=group]){display:block;min-width:0}
                :host([role=group]) .control-box,:host([role=separator]) .control-box,:host([data-menu-expanded]) .control-box{display:none}
                .menu-group{display:flex;align-items:center;gap:var(--gramlot-toolbar-gap,4px);flex-wrap:nowrap}
                .menu-group ::slotted(*){flex-shrink:0}
                .menu-group[hidden]{display:none}
                :host([data-menu-overflow]) .menu-group,:host([data-menu-group-rows]) .menu-group{flex-direction:column;align-items:stretch;padding:3px 0}
                :host([data-menu-overflow][role=group]){border-block-end:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder));margin-block-end:4px}
                :host([role=group][aria-disabled=true]) .menu-group{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);pointer-events:none}
                :host([hidden]){display:none!important}`;
            this.caption.name='command-caption';
            this.#group=doc.createElement('div');this.#group.className='menu-group';
            this.#group.append(doc.createElement('slot'));this.#group.hidden=true;
            this.shadowRoot.append(style,this.#group);
            const slot=doc.createElement('slot'); slot.name='menu'; this.shadowRoot.append(slot);
            this.addEventListener('pointerenter',() => {
                if (this.menuOwner && (!this.menuOwner.permanent || this.menuOwner.isOverflowed(this)) && !this.disabled) {
                    clearTimeout(this.#hover);
                    this.#hover=setTimeout(()=>{
                        if (!this.isConnected || this.disabled || !this.menuOwner.opened) return;
                        this.control.focus({preventScroll:true});
                        if (this.submenu) this.openSubmenu();
                        else for (const sibling of this.menuOwner.items) sibling.submenu?.close(false);
                    },180);
                }
            });
            this.addEventListener('pointerleave',()=>clearTimeout(this.#hover));
        }
        get menuOwner() { return containingMenu(this); }
        get submenu() { return this.alternate ?? [...this.children].map(labelboxContent).find(child=>child?.localName==='gramlot-menu') ?? null; }
        get entryCaption() { return this.parameters.caption ?? this.#registry?.label ?? ''; }
        get entryIcon() { return this.parameters.icon || this.#registry?.icon; }
        get occurrence() { return this.parameters.code ?? this.sourceLabel; }
        setCommandDefinition(definition, sourceLabel) {
            this.#registry=definition; this.sourceLabel=sourceLabel; this.#render();
        }
        projectAttributes(attrs,adapt) {
            const rest=super.projectAttributes(attrs,adapt);
            this.#accessibleLabel=attrs['aria-label'];
            if(this.parameters.icon_size!=null&&(!Number.isFinite(this.parameters.icon_size)||this.parameters.icon_size<=0))throw new TypeError('menuline icon_size must be positive');
            if (this.parameters.expandInBar != null && !Number.isFinite(this.parameters.expandInBar)) throw new TypeError('menuline expandInBar must be finite');
            this.#authoredDisabled=Boolean(this.parameters.disabled);
            this.#render(); this.menuOwner?.refreshItems(); const owner = this.menuOwner;
            owner?.overflow.schedule();
            if (owner && !owner.permanent) owner.parentMenu?.overflow.schedule();
            return projectToolbarIconStyle(this, rest);
        }
        #render() {
            const separator=[...this.childNodes].filter(node=>node.nodeType===3)
                .map(node=>node.textContent).join('').trim()==='-' && !this.parameters.command;
            this.setAttribute('role',this.hasAttribute('data-menu-expanded')?'presentation':this.parameters.group?'group':separator?'separator':this.parameters.checked==null?'menuitem':'menuitemcheckbox');
            this.#group.hidden=!this.parameters.group;
            this.setAttribute('aria-disabled',String(this.#authoredDisabled));
            if (this.parameters.checked!=null) {
                this.setAttribute('aria-checked',String(this.parameters.checked));
                this.control.setAttribute('aria-checked',String(this.parameters.checked));
            } else { this.removeAttribute('aria-checked'); this.control.removeAttribute('aria-checked'); }
            this.#check.textContent=this.parameters.checked ? '✓':'';
            this.#caption.textContent=this.parameters.command && !this.#registry ? '???':this.entryCaption;
            this.caption.hidden=true;
            this.renderIcon(this.entryIcon);
            const badge = this.parameters.badge;
            if (badge == null || badge === '') this.icon.removeAttribute('data-badge');
            else this.icon.dataset.badge = String(badge);
            this.icon.style.setProperty('--gramlot-icon-badge-background', this.parameters.badge_color ?? '');
            this.icon.style.setProperty('--_badge-color', this.parameters.badge_color ? 'contrast-color(var(--gramlot-icon-badge-background))' : '');
            const tooltip=this.parameters.tooltip ?? this.#registry?.tooltip ?? this.entryCaption;
            const label = this.#accessibleLabel ?? (this.entryCaption || tooltip);
            this.control.setAttribute('aria-label', this.icon.hasAttribute('data-badge') ? label + ' ' + badge : label);
            if (this.submenu) this.control.setAttribute('aria-haspopup','menu');
            else this.control.removeAttribute('aria-haspopup');
            this.refreshAvailability();
        }
        refreshAvailability() {
            const owner=this.menuOwner;
            const popup = owner && (!owner.permanent || owner.isOverflowed(this));
            const inherited=name=>{
                for(let node=this;node && node!==owner;node=node.parentElement){
                    if(node.localName==='gramlot-menu-line' && node.parameters[name]!=null)return node.parameters[name];
                }
                return name === 'icon_size' ? owner?.toolbarIconSize : owner?.parameters[name];
            };
            const tooltipOwner = this.closest('gramlot-menu')?.closest('gramlot-menu[role=toolbar]');
            const showTooltip = owner?.parameters.showTooltip ?? tooltipOwner?.parameters.showTooltip ?? true;
            this.control.title = showTooltip ? (this.parameters.tooltip ?? this.#registry?.tooltip ?? this.entryCaption) : '';
            const toolbar=Boolean(owner?.permanent && !popup);
            const style = commandStyle(this.ownerDocument);
            // Checked panel openers stay compact even when Settings shows command captions.
            const opener = toolbar && this.parameters.checked != null &&
                (this.entryIcon === 'panel-left' || this.entryIcon === 'panel-right');
            const omit = !opener && this.entryCaption && style?.icons[this.entryIcon] === null;
            const icon = omit ? null : this.entryIcon;
            if (Boolean(this.icon.querySelector('img')) !== Boolean(icon)) this.renderIcon(icon);
            const position = opener ? 'tooltip' : style?.position ?? inherited('labelPosition');
            const labelPosition = !icon ? 'beside' : position === 'auto'
                ? (owner?.parameters.orientation === 'vertical' || owner?.overflow.labelsBelow ? 'below' : 'beside')
                : position;
            const standardButton = toolbar && this.classList.contains('button--standard');
            this.control.classList.toggle('standard-button', standardButton);
            this.control.classList.toggle('toolbar-button',toolbar && !standardButton);
            this.control.classList.toggle('toolbar-below',toolbar && labelPosition==='below');
            this.control.classList.toggle('toolbar-tooltip',toolbar && labelPosition==='tooltip');
            const size = toolbar ? inherited('icon_size') : null;
            if(size != null)this.control.style.setProperty('--gramlot-toolbar-icon-size',`${size}px`);
            else this.control.style.removeProperty('--gramlot-toolbar-icon-size');
            this.toggleAttribute('data-menu-group-rows',Boolean(popup || owner?.parameters.orientation==='vertical'));
            this.control.classList.toggle('menu-row', popup);
            this.#arrow.textContent = this.submenu ? (popup ? '›' : '▾') : '';
            const arrowParent = toolbar && this.submenu && icon ? this.icon : this.control;
            if (this.#arrow.parentNode !== arrowParent) arrowParent.append(this.#arrow);
            const disabled=this.#authoredDisabled || this.getAttribute('role')==='separator'
                || Boolean(this.parameters.command && !this.#registry)
                || Boolean(this.parentElement?.closest('gramlot-menu-line[data-menu-expanded]')?.disabled)
                || ['loading','error'].includes(owner?.status)
                || Boolean(this.closest('gramlot-drop-down-button')?.parameters.disabled);
            if(this.control.disabled!==disabled)this.control.disabled=disabled;
            this.refreshIconOnly();
        }
        get disabled() {
            for(let p=this.parentElement;p && p!==this.menuOwner;p=p.parentElement)if(p.localName==='gramlot-menu-line' && p.parameters.disabled)return true;
            return this.control.disabled || Boolean(this.closest('gramlot-drop-down-button')?.parameters.disabled); }
        showInBar(expanded, orientation) {
            const submenu = this.submenu;
            this.toggleAttribute('data-menu-expanded', expanded);
            if (expanded) {
                submenu.setAttribute('data-menu-inline', orientation);
                this.setAttribute('role', 'presentation');
                submenu.setAttribute('role', 'group');
                submenu.removeAttribute('tabindex');
            } else {
                submenu?.removeAttribute('data-menu-inline');
                submenu?.setAttribute('role', 'menu');
                if (submenu) submenu.tabIndex = -1;
                this.setAttribute('role', this.parameters.checked == null ? 'menuitem' : 'menuitemcheckbox');
            }
            const owner = expanded ? this.menuOwner : submenu;
            for (const child of submenu?.querySelectorAll('gramlot-menu-line') ?? []) {
                if (child.menuOwner === owner) child.refreshAvailability();
            }
        }
        set disabled(value) { this.control.disabled=Boolean(value); }
        attachCommand() { this.#render(); }
        releaseCommand() { clearTimeout(this.#hover); this.submenu?.close(false); }
        openSubmenu() {
            if (this.disabled || !this.submenu) return;
            for (const sibling of this.menuOwner.items) if (sibling!==this) sibling.submenu?.close(false);
            const context=this.menuOwner.menuBinding?.context;
            if (context && !this.submenu.menuBinding.prepare(context)) return;
            this.submenu.open(this.control);
        }
        prepareCommand(event) {
            if (this.parameters.group || this.disabled || this.hidden) return false;
            if (this.submenu) { event.stopPropagation(); if(this.submenu.opened)this.submenu.close();else this.openSubmenu();return false; }
            if (this.menuOwner.parameters.values != null) this.menuOwner.menuBinding.select(this.parameters.code);
            const drop=labelboxPresentation(this.menuOwner)?.parentElement;
            if (drop?.localName==='gramlot-drop-down-button') drop.selectCommand(this,event.shiftKey);
            else this.menuOwner.closeChain();
            return true;
        }
    };
}
