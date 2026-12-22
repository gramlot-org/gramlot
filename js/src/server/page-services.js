/** Service capabilities use the same declaration keys as Python (GC-000 §11.157). */
const DB = [
    ['pkey','caption_field','query','save_record','delete_record','delete_selection'],
    ['table','migration_plan','migrate']
];
const STORAGE = [
    ['add_mount','has_mount','node','exists','read_text','read_bytes','write_text','write_bytes','open','async_open'],
    ['fullpath','path','resolved_path','is_file','is_dir','size','mtime','basename','stem',
        'suffix','parent','dirname','ext','splitext','ext_attributes','md5hash','mimetype',
        'read','write','delete','copy_to','move_to','append','extend','zip','children',
        'child','mkdir','local_path','call','serve','get_metadata','set_metadata','url',
        'internal_url','versions','version_count','compact_versions','fill_from_url','to_base64']
];

function group(keys, enabled) {
    if (enabled === true) enabled = keys;
    for (const key of enabled) {
        if (!keys.includes(key)) throw new TypeError('Unknown capability ' + key);
    }
    return Object.fromEntries(keys.map(key => [key, enabled.includes(key)]));
}

export function dbCapabilities({base = [], extended = []} = {}) {
    return {base:group(DB[0], base), extended:group(DB[1], extended)};
}

export function storageCapabilities({base = [], extended = []} = {}) {
    return {base:group(STORAGE[0], base), extended:group(STORAGE[1], extended)};
}

function unsupported() { throw new Error('Database access unsupported by this host'); }

export class UnsupportedDb {
    capabilities = dbCapabilities();
    pkey() { unsupported(); }
    captionField() { unsupported(); }
    query() { unsupported(); }
    saveRecord() { unsupported(); }
    deleteRecord() { unsupported(); }
    deleteSelection() { unsupported(); }
    table() { unsupported(); }
    migrationPlan() { unsupported(); }
    migrate() { unsupported(); }
}

function noStorage() { throw new Error('Storage unsupported by this host'); }

export class UnsupportedStorage {
    capabilities = storageCapabilities();
    addMount() { noStorage(); }
    hasMount() { noStorage(); }
    node() { noStorage(); }
}

export function withPageServices(Base) {
    return class extends Base {
        get db() { return this.application === null ? new UnsupportedDb() : this.application.db; }
        get asyncDb() { return this.application === null ? new UnsupportedDb() : this.application.asyncDb; }
        getDb(name) {
            if (this.application === null) unsupported();
            return this.application.getDb(name);
        }
        getAsyncDb(name) {
            if (this.application === null) unsupported();
            return this.application.getAsyncDb(name);
        }
        get storage() { return this.application === null ? new UnsupportedStorage() : this.application.storage; }
    };
}

export function supportsPage(server, PageClass) {
    for (let parent = PageClass; parent; parent = Object.getPrototypeOf(parent)) {
        if (!Object.hasOwn(parent, 'requires')) continue;
        for (const [service, paths] of Object.entries(parent.requires)) {
            if (!Array.isArray(paths)) throw new TypeError('Page requirements must be lists');
            if (service === 'server') {
                if (!paths.every(key => server.capabilities.includes(key))) return false;
                continue;
            }
            if (!['db','storage'].includes(service)) throw new TypeError('Unknown service ' + service);
            if (!paths.length) continue;
            const application = server.application;
            if (application === null) return false;
            const available = service === 'db' ? application.dbCapabilities : application.storage.capabilities;
            for (const path of paths) {
                const [section, key, extra] = path.split('.');
                if (key === undefined || extra !== undefined) throw new TypeError('Invalid capability ' + path);
                if (available[section]?.[key] !== true) return false;
            }
        }
    }
    return true;
}
