import {navigationText} from './navigation-messages.js';
import {SVG_NS} from '../renderer/attributes.js';

/** Shared shadow presentation for the grid filter and the search variant of text and choice fields. */
export const searchFieldStyles = `
:host{inline-size:var(--gramlot-search-width,240px);max-inline-size:100%;min-inline-size:0}
.search-entry{position:relative;display:flex;align-items:center;min-inline-size:0;gap:0;
    font-size:var(--gramlot-search-font-size,12px);color:var(--gramlot-ink,CanvasText)}
.search-entry>input:is(#control,[role=searchbox]){
    box-sizing:border-box;inline-size:100%;min-inline-size:0;min-height:0;
    height:max(var(--gramlot-search-height,26px),var(--gramlot-touch-target,0px));
    font:inherit;line-height:1.2;padding:0 28px;padding-inline-end:calc(max(24px,var(--gramlot-touch-target,0px)) + 2px);
    border:var(--gramlot-border-width,1px) solid var(--gramlot-border,GrayText);border-radius:var(--gramlot-comp-search-bar-container-shape,var(--gramlot-sys-shape-corner-full,999px));
    transition:border-color var(--gramlot-sys-motion-duration-short3,150ms) var(--gramlot-sys-motion-easing-standard,ease)}
.search-entry>input:is(#control,[role=searchbox]):not([aria-invalid=true]){
    background:var(--gramlot-field-background,Canvas);color:inherit}
.search-entry>input:is(#control,[role=searchbox]):hover{border-color:var(--gramlot-border-control,GrayText)}
.search-entry>input:is(#control,[role=searchbox]):focus{border-color:var(--gramlot-color-primary,Highlight)}
.search-entry>input:is(#control,[role=searchbox])[aria-invalid=true]{border-color:var(--gramlot-error,Mark)}
.search-entry>input::placeholder{color:var(--gramlot-text-secondary,GrayText);opacity:1}
.search-lens{position:absolute;inset-inline-start:8px;pointer-events:none;color:var(--gramlot-text-secondary,GrayText)}
.search-entry :is(.clear,.info){position:absolute;display:grid;place-items:center;padding:0;
    inline-size:max(24px,var(--gramlot-touch-target,0px));min-block-size:0;block-size:max(calc(var(--gramlot-search-height,26px) - 2px),var(--gramlot-touch-target,0px));
    inset-inline-end:1px;border:0;border-radius:50%;background:transparent;color:var(--gramlot-text-secondary,GrayText);cursor:pointer}
.search-entry :is(.clear,.info):hover{color:var(--gramlot-ink,CanvasText);background:var(--gramlot-surface-subtle,ButtonFace)}
.choice-field.search-entry .clear:hover{background:transparent;color:var(--gramlot-text-secondary,GrayText)}
.search-entry input:placeholder-shown~.clear,.search-entry .clear:disabled,.search-entry .info[hidden]{display:none}
.search-entry button:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-3px)}
.search-entry svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}
@media(prefers-reduced-motion:reduce){.search-entry>input:is(#control,[role=searchbox]){transition:none}}
`;

export function searchIcon(doc, path) {
    const svg = doc.createElementNS(SVG_NS,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const shape = doc.createElementNS(SVG_NS,'path');
    shape.setAttribute('d',path);
    svg.append(shape);
    return svg;
}

export function searchControls(doc, label) {
    const lens = searchIcon(doc,'M21 21L16 16M18 10A8 8 0 1 1 2 10A8 8 0 0 1 18 10');
    lens.classList.add('search-lens');
    const clear = doc.createElement('button');
    clear.className = 'clear';
    clear.type = 'button';
    clear.title = label;
    clear.setAttribute('aria-label',label);
    clear.append(searchIcon(doc,'M6 6L18 18M18 6L6 18'));
    return {lens, clear};
}

export const searchVariant = {name:'search', css:searchFieldStyles};

export function searchField(Base, clearValue) {
    return class extends Base {
        #search;
        setVariant(variant) {
            const entry = this.control.parentElement;
            entry.classList.toggle('search-entry',variant === 'search');
            if (variant === 'search') {
                // Even an explicitly empty placeholder must participate in :placeholder-shown.
                if (!this.control.hasAttribute('placeholder')) this.control.placeholder = '';
                const {lens, clear} = this.#search = searchControls(this.ownerDocument,navigationText(this.ownerDocument, 'Clear search'));
                if (this.clearChoice) {
                    clear.removeAttribute('title');
                    clear.replaceChildren(this.clearChoice.firstElementChild.cloneNode(true));
                }
                clear.addEventListener('mousedown', event => event.preventDefault());
                clear.addEventListener('click', () => {
                    this.control.focus({preventScroll:true});
                    clearValue(this);
                });
                entry.prepend(lens);
                entry.append(clear);
            } else {
                this.#search.lens.remove();
                this.#search.clear.remove();
                this.#search = null;
            }
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs,adapt);
            if (this.#search) this.#search.clear.disabled = this.control.disabled || this.control.readOnly || Boolean(this.clearChoice && this.parameters.validate_notnull);
            return rest;
        }
    };
}
