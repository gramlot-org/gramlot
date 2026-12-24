/** Changes of a resident Grid, reconstructed from its editing session. */
import {Bag} from '@genrojs/bag';
import {fromTytx, toTytx} from '@genrojs/tytx';

const copy = value => fromTytx(toTytx(value));

function addresses(grid, session) {
    const path = grid.absDatapath(grid.getAttr('storepath'));
    const relative = path === session.path ? '' : path.slice(session.path.length + 1);
    return {path, relative};
}

function fields(node, mode, session, path) {
    const values = new Map();
    if (mode === 'values') {
        for (const field of node.staticValue.getNodes()) {
            if (!session.isDerived(path + '.' + field.label)) values.set(field.label, field.staticValue);
        }
    } else {
        for (const [key, value] of Object.entries(session.ownAttributes(node, path))) {
            if (key !== '_pkey') values.set(key, value);
        }
    }
    return values;
}

/** Never use the filtered or virtualized view as the set of rows to save. */
export function gridChangeset(grid) {
    const session = grid.formState;
    if (grid.nodeTag !== 'grid' || !session || grid.getAttr('windowInfo')) throw new TypeError('Expected an editable resident Grid');
    const {path, relative} = addresses(grid,session);
    const baseline = session.registers.getItem('baseline');
    const before = relative ? baseline.getItem(relative) : baseline;
    const rows = grid.data.getItem(path);
    const mode = grid.getAttr('rowMode');
    const groups = new Map();
    const prefix = relative ? relative + '.' : '';
    const changed = new Set();
    for (const entry of session.registers.getItem('changes').getNodes()) {
        const key = entry.staticValue.getItem('path');
        if (key === relative || relative.startsWith(key + '.')) {
            for (const label of before?.keys() ?? []) changed.add(label);
            for (const label of rows.keys()) changed.add(label);
        } else if (key.startsWith(prefix)) changed.add(key.slice(prefix.length).split(/[.?]/,1)[0]);
    }
    for (const label of changed) {
        const original = before?.getNode(label), current = rows.getNode(label);
        if (!original && !current) continue;
        const kind = !current ? 'deleted' : original ? 'updated' : 'inserted';
        const record = current ? new Bag() : null;
        if (current) {
            const previous = original ? fields(original,mode,session,prefix + label) : new Map();
            const next = fields(current,mode,session,prefix + label);
            for (const field of new Set([...next.keys(),...previous.keys()])) {
                const value = next.get(field) ?? null;
                if (original && next.has(field) === previous.has(field) && toTytx(value) === toTytx(previous.get(field))) continue;
                record.setItem(field, copy(value), original ? {_loadedValue:copy(previous.get(field) ?? null)} : {});
            }
            if (original && !record.length) continue;
        }
        if (!groups.has(kind)) groups.set(kind, new Bag());
        groups.get(kind).setItem(label, record, {rowId:label, _pkey:original ? original.getAttr('_pkey') ?? label : null});
    }
    const result = new Bag();
    for (const [kind, records] of groups) result.setItem(kind, records);
    return copy(result);
}

/** One request per session. A containing Form owns its entire record. */
export async function saveGridRows(grid) {
    const session = grid.formState;
    if (grid.nodeTag !== 'grid' || !session || session.disposed || grid.getAttr('windowInfo')) {
        throw new TypeError('Expected an editable resident Grid');
    }
    const method = grid.getAttr('saveMethod');
    const owner = session.node;
    if (owner._internal.formStore) {
        if (method) throw new TypeError('Configure saveMethod on the containing Form store');
        return owner._internal.formStore.save();
    }
    if (!method) throw new TypeError('An independent Grid save requires saveMethod');
    if (owner !== grid && !(owner.nodeTag === 'framePane' && owner.value.getNode('center.grid') === grid &&
        owner.value.getNode('top.bar.semaphore'))) throw new TypeError('Save the containing Form instead');
    if (session.savingRows) return false;
    session.savingRows = true;
    try {
        if (!await session.validate() || session.disposed) return false;
        const changeset = gridChangeset(grid);
        if (!changeset.length) return false;
        const {path, relative} = addresses(grid,session);
        const snapshot = copy(grid.data.getItem(path));
        const baseline = session.registers.getItem('baseline');
        const result = await session.runtime.gramlot.rpc.call('data',method,{changeset});
        if (session.disposed || session.registers.getItem('baseline') !== baseline ||
            addresses(grid,session).path !== path) return false;
        return acknowledgeRows(session,relative,snapshot,changeset,result);
    } finally {
        session.savingRows = false;
    }
}

/** Apply only acknowledged rows to the old baseline. Never overwrite newer working values. */
function acknowledgeRows(session,relative,snapshot,changeset,result) {
    const inserted = changeset.getItem('inserted');
    const keys = result instanceof Bag && result.getItem('insertedRecords');
    const conflicts = result instanceof Bag && result.getItem('wrongUpdates');
    if (!(keys instanceof Bag) || !(conflicts instanceof Bag)) throw new TypeError('Expected insertedRecords and wrongUpdates Bags');
    const assigned = new Map();
    for (const row of inserted?.getNodes() ?? []) {
        const key = keys.getItem(row.label);
        if (!((typeof key === 'string' && key.length) || Number.isSafeInteger(key))) {
            throw new TypeError('Missing or invalid inserted record key');
        }
        assigned.set(row.label,key);
    }
    const updates = changeset.getItem('updated');
    const known = new Set((updates?.getNodes() ?? []).map(row=>String(row.getAttr('_pkey'))));
    const failed = new Set(conflicts.keys());
    if (keys.length !== assigned.size || [...failed].some(key=>!known.has(key))) {
        throw new TypeError('Unexpected row in Grid save response');
    }
    const baseline = copy(session.registers.getItem('baseline'));
    const accepted = relative ? baseline.getItem(relative) : baseline;
    const working = relative ? session.data.getItem(relative) : session.data;
    for (const group of changeset.getNodes()) {
        for (const row of group.staticValue.getNodes()) {
            const id = row.label;
            if (group.label === 'updated' && failed.has(String(row.getAttr('_pkey')))) continue;
            if (group.label === 'deleted') {
                accepted.popNode(id);
                continue;
            }
            const saved = snapshot.getNode(id);
            if (assigned.has(id)) saved.setAttr({_pkey:assigned.get(id)});
            accepted.setItem(id, copy(saved.staticValue), {...saved.attr});
        }
    }
    for (const [label,key] of assigned) working.getNode(label)?.setAttr({_pkey:key});
    session.acknowledge(baseline);
    if (failed.size) session.runtime.gramlot.toast('Conflicting rows remain unsaved. Review your changes.');
    return failed.size === 0;
}
