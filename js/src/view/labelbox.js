import {LabelMenu} from './label-menu.js';

/** Shared DOM presentation; instance-owned projection cache, no application state. */
export const labelboxPositions = ['TL', 'TC', 'TR', 'L', 'R', 'BL', 'BC', 'BR'];
export const labelboxStyle = `.gramlot-labelbox>.label-box>.label-menu-trigger{font:inherit;color:inherit;background:transparent;border:0;padding:0;min-width:0;min-height:var(--gramlot-touch-target,0px);height:auto;display:inline-flex;align-items:center;gap:.4em;cursor:pointer;text-align:inherit;line-height:inherit}
.gramlot-labelbox>.label-box>.label-menu-trigger::after{content:'';width:.35em;height:.35em;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:translateY(-.1em) rotate(45deg);flex:none}
.gramlot-labelbox>.label-box>.label-menu-trigger:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,3px);border-radius:var(--gramlot-radius-sm,4px)}
.gramlot-labelbox>.label-box>.label-menu-trigger:disabled{opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);cursor:default}
.gramlot-labelbox>.label-box>label[hidden]{display:none}
.gramlot-labelbox[hidden]{display:none!important}
.gramlot-labelbox{box-sizing:border-box;min-width:0;min-height:0;--gramlot-label-width:initial;--gramlot-formlet-label-width:initial;display:grid;gap:var(--gramlot-label-gap,.25em);grid-template-areas:'label' 'control';grid-template-columns:minmax(0,1fr);grid-template-rows:max-content minmax(0,1fr)}
                .gramlot-labelbox>.label-box{grid-area:label;color:var(--gramlot-label-color,var(--gramlot-text-secondary,inherit));font-size:var(--gramlot-label-size,1em)} .gramlot-labelbox>.control-box{box-sizing:border-box;grid-area:control;min-width:0;min-height:0;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.gramlot-labelbox>.control-box>*{max-width:100%;box-sizing:border-box}
                .gramlot-labelbox[data-position='L']{grid-template-areas:'label control';grid-template-rows:minmax(0,1fr)}
                .gramlot-labelbox[data-position='R']{grid-template-areas:'control label';grid-template-columns:minmax(0,1fr) max-content;grid-template-rows:minmax(0,1fr)}
                .gramlot-labelbox[data-position='L']>.label-box,.gramlot-labelbox[data-position='R']>.label-box{align-self:center}
                .gramlot-labelbox[data-position^='B']{grid-template-areas:'control' 'label';grid-template-rows:minmax(0,1fr) max-content}
                .gramlot-labelbox[data-position$='C']>.label-box{text-align:center}
                .gramlot-labelbox[data-position$='R']>.label-box{text-align:right}
                .gramlot-labelbox>.label-box[hidden]{display:none} .gramlot-labelbox>.label-box label{display:block}
                .gramlot-labelbox[data-position='L']>.label-box{text-align:right;padding-right:2px}
                .gramlot-labelbox[data-formlet-aligned]>.label-box>label{width:max-content;margin-left:auto}
                .gramlot-labelbox[data-position='L']{grid-template-columns:var(--gramlot-label-width,var(--gramlot-formlet-label-width,max-content)) minmax(0,1fr)}
.gramlot-labelbox:not([data-formlet-aligned]):has(>.label-box[hidden]){gap:0;grid-template-areas:'control';grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr)}
.gramlot-labelbox[data-variant='card']{gap:0;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,var(--gramlot-color-border,ButtonBorder));border-radius:var(--gramlot-window-radius,var(--gramlot-sys-shape-corner-medium,12px));background:var(--gramlot-surface,var(--gramlot-color-bg-container,Canvas));color:var(--gramlot-ink,CanvasText);box-shadow:var(--gramlot-sys-elevation-shadow-1,none)}
.gramlot-labelbox[data-variant='card']>.label-box{background:var(--gramlot-card-header-background,var(--gramlot-header-background,var(--gramlot-color-bg-container,Canvas)));color:var(--gramlot-card-header-color,var(--gramlot-header-color,var(--gramlot-color-text,CanvasText)));box-sizing:border-box;min-height:28px;padding:3px 10px;border-radius:inherit;font-weight:var(--gramlot-sys-typescale-emphasized-label-medium-weight,600)}
.gramlot-labelbox[data-variant='card'][data-position^='T']>.label-box{border-bottom-left-radius:0;border-bottom-right-radius:0}
.gramlot-labelbox[data-variant='card'][data-position^='B']>.label-box{border-top-left-radius:0;border-top-right-radius:0}
.gramlot-labelbox[data-variant='card'][data-position='L']>.label-box{border-top-right-radius:0;border-bottom-right-radius:0;align-self:stretch;display:grid;align-content:center}
.gramlot-labelbox[data-variant='card'][data-position='R']>.label-box{border-top-left-radius:0;border-bottom-left-radius:0;align-self:stretch;display:grid;align-content:center}
.gramlot-labelbox[data-variant='card']>.label-box>label{color:inherit;font:inherit;line-height:20px;margin:0}
.gramlot-labelbox[data-variant='card']>.control-box{padding:12px}
.gramlot-labelbox[data-movable]>.label-box{cursor:grab;touch-action:none;user-select:none}
.gramlot-labelbox[data-movable]>.label-box>label{cursor:inherit;user-select:none;-webkit-user-select:none}
gramlot-form-tray-pane > .gramlot-labelbox[data-selected]{outline:1px solid var(--gramlot-color-primary,Highlight);outline-offset:-1px}
.gramlot-labelbox[data-selected]{outline:2px solid var(--gramlot-color-primary,Highlight);outline-offset:-2px}
.gramlot-labelbox[data-tray-block]>.label-box{position:relative}
gramlot-tray-pane > .gramlot-labelbox[data-tray-block]>.label-box{padding-inline:88px 32px}
gramlot-form-tray-pane > .gramlot-labelbox>.label-box{font-weight:var(--gramlot-sys-typescale-emphasized-label-medium-weight,600)}
gramlot-form-tray-pane > .gramlot-labelbox[data-selected]>.label-box{padding-inline:30px}
.gramlot-labelbox>.label-box>.tray-settings-button{position:absolute;left:31px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:26px;height:26px;padding:4px;border:0;border-radius:var(--gramlot-radius-sm,4px);background:transparent;color:inherit;cursor:pointer}
.gramlot-labelbox>.label-box>button[hidden]{display:none}
.gramlot-labelbox>.label-box>.tray-settings-button[data-kind=layer]{left:59px}
.gramlot-labelbox>.label-box>.tray-close{position:absolute;right:3px;top:50%;transform:translateY(-50%);width:26px;height:26px;display:grid;place-items:center;padding:4px;border:0;border-radius:var(--gramlot-radius-sm,4px);background:transparent;color:inherit;cursor:pointer}
.tray-close svg{width:18px;height:18px;pointer-events:none}
.gramlot-labelbox>.label-box>.tray-close:hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}
.tray-close:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
.tray-settings-button svg{width:18px;height:18px;pointer-events:none}
.gramlot-labelbox>.label-box>.tray-settings-button:hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}
.tray-settings-button:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}

 .gramlot-labelbox>.label-box>.tray-rotate{position:absolute;left:3px;top:50%;transform:translateY(-50%);display:grid;place-items:center;width:26px;height:26px;padding:4px;border:0;border-radius:var(--gramlot-radius-sm,4px);background:transparent;color:inherit;cursor:grab;touch-action:none}
.gramlot-labelbox>.label-box>.tray-rotate[hidden]{display:none}
.tray-rotate svg{width:18px;height:18px;pointer-events:none}
.gramlot-labelbox>.label-box>.tray-rotate:hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}
.tray-rotate:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
.gramlot-labelbox[data-rotating]>.label-box>.tray-rotate{cursor:grabbing}
.gramlot-labelbox[data-moving]>.label-box{cursor:grabbing}
.gramlot-labelbox[data-resizable]>.control-box{overflow:auto}
.gramlot-labelbox>.tray-resize{position:absolute;right:1px;bottom:1px;width:22px;height:22px;padding:2px;display:grid;place-items:end;border:0;background:transparent;color:inherit;cursor:nwse-resize;touch-action:none;border-radius:var(--gramlot-radius-sm,4px);opacity:.65}
.gramlot-labelbox>.tray-resize[hidden]{display:none}
.gramlot-labelbox>.tray-resize svg{width:16px;height:16px;pointer-events:none}
.gramlot-labelbox>.tray-resize:hover,.gramlot-labelbox>.tray-resize:focus-visible{opacity:1}
.gramlot-labelbox>.tray-resize:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}`;

export function createLabelbox(document, controlBox) {
    const box = document.createElement('div'), labelBox = document.createElement('div');
    const fieldLabel = document.createElement('label');
    labelBox.append(fieldLabel); box.append(labelBox, controlBox);
    const layout = {box, labelBox, fieldLabel, controlBox, previous: {box:{},label:{},labelBox:{},controlBox:{}}};
    box.labelbox = layout;
    return layout;
}

const textRoles = {ink:'text',muted:'text-secondary',primary:'primary',secondary:'secondary',tertiary:'tertiary'};
const surfaceRoles = {surface:'bg-container',low:'bg-layout',high:'bg-elevated',
    primary:'primary-bg',secondary:'secondary-bg',tertiary:'tertiary-bg'};
const borders = {none:'0',subtle:'1px solid var(--gramlot-border)',outline:'1px solid var(--gramlot-border-control)',
    primary:'1px solid var(--gramlot-color-primary)',strong:'2px solid var(--gramlot-border-control)'};
const textColor = key => 'var(--gramlot-color-' + textRoles[key] + ')';
const surfaceColor = key => 'var(--gramlot-color-' + surfaceRoles[key] + ')';

export function widgetSample(kind, key) {
    if (key === 'theme') return {border:'1px dashed currentColor',borderRadius:'50%',boxShadow:'none'};
    if (key === 'none') return {background:'linear-gradient(135deg,transparent 45%,currentColor 45% 55%,transparent 55%)'};
    if (key === 'custom') return {backgroundColor:'var(--_gramlot-widget-color)'};
    if (kind === 'border') return {border:borders[key]};
    return {backgroundColor:kind === 'color' ? textColor(key) : surfaceColor(key)};
}

const radii = ['none','extra-small','small','medium','large','extra-large'];
const shadows = ['1','2','3','4','5'];

export const widgetSettings = {
    lbl_position:labelboxPositions,
    'widgets.variant':['theme','card'],
    'widgets.color':['theme', ...Object.keys(textRoles),'custom'],
    'widgets.background':['theme','none', ...Object.keys(surfaceRoles),'custom'],
    'widgets.border':['theme', ...Object.keys(borders),'custom'],
    'widgets.shadow':['theme','none', ...shadows],
    'widgets.radius':['theme', ...radii],
};

export const customWidgetColors = ['widgets.customColor','widgets.customBackground','widgets.customBorder'];
export const isWidgetColor = value => typeof value === 'string' && /^#[a-fA-F0-9]{6}$/.test(value);

// Only labeled presentations receive box defaults. Authored group and node attributes win.
export function widgetDefaults(settings) {
    const read = key => settings.getItem(key, null, true);
    const color = read('color'), background = read('background'), border = read('border');
    const shadow = read('shadow'), radius = read('radius'), card = read('variant') === 'card';
    const result = {};
    if (card) result.lbl_variant = 'card';
    if (Object.hasOwn(textRoles, color)) {
        result.lbl_color = textColor(color);
    }
    if (background === 'none') result.box_background = 'transparent';
    else if (Object.hasOwn(surfaceRoles, background)) result.box_background = surfaceColor(background);
    if (Object.hasOwn(borders, border)) result.box_border = borders[border];
    if (color === 'custom' && isWidgetColor(read('customColor'))) result.lbl_color = read('customColor');
    if (background === 'custom' && isWidgetColor(read('customBackground'))) result.box_background = read('customBackground');
    if (border === 'custom' && isWidgetColor(read('customBorder'))) result.box_border = '1px solid '+read('customBorder');
    if (shadow === 'none') result.box_shadow = 'none';
    else if (shadows.includes(shadow)) result.box_shadow = 'var(--gramlot-sys-elevation-shadow-' + shadow + ')';
    if (radii.includes(radius)) result.box_border_radius = 'var(--gramlot-sys-shape-corner-' + radius + ')';
    if (!card && ((result.box_background && background !== 'none') || (result.box_border && border !== 'none') || shadows.includes(shadow))) {
        result.box_padding = 'var(--gramlot-space-2)';
    }
    return result;
}

export function projectLabelbox(layout, attrs, adapt) {
    const {lbl, lbl_value, lbl_values, lbl_variant, lbl_position = lbl_variant === 'card' ? 'TC' : 'TL', ...rest} = attrs;
    if (!labelboxPositions.includes(lbl_position)) throw new TypeError(`Invalid lbl_position: ${lbl_position}`);
    const groups = {box:{},label:{},labelBox:{},controlBox:{}};
    const prefixes = [['box_l_','labelBox'],['box_c_','controlBox'],['lbl_','label'],['box_','box']];
    for (const [name,value] of Object.entries(rest)) {
        const match = prefixes.find(([prefix]) => name.startsWith(prefix));
        if (match) { groups[match[1]][name.slice(match[0].length)] = value; delete rest[name]; }
    }
    const elements = {box:layout.box,label:layout.fieldLabel,labelBox:layout.labelBox,controlBox:layout.controlBox};
    for (const [name,element] of Object.entries(elements)) {
        const next = adapt(groups[name]), previous = layout.previous[name];
        for (const key of new Set([...Object.keys(previous),...Object.keys(next)])) {
            if (next[key] == null) element.removeAttribute(key);
            else element.setAttribute(key,String(next[key]));
        }
        layout.previous[name] = next;
    }
    if (attrs.lbl_width == null) layout.box.style.removeProperty('--gramlot-label-width');
    else layout.box.style.setProperty('--gramlot-label-width',attrs.lbl_width);
    layout.box.classList.add('labelbox','gramlot-labelbox');
    layout.labelBox.classList.add('label-box'); layout.controlBox.classList.add('control-box');
    layout.box.dataset.position = lbl_position;
    if (lbl_variant == null) delete layout.box.dataset.variant;
    else layout.box.dataset.variant = lbl_variant;
    layout.fieldLabel.textContent = lbl ?? '';
    layout.labelBox.hidden = lbl == null || lbl === '';
    if (lbl_values != null) {
        layout.menu ??= new LabelMenu(layout, value => layout.choose(value));
        layout.menu.project(attrs, adapt);
    } else if (layout.menu) {
        layout.menu.dispose(); layout.menu = null;
    }
    layout.box.dispatchEvent(new layout.box.ownerDocument.defaultView.Event('gramlot-label-layout', {bubbles:true}));
    return rest;
}

/** Content identity behind an optional renderer-created Labelbox presentation. */
export function labelboxContent(presentation) {
    return presentation?.labelbox ? presentation.labelbox.controlBox.firstElementChild : presentation;
}

/** Layout surface of content; ordinary unwrapped DOM remains its own surface. */
export function labelboxPresentation(content) {
    const box = content?.parentElement?.parentElement;
    return box?.labelbox && labelboxContent(box) === content ? box : content;
}
