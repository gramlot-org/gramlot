import {Bag} from '@genrojs/bag';
import {Page} from './page-base.js';

const FIELD = /^[A-Za-z_][A-Za-z0-9_]*$/;
const AUX = /^(?:@[A-Za-z_][A-Za-z0-9_]*\.)*[A-Za-z_][A-Za-z0-9_]*$/;
const TABLE = /^[A-Za-z_][A-Za-z0-9_]*(?:\.[A-Za-z_][A-Za-z0-9_]*)*$/;
const ORDER = /^-?[A-Za-z_][A-Za-z0-9_]*$/;

function names(value, pattern = FIELD) {
    if (value === undefined) return [];
    if (typeof value !== 'string') throw new TypeError('Expected comma-separated names');
    const fields = value.split(',').map(name => name.trim());
    if (!fields.every(name => pattern.test(name))) throw new Error('Invalid selector field');
    return fields;
}

function conditions(expression, params, used) {
    if (typeof expression !== 'string') throw new TypeError('Expected a selector condition');
    return expression.trim().split(/\s+AND\s+/i).map(item => {
        const match = /^\$([A-Za-z_][A-Za-z0-9_]*)\s*=\s*:([A-Za-z_][A-Za-z0-9_]*)$/.exec(item);
        if (!match || !Object.hasOwn(params, match[2])) {
            throw new Error('Expected a $column=:parameter condition with a bound value');
        }
        used.add(match[2]);
        return [match[1], 'exact', params[match[2]]];
    });
}

/** Portable database page. The application authorizes access to its model tables. */
export class DbPage extends Page {
    static requires = {db:['base.pkey','base.caption_field','base.query']};

    // Only the application registers authorized record endpoints.
    async _getRecord({table,pkey,columns}) {
        const db = this.db;
        const query = await db.query(table,columns,[[await db.pkey(table),'exact',pkey]],[],1);
        const rows = await query.fetch();
        if (!rows.length) throw new Error('Record not found');
        return new Bag(rows[0]);
    }

    async _saveRecord({table,pkey,data}) {
        if (!(data instanceof Bag)) throw new TypeError('Expected a record Bag');
        const entries = new Map();
        for (const node of data.getNodes()) {
            const value = node.staticValue;
            if (entries.has(node.label) || value instanceof Bag || Array.isArray(value) || value?.constructor === Object) {
                throw new TypeError('Expected a flat record with unique fields');
            }
            entries.set(node.label,value);
        }
        return {pkey:await this.db.saveRecord(table,pkey,Object.fromEntries(entries))};
    }

    async _deleteRecord({table,pkey}) {
        return {deleted:await this.db.deleteRecord(table,pkey)};
    }

    async _deleteSelection({table,pkeys}) {
        return {deleted:await this.db.deleteSelection(table,pkeys)};
    }

    async dbSelect({table, select_qs, select_id, columns, hiddenColumns, auxColumns, order_by,
        limit = 10, caption_field, ignoreCase = true, condition, weakCondition = false, ...params}) {
        if ((select_qs === undefined) === (select_id === undefined)) throw new Error('Supply exactly one of select_qs or select_id');
        if (typeof table !== 'string' || !TABLE.test(table)) throw new Error('Expected a model table');
        if (limit !== null && (!Number.isSafeInteger(limit) || limit < 1)) throw new Error('Expected a positive limit or null');
        if (typeof ignoreCase !== 'boolean' || !['boolean','string'].includes(typeof weakCondition)) {
            throw new TypeError('Invalid selector options');
        }
        if (select_id === undefined) {
            if (typeof select_qs !== 'string') throw new TypeError('Expected text for select_qs');
        } else if (!(typeof select_id === 'string' && select_id || Number.isSafeInteger(select_id))) {
            throw new TypeError('Expected a nonempty string or safe integer for select_id');
        }
        if (Object.keys(params).some(name => name.startsWith('select_') || name.startsWith('_') || name === 'where')) {
            throw new Error('Invalid selector parameter');
        }
        const used = new Set();
        let hard = condition === undefined ? [] : conditions(condition, params, used), soft = [];
        if (weakCondition === true) [hard,soft] = [[],hard];
        else if (typeof weakCondition === 'string') soft = conditions(weakCondition, params, used);
        if (used.size !== Object.keys(params).length) throw new Error('Unexpected selector parameters');

        const db = this.db;
        const identifier = await db.pkey(table);
        const caption = caption_field === undefined ? await db.captionField(table) : caption_field;
        if (typeof caption !== 'string' || !FIELD.test(caption)) throw new Error('Expected a caption field');
        const visible = [...new Set([caption, ...names(columns), ...names(auxColumns, AUX)])];
        const projection = [...new Set([identifier, ...visible, ...names(hiddenColumns)])];
        const ordering = order_by === undefined ? [...new Set([caption,identifier])] : names(order_by, ORDER);
        const result = {identifier, caption};
        const fetch = async (filters, count) => {
            const query = await db.query(table, projection, filters, ordering, count);
            if (auxColumns !== undefined) {
                // A hidden field may already be resolved by a preceding visible projection.
                const descriptors = query.columns;
                const positions = new Map(projection.map((field, i) => [field, i]));
                const display = visible.map(field => descriptors[positions.get(field)]);
                result.columns = display.map(column => column.name);
                result.headers = display.map((column, i) => column.name_short ?? column.name_long
                    ?? (column.source ?? visible[i]).split('.').at(-1));
            }
            return query.fetch();
        };
        if (select_id !== undefined) {
            const identity = [[identifier, 'exact', select_id]];
            result.rows = await fetch([...identity,...hard], 1);
            if (!result.rows.length && hard.length) {
                result.rows = await fetch(identity, 1);
                if (result.rows.length) result.errors = 'Current value does not fit condition.';
            }
        } else {
            const search = async filters => {
                if (!select_qs) return fetch(filters, limit);
                for (const operator of ['startswith','contains']) {
                    const op = ignoreCase ? 'i' + operator : operator;
                    const rows = await fetch([...filters,[caption,op,select_qs]], limit);
                    if (rows.length) return rows;
                }
                return [];
            };
            result.rows = await search([...hard,...soft]);
            if (!result.rows.length && soft.length) result.rows = await search(hard);
        }
        return result;
    }
}

DbPage.registerEndpoint('dbSelect');
