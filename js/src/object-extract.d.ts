/**
 * The entries of `obj` named by `keys`: a prefix followed by `*`, or a comma-separated list of names.
 * The extracted entries leave `obj` unless `pop` is false; a prefix is removed from the names unless
 * `slice` is false.
 */
export function objectExtract(obj: Record<string, unknown>, keys: string,
    options?: {pop?: boolean, slice?: boolean}): Record<string, unknown>;
