/**
 * A reference server on one pages folder.
 *
 * @module
 */
import {GramlotServer} from './gramlot-server.js';
import type {GramlotServerOptions} from './gramlot-server.js';
import type {Page} from './page.js';
import type {Resources} from './resources.js';

/** The module name of the page file `path` (`gramlot_page_` + 16 hex characters of SHA-256 of the real
 * path without extension), as the Python `page_module_name`. */
export function pageModuleName(path: string): string;

/** Options of `GramlotFileServer`: those of `GramlotServer` and `reload`. */
export interface GramlotFileServerOptions extends GramlotServerOptions {
    /** Discover trusted candidate Page classes without running page methods. */
    iterPageClasses(): AsyncGenerator<typeof Page>;
    /** Import the page module again when it changes; `null` takes the value from `GRAMLOT_DEV`. */
    siteIconDirectory?: string;
    reload?: boolean | null;
}

/** The URL prefix of a required file outside the pages folder. */
export const REQUIRES_URL: string;

/**
 * Minimal reference `GramlotServer` on one pages folder, with APIs shared by Node.js and Bun. Page path
 * `foo`: the file page `foo.js` first, then the folder page `foo/foo.js`. Beside the page file:
 * `foo.css` and the automatic JavaScript file that `Page.js_auto_requires` names (`foo_aux.js`).
 * The files of `css_requires` and `js_requires` are beside the file of the class that declares them.
 */
export class GramlotFileServer extends GramlotServer {
    /** Create a server on `pagesDir`. */
    constructor(pagesDir: string, options?: GramlotFileServerOptions);
    /** The absolute pages folder. */
    get pagesDir(): string;
    /** Whether the page module is imported again when it changes; resolved in the constructor. */
    reload: boolean;
    /** Map `a/b` to `a/b.js`, else `a/b/b.js`, below the real pages folder; or raise `PageNotFound`. */
    locatePage(path: string): Promise<string>;
    /** Import the page module of `path` and return its `Page` export. A class with no own `module_url` gets the URL of the page file. */
    resolvePage(path: string): Promise<typeof Page>;
    /** `Page.css` URLs as written, then the requires of the classes of the page, then its automatic files. */
    resolveResources(path: string, PageClass: typeof Page): Promise<Resources>;
    /** The folder of the file of the class `owner`, from its own `static module_url`, or null. */
    requireFolder(owner: typeof Page): string | null;
    /** The URL of the file `<name><suffix>` beside the file of the class `owner`, which declares `name` in `field`. */
    requireUrl(owner: typeof Page, name: string, suffix: string, field: string): Promise<string>;
    /** The file of the URL path `/gramlot/requires/<class>/<name>.css` or `.js`, or null. */
    requireFile(path: string): Promise<string | null>;
    /** The file of a `.css` or `.js` URL path: the file of a require, or a file below the pages folder; else null. */
    companionFile(path: string): Promise<string | null>;
    /** Root-relative URL of a file below the pages folder; a file that leaves the folder raises. */
    url(filename: string): Promise<string>;
}
