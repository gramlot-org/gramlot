import {Bag} from '@genrojs/bag';
import {isDecimal} from '@genrojs/tytx';

/** Formatting projection only; collection membership and ordering belong to the store. */
export class GridRows {
    constructor(store, format, subBagCells) {
        this.store = store;
        this.format = format;
        this.subBagCells = subBagCells;
    }
    read(columns, nodes = this.store.getRows()) {
        return nodes.map(node => ({node, cells:columns.map(column => {
            if (column.check) return '';
            const value=this.store.value(node,column.field_getter ?? column.field);
            const editor=this.subBagCells?.get(column.field);
            return editor ? bagSummary(value,editor) : cellText(value,column,this.format);
        })}));
    }
}

function bagSummary(bag,{field,labels}) {
    if (bag==null) return '';
    if (!(bag instanceof Bag)) throw new TypeError('Expected a Bag in '+field);
    return bag.getNodes().filter(n=>n.staticValue!=null && n.staticValue!=='')
        .map(n=>(labels.get(n.label) ?? n.label)+': '+(n.staticValue instanceof Bag ? bagSummary(n.staticValue,{field:n.label,labels:new Map()}) : n.staticValue)).join(' · ');
}

export function cellText(value, column, format) {
    if (value == null) return '';
    const {dtype, format: pattern} = column;
    if (dtype === 'T' && typeof value !== 'string' || dtype === 'B' && typeof value !== 'boolean') throw new TypeError(`grid ${column.field} does not match ${dtype}`);
    if (typeof value === 'string' && pattern === 'icon' && (!dtype || dtype === 'T')) return value;
    // A boolean with a format: a string or a FormattedContent (#221).
    if (typeof value === 'boolean' && pattern != null) return format(value, {dtype: 'B', pattern});
    // A text value with a format: a colour format (#245).
    if (typeof value === 'string' && pattern != null) return format(value, {dtype: 'T', pattern});
    if (typeof value === 'string' || typeof value === 'boolean') {
        if (dtype && !['T', 'B'].includes(dtype) || pattern != null) throw new TypeError(`grid ${column.field} requires a typed numeric or temporal value`);
        return String(value);
    }
    if (value instanceof Date || pattern != null) return format(value, {dtype, pattern: pattern ?? 'short'});
    if (dtype && !['L', 'R', 'N'].includes(dtype)) throw new TypeError(`grid ${column.field} does not match ${dtype}`);
    if (dtype === 'L' && !Number.isInteger(value)) throw new TypeError('grid L requires an integer');
    if (typeof value === 'number' && Number.isFinite(value) || isDecimal(value) && value.isFinite()) return String(value);
    throw new TypeError(`grid ${column.field} requires a scalar value`);
}
