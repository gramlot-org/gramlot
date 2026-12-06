/* @ts-self-types="./gramlot-file-server.d.ts" */
/**
 * A reference server on one pages folder.
 *
 * @module
 */
import {Bag} from '@genrojs/bag';
import {SourceBag} from '@genrojs/builders';
import {fromTytx} from '@genrojs/tytx';
import {readFile, readdir, realpath, stat} from 'node:fs/promises';
import {basename, dirname, extname, join, relative, resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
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

/** Minimal reference GramlotServer on one pages folder, with APIs shared by Node.js and Bun.
 * The Python counterpart is src/gramlot/server/gramlot_file_server.py. Page path foo: the
 * file page foo.js first, then the folder page foo/foo.js; the file wins when both
 * exist. Beside the page file: foo.css (CSS), foo.md (README) and the automatic JavaScript
 * file of the page, which Page.js_auto_requires names: foo_aux.js for Page. The page file
 * foo.js is the page on the server: it does not go to the browser. A JavaScript file is
 * free code: it runs when the page starts and it can add its methods with
 * gramlot.addProxy. A Logic export, when the file has one, fills the logic group null.
 * The _aux suffix is reserved. There are
 * no resource levels: a name in css_requires/js_requires raises
 * InvalidResourceName. Modules are trusted ESM application files. Without reload
 * the runtime module cache applies, keyed by the real path
 * of the page module; with reload the page module is imported again
 * when its modification time changes. reload null takes the value from GRAMLOT_DEV
 * (true for YES and DEBUG, false when unset); an explicit boolean wins. companionFile is the file an
 * adapter serves at the .css and .js URLs of GC-230 §145 (themeFile, the file of the /themes/ URLs, is
 * the one of GramlotServer); the adapter adds the HTTP part (methods, media types, headers).
 */
export class GramlotFileServer extends GramlotServer {
    constructor(pagesDir, {reload = null, ...options} = {}) {
        super(options);
        this._pagesDir = resolve(pagesDir);
        this.reload = reload ?? gramlotDev() !== null;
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

    async resolvePage(path) {
        return (await import(await this._moduleUrl(await this.locatePage(path)))).Page;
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

    /** Read foo_data.tytx beside foo.js. Data files are not public companion URLs. */
    async resolveData(path) {
        const pageFile = await this.locatePage(path);
        const filename = join(dirname(pageFile), `${basename(pageFile, extname(pageFile))}_data.tytx`);
        let real;
        try { real = await realpath(filename); }
        catch (error) { if (error.code === 'ENOENT') return null; throw error; }
        if (!inside(real, await realpath(this.pagesDir))) throw new Error('Data companion leaves the pages folder');
        const data = fromTytx(await readFile(real, 'utf8'));
        if (!(data instanceof Bag) || data instanceof SourceBag) throw new TypeError('Initial page data must be a Data Bag');
        return data;
    }

    /** Page.css URLs as written, then the automatic files of the page: foo.css and the file of
     * Page.js_auto_requires. */
    async resolveResources(path, PageClass) {
        if (parseRequires(PageClass.css_requires).length || parseRequires(PageClass.js_requires).length) {
            throw new InvalidResourceName('requires need a GramlotServer with a resource system');
        }
        const pageFile = await this.locatePage(path);
        const stem = basename(pageFile, extname(pageFile));
        const css = [...PageClass.css], js = [];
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

    /** The file of the URL path `path` (mount prefix removed, percent-decoded) when it ends in .css or
     * .js and its real path is a file below the pages folder: page modules, companions (foo.css,
     * foo_aux.js) and Page.css files placed there; else null. Any other file of the folder is never
     * served (GC-230 §145). */
    async companionFile(path) {
        if (!COMPANION_SUFFIXES.some(suffix => path.endsWith(suffix))) return null;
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
