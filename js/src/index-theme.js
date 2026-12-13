import {themeDirectory} from './theme.js';
import {applyFocusRing, focusDefaults, validFocus} from './focus-ring.js';
import {stylingDefaults, stylingStyles} from './styling.js';
import {widgetSettings} from './view/labelbox.js';
import {densityStyles} from './density.js';
import {appearanceStyles, paletteStyles, themeProfiles} from './index-page-styles.js';

export const THEME_READY = 'index:theme-ready';
export const THEME_SET = 'index:theme-set';
const THEME_CHANGE = 'index:theme-change';
const THEME_PRESET = 'index:theme-preset';
export const THEMES = new Set(['auto', 'light', 'dark']);
export const APPEARANCES = new Set(Object.keys(appearanceStyles));

const defaults = {themeName:'base', theme:'auto', appearance:'base', density:0, palette:'default', ...focusDefaults, ...stylingDefaults};
const keys = Object.keys(defaults);
// A phone screen has a short side below this size in CSS pixels. Tablets and computers have a larger one.
export const PHONE_SCREEN_SIDE = 600;
const phoneDefaults = {appearance:'tonal'};
const choices = {themeName:new Set(Object.keys(themeProfiles)), theme:THEMES, appearance:APPEARANCES, density:new Set(Object.keys(densityStyles).map(Number)),
    palette:new Set(Object.keys(paletteStyles))};
const valid = (key, value) => typeof key === 'string' && (Object.hasOwn(choices, key)
    ? choices[key].has(value)
    : key === 'styling.borders' ? Number.isInteger(value) && value >= 0 && value <= 4
    : Object.hasOwn(stylingDefaults, key) ? Number.isInteger(value) && Math.abs(value) <= 4
    : Object.hasOwn(focusDefaults, key) && validFocus(key, value));
// The server serves each static theme by path; query parameters and fragments do not select another file.
const stylesheetUrl = link => link.href.split(/[?#]/, 1)[0];
const complete = values => values && keys.every(key => valid(key, values[key])) &&
    themeProfiles[values.themeName].variants.includes(values.appearance);

// A preset is a snapshot of the base treatment and the nine mixer controls.
// Palette, color mode and keyboard focus are independent preferences.
const presetKeys = ['appearance', 'density', ...Object.keys(stylingDefaults)];
const snapshot = values => Object.fromEntries(presetKeys.map(key => [key, values[key]]));
const matches = (preset, values) => presetKeys.every(key => preset.values[key] === values[key]);
const preset = (name, appearance, density, {weight=0, roundness=0, elevation=0, transparency=0,
    contrast=0, saturation=0, borders=2} = {}) => ({id:name, name, values:{
    appearance, density, 'styling.weight':weight, 'styling.iconWeight':weight, 'styling.roundness':roundness,
    'styling.elevation':elevation, 'styling.transparency':transparency,
    'styling.contrast':contrast, 'styling.saturation':saturation, 'styling.borders':borders,
}});
const factoryPresets = [
    preset('Standard', 'base', 0),
    preset('Soft', 'tonal', 0),
    preset('Flat', 'tonal', -1, {roundness:-3, elevation:-4, borders:0, saturation:-1}),
    preset('Blueprint', 'outlined', -3, {roundness:-4, elevation:-4, contrast:3, borders:2, saturation:2}),
    preset('Pillow', 'tonal', 4, {roundness:4, weight:1, elevation:1, borders:0, saturation:3}),
    preset('Relief', 'elevated', 2, {roundness:1, weight:1, elevation:4, borders:1, transparency:2}),
    preset('Elegant', 'outlined', 1, {roundness:2, weight:-2, elevation:-3, borders:1, saturation:-2, transparency:3}),
    preset('High Visibility', 'base', 3, {weight:4, roundness:-2, elevation:-4, borders:3, contrast:4, saturation:4, transparency:-4}),
    preset('Monochrome', 'outlined', -2, {roundness:-4, weight:2, elevation:-4, contrast:4, saturation:-4}),
];
const personalId = name => 'user-' + encodeURIComponent(name.toLowerCase());
const validName = name => typeof name === 'string' && name.isWellFormed() && name.trim() && !/[\x00-\x1f\x7f]/.test(name);
const presetErrors = {
    en:{empty:'Enter a name.', duplicate:'This name is taken. Choose a different name.',
        storage:'The browser could not save this preset.'},
    it:{empty:'Inserisci un nome.', duplicate:'Nome già utilizzato. Scegli un altro nome.',
        storage:'Il browser non ha potuto salvare questo preset.'},
};

// Before the split, a single stored weight controlled text and icons.
// Migrate only persisted selections. Live frame messages must be complete.
function splitStoredWeight(values) {
    if (values && !Object.hasOwn(values, 'styling.iconWeight') && valid('styling.weight', values['styling.weight'])) {
        values['styling.iconWeight'] = values['styling.weight'];
    }
    return values;
}

function readPresets(win, key) {
    try {
        const records = JSON.parse(win.localStorage.getItem(key) ?? '[]');
        if (!Array.isArray(records)) return [];
        const seen = new Set(factoryPresets.map(item => item.name.toLowerCase()));
        const items = [];
        for (const record of records) {
            splitStoredWeight(record?.values);
            if (!validName(record?.name) || seen.has(record.name.toLowerCase()) ||
                !record.values || !presetKeys.every(key => valid(key, record.values[key]))) continue;
            seen.add(record.name.toLowerCase());
            items.push({id:personalId(record.name), name:record.name, values:snapshot(record.values)});
        }
        return items;
    } catch (error) {
        if (error.name !== 'SecurityError' && !(error instanceof SyntaxError)) throw error;
        return [];
    }
}

/** Document presentation. An index keeps its selection in its Source-scoped Data.
 * Ordinary framed pages receive the same styles and relay them to their owned descendants.
 */
export class PageTheme {
    #app; #document; #window; #origin; #style; #original; #current; #inherited = false;
    #indexes = new Set(); #projecting = false;
    #overlays; #baseUrl; #suspended = new Map(); #baseSheet; #styleObserver;

    constructor(app) {
        this.#app = app;
        this.#document = app.src.renderer.destination.ownerDocument;
        this.#window = this.#document.defaultView;
        this.#origin = this.#originOf(this.#window.location);
        this.#original = this.#document.documentElement.getAttribute('data-theme');
        const directory = themeDirectory(this.#document);
        if (URL.canParse(directory, this.#document.baseURI)) {
            const root = new URL(directory, this.#document.baseURI);
            this.#baseUrl = new URL('gramlot-base/theme.css', root).href;
            this.#overlays = new Set([
                'gramlot-compact/theme.css', 'mimi/theme.css', 'joanna/theme.css', 'mela/theme.css',
                ...Object.keys(appearanceStyles).filter(name => name !== 'base').map(name => `appearances/${name}.css`),
                'palettes/compact.css', 'palettes/mimi.css', 'palettes/joanna.css',
                ...Object.keys(paletteStyles).filter(name => name !== 'default').map(name => `palettes/${name}.css`),
                'densities/compact.css', 'densities/wide.css',
            ].map(path => new URL(path, root).href));
        }
        this.#window.addEventListener('message', this.#receive);
        app.abort.signal.addEventListener('abort', () => this.dispose(), {once:true});
        if (this.#framed) this.#post(this.#window.parent, {type:THEME_READY});
        else this.#window.addEventListener('storage', this.#storage);
    }
    get #framed() { return this.#window.parent !== this.#window; }
    // A file: document has an opaque origin and MessageEvent.origin gives 'null'.
    // Chromium and WebKit give location.origin and URL.origin as 'file://'. FrameMessages uses 'null' too.
    #originOf(url) { return url.protocol === 'file:' ? 'null' : url.origin; }
    #post(peer, message) {
        // file: has an opaque origin. Being an owned frame and the matching WindowProxy are still required.
        if (this.#origin === 'null' && this.#window.location.protocol !== 'file:') return;
        peer.postMessage(message, this.#window.location.protocol === 'file:' ? '*' : this.#origin);
    }
    #frames() {
        return [...this.#document.getElementsByTagName('iframe')].filter(frame => {
            if (!frame.isConnected || !frame.contentWindow) return false;
            if (frame.hasAttribute('sandbox') && !frame.getAttribute('sandbox').split(/\s+/).includes('allow-same-origin')) return false;
            const src = frame.getAttribute('src') || this.#document.baseURI;
            if (!URL.canParse(src, this.#document.baseURI)) return false;
            const url = new URL(src, this.#document.baseURI);
            if (!frame.hasAttribute('srcdoc') && url.href !== 'about:blank' && this.#originOf(url) !== this.#origin) return false;
            const node = this.#app.dom.getBaseSourceNode(frame);
            return node?.nodeTag === 'iframe' && this.#app.dom.getDomNode(node) === frame;
        });
    }
    #receive = event => {
        if (event.origin !== this.#origin || !event.source || !event.data) return;
        const message = event.data;
        if (this.#framed && event.source === this.#window.parent && message.type === THEME_SET && complete(message)) {
            this.#inherited = true;
            this.#ownProfiles();
            this.#apply(message);
            return;
        }
        if (![THEME_READY, THEME_CHANGE, THEME_PRESET].includes(message.type)) return;
        if (!this.#frames().some(frame => frame.contentWindow === event.source)) return;
        if (message.type === THEME_READY && this.#current) this.#post(event.source, {type:THEME_SET, ...this.#current});
        if (message.type === THEME_PRESET && (this.#indexes.size || this.#inherited) &&
            message.values && presetKeys.every(key => valid(key, message.values[key]))) {
            this.#loadPreset(snapshot(message.values));
        }
        if (message.type === THEME_CHANGE && valid(message.key, message.value) && (this.#indexes.size || this.#inherited)) {
            this.#change(message.key, message.value);
        }
    };
    #loadPreset(values) {
        if (!themeProfiles[this.#current.themeName].variants.includes(values.appearance)) return;
        this.#ownProfiles();
        this.#apply({...this.#current, ...values});
        if (this.#framed) this.#post(this.#window.parent, {type:THEME_PRESET, values});
        else this.#save();
    }
    #change(key, value) {
        if (!this.#current || !valid(key, value) || this.#current[key] === value) return;
        if (Object.hasOwn(choices, key)) this.#ownProfiles();
        const next = {...this.#current, [key]:value};
        const variants = themeProfiles[next.themeName].variants;
        if (!variants.includes(next.appearance)) next.appearance = variants[0];
        this.#apply(next);
        if (this.#framed) this.#post(this.#window.parent, {type:THEME_CHANGE, key, value});
        else this.#save();
    }
    // Only links to an exact framework profile, density or palette at the server's declared theme root
    // can compete with the index preference. Page styles and inline styles remain authored.
    #ownProfiles() {
        if (!this.#overlays || this.#styleObserver) return;
        this.#syncLinks();
        this.#styleObserver = new this.#window.MutationObserver(records => {
            if (records.some(record => record.target.localName === 'link' ||
                [...record.addedNodes, ...record.removedNodes].some(node => node.localName === 'link'))) this.#syncLinks();
        });
        this.#styleObserver.observe(this.#document.head,{childList:true,subtree:true,attributes:true,attributeFilter:['href','rel','media']});
    }
    #syncLinks() {
        const links = [...this.#document.head.querySelectorAll('link[rel~=stylesheet][href]')];
        const overlays = links.filter(link => this.#overlays.has(stylesheetUrl(link)));
        for (const link of this.#suspended.keys()) {
            if (!overlays.includes(link)) this.#restoreLink(link);
        }
        for (const link of overlays) {
            if (link.media === 'not all' || link.disabled || link.hasAttribute('disabled')) continue;
            // media also suppresses a stylesheet whose fetch is still in flight.
            this.#suspended.set(link, link.getAttribute('media'));
            link.media = 'not all';
        }
        // A host can serve a named profile as its only theme. Restore Base at the
        // same cascade position, using the host's published Base resource.
        const first = overlays.find(link => this.#suspended.has(link));
        if (first && !links.some(link => link !== this.#baseSheet && stylesheetUrl(link) === this.#baseUrl && !link.disabled)) {
            if (!this.#baseSheet) {
                this.#baseSheet = this.#document.createElement('link');
                this.#baseSheet.rel = 'stylesheet';
                this.#baseSheet.href = this.#baseUrl;
                first.before(this.#baseSheet);
            }
        } else if (this.#baseSheet) {
            this.#baseSheet.remove();
            this.#baseSheet = null;
        }
    }
    #restoreLink(link) {
        const media = this.#suspended.get(link);
        this.#suspended.delete(link);
        if (media === null) link.removeAttribute('media');
        else link.setAttribute('media', media);
    }
    #apply(values) {
        const {themeName, theme, appearance, palette, density} = values;
        // Project only declared settings. Frame messages also carry protocol fields.
        this.#current = Object.fromEntries(keys.map(key => [key, values[key]]));
        const html = this.#document.documentElement;
        applyFocusRing(html, this.#current);
        if (theme === 'auto') html.removeAttribute('data-theme');
        else html.setAttribute('data-theme', theme);
        this.#app._iconPresets.select(themeName);
        const profile = themeProfiles[themeName];
        const css = [...(profile.css ? [profile.css] : []), appearanceStyles[appearance], paletteStyles[palette], densityStyles[density]].join('\n') + stylingStyles(values, html.getAttribute('data-gramlot-theme-root'), this.#document);
        if (css.trim() && !this.#style) {
            this.#style = this.#document.createElement('style');
            this.#document.head.append(this.#style);
        }
        if (this.#style && this.#style.textContent !== css) {
            this.#style.textContent = css;
            this.#document.dispatchEvent(new this.#window.Event('index:theme-applied'));
        }
        this.#projecting = true;
        try {
            for (const {path} of this.#indexes) for (const [key,value] of Object.entries(this.#current)) {
                if (this.#app.data.getItem(`${path}.${key}`) !== value) this.#app.data.setItem(`${path}.${key}`, value);
            }
            for (const entry of this.#indexes) {
                const spacing = (density + 4) * 12.5 + '%';
                const spacingPath = entry.path + '.spacingLabel';
                if (this.#app.data.getItem(spacingPath) !== spacing) this.#app.data.setItem(spacingPath, spacing);
                const variants = profile.variants.map(value => {
                    const caption = value === 'base' ? (themeName === 'base' ? 'Filled' : 'Standard') : value[0].toUpperCase() + value.slice(1);
                    return value + ':' + caption;
                }).join(',');
                const path = entry.path + '.themeVariants';
                if (this.#app.data.getItem(path) !== variants) this.#app.data.setItem(path, variants);
                this.#showPresets(entry);
            }
        } finally { this.#projecting = false; }
        for (const frame of this.#frames()) this.#post(frame.contentWindow, {type:THEME_SET, ...this.#current});
    }
    #showPresets(entry) {
        const items = [...entry.personal, ...factoryPresets].filter(item =>
            themeProfiles[this.#current.themeName].variants.includes(item.values.appearance));
        const selected = items.find(item => item.id === entry.source && matches(item, this.#current))
            ?? items.find(item => matches(item, this.#current));
        if (selected) entry.source = selected.id;
        const options = items.map(item => item.id + ':' + item.name).join('\n');
        const data = this.#app.data;
        for (const [field, value] of [['options', options], ['selected', selected?.id ?? null]]) {
            const path = entry.path + '.preset.' + field;
            if (data.getItem(path) !== value) data.setItem(path, value);
        }
    }
    #presetAction(entry, action) {
        if (this.#projecting) return;
        const path = entry.path + '.preset.';
        const data = this.#app.data;
        const items = [...entry.personal, ...factoryPresets].filter(item =>
            themeProfiles[this.#current.themeName].variants.includes(item.values.appearance));
        if (action === 'selected') {
            const selected = items.find(item => item.id === data.getItem(path + 'selected'));
            if (!selected) return;
            entry.source = selected.id;
            this.#loadPreset(selected.values);
            return;
        }
        if (action === 'cancel') {
            data.setItem(path + 'open', false);
            return;
        }
        if (action === 'edit') {
            const source = items.find(item => item.id === entry.source);
            let name = source?.name ?? '';
            if (source && factoryPresets.includes(source)) {
                let suffix = 2;
                while (items.some(item => item.name.toLowerCase() === name.toLowerCase())) name = source.name + ' ' + suffix++;
            }
            data.setItem(path + 'draft', name);
            data.setItem(path + 'error', '');
            data.setItem(path + 'open', true);
            return;
        }
        if (!data.getItem(path + 'open')) return;
        const texts = presetErrors[data.getItem(path + 'language')] ?? presetErrors.en;
        const name = data.getItem(path + 'draft')?.trim();
        if (!validName(name)) return data.setItem(path + 'error', texts.empty);
        const id = personalId(name);
        const personal = readPresets(this.#window, entry.library);
        if (factoryPresets.some(item => item.name.toLowerCase() === name.toLowerCase()) ||
            (id !== entry.source && personal.some(item => item.id === id))) {
            return data.setItem(path + 'error', texts.duplicate);
        }
        const updated = [{id, name, values:snapshot(this.#current)}, ...personal.filter(item => item.id !== id)];
        try {
            this.#window.localStorage.setItem(entry.library, JSON.stringify(updated.map(({name,values}) => ({name,values}))));
        } catch (error) {
            if (!['SecurityError','QuotaExceededError'].includes(error.name)) throw error;
            return data.setItem(path + 'error', texts.storage);
        }
        entry.source = id;
        for (const index of this.#indexes) if (index.library === entry.library) index.personal = updated;
        this.#apply(this.#current);
        if (!this.#framed) this.#save();
        data.setItem(path + 'open', false);
    }
    // Widget defaults use the Data copy channel of the index. Only the owner persists them.
    #restoreWidgets(key) {
        try {
            const saved = JSON.parse(this.#window.localStorage.getItem(key));
            if (!saved) return;
            this.#projecting = true;
            try {
                for (const [field, options] of Object.entries(widgetSettings)) {
                    const path = '_gramlot.settings.' + field;
                    if (options.includes(saved[field]) && this.#app.data.getItem(path) !== saved[field]) {
                        this.#app.data.setItem(path, saved[field]);
                    }
                }
            } finally { this.#projecting = false; }
        } catch (error) {
            if (error.name !== 'SecurityError' && !(error instanceof SyntaxError)) throw error;
        }
    }
    #saveWidgets(key) {
        if (this.#projecting) return;
        const values = {};
        for (const [field, options] of Object.entries(widgetSettings)) {
            const value = this.#app.data.getItem('_gramlot.settings.' + field);
            if (options.includes(value)) values[field] = value;
        }
        try { this.#window.localStorage.setItem(key, JSON.stringify(values)); }
        catch (error) { if (!['SecurityError','QuotaExceededError'].includes(error.name)) throw error; }
    }
    #storage = event => {
        for (const entry of this.#indexes) if (event.key === entry.key + ':widgets') this.#restoreWidgets(event.key);
        for (const entry of this.#indexes) if (event.key === entry.library || event.key === entry.library + ':source') {
            if (event.key === entry.library) entry.personal = readPresets(this.#window, entry.library);
            else entry.source = event.newValue;
            this.#projecting = true;
            try { this.#showPresets(entry); } finally { this.#projecting = false; }
        }
        if (!event.key || ![...this.#indexes].some(index => index.key === event.key)) return;
        const value = this.#read(event.key);
        if (value) { this.#ownProfiles(); this.#apply(value); }
    };
    #read(key) {
        try {
            const value = {themeName:'base', ...focusDefaults, ...stylingDefaults, ...splitStoredWeight(JSON.parse(this.#window.localStorage.getItem(key)))};
            // Retiring one profile must not discard the user's other settings.
            for (const key of ['density', 'appearance', 'palette']) {
                if ((key === 'density' || Object.hasOwn(value, key)) && !valid(key, value[key])) value[key] = this.#default(key);
            }
            for (const name of Object.keys(stylingDefaults)) {
                if (!valid(name, value[name])) value[name] = stylingDefaults[name];
            }
            return complete(value) ? value : null;
        } catch (error) { if (error.name !== 'SecurityError' && !(error instanceof SyntaxError)) throw error; return null; }
    }
    #save() {
        try {
            const value = JSON.stringify(this.#current);
            for (const {key, library, source, personal} of this.#indexes) {
                this.#window.localStorage.setItem(key, value);
                if (source && personal.length) this.#window.localStorage.setItem(library + ':source', source);
            }
        }
        catch (error) { if (!['SecurityError','QuotaExceededError'].includes(error.name)) throw error; }
    }
    /** An explicit local appearance does not override a choice already received from the index. */
    setFrameAppearance(appearance) {
        if (!APPEARANCES.has(appearance)) throw new TypeError('Unknown frame appearance');
        if (this.#inherited || this.#indexes.size) return;
        this.#apply({...defaults, theme:THEMES.has(this.#original) ? this.#original : 'auto',
            appearance});
    }
    /** The screen sets the initial profile independently of the browser window. */
    #default(key) {
        if (!Object.hasOwn(phoneDefaults,key)) return defaults[key];
        const {width, height} = this.#window.screen;
        return Math.min(width, height) < PHONE_SCREEN_SIDE ? phoneDefaults[key] : defaults[key];
    }
    mount(path) {
        const group = this.#app.data.getItem(`${path}.themeGroup`);
        const key = 'gramlot.index.theme:' + (group == null ? this.#window.location.pathname : `group:${group}`);
        const library = key + ':presets';
        const entry = {path, key, library, personal:readPresets(this.#window, library)};
        try { entry.source = this.#window.localStorage.getItem(library + ':source'); }
        catch (error) { if (error.name !== 'SecurityError') throw error; }
        this.#indexes.add(entry);
        const initial = {};
        for (const key of keys) {
            const value = this.#app.data.getItem(`${path}.${key}`);
            initial[key] = valid(key, value) ? value : this.#default(key);
            if (key === 'theme' && value == null && THEMES.has(this.#original)) initial.theme = this.#original;
        }
        const saved = this.#framed ? null : this.#read(key);
        if (saved) this.#ownProfiles();
        if (!themeProfiles[initial.themeName].variants.includes(initial.appearance)) {
            initial.appearance = themeProfiles[initial.themeName].variants[0];
        }
        this.#apply(saved ?? this.#current ?? initial);
        const registrations = keys.map(key => this.#app.src.binding.router.register({
            path:`${path}.${key}`, recipient:{receive:() => {
                if (!this.#projecting) this.#change(key, this.#app.data.getItem(`${path}.${key}`));
            }},
        }));
        if (!this.#framed) {
            const widgetKey = key + ':widgets';
            this.#restoreWidgets(widgetKey);
            for (const path of ['_gramlot.settings.lbl_position','_gramlot.settings.widgets']) {
                registrations.push(this.#app.src.binding.router.register({
                    path, recipient:{receive:() => this.#saveWidgets(widgetKey)},
                }));
            }
        }
        for (const action of ['selected','edit','cancel','save']) {
            registrations.push(this.#app.src.binding.router.register({
                path:path + '.preset.' + action, recipient:{receive:() => this.#presetAction(entry, action)},
            }));
        }
        return () => {
            for (const registration of registrations) registration.close();
            this.#indexes.delete(entry);
        };
    }
    dispose() {
        this.#window.removeEventListener('message', this.#receive);
        this.#window.removeEventListener('storage', this.#storage);
        this.#styleObserver?.disconnect();
        this.#baseSheet?.remove();
        if (this.#style) {
            this.#style.remove();
            this.#document.dispatchEvent(new this.#window.Event('index:theme-applied'));
        }
        for (const link of this.#suspended.keys()) this.#restoreLink(link);
        if (this.#current) {
            applyFocusRing(this.#document.documentElement, focusDefaults);
            if (this.#original === null) this.#document.documentElement.removeAttribute('data-theme');
            else this.#document.documentElement.setAttribute('data-theme', this.#original);
        }
        this.#indexes.clear();
    }
}
