// Store roles rather than resolved colors so both schemes follow palette edits.
export const initialStates = {
    hover:{color:'primary-bg-ink',opacity:8,durationIn:120,durationOut:180},
    pressed:{color:'primary-bg-ink',opacity:10,durationIn:40,durationOut:120},
    selected:{background:'secondary-bg',text:'secondary-bg-ink',icon:'secondary-bg-ink',border:'secondary'},
    checked:{background:'primary',text:'primary-ink',icon:'primary-ink',border:'primary'},
    focus:{color:'primary',width:2},
    disabled:{color:'text',opacity:38},
    dragged:{opacity:16,elevation:3}
};

function role(name) {
    return 'var(--gramlot-color-'+name+')';
}

export function stateVariables(states) {
    const vars = {};
    for (const [state,fields] of Object.entries(initialStates)) {
        for (const [field,initial] of Object.entries(fields)) {
            const value = states[state][field];
            const key = '--gramlot-state-'+state+'-'+field.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
            if (typeof initial==='string') vars[key] = role(value);
            else if (field==='opacity') vars['--gramlot-sys-state-'+state+'-state-layer-opacity'] = value/100;
            else if (field==='elevation') vars[key] = value ? 'var(--gramlot-sys-elevation-shadow-'+value+')' : 'none';
            else vars[key] = value+(field==='width'?'px':'ms');
        }
    }
    vars['--gramlot-selected'] = 'var(--gramlot-state-selected-background)';
    vars['--gramlot-focus-outline'] = 'var(--gramlot-state-focus-width) solid var(--gramlot-state-focus-color)';
    vars['--gramlot-button-hover'] = 'color-mix(in srgb,var(--gramlot-state-hover-color) calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity)),var(--gramlot-button-background))';
    return Object.entries(vars).map(([name,value])=>name+':'+value+';').join('\n');
}

export function buttonOpacity(states) {
    return Math.max(states.hover.opacity,states.pressed.opacity)/100;
}

export function stateSheet(states) {
    return '\n@layer gramlot.tokens {\n:root, [data-theme] {\n'+stateVariables(states)+'\n}\n}';
}
