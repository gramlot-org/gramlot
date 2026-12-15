import type {PageApplication, PageDb, PageStorage} from './page.js';
import type {Bag} from '@genrojs/bag';
import type {GramlotBuilder} from '../builder/gramlot-builder.js';

export class PageStore {
    readonly builder: GramlotBuilder;
    readonly data: Bag;
    readonly closed: boolean;
    /** Trusted host identity of the WebSocket that serves this store, or null. */
    readonly requestIdentity: unknown;
    /** The application that serves the page, as `Page.application`, or null. */
    readonly application: PageApplication | null;
    readonly storage: PageStorage;
    readonly db: PageDb;
    readonly asyncDb: PageDb;
    getDb(name: string): PageDb;
    getAsyncDb(name: string): PageDb;
    main(root: GramlotBuilder['root']): void;
    start(): void;
    close(): void;
    runSync<T>(fn: (...args: any[]) => T, ...args: unknown[]): Promise<Awaited<T>>;
    sourceBuilder(): GramlotBuilder;
    sharedStore<T extends PageStore>(key: string[], factory: () => T): T;
    bindPath(path: string, target: PageStore, targetPath: string, options: {authorize: () => boolean; writable?: boolean}): string | Promise<string>;
    isPathBound(path: string): boolean;
    unbindPath(path: string): void | Promise<void>;
    unbindPaths(): void;
    subscribe(binderId: string, path: string, send: (wire: string) => void): void | Promise<void>;
    unsubscribe(binderId: string): void | Promise<void>;
    change(binderId: string, message: {path: string; evt: string; value?: unknown; attr?: Record<string, unknown>; index?: number | null; fired?: boolean}): void | Promise<void>;
    publish(topic: string, payload?: Record<string, unknown>, options?: {metadata?: Record<string, unknown>; pageId?: string}): void | Promise<void>;
}
