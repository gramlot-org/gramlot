/* @ts-self-types="./gramlot-file-server.d.ts" */
/**
 * A reference server on one pages folder.
 *
 * @module
 */
import {createHash} from 'node:crypto';
import {realpathSync} from 'node:fs';
import {readdir, readFile, realpath, stat} from 'node:fs/promises';
import {basename, dirname, extname, join, relative, resolve, sep} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {SiteIconSettings} from './site-icon-settings.js';
import {gramlotDev} from './assets.js';
import {fileBelow, inside, realFile} from './files.js';
import {Page, PageStore} from './page.js';
import {GramlotServer, PageNotFound} from './gramlot-server.js';
import {InvalidResourceName, SEGMENT, parseRequires} from './resources.js';

// RFC 3986 unreserved characters stay literal, as with Python urllib.parse.quote(safe='').
const encodeSegment = segment => encodeURIComponent(segment)
    .replace(/[!'()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);

// The URL suffixes of the files below the pages folder that reach the browser (GC-230 §145).
const COMPANION_SUFFIXES = ['.css', '.js'];
/** The URL prefix of a required file outside the pages folder. */
export const REQUIRES_URL = '/gramlot/requires';

/** The module name of the page file `path`, as the Python `page_module_name`: `gramlot_page_` and the
 * first 16 hex characters of the SHA-256 of the real absolute path without its extension (UTF-8, `/`
 * separators). The Python and JavaScript files of one page give the same name, so the `resolver_module`
 * of their resolvers is the same; two pages folders give two names. A page module registers its
 * resolvers under this name: `registerResolver(cls, {module: pageModuleName(fileURLToPath(import.meta.url)), …})`. */
export function pageModuleName(path) {
    const real = realpathSync(resolve(path));
    const stem = real.slice(0, real.length - extname(real).length).split(sep).join('/');
    return 'gramlot_page_' + createHash('sha256').update(stem, 'utf8').digest('hex').slice(0, 16);
}

/** Minimal reference GramlotServer on one pages folder, with APIs shared by Node.js and Bun.
 * The Python counterpart is src/gramlot/server/gramlot_file_server.py. Page path foo: the
 * file page foo.js first, then the folder page foo/foo.js; the file wins when both
 * exist. Beside the page file: foo.css (CSS), foo.md (README) and the automatic JavaScript
 * file of the page, which Page.js_auto_requires names: foo_aux.js for Page. The page file
 * foo.js is the page on the server: it does not go to the browser. A JavaScript file is
 * free code: it runs when the page starts and it can add its methods with
 * gramlot.addProxy. A Logic export, when the file has one, fills the logic group null.
 * The _aux suffix is reserved.
 *
 * css_requires and js_requires declare files. The file of a name is beside the file of the class
 * that declares it. The server writes `module_url` on the page class that it loads; a class in another
 * file says its file with `static module_url = import.meta.url`. The files
 * of the base classes load first; the automatic files of the page load last. A name with no file
 * raises InvalidResourceName. There are no resource levels.
 * Modules are trusted ESM application files. Without reload
 * the runtime module cache applies, keyed by the real path
 * of the page module; with reload the page module is imported again
 * when its modification time changes. reload null takes the value from GRAMLOT_DEV
 * (true for YES and DEBUG, false when unset); an explicit boolean wins. companionFile is the file an
 * adapter serves at the .css and .js URLs of GC-230 §145 (themeFile, the file of the /themes/ URLs, is
 * the one of GramlotServer); the adapter adds the HTTP part (methods, media types, headers).
 */
export class GramlotFileServer extends GramlotServer {
    constructor(pagesDir, {reload = null, siteIconDirectory, ...options} = {}) {
        super(options);
        if (siteIconDirectory != null) this._siteIconSettings = new SiteIconSettings(siteIconDirectory);
        this._pagesDir = resolve(pagesDir);
        this.reload = reload ?? gramlotDev() !== null;
        // The classes that declare a required file outside the pages folder, by class name. Python
        // `require_file` finds the class in `sys.modules` from the module name in the URL.
        this._requireOwners = new Map();
    }

    get pagesDir() { return this._pagesDir; }

    /** The import URL of a page module from its real path, so a symlinked page runs once;
     * with reload it carries the modification time. */
    async _moduleUrl(pageFile) {
        const real = await realpath(pageFile);
        const url = pathToFileURL(real).href;
        return this.reload ? `${url}?v=${(await stat(real)).mtimeMs}` : url;
    }

    /** Map a/b to a/b.js, else a/b/b.js, below the real pages folder. */
    async locatePage(path) {
        const trimmed = path.replace(/^\/+|\/+$/g, '');
        const parts = trimmed ? trimmed.split('/') : ['index'];
        if (parts.some(part => !SEGMENT.test(part)) || parts.at(-1).endsWith('_aux')) {
            throw new PageNotFound('Invalid page path');
        }
        let root;
        try {
            root = await realpath(this.pagesDir);
        } catch (error) {
            if (['ENOENT', 'ENOTDIR'].includes(error.code)) throw new PageNotFound('Page not found');
            throw error;
        }
        const name = `${parts.at(-1)}.js`;
        for (const candidate of [join(root, ...parts.slice(0, -1), name), join(root, ...parts, name)]) {
            const real = await realFile(candidate);
            if (real && inside(real, root)) return candidate;
        }
        throw new PageNotFound('Page not found');
    }

    /** The page class of `path`: the `Page` export of the page file. A JavaScript class does not know its file:
     * the server writes the URL of the page file on the class as `module_url`. A class with its own
     * `module_url` keeps it. Python reads the file of the module of the class. */
    async resolvePage(path) {
        const url = await this._moduleUrl(await this.locatePage(path));
        const PageClass = (await import(url)).Page;
        if (typeof PageClass === 'function' && PageClass !== Page && !Object.hasOwn(PageClass, 'module_url')) {
            PageClass.module_url = url;
        }
        return PageClass;
    }

    async resolvePageStore(PageClass, path) {
        const module = await import(await this._moduleUrl(await this.locatePage(path)));
        return Object.hasOwn(module, 'PageStore') ? module.PageStore : PageStore;
    }

    /** Import route-eligible page modules at startup, without calling their methods. */
    async *iterPageClasses() {
        const seenFiles = new Set(), seenClasses = new Set();
        const visit = async function* (directory, prefix = '') {
            const entries = await readdir(directory, {withFileTypes: true});
            for (const entry of entries.sort((a,b)=>a.name.localeCompare(b.name))) {
                if (entry.isSymbolicLink() || entry.name.startsWith('.') || entry.name.startsWith('_')) continue;
                const logical = prefix + entry.name;
                if (entry.isDirectory()) yield* visit(join(directory,entry.name), logical + '/');
                else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.endsWith('_aux.js')) yield logical.slice(0,-3);
            }
        };
        for await (const logical of visit(this.pagesDir)) {
            let file;
            try { file = await this.locatePage(logical); }
            catch (error) { if (error instanceof PageNotFound) continue; throw error; }
            file = await realpath(file);
            if (seenFiles.has(file)) continue;
            seenFiles.add(file);
            const module = await import(await this._moduleUrl(file));
            if (!Object.hasOwn(module,'Page') || module.Page === Page) continue;
            const cls = module.Page;
            if (typeof cls !== 'function' || !(cls.prototype instanceof Page)) throw new TypeError(`Invalid Page export: ${file}`);
            if (!seenClasses.has(cls)) { seenClasses.add(cls); yield cls; }
        }
    }

    /** Page.css URLs as written, then the requires of the classes of the page from the base class to the
     * page class, then the automatic files of the page: foo.css and the file of Page.js_auto_requires. */
    async resolveResources(path, PageClass) {
        const pageFile = await this.locatePage(path);
        const stem = basename(pageFile, extname(pageFile));
        const css = [...PageClass.css], js = [];
        // The classes of the page from the base class to the page class, as `reversed(cls.__mro__)`.
        const owners = [];
        for (let owner = PageClass; typeof owner === 'function' && owner !== Function.prototype;
            owner = Object.getPrototypeOf(owner)) owners.unshift(owner);
        for (const owner of owners) {
            for (const name of parseRequires(Object.hasOwn(owner, 'css_requires') ? owner.css_requires : '')) {
                css.push(await this.requireUrl(owner, name, '.css', 'css_requires'));
            }
            for (const name of parseRequires(Object.hasOwn(owner, 'js_requires') ? owner.js_requires : '')) {
                js.push({url: await this.requireUrl(owner, name, '.js', 'js_requires'), group: name});
            }
        }
        const companionCss = join(dirname(pageFile), `${stem}.css`);
        if (await realFile(companionCss)) css.push(await this.url(companionCss));
        if (typeof PageClass.js_auto_requires !== 'string') {
            throw new InvalidResourceName('Page.js_auto_requires must be a string');
        }
        const automatic = parseRequires(PageClass.js_auto_requires.replaceAll('{page}', stem));
        if (automatic.length > 1) throw new InvalidResourceName('Page.js_auto_requires names one file');
        for (const name of automatic) {
            const companionJs = join(dirname(pageFile), `${name}.js`);
            if (await realFile(companionJs)) js.push({url: await this.url(companionJs), group: null});
        }
        return {css, js};
    }

    // Keep canonical paths for lookup and load order. Only bootstrap URLs change.
    async _bootstrapJs(entries) {
        return Promise.all(entries.map(async entry => {
            const {url} = entry;
            if (!url.startsWith('/') || url.startsWith('//') || /[?#]/.test(url)) return entry;
            const filename = await this.companionFile(decodeURIComponent(url));
            if (filename === null) return entry;
            const version = createHash('sha256').update(await readFile(filename)).digest('hex').slice(0, 16);
            return {...entry, url: `${url}?v=${version}`};
        }));
    }

    /** The folder of the file of the class `owner`, or null. The file is in the own `module_url` of the class:
     * `resolvePage` writes it on a page class; a class in another file has `static module_url = import.meta.url`.
     * Python `require_folder` reads the file of the module of the class. */
    requireFolder(owner) {
        if (!Object.hasOwn(owner, 'module_url') || typeof owner.module_url !== 'string') return null;
        return dirname(fileURLToPath(owner.module_url));
    }

    /** The URL of the file `<name><suffix>` beside the file of the class `owner`, which declares `name` in
     * `field`. A file below the pages folder has its URL there. Any other file has the URL
     * `/gramlot/requires/<name of owner>/<name><suffix>`. */
    async requireUrl(owner, name, suffix, field) {
        const folder = this.requireFolder(owner);
        if (folder === null) {
            throw new InvalidResourceName(`${owner.name}.${field}: the class does not say its file; ` +
                'add "static module_url = import.meta.url"');
        }
        const filename = await realFile(join(folder, ...`${name}${suffix}`.split('/')));
        if (filename === null) {
            throw new InvalidResourceName(`${owner.name}.${field}: no file "${name}${suffix}" ` +
                `beside the module ${owner.module_url}`);
        }
        if (inside(filename, await realpath(this.pagesDir))) return this.url(filename);
        const registered = this._requireOwners.get(owner.name);
        if (registered !== undefined && registered.module_url !== owner.module_url) {
            throw new InvalidResourceName(`${owner.name}.${field}: two classes named ${owner.name} declare requires`);
        }
        this._requireOwners.set(owner.name, owner);
        return `${REQUIRES_URL}/${encodeSegment(owner.name)}/` +
            `${name}${suffix}`.split('/').map(encodeSegment).join('/');
    }

    /** The file of the URL path `/gramlot/requires/<class>/<name>.css` or `.js` (mount prefix removed,
     * percent-decoded), or null. A page of the class was opened and the class declares `name` in
     * `css_requires` or `js_requires`: no other file beside the file of a class is served. */
    async requireFile(path) {
        const [className, ...parts] = path.slice(REQUIRES_URL.length + 1).split('/');
        const resource = parts.join('/');
        const dot = resource.lastIndexOf('.');
        const name = resource.slice(0, Math.max(dot, 0)), extension = resource.slice(dot + 1);
        const field = {css: 'css_requires', js: 'js_requires'}[extension];
        const owner = this._requireOwners.get(className);
        if (owner === undefined || field === undefined || dot < 0) return null;
        if (!parseRequires(Object.hasOwn(owner, field) ? owner[field] : '').includes(name)) return null;
        return realFile(join(this.requireFolder(owner), ...resource.split('/')));
    }

    /** The file of the URL path `path` (mount prefix removed, percent-decoded) when it ends in .css or
     * .js and it is the file of a require (`requireFile`) or its real path is a file below the pages
     * folder: page modules, companions (foo.css, foo_aux.js) and Page.css files placed there; else null.
     * Any other file of the folder is never served (GC-230 §145). */
    async companionFile(path) {
        if (!COMPANION_SUFFIXES.some(suffix => path.endsWith(suffix))) return null;
        if (path.startsWith(REQUIRES_URL + '/')) return this.requireFile(path);
        return fileBelow(this.pagesDir, path);
    }

    /** Root-relative URL of a file below the pages folder, one encoded segment per
     * folder; a file whose real path leaves the folder raises an Error. */
    async url(filename) {
        const root = await realpath(this.pagesDir);
        const parts = relative(root, filename).split(sep);
        if (!inside(await realpath(filename), root)) {
            throw new Error(`Resource leaves the pages folder: ${parts.join('/')}`);
        }
        return '/' + parts.map(encodeSegment).join('/');
    }
}
