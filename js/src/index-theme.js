import {Bag} from '@genrojs/bag';
import {adjustments, allowed, catalogue, geometry, geometryDefaults, panel, styleSheet} from './application-style.js';
import {prepareStyles} from './page-resources.js';
import {themeDirectory} from './theme.js';
import {applyFocusRing, focusDefaults, validFocus} from './focus-ring.js';
import {stylingDefaults, stylingStyles} from './styling.js';
import {widgetSettings, customWidgetColors, isWidgetColor} from './view/labelbox.js';
import {densityStyle,densityStyles} from './density.js';
import {appearanceStyles, paletteStyles, themeProfiles} from './index-page-styles.js';

export const THEME_READY = 'index:theme-ready';
export const THEME_SET = 'index:theme-set';
const THEME_CHANGE = 'index:theme-change';
const WIDGET_CHANGE = 'index:widget-change';
const widgetFields = [...Object.keys(widgetSettings), ...customWidgetColors];
const validWidget = (field, value) => customWidgetColors.includes(field)
    ? isWidgetColor(value) : Object.hasOwn(widgetSettings, field) && widgetSettings[field].includes(value);
const STYLE_CHANGE = 'index:style-change';
export const THEMES = new Set(['auto', 'light', 'dark']);
export const APPEARANCES = new Set(Object.keys(appearanceStyles));

// Higher values lighten both schemes. Keep the Ant layout and elevated
// surfaces distinct from the main container as the scheme changes.
function backgroundStyles(brightness, tint) {
    const light = 245 + brightness * 2;
    const dark = 20 + brightness * 4;
    // Keep only the chromatic component. Limit it to half the available
    // headroom so achromatic choices stay neutral.
    const channels = [1,3,5].map(i => parseInt(tint.slice(i,i+2),16));
    const middle = (Math.max(...channels) + Math.min(...channels)) / 2;
    const shade = level => {
        const scale = Math.min(level, 255 - level) / 255;
        const rgb = channels.map(channel => Math.round(level + (channel - middle) * scale));
        return `rgb(${rgb.join(' ')})`;
    };
    const pair = (day, night) => `light-dark(${shade(day)}, ${shade(night)})`;
    return `:root {
        --gramlot-color-bg-container: ${pair(light, dark)};
        --gramlot-color-bg-base: ${pair(light, Math.max(0, dark - 10))};
        --gramlot-color-bg-layout: ${pair(light - 10, Math.max(0, dark - 10))};
        --gramlot-color-bg-elevated: ${pair(Math.min(255, light + 5), dark + 11)};
    }`;
}

const defaults = {...geometryDefaults, spacingX:0, spacingY:0, baseTheme:'Standard', labelPosition:'tooltip', fontSize:0, motion:true, themeName:'base', theme:'auto', brightness:0, tint:'#808080', appearance:'base', density:0, palette:'default', ...focusDefaults, ...stylingDefaults};
const keys = Object.keys(defaults);
const generalPreferences = ['theme', 'brightness', 'tint', ...Object.keys(focusDefaults)];
// A phone screen has a short side below this size in CSS pixels. Tablets and computers have a larger one.
export const PHONE_SCREEN_SIDE = 600;
const phoneDefaults = {appearance:'tonal'};
const choices = {labelPosition:new Set(['auto','beside','below','tooltip']),themeName:new Set(Object.keys(themeProfiles)), theme:THEMES, appearance:APPEARANCES, density:new Set(Object.keys(densityStyles).map(Number)),
    palette:new Set(Object.keys(paletteStyles))};
const valid = (key, value) => typeof key === 'string' && (Object.hasOwn(choices, key)
    ? choices[key].has(value)
    : key === 'spacingX' || key === 'spacingY' ? Number.isFinite(value) && Math.abs(value)<=50
    : Object.hasOwn(geometry,key) ? Number.isInteger(value) && value>=geometry[key][0] && value<=geometry[key][1]
    : key === 'baseTheme' ? typeof value === 'string'
    : key === 'motion' ? typeof value === 'boolean'
    : key === 'tint' ? isWidgetColor(value)
    : key === 'fontSize' || key === 'brightness' ? Number.isInteger(value) && Math.abs(value) <= 4
    : key === 'styling.borders' ? Number.isInteger(value) && value >= 0 && value <= 4
    : Object.hasOwn(stylingDefaults, key) ? Number.isInteger(value) && Math.abs(value) <= 4
    : Object.hasOwn(focusDefaults, key) && validFocus(key, value));
// The server serves each static theme by path; query parameters and fragments do not select another file.
const stylesheetUrl = link => link.href.split(/[?#]/, 1)[0];
const complete = values => values && keys.every(key => valid(key, values[key])) &&
    themeProfiles[values.themeName].variants.includes(values.appearance);

/** Document presentation. An index keeps its selection in its Source-scoped Data.
 * Ordinary framed pages receive the same styles and relay them to their owned descendants.
 */
export class PageTheme {
    #app; #document; #window; #origin; #style; #original; #current; #inherited = false;
    #widgetListeners = [];
    #extra = {};
    #themes = catalogue({});
    #saveUser;
    #revision = 0;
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
                ...Object.keys(appearanceStyles).filter(name => name !== 'base').map(name => `appearances/${name}.css`),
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
            const themes = catalogue(message.styleThemes);
            if (!themes.has(message.baseTheme)) return;
            this.#themes = themes;
            this.#extra = message.styleThemes;
            this.#inherited = true;
            this.#ownProfiles();
            if (message.widgets) {
                this.#receiveWidgets(message.widgets);
                if (!this.#widgetListeners.length) {
                    for (const field of widgetFields) {
                        const path = '_gramlot.settings.' + field;
                        this.#widgetListeners.push(this.#app.src.binding.router.register({
                            path, recipient:{receive:() => {
                                const value = this.#app.data.getItem(path);
                                if (!this.#projecting && validWidget(field, value)) {
                                    this.#post(this.#window.parent, {type:WIDGET_CHANGE, field, value});
                                }
                            }},
                        }));
                    }
                }
            }
            this.#apply(message);
            return;
        }
        if (![THEME_READY, THEME_CHANGE, STYLE_CHANGE, WIDGET_CHANGE].includes(message.type)) return;
        if (!this.#frames().some(frame => frame.contentWindow === event.source)) return;
        if (message.type === WIDGET_CHANGE && this.#shareWidgets && validWidget(message.field, message.value)) {
            const path = '_gramlot.settings.' + message.field;
            if (this.#app.data.getItem(path) !== message.value) this.#app.data.setItem(path, message.value);
        }
        if (message.type === THEME_READY && this.#current) this.#post(event.source, this.#snapshot());
        if (message.type === STYLE_CHANGE && this.#current) this.#edit(message.key,message.value);
        if (message.type === THEME_CHANGE && valid(message.key, message.value) && (this.#indexes.size || this.#inherited)) {
            this.#change(message.key, message.value);
        }
    };
    #selection() {
        const theme = this.#themes.get(this.#current.baseTheme);
        const selection = {name:theme.name};
        for (const [key,path] of Object.entries(adjustments)) {
            if (this.#current[path] !== theme.values[path]) selection[key] = this.#current[path];
        }
        for (const key of ['spacingX','spacingY']) if (this.#current[key]) selection[key]=this.#current[key];
        return selection;
    }
    #resolve(selection) {
        const theme = this.#themes.get(selection?.name);
        if (!theme) return null;
        const values = {...defaults, ...theme.values, baseTheme:theme.name};
        for (const [key,value] of Object.entries(selection)) {
            if (key === 'name') continue;
            if (key==='spacingX' || key==='spacingY') {
                if (!valid(key,value)) return null;
                values[key]=value;
                continue;
            }
            if (!allowed(theme,key,value)) return null;
            values[adjustments[key]] = value;
        }
        return values;
    }
    #select(selection) {
        const values = this.#resolve(selection);
        if (!values) throw new TypeError('Invalid style selection');
        for (const key of generalPreferences) values[key] = this.#current[key];
        this.#ownProfiles();
        this.#apply(values);
        this.#save();
    }
    async loginStyle(resolve,save) {
        if (this.#framed || !this.#indexes.size) throw new Error('Style belongs to the mounted root frame');
        this.#saveUser = undefined;
        const revision = ++this.#revision;
        const selection = await resolve(this.#selection());
        if (revision !== this.#revision || !this.#indexes.size) return;
        this.#select(selection);
        this.#saveUser = save;
    }
    #edit(key,value) {
        if (this.#projecting) return;
        const previous = this.#selection();
        if (key === 'name' && previous.name === value) return;
        const selection = key === 'reset' ? {name:previous.name} : key === 'name' ? {name:value}
            : key === 'spacing' ? {...previous,spacingX:value.x,spacingY:value.y} : {...previous,[key]:value};
        if (!this.#resolve(selection)) return;
        if (this.#framed) {
            this.#post(this.#window.parent,{type:STYLE_CHANGE,key,value});
            return;
        }
        this.#revision++;
        this.#select(selection);
        this.#saveUser?.(this.#selection());
    }
    #change(key, value) {
        if (Object.hasOwn(geometry,key) || key === 'spacingX' || key === 'spacingY' || key === 'baseTheme' || key === 'labelPosition' || key === 'fontSize' || key === 'motion') return;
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
        // Project only declared settings. Frame messages also carry protocol fields.
        this.#current = Object.fromEntries(keys.map(key => [key, values[key]]));
        const current = this.#current;
        const loading = prepareStyles(this.#document,current);
        this.ready = loading?.then(() => {
            if (this.#current === current && !this.#app.abort.signal.aborted) this.#paint(current);
        });
        if (!loading) this.#paint(current);
    }
    #paint(values) {
        const {themeName, theme, appearance, palette, density} = values;
        const html = this.#document.documentElement;
        html.removeAttribute('data-gramlot-loading-theme');
        applyFocusRing(html, this.#current);
        if (theme === 'auto') html.removeAttribute('data-theme');
        else html.setAttribute('data-theme', theme);
        this.#app._iconPresets.select(themeName);
        const recipe = this.#themes.get(values.baseTheme);
        this.#app._iconPresets.commands(values.labelPosition,recipe.icons);
        const profile = themeProfiles[themeName];
        const css = [...(profile.css ? [profile.css] : []), appearanceStyles[appearance], paletteStyles[palette], densityStyle(density,values.spacingX,values.spacingY)].join('\n') + stylingStyles(values, html.getAttribute('data-gramlot-theme-root'), this.#document)
            + styleSheet(this.#themes.get(values.baseTheme), values, html.getAttribute('data-gramlot-theme-root'))
            + backgroundStyles(values.brightness, values.tint);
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
                const path=entry.path+'.style.spacing';
                const point=this.#app.data.getItem(path);
                // The pad uses Cartesian coordinates. Spacing grows down the page.
                const y = 0 - values.spacingY;
                if (point?.getItem('x')!==values.spacingX || point.getItem('y')!==y)
                    this.#app.data.setItem(path,new Bag({x:values.spacingX,y}));
                for (const [key,value] of Object.entries(panel(this.#themes,this.#current))) {
                    const path = entry.path + '.style.' + key;
                    if (this.#app.data.getItem(path) !== value) this.#app.data.setItem(path,value);
                }
            }
        } finally { this.#projecting = false; }
        for (const frame of this.#frames()) this.#post(frame.contentWindow, this.#snapshot());
    }
    get #shareWidgets() {
        return this.#widgetListeners.length > 0 || [...this.#indexes].some(entry => entry.shareWidgets);
    }
    #snapshot() {
        const message = {type:THEME_SET, styleThemes:this.#extra, ...this.#current};
        if (this.#shareWidgets) message.widgets = this.#widgets();
        return message;
    }
    #widgets() {
        const values = {};
        for (const field of widgetFields) {
            const value = this.#app.data.getItem('_gramlot.settings.' + field);
            if (validWidget(field, value)) values[field] = value;
        }
        return values;
    }
    #receiveWidgets(saved) {
        this.#projecting = true;
        try {
            for (const field of widgetFields) {
                const path = '_gramlot.settings.' + field;
                if (validWidget(field, saved[field]) && this.#app.data.getItem(path) !== saved[field]) {
                    this.#app.data.setItem(path, saved[field]);
                }
            }
        } finally { this.#projecting = false; }
    }
    #broadcastWidgets() {
        if (!this.#shareWidgets || !this.#current) return;
        for (const frame of this.#frames()) this.#post(frame.contentWindow, this.#snapshot());
    }
    #restoreWidgets(key) {
        try {
            const saved = JSON.parse(this.#window.localStorage.getItem(key));
            if (saved) {
                this.#receiveWidgets(saved);
                this.#broadcastWidgets();
            }
        } catch (error) {
            if (error.name !== 'SecurityError' && !(error instanceof SyntaxError)) throw error;
        }
    }
    #saveWidgets(key) {
        if (this.#projecting) return;
        const values = this.#widgets();
        this.#broadcastWidgets();
        try { this.#window.localStorage.setItem(key, JSON.stringify(values)); }
        catch (error) { if (!['SecurityError','QuotaExceededError'].includes(error.name)) throw error; }
    }
    #storage = event => {
        for (const entry of this.#indexes) if (event.key === entry.key + ':widgets') this.#restoreWidgets(event.key);
        if (!event.key || ![...this.#indexes].some(index => index.key === event.key)) return;
        const value = this.#read(event.key);
        if (value) { this.#ownProfiles(); this.#apply(value); }
    };
    #read(key) {
        try {
            const saved = JSON.parse(this.#window.localStorage.getItem(key));
            const values = this.#resolve(saved?.style);
            if (!values) return null;
            for (const field of generalPreferences) if (valid(field,saved[field])) values[field] = saved[field];
            return values;
        } catch (error) { if (error.name !== 'SecurityError' && !(error instanceof SyntaxError)) throw error; return null; }
    }
    #save() {
        try {
            const saved = {style:this.#selection()};
            for (const field of generalPreferences) saved[field] = this.#current[field];
            for (const {key} of this.#indexes) this.#window.localStorage.setItem(key,JSON.stringify(saved));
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
        const entry = {path,key,shareWidgets:this.#app.data.getItem(path+'.shareWidgets') === true};
        if (!this.#inherited) {
            this.#extra = this.#app.data.getItem(path+'.styleThemes')?.asDict(false,false,true) ?? {};
            this.#themes = catalogue(this.#extra);
        }
        this.#indexes.add(entry);
        const initial = {};
        for (const key of keys) {
            const value = this.#app.data.getItem(`${path}.${key}`);
            initial[key] = valid(key, value) ? value : this.#default(key);
            if (key === 'theme' && value == null && THEMES.has(this.#original)) initial.theme = this.#original;
        }
        if (initial.appearance === 'tonal') initial.baseTheme = 'Soft';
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
        registrations.push(this.#app.src.binding.router.register({
            path:path+'.style.spacing',recipient:{receive:()=>{
                if (this.#projecting) return;
                const point=this.#app.data.getItem(path+'.style.spacing');
                this.#edit('spacing',{x:point.getItem('x'),y:0 - point.getItem('y')});
            }},
        }));
        for (const field of ['name','reset', ...Object.keys(adjustments)]) {
            const target = path+'.style.'+field;
            registrations.push(this.#app.src.binding.router.register({
                path:target, recipient:{receive:() => this.#edit(field,this.#app.data.getItem(target))},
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
        this.#app._iconPresets.commands(null,{});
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
        for (const listener of this.#widgetListeners) listener.close();
        this.#widgetListeners = [];
        this.#indexes.clear();
    }
}
