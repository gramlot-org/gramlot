/** The outline Bag is edited through relative bindings. Only its scalar leaves
 * travel with the other page preferences across storage and frame boundaries. */
export const focusDefaults = {
    focusRing:'none', 'outline.width':1, 'outline.style':'solid',
    'outline.color':'#456bc4', 'outline.offset':1,
};

export function validFocus(key, value) {
    switch (key) {
        case 'focusRing': return ['none','standard','thin','dashed','custom'].includes(value);
        case 'outline.width': return Number.isInteger(value) && value >= 1 && value <= 6;
        case 'outline.style': return ['solid','dashed','dotted','double'].includes(value);
        case 'outline.color': return typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
        case 'outline.offset': return Number.isInteger(value) && value >= -6 && value <= 6;
        default: return false;
    }
}

export function applyFocusRing(root, values) {
    const {focusRing} = values;
    root.classList.toggle('gramlot-focus-ring', focusRing !== 'none');
    const custom = focusRing === 'custom';
    const outline = custom
        ? `${values['outline.width']}px ${values['outline.style']} ${values['outline.color']}`
        : focusRing === 'thin' || focusRing === 'dashed'
            ? `1px ${focusRing === 'thin' ? 'solid' : 'dashed'} var(--gramlot-focus-ring, Highlight)`
            : '';
    root.style.setProperty('--gramlot-focus-custom-outline', outline);
    root.style.setProperty('--gramlot-focus-custom-color', custom ? values['outline.color'] : '');
    root.style.setProperty('--gramlot-focus-custom-offset', custom ? `${values['outline.offset']}px` : '');
}
