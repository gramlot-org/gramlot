import {searchFieldStyles} from './search-field.js';

/** Search capsule: uses shared field, surface and focus tokens in every theme. */
export const gridSearchLabelStyle = `.gramlot-search-labelbox{inline-size:var(--gramlot-search-width,240px);max-inline-size:100%;font-size:var(--gramlot-search-font-size,12px)}`;
export const gridSearchStyles = searchFieldStyles + `
:host{display:inline-block;font-size:var(--gramlot-search-font-size,12px)}
.control-box{position:relative}
.search-entry:has(.info:not([hidden])) .clear{inset-inline-end:calc(max(24px,var(--gramlot-touch-target,0px)) + 1px)}
.search-entry:has(.info:not([hidden])) input:is(#control,[role=searchbox]){padding-inline-end:calc(2 * max(24px,var(--gramlot-touch-target,0px)) + 4px)}
input:disabled{opacity:var(--md-sys-state-disabled-state-layer-opacity,.38)}
.error{position:absolute;inset-block-start:calc(100% + .35rem);inset-inline:0;z-index:1;
    border:var(--gramlot-border-width,1px) solid var(--gramlot-border,GrayText);border-radius:var(--gramlot-radius,.5rem);
    background:var(--gramlot-error-background,var(--md-sys-color-error-container,Canvas));color:var(--md-sys-color-on-error-container,CanvasText);
    font-size:var(--md-sys-typescale-label-medium-size,12px);padding:.5rem .75rem;box-shadow:var(--gramlot-shadow,var(--gramlot-sys-elevation-shadow-2,none))}
.error:empty{display:none}
.search-help{position:fixed;inset:auto;margin:0;inline-size:19rem;max-inline-size:calc(100vw - 1rem);
    max-block-size:var(--gramlot-popup-available-height,80vh);overflow:auto;padding:1rem;
    border:var(--gramlot-border-width,1px) solid var(--gramlot-border,GrayText);border-radius:var(--gramlot-radius-lg,.75rem);
    background:var(--gramlot-surface,Canvas);color:var(--gramlot-ink,CanvasText);
    box-shadow:var(--gramlot-shadow,var(--gramlot-sys-elevation-shadow-2,none));font:inherit;font-size:inherit;line-height:1.5}
.search-help p{margin:.6rem 0 0}.search-help p:last-child{color:var(--gramlot-text-secondary,GrayText)}
`;
