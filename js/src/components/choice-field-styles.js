/** Shared dropdown surface and inset chevron. */
export const choiceFieldStyles = `
.choice-field{position:relative;min-width:0}
.choice-field>input{box-sizing:border-box;width:100%;padding-inline-end:calc(var(--gramlot-choice-toggle-width,1.6em) + .4em)}
.choice-field>.choice-toggle{position:absolute;inset-inline-end:1px;inset-block:1px;
    width:var(--gramlot-choice-toggle-width,1.6em);min-width:0;min-height:0;
    display:grid;place-items:center;padding:0;border:0;border-radius:0;
    background:transparent;box-shadow:none;color:inherit;font:inherit;cursor:pointer}
.choice-toggle::after{content:'';width:.4em;height:.4em;border-inline-end:1.5px solid currentColor;
    border-block-end:1.5px solid currentColor;transform:translateY(-.1em) rotate(45deg);pointer-events:none}
.choice-toggle:disabled{opacity:.5;cursor:default}
.choice-toggle:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-3px)}
.choice-field>:is(input#control,input.summary){border-width:var(--gramlot-choice-border-width,1px)}
.choice-field>:is(input#control,input.summary):not([aria-invalid=true]){background:var(--gramlot-choice-background,var(--gramlot-field-background,Canvas))}
.choice-field>input.summary[aria-invalid=true]{background:var(--gramlot-error-background,Canvas)}
.choice-field:not(.pointer-focus)>:is(input#control,input.summary):focus-visible,
.choice-field:not(.pointer-focus):has(>.choice-toggle:focus-visible)>:is(input#control,input.summary){
    outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
.choice-field.pointer-focus>:is(input#control,input.summary):focus,.choice-field:has(>input)>.choice-toggle:focus{outline:none}
@media(forced-colors:active){.choice-field>:is(input#control,input.summary){border:1px solid ButtonText}}
.choice-field>input::-webkit-calendar-picker-indicator{opacity:0}
`;
