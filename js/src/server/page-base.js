import {withPageServices} from './page-services.js';
import {IconRegistry} from '../icons.js';
import {MetaformatRegistry} from '../boolean-format.js';
/* @ts-self-types="./page.d.ts" */
/**
 * Server-side page base class, the `Exposed` base of the classes reached by a method path, and the
 * `registerSource` and `registerEndpoint` markers.
 *
 * @module
 */
import {GramlotBuilder, formSlot, gridSlot} from '../builder/gramlot-builder.js';
import {NAME_SYNTAX} from '../builder/name-syntax.js';

/** The marker of a Source method and of an endpoint: `{auth}` on the method, as the Python
 * `__gramlot_source__` and `__gramlot_endpoint__` attributes. */
export const SOURCE_METHOD = Symbol('gramlot.source');
export const ENDPOINT_METHOD = Symbol('gramlot.endpoint');
export const UPLOAD_METHOD = Symbol('gramlot.upload');
const MARKERS = new Map([[SOURCE_METHOD, 'registerSource'], [ENDPOINT_METHOD, 'registerEndpoint'], [UPLOAD_METHOD, 'registerUpload']]);

// The name of a declared method, one segment of NAME_SYNTAX: an ASCII letter, then ASCII letters, digits and `_`.
const DECLARED_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;

function declaredMethod(page, name, marker) {
    if (typeof name !== 'string' || !DECLARED_NAME.test(name)) return null;
    for (let proto = Object.getPrototypeOf(page); proto; proto = Object.getPrototypeOf(proto)) {
        const descriptor = Object.getOwnPropertyDescriptor(proto, name);
        if (descriptor) return descriptor.value?.[marker] ? descriptor.value : null;
    }
    return null;
}

export function sourceMethod(page, name) {
    return declaredMethod(page, name, SOURCE_METHOD);
}

export function endpointMethod(page, name) {
    return declaredMethod(page, name, ENDPOINT_METHOD);
}

export function uploadMethod(page, name) {
    return declaredMethod(page, name, UPLOAD_METHOD);
}

/**
 * The method a request names, `{instance, method}`, or null; `method` runs with `this` = `instance`.
 * `name` is a method of `page` or a path `a.b.c.method` (NAME_SYNTAX) read from `page`: every segment
 * is a public attribute (a getter runs) whose value is an `Exposed` instance, and the last one is a
 * method declared with `marker` on the class of the object before it. Any other name, an inherited
 * member such as `constructor` included, gives null.
 */
export function resolveDeclared(page, name, marker) {
    if (!NAME_SYNTAX.matches(name)) return null;
    const segments = name.split('.');
    const methodName = segments.pop();
    let instance = page;
    for (const segment of segments) {
        instance = instance[segment];
        if (!(instance instanceof Exposed)) return null;
    }
    const method = declaredMethod(instance, methodName, marker);
    return method ? {instance, method} : null;
}

function declare(PageClass, methodName, marker, auth) {
    const register = MARKERS.get(marker);
    if (methodName === 'main') throw new TypeError(`${register} cannot declare main`);
    const method = Object.getOwnPropertyDescriptor(PageClass.prototype, methodName)?.value;
    if (typeof method !== 'function') {
        throw new TypeError(`${register} requires an own method of ${PageClass.name}: ${String(methodName)}`);
    }
    if (method[marker]) {
        throw new TypeError(`${marker === SOURCE_METHOD ? 'Source method' : marker === ENDPOINT_METHOD ? 'Endpoint' : 'Upload operation'} already registered: ${methodName}`);
    }
    if (PageClass.prototype instanceof Page) {
        // A marked method cannot use the name of a member of a base class: the method would replace
        // it (as Python ``Page.__init_subclass__``). A marked method of a base class can be replaced.
        // The instance fields of Page (``application``) are members too; static attributes are not.
        for (let proto = Object.getPrototypeOf(PageClass.prototype); proto; proto = Object.getPrototypeOf(proto)) {
            const inherited = Object.getOwnPropertyDescriptor(proto, methodName);
            if (!inherited) continue;
            if (![SOURCE_METHOD, ENDPOINT_METHOD, UPLOAD_METHOD].some(existing => inherited.value?.[existing])) {
                throw new TypeError(`${register} ${methodName} uses the name of an attribute of ${proto.constructor.name}`);
            }
            break;
        }
        if (Object.hasOwn(new Page(), methodName)) {
            throw new TypeError(`${register} ${methodName} uses the name of an attribute of Page`);
        }
    }
    if ([SOURCE_METHOD, ENDPOINT_METHOD, UPLOAD_METHOD].some(existing => method[existing])) {
        const message = marker !== UPLOAD_METHOD && !method[UPLOAD_METHOD]
            ? `${methodName} is declared both as Source method and endpoint`
            : `${methodName} has conflicting declarations`;
        throw new TypeError(message);
    }
    method[marker] = {auth};
}

/**
 * The base of every class whose methods a request names: `Page` and the classes of the objects reached
 * from the page by a method path (`orders.list`). It holds only the markers `registerSource` and
 * `registerEndpoint`; the Python classes need no base, because `@source` and `@endpoint` are functions.
 */
export class Exposed {
    /**
     * Mark the own method `methodName` of this class as a remote Source method,
     * equivalent to Python `@source`; call it after the class.
     *
     * A declared fragment is requested from code with `gramlot.src.remoteSource` (GC-230 §035);
     * the `remote` attribute requests it declaratively (GC-095 §105).
     */
    static registerSource(methodName, {auth = null} = {}) {
        declare(this, methodName, SOURCE_METHOD, auth);
    }

    /** Mark the own method `methodName` of this class as an endpoint called with
     * `contentType: 'data'`, equivalent to Python `@endpoint`; call it after the class. */
    static registerEndpoint(methodName, {auth = null} = {}) {
        declare(this, methodName, ENDPOINT_METHOD, auth);
    }

    /** Mark an application operation for upload preparation. */
    static registerUpload(methodName, {auth = null} = {}) {
        declare(this, methodName, UPLOAD_METHOD, auth);
    }
}

/** Server-side page base; unrelated to browser view components. */
export class Page extends withPageServices(Exposed) {
    static requires = {};
    /** Open an exclusive two-way Bag binding for this invocation. */
    async pageStore(callback, {pageId, path} = {}) {
        if (!this._pageStoreAccess) throw new Error('Page store access requires a registered page');
        return this._pageStoreAccess(pageId, path, callback);
    }

    _icons = new IconRegistry();
    addIcon(name, asset) { this._icons.add(name, asset); }
    _metaformats = new MetaformatRegistry();
    /** Register a page-local boolean metaformat, read as `#name` in a format (#221). */
    addMetaformat(name, format) { this._metaformats.add(name, format); }

    canSaveSiteIcons() { return this._canSaveSiteIcons(); }
    async saveSiteIcons({selection}) {
        if (!this._siteIconSettings) throw new Error('Site icon settings are disabled');
        await this._siteIconSettings.saveSelection(selection);
        return null;
    }
    async saveThemeIconPreset({theme, preset}) {
        if (!this._siteIconSettings) throw new Error('Site icon settings are disabled');
        await this._siteIconSettings.savePreset(theme, preset);
        return null;
    }

    static gramlots = [];
    static title = 'Gramlot';
    static locale = null;
    static timeZone = null;
    static installable = false;
    static appIcon = null;

    /** The application that serves the page. The server sets it before it calls a method of the page. */
    application = null;

    /** Default server rule for main and Source/endpoint methods without an explicit rule. */
    pageAuthTags() { return null; }

    /** Default root manifest. appIcon is a 512px square PNG below the app root. */
    manifest({baseUrl = './'} = {}) {
        const {title, appIcon} = this.constructor;
        if (typeof appIcon !== 'string' || !appIcon) throw new TypeError('An installable Page needs appIcon');
        return {id: baseUrl, name: title, short_name: title, start_url: baseUrl,
            scope: baseUrl, display: 'standalone',
            icons: [{src: baseUrl + appIcon.replace(/^\/+/, ''), sizes: '512x512', type: 'image/png'}]};
    }

    static css = [];
    /** The theme of the page: null takes the base theme of the server (GramlotServer cssTheme), a theme name
     * replaces it, false loads no theme. `css` is the CSS added after the theme. */
    static css_theme = null;
    static css_requires = '';
    static js_requires = '';
    // The JavaScript file that a page loads without a declaration, when the file exists beside the page
    // file. `{page}` is the name of the page file without its extension; `''` loads no such file.
    // The Python `Page` says `{page}`: `foo.js` beside `foo.py`. A JavaScript page is the file `foo.js`
    // itself, so the JavaScript `Page` says `{page}_aux`: `foo_aux.js`.
    static js_auto_requires = '{page}_aux';
    static sourceBuilder = GramlotBuilder;

    slot_searchOn(bar, options) { gridSlot(bar, 'searchOn', options); }
    slot_picker(bar, options) { gridSlot(bar, 'picker', options); }
    slot_addrow(bar, options) { gridSlot(bar, 'addrow', options); }
    slot_duprow(bar, options) { gridSlot(bar, 'duprow', options); }
    slot_delrow(bar, options) { gridSlot(bar, 'delrow', options); }
    slot_export(bar, options) { gridSlot(bar, 'export', options); }
    slot_printRows(bar, options) { gridSlot(bar, 'printRows', options); }
    slot_advancedTools(bar, options) { gridSlot(bar, 'advancedTools', options); }
    slot_configuratorPalette(bar, options) { gridSlot(bar, 'configuratorPalette', options); }
    slot_configurable(bar, options) { gridSlot(bar, 'configurable', options); }
    slot_saveChangedRows(bar, options) { gridSlot(bar, 'saveChangedRows', options); }
    slot_gridsemaphore(bar, options) { gridSlot(bar, 'gridsemaphore', options); }
    slot_chart(bar, options) { gridSlot(bar, 'chart', options); }
    slot_navigation(bar) { formSlot(bar, 'navigation'); }
    slot_first(bar) { formSlot(bar, 'first'); }
    slot_prev(bar) { formSlot(bar, 'prev'); }
    slot_next(bar) { formSlot(bar, 'next'); }
    slot_last(bar) { formSlot(bar, 'last'); }
    slot_dismiss(bar) { formSlot(bar, 'dismiss'); }
    slot_formcommands(bar) { formSlot(bar, 'formcommands'); }
    slot_delete(bar) { formSlot(bar, 'delete'); }
    slot_add(bar) { formSlot(bar, 'add'); }
    slot_revert(bar) { formSlot(bar, 'revert'); }
    slot_discard(bar) { formSlot(bar, 'discard'); }
    slot_save(bar) { formSlot(bar, 'save'); }
    slot_locker(bar) { formSlot(bar, 'locker'); }
    slot_semaphore(bar) { formSlot(bar, 'semaphore'); }
    slot_stackButtons(bar, {stackNode, ...options} = {}) {
        if (stackNode != null) options.stack = stackNode;
        return bar.menuline({group:true}).stackButtons(options);
    }
    slot_parentStackButtons(bar, options = {}) {
        let stack = bar.parentNode;
        while (stack && stack.nodeTag !== 'stackContainer') stack = stack.parentNode;
        if (!stack) throw new TypeError('parentStackButtons requires an ancestor stackContainer');
        return bar.menuline({group:true}).stackButtons({...options, stack});
    }
    slot_languageSelector(bar, options) { return bar.languageSelector(options); }

    main(root) {
        throw new Error('Page.main(root) must be implemented');
    }
}

Page.registerEndpoint('canSaveSiteIcons');
Page.registerEndpoint('saveSiteIcons', {auth:'admin'});
Page.registerEndpoint('saveThemeIconPreset', {auth:'admin'});
