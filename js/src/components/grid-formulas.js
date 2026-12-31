import {getDecimalLibrary, isDecimal} from '@genrojs/tytx';

/**
 * Grid row formulas and footer arithmetic (intermediate implementation; the final placement
 * of formulas and totals, data level or grid, is under review).
 *
 * A data formula computes its field for each resident row and writes the result into the row
 * Bag, so every view on the same store sees it. The row index `#` (1-based), the running sum
 * `+=field` and every formula depending on them are view values: each grid computes them on the
 * visible rows of its own view, in view order, and never writes them.
 * Legacy reference: gnr.GridChangeManager.
 */

const SPECIAL_INDEX = '#';
const IDENTIFIER = /[A-Za-z_$][\w$]*/g;

/** The formula definitions of a grid structure, their dependency order, triggers and view fields. */
export function formulaDefinitions(columns) {
    const entries = new Map();
    for (const column of columns) {
        if (column.formula == null) continue;
        const formula = column.formula.trim();
        const special = formula === SPECIAL_INDEX ? {kind:'index', field:null}
            : formula.startsWith('+=') ? {kind:'running', field:formula.slice(2).trim()}
            : formula.startsWith('%=') ? {kind:'percent', field:formula.slice(2).trim()}
            : null;
        if (special && special.kind !== 'index' && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(special.field)) {
            throw new TypeError(`grid formula '${formula}' requires a field`);
        }
        const parameters = new Map();
        for (const [name, raw] of Object.entries(column)) {
            if (name.startsWith('formula_')) parameters.set(name.slice('formula_'.length), raw);
        }
        let typed = null;
        if (!special && column.calculated && ['B','D','T'].includes(column.dtype)) {
            const names = new Map(columns.map(c=>[c.field,c.dtype]));
            for (const name of parameters.keys()) names.set(name,undefined);
            typed = typedFormula(formula,column.dtype,names);
        }
        let arithmetic = null;
        if (!special && !typed) {
            try { arithmetic = parseArithmetic(formula); } catch { /* outside the arithmetic grammar: inline code */ }
        }
        const references = typed ? typed.references : special ? new Set(special.field ? [special.field] : []) : new Set(formula.match(IDENTIFIER) ?? []);
        entries.set(column.field, {field:column.field, formula:column.formula, special, arithmetic, typed,
            parameters, references, calculated:column.calculated === true, column});
    }
    const triggered = new Map();
    for (const entry of entries.values()) {
        for (const dependency of entry.references) {
            if (!triggered.has(dependency)) triggered.set(dependency, new Set());
            triggered.get(dependency).add(entry.field);
        }
    }
    const visiting = new Set(), visited = new Set(), order = [];
    const visit = field => {
        if (visited.has(field)) return;
        if (visiting.has(field)) throw new TypeError(`grid formula dependency cycle at '${field}'`);
        visiting.add(field);
        for (const dependency of entries.get(field).references) if (entries.has(dependency)) visit(dependency);
        visiting.delete(field); visited.add(field); order.push(field);
    };
    for (const field of entries.keys()) visit(field);
    // Dependencies come first in `order`: a formula is a view value when it is `#`/`+=` or depends on one.
    const viewFields = new Set();
    for (const field of order) {
        const entry = entries.get(field);
        if (['index', 'running'].includes(entry.special?.kind) || [...entry.references].some(name => viewFields.has(name))) viewFields.add(field);
    }
    const definitions = new Map([...entries].map(([field, entry]) => [field, Object.freeze({...entry, view:viewFields.has(field)})]));
    return Object.freeze({definitions, triggered, order:Object.freeze(order), viewFields});
}

/** Bounded arithmetic grammar: numbers, names, + - * / % ** and parentheses. */
export function parseArithmetic(code, condition=false, bounded=condition) {
    if (typeof code !== 'string' || (bounded && code.length > 2048)) throw new SyntaxError('Invalid or too long expression');
    const tokens = tokenize(code,condition);
    if (bounded && tokens.length > 256) throw new SyntaxError('Expression too complex');
    let position = 0;
    const peek = () => tokens[position];
    const take = value => {
        if (peek().value !== value) throw new SyntaxError(`expected '${value}' in arithmetic formula`);
        return tokens[position++];
    };
    const precedence = {'||':1,'&&':2,'==':3,'!=':3,'===':3,'!==':3,'<':4,'>':4,'<=':4,'>=':4,
        '+':5,'-':5,'*':6,'/':6,'%':6,'**':7};
    const primary = () => {
        const token = peek();
        if (token.type === 'string') { position++; return token; }
        if (token.type === 'number') { position++; return {kind:'number', value:token.value}; }
        if (token.type === 'name') { position++; return {kind:'name', value:token.value}; }
        if (token.value === '(') { position++; const node = expression(0); take(')'); return node; }
        if (token.value === '!' || token.value === '+' || token.value === '-') { position++; return {kind:'unary', operator:token.value, child:primary()}; }
        throw new SyntaxError(`unexpected '${token.value || 'end'}' in arithmetic formula`);
    };
    const expression = minimum => {
        let left = primary();
        while (precedence[peek().value] >= minimum) {
            const operator = tokens[position++].value;
            const right = expression(precedence[operator] + (operator === '**' ? 0 : 1));
            left = {kind:'binary', operator, left, right};
        }
        return left;
    };
    const tree = expression(0);
    if (peek().type !== 'eof') throw new SyntaxError(`unexpected '${peek().value}' in arithmetic formula`);
    return tree;
}

function tokenize(code,condition) {
    const result = [];
    let offset = 0;
    while (offset < code.length) {
        const rest = code.slice(offset);
        const whitespace = /^\s+/.exec(rest);
        if (whitespace) { offset += whitespace[0].length; continue; }
        if (condition) {
            const op = /^(?:!==|===|==|!=|<=|>=|&&|\|\||[<>!])/.exec(rest);
            if (op) { result.push({type:'operator',value:op[0]}); offset+=op[0].length; continue; }
            const str = /^(?:'[^'\n]*'|"[^"\n]*")/.exec(rest);
            if (str) { result.push({type:'string',value:str[0].slice(1,-1)}); offset+=str[0].length; continue; }
        }
        const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest);
        if (number) { result.push({type:'number', value:number[0]}); offset += number[0].length; continue; }
        const name = /^[A-Za-z_$][\w$]*/.exec(rest);
        if (name) { result.push({type:'name', value:name[0]}); offset += name[0].length; continue; }
        const operator = /^(?:\*\*|[()+\-*/%])/.exec(rest);
        if (operator) { result.push({type:'operator', value:operator[0]}); offset += operator[0].length; continue; }
        throw new SyntaxError(`unsupported arithmetic formula token at ${offset}`);
    }
    result.push({type:'eof', value:''});
    return result;
}

// Conditions share the formula grammar but never enter the inline compiler.
export function rangeCondition(text, fields, field) {
    const evaluate=compileExpression(parseArithmetic(text,true),name=>{
        if (name==='value') name=field;
        if (!fields.has(name)) throw new TypeError('Unknown range field: '+name);
        return name;
    });
    return read=>{
        try { return Boolean(evaluate(read)); }
        catch (error) {
            // Missing or incompatible numeric operands cannot match a row.
            if (error instanceof RangeError || error instanceof TypeError || error.message.startsWith('[DecimalError]')) return false;
            throw error;
        }
    };
}

// User-authored expressions share the bounded range grammar. Never compile them as JS.
export function typedFormula(code,dtype,fields) {
    const tree=parseArithmetic(code,true), references=new Set();
    function resultType(node) {
        if (node.type==='string') return 'T';
        if (node.kind==='name') return fields.get(node.value);
        if (node.kind==='number') return 'N';
        if (node.kind==='unary') return node.operator==='!' ? 'B' : 'N';
        if (!Object.hasOwn(OPERATORS,node.operator)) return 'B';
        if (node.operator==='+' && (resultType(node.left)==='T'||resultType(node.right)==='T')) return 'T';
        return 'N';
    }
    const result=resultType(tree);
    if (result && result!==dtype) throw new TypeError('Formula result does not match '+dtype);
    if (dtype==='D' && tree.kind!=='name') throw new TypeError('Date formulas require a date field');
    const evaluate=compileExpression(tree,name=>{
        if (!fields.has(name)) throw new TypeError('Unknown formula field: '+name);
        references.add(name);
        return name;
    });
    return {references,evaluate:read=>{
        const value=evaluate(read);
        if (value==null) return null;
        if (dtype==='D' ? !(value instanceof Date) : typeof value!==(dtype==='T'?'string':'boolean'))
            throw new TypeError('Formula result does not match '+dtype);
        return value;
    }};
}

function compileExpression(tree,resolve) {
    const compile=node=>{
        if (node.type==='string') return ()=>node.value;
        if (node.kind==='number') return ()=>Number(node.value);
        if (node.kind==='name') {
            const name=resolve(node.value);
            return read=>read(name);
        }
        const op=node.operator;
        if (node.kind==='unary') {
            const child=compile(node.child);
            return read=>{
                const v=child(read);
                if (v==null) return null;
                if (op==='!') return !v;
                if (isDecimal(v)) return op==='-'?v.neg():v;
                return op==='-'?-v:+v;
            };
        }
        const left=compile(node.left),right=compile(node.right);
        return read=>{
            const a=left(read);
            if (op==='&&') return Boolean(a) && Boolean(right(read));
            if (op==='||') return Boolean(a) || Boolean(right(read));
            const b=right(read);
            if (a==null || b==null) return null;
            const decimal=isDecimal(a)?a:isDecimal(b)?b:null;
            if (Object.hasOwn(OPERATORS,op)) {
                if (!decimal) return OPERATORS[op](a,b);
                return decimalOperation(op,decimalValue(a,decimal.constructor),decimalValue(b,decimal.constructor));
            }
            const equal=decimal ? decimalValue(a,decimal.constructor).eq(b) : a===b;
            if (op==='==' || op==='===') return equal;
            if (op==='!=' || op==='!==') return !equal;
            if (decimal) {
                const x=decimalValue(a,decimal.constructor);
                return x[{'<':'lt','>':'gt','<=':'lte','>=':'gte'}[op]](b);
            }
            return op==='<'?a<b:op==='>'?a>b:op==='<='?a<=b:a>=b;
        };
    };
    return compile(tree);
}

function requireDecimalBackend() {
    if (getDecimalLibrary() === 'number') throw new Error('A Decimal backend is required for exact grid formulas');
}

function decimalValue(value, Decimal) {
    if (isDecimal(value)) return value;
    if (value == null || value === '') return null;
    if (typeof value !== 'number' && typeof value !== 'string') throw new TypeError('Decimal arithmetic requires numeric values');
    return new Decimal(String(value));
}

/** JavaScript operators on plain values. */
const OPERATORS = {'+':(a, b) => a + b, '-':(a, b) => a - b, '*':(a, b) => a * b, '/':(a, b) => a / b,
    '%':(a, b) => a % b, '**':(a, b) => a ** b};

function evaluateNumber(node, scope) {
    if (node.kind === 'number') return Number(node.value);
    if (node.kind === 'name') {
        if (!Object.hasOwn(scope, node.value)) throw new ReferenceError(`${node.value} is not defined`);
        return scope[node.value];
    }
    if (node.kind === 'unary') return node.operator === '-' ? -evaluateNumber(node.child, scope) : +evaluateNumber(node.child, scope);
    return OPERATORS[node.operator](evaluateNumber(node.left, scope), evaluateNumber(node.right, scope));
}

function evaluateDecimal(node, scope, Decimal) {
    if (node.kind === 'number') return new Decimal(node.value);
    if (node.kind === 'name') {
        if (!Object.hasOwn(scope, node.value)) throw new ReferenceError(`${node.value} is not defined`);
        return decimalValue(scope[node.value], Decimal);
    }
    if (node.kind === 'unary') {
        const value = evaluateDecimal(node.child, scope, Decimal);
        if (value == null) return null;
        return node.operator === '-' ? value.neg() : value;
    }
    const left = evaluateDecimal(node.left, scope, Decimal);
    const right = evaluateDecimal(node.right, scope, Decimal);
    return decimalOperation(node.operator,left,right);
}

function decimalOperation(operator,left,right) {
    if (left == null || right == null) return null;
    if (operator === '**') return left.pow(Number(right.toString()));
    const method = ({'+':'plus', '-':'minus', '*':'times', '/':'div', '%':'mod'})[operator];
    return left[method](right);
}

/** Equality of two computed values: identity, or Decimal value equality. */
export function sameValue(left, right) {
    if (Object.is(left, right)) return true;
    return isDecimal(left) && isDecimal(right) && left.eq(right);
}

/** `left + right` for aggregates; an empty right operand leaves `left` unchanged. */
export function addNumeric(left, right) {
    if (right == null || right === '') return left;
    if (isDecimal(left) || isDecimal(right)) {
        requireDecimalBackend();
        const Decimal = isDecimal(left) ? left.constructor : right.constructor;
        return decimalValue(left, Decimal).plus(decimalValue(right, Decimal));
    }
    if (typeof right !== 'number' || !Number.isFinite(right)) throw new TypeError('Grid aggregate formulas require numeric values');
    return left + right;
}

function dividePercent(value, total) {
    const zero = isDecimal(total) ? total.eq(0) : Object.is(total, 0);
    if (value == null || value === '' || total == null || zero) return null;
    if (isDecimal(value) || isDecimal(total)) {
        const Decimal = isDecimal(value) ? value.constructor : total.constructor;
        return decimalValue(value, Decimal).div(decimalValue(total, Decimal)).times(new Decimal(100));
    }
    if (typeof value !== 'number' || typeof total !== 'number') throw new TypeError('Percentage formulas require numeric values');
    return value / total * 100;
}

/**
 * Formula lifecycle of one grid: store and view subscriptions, `^` parameter registrations,
 * recalculation of data formulas in dependency order with writes into the row Bags, and the
 * view values of this grid.
 *
 * Data results are written only when they differ from the stored value. Writes made by this
 * grid do not trigger it again; another grid on the same store recomputes equal values and
 * writes nothing. Editing drafts never reach the row Bag, so only committed values recalculate.
 */
export class GridFormulas {
    #source;
    #formulas = formulaDefinitions([]);
    #fields = new Set();
    #store = null;
    #view = null;
    #release = [];
    #registrations = [];
    #running = false;
    #errors = new Map();
    #viewValues = null;

    constructor(source) {
        this.#source = source;
    }

    get source() { return this.#source; }
    get runtime() { return this.source.rootBuilder.binding; }
    /** The last error of each formula field, by field name. */
    get errors() { return new Map(this.#errors); }
    get formulas() { return this.#formulas; }
    /** The data formula fields: written into the row Bag. */
    get dataFields() { return new Set(this.formulas.order.filter(field => !this.viewFields.has(field))); }
    /** The view-value fields: computed per grid, never written. */
    get viewFields() { return this.formulas.viewFields; }

    /** Adopt `structure` over `view`/`store`; a new structure or store runs the calculated data formulas. */
    configure(structure, view, store) {
        if (structure.formulas === this.#formulas && store === this.#store && view === this.#view && this.#release.length) return;
        this.disconnect();
        this.#formulas = structure.formulas;
        this.#fields = new Set(structure.fields);
        this.#store = store; this.#view = view;
        this.#errors.clear();
        if (!this.formulas.definitions.size) return;
        // `^` parameters resolve before any subscription: a path without registration (`^#ROW`) is an
        // error at every configuration, and leaves nothing registered.
        const pointers = [...this.formulas.definitions.values()].flatMap(definition => [...definition.parameters.values()]
            .filter(raw => typeof raw === 'string' && raw.startsWith('^'))
            .map(raw => [definition, ...this.source.absDatapath(raw).split('?')]));
        this.#release = [store.subscribe(change => this.#storeChanged(change)),
            view.subscribe(() => { this.#viewValues = null; })];
        for (const [definition, path, attr = null] of pointers) {
            this.#registrations.push(this.runtime.router.register({path, attr, recipient:{receive:() => {
                this.#viewValues = null;
                this.recalculate(this.#closure([definition.field]));
            }}}));
        }
        this.recalculate(this.#closure(this.#selected(definition => definition.calculated)));
    }

    disconnect() {
        for (const release of this.#release) release();
        for (const registration of this.#registrations) registration.close();
        this.#release = []; this.#registrations = [];
        this.#store = null; this.#view = null; this.#viewValues = null;
        this.#formulas = formulaDefinitions([]);
    }

    /** The value shown by this grid: a view value, or the stored field. */
    value(node, field) {
        if (!this.viewFields.has(field)) return this.#store.value(node, field);
        // A row filtered out of the view has no view value.
        const values = this.#computeViewValues().get(node.label);
        return values === undefined ? null : values[field];
    }

    #selected(predicate) {
        return [...this.formulas.definitions.values()].filter(predicate).map(definition => definition.field);
    }

    #closure(fields) {
        const result = new Set(fields);
        const pending = [...fields];
        while (pending.length) {
            for (const dependent of this.formulas.triggered.get(pending.shift()) ?? []) {
                if (!result.has(dependent)) { result.add(dependent); pending.push(dependent); }
            }
        }
        return result;
    }

    #storeChanged({full, rows, event, field}) {
        this.#viewValues = null;
        if (this.#running) return;
        if (full) {
            this.recalculate(this.#closure(this.#selected(definition => definition.calculated || definition.special)));
            return;
        }
        const [row] = rows;
        let fields;
        if (field !== null) fields = [field];
        else if (event.node === row) {
            fields = event.evt === 'upd_attrs' ? Object.keys(event.attrs_diff) : [...this.formulas.triggered.keys()];
        } else fields = (Array.isArray(event.node) ? event.node : [event.node]).map(node => node.label);
        const affected = new Set();
        for (const name of fields) for (const formula of this.formulas.triggered.get(name) ?? []) affected.add(formula);
        const closure = this.#closure(affected);
        const global = [...closure].some(name => this.formulas.definitions.get(name).special?.kind === 'percent');
        this.recalculate(closure, global ? null : [row]);
    }

    /**
     * The `formula_<name>` parameters for the row `row`: a `^`/`=` pointer is read at its path, resolved
     * with the row key as row context, so `=#ROW.<field>` reads that field of the evaluated row.
     */
    #parameters(definition, row) {
        const result = {};
        for (const [name, raw] of definition.parameters) {
            result[name] = typeof raw === 'string' && (raw.startsWith('^') || raw.startsWith('='))
                ? this.source.getRelativeData(this.source.absDatapath(raw, {row:row.label})) : raw;
        }
        return result;
    }

    /** One formula on one row; `read(row, field)` gives the field values it may reference. */
    #evaluate(definition, row, index, aggregate, read) {
        if (definition.special?.kind === 'index') return index;
        if (definition.special?.kind === 'running') return addNumeric(aggregate, read(row, definition.special.field));
        if (definition.special?.kind === 'percent') return dividePercent(read(row, definition.special.field), aggregate);
        const parameters = this.#parameters(definition, row);
        const scope = {};
        for (const name of definition.references) {
            if (Object.hasOwn(parameters, name)) scope[name] = parameters[name];
            else if (this.#fields.has(name) || this.#rowFields(row).has(name)) scope[name] = read(row, name) ?? null;
        }
        if (Object.values(scope).some(value => value == null)) return null;
        if (definition.typed) return definition.typed.evaluate(name=>scope[name]);
        const decimal = Object.values(scope).find(isDecimal);
        if (definition.arithmetic) {
            if (decimal === undefined) return evaluateNumber(definition.arithmetic, scope);
            requireDecimalBackend();
            return evaluateDecimal(definition.arithmetic, scope, decimal.constructor);
        }
        if (decimal !== undefined) throw new Error('Decimal grid formulas support arithmetic expressions only');
        const names = [...Object.keys(scope), '_currcell', '_rowNode'];
        // Inline code rule: only a formula text received with the grid's Source is compiled.
        const run = this.runtime.inlineCompiler.compile(this.source, `struct.${definition.field}.formula`,
            definition.formula, names, `return (${definition.formula}\n);`);
        return run({...scope, _currcell:definition.column, _rowNode:row});
    }

    #rowFields(row) {
        if (this.#store.rowMode === 'attributes') return new Set(Object.keys(row.getAttr()));
        return new Set(row.staticValue.keys());
    }

    #write(row, field, value) {
        if (sameValue(this.#store.value(row, field), value)) return;
        if (this.#store.rowMode === 'attributes') row.setAttr({[field]:value});
        else row.staticValue.setItem(field, value);
    }

    /** Recalculate the data formulas among `fields`, on `rows` or on every resident row. */
    recalculate(fields, rows = null) {
        if (this.#running || !fields.size || this.#store === null) return;
        this.#running = true;
        const read = (row, field) => this.#store.value(row, field);
        try {
            const resident = this.#store.getRows();
            for (const field of this.formulas.order) {
                const definition = this.formulas.definitions.get(field);
                if (!fields.has(field) || definition.view) continue;
                let aggregate = null, failure = null;
                if (definition.special?.kind === 'percent') {
                    try {
                        aggregate = 0;
                        for (const row of resident) aggregate = addNumeric(aggregate, read(row, definition.special.field));
                    } catch (error) { aggregate = null; failure = error; }
                }
                for (const row of rows ?? resident) {
                    let value = null;
                    try { value = this.#evaluate(definition, row, null, aggregate, read); }
                    catch (error) { failure = error; }
                    this.#write(row, field, value);
                }
                if (failure) this.#errors.set(field, failure);
                else this.#errors.delete(field);
            }
        } finally {
            this.#running = false;
        }
    }

    /** View values of the visible rows by row key, in this grid's view order, cached until the next store or view change. */
    #computeViewValues() {
        if (this.#viewValues !== null) return this.#viewValues;
        const ordered = this.#view.getRows();
        const values = new Map(ordered.map(row => [row.label, {}]));
        const read = (row, field) => this.viewFields.has(field) ? values.get(row.label)[field] : this.#store.value(row, field);
        for (const field of this.formulas.order) {
            const definition = this.formulas.definitions.get(field);
            if (!definition.view) continue;
            let aggregate = 0, failure = null;
            for (const [index, row] of ordered.entries()) {
                let value = null;
                try {
                    value = this.#evaluate(definition, row, index + 1, aggregate, read);
                    if (definition.special?.kind === 'running') aggregate = value;
                } catch (error) { failure = error; }
                values.get(row.label)[field] = value;
            }
            if (failure) this.#errors.set(field, failure);
            else this.#errors.delete(field);
        }
        this.#viewValues = values;
        return values;
    }
}
