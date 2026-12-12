import {applyFocusRing, focusDefaults, validFocus} from './focus-ring.js';
import {densityStyles} from './density.js';
import {appearanceStyles, paletteStyles} from './index-page-styles.js';

export const THEME_READY = 'index:theme-ready';
export const THEME_SET = 'index:theme-set';
const THEME_CHANGE = 'index:theme-change';
export const THEMES = new Set(['auto', 'light', 'dark']);
export const APPEARANCES = new Set(Object.keys(appearanceStyles));

const defaults = {theme:'auto', appearance:'base', density:0, palette:'default', ...focusDefaults};
const keys = Object.keys(defaults);
// A phone screen has a short side below this size in CSS pixels. Tablets and computers have a larger one.
export const PHONE_SCREEN_SIDE = 600;
const phoneDefaults = {appearance:'compact'};
const choices = {theme:THEMES, appearance:APPEARANCES, density:new Set(Object.keys(densityStyles).map(Number)),
    palette:new Set(Object.keys(paletteStyles))};
const valid = (key, value) => typeof key === 'string' && (Object.hasOwn(choices, key)
    ? choices[key].has(value) : Object.hasOwn(focusDefaults, key) && validFocus(key, value));
// The server serves each static theme by path; query parameters and fragments do not select another file.
const stylesheetUrl = link => link.href.split(/[?#]/, 1)[0];
const complete = values => values && keys.every(key => valid(key, values[key]));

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
        const directory = this.#document.documentElement.getAttribute('data-gramlot-theme-root')
            ?? (this.#window.location.protocol === 'file:' ? 'themes/' : '/themes/');
        if (URL.canParse(directory, this.#document.baseURI)) {
            const root = new URL(directory, this.#document.baseURI);
            this.#baseUrl = new URL('gramlot-base/theme.css', root).href;
            this.#overlays = new Set([
                'gramlot-compact/theme.css', 'mimi/theme.css', 'joanna/theme.css', 'mela/theme.css',
                'palettes/compact.css', 'palettes/mimi.css', 'palettes/joanna.css', 'palettes/sandOrange.css',
                'densities/compact.css', 'densities/wide.css',
            ].map(path => new URL(path, root).href));
        }
        this.#window.addEventListener('message', this.#receive);
        app.abort.signal.addEventListener('abort', () => this.dispose(), {once:true});
        if (this.#framed) this.#post(this.#window.parent, {type:THEME_READY, devices:app.devices});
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
        if (message.type !== THEME_READY && message.type !== THEME_CHANGE) return;
        if (!this.#frames().some(frame => frame.contentWindow === event.source)) return;
        if (message.type === THEME_READY && this.#current) this.#post(event.source, {type:THEME_SET, ...this.#current});
        if (message.type === THEME_CHANGE && valid(message.key, message.value) && (this.#indexes.size || this.#inherited)) {
            this.#change(message.key, message.value);
        }
    };
    #change(key, value) {
        if (!this.#current || !valid(key, value) || this.#current[key] === value) return;
        if (Object.hasOwn(choices, key)) this.#ownProfiles();
        this.#apply({...this.#current, [key]:value});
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
        const {theme, appearance, palette, density} = values;
        // Project only declared settings. Frame messages also carry protocol fields.
        this.#current = Object.fromEntries(keys.map(key => [key, values[key]]));
        const html = this.#document.documentElement;
        applyFocusRing(html, this.#current);
        if (theme === 'auto') html.removeAttribute('data-theme');
        else html.setAttribute('data-theme', theme);
        const css = [appearanceStyles[appearance], paletteStyles[palette], densityStyles[density]].join('\n');
        if (css.trim() && !this.#style) {
            this.#style = this.#document.createElement('style');
            this.#document.head.append(this.#style);
        }
        if (this.#style && this.#style.textContent !== css) this.#style.textContent = css;
        this.#projecting = true;
        try {
            for (const {path} of this.#indexes) for (const [key,value] of Object.entries(this.#current)) {
                if (this.#app.data.getItem(`${path}.${key}`) !== value) this.#app.data.setItem(`${path}.${key}`, value);
            }
        } finally { this.#projecting = false; }
        for (const frame of this.#frames()) this.#post(frame.contentWindow, {type:THEME_SET, ...this.#current});
    }
    #storage = event => {
        if (!event.key || ![...this.#indexes].some(index => index.key === event.key)) return;
        const value = this.#read(event.key);
        if (value) { this.#ownProfiles(); this.#apply(value); }
    };
    #read(key) {
        try {
            const value = {...focusDefaults, ...JSON.parse(this.#window.localStorage.getItem(key))};
            // Discard a stale spacing preference independently of the other saved choices.
            if (!valid('density', value.density)) value.density = defaults.density;
            return complete(value) ? value : null;
        } catch (error) { if (error.name !== 'SecurityError' && !(error instanceof SyntaxError)) throw error; return null; }
    }
    #save() {
        try {
            const value = JSON.stringify(this.#current);
            for (const key of new Set([...this.#indexes].map(index => index.key))) {
                this.#window.localStorage.setItem(key, value);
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
        const entry = {path, key};
        this.#indexes.add(entry);
        const initial = {};
        for (const key of keys) {
            const value = this.#app.data.getItem(`${path}.${key}`);
            initial[key] = valid(key, value) ? value : this.#default(key);
            if (key === 'theme' && value == null && THEMES.has(this.#original)) initial.theme = this.#original;
        }
        const saved = this.#framed ? null : this.#read(key);
        if (saved) this.#ownProfiles();
        this.#apply(saved ?? this.#current ?? initial);
        const registrations = keys.map(key => this.#app.src.binding.router.register({
            path:`${path}.${key}`, recipient:{receive:() => {
                if (!this.#projecting) this.#change(key, this.#app.data.getItem(`${path}.${key}`));
            }},
        }));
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
        this.#style?.remove();
        for (const link of this.#suspended.keys()) this.#restoreLink(link);
        if (this.#current) {
            applyFocusRing(this.#document.documentElement, focusDefaults);
            if (this.#original === null) this.#document.documentElement.removeAttribute('data-theme');
            else this.#document.documentElement.setAttribute('data-theme', this.#original);
        }
        this.#indexes.clear();
    }
}
