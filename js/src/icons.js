/** Page-owned icon names and image assets, shared by all presentations. */
import {cssVariable} from './renderer/attributes.js';
import standardIcons from '../themes/gramlot-index/icons.json' with {type:'json'};

import hostedIcons from '../themes/gramlot-index/phosphor/names.json' with {type:'json'};

import baseGroups from '../themes/gramlot-index/phosphor/base-groups.json' with {type:'json'};

const baseNames = new Set(Object.values(baseGroups).flat());
export const iconSectors = new Map();
for (const [name, icon] of Object.entries(hostedIcons)) {
    for (const sector of icon.sectors ?? []) {
        if (!iconSectors.has(sector)) iconSectors.set(sector, []);
        iconSectors.get(sector).push(name);
    }
}

const namePattern = /^[A-Za-z][A-Za-z0-9_-]*$/;
const contexts = new WeakMap();
// The weights of a hosted icon: the drawing under the theme root and the three weight variants of styling.weight.
export const HOSTED_ICON_WEIGHTS = ['regular', 'thin', 'light', 'bold'];
const hostedAssets = new WeakMap();

/** Give the hosted icons of `document` assets supplied by the host. `assets` maps a hosted icon name to
 * {regular, thin, light, bold}; each value is an icon asset (a data: URL, for example). A name or weight
 * without an asset keeps its file under the theme root. A page opened from file: uses it, because the browser
 * refuses a CSS mask image from a file: URL. Without this call nothing changes. */
export function setHostedIconAssets(document, assets) {
    if (!document?.documentElement) throw new TypeError('Hosted icon assets require a document');
    if (!assets || typeof assets !== 'object' || Array.isArray(assets)) throw new TypeError('Invalid hosted icon assets');
    const map = new Map();
    for (const [name, weights] of Object.entries(assets)) {
        if (!Object.hasOwn(hostedIcons, name)) throw new Error('Unknown hosted icon: ' + name);
        if (!weights || typeof weights !== 'object' || Array.isArray(weights) ||
            Object.keys(weights).some(weight => !HOSTED_ICON_WEIGHTS.includes(weight))) {
            throw new TypeError('Invalid hosted icon weights: ' + name);
        }
        map.set(name, Object.fromEntries(Object.entries(weights).map(([weight, asset]) => [weight, iconAsset(asset)])));
    }
    hostedAssets.set(document, map);
}

/** The URL of the hosted icon `name` in `weight` for `document`: the asset of setHostedIconAssets, else its
 * file under `themeRoot`. */
export function hostedIconUrl(document, themeRoot, name, weight = 'regular') {
    const asset = document ? hostedAssets.get(document)?.get(name)?.[weight] : undefined;
    if (asset !== undefined) return asset;
    return themeRoot + 'gramlot-index/phosphor/' + (weight === 'regular' ? name + '.svg' : 'weights/' + name + '-' + weight + '.svg');
}
export function iconAsset(value) {
    if (typeof value !== 'string' || !value || value !== value.trim()) throw new TypeError('An icon asset must be a nonempty URL or path');
    if (/^(?:https?:|data:image\/|blob:)/i.test(value) || (!/^[a-z][a-z0-9+.-]*:/i.test(value) && /[/.]/.test(value))) return value;
    throw new TypeError(`Invalid icon asset: ${value}`);
}
export class IconRegistry {
    #custom = new Map();
    #siteNames = new Set();
    #siteAssets = new Map();
    #siteConfiguration;
    #reservedBase;
    constructor(config = {}, document, sharedSelection = false) {
        this.document = document;
        this.sharedSelection = sharedSelection;
        this.#reservedBase = document && !document.documentElement.hasAttribute('data-gramlot-theme-root')
            ? new Set(Object.keys(standardIcons)) : baseNames;
        if (!config || typeof config !== 'object' || Array.isArray(config) ||
            Object.keys(config).some(key => !['sets','names','assets'].includes(key))) {
            throw new TypeError('Invalid site icon configuration');
        }
        const {sets = [], names = [], assets = {}} = config;
        if (!Array.isArray(sets) || !Array.isArray(names) || !assets || typeof assets !== 'object' || Array.isArray(assets)) {
            throw new TypeError('Invalid site icon configuration');
        }
        this.#siteConfiguration = {sets:[...sets], names:[...names], assets:{...assets}};
        for (const sector of sets) {
            if (!iconSectors.has(sector)) throw new Error('Unknown icon set: ' + sector);
            for (const name of iconSectors.get(sector)) this.#siteNames.add(name);
        }
        for (const name of names) {
            if (typeof name !== 'string' || !Object.hasOwn(hostedIcons, name)) throw new Error('Unknown site icon: ' + name);
            this.#siteNames.add(name);
        }
        for (const [name, asset] of Object.entries(assets)) {
            this.#checkName(name);
            const url = iconAsset(asset);
            // Relative site artwork belongs to the application mount, also on nested pages.
            if (!document) { this.#siteAssets.set(name, url); continue; }
            const themeRoot = document.documentElement.getAttribute('data-gramlot-theme-root');
            const mount = new URL('../', new URL(themeRoot, document.baseURI));
            this.#siteAssets.set(name, new URL(url, mount).href);
        }
    }
    applySiteConfiguration(config, document) {
        const next = new IconRegistry(config, document);
        this.#siteNames = next.#siteNames;
        this.#siteAssets = next.#siteAssets;
        this.#siteConfiguration = next.#siteConfiguration;
    }
    siteNames() { return [...this.#siteNames]; }
    siteConfiguration() { return structuredClone(this.#siteConfiguration); }
    isStandard(name, themeRoot) {
        return themeRoot == null ? Object.hasOwn(standardIcons, name) : baseNames.has(name) || this.#siteNames.has(name);
    }
    #checkName(name) {
        if (typeof name !== 'string' || !namePattern.test(name)) throw new TypeError(`Invalid icon name: ${name}`);
        if (this.#reservedBase.has(name) || this.#siteNames.has(name) || this.#siteAssets.has(name) || this.#custom.has(name)) throw new Error(`Duplicate icon: ${name}`);
    }
    add(name, asset) {
        // A catalog can promote this page's artwork to a shared site name.
        if (this.sharedSelection && this.#siteAssets.has(name) &&
            new URL(iconAsset(asset),this.document.baseURI).href === this.#siteAssets.get(name)) return;
        this.#checkName(name);
        this.#custom.set(name, iconAsset(asset));
    }
    resolve(value, themeRoot = null, document = this.document) {
        if (value == null || value === '') return '';
        if (typeof value !== 'string') throw new TypeError('icon must be a name or an asset URL');
        if (namePattern.test(value)) {
            if (themeRoot !== null && this.isStandard(value, themeRoot)) return hostedIconUrl(document, themeRoot, value);
            const asset = this.#siteAssets.get(value) ?? this.#custom.get(value) ?? (Object.hasOwn(standardIcons, value) ? standardIcons[value] : null);
            if (asset == null) throw new Error(`Unknown icon: ${value}`);
            return asset;
        }
        return iconAsset(value);
    }
    definitions() { return Object.fromEntries([...this.#siteAssets, ...this.#custom]); }
    /** Repeated Source responses may carry the same declaration; conflicting definitions fail. */
    receive(definitions) {
        if (!definitions || typeof definitions !== 'object' || Array.isArray(definitions)) throw new TypeError('Invalid icon definitions');
        for (const [name, asset] of Object.entries(definitions)) {
            if (this.#custom.get(name) === asset) continue;
            this.add(name, asset);
        }
    }
}
const defaults = new IconRegistry();
export function bindIcons(element, registry) { contexts.set(element, registry); }
export function iconSource(element, value) {
    const root = element.ownerDocument.documentElement.getAttribute('data-gramlot-theme-root');
    return (contexts.get(element) ?? defaults).resolve(value, root, element.ownerDocument);
}
const styledRoots = new WeakSet();
const stateProperties = ['opacity','color','background','outline','radius','padding'];
function styleIconSlot(element) {
    const tree = element.getRootNode();
    const root = element.shadowRoot ?? (tree.host ? tree : element.ownerDocument);
    if (styledRoots.has(root)) return;
    styledRoots.add(root);
    const style = element.ownerDocument.createElement('style');
    const owners = {
        hover:'[iconslot]:hover, :is(button,[role=button],[role=tab],.row):hover [iconslot]',
        selected:':is([role=tab],[role=option])[aria-selected=true] [iconslot], [aria-current=page] [iconslot], [role=treeitem][aria-selected=true] > .row > [iconslot]',
        checked:':is(button,[role=button],[role=checkbox],[role=switch],[role=radio],[role=menuitemcheckbox],[role=menuitemradio]):is([aria-pressed=true],[aria-checked=true]) [iconslot]'
    };
    // A latched control keeps its identity under the pointer. A grid row does not own its samples.
    style.textContent = Object.entries(owners).map(([state,selectors]) =>
        ':where('+selectors+'){'+stateProperties.map(key =>
            '--_gramlot-active-icon-'+key+':var(--gramlot-site-icon-'+state+'-'+key+')').join(';')+'}'
    ).join('\n');
    (root.head ?? root).append(style);
}
export function renderIcon(element, target, value) {
    styleIconSlot(element);
    target.setAttribute('iconslot', '');
    target.setAttribute('aria-hidden', 'true');
    const asset = iconSource(element, value);
    const standard = (contexts.get(element) ?? defaults).isStandard(value, element.ownerDocument.documentElement.getAttribute('data-gramlot-theme-root'));
    target.classList.toggle('standard-icon', standard);
    for (const name of ['size','color','opacity','original']) target.style.removeProperty(`--gramlot-icon-${name}`);
    target.style.setProperty('--_gramlot-box-padding','var(--gramlot-icon-box-padding,var(--_gramlot-active-icon-padding,var(--gramlot-site-icon-padding,0px)))');
    Object.assign(target.style, {position:'relative', boxSizing:'content-box', padding:'var(--_gramlot-box-padding)', display:'inline-block', flex:'none', verticalAlign:'middle',
        width:'var(--gramlot-icon-size,var(--gramlot-site-icon-size,var(--gramlot-toolbar-icon-size,1em)))',
        height:'var(--gramlot-icon-size,var(--gramlot-site-icon-size,var(--gramlot-toolbar-icon-size,1em)))'});
    for (const [property, key] of [['backgroundColor','background'], ['outline','outline'], ['borderRadius','radius']])
        target.style[property] = 'var(--gramlot-icon-box-'+key+',var(--_gramlot-active-icon-'+key+',var(--gramlot-site-icon-'+key+')))';
    if (!asset) { target.replaceChildren(); target.style.display = 'none'; return; }
    let image = target.querySelector('img');
    if (!image) {
        image = target.ownerDocument.createElement('img'); image.alt = ''; image.draggable = false;
        const tint = target.ownerDocument.createElement('span');
        tint.style.cssText = 'position:absolute;inset:var(--_gramlot-box-padding);background:var(--gramlot-icon-color,var(--_gramlot-active-icon-color,var(--gramlot-site-icon-color,var(--gramlot-icon-default-color,transparent))));mask:var(--gramlot-icon-image) center / contain no-repeat;opacity:var(--gramlot-icon-opacity,var(--_gramlot-active-icon-opacity,var(--gramlot-site-icon-opacity,1)));pointer-events:none';
        image.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;visibility:var(--gramlot-icon-original,var(--_gramlot-active-icon-original,var(--gramlot-site-icon-original,visible)));opacity:var(--gramlot-icon-opacity,var(--_gramlot-active-icon-opacity,var(--gramlot-site-icon-opacity,1)))';
        target.replaceChildren(image, tint);
    }
    if (image.getAttribute('src') !== asset) image.setAttribute('src', asset);
    const slot = standard ? '--gramlot-comp-icon-image-' + value : null;
    const url = 'url(' + JSON.stringify(asset) + ')';
    image.style.content = slot ? 'var(' + slot + ', normal)' : '';
    target.style.setProperty('--gramlot-icon-image', slot ? 'var(' + slot + ', ' + url + ')' : url);
}

/** Read resolved attributes, so normal Source bindings also drive icon presentation. */
export function projectIconAttributes(attrs, rest, document) {
    if (!['icon_size','icon_color','icon_opacity'].some(key => attrs[key] != null)) return rest;
    const style = document.createElement('span').style;
    style.cssText = rest.style ?? '';
    const {icon_size:size, icon_color:color, icon_opacity:opacity} = attrs;
    if (size != null) {
        if (typeof size === 'number' && (!Number.isFinite(size) || size <= 0)) throw new RangeError('icon_size must be positive');
        style.setProperty('--gramlot-icon-size', typeof size === 'number' ? `${size}px` : cssVariable(size));
    }
    if (color != null && color !== '') {
        style.setProperty('--gramlot-icon-color', cssVariable(color));
        style.setProperty('--gramlot-icon-original', 'hidden');
    }
    if (opacity != null) {
        if (typeof opacity !== 'number' || !Number.isFinite(opacity) || opacity < 0 || opacity > 1) throw new RangeError('icon_opacity must be between 0 and 1');
        style.setProperty('--gramlot-icon-opacity', String(opacity));
    }
    const result = {...rest};
    for (const key of ['icon_size','icon_color','icon_opacity']) delete result[key];
    if (style.cssText || rest.style != null) result.style = style.cssText;
    return result;
}
