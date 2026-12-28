import {navigationText} from './navigation-messages.js';
import {positionPopup} from './popup.js';

// The title, drag preview and overflow menu show the same badge in separate shadow trees.
const tabBadgeStyles = `
    .badge{box-sizing:border-box;min-width:var(--gramlot-comp-badge-large-size,16px);padding:var(--gramlot-tab-badge-padding,0 .35em);
        border-radius:var(--gramlot-comp-badge-large-shape,999px);text-align:center;
        font:var(--gramlot-sys-typescale-label-small-weight,500) var(--gramlot-tab-badge-size,var(--gramlot-sys-typescale-label-small-size,11px))/var(--gramlot-comp-badge-large-size,16px) var(--gramlot-sys-typescale-label-small-font,sans-serif);
        background:var(--gramlot-tab-badge-background,var(--gramlot-comp-badge-large-color,Highlight));
        color:var(--gramlot-tab-badge-color,var(--gramlot-comp-badge-large-label-text-color,HighlightText))}
`;

const minimumTabWidth = 80;
const touchCloseWidth = 44;
// The transitions of a tab entry that change its size, as declared in tabBarStyles.
const resizeTransitions = ['flex-grow', 'min-width'];

/** A sideways drop along a strip stays within the tab order. */
export function outsideTabStrip(strip, vertical, event) {
    const bounds = strip.getBoundingClientRect();
    return vertical ? Math.max(bounds.left-event.clientX, event.clientX-bounds.right) > 24
        : Math.max(bounds.top-event.clientY, event.clientY-bounds.bottom) > 24;
}

/** Presentation for the existing TabContainer buttons. Panels never move during a drag. */
export function createTabBar(document) {
    const window = document.defaultView;
    if (!window.customElements.get('gramlot-tab-bar')) {
        window.customElements.define('gramlot-tab-bar', TabBar(window.HTMLElement));
    }
    return document.createElement('gramlot-tab-bar');
}

function TabBar(HTMLElement) {
    return class extends HTMLElement {
        #observer;
        #frame = null;
        #follow = null;
        #slot;
        #more;
        #menu;
        #selected;
        #drag;
        #suppressClick = false;
        constructor() {
            super();
            const shadow = this.attachShadow({mode: 'open'});
            const style = this.ownerDocument.createElement('style');
            style.textContent = `
                :host{display:var(--gramlot-tab-strip-display,grid);flex:none;min-width:0;min-height:0;
                    grid-template-rows:1fr;opacity:1;transition:grid-template-rows var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out),opacity var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out)}
                :host([inert]){grid-template-rows:0fr;opacity:0}
                .clip{overflow:hidden;min-height:0;min-width:0}
                .scroll{box-sizing:border-box;padding:4px var(--gramlot-tab-inset,8px);overflow:auto;scrollbar-width:none;overscroll-behavior:contain}
                :host([data-position=vertical]){grid-template-rows:1fr;grid-template-columns:1fr;
                    transition:grid-template-columns var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out),opacity var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out)}
                :host([data-position=vertical][inert]){grid-template-columns:0fr}
                :host([data-position=vertical]) .scroll{height:100%}
                :host([data-position=horizontal]) .scroll{display:flex;align-items:stretch;overflow:hidden}
                :host([data-position=horizontal]) slot{display:block;min-width:0;flex:1;overflow:clip}
                .more{flex:none;width:max(30px,var(--gramlot-touch-target,0px));min-height:max(24px,var(--gramlot-touch-target,0px));font:var(--gramlot-sys-typescale-emphasized-title-medium-weight,600) var(--gramlot-sys-typescale-title-medium-size,16px) var(--gramlot-font-ui,sans-serif);
                    color:inherit;background:transparent;border:0;border-radius:var(--gramlot-comp-icon-button-small-container-shape-square,4px);cursor:pointer}
                button:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
                button:not(:active):is(:hover,:focus-visible){background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),transparent)}
                button:active{background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-pressed-state-layer-opacity,.10) * 100%),transparent)}
                @media(forced-colors:active){button:is(:hover,:focus-visible){forced-color-adjust:none;background:Highlight;color:HighlightText}}
                [role=menu]{position:fixed;inset:auto;margin:0;padding:4px;box-sizing:border-box;
                    min-width:min(10rem,var(--gramlot-popup-available-width));max-width:var(--gramlot-popup-available-width);
                    max-height:var(--gramlot-popup-available-height);overflow:auto;border:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder);
                    border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);background:var(--gramlot-color-bg-container,Canvas);color:var(--gramlot-color-text,CanvasText);
                    box-shadow:var(--gramlot-sys-elevation-shadow-2)}
                [role=menuitem]{box-sizing:border-box;display:flex;align-items:center;gap:.75em;width:100%;padding:5px 8px;
                    min-height:var(--gramlot-touch-target,24px);border:0;border-radius:var(--gramlot-sys-shape-corner-extra-small,4px);background:transparent;color:inherit;
                    text-align:start;font:inherit;cursor:pointer}
                .caption{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
                ${tabBadgeStyles}
                .drag-preview{position:fixed;inset:auto;left:0;top:0;margin:0;box-sizing:border-box;
                    padding:0 10px;pointer-events:none;user-select:none;border:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder);
                    border-radius:var(--gramlot-sys-shape-corner-small,8px);background:var(--gramlot-color-bg-elevated,Canvas);color:var(--tabs-text,var(--gramlot-ink,CanvasText));
                    box-shadow:var(--gramlot-sys-elevation-shadow-2);font:var(--gramlot-field-font-size,12px) var(--gramlot-font-ui,sans-serif);overflow:visible;will-change:transform}
                .drag-preview:popover-open{display:flex;align-items:center;justify-content:center;gap:.4em}
                .drag-preview .caption{flex:0 1 auto}
                .drag-preview[data-detach]{outline:2px solid var(--gramlot-action,Highlight);box-shadow:var(--gramlot-sys-elevation-shadow-3)}
                .drag-preview[data-detach]::after{content:'↗';position:absolute;right:-6px;top:-7px;
                    border-radius:50%;padding:1px 4px;background:var(--gramlot-action,Highlight);color:var(--gramlot-color-primary-ink,HighlightText);font-weight:bold}
                @media(prefers-reduced-motion:reduce){:host{transition:none!important}}`;
            const clip = this.ownerDocument.createElement('div');
            const scroll = this.ownerDocument.createElement('div');
            clip.className = 'clip';
            scroll.className = 'scroll';
            this.#slot = this.ownerDocument.createElement('slot');
            this.#more = this.ownerDocument.createElement('button');
            this.#more.className = 'more';
            this.#more.type = 'button';
            this.#more.hidden = true;
            this.#more.textContent = '»';
            this.#more.title = navigationText(this.ownerDocument, 'More tabs');
            this.#more.setAttribute('aria-label', navigationText(this.ownerDocument, 'More tabs'));
            this.#more.setAttribute('aria-haspopup', 'menu');
            this.#more.setAttribute('aria-expanded', 'false');
            this.#menu = this.ownerDocument.createElement('div');
            this.#menu.id = 'more-tabs';
            this.#menu.setAttribute('role','menu');
            this.#menu.setAttribute('aria-label',navigationText(this.ownerDocument, 'More tabs'));
            this.#menu.setAttribute('popover','auto');
            this.#more.popoverTargetElement = this.#menu;
            this.#more.setAttribute('aria-controls', this.#menu.id);
            this.#menu.addEventListener('beforetoggle', event => {
                this.#more.setAttribute('aria-expanded', String(event.newState === 'open'));
                if (event.newState === 'open') this.#refreshMenu();
            });
            this.#menu.addEventListener('toggle', () => {
                if (!this.#menu.matches(':popover-open')) return;
                positionPopup(this.#menu, this.#more, {align:'end'});
            });
            this.#more.addEventListener('keydown', event => {
                if (event.key === 'ArrowDown') { event.preventDefault(); this.#more.click(); }
            });
            this.#menu.addEventListener('keydown', event => {
                const items = [...this.#menu.querySelectorAll('button:not(:disabled)')];
                const index = items.indexOf(event.target);
                if (!items.length || !['Home','End','ArrowDown','ArrowUp'].includes(event.key)) return;
                event.preventDefault();
                const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length-1
                    : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
                items[next].focus();
            });
            scroll.append(this.#slot, this.#more);
            clip.append(scroll);
            shadow.append(style, clip, this.#menu);
            const view = this.ownerDocument.defaultView;
            this.#observer = new view.ResizeObserver(() => {
                if (this.#frame !== null) return;
                this.#frame = view.requestAnimationFrame(() => {
                    this.#frame = null;
                    this.#layout();
                });
            });
            this.addEventListener('pointerdown', event => {
                const button = event.target.closest('[role=tab]');
                if (this.#drag || !button || button.disabled || event.button !== 0 || !event.isPrimary) return;
                this.#suppressClick = false;
                this.#drag = {entry:button.parentElement, strip:button.parentElement.parentElement, id:event.pointerId, x:event.clientX, y:event.clientY};
                button.setPointerCapture(event.pointerId);
            });
            this.addEventListener('pointermove', event => {
                const drag = this.#drag;
                if (drag?.id !== event.pointerId) return;
                if (!drag.preview) {
                    if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
                    this.#suppressClick = true;
                    this.#lift(drag);
                }
                const drop = this.#dropPosition(event);
                drag.preview.style.transform = 'translate(' + (event.clientX - drag.gripX) + 'px,' + (event.clientY - drag.gripY) + 'px)';
                drag.preview.toggleAttribute('data-detach', drop.outside && drag.entry.hasAttribute('data-detachable'));
                this.#showGap(drop);
            });
            this.addEventListener('pointerup', event => {
                const drag = this.#drag;
                if (drag?.id !== event.pointerId) return;
                const drop = drag.preview && this.#dropPosition(event);
                this.#endDrag();
                if (!drop) return;
                if (drop.outside) {
                    // Shift asks for a separate browser window instead of the window inside the page.
                    this.detachTab(drag.entry, {left:event.clientX-12, top:event.clientY-12}, event.shiftKey);
                    return;
                }
                const strip = drag.entry.parentElement;
                const focused = strip.getRootNode().activeElement;
                strip.insertBefore(drag.entry, drop.before);
                if (drag.entry.contains(focused)) focused.focus({preventScroll:true});
                this.#layout();
            });
            for (const type of ['pointercancel','lostpointercapture']) {
                this.addEventListener(type, event => {
                    if (this.#drag?.id === event.pointerId) this.#endDrag();
                });
            }
            this.addEventListener('keydown', event => {
                if (event.key === 'Escape' && this.#drag) {
                    event.preventDefault();
                    this.#endDrag();
                }
            });
            this.addEventListener('click', event => {
                if (event.detail && this.#suppressClick) {
                    event.stopPropagation();
                    this.#suppressClick = false;
                }
            }, true);
            this.addEventListener('auxclick', event => {
                const button = event.target.closest('[role=tab]');
                if (event.button !== 1 || !button || button.disabled) return;
                event.preventDefault();
                const close = button.parentElement.querySelector('.close');
                if (!close.hidden) close.click();
            });
            this.addEventListener('transitionend', () => this.#position());
        }
        #lift(drag) {
            const rect = drag.entry.getBoundingClientRect();
            drag.gripX = drag.x - rect.left;
            drag.gripY = drag.y - rect.top;
            const preview = this.ownerDocument.createElement('div');
            preview.className = 'drag-preview';
            preview.setAttribute('popover','manual');
            preview.setAttribute('aria-hidden','true');
            preview.inert = true;
            preview.style.width = rect.width + 'px';
            preview.style.height = rect.height + 'px';
            for (const part of drag.entry.querySelector('[role=tab]').children) {
                if (!part.hidden && part.textContent) preview.append(part.cloneNode(true));
            }
            this.shadowRoot.append(preview);
            preview.showPopover();
            drag.preview = preview;
            drag.entry.setAttribute('data-dragging','');
        }
        #dropPosition(event) {
            const entry = this.#drag.entry, strip = entry.parentElement;
            const vertical = this.dataset.position === 'vertical';
            const outside = outsideTabStrip(this, vertical, event);
            const rect = strip.getBoundingClientRect();
            const point = vertical ? event.clientY - rect.top : event.clientX - rect.left;
            // A tab moves only among the tabs of its own tab_align group: CSS order keeps the groups apart.
            const tabs = [...strip.children].filter(tab => !tab.hidden && !tab.inert && !tab.hasAttribute('data-overflow')
                && tab.dataset.tabAlign === entry.dataset.tabAlign);
            // Offsets describe the committed slots even while their contents slide into the proposed order.
            const before = tabs.find(tab => tab !== entry && point < (vertical
                ? tab.offsetTop + tab.offsetHeight / 2 : tab.offsetLeft + tab.offsetWidth / 2));
            return {outside, vertical, tabs, before:before ?? tabs.at(-1)?.nextElementSibling ?? null};
        }
        #showGap({outside, vertical, tabs, before}) {
            const {entry} = this.#drag;
            const strip = entry.parentElement;
            const from = tabs.indexOf(entry);
            const others = tabs.filter(tab => tab !== entry);
            const beforeIndex = others.indexOf(before);
            const to = outside ? from : beforeIndex < 0 ? others.length : beforeIndex;
            const size = vertical ? entry.offsetHeight : entry.offsetWidth;
            tabs.forEach((tab, index) => {
                let shift = 0;
                if (index > from && index <= to) shift = -size;
                if (index < from && index >= to) shift = size;
                tab.style.translate = shift ? (vertical ? '0 ' + shift + 'px' : shift + 'px 0') : '';
                if (tab === this.#selected) strip.style.setProperty('--capsule-shift', tab.style.translate || 'none');
            });
        }
        #endDrag() {
            const drag = this.#drag;
            this.#drag = null;
            if (!drag) return;
            if (drag.preview) {
                drag.preview.remove();
                drag.entry.removeAttribute('data-dragging');
                for (const tab of drag.strip.children) tab.style.removeProperty('translate');
                drag.strip.style.removeProperty('--capsule-shift');
            }
            const button = drag.entry.querySelector('[role=tab]');
            if (button.hasPointerCapture(drag.id)) button.releasePointerCapture(drag.id);
        }
        connectedCallback() {
            this.#observer.observe(this);
            if (this.#selected) this.#observer.observe(this.#selected);
        }
        disconnectedCallback() {
            this.#observer.disconnect();
            if (this.#frame !== null) this.ownerDocument.defaultView.cancelAnimationFrame(this.#frame);
            if (this.#follow !== null) this.ownerDocument.defaultView.cancelAnimationFrame(this.#follow);
            this.#frame = null;
            this.#follow = null;
            this.#endDrag();
        }
        update(count, selected) {
            const collapsed = count === 0 || (count === 1 && !this.querySelector('.tab-entry[data-detachable]:not([hidden])'));
            const reveal = this.hasAttribute('inert') && !collapsed;
            this.toggleAttribute('inert', collapsed);
            this.setAttribute('aria-hidden', String(collapsed));
            const changed = selected !== this.#selected;
            if (changed) {
                if (this.#selected) this.#observer.unobserve(this.#selected);
                this.#selected = selected;
                if (selected) this.#observer.observe(selected);
            }
            this.#layout();
            if (this.dataset.position === 'vertical' && selected && !collapsed && (changed || reveal)) {
                const scroller = this.shadowRoot.querySelector('.scroll');
                const target = selected.getBoundingClientRect(), bounds = scroller.getBoundingClientRect();
                if (target.left < bounds.left) scroller.scrollLeft += target.left - bounds.left;
                if (target.right > bounds.right) scroller.scrollLeft += target.right - bounds.right;
                if (target.top < bounds.top) scroller.scrollTop += target.top - bounds.top;
                if (target.bottom > bounds.bottom) scroller.scrollTop += target.bottom - bounds.bottom;
            }
        }
        #refreshMenu() {
            const focused = this.shadowRoot.activeElement?.dataset.tab;
            const items = [...this.querySelectorAll('.tab-entry[data-overflow]:not([hidden]) [role=tab]')].map(tab => {
                const item = this.ownerDocument.createElement('button');
                item.type = 'button';
                item.setAttribute('role','menuitem');
                item.tabIndex = -1;
                item.dataset.tab = tab.id;
                item.disabled = tab.disabled;
                item.append(tab.querySelector('.caption').cloneNode(true));
                const badge = tab.querySelector('.badge');
                if (!badge.hidden) item.append(badge.cloneNode(true));
                item.addEventListener('click', () => {
                    this.#menu.hidePopover();
                    tab.click();
                    if (tab.offsetWidth) tab.focus();
                    else this.#more.focus();
                });
                return item;
            });
            const first = items.find(item => !item.disabled);
            if (first) first.autofocus = true;
            this.#menu.replaceChildren(...items);
            if (focused) (items.find(item => item.dataset.tab === focused) ?? items.find(item => !item.disabled))?.focus();
        }
        #layout() {
            const tabs = [...this.querySelectorAll('.tab-entry:not([hidden]):not(.closing)')];
            const horizontal = this.dataset.position === 'horizontal';
            const width = this.#slot.clientWidth + this.#more.offsetWidth;
            // Reserve a distinct touch target for each action on the widest tab.
            const actions = horizontal && width > 0 && this.ownerDocument.defaultView.matchMedia('(pointer:coarse)').matches
                ? tabs.reduce((count, tab) => Math.max(count, tab.querySelectorAll('.close:not([hidden]),.reload:not([hidden])').length), 0)
                : 0;
            const minimum = minimumTabWidth + actions * touchCloseWidth;
            const overflow = horizontal && width > 0 && tabs.length > 1 && tabs.length * minimum > width;
            this.#more.hidden = !overflow;
            const capacity = overflow ? Math.max(0, Math.floor((width-this.#more.offsetWidth)/minimum)) : tabs.length;
            const visible = tabs.slice(0,capacity);
            if (capacity && this.#selected && !visible.includes(this.#selected)) visible[capacity-1] = this.#selected;
            for (const tab of tabs) tab.toggleAttribute('data-overflow', !visible.includes(tab));
            if (this.#more.getAttribute('aria-expanded') === 'true') {
                if (overflow) {
                    this.#refreshMenu();
                    positionPopup(this.#menu, this.#more, {align:'end'});
                } else this.#menu.hidePopover();
            }
            if (this.#drag && (!visible.includes(this.#drag.entry) || this.inert || this.#drag.entry.querySelector('[role=tab]').disabled)) this.#endDrag();
            this.#position();
        }
        #position() {
            const tab = this.#selected;
            if (!tab) return;
            const strip = tab.parentElement, style = strip.style;
            style.setProperty('--capsule-x', tab.offsetLeft + 'px');
            style.setProperty('--capsule-y', tab.offsetTop + 'px');
            style.setProperty('--capsule-width', tab.offsetWidth + 'px');
            style.setProperty('--capsule-height', tab.offsetHeight + 'px');
            // While tabs grow or close, the capsule follows the selected tab on each frame without its own transition.
            const resizing = [...strip.children].some(entry => entry.getAnimations().some(animation =>
                resizeTransitions.includes(animation.transitionProperty) || animation.animationName === 'tab-bar-close'));
            strip.toggleAttribute('data-following', resizing);
            if (resizing && this.#follow === null) {
                this.#follow = this.ownerDocument.defaultView.requestAnimationFrame(() => {
                    this.#follow = null;
                    this.#position();
                });
            }
        }
    };
}

/** Entries stay in the container's shadow tree alongside the panels they label. */
export const tabBarStyles = `
    ${tabBadgeStyles}
    gramlot-tab-bar .tabs.tabs{position:relative;box-sizing:border-box;display:flex;align-items:stretch;
        min-width:min-content;width:100%;padding:0;border:0;gap:0;overflow:visible;border-radius:var(--gramlot-sys-shape-corner-small,8px);
        background:var(--tabs-track,var(--gramlot-comp-tab-bar-track,var(--gramlot-color-bg-container,Canvas)))}
    gramlot-tab-bar .tabs:has([aria-selected=true])::before{content:"";position:absolute;top:0;left:0;
        pointer-events:none;border-radius:var(--gramlot-comp-tab-bar-shape,4px);width:var(--capsule-width);height:var(--capsule-height);
        transform:translate(var(--capsule-x),var(--capsule-y));translate:var(--capsule-shift,none);transition:transform var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out),translate var(--gramlot-sys-motion-duration-short2,100ms) var(--gramlot-sys-motion-easing-standard,ease-out);
        background:var(--tabs-active,var(--gramlot-comp-tab-bar-selected-background,ButtonFace));
        box-shadow:var(--gramlot-comp-tab-bar-shadow,none)}
    gramlot-tab-bar .tabs[data-following]::before{transition:none}
    gramlot-tab-bar .tabs .tab-entry{box-sizing:border-box;min-width:${minimumTabWidth}px;flex:1 1 0;overflow:hidden;
        height:max(var(--gramlot-tab-height,24px),var(--gramlot-touch-target,0px));border:0;border-radius:var(--gramlot-comp-tab-bar-shape,4px);
        background:transparent;color:var(--tabs-text,var(--gramlot-ink,CanvasText));
        transition:flex-grow var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out),min-width var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out)}
    gramlot-tab-bar .tabs:has([data-dragging]) .tab-entry{transition:translate var(--gramlot-sys-motion-duration-short2,100ms) var(--gramlot-sys-motion-easing-standard,ease-out)}
    gramlot-tab-bar .tab-entry[data-dragging]{opacity:var(--gramlot-sys-state-dragged-state-layer-opacity,.16)}
    gramlot-tab-bar .tabs:has([data-dragging] [aria-selected=true])::before{opacity:var(--gramlot-sys-state-dragged-state-layer-opacity,.16)}
    gramlot-tab-bar[data-position=horizontal] .tab-entry{max-width:200px;contain:inline-size}
    gramlot-tab-bar .tab-entry[data-overflow]{display:none}
    @starting-style{gramlot-tab-bar .tabs .tab-entry{flex-grow:0;min-width:0}}
    gramlot-tab-bar .tabs .tab-entry button{padding:0 20px;min-height:0;font:var(--gramlot-field-font-size,12px) var(--gramlot-font-ui,sans-serif)}
    gramlot-tab-bar .tabs .tab-entry [role=tab]{width:100%;color:inherit;justify-content:center;
        touch-action:none;user-select:none;cursor:grab}
    gramlot-tab-bar .tabs .tab-entry:has([aria-selected=true]) button:focus-visible{
        outline-color:var(--gramlot-focus-custom-color,currentColor)}
    gramlot-tab-bar .tabs .tab-entry[data-dragging] [role=tab]{cursor:grabbing}
    gramlot-tab-bar .tabs .tab-entry:has([aria-selected=true]){color:var(--gramlot-comp-tab-bar-selected-color,CanvasText)}
    gramlot-tab-bar .tabs .tab-entry:has([aria-selected=true])::after{display:none}
    gramlot-tab-bar .tabs .tab-entry [aria-selected=true]{color:inherit;font-weight:var(--gramlot-sys-typescale-emphasized-label-large-weight,600)}
    gramlot-tab-bar .tabs .tab-entry .close{position:absolute;inset-inline-start:0;top:0;height:100%;
        margin:0;padding:0;width:20px;min-width:0;font:var(--gramlot-sys-typescale-title-small-size,14px) var(--gramlot-font-ui,sans-serif);opacity:0}
    gramlot-tab-bar .tabs .tab-entry .reload{position:absolute;inset-inline-start:0;top:0;height:100%;
        margin:0;padding:0;width:20px;min-width:0;z-index:1}
    gramlot-tab-bar .tabs .tab-entry:has(.reload:not([hidden])) .close{inset-inline-start:auto;inset-inline-end:0}
    gramlot-tab-bar .tabs .tab-entry:is(:hover,:focus-within) .close{opacity:1}
    @media(hover:hover){gramlot-tab-bar .tabs .tab-entry button:hover:not(:active,:disabled){
        background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),transparent)}}
    @media(pointer:coarse){gramlot-tab-bar .tabs .tab-entry{height:max(44px,var(--gramlot-touch-target,0px))}
        gramlot-tab-bar .tabs .tab-entry :is(.close,.reload){opacity:1;width:${touchCloseWidth}px}
        gramlot-tab-bar .tabs .tab-entry [role=tab]{padding-inline:8px}
        gramlot-tab-bar .tabs .tab-entry:has(:is(.close,.reload):not([hidden])) [role=tab]{padding-inline-start:${touchCloseWidth}px}
        gramlot-tab-bar .tabs .tab-entry:has(.reload:not([hidden])):has(.close:not([hidden])) [role=tab]{padding-inline-end:${touchCloseWidth}px}}
    gramlot-tab-bar[data-position=vertical] .tabs.tabs{height:100%;max-width:none;width:100%}
    gramlot-tab-bar[data-position=vertical] .tabs .tab-entry{min-height:24px}
    gramlot-tab-bar .tabs .closing{animation:tab-bar-close var(--gramlot-sys-motion-duration-short4,200ms) var(--gramlot-sys-motion-easing-standard,ease-out) forwards;pointer-events:none}
    @keyframes tab-bar-close{to{min-width:0;min-height:0;flex-grow:0}}
    @media(prefers-reduced-motion:reduce){gramlot-tab-bar .tabs .closing{animation:none;display:none}
        gramlot-tab-bar .tabs::before,gramlot-tab-bar .tabs .tab-entry{transition:none!important}}
`;
