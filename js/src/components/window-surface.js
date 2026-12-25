import {navigationText} from './navigation-messages.js';
import {floatingArea, followArea} from './floating-area.js';
import {WindowSizing} from './window-sizing.js';
import {SVG_NS} from '../renderer/attributes.js';

// Shared presentation only; Source ownership remains with the caller.
const surfaces = new WeakMap();
// Pointer travel in px that turns a press on the move handle of a docked detachable window into a detach.
const DETACH_DISTANCE = 6;
export class WindowSurface {
        #context; #observer; #scheduled = false; #live = false;
        #open = false; #collapsed = false; #maximized = false; #pending = null; #generation = 0;
        #geometry = null; #gesture = null; #previousFocus = null; #written = new Map();
        #pendingSize = null;
        #sizing;
        #target = null;
        #unfollow;
        area = null;
        #setArea(target) {
            if (target === this.#target) return;
            this.#unfollow?.();
            this.#unfollow = null;
            this.#target = target;
            this.area = null;
            this.#cancelGesture();
            this.#geometry = null;
            this.#displayArea();
            if (!target) return;
            this.#unfollow = followArea(target,(rect,previous)=>{
                this.area = rect;
                this.#displayArea();
                if (!rect.visible) return;
                for (const key of ['left','top','width','height']) this.root.style[key] = rect[key]+'px';
                if (previous && (!previous.visible || rect.width !== previous.width || rect.height !== previous.height)) {
                    this.#resize();
                }
            });
        }
        #displayArea() {
            const local = !!this.area && !this.#docked;
            this.root.toggleAttribute('data-area',local);
            this.root.hidden = local && !this.area.visible;
        }
        // A floating window stores and publishes coordinates in its own area.
        #rect() {
            const r=this.shell.getBoundingClientRect();
            if (!this.area || this.#docked) return r;
            const origin=this.root.getBoundingClientRect();
            return {left:r.left-origin.left,top:r.top-origin.top,width:r.width,height:r.height};
        }
        #limit(rect) {
            const viewport=this.ownerDocument.documentElement;
            const padding=this.area ? 0 : 8;
            const w=this.area?.width ?? viewport.clientWidth, h=this.area?.height ?? viewport.clientHeight;
            const width=Math.min(rect.width,Math.max(0,w-2*padding)),height=Math.min(rect.height,Math.max(0,h-2*padding));
            return {left:Math.max(padding,Math.min(rect.left,w-width-padding)),
                top:Math.max(padding,Math.min(rect.top,h-height-padding)),width,height};
        }
        #resize = () => {
            if (!this.#open || this.#docked || this.#pendingSize || this.#gesture) return;
            if (this.#sizing?.active && !this.#collapsed && !this.#maximized) this.#applySize();
            this.#fit();
        };
        constructor(host, root, {modal, validateContent, content = null}) {
            this.host = host; this.root = root; this.modal = modal;
            if (modal || host.localName === 'gramlot-floating-pane') this.#sizing = new WindowSizing(this,this.#resize);
            this.validateContent = validateContent; this.content = content;
            const doc = this.ownerDocument;
            const shadow = this.root; shadow.classList.add('window-surface');
            const style = doc.createElement('style');
            style.textContent = `.window-surface{display:contents;font:inherit;color:var(--gramlot-ink,CanvasText)}
                .window-surface *,.window-surface *::before,.window-surface *::after{box-sizing:border-box}
                .window-surface dialog{position:fixed;inset:auto;margin:0;padding:0;border:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder));
                  border-radius:var(--gramlot-window-radius,var(--gramlot-sys-shape-corner-small,8px));color:inherit;font:inherit;
                  background:var(--gramlot-comp-dialog-container-color,var(--gramlot-color-bg-elevated,Canvas));box-shadow:var(--gramlot-sys-elevation-shadow-3);overflow:hidden;
                  max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px)}
                :host(gramlot-dialog) dialog:where(:not([data-maximized],[data-docked])){
                  border-radius:var(--gramlot-sys-shape-corner-medium,12px)}
                .window-surface[data-area]{display:block;position:fixed;pointer-events:none;overflow:clip}
                .window-surface[data-area][hidden]{display:none}
                .window-surface[data-area] dialog{position:absolute;pointer-events:auto;max-width:100%;max-height:100%}
                .window-surface dialog[open]{display:flex;flex-direction:column}
                .window-surface dialog[data-docked]{position:relative!important;inset:0!important;width:100%!important;height:var(--collapsed-height,100%)!important;
                  min-width:0!important;min-height:0!important;max-width:none!important;max-height:none!important;
                  border:0;border-radius:0;box-shadow:none;z-index:auto!important}
                .window-surface dialog[data-docked] .titlebar,.window-surface dialog[data-docked] .resize{display:none!important}
                .window-surface dialog[data-maximized]{max-width:100vw;max-height:100dvh;border-radius:0}
                .window-surface dialog::backdrop{background:var(--gramlot-window-backdrop,color-mix(in srgb,var(--gramlot-color-bg-mask,CanvasText) 32%,transparent))}
                .window-surface .titlebar{display:flex;align-items:center;gap:4px;flex:none;min-height:max(32px,var(--gramlot-tab-height,32px));padding:3px 5px 3px 12px;
                  background:var(--gramlot-header-background,var(--gramlot-color-bg-elevated,Canvas));color:var(--gramlot-header-color,var(--gramlot-color-text,CanvasText));border-bottom:var(--gramlot-border-width,1px) solid var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder))}
                .window-surface .title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0;font-size:var(--gramlot-sys-typescale-title-medium-size,16px);font-weight:600}
                .window-surface .titlebar[data-movable]{cursor:move;touch-action:none;user-select:none}
                :host(gramlot-floating-pane) .titlebar{gap:1px;min-height:max(24px,var(--gramlot-touch-target,0px));padding:0 2px 0 8px}
                :host(gramlot-floating-pane) .title{font-size:var(--gramlot-sys-typescale-title-small-size,14px);line-height:1.2}
                :host(gramlot-floating-pane) .titlebar button{flex:none;padding:0;line-height:1;font-size:1em}
                .window-surface button{font:inherit;color:inherit;background:transparent;border:0;border-radius:var(--gramlot-comp-icon-button-small-container-shape-square,4px);cursor:pointer;min-width:max(24px,var(--gramlot-touch-target,0px));min-height:max(24px,var(--gramlot-touch-target,0px))}
                .window-surface button:hover:not(:active){background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),transparent)}
                .window-surface button:active{background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-pressed-state-layer-opacity,.10) * 100%),transparent);
                  border-radius:var(--gramlot-comp-icon-button-small-pressed-container-shape,4px)}
                @media(forced-colors:active){
                  .window-surface dialog{border-color:CanvasText}
                  .window-surface button:is(:hover,:active){forced-color-adjust:none;background:Highlight;color:HighlightText}}
                .window-surface button:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
                .window-surface .titlebar:focus-visible{outline:none}
                .window-surface .titlebar:focus-visible .title{text-decoration:underline dotted;text-underline-offset:4px;text-decoration-thickness:1px}
                .window-surface .body{flex:1;min-height:0;min-width:0;display:flex;overflow:hidden}
                .window-surface slot{display:contents}
                .window-surface ::slotted(*){flex:1;width:100%;height:100%;min-height:0;min-width:0}
                .window-surface .resize{position:absolute;right:0;bottom:0;width:20px;height:20px;min-width:max(20px,var(--gramlot-touch-target,0px));min-height:max(20px,var(--gramlot-touch-target,0px));
                  display:grid;place-items:end;padding:2px;cursor:nwse-resize;touch-action:none;opacity:.65}
                .window-surface .resize:hover,.window-surface .resize:focus-visible{opacity:1}
                .window-surface .resize svg{width:14px;height:14px;pointer-events:none}
                .window-surface [hidden]{display:none!important}
                .window-surface .status{flex:none;font-size:var(--gramlot-sys-typescale-body-small-size,12px);padding:4px 10px;color:var(--gramlot-error,var(--gramlot-color-error,CanvasText))}
                .window-surface dialog[data-collapsed] .titlebar{border-bottom:0}`;
            this.shell = doc.createElement('dialog'); 
            this.titlebar = doc.createElement('header'); this.titlebar.className='titlebar';
            this.heading = doc.createElement('h2'); this.heading.id=''; this.heading.className='title';
            this.collapseButton = this.#button(navigationText(this.ownerDocument, 'Collapse window'),'−');
            this.maximizeButton = this.#button(navigationText(this.ownerDocument, 'Maximize window'),'□');
            this.closeButton = this.#button(navigationText(this.ownerDocument, 'Close window'),'×');
            this.titlebar.append(this.heading,this.collapseButton,this.maximizeButton,this.closeButton);
            this.body = doc.createElement('div');this.body.className='body';this.body.append(doc.createElement('slot'));
            this.resizeButton = this.#button(navigationText(this.ownerDocument, 'Resize window'),'');this.resizeButton.className='resize';
            const resizeIcon=doc.createElementNS(SVG_NS,'svg');
            resizeIcon.setAttribute('viewBox','0 0 16 16');resizeIcon.setAttribute('aria-hidden','true');resizeIcon.setAttribute('focusable','false');
            const resizePath=doc.createElementNS(SVG_NS,'path');
            resizePath.setAttribute('d','M5 13 13 5M9 13l4-4');resizePath.setAttribute('fill','none');
            resizePath.setAttribute('stroke','currentColor');resizePath.setAttribute('stroke-width','1.25');resizePath.setAttribute('stroke-linecap','round');
            resizeIcon.append(resizePath);this.resizeButton.append(resizeIcon);
            this.status = doc.createElement('div');this.status.className='status';this.status.hidden=true;this.status.setAttribute('role','alert');
            this.shell.append(this.titlebar,this.body,this.status,this.resizeButton);shadow.append(style,this.shell);
            this.closeButton.addEventListener('click',()=>this.requestClose('close'));
            this.collapseButton.addEventListener('click',()=>this.#setCollapsed(!this.#collapsed,true));
            this.maximizeButton.addEventListener('click',()=>this.#setMaximized(!this.#maximized,true));
            this.shell.addEventListener('cancel',event=>{event.preventDefault();this.requestClose('escape');});
            this.shell.addEventListener('keydown',event=>{
                if (!this.modal && event.key==='Escape' && !event.defaultPrevented &&
                    event.composedPath().find(node=>node.localName==='dialog')===this.shell) {
                    event.preventDefault();
                    this.requestClose('escape');
                }
            });
            this.shell.addEventListener('focusin',()=>this.#raise());
            this.shell.addEventListener('pointerdown',()=>this.#raise());
            for (const [handle,kind] of [[this.titlebar,'move'],[this.resizeButton,'resize']]) {
                handle.addEventListener('pointerdown',event=>this.#startGesture(event,kind));
                handle.addEventListener('pointermove',event=>this.#moveGesture(event));
                handle.addEventListener('pointerup',event=>this.#endGesture(event,true));
                handle.addEventListener('pointercancel',event=>this.#endGesture(event,false));
                handle.addEventListener('lostpointercapture',event=>this.#endGesture(event,false));
                handle.addEventListener('keydown',event=>this.#keyGeometry(event,kind));
            }
            this.titlebar.addEventListener('dblclick',event=>this.#toggleDocked(event));
            // Without the title bar, the top region of the framePane child (content) moves the window.
            if(content) {
                this.host.addEventListener('pointerdown',event=>{
                    const handle=this.#frameTopHandle(event);
                    if(handle)this.#startGesture(event,'move',handle);
                });
                const frameGesture=()=>this.#gesture&&this.#gesture.handle!==this.titlebar&&this.#gesture.handle!==this.resizeButton;
                this.host.addEventListener('pointermove',event=>{if(frameGesture())this.#moveGesture(event);});
                this.host.addEventListener('pointerup',event=>{if(frameGesture())this.#endGesture(event,true);});
                for(const type of ['pointercancel','lostpointercapture'])this.host.addEventListener(type,event=>{if(frameGesture())this.#endGesture(event,false);});
                this.host.addEventListener('dblclick',event=>{if(this.#frameTopHandle(event))this.#toggleDocked(event);});
            }
            this.#observer=new doc.defaultView.MutationObserver(()=>this.#schedule());
        }
        #button(label,text) { const b=this.ownerDocument.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label',label);b.title=label;return b; }
        get ownerDocument() { return this.host.ownerDocument; }
        get opened() { return this.#open; }
        // Docked presentation applies unless maximized: a maximized docked window fills the viewport as when floating.
        get #docked() { return this.parameters.docked===true&&!this.#maximized; }
        // The window's own title bar is not displayed: docked, or omitted with titlebar=false.
        get #barless() { return this.#docked||this.parameters.titlebar===false; }
        #frameTop() { return this.content?.().querySelector(':scope>[slot="top"]')??null; }
        // The framePane top region moves the window without its own title bar, and while docked (the title bar is hidden).
        #frameTopHandle(event) {
            if(this.parameters.titlebar!==false&&!this.#docked)return null;
            const top=this.#frameTop();if(!top)return null;
            const path=event.composedPath(),index=path.indexOf(top);
            if(index<0)return null;
            const interactive='button,input,select,textarea,a[href],[contenteditable],[role=button],[role=menuitem],[role=menubar],[role=toolbar]';
            return path.slice(0,index+1).some(node=>node.matches?.(interactive))?null:top;
        }
        focus() { this.#raise(); this.closeButton.focus(); }
        setSourceContext(context) { this.#context=context; }
        connect() {
            this.#live=true;
            let peers = surfaces.get(this.ownerDocument);
            if (!peers) surfaces.set(this.ownerDocument, peers = new Set());
            peers.add(this);
            this.#observer.observe(this.host,{childList:true});
            this.ownerDocument.defaultView.addEventListener('resize',this.#resize);this.#schedule();
        }
        disconnect() {
            this.#stopWaitingForSize();
            this.#sizing?.close();
            this.#setArea(null);
            surfaces.get(this.ownerDocument).delete(this);
            this.#live=false;this.#generation++;this.#pending=null;this.#observer.disconnect();
            this.ownerDocument.defaultView.removeEventListener('resize',this.#resize);this.#cancelGesture();
            if(this.shell.open)this.shell.close();this.#open=false;this.#restoreFocus();
        }
        configure(parameters) {
            const previous=this.parameters;
            this.parameters=parameters;
            if(previous) {
                // A geometry value this window wrote itself comes back through Data: it is not a new placement.
                const changed=name=>previous[name]!==this.parameters[name]&&!(this.#written.has(name)&&this.#written.get(name)===this.parameters[name]);
                if(['width','height','left','top','minWidth','minHeight'].some(changed)) {
                    this.#cancelGesture();this.#geometry=null;this.#collapsed=false;this.#maximized=false;
                }
                for(const [name,value] of this.#written)if(value!==this.parameters[name])this.#written.delete(name);
                if (this.#sizing && this.#open && ['autoSize','windowRatio','parentRatio'].some(changed)) {
                    this.#sizing.observe();
                    if (!this.#collapsed && !this.#maximized) this.#resize();
                }
                if(previous.open!==this.parameters.open) { this.#generation++;this.#pending=null; }
                if(previous.movable!==this.parameters.movable || previous.resizable!==this.parameters.resizable || previous.docked!==this.parameters.docked || previous.titlebar!==this.parameters.titlebar)this.#cancelGesture();
            }
            this.#schedule();
        }
        #schedule() {
            if(this.#scheduled)return;this.#scheduled=true;
            queueMicrotask(()=>{this.#scheduled=false;if(this.#live&&this.host.isConnected&&this.parameters)this.#sync();});
        }
        #sync() {
            this.validateContent();
            const p=this.parameters;
            this.heading.textContent=p.title;this.shell.setAttribute('aria-label',p.title);
            this.closeButton.hidden=!p.closable;this.closeButton.disabled=Boolean(this.#pending);
            this.collapseButton.hidden=!p.collapsible;this.maximizeButton.hidden=!p.maximizable;
            this.titlebar.hidden=p.titlebar===false;
            // Before any measurement: an undocked window is measured with its floating size.
            this.shell.toggleAttribute('data-docked',this.#docked);
            if(this.#docked)this.#stopWaitingForSize();
            if(!p.open) { this.#close(false);return; }
            if (!this.modal && this.#sizing) {
                this.#setArea(floatingArea(this.#context.sourceNode,p.constrainTo));
                this.#displayArea();
            }
            if(!this.#open) {
                this.#previousFocus=this.#activeElement();
                this.#collapsed=false;this.#maximized=false;this.body.hidden=false;this.shell.removeAttribute('data-collapsed');
                if(this.modal)this.shell.showModal();else this.shell.show();
                this.#open=true;this.#sizing?.open();if(!p.docked){this.#applySize();this.#fit();this.#raise();}
                this.#context.publish('opened',{});
            } else if(!p.docked && !this.#geometry) { this.#applySize();this.#fit(); }
            this.#setMaximized(p.maximizable&&p.maximized,false);
            this.#setCollapsed(p.collapsible&&p.collapsed,false);
            if(!p.maximizable && p.maximized)this.#context.writeParameter('maximized',false);
            if(!p.collapsible && p.collapsed)this.#context.writeParameter('collapsed',false);
        }
        #activeElement() { let active=this.ownerDocument.activeElement;while(active?.shadowRoot?.activeElement)active=active.shadowRoot.activeElement;return active; }
        #restoreFocus() { const previous=this.#previousFocus;this.#previousFocus=null;if(previous?.isConnected)previous.focus({preventScroll:true}); }
        #stopWaitingForSize() {
            this.#pendingSize?.disconnect();
            this.#pendingSize=null;
        }
        // A selected container can connect its children before assigning their slots.
        // Keep the requested size until the dialog has a box, even in a later tab.
        #measure() {
            const rect=this.#rect();
            if(rect.width && rect.height) {
                this.#stopWaitingForSize();
                return rect;
            }
            if(!this.#pendingSize) {
                this.#pendingSize=new this.ownerDocument.defaultView.ResizeObserver(()=>{
                    if(this.#pendingSize && this.#measure())this.#schedule();
                });
                this.#pendingSize.observe(this.shell);
            }
            return null;
        }
        #applySize() {
            const p=this.parameters,s=this.shell.style;
            this.shell.removeAttribute('data-maximized');
            s.width=p.width??'var(--gramlot-window-width,36rem)';s.height=p.height??'var(--gramlot-window-height,24rem)';
            s.minWidth=p.minWidth??'min(220px, calc(100vw - 16px))';s.minHeight=p.minHeight??'min(140px, calc(100dvh - 16px))';
            if (this.area) {
                s.minWidth=`min(100%, ${p.minWidth ?? '220px'})`;
                s.minHeight=`min(100%, ${p.minHeight ?? '140px'})`;
            }
            s.left=p.left??'0px';s.top=p.top??'0px';
            if (this.#sizing?.active) {
                if (this.#sizing.apply(this.#geometry)) return;
            } else if(this.#geometry){this.#paint(this.#geometry);return;}
            const r=this.#measure(),viewport=this.ownerDocument.documentElement;
            if(!r)return;
            if(p.left==null)s.left=`${Math.max(this.area ? 0 : 8,((this.area?.width ?? viewport.clientWidth)-r.width)/2)}px`;
            if(p.top==null)s.top=`${Math.max(this.area ? 0 : 8,((this.area?.height ?? viewport.clientHeight)-r.height)/2)}px`;
        }
        #fit() {
            if(this.#docked)return;
            if(this.#maximized){this.#renderGeometry();return;}
            const r=this.#measure();
            if(!r)return;
            const rect=this.#limit(r);
            this.#paint(rect);if(!this.#collapsed)this.#geometry=rect;
            else this.#geometry={...this.#geometry,left:rect.left,top:rect.top,width:rect.width};
        }
        #paint(rect) { for(const key of ['left','top','width','height'])this.shell.style[key]=`${rect[key]}px`; }
        #raise() {
            if(this.modal||!this.#open||this.#docked)return;
            // Reserve the page's low stacking levels for layout chrome (splitters/drawers).
            // Modal dialogs and menu popovers remain above these nonmodal windows in the top layer.
            const base=100;
            const peers=[...surfaces.get(this.ownerDocument)].filter(n=>n.opened&&!n.modal&&n!==this);
            peers.sort((a,b)=>Number(a.shell.style.zIndex)-Number(b.shell.style.zIndex)).forEach((n,i)=>n.shell.style.zIndex=String(base+i));
            this.shell.style.zIndex=String(base+peers.length);
            for (const peer of [...peers,this]) if (peer.area) peer.root.style.zIndex=peer.shell.style.zIndex;
        }
        // #geometry always holds the normal expanded rectangle, never viewport size.
        // Collapsed without its own title bar, the window keeps only the framePane top region.
        #renderGeometry() {
            const docked=this.#docked,barless=this.#barless;
            this.#displayArea();
            this.shell.toggleAttribute('data-docked',docked);
            this.shell.toggleAttribute('data-maximized',this.#maximized);
            this.body.hidden=this.#collapsed&&!barless;
            const collapsedHeight=barless?(this.#frameTop()?.getBoundingClientRect().height??0):this.titlebar.getBoundingClientRect().height;
            if(docked) {
                if(this.#collapsed)this.shell.style.setProperty('--collapsed-height',`${collapsedHeight}px`);
                else this.shell.style.removeProperty('--collapsed-height');
                this.titlebar.removeAttribute('data-movable');this.titlebar.tabIndex=-1;this.resizeButton.hidden=true;
                return;
            }
            this.shell.style.removeProperty('--collapsed-height');
            if(!this.#maximized&&!this.#geometry) {
                // First floating presentation of a window opened docked.
                this.#applySize();const r=this.#measure();
                if(!r)return;
                this.#geometry={left:r.left,top:r.top,width:r.width,height:r.height};
            }
            const viewport=this.ownerDocument.documentElement;
            const rect=this.#maximized?{left:0,top:0,width:this.area?.width ?? viewport.clientWidth,height:this.area?.height ?? viewport.clientHeight}:{...this.#geometry};
            if(this.#collapsed)rect.height=collapsedHeight+2;
            this.shell.style.minWidth=this.#maximized?'0':this.parameters.minWidth??'min(220px, calc(100vw - 16px))';
            this.shell.style.minHeight=this.#collapsed||this.#maximized?'0':this.parameters.minHeight??'min(140px, calc(100dvh - 16px))';
            if (this.area && !this.#maximized) {
                this.shell.style.minWidth=`min(100%, ${this.parameters.minWidth ?? '220px'})`;
                if (!this.#collapsed) this.shell.style.minHeight=`min(100%, ${this.parameters.minHeight ?? '140px'})`;
            }
            this.#paint(rect);
            const movable=this.parameters.movable&&!this.#maximized;
            this.titlebar.toggleAttribute('data-movable',movable);this.titlebar.tabIndex=movable?0:-1;
            this.titlebar.setAttribute('aria-label',movable?navigationText(this.ownerDocument, 'Move window: use arrow keys, Home to reset'):this.parameters.title);
            this.resizeButton.hidden=this.#collapsed||this.#maximized||!this.parameters.resizable;
        }
        #setMaximized(value,write) {
            if(!this.#open)return;
            const restoring = !value && this.#maximized;
            if(value!==this.#maximized){this.#cancelGesture();this.#maximized=value;if(value)this.#raise();}
            this.#renderGeometry();
            if(restoring && this.#sizing?.active)this.#resize();
            else if(!value)this.#fit();
            this.maximizeButton.textContent=value?'❐':'□';
            this.maximizeButton.setAttribute('aria-label',value?navigationText(this.ownerDocument, 'Restore size'):navigationText(this.ownerDocument, 'Maximize window'));
            this.maximizeButton.title=value?navigationText(this.ownerDocument, 'Restore size'):navigationText(this.ownerDocument, 'Maximize window');
            this.maximizeButton.setAttribute('aria-pressed',String(value));
            if(write){this.parameters.maximized=value;this.#context.writeParameter('maximized',value);}
        }
        #setCollapsed(value,write) {
            if(!this.#open)return;
            const expanding = !value && this.#collapsed;
            if(value!==this.#collapsed) {
                this.#cancelGesture();
                if(value && this.body.contains(this.#activeElement()))this.collapseButton.focus();
                this.#collapsed=value;
            }
            this.shell.toggleAttribute('data-collapsed',value);this.collapseButton.textContent=value?'＋':'−';
            this.collapseButton.setAttribute('aria-label',value?navigationText(this.ownerDocument, 'Expand window'):navigationText(this.ownerDocument, 'Collapse window'));
            this.collapseButton.title=value?navigationText(this.ownerDocument, 'Expand window'):navigationText(this.ownerDocument, 'Collapse window');
            this.collapseButton.setAttribute('aria-expanded',String(!value));
            this.#renderGeometry();this.#fit();
            if(expanding && this.#sizing?.active)this.#resize();
            if(write){this.parameters.collapsed=value;this.#context.writeParameter('collapsed',value);}
        }
        async requestClose(reason='application') {
            if(!this.#open || (!this.parameters.closable&&reason!=='application'))return false;
            if(this.#pending)return this.#pending;
            const generation=this.#generation;
            this.status.hidden=true;
            const run=async()=>{
                try {
                    const accepted=this.parameters.beforeClose?await this.#context.callLogic(this.parameters.beforeClose,{reason}):true;
                    if(typeof accepted!=='boolean')throw new TypeError('beforeClose must return a boolean');
                    if(!this.#live||generation!==this.#generation||!this.#open)return false;
                    if(accepted)this.#close(true);return accepted;
                } catch(error) {
                    if(this.#live&&generation===this.#generation){this.status.textContent=navigationText(this.ownerDocument, 'Could not close the window.');this.status.hidden=false;this.ownerDocument.defaultView.console.error(error);}
                    return false;
                } finally {if(generation===this.#generation){this.#pending=null;this.closeButton.disabled=false;this.shell.removeAttribute('aria-busy');}}
            };
            this.closeButton.disabled=true;this.shell.setAttribute('aria-busy','true');
            // Start after assigning the pending request, also for a synchronous guard.
            this.#pending=Promise.resolve().then(run);return this.#pending;
        }
        #close(write) {
            if(!this.#open)return;
            this.#stopWaitingForSize();
            this.#sizing?.close();
            this.#setArea(null);
            this.#generation++;this.#pending=null;this.#cancelGesture();this.#open=false;
            if(this.shell.open)this.shell.close();this.shell.removeAttribute('aria-busy');this.closeButton.disabled=false;
            this.#restoreFocus();
            if(write){this.parameters.open=false;this.#context.writeParameter('open',false);}
            this.#context.publish('closed',{});
        }
        #startGesture(event,kind,handle=event.currentTarget) {
            if(kind==='move'&&this.#detachable&&this.#docked&&event.button===0&&this.#open) {
                // A docked detachable window: the move becomes a detach once the pointer passes DETACH_DISTANCE.
                event.preventDefault();this.#cancelGesture();
                this.#gesture={kind:'detach',id:event.pointerId,handle,x:event.clientX,y:event.clientY,rect:null};
                handle.setPointerCapture(event.pointerId);return;
            }
            if(event.button!==0||!this.#open||this.parameters.docked||this.#maximized||kind==='move'&&!this.parameters.movable||kind==='resize'&&(!this.parameters.resizable||this.#collapsed))return;
            if(kind==='move'&&event.target.closest('button'))return;
            event.preventDefault();this.#cancelGesture();
            const r=this.#rect();
            this.#gesture={kind,id:event.pointerId,handle,x:event.clientX,y:event.clientY,rect:{left:r.left,top:r.top,width:r.width,height:r.height}};
            handle.setPointerCapture(event.pointerId);if(handle===event.currentTarget)handle.focus();
        }
        #moveGesture(event) {
            const g=this.#gesture;if(!g||g.id!==event.pointerId)return;
            if(g.kind==='detach') {
                if(Math.hypot(event.clientX-g.x,event.clientY-g.y)<DETACH_DISTANCE)return;
                this.#detachUnder(g,event);
            }
            this.#adjust(g.rect,event.clientX-g.x,event.clientY-g.y,g.kind);
        }
        #adjust(start,dx,dy,kind) {
            const rect={...start},w=this.ownerDocument.defaultView;
            if(kind==='move'){rect.left+=dx;rect.top+=dy;}
            else {
                const style=w.getComputedStyle(this.shell);
                rect.width=Math.max(parseFloat(style.minWidth)||0,rect.width+dx);
                rect.height=Math.max(parseFloat(style.minHeight)||0,rect.height+dy);
            }
            Object.assign(rect,this.#limit(rect));
            this.#paint(rect);
            if(this.#collapsed){this.#geometry={...this.#geometry,left:rect.left,top:rect.top,width:rect.width};}
            else this.#geometry=rect;
        }
        #endGesture(event,commit) {
            const g=this.#gesture;if(!g||g.id!==event.pointerId)return;
            this.#gesture=null;if(g.handle.hasPointerCapture(g.id))g.handle.releasePointerCapture(g.id);
            if(g.kind==='detach')return;
            if(commit)this.#commitGeometry(g.kind,g.rect);else {this.#paint(g.rect);if(!this.#collapsed)this.#geometry=g.rect;else this.#geometry={...this.#geometry,left:g.rect.left,top:g.rect.top,width:g.rect.width};}
        }
        #cancelGesture() { if(this.#gesture)this.#endGesture({pointerId:this.#gesture.id},false); }
        get #detachable() { return this.parameters.detachable===true; }
        /**
         * Undock under the pointer, keeping the docked size and the grab point inside the window, then go on as a move:
         * the window follows the pointer as a tab pulled out of a browser strip.
         */
        #detachUnder(g,event) {
            const r=this.#dockedRect();
            const x=this.area?.left ?? 0,y=this.area?.top ?? 0;
            const offsetX=Math.min(Math.max(0,g.x-x-r.left),r.width),offsetY=Math.min(Math.max(0,g.y-y-r.top),r.height);
            this.#geometry={...r,left:event.clientX-x-offsetX,top:event.clientY-y-offsetY};
            this.#writeDocked(false);
            const s=this.#rect();
            Object.assign(g,{kind:'move',x:event.clientX,y:event.clientY,rect:{left:s.left,top:s.top,width:s.width,height:s.height}});
        }
        /** Double click on the move handle of a detachable window: dock a floating window, detach a docked one in place. */
        #toggleDocked(event) {
            if(!this.#detachable||!this.#open||event.target.closest?.('button'))return;
            event.preventDefault();this.#cancelGesture();
            if(this.parameters.docked===true&&!this.#maximized) {
                if(!this.#geometry)this.#geometry=this.#dockedRect();
                this.#writeDocked(false);
            } else {
                if(this.#maximized)this.#setMaximized(false,true);
                this.#writeDocked(true);
            }
        }
        // The rectangle of the docked window as its floating geometry; collapsed, the expanded height is not on screen.
        #dockedRect() {
            const r=this.#rect();
            const height=this.#collapsed?this.#geometry?.height??Math.max(r.width*9/16,140):r.height;
            return {left:r.left-(this.area?.left ?? 0),top:r.top-(this.area?.top ?? 0),width:r.width,height};
        }
        /**
         * The local parameter changes first: the projection of the written value then finds nothing to cancel.
         * Undocking also writes the floating size.
         */
        #writeDocked(value) {
            this.parameters.docked=value;
            this.#renderGeometry();
            if(!value){this.#fit();this.#raise();}
            this.#context.writeParameter('docked',value);
            if(!value)for(const name of ['width','height'])this.#writeGeometry(name,`${this.#geometry[name]}px`);
        }
        #writeGeometry(name,value) { this.#written.set(name,value);this.#context.writeParameter(name,value); }
        #commitGeometry(kind,start) {
            const r=this.#rect();
            if (this.#sizing && (kind==='move' ? r.left!==start.left || r.top!==start.top : r.width!==start.width || r.height!==start.height)) {
                this.#sizing.commit(kind);
            }
            for(const key of kind==='move'?['left','top']:['width','height']) {
                this.#writeGeometry(key,`${r[key]}px`);
            }
        }
        #keyGeometry(event,kind) {
            if(event.target!==event.currentTarget||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(event.key))return;
            if(this.parameters.docked||this.#maximized||kind==='move'&&!this.parameters.movable||kind==='resize'&&(!this.parameters.resizable||this.#collapsed)||event.key==='Home'&&kind!=='move')return;
            event.preventDefault();event.stopPropagation();
            const r=this.#rect(),step=event.shiftKey?1:10;
            if(event.key==='Home') {
                const x=parseFloat(this.parameters.left),y=parseFloat(this.parameters.top);
                this.#adjust({left:r.left,top:r.top,width:r.width,height:r.height},(Number.isFinite(x)?x:8)-r.left,(Number.isFinite(y)?y:8)-r.top,kind);
                this.#commitGeometry(kind,r);return;
            }
            this.#adjust({left:r.left,top:r.top,width:r.width,height:r.height},event.key==='ArrowLeft'?-step:event.key==='ArrowRight'?step:0,event.key==='ArrowUp'?-step:event.key==='ArrowDown'?step:0,kind);
            this.#commitGeometry(kind,r);
        }
}
