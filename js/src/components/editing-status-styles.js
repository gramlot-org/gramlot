/** Theme-owned colors; compact reports are shared by forms and grids. */
export const editingStatusStyles = `
:host{display:inline-block;font:inherit;color:var(--gramlot-ink,CanvasText)}
.control-box{display:flex;align-items:center;gap:.35rem}
button{min-block-size:var(--gramlot-touch-target,0px);min-inline-size:var(--gramlot-touch-target,0px);font:inherit;color:inherit;cursor:pointer;border:0;background:transparent;border-radius:var(--gramlot-radius-sm,4px)}
.control-box>button{display:inline-flex;align-items:center;gap:.4rem;padding:.3rem .5rem;white-space:nowrap}
button:hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}
button:active{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-pressed-state-layer-opacity,.1)),transparent)}
button:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
svg{width:1rem;height:1rem;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.count{font-variant-numeric:tabular-nums;color:var(--gramlot-text-secondary,GrayText)}
.invalid{color:var(--gramlot-error,var(--gramlot-color-error,Mark))}
.report{position:fixed;inset:auto;margin:0;padding:.65rem;min-width:15rem;width:28rem;
 max-width:var(--gramlot-popup-available-width,calc(100vw - 16px));max-height:var(--gramlot-popup-available-height,60vh);overflow:auto;
 border:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder);border-radius:var(--gramlot-radius-md,var(--gramlot-sys-shape-corner-small,8px));
 background:var(--gramlot-surface,Canvas);color:var(--gramlot-ink,CanvasText);box-shadow:var(--gramlot-shadow,var(--gramlot-sys-elevation-shadow-2,none));font:inherit}
header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:0 .35rem .45rem}
header button{font-size:1.2em;line-height:1;padding:.25rem .4rem}
ul{list-style:none;margin:0;padding:0}
li+li{border-top:var(--gramlot-border-width,1px) solid var(--gramlot-border,ButtonBorder)}
li button{display:block;width:100%;text-align:start;padding:.55rem .35rem}
.field{display:block;font-weight:var(--gramlot-sys-typescale-emphasized-label-medium-weight,600);overflow-wrap:anywhere}
.detail{display:block;white-space:pre-wrap;overflow-wrap:anywhere;margin-top:.2rem}
.previous,.notice{color:var(--gramlot-text-secondary,GrayText)}
.arrow{padding:0 .5rem}
.notice{font-size:var(--gramlot-sys-typescale-label-medium-size,12px);margin:.5rem .35rem .15rem}
`;
