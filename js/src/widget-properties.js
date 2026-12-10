/** Property groups shared by the Visual Editor and component catalog. */
export const styleParameters = Object.fromEntries(['class','style','width','height','padding','margin','color','background']
    .map(name => [name, {dtype:'T', nullable:true}]));
// These prefixes belong to the renderer's existing Labelbox attribute contract.
export const labelboxParameters = Object.fromEntries(['lbl_', 'box_'].flatMap(prefix =>
    Object.entries(styleParameters).map(([name, spec]) => [prefix + name, spec])));
export const parameterThemes = [
    ['general', 'General'], ['behaviour', 'Behaviour'], ['validation', 'Validation'],
    ['styles', 'Styles'], ['container', 'Container']
];
export function parameterTheme(name, parentFields) {
    if (/^(lbl|box)(_|$)/.test(name)) return 'general';
    if (parentFields.has(name)) return 'container';
    if (name.startsWith('validate_')) return 'validation';
    if (Object.hasOwn(styleParameters, name) || /^(icon|tab)/.test(name) ||
        ['design','labelPosition','switch_color','orientation'].includes(name)) return 'styles';
    if (/^(on[A-Z]|get[A-Z]|drag|drop)/.test(name) ||
        ['action','command','disabled','readonly','live','beforeClose','open','collapsed','closable','movable','resizable','collapsible','maximizable','maximized','persist','autoCollapse','openOnClick'].includes(name)) return 'behaviour';
    return 'general';
}
