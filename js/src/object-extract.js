/* @ts-self-types="./object-extract.d.ts" */
/**
 * The attribute families of legacy `objectExtract` (`gnrlang.js:709`).
 *
 * @module
 */

/**
 * The entries of `obj` named by `keys`, as a new object. `keys` is a prefix followed by `*`
 * (`'tooltip_*'`: every entry whose name starts with `tooltip_`, named without the prefix unless
 * `slice` is false) or a comma-separated list of names (`'width, height'`: the names present in
 * `obj`). The extracted entries leave `obj` unless `pop` is false.
 */
export function objectExtract(obj, keys, {pop = true, slice = true} = {}) {
    const result = {};
    if (keys.endsWith('*')) {
        const prefix = keys.slice(0, -1);
        for (const name of Object.keys(obj)) {
            if (!name.startsWith(prefix)) continue;
            result[slice ? name.slice(prefix.length) : name] = obj[name];
            if (pop) delete obj[name];
        }
        return result;
    }
    for (const name of keys.split(',').map(key => key.trim())) {
        if (!Object.hasOwn(obj, name)) continue;
        result[name] = obj[name];
        if (pop) delete obj[name];
    }
    return result;
}

/** Combine an options dictionary with its flat keywords without resolving bindings. */
export function extractOptions(attrs, name) {
    const flat = objectExtract(attrs, name + '_*');
    if (!Object.keys(flat).length || attrs[name] === false) return;
    if (Object.hasOwn(flat, '')) throw new TypeError(name + ' requires an option name');
    const options = attrs[name];
    if (options != null && typeof options !== 'boolean' &&
        (typeof options !== 'object' || Array.isArray(options))) {
        throw new TypeError(name + ' requires an options dictionary or boolean');
    }
    attrs[name] = {...options, ...flat};
}
