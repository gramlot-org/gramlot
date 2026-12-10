import {Bag} from '@genrojs/bag';
import {iconSectors} from '../icons.js';
import baseGroups from '../../themes/gramlot-index/phosphor/base-groups.json' with {type:'json'};

const base = new Set(Object.values(baseGroups).flat());
const optional = new Map([...iconSectors].map(([sector,names]) => [sector,names.filter(name => !base.has(name))]));

function draft(sets, names, assets) {
    const result = new Bag();
    result.setItem('sets',[...sets].sort());
    result.setItem('names',[...names].sort());
    result.setItem('assets',[...assets].sort());
    return result;
}

export function initialIconDraft(registry) {
    const {sets,names,assets} = registry.siteConfiguration();
    return draft(new Set(sets), new Set(names.filter(name => !base.has(name))), Object.keys(assets));
}

function selection(value) {
    const selected = new Set(value.getItem('names'));
    for (const sector of value.getItem('sets')) for (const name of optional.get(sector)) selected.add(name);
    return selected;
}

function membership(value) {
    const selected = selection(value);
    const ids = [...selected];
    for (const [sector, names] of optional) {
        if (names.length && names.every(name => selected.has(name))) ids.push('set:' + sector);
    }
    for (const name of value.getItem('assets')) ids.push('asset:' + name);
    return new Set(ids);
}

// Preserve an explicitly enabled sector until a leaf is removed. Then retain its other members by name.
export function changeIconDraft(value, checked) {
    const previous = membership(value);
    const next = new Set(checked ? checked.split(',') : []);
    const added = [...next].filter(id => !previous.has(id));
    const removed = [...previous].filter(id => !next.has(id));
    if (!added.length && !removed.length) return null;
    const sets = new Set(value.getItem('sets'));
    const names = selection(value);
    const assets = new Set(value.getItem('assets'));
    function removeName(name) {
        names.delete(name);
        for (const sector of sets) if (optional.get(sector).includes(name)) sets.delete(sector);
    }
    function addName(name) { names.add(name); assets.delete(name); }
    for (const id of removed) {
        if (id.startsWith('set:')) {
            for (const name of optional.get(id.slice(4))) removeName(name);
        } else if (id.startsWith('asset:')) assets.delete(id.slice(6));
        else removeName(id);
    }
    for (const id of added) {
        if (id.startsWith('set:')) {
            const sector = id.slice(4);
            sets.add(sector);
            for (const name of optional.get(sector)) addName(name);
        } else if (id.startsWith('asset:')) {
            const name = id.slice(6);
            removeName(name);
            assets.add(name);
        } else addName(id);
    }
    for (const sector of sets) for (const name of optional.get(sector)) names.delete(name);
    return draft(sets,names,assets);
}

export function iconDraftRows(value, registry, directory) {
    const rows = new Bag(), selected = selection(value);
    const sections = {
        base:{background:'var(--catalog-section)'}, sectors:{background:'var(--catalog-section)'},
        custom:{background:'var(--catalog-section)'}
    };
    function drawing(key, path, name) {
        rows.setItem(key,null,{path,member:name,checkState:base.has(name) ? 'fixed' : null,
            regular:directory + name + '.svg',fill:directory + name + '-fill.svg'});
    }
    for (const [section,names] of Object.entries(baseGroups)) {
        const [group] = section.split('>');
        sections['base>'+group] = {background:'var(--catalog-group)'};
        sections['base>'+section] = {background:'var(--catalog-subgroup)'};
        for (const name of names) drawing(name,'base>' + section + '>' + name,name);
    }
    for (const [sector,names] of iconSectors) {
        const path = 'sectors>' + sector;
        sections[path] = {background:'var(--catalog-group)'};
        const members = optional.get(sector);
        const count = members.filter(name => selected.has(name)).length;
        rows.setItem(path,null,{path,member:'set:' + sector,checkState:!members.length ? 'fixed' :
            count && count < members.length ? 'mixed' : null});
        for (const name of names) drawing(path + '>' + name,path + '>' + name,name);
    }
    rows.setItem('custom:',null,{path:'custom',checkState:'hidden'});
    for (const name of selected) drawing('custom>' + name,'custom>' + name,name);
    const artwork = Object.keys(registry.definitions());
    if (artwork.length) sections.assets = {background:'var(--catalog-section)'};
    for (const name of artwork) {
        const member = 'asset:' + name;
        rows.setItem('assets>' + name,null,{path:'assets>' + name,member,original:name});
        if (value.getItem('assets').includes(name)) {
            rows.setItem('custom>' + name,null,{path:'custom>' + name,member,original:name});
        }
    }
    const count = selected.size + value.getItem('assets').length;
    sections.custom.caption = 'custom (' + count + ')';
    const metadata = new Bag(sections);
    return {rows,metadata,checked:[...membership(value)].join(',')};
}

export function iconDraftSelection(value, registry, document) {
    const siteAssets = registry.siteConfiguration().assets;
    const definitions = registry.definitions();
    const assets = Object.fromEntries(value.getItem('assets').map(name => {
        if (Object.hasOwn(siteAssets,name)) return [name,siteAssets[name]];
        const url = new URL(definitions[name],document.baseURI);
        return [name,url.href];
    }));
    return {sets:value.getItem('sets'),names:value.getItem('names'),assets};
}

export function iconDraftText(value, registry, document) {
    return 'site_icons = ' + JSON.stringify(iconDraftSelection(value,registry,document),null,2);
}
