import {navigationText} from './navigation-messages.js';
import {iconSource, renderIcon} from '../icons.js';
/** Parent-owned regions. Layout changes never move or recreate slotted content. */
import {labelboxContent} from '../view/labelbox.js';
import {toolbarIconParameters, projectToolbarIconStyle} from './toolbar-icon-style.js';
import {defineComponent} from './registry.js';
import {Container} from './container.js';
import {WindowSurface} from './window-surface.js';
import createDOMPurify from 'dompurify';

const SIDES = ['top', 'bottom', 'left', 'right'];
const REGIONS = [...SIDES, 'center'];
const BORDER_CHILD_PATTERN = '^(splitter|drawer)_[A-Za-z_][A-Za-z0-9_]*$';
const horizontal = side => side === 'top' || side === 'bottom';

/**
 * Resolved Source attributes, not DOM scraping, supply the parent's region contract: returns the attributes
 * left to the child element and the region configuration the parent reads.
 */
function projectBorderChild(element, attrs, {adapt, invoke, publish, publishParent, writeParameter}) {
    const rest = {...attrs}, splitter = {}, drawer = {};
    for (const [name, value] of Object.entries(rest)) {
        for (const [prefix, group] of [['splitter_', splitter], ['drawer_', drawer]]) {
            if (name.startsWith(prefix)) { group[name.slice(prefix.length)] = value; delete rest[name]; }
        }
    }
    const region = rest.region;
    const detachable = rest.detachable ?? false;
    if (typeof detachable !== 'boolean') throw new TypeError('detachable must be a boolean');
    if (!REGIONS.includes(region)) throw new TypeError(`Invalid border region: ${region}`);
    const min = rest.minSize ?? 0, max = rest.maxSize ?? Infinity;
    if (typeof min !== 'number' || typeof max !== 'number' || !Number.isFinite(min) || min < 0 || max < min || Number.isNaN(max)) {
        throw new TypeError('Border minSize/maxSize must be nonnegative pixel limits, with maxSize >= minSize');
    }
    if (![undefined, null, false, true, 'close'].includes(rest.drawer)) throw new TypeError('drawer must be true, false or close');
    const probe = element.ownerDocument.createElement('div');
    probe.style.cssText = rest.style ?? '';
    const dimension = horizontal(region) ? 'height' : 'width';
    const numeric = typeof rest[dimension] === 'number';
    if (numeric) {
        if (!Number.isFinite(rest[dimension]) || rest[dimension] < 0) throw new TypeError('Border numeric dimensions must be finite nonnegative pixels');
        probe.style[dimension] = `${rest[dimension]}px`;
    }
    const size = probe.style[dimension];
    delete rest.width; delete rest.height;
    // The region owns its authored size; its child fills the allotted viewport.
    probe.style.width = '100%'; probe.style.height = '100%';
    rest.style = probe.style.cssText;
    const {label, icon, minimize = true, onclick, ...drawerStyle} = drawer;
    if (typeof minimize !== 'boolean') throw new TypeError('drawer_minimize must be a boolean');
    const drawerAttrs = adapt(drawerStyle);
    const drawerProbe = element.ownerDocument.createElement('div');
    drawerProbe.style.cssText = drawerAttrs.style ?? '';
    const background = drawerProbe.style.backgroundColor;
    if (background) drawerProbe.style.setProperty('--gramlot-drawer-background', background);
    if (drawerAttrs.style != null) drawerAttrs.style = drawerProbe.style.cssText;
    const config = {region, size, min, max, detachable, title:rest.title ?? '', splitter: rest.splitter === true,
        drawer: rest.drawer, hidden: rest.hidden === true,
        splitterAttrs: adapt(splitter), drawerAttrs, label, icon, minimize,
        writeParameter: size => { if (numeric) writeParameter(dimension, size); }, notifications: {
            closableChange: payload => publish('closable_change', payload),
            splitterResize: payload => publishParent('splitter_resize', payload),
        },
        onToggle: onclick ? (evt, show) => invoke('drawer_onclick', onclick, {evt, show}) : null};
    for (const key of ['region', 'splitter', 'drawer', 'minSize', 'maxSize', 'detachable', 'title']) delete rest[key];
    rest.slot = region;
    return {rest, config};
}

function applyAttributes(element, attrs, previous) {
    for (const key of new Set([...Object.keys(previous), ...Object.keys(attrs)])) {
        if (attrs[key] == null) element.removeAttribute(key);
        else element.setAttribute(key, String(attrs[key]));
    }
    return attrs;
}

export const ContentPane = defineComponent({
    examples:[{
        title: "Divide a workspace into regions",
        build(pane) {
            const layout = pane.borderContainer({height:'10rem'});
            layout.contentPane({region:'left', width:'30%',splitter:true}).div('Topics');
            layout.contentPane({region:'center'}).div('Selected topic');
        }
    }],
    name: 'contentPane', tag: 'gramlot-content-pane', base: Container, subTags: '*',
    implementation: Base => class extends Base {
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = ':host{min-height:0;overflow:auto}.control-box{display:flow-root;height:100%;min-height:0}';
            this.shadowRoot.append(style);
        }
        projectAttributes(attrs) {
            const rest = super.projectAttributes(attrs);
            // Source flex styles belong to the slot's layout container as well as
            // the host; the shadow wrapper must not turn region children into blocks.
            const authored = this.ownerDocument.createElement('div').style;
            authored.cssText = rest.style ?? '';
            const flex = authored.display === 'flex' || authored.display === 'inline-flex';
            this.controlBox.style.display = flex ? 'flex' : '';
            this.controlBox.style.flex = flex ? '1 1 auto' : '';
            const properties = ['flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'gap', 'row-gap', 'column-gap'];
            for (const name of properties) this.controlBox.style.removeProperty(name);
            if (flex) for (let index = 0; index < authored.length; index++) {
                const name = authored.item(index);
                if (properties.includes(name)) this.controlBox.style.setProperty(name, authored.getPropertyValue(name));
            }
            return rest;
        }
    }
});

export const BorderContainer = defineComponent({
    examples:[{
        title: "Divide a workspace into regions",
        build(pane) {
            const layout = pane.borderContainer({height:'10rem'});
            layout.contentPane({region:'left', width:'30%',splitter:true}).div('Topics');
            layout.contentPane({region:'center'}).div('Selected topic');
        }
    }],
    name: 'borderContainer', tag: 'gramlot-border-container', base: Container, subTags: '*',
    childParameters: {detachable:{dtype:'B',default:false}, title:{dtype:'T',qualification:'intl_str',default:''}, region: {required: true, enum: REGIONS, unique: true}, width: {}, height: {},
        hidden:{dtype:'B',default:false,binding:'read'}, splitter:{dtype:'B',default:false,binding:'read'},
        drawer:{dtype:['B','T'],nullable:true,default:null,enum:[true,false,'close'],binding:'read'},
        minSize:{dtype:'N',default:0,binding:'read'}, maxSize:{dtype:'N',nullable:true,default:null,binding:'read'},
        drawer_label:{dtype:'T',qualification:'intl_str',nullable:true,default:null,binding:'read'}, drawer_icon:{dtype:'T',nullable:true,default:null,binding:'read'},
        drawer_minimize:{dtype:'B',default:true,binding:'read'}, drawer_onclick: {inline: ['evt', 'show']}},
    // projectBorderChild sends the other splitter_<name> and drawer_<name> attributes to the splitter and the drawer.
    childParameterPattern: BORDER_CHILD_PATTERN,
    parameters: {
        design: {dtype: 'T', default: 'headline', binding: 'read', enum: ['headline', 'sidebar']},
        persist: {dtype: 'B', default: false, binding: 'read'},
    },
    // Named as the component: inside the body `BorderContainer` is this class, owner of the static state.
    implementation: Base => class BorderContainer extends Base {
        // The region configuration of each child element, for this class in this window (ComponentCollection.register).
        static #borderRegions = new WeakMap();
        static projectChild(element, attrs, context) {
            const {rest, config} = projectBorderChild(element, attrs, context);
            BorderContainer.#borderRegions.set(element, config);
            if (['borderContainer', 'framePane'].includes(element.parentElement?.constructor.gramlotComponent?.name)) element.parentElement.projectRegion(element);
            return rest;
        }
        #regions = new Map();
        #observer;
        #contentObserver;
        #drag;
        #sanitizer;
        constructor() {
            super();
            this.control.replaceChildren();
            this.control.setAttribute('part', 'layout');
            const doc = this.ownerDocument;
            this.#sanitizer = createDOMPurify(doc.defaultView);
            this.#contentObserver = new doc.defaultView.ResizeObserver(entries => {
                for (const {target} of entries) {
                    const region = target.closest('.region');
                    region.style.setProperty('--drawer-content-width', `${target.offsetWidth}px`);
                    region.style.setProperty('--drawer-content-height', `${target.offsetHeight}px`);
                }
            });
            const style = doc.createElement('style');
            style.textContent = `:host{min-height:0;overflow:hidden}
                .control-box{height:100%;min-height:0;display:grid;
                    --_duration:var(--gramlot-drawer-duration,var(--gramlot-sys-motion-duration-medium1,250ms));
                    --_easing:var(--gramlot-drawer-easing,var(--gramlot-sys-motion-easing-standard,ease-out));
                    grid-template-columns:minmax(0,var(--left,0px)) minmax(0,1fr) minmax(0,var(--right,0px));
                    grid-template-rows:var(--top,0px) minmax(0,1fr) var(--bottom,0px);
                    grid-template-areas:'top top top' 'left center right' 'bottom bottom bottom'}
                .control-box[data-drawer-motion]{transition:grid-template-columns var(--_duration) var(--_easing),grid-template-rows var(--_duration) var(--_easing)}
                .control-box[data-design=sidebar]{grid-template-areas:'left top right' 'left center right' 'left bottom right'}
                .region{position:relative;min-width:0;min-height:0;overflow:visible}
                .viewport{height:100%;min-width:0;min-height:0;overflow:auto}
                .region[data-side=left]>.viewport{padding-inline-end:var(--region-splitter,0px)}
                .region[data-side=right]>.viewport{padding-inline-start:var(--region-splitter,0px)}
                .region[data-side=top]>.viewport{padding-bottom:var(--region-splitter,0px)}
                .region[data-side=bottom]>.viewport{padding-top:var(--region-splitter,0px)}
                .viewport[hidden]{display:none}
                .viewport.has-tools{flex-direction:column;overflow:hidden}
                .viewport.has-tools:not([hidden]){display:flex}
                .viewport.has-tools>slot{display:block;flex:1;min-height:0;overflow:auto}
                .region-tools{display:flex;flex:none;align-items:center;gap:6px;padding:var(--gramlot-region-header-padding,3px 7px);
                    border-bottom:var(--gramlot-border-width,1px) solid var(--gramlot-region-header-border,var(--gramlot-border,var(--gramlot-color-border-secondary,ButtonBorder)));background:var(--gramlot-region-header-background,var(--gramlot-surface-subtle,var(--gramlot-color-bg-container,Canvas)))}
                .region-tools[hidden]{display:none}
                .region-title{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:var(--gramlot-region-title-size,var(--gramlot-sys-typescale-label-medium-size,12px));font-weight:var(--gramlot-sys-typescale-emphasized-label-medium-weight,600)}
                .detach{display:flex;align-items:center;justify-content:center;touch-action:none;cursor:grab;
                    color:inherit;background:transparent;border:0;border-radius:var(--gramlot-comp-icon-button-small-container-shape-square,4px);padding:3px;min-width:max(24px,var(--gramlot-touch-target,0px));min-height:max(24px,var(--gramlot-touch-target,0px))}
                .detach:hover:not(:active){background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-hover-state-layer-opacity,.08) * 100%),transparent)}
                .detach:active{background:color-mix(in srgb,currentColor calc(var(--gramlot-sys-state-pressed-state-layer-opacity,.10) * 100%),transparent);
                    border-radius:var(--gramlot-comp-icon-button-small-pressed-container-shape,4px)}
                .detach:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-2px)}
                .detach::before{content:'';display:block;width:16px;height:16px;pointer-events:none;background:currentColor;
                    mask:url("${iconSource(this,'detach')}") center/contain no-repeat}
                .control-box[data-drawer-motion] .viewport{transition:opacity var(--_duration) var(--_easing);opacity:1;visibility:visible}
                .control-box[data-drawer-motion] .viewport[hidden]{display:block;opacity:0;visibility:hidden;
                    transition:opacity var(--_duration) var(--_easing),visibility 0s var(--_duration)}::slotted(*){min-height:0}
                .separator{position:absolute;z-index:2;touch-action:none;user-select:none;background:var(--gramlot-splitter-background,var(--gramlot-color-border-secondary,ButtonBorder))}
                .separator[data-axis=x]{top:0;bottom:0;width:var(--gramlot-splitter-size,1px);cursor:col-resize}
                .separator[data-axis=y]{left:0;right:0;height:var(--gramlot-splitter-size,1px);cursor:row-resize}
                .separator[data-side=left]{inset-inline-end:0}.separator[data-side=right]{inset-inline-start:0}
                .separator[data-side=top]{bottom:0}.separator[data-side=bottom]{top:0}
                .separator:hover{background:var(--gramlot-splitter-hover,var(--gramlot-color-border,CanvasText))}
                .separator:active{background:var(--gramlot-color-primary,Highlight)}
                @media(forced-colors:active){
                    .separator:not([data-draggable=false]){forced-color-adjust:none;background:CanvasText}
                    .separator:not([data-draggable=false]):is(:hover,:active){background:Highlight}
                    .separator .drawer{background:ButtonFace;color:ButtonText;opacity:1;border:1px solid ButtonText}}
                .separator::before{content:'';position:absolute;inset:0}
                .separator[data-axis=x]::before{left:calc((100% - max(100%,var(--gramlot-touch-target,12px))) / 2);width:max(100%,var(--gramlot-touch-target,12px))}
                .separator[data-axis=y]::before{top:calc((100% - max(100%,var(--gramlot-touch-target,12px))) / 2);height:max(100%,var(--gramlot-touch-target,12px))}
                .separator[data-draggable=false]{cursor:default;background:transparent}
                .separator[data-draggable=false]::before{display:none}
                .separator[data-axis=x][data-draggable=false]{width:0!important}
                .separator[data-axis=y][data-draggable=false]{height:0!important}
                .separator:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,1px)}
                .drawer{position:absolute;z-index:3;cursor:pointer;appearance:none;font:inherit;
                    font-size:var(--gramlot-drawer-font-size,var(--gramlot-sys-typescale-label-small-size,11px));line-height:1.2;white-space:nowrap;
                    --drawer-background:var(--gramlot-drawer-background,var(--gramlot-color-text-secondary,CanvasText));
                    color:var(--gramlot-drawer-color,var(--gramlot-color-bg-container,Canvas));
                    background:var(--drawer-background);outline:none;
                    border:0;border-radius:0;box-shadow:none;
                    min-width:0;min-height:0;padding:0;
                    opacity:var(--gramlot-drawer-opacity,.20);
                    transition:opacity var(--_duration) var(--_easing),
                        transform var(--_duration) var(--_easing),
                        width var(--_duration) var(--_easing),
                        height var(--_duration) var(--_easing),
                        max-width var(--_duration) var(--_easing),
                        max-height var(--_duration) var(--_easing),
                        margin var(--_duration) var(--_easing)}
                .drawer:focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-color:var(--gramlot-focus-custom-color,currentColor);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
                .drawer:hover,.drawer:focus-visible{opacity:var(--gramlot-drawer-active-opacity,1)}
                @media (hover:hover){
                    [data-axis=x]>.drawer:hover{transform:scale(var(--gramlot-drawer-hover-cross-scale,1.75),var(--gramlot-drawer-hover-length-scale,1.12))}
                    [data-axis=y]>.drawer:hover{transform:scale(var(--gramlot-drawer-hover-length-scale,1.12),var(--gramlot-drawer-hover-cross-scale,1.75))}
                    .separator>.drawer:is([data-labelled],[data-icon]):hover{transform:scale(var(--gramlot-drawer-label-hover-scale,1.04))}
                }
                
                [data-axis=x]>.drawer{--drawer-closed-width:var(--gramlot-drawer-thickness,6px);--drawer-closed-height:var(--gramlot-drawer-length,40px);
                    top:50%;margin-top:calc(var(--gramlot-drawer-length,40px) / -2);width:var(--drawer-closed-width);height:var(--drawer-closed-height)}
                [data-axis=y]>.drawer{--drawer-closed-width:var(--gramlot-drawer-length,40px);--drawer-closed-height:var(--gramlot-drawer-thickness,6px);
                    left:50%;margin-left:calc(var(--gramlot-drawer-length,40px) / -2);width:var(--drawer-closed-width);height:var(--drawer-closed-height)}
                .drawer::after{content:'';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);
                    width:max(100%,var(--gramlot-touch-target,var(--gramlot-drawer-hit-target,12px)));height:max(100%,var(--gramlot-touch-target,var(--gramlot-drawer-hit-target,12px)))}
                .drawer{--drawer-reveal-width:var(--gramlot-drawer-reveal-width,var(--drawer-content-width,0px));--drawer-reveal-height:var(--gramlot-drawer-reveal-height,var(--drawer-content-height,0px))}
                .drawer[data-labelled]{opacity:var(--gramlot-drawer-active-opacity,1)}
                :host(:dir(ltr)) [data-side=left]>.drawer,
                :host(:dir(rtl)) [data-side=right]>.drawer{transform-origin:left center;left:100%;border-left:0;border-radius:0 calc(var(--gramlot-radius-sm,4px) * 2) calc(var(--gramlot-radius-sm,4px) * 2) 0}
                :host(:dir(ltr)) [data-side=right]>.drawer,
                :host(:dir(rtl)) [data-side=left]>.drawer{transform-origin:right center;right:100%;border-right:0;border-radius:calc(var(--gramlot-radius-sm,4px) * 2) 0 0 calc(var(--gramlot-radius-sm,4px) * 2)}
                [data-side=top]>.drawer{transform-origin:center top;top:100%;border-top:0;border-radius:0 0 calc(var(--gramlot-radius-sm,4px) * 2) calc(var(--gramlot-radius-sm,4px) * 2)}
                [data-side=bottom]>.drawer{transform-origin:center bottom;bottom:100%;border-bottom:0;border-radius:calc(var(--gramlot-radius-sm,4px) * 2) calc(var(--gramlot-radius-sm,4px) * 2) 0 0}
                .drawer:is([data-labelled],[data-icon]){width:max-content;height:max-content;padding:0}
                .drawer-viewport{display:block;overflow:hidden;min-width:0;min-height:0;max-width:inherit;max-height:inherit}
                .drawer-content{display:flex;width:max-content;height:max-content;align-items:center;gap:var(--gramlot-drawer-content-gap,4px);box-sizing:border-box;
                    padding:var(--gramlot-drawer-padding,2px 8px);overflow:hidden;pointer-events:none;
                    min-width:0;min-height:0}
                .drawer-icon{display:block;flex:none;font-size:var(--gramlot-drawer-icon-size,1em);line-height:1}
                .drawer-icon.standard-icon{--gramlot-icon-original:hidden;--gramlot-icon-default-color:currentColor}
                @media (forced-colors:active){.drawer-icon.standard-icon>span{forced-color-adjust:none}}
                .drawer-icon[hidden],.drawer-label:empty{display:none}
                .drawer-label{display:block;flex:none;pointer-events:none}
                .drawer-rotated .drawer-content{flex-direction:column;padding:var(--gramlot-drawer-padding,8px 2px)}
                .drawer-rotated .drawer-label{writing-mode:vertical-rl;text-orientation:mixed}
                .separator[data-axis=x]>.drawer.drawer-rotated{margin-top:0;translate:0 -50%}
                /* Icon and caption reveal as one unit; the resting grip stays thin. */
                .separator>.drawer.drawer-reveal:is([data-labelled],[data-icon]){--drawer-open:var(--gramlot-drawer-reveal,0);
                    opacity:calc(var(--gramlot-drawer-opacity,.20) + (var(--gramlot-drawer-active-opacity,1) - var(--gramlot-drawer-opacity,.20)) * var(--drawer-open));
                    display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);
                    min-width:0;min-height:0;
                    max-width:calc(var(--drawer-closed-width) + (var(--drawer-reveal-width) - var(--drawer-closed-width)) * var(--drawer-open));
                    max-height:calc(var(--drawer-closed-height) + (var(--drawer-reveal-height) - var(--drawer-closed-height)) * var(--drawer-open))}
                .separator[data-axis=x]>.drawer.drawer-reveal{margin-top:0;translate:0 -50%}
                [data-axis=y]>.drawer:is([data-labelled],[data-icon]){margin-left:0;translate:-50% 0}
                .drawer-reveal .drawer-content{opacity:var(--drawer-open);
                    transition:opacity var(--_duration) var(--_easing)}
                @media (hover:none),(pointer:coarse){.separator>.drawer.drawer-reveal:is([data-labelled],[data-icon]){--drawer-open:1}}
                @media (hover:hover){.separator>.drawer.drawer-reveal:is([data-labelled],[data-icon]):hover{--drawer-open:1;transform:scale(var(--gramlot-drawer-label-hover-scale,1.04))}}
                .separator>.drawer:is([data-labelled],[data-icon]):is(:active,[data-active]){transform:scale(var(--gramlot-drawer-label-hover-scale,1.04))}
                .separator>.drawer.drawer-reveal:is([data-labelled],[data-icon]):is(:focus-visible,:active,[data-active]){--drawer-open:1;transform:scale(var(--gramlot-drawer-label-hover-scale,1.04))}
                @media (prefers-reduced-motion:reduce){.drawer,.drawer-reveal .drawer-content,.control-box[data-drawer-motion],.control-box[data-drawer-motion] .viewport{transition:none!important}}
                .drawer[hidden],.separator[hidden]{display:none}
                .drag-cover{position:absolute;inset:0;z-index:4;display:none}
                :host{position:relative}.drag-cover[data-active]{display:block}`;
            for (const side of REGIONS) {
                const cell = doc.createElement('div'); cell.className = 'region'; cell.style.gridArea = side;
                const viewport = doc.createElement('div'); viewport.className = 'viewport'; cell.dataset.side = side; viewport.id = `region-${side}`;
                const slot = doc.createElement('slot'); slot.name = side; viewport.append(slot); cell.append(viewport);
                const state = {cell, viewport, child:null, config:null, visibility:null, closed:false, suppressDrawerClick:false, size:null, splitterAttrs:{}, drawerAttrs:{}, surface:null};
                const tools = doc.createElement('div'), title = doc.createElement('span'), detach = doc.createElement('button');
                tools.className = 'region-tools'; tools.hidden = true; title.className = 'region-title';
                detach.type = 'button'; detach.className = 'detach';
                tools.append(title,detach); viewport.prepend(tools); Object.assign(state,{tools,title,detach});
                let gesture = null, dragged = false;
                detach.addEventListener('pointerdown', event => {
                    if (event.button !== 0) return;
                    gesture = {id:event.pointerId,x:event.clientX,y:event.clientY}; dragged = false;
                    detach.setPointerCapture(event.pointerId);
                });
                detach.addEventListener('pointerup', event => {
                    if (!gesture || gesture.id !== event.pointerId) return;
                    const start = gesture; gesture = null;
                    if (detach.hasPointerCapture(event.pointerId)) detach.releasePointerCapture(event.pointerId);
                    dragged = Math.hypot(event.clientX-start.x,event.clientY-start.y) > 5;
                    if (dragged) this.detachRegion(side,{left:event.clientX,top:event.clientY});
                });
                detach.addEventListener('pointercancel', () => {gesture=null;dragged=false;});
                detach.addEventListener('click', () => {if (!dragged) this.detachRegion(side); dragged=false;});
                if (side !== 'center') {
                    const separator = doc.createElement('div'); separator.className = 'separator';
                    separator.setAttribute('part', 'splitter');
                    separator.dataset.side = side; separator.dataset.axis = horizontal(side) ? 'y' : 'x';
                    separator.setAttribute('role', 'separator'); separator.setAttribute('aria-label', navigationText(this.ownerDocument, 'Resize {side} region', {side: navigationText(this.ownerDocument, side)}));
                    separator.setAttribute('aria-orientation', horizontal(side) ? 'horizontal' : 'vertical');
                    separator.setAttribute('aria-controls', viewport.id);
                    const drawer = doc.createElement('button'); drawer.type = 'button'; drawer.className = 'drawer';
                    drawer.setAttribute('aria-controls', viewport.id);
                    const drawerIcon = doc.createElement('span'); drawerIcon.className = 'drawer-icon'; drawerIcon.setAttribute('iconslot', ''); drawerIcon.setAttribute('aria-hidden', 'true');
                    const drawerLabel = doc.createElement('span'); drawerLabel.className = 'drawer-label';
                    const drawerContent = doc.createElement('span'); drawerContent.className = 'drawer-content';
                    const drawerViewport = doc.createElement('span'); drawerViewport.className = 'drawer-viewport';
                    drawerContent.append(drawerIcon, drawerLabel); drawerViewport.append(drawerContent);
                    drawer.append(drawerViewport); separator.append(drawer); cell.append(separator);
                    // Touch pointer capture can clear :active before release; keep only the pressed presentation.
                    drawer.addEventListener('pointerdown', evt => { if (evt.button === 0) drawer.setAttribute('data-active', ''); });
                    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) {
                        drawer.addEventListener(event, evt => {
                            if (event !== 'pointerleave' || !drawer.hasPointerCapture(evt.pointerId)) drawer.removeAttribute('data-active');
                        });
                    }
                    Object.assign(state, {separator, drawer, drawerIcon, drawerLabel, drawerContent});
                    separator.addEventListener('pointerdown', evt => this.#startDrag(side, evt));
                    separator.addEventListener('keydown', evt => this.#keyResize(side, evt));
                    drawer.addEventListener('click', evt => {
                        evt.stopPropagation();
                        if (state.suppressDrawerClick && evt.detail !== 0) { state.suppressDrawerClick = false; return; }
                        state.closed = !state.closed; this.#render(side, true);
                        state.config.onToggle?.(evt, !state.closed);
                    });
                }
                this.#regions.set(side, state); this.control.append(cell);
                slot.addEventListener('slotchange', () => this.#sync());
            }
            this.cover = doc.createElement('div'); this.cover.className = 'drag-cover';
            this.shadowRoot.append(style, this.cover);
            this.control.addEventListener('transitionend', event => {
                if (event.target !== this.control) return;
                this.control.removeAttribute('data-drawer-motion');
                for (const [side, state] of this.#regions) {
                    state.separator?.setAttribute('aria-valuenow', String(Math.round(this.#extent(side))));
                }
            });
            this.#observer = new doc.defaultView.MutationObserver(() => this.#sync());
        }
        connectedCallback() {
            this.#observer.observe(this, {childList:true});
            for (const state of this.#regions.values()) if (state.drawerContent) this.#contentObserver.observe(state.drawerContent);
            this.#sync();
        }
        disconnectedCallback() { this.#observer.disconnect(); this.#contentObserver.disconnect(); this.#stopDrag(); for (const side of REGIONS) this.reattachRegion(side, false); }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            if (!['headline', 'sidebar'].includes(this.parameters.design)) throw new TypeError('Invalid border design');
            if (Object.hasOwn(attrs, 'liveSplitters')) throw new TypeError('Border splitters are always live; omit liveSplitters');
            if (this.parameters.persist && !attrs.id) throw new TypeError('Persistent borderContainer requires a stable id');
            this.control.dataset.design = this.parameters.design;
            return rest;
        }
        #sync() {
            const children = new Map();
            for (const child of this.children) {
                const config = BorderContainer.#borderRegions.get(child);
                if (!config) continue;
                if (children.has(config.region)) throw new Error(`Duplicate border region: ${config.region}`);
                children.set(config.region, child);
            }
            for (const [side, state] of this.#regions) {
                const child = children.get(side) ?? null;
                if (state.child !== child) {
                    if (this.#drag?.side === side) this.#stopDrag();
                    this.reattachRegion(side, false);
                    state.child = child; state.config = null; state.visibility = null; state.size = null; state.closed = false;
                }
                if (child) this.projectRegion(child);
                else { state.config = null; this.#render(side); }
            }
        }
        projectRegion(child) {
            const config = BorderContainer.#borderRegions.get(child), side = config.region, state = this.#regions.get(side);
            if (state.child !== child) { this.#sync(); return; }
            const before = state.config;
            if (!before || before.size !== config.size) {
                state.size = config.size || 'auto';
                if (!before && this.parameters.persist) {
                    const saved = this.ownerDocument.cookie.split('; ').find(item => item.startsWith(`${this.#cookie(side)}=`));
                    if (saved) state.size = decodeURIComponent(saved.split('=').slice(1).join('='));
                }
            }
            if (!before || before.drawer !== config.drawer) state.closed = config.drawer === 'close';
            state.config = config;
            if (!config.detachable || config.hidden || state.closed) this.reattachRegion(side, false);
            if (state.surface) state.surface.configure({...state.surface.parameters, title:config.title || side});
            if (side !== 'center') {
                state.splitterAttrs = applyAttributes(state.separator, config.splitterAttrs, state.splitterAttrs);
                state.drawerAttrs = applyAttributes(state.drawer, config.drawerAttrs, state.drawerAttrs);
                state.separator.classList.add('separator'); state.drawer.classList.add('drawer');
                state.drawer.classList.toggle('drawer-reveal', config.minimize);
                state.drawer.classList.toggle('drawer-rotated', !horizontal(side));
                state.drawerLabel.replaceChildren(this.#sanitizer.sanitize(config.label ?? '', {
                    USE_PROFILES: {html: true}, FORBID_TAGS: ['style', 'form', 'input', 'button', 'select', 'textarea'],
                    RETURN_DOM_FRAGMENT: true,
                }));
                renderIcon(this, state.drawerIcon, config.icon);
                state.drawerIcon.hidden = !config.icon;
                state.drawer.toggleAttribute('data-icon', !!config.icon);
                state.drawer.toggleAttribute('data-labelled', !!config.label);
            }
            this.#render(side);
        }
        #render(side, animate = false) {
            const state = this.#regions.get(side), c = state.config;
            const visible = !!c && !c.hidden && !state.closed;
            const previous = state.visibility;
            state.visibility = c ? {open: visible, drawer: !!c.drawer} : null;
            // Retain the viewport through the closing transition, but disable interaction immediately.
            state.viewport.inert = !visible;
            if (previous && previous.open !== visible) {
                this.control.toggleAttribute('data-drawer-motion', !!c?.drawer && animate && !this.#drag);
                if (this.control.hasAttribute('data-drawer-motion')) {
                    const durations = this.ownerDocument.defaultView.getComputedStyle(this.control).transitionDuration;
                    if (durations.split(',').every(duration => Number.parseFloat(duration) === 0)) {
                        this.control.removeAttribute('data-drawer-motion');
                    }
                }
            }
            state.viewport.hidden = !visible;
            state.viewport.classList.toggle('has-tools', !!c?.detachable);
            state.tools.hidden = !c?.detachable || !!state.surface;
            state.title.textContent = c?.title || side;
            state.detach.setAttribute('aria-label', navigationText(this.ownerDocument, 'Detach {label}', {label: c?.title || navigationText(this.ownerDocument, side)}));
            state.detach.title = state.detach.getAttribute('aria-label');
            if (side === 'center') return;
            this.control.style.setProperty(`--${side}`, visible && !state.surface ? state.size : '0px');
            state.separator.hidden = !!state.surface || !c || c.hidden || (!c.splitter && !c.drawer);
            const draggable = visible && c.splitter;
            state.cell.style.setProperty('--region-splitter', draggable ? (state.separator.style[horizontal(side) ? 'height' : 'width'] || 'var(--gramlot-splitter-size,1px)') : '0px');
            state.separator.dataset.draggable = String(!!draggable);
            state.separator.setAttribute('role', draggable ? 'separator' : 'presentation');
            state.separator.tabIndex = draggable ? 0 : -1;
            state.drawer.hidden = !c?.drawer;
            state.drawer.toggleAttribute('data-resizable', !!c?.splitter);
            state.drawer.setAttribute('aria-expanded', String(visible));
            state.drawer.setAttribute('aria-label', visible ? navigationText(this.ownerDocument, 'Close {side} region', {side: navigationText(this.ownerDocument, side)}) : navigationText(this.ownerDocument, 'Open {side} region', {side: navigationText(this.ownerDocument, side)}));
            state.drawer.title = c?.drawerAttrs.title ?? state.drawer.getAttribute('aria-label');
            state.separator.setAttribute('aria-valuemin', String(c?.min ?? 0));
            state.separator.setAttribute('aria-valuenow', String(Math.round(this.#extent(side))));
            if (c && Number.isFinite(c.max)) state.separator.setAttribute('aria-valuemax', String(c.max));
            else state.separator.removeAttribute('aria-valuemax');
            if (c && previous && (previous.drawer || c.drawer) && previous.open !== visible) {
                c.notifications.closableChange({open: visible, region: side});
            }
        }
        detachRegion(side, position = null) {
            const state = this.#regions.get(side), config = state.config;
            if (!config?.detachable || config.hidden || state.closed) return;
            if (state.surface) {state.surface.focus();return;}
            const rect = state.viewport.getBoundingClientRect(), mount = this.ownerDocument.createElement('div');
            this.shadowRoot.append(mount);
            const surface = new WindowSurface(this,mount,{modal:false,validateContent:()=>{
                if (state.viewport.parentNode !== surface.body) throw new Error('Detached region lost its presentation');
            }});
            state.surface = surface; state.mount = mount;
            surface.body.replaceChildren(state.viewport);
            state.viewport.style.cssText = 'flex:1;min-width:0;height:100%;';
            surface.setSourceContext({writeParameter:(name,value)=>{surface.parameters[name]=value;},
                publish:topic=>{if(topic==='closed')this.reattachRegion(side);}});
            surface.configure({title:config.title || side,open:true,movable:true,resizable:true,
                collapsible:false,maximizable:false,maximized:false,collapsed:false,closable:true,beforeClose:null,
                width:`${Math.max(320,Math.min(rect.width,720))}px`,height:`${Math.max(240,Math.min(rect.height,560))}px`,
                left:position ? `${position.left}px` : null,top:position ? `${position.top}px` : null,
                minWidth:'220px',minHeight:'140px'});
            this.#render(side); surface.connect();
        }
        reattachRegion(side, focus = true) {
            const state = this.#regions.get(side);
            if (!state.surface) return;
            const surface = state.surface; state.surface = null;
            state.cell.prepend(state.viewport); state.viewport.style.cssText = '';
            surface.disconnect(); state.mount.remove(); state.mount = null;
            this.#render(side);
            if (focus && state.child?.isConnected && !state.closed) state.detach.focus();
        }
        #extent(side) { const box = this.#regions.get(side).cell.getBoundingClientRect(); return horizontal(side) ? box.height : box.width; }
        #resize(side, desired) {
            this.control.removeAttribute('data-drawer-motion');
            const state = this.#regions.get(side), c = state.config;
            const opposite = {left:'right',right:'left',top:'bottom',bottom:'top'}[side];
            const box = this.control.getBoundingClientRect();
            const centerMin = this.#regions.get('center').config?.min ?? 0;
            const available = Math.max(0, (horizontal(side) ? box.height : box.width) - this.#extent(opposite) - centerMin);
            const size = Math.max(Math.min(c.min, available), Math.min(desired, c.max, available));
            state.size = `${size}px`; this.#render(side);
            c.writeParameter(size);
        }
        #resizeSign(side) {
            if (horizontal(side)) return side === 'top' ? 1 : -1;
            return (side === 'right') === this.matches(':dir(rtl)') ? 1 : -1;
        }
        #keyResize(side, evt) {
            const state = this.#regions.get(side);
            if (evt.target !== state.separator || !state.config?.splitter || state.closed) return;
            const keys = horizontal(side) ? ['ArrowUp','ArrowDown'] : ['ArrowLeft','ArrowRight'];
            if (!keys.includes(evt.key) && !['Home', 'End'].includes(evt.key)) return;
            evt.preventDefault();
            const sign = this.#resizeSign(side);
            const previousSize = this.#extent(side);
            const desired = evt.key === 'Home' ? state.config.min : evt.key === 'End' ? state.config.max
                : previousSize + (evt.key === keys[0] ? -1 : 1) * sign;
            this.#resize(side, desired);
            this.#commitResize(side, previousSize);
        }
        #startDrag(side, evt) {
            const state = this.#regions.get(side);
            if (evt.button !== 0) return;
            state.suppressDrawerClick = false;
            if (!state.config?.splitter) return;
            const fromDrawer = state.drawer.contains(evt.target);
            if (!fromDrawer) evt.preventDefault();
            this.#stopDrag();
            const axis = horizontal(side) ? 'clientY' : 'clientX', start = evt[axis], size = this.#extent(side);
            const sign = this.#resizeSign(side);
            const controller = new this.ownerDocument.defaultView.AbortController();
            const captureTarget = fromDrawer ? state.drawer : state.separator, pointerId = evt.pointerId;
            let resizing = !fromDrawer;
            this.#drag = {side, controller, captureTarget, pointerId};
            captureTarget.setPointerCapture(pointerId);
            if (resizing) this.cover.setAttribute('data-active', '');
            const options = {signal:controller.signal};
            captureTarget.addEventListener('pointermove', event => {
                if (event.pointerId !== pointerId) return;
                const distance = event[axis] - start;
                // Allow small click jitter before treating a drawer press as a drag.
                if (!resizing && Math.abs(distance) < 4) return;
                state.suppressDrawerClick = fromDrawer;
                // A closed drawer opens only when pulled towards the content.
                if (state.closed && sign * distance <= 0) return;
                const opening = state.closed;
                state.closed = false;
                resizing = true;
                this.cover.setAttribute('data-active', '');
                this.#resize(side, size + sign * distance);
                if (opening) state.config.onToggle?.(event, true);
            }, options);
            const finish = event => {
                if (event.pointerId !== pointerId) return;
                this.#stopDrag();
                if (resizing) this.#commitResize(side, size);
            };
            captureTarget.addEventListener('pointerup', finish, options);
            captureTarget.addEventListener('pointercancel', finish, options);
            captureTarget.addEventListener('lostpointercapture', finish, options);
        }
        #stopDrag() {
            if (!this.#drag) return;
            const {controller, captureTarget, pointerId} = this.#drag; this.#drag = null;
            controller.abort(); this.cover.removeAttribute('data-active');
            if (captureTarget.hasPointerCapture(pointerId)) captureTarget.releasePointerCapture(pointerId);
        }
        #commitResize(side, previousSize) {
            const state = this.#regions.get(side), size = this.#extent(side);
            if (size === previousSize) return;
            this.#save(side);
            state.config.notifications.splitterResize({region: side, size: `${size}px`, previousSize: `${previousSize}px`});
        }
        #cookie(side) { return encodeURIComponent(`gramlot-border-${this.id}-${side}`); }
        #save(side) {
            if (this.parameters.persist) this.ownerDocument.cookie = `${this.#cookie(side)}=${encodeURIComponent(this.#regions.get(side).size)}; Path=/; SameSite=Lax`;
        }
    }
});


/** Five-region command frame; the existing border engine owns layout. */
export const FramePane = defineComponent({
    examples:[{
        title: "Arrange a heading and body",
        build(pane) {
            const frame = pane.framePane({height:'9rem'});
            frame.top.div('Reading list');
            frame.center.div('The Left Hand of Darkness');
        }
    }],
    name: 'framePane', tag: 'gramlot-frame-pane', base: BorderContainer.base,
    parameters: {...BorderContainer.parameters, ...toolbarIconParameters},
    childParameters: {...BorderContainer.childParameters, region:{required:true, enum:REGIONS, binding:'read'}},
    childParameterPattern: BORDER_CHILD_PATTERN,
    // menu-command.js reads frameTarget on any descendant of the center region, not only on a child.
    descendantParameters: {frameTarget:{dtype:'B', default:false}},
    subTags: 'contentPane,menu',
    implementation: Base => class extends BorderContainer.implementation(Base) {
        static projectChild(element, attrs, context) {
            if (labelboxContent(element).localName !== 'gramlot-menu') return super.projectChild(element, attrs, context);
            const {region, ...rest} = attrs;
            if (rest.presentation !== 'bar' || !REGIONS.includes(region)) {
                throw new TypeError('A direct framePane menu requires presentation="bar" and a frame region');
            }
            return {...rest, slot:'bars-' + region, orientation:['left','right'].includes(region) ? 'vertical' : 'horizontal'};
        }
        constructor() {
            super();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = `
                .frame-bars{display:flex;min-width:0;min-height:0;flex-direction:column;overflow:hidden}
                .frame-bars[data-side=left],.frame-bars[data-side=right]{flex-direction:row}
                ::slotted(:nth-child(n+2 of [slot=bars-top]:not([hidden]))),
                ::slotted(:nth-child(n+2 of [slot=bars-bottom]:not([hidden]))){
                  border-block-start:1px solid color-mix(in srgb,var(--gramlot-border) 45%,transparent)}
                ::slotted(:nth-child(n+2 of [slot=bars-left]:not([hidden]))),
                ::slotted(:nth-child(n+2 of [slot=bars-right]:not([hidden]))){
                  border-inline-start:1px solid color-mix(in srgb,var(--gramlot-border) 45%,transparent)}
                .control-box.has-bars{
                  grid-template-columns:var(--left,0px) auto minmax(0,1fr) auto var(--right,0px);
                  grid-template-rows:var(--top,0px) auto auto minmax(0,1fr) auto var(--bottom,0px);
                  grid-template-areas:'top top top top top' 'bars-top bars-top bars-top bars-top bars-top'
                    'left bars-left bars-center bars-right right' 'left bars-left center bars-right right'
                    'bars-bottom bars-bottom bars-bottom bars-bottom bars-bottom' 'bottom bottom bottom bottom bottom'}
                .control-box.has-bars[data-design=sidebar]{
                  grid-template-areas:'left bars-left top bars-right right' 'left bars-left bars-top bars-right right'
                    'left bars-left bars-center bars-right right' 'left bars-left center bars-right right'
                    'left bars-left bars-bottom bars-right right' 'left bars-left bottom bars-right right'}
            `;
            this.shadowRoot.append(style);
            const slots = [];
            for (const side of REGIONS) {
                const strip = doc.createElement('div'), slot = doc.createElement('slot');
                strip.className = 'frame-bars';
                strip.dataset.side = side;
                slot.name = 'bars-' + side;
                strip.style.gridArea = slot.name;
                strip.hidden = true;
                slots.push(slot);
                slot.addEventListener('slotchange', () => {
                    strip.hidden = !slot.assignedElements().length;
                    this.control.classList.toggle('has-bars', slots.some(s => !s.parentElement.hidden));
                });
                strip.append(slot);
                this.control.append(strip);
            }
            style.textContent += '.frame-bars[hidden]{display:none}';
        }
        projectAttributes(attrs, adapt) {
            return projectToolbarIconStyle(this, super.projectAttributes(attrs, adapt));
        }
    }
});
