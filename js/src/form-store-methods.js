/** The RPC Collection names three page endpoints. They are declarations, never Data bindings. */
export function validateStoreMethods(handler, storeType, table, loadMethod, saveMethod, deleteMethod) {
    const methods = [loadMethod, saveMethod, deleteMethod];
    if (handler !== 'rpc') {
        if (methods.some(method => method !== null)) throw new TypeError('RPC methods require an rpc store');
        return;
    }
    if (storeType !== 'Collection' || table !== null) throw new TypeError('An rpc store requires a Collection without table');
    if (!methods.every(method => typeof method === 'string' && /^[A-Za-z_]\w*$/.test(method))) {
        throw new TypeError('An rpc store requires loadMethod, saveMethod and deleteMethod');
    }
}
