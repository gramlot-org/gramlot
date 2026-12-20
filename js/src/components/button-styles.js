/** Native action buttons inside component stylesheets. The caller scopes each rule to its own controls. */
export function buttonStyle(selector) {
    const button = `:is(${selector}):not([hidden])`;
    return `
${button}{
    display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;
    gap:var(--gramlot-button-gap,4px);padding:var(--gramlot-button-padding,1px 7px);
    min-block-size:max(var(--gramlot-button-height,20px),var(--gramlot-touch-target,0px));
    min-inline-size:var(--gramlot-touch-target,0px);
    border:var(--gramlot-button-border,0);border-radius:var(--gramlot-comp-button-small-container-shape-square,4px);
    background:var(--gramlot-button-background,ButtonFace);color:var(--gramlot-button-color,ButtonText);
    font:inherit;font-family:var(--gramlot-sys-typescale-label-large-font,inherit);
    font-size:var(--gramlot-sys-typescale-label-large-size,13px);font-weight:var(--gramlot-sys-typescale-label-large-weight,500);
    letter-spacing:var(--gramlot-sys-typescale-label-large-tracking,normal);
    line-height:min(var(--gramlot-sys-typescale-label-large-line-height,16px),calc(var(--gramlot-button-height,20px) - 2px));
    cursor:pointer;
}
${button}:hover:not(:active,:disabled){background:var(--gramlot-button-hover,ButtonFace)}
${button}:where(.primary,[type=submit],[aria-pressed=true]):not(:disabled){
    background:var(--gramlot-comp-button-filled-container-color,var(--gramlot-action,Highlight));
    color:var(--gramlot-comp-button-filled-label-text-color,var(--gramlot-color-primary-ink,HighlightText));border-color:transparent;
}
${button}:where(.primary,[type=submit],[aria-pressed=true]):hover:not(:active,:disabled){
    background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),
        var(--gramlot-comp-button-filled-container-color,var(--gramlot-action,Highlight)));
}
${button}:active:not(:disabled){
    --_pressed:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-pressed-state-layer-opacity,.1) * 100%),transparent);
    border-radius:var(--gramlot-comp-button-small-pressed-container-shape,4px);
    background-image:linear-gradient(var(--_pressed),var(--_pressed));
}
${button}:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,1px)}
${button}:disabled{
    background:color-mix(in srgb,var(--gramlot-color-text,CanvasText) 12%,transparent);
    color:color-mix(in srgb,var(--gramlot-color-text,CanvasText) calc(var(--gramlot-sys-state-disabled-state-layer-opacity,.38) * 100%),transparent);
    cursor:not-allowed;
}
@media (forced-colors:active){${button}{border:1px solid ButtonText}}`;
}
