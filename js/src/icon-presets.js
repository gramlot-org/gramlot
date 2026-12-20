import {themeDirectory} from './theme.js';
import contract from '../themes/gramlot-index/phosphor/preset.json' with {type:'json'};

const commandStyles = new WeakMap();
export const commandStyle = document => commandStyles.get(document);
export const iconPresetContract = contract;
export const iconStateGroups = {normal:['icon','box'],hover:['iconHover','boxHover'],
    selected:['iconSelected','boxSelected'],checked:['iconChecked','boxChecked']};
export const themeInk = role => 'var(--gramlot-color-' + role + ')';
export function validateIconPreset(theme, preset) {
    const sameFields = (value, fields) => value && typeof value === 'object' &&
        Object.keys(value).length === Object.keys(fields).length && Object.keys(fields).every(k => Object.hasOwn(value,k));
    if (!contract.themes.includes(theme) || !sameFields(preset, contract.defaults)) throw new TypeError('Invalid icon theme or preset');
    for (const [group,fields] of Object.entries(contract.defaults)) {
        if (!sameFields(preset[group], fields)) throw new TypeError('Invalid icon preset block');
        for (const [key,initial] of Object.entries(fields)) {
            const value = preset[group][key];
            const limits = contract.limits[key];
            if (typeof value !== typeof initial || (typeof initial === 'string' && !contract.colors.includes(value)) ||
                (limits && !(Number.isInteger(value) && value >= limits[0] && value <= limits[1])))
                throw new TypeError('Invalid icon preset ' + key);
        }
    }
}

export function iconPresetVariables(icon, box) {
    return {color:themeInk(icon.color), opacity:String(icon.opacity/100),
        background:themeInk(box.background), outline:box.border ? '1px solid '+themeInk(box.outline) : 'none'};
}

export function iconPresetDeclarations(preset) {
    const declarations = ['--gramlot-site-icon-original:hidden','--gramlot-site-icon-size:'+preset.icon.size+'px',
        '--gramlot-site-icon-radius:'+preset.box.radius+'px','--gramlot-site-icon-padding:'+preset.box.padding+'px'];
    for (const [state,[icon,box]] of Object.entries(iconStateGroups)) {
        const prefix = state === 'normal' ? '--gramlot-site-icon-' : '--gramlot-site-icon-'+state+'-';
        for (const [key,value] of Object.entries(iconPresetVariables(preset[icon],preset[box])))
            declarations.push(prefix+key+':'+value);
    }
    return declarations.join(';')+';';
}

/** Each document inherits the active profile through PageTheme, including pages inside an index. */
export class SiteIconPresets {
    constructor(document, presets) {
        this.document = document;
        this.enabled = presets !== undefined;
        this.presets = presets ?? {};
        this.theme = 'base';
        const directory = themeDirectory(document);
        if (this.enabled && URL.canParse(directory,document.baseURI)) {
            const root = new URL(directory, document.baseURI);
            const sheets = new Set([...document.querySelectorAll('link[rel=stylesheet]')].map(link => link.href));
            this.theme = contract.themes.find(name => name !== 'base' && sheets.has(new URL(name+'/theme.css',root).href)) ?? 'base';
        }
        this.apply();
    }
    commands(position,icons) {
        const previous = commandStyles.get(this.document);
        if (previous?.position === position && previous.icons === icons) return;
        if (position === null) commandStyles.delete(this.document);
        else commandStyles.set(this.document,{position,icons});
        this.document.dispatchEvent(new this.document.defaultView.Event('gramlot:icon-theme'));
    }
    select(theme) {
        if (this.theme === theme) return;
        this.theme = theme;
        this.apply();
        this.document.dispatchEvent(new this.document.defaultView.Event('gramlot:icon-theme'));
    }
    saved(theme, preset) {
        this.presets[theme] = preset;
        if (theme === this.theme) this.apply();
    }
    apply() {
        const preset = this.presets[this.theme];
        if (!preset && !this.style) return;
        if (!this.style) {
            this.style = this.document.createElement('style');
            this.document.head.append(this.style);
        }
        let css = '';
        if (preset) {
            css = ':root{'+iconPresetDeclarations(preset)+'}';
        }
        this.style.textContent = css;
    }
}
