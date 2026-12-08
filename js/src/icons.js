/** Page-owned icon names and image assets, shared by all presentations. */
import standardIcons from '../themes/gramlot-index/icons.json' with {type:'json'};

const namePattern = /^[A-Za-z][A-Za-z0-9_-]*$/;
const contexts = new WeakMap();
export function iconAsset(value) {
    if (typeof value !== 'string' || !value || value !== value.trim()) throw new TypeError('An icon asset must be a nonempty URL or path');
    if (/^(?:https?:|data:image\/|blob:)/i.test(value) || (!/^[a-z][a-z0-9+.-]*:/i.test(value) && /[/.]/.test(value))) return value;
    throw new TypeError(`Invalid icon asset: ${value}`);
}
export class IconRegistry {
    #custom = new Map();
    add(name, asset) {
        if (typeof name !== 'string' || !namePattern.test(name)) throw new TypeError(`Invalid icon name: ${name}`);
        if (Object.hasOwn(standardIcons, name) || this.#custom.has(name)) throw new Error(`Duplicate icon: ${name}`);
        this.#custom.set(name, iconAsset(asset));
    }
    resolve(value) {
        if (value == null || value === '') return '';
        if (typeof value !== 'string') throw new TypeError('icon must be a name or an asset URL');
        if (namePattern.test(value)) {
            const asset = this.#custom.get(value) ?? (Object.hasOwn(standardIcons, value) ? standardIcons[value] : null);
            if (asset == null) throw new Error(`Unknown icon: ${value}`);
            return asset;
        }
        return iconAsset(value);
    }
    definitions() { return Object.fromEntries(this.#custom); }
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
export function iconSource(element, value) { return (contexts.get(element) ?? defaults).resolve(value); }
export function renderIcon(element, target, value) {
    target.setAttribute('iconslot', '');
    target.setAttribute('aria-hidden', 'true');
    const asset = iconSource(element, value);
    target.classList.toggle('standard-icon', Object.hasOwn(standardIcons, value));
    for (const name of ['size','color','opacity','original']) target.style.removeProperty(`--gramlot-icon-${name}`);
    Object.assign(target.style, {position:'relative', display:'inline-block', flex:'none', verticalAlign:'middle',
        width:'var(--gramlot-icon-size,var(--gramlot-toolbar-icon-size,1em))',
        height:'var(--gramlot-icon-size,var(--gramlot-toolbar-icon-size,1em))'});
    if (!asset) { target.replaceChildren(); target.style.display = 'none'; return; }
    let image = target.querySelector('img');
    if (!image) {
        image = target.ownerDocument.createElement('img'); image.alt = ''; image.draggable = false;
        const tint = target.ownerDocument.createElement('span');
        tint.style.cssText = 'position:absolute;inset:0;background:var(--gramlot-icon-color,transparent);mask:var(--gramlot-icon-image) center / contain no-repeat;opacity:var(--gramlot-icon-opacity,1);pointer-events:none';
        image.style.cssText = 'display:block;width:100%;height:100%;object-fit:contain;visibility:var(--gramlot-icon-original,visible);opacity:var(--gramlot-icon-opacity,1)';
        target.replaceChildren(image, tint);
    }
    if (image.getAttribute('src') !== asset) image.setAttribute('src', asset);
    const slot = Object.hasOwn(standardIcons, value) ? '--gramlot-comp-icon-image-' + value : null;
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
        style.setProperty('--gramlot-icon-size', typeof size === 'number' ? `${size}px` : size);
    }
    if (color != null && color !== '') {
        style.setProperty('--gramlot-icon-color', color);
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
