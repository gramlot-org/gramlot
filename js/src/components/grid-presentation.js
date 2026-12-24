import {Bag} from '@genrojs/bag';
import {rangeCondition} from './grid-formulas.js';

export const textStyles=['color','background','font_size','font_style','font_weight','font_variant','font_family'];
export const cellStyles=['width',...textStyles];
export const headerStyles=['border',...textStyles];
export const setStyles=[...headerStyles,...cellStyles.map(key=>'cells_'+key)];
export const ruleKeys=['code','condition',...textStyles,'bold','italic'];
const rangeProperties=[...textStyles,'width'];

// Split on a declared name, not on underscores in either the name or the property.
export function declaredRanges(attrs) {
    const keys=Object.keys(attrs).filter(k=>k.startsWith('range_'));
    if (!keys.length) return null;
    const rules=new Bag(), pending=new Set(keys);
    for (const key of keys) {
        const name=key.slice('range_'.length);
        if (name.includes('_') && !name.endsWith('_condition')) continue;
        const code=name.replace(/_condition$/,'');
        if (rules.getNode(code)) throw new TypeError('Duplicate range: '+code);
        rules.setItem(code,new Bag({code,condition:attrs[key]}));
        pending.delete(key);
    }
    for (const key of pending) {
        const prop=rangeProperties.find(k=>key.endsWith('_'+k));
        const rule=prop && rules.getItem(key.slice('range_'.length,-prop.length-1));
        if (!rule) throw new TypeError('Unknown grid range attribute: '+key);
        if (prop!=='width') rule.setItem(prop,attrs[key]);
    }
    return rules;
}

// The palette writes ordered Bags. Source and server cells use the same named declarations.
export function cellRanges(column, ranges) {
    const rules=declaredRanges(column);
    const edited=ranges?.getItem(column.field);
    if (rules && edited) throw new TypeError('Duplicate range definitions for '+column.field);
    return rules ?? edited;
}

// Rules are compiled once per structure. Only identifiers and checked values enter CSS.
export function compileRanges(ranges, columns, fields) {
    const result=[];
    for (const column of columns) {
        const rules=cellRanges(column,ranges);
        if (!rules) continue;
        const names=new Set();
        for (const node of rules.getNodes()) {
            const row=node.staticValue, code=row.getItem('code');
            if (code && (!/^[a-zA-Z0-9_]+$/.test(code) || names.has(code))) throw new TypeError('Use a unique range name.');
            names.add(code);
            const matches=rangeCondition(row.getItem('condition'),fields,column.field);
            const styles=[];
            for (const key of textStyles) {
                const value=row.getItem(key);
                if (!value) continue;
                const valid=key==='color'||key==='background'
                    ? /^(?:#[\da-f]{3,4}|#[\da-f]{6}|#[\da-f]{8}|[a-z]+|(?:rgb|hsl)a?\([\d.,% /+-]+\))$/i
                    : /^[\w .,%'-]+$/;
                if (typeof value!=='string' || !valid.test(value)) throw new TypeError('Invalid range '+key);
                styles.push(key.replace('_','-')+':'+value);
            }
            if (row.getItem('bold')) styles.push('font-weight:bold');
            if (row.getItem('italic')) styles.push('font-style:italic');
            if (column.hidden) continue;
            const name='range_easy_'+result.length;
            result.push({name,matches,css:'tbody tr.'+name+' td[data-field="'+column.field+'"]{'+styles.join(';')+'}'});
        }
    }
    return result;
}
