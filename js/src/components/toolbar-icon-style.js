/** The toolbar, frame and individual occurrence share the same inherited icon paint. */
export const toolbarIconParameters = {
    icon_color: {dtype:'T', nullable:true, binding:'read'},
    icon_opacity: {dtype:'R', nullable:true, binding:'read'},
};

export function projectToolbarIconStyle(element, rest) {
    const {icon_color, icon_opacity} = element.parameters;
    if (icon_color == null && icon_opacity == null) return rest;
    const style = element.ownerDocument.createElement('span').style;
    style.cssText = rest.style ?? '';
    if (icon_color) {
        style.setProperty('--gramlot-toolbar-icon-color', icon_color);
        style.setProperty('--gramlot-toolbar-original-icon', 'hidden');
    }
    if (icon_opacity != null) {
        if (!Number.isFinite(icon_opacity) || icon_opacity < 0 || icon_opacity > 1)
            throw new RangeError('icon_opacity must be between 0 and 1');
        style.setProperty('--gramlot-toolbar-icon-opacity', String(icon_opacity));
    }
    return {...rest, style:style.cssText};
}
