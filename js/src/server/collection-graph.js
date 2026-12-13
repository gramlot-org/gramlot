/** Resolve named dependencies among prepared records; reject ambiguous identities. */
export function collectionGraph(collections, roots = null) {
    const byName = new Map(), visiting = new Set(), done = new Set(), ordered = [];
    for (const collection of collections) {
        if (typeof collection?.name !== 'string' || !collection.name || !Array.isArray(collection.dependencies)) throw new TypeError('Expected prepared collection descriptors');
        const previous = byName.get(collection.name);
        if (previous && previous !== collection && JSON.stringify(previous) !== JSON.stringify(collection)) throw new Error(`Conflicting collection identity: ${collection.name}`);
        byName.set(collection.name, collection);
    }
    const visit = name => {
        if (done.has(name)) return;
        if (visiting.has(name)) throw new Error(`Collection dependency cycle: ${name}`);
        const collection = byName.get(name);
        if (!collection) throw new Error(`Missing collection dependency: ${name}`);
        visiting.add(name);
        for (const dependency of collection.dependencies) visit(dependency);
        visiting.delete(name); done.add(name); ordered.push(collection);
    };
    for (const name of roots ?? byName.keys()) visit(name);
    return ordered;
}
