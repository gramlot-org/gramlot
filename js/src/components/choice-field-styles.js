/** Shared dropdown surface and inset chevron. */
export const choiceFieldStyles = `
.choice-field{position:relative;min-width:0}
.widget-sample{display:block;box-sizing:border-box;flex:none;width:1em;height:1em;border-radius:3px;
    box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 22%,transparent);forced-color-adjust:none}
.choice>.widget-sample{margin-inline-end:.5em}
.choice-field>.widget-sample{position:absolute;inset-inline-start:.55em;top:50%;transform:translateY(-50%);pointer-events:none}
:host([data-widget-sample]) .choice-field>input#control{padding-inline-start:2.05em;caret-color:transparent;cursor:pointer;text-overflow:ellipsis}
.choice-field>.choice-toggle{position:absolute;inset-inline-end:1px;inset-block:0;
    width:var(--gramlot-choice-toggle-width,1.6em);min-width:0;min-height:0;
    display:grid;place-items:center;padding:0;border:0;border-radius:0;
    background:transparent;box-shadow:none;color:inherit;font:inherit;cursor:pointer}
.choice-toggle::after{content:'';width:.4em;height:.4em;border-inline-end:1.5px solid currentColor;
    border-block-end:1.5px solid currentColor;transform:translateY(-.1em) rotate(45deg);pointer-events:none}
.choice-toggle:disabled{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);cursor:default}
.choice-toggle:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-3px)}
.choice-field>:is(input#control,input.summary){border-width:var(--gramlot-choice-border-width,1px)}
.choice-field>:is(input#control,input.summary):not([aria-invalid=true]){background:var(--gramlot-choice-background,var(--gramlot-field-background,Canvas))}
.choice-field>input.summary[aria-invalid=true]{background:var(--gramlot-error-background,Canvas);color:var(--gramlot-color-error-bg-ink,CanvasText);border-color:var(--gramlot-error,Mark)}
.choice-field:focus-within>:is(input#control,input.summary):not([aria-invalid=true]){
    border-color:var(--gramlot-comp-outlined-text-field-focus-outline-color,var(--gramlot-color-primary,Highlight))}
.choice-field:not(.pointer-focus)>:is(input#control,input.summary):focus-visible,
.choice-field:not(.pointer-focus):has(>.choice-toggle:focus-visible)>:is(input#control,input.summary){
    outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
.choice-field.pointer-focus>:is(input#control,input.summary):focus,.choice-field:has(>input)>.choice-toggle:focus{outline:none}
@media(forced-colors:active){.choice-field>:is(input#control,input.summary){border-width:1px;border-color:ButtonText}}
.choice-field>input::-webkit-calendar-picker-indicator{opacity:0}
`;
