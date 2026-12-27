import {navigationText} from './navigation-messages.js';
import {commandStyle} from '../icon-presets.js';
import {labelboxContent} from '../view/labelbox.js';
import {SVG_NS} from '../renderer/attributes.js';
/** Responsive menu projection. Original Source and light-DOM nodes never move. */
import {positionPopup} from './popup.js';

export class ToolbarOverflow {
    #menu; #viewport; #panel; #button; #resize; #events; #openEvents;
    #frame = null; #opened = false; #units = []; #overflow = new Set();
    constructor(menu, slot) {
        this.#menu=menu;
        const doc=menu.ownerDocument;
        this.#viewport=doc.createElement('div'); this.#viewport.className='toolbar-viewport';
        this.#viewport.append(slot);
        this.#button=doc.createElement('button'); this.#button.type='button';
        this.#button.className='toolbar-more'; this.#button.hidden=true;
        this.#button.title=navigationText(doc, 'More commands');
        const icon=doc.createElementNS(SVG_NS,'svg');
        // Phosphor Icons 2.1.1, caret-double-right (MIT): themes/gramlot-index/phosphor/caret-double-right.svg. Use the control's ink.
        icon.setAttribute('viewBox','0 0 256 256'); icon.setAttribute('aria-hidden','true'); icon.setAttribute('focusable','false');
        const path=doc.createElementNS(SVG_NS,'path');
        path.setAttribute('d','M141.66,133.66l-80,80a8,8,0,0,1-11.32-11.32L124.69,128,50.34,53.66A8,8,0,0,1,61.66,42.34l80,80A8,8,0,0,1,141.66,133.66Zm80-11.32-80-80a8,8,0,0,0-11.32,11.32L204.69,128l-74.35,74.34a8,8,0,0,0,11.32,11.32l80-80A8,8,0,0,0,221.66,122.34Z');
        path.setAttribute('fill','currentColor');
        icon.append(path); this.#button.append(icon);
        this.#button.setAttribute('aria-label',navigationText(doc, 'More commands')); this.#button.setAttribute('aria-haspopup','menu');
        this.#button.setAttribute('aria-expanded','false');
        this.#panel=doc.createElement('div'); this.#panel.className='toolbar-overflow';
        this.#panel.setAttribute('popover','manual'); this.#panel.setAttribute('role','menu'); this.#panel.tabIndex=-1;
        const overflowSlot=doc.createElement('slot'); overflowSlot.name='overflow'; this.#panel.append(overflowSlot);
        this.#button.addEventListener('click',()=>this.#opened?this.close():this.open());
        this.#button.addEventListener('keydown',event=>{
            if(['ArrowDown','ArrowRight'].includes(event.key)){event.preventDefault();event.stopPropagation();this.open();}
        });
        this.#panel.addEventListener('keydown',event=>{
            if(event.key==='Escape' && !event.composedPath().some(node=>node.localName==='gramlot-menu' && node!==menu)){
                event.preventDefault();event.stopPropagation();this.close();
            }
        });
        const style=doc.createElement('style');
        style.textContent=`
          :host([role=toolbar]){min-width:0;min-height:0;max-width:100%;width:100%;flex-shrink:1;gap:0}
          :host([role=toolbar][aria-orientation=vertical]){width:auto;height:100%;max-height:100%}
          .toolbar-viewport{display:contents}
          :host([role=toolbar]) .toolbar-viewport{display:flex;align-items:center;gap:var(--gramlot-toolbar-gap,4px);flex:1 1 0%;min-width:0;min-height:0;overflow:clip}
          :host([role=toolbar][aria-orientation=vertical]) .toolbar-viewport{flex-direction:column;align-items:stretch;overflow:clip;width:100%}
          :host([role=toolbar]) ::slotted(*){flex-shrink:0}
          :host([role=toolbar]) .toolbar-viewport[data-measuring]{flex:none;width:max-content;height:max-content;overflow:visible}
          .toolbar-more{flex:0 0 auto;width:max(var(--gramlot-field-height,32px),var(--gramlot-touch-target,0px));height:max(var(--gramlot-field-height,32px),var(--gramlot-touch-target,0px));padding:0;border:0;border-radius:var(--gramlot-comp-icon-button-small-container-shape-square,4px);--_container-color:transparent;background:var(--_container-color);color:inherit;font:inherit;display:grid;place-items:center}
          :host([aria-orientation=horizontal]) .toolbar-more{height:max(var(--gramlot-field-height,0px),calc(var(--gramlot-toolbar-icon-size,24px) + 2 * var(--gramlot-button-icon-padding,4px)),var(--gramlot-touch-target,0px))}
          .toolbar-more svg{display:block;width:min(18px,var(--gramlot-toolbar-icon-size,18px));height:min(18px,var(--gramlot-toolbar-icon-size,18px));pointer-events:none}
          .toolbar-more:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
          .toolbar-more[aria-expanded=true]{--_container-color:var(--gramlot-comp-toolbar-selected-background,var(--gramlot-color-secondary-bg,Highlight));
             color:var(--gramlot-comp-toolbar-selected-color,var(--gramlot-color-secondary-bg-ink,HighlightText))}
          .toolbar-more[aria-expanded=true]:focus-visible{outline-color:var(--gramlot-focus-custom-color,currentColor)}
          .toolbar-more:hover:not(:active){background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),var(--_container-color))}
          .toolbar-more:active{background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-pressed-state-layer-opacity,.10) * 100%),var(--_container-color));
             border-radius:var(--gramlot-comp-icon-button-small-pressed-container-shape,4px)}
          @media(forced-colors:active){.toolbar-more:is([aria-expanded=true],:hover,:active){forced-color-adjust:none;background:Highlight;color:HighlightText}}
          :host([role=toolbar][aria-orientation=vertical]) .toolbar-more{width:100%}
          .toolbar-more[hidden]{display:none}
          .toolbar-overflow{position:fixed;inset:auto;margin:0;padding:5px;box-sizing:border-box;min-width:min(16rem,var(--gramlot-popup-available-width));width:max-content;
             max-width:var(--gramlot-popup-available-width);max-height:var(--gramlot-popup-available-height);overflow:auto;
             background:var(--gramlot-color-bg-container,Canvas);color:var(--gramlot-color-text,CanvasText);
             border:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder);border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);box-shadow:var(--gramlot-sys-elevation-shadow-2)}
          .toolbar-overflow ::slotted([role=separator]){margin:5px 7px;border-top:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder)}
        `;
        menu.shadowRoot.append(style,this.#viewport,this.#button,this.#panel);
    }
    get opened(){return this.#opened;}
    get button(){return this.#button;}
    get panel(){return this.#panel;}
    contains(item){
        let unit=item;
        while(unit && unit.parentElement!==this.#menu)unit=unit.parentElement;
        return this.#overflow.has(unit);
    }
    connect(){
        if(!this.#menu.permanent || this.#resize)return;
        const win=this.#menu.ownerDocument.defaultView;
        this.#events=new win.AbortController();
        this.#resize=new win.ResizeObserver(()=>this.schedule());
        this.#resize.observe(this.#menu);
        this.#menu.ownerDocument.fonts.addEventListener('loadingdone',()=>this.schedule(),{signal:this.#events.signal});
        this.schedule();
    }
    disconnect(){
        this.close(false); this.#resize?.disconnect();this.#resize=null;this.#events?.abort();
        if(this.#frame!==null)this.#menu.ownerDocument.defaultView.cancelAnimationFrame(this.#frame);
        for (const unit of this.#units) this.#resetInline(unit);
        this.#frame=null;this.#units=[];
    }
    #resetInline(unit) {
        const line = labelboxContent(unit);
        if (line.hasAttribute('data-menu-expanded')) line.showInBar(false);
    }
    schedule(){
        if(!this.#menu.isConnected)return;
        if(!this.#menu.permanent){
            this.disconnect();
            for(const unit of this.#menu.children){unit.removeAttribute('slot');unit.removeAttribute('data-menu-overflow');}
            this.#overflow.clear();this.#button.hidden=true;return;
        }
        if(!this.#resize)this.connect();
        if(this.#frame!==null)return;
        this.#frame=this.#menu.ownerDocument.defaultView.requestAnimationFrame(()=>{this.#frame=null;this.layout();});
    }
    layout(){
        const menu=this.#menu,win=menu.ownerDocument.defaultView;
        if(!menu.permanent || !menu.isConnected)return;
        const vertical=menu.parameters.orientation==='vertical',axis=vertical?'height':'width';
        const size = menu.toolbarIconSize;
        if(size != null)this.#button.style.setProperty('--gramlot-toolbar-icon-size',size+'px');
        else this.#button.style.removeProperty('--gramlot-toolbar-icon-size');
        const style=win.getComputedStyle(menu);
        // clientWidth rounds fractional CSS pixels. Use the content box to avoid
        // fitting an extra command at fractional zoom or with a toolbar border.
        const edges = vertical ? ['Top','Bottom'] : ['Left','Right'];
        const outer = menu.getBoundingClientRect()[axis];
        const available = outer > 0
            ? outer - edges.reduce((sum, edge) => sum + parseFloat(style['padding' + edge] || 0)
                + parseFloat(style['border' + edge + 'Width'] || 0), 0)
            : (vertical ? menu.clientHeight : menu.clientWidth) - edges.reduce((sum, edge) => sum + parseFloat(style['padding' + edge] || 0), 0);
        if(available<=0)return;
        let active=menu.ownerDocument.activeElement;
        while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;
        const units=[...menu.children].filter(unit=>!unit.hidden && (labelboxContent(unit).localName!=='gramlot-menu' || labelboxContent(unit).permanent));
        for(const unit of this.#units)if(!units.includes(unit)){
            this.#resetInline(unit);this.#resize.unobserve(unit);unit.removeAttribute('slot');unit.removeAttribute('data-menu-overflow');
        }
        for(const unit of units)if(!this.#units.includes(unit))this.#resize.observe(unit);
        this.#units=units;
        // Measure each original node in its toolbar presentation, then distribute
        // slots synchronously before paint. No clones or Source changes are made.
        for(const unit of units){unit.removeAttribute('slot');unit.removeAttribute('data-menu-overflow');}
        this.#overflow.clear();
        this.labelsBelow = false;
        const candidates = [];
        for (const unit of units) {
            const line = labelboxContent(unit);
            this.#resetInline(unit);
            if (line.parameters?.expandInBar != null && line.submenu && !line.submenu.permanent &&
                !line.submenu.hidden && line.submenu.visibleItems.length && !['error','loading'].includes(line.submenu.status)) {
                candidates.push(unit);
            }
        }
        for (const line of menu.querySelectorAll('gramlot-menu-line')) {
            if (line.menuOwner === menu) line.refreshAvailability();
        }
        // Auto margins distribute spare space; they are not intrinsic content.
        // Measure synchronously without flex allocation, then restore before paint.
        this.#viewport.setAttribute('data-measuring','');
        const gap=parseFloat(win.getComputedStyle(this.#viewport).gap)||0;
        const measure = unit => {
            const css=win.getComputedStyle(unit);
            const length=labelboxContent(unit).localName==='gramlot-spacer'?(labelboxContent(unit).parameters.size??0):unit.getBoundingClientRect()[axis];
            return length+(parseFloat(css[vertical?'marginTop':'marginLeft'])||0)+(parseFloat(css[vertical?'marginBottom':'marginRight'])||0);
        };
        const lengths = new Map(units.map(unit => [unit, measure(unit)]));
        const separator=unit=>labelboxContent(unit).getAttribute('role')==='separator';
        const tidy=list=>list.filter((unit,index)=>!separator(unit) ||
            list.slice(0,index).some(item=>labelboxContent(item).localName!=='gramlot-spacer'&&!separator(item)) &&
            list.slice(index+1).find(item=>labelboxContent(item).localName!=='gramlot-spacer') &&
            !separator(list.slice(index+1).find(item=>labelboxContent(item).localName!=='gramlot-spacer')));
        const required=remaining=>remaining.reduce((sum,unit)=>sum+lengths.get(unit),0)+Math.max(0,remaining.length-1)*gap;
        let remaining=tidy(units);
        if (!vertical && commandStyle(menu.ownerDocument)?.position === 'auto' && required(remaining)>available) {
            this.labelsBelow = true;
            for (const item of menu.items) item.refreshAvailability();
            for (const unit of units) lengths.set(unit,measure(unit));
        }
        // Measure both presentations at their intrinsic sizes with the original controls.
        const compact = new Map();
        for (const unit of candidates) {
            const line = labelboxContent(unit);
            compact.set(unit, lengths.get(unit));
            line.showInBar(true, menu.parameters.orientation);
            lengths.set(unit, Math.max(measure(unit), line.submenu.getBoundingClientRect()[axis]));
        }
        // Stable sort after reversal makes the later submenu close first on a tie.
        candidates.reverse().sort((a,b) => labelboxContent(a).parameters.expandInBar - labelboxContent(b).parameters.expandInBar);
        for (const unit of candidates) {
            if (required(remaining) <= available) break;
            labelboxContent(unit).showInBar(false);
            lengths.set(unit, compact.get(unit));
        }
        this.#viewport.removeAttribute('data-measuring');
        for (const unit of candidates) {
            const line = labelboxContent(unit);
            if (line.hasAttribute('data-menu-expanded')) {
                if (line.submenu.opened) line.submenu.close(false);
            } else {
                line.submenu.refreshItems();
                if (!line.submenu.opened) line.submenu.close(false);
            }
        }
        if(required(remaining)>available){
            this.#button.hidden = false;
            const capacity = available - this.#button.getBoundingClientRect()[axis];
            let cut=units.length;
            while(cut>0 && required(remaining)>capacity) {
                cut--;
                remaining=tidy(units.slice(0,cut));
            }
            const suffix=tidy(units.slice(cut).filter(unit=>labelboxContent(unit).localName!=='gramlot-spacer'));
            for(const unit of suffix)this.#overflow.add(unit);
        }
        for(const unit of units)if(!remaining.includes(unit)&&!this.#overflow.has(unit))unit.slot='suppressed';
        for(const unit of this.#overflow){unit.slot='overflow';unit.setAttribute('data-menu-overflow','');}
        this.#button.hidden=this.#overflow.size===0;
        for(const item of menu.items)item.refreshAvailability();
        menu.refreshItems();
        const activeUnit=units.find(unit=>{
            let node=active;
            while(node){if(node===unit)return true;node=node.parentNode??node.host;}
            return false;
        });
        if(this.#overflow.size===0)this.close(false);
        else if(activeUnit && this.#overflow.has(activeUnit))this.open(false);
        else if(this.#opened)this.#place();
        if (activeUnit && active?.isConnected) {
            const line = labelboxContent(activeUnit);
            let target = active;
            if (line.submenu && line.parameters.expandInBar != null) {
                if (line.hasAttribute('data-menu-expanded') && active === line.control) {
                    target = menu.usableItems.find(item => line.contains(item))?.control ?? menu;
                } else if (!line.hasAttribute('data-menu-expanded') && !line.submenu.opened) {
                    target = line.control;
                }
            }
            target.focus({preventScroll:true});
        }
        menu.refreshItems();
    }
    #place(){positionPopup(this.#panel,this.#button,{placement:this.#menu.parameters.orientation==='vertical'?'side':'bottom'});}
    open(focus=true){
        if(!this.#overflow.size)return;
        if(!this.#opened){
            this.#panel.showPopover();this.#opened=true;this.#button.setAttribute('aria-expanded','true');
            this.#openEvents=new this.#menu.ownerDocument.defaultView.AbortController();
            const options={signal:this.#openEvents.signal};
            this.#menu.ownerDocument.addEventListener('pointerdown',event=>{
                if(!event.composedPath().includes(this.#panel)&&!event.composedPath().includes(this.#button))this.close(false);
            },options);
            this.#menu.ownerDocument.addEventListener('scroll',()=>this.#place(),{...options,capture:true});
        }
        this.#menu.refreshItems();this.#place();
        if(focus){
            const focusable=element=>{
                if(element.hidden || element.disabled)return null;
                if(element.localName==='gramlot-menu-line'&&!element.parameters.group)return element.getAttribute('role')==='separator'?null:element;
                if(element.matches('input:not([type=hidden]),textarea,select,button,[tabindex="0"]'))return element;
                for(const child of element.children){const found=focusable(child);if(found)return found;}
                return null;
            };
            const target=[...this.#menu.children].filter(unit=>this.#overflow.has(unit)).map(focusable).find(Boolean);
            (target??this.#panel).focus();
        }
    }
    close(restore=true){
        if(!this.#opened)return;
        for(const unit of this.#overflow)for(const child of unit.querySelectorAll('gramlot-menu'))if(!child.permanent)child.close(false);
        this.#panel.hidePopover();this.#opened=false;this.#openEvents?.abort();this.#button.setAttribute('aria-expanded','false');
        if(restore&&!this.#button.hidden)this.#button.focus();
    }
}
