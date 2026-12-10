import {containsId, requireId, requireIdSet} from '../stores/id-set.js';

function singleId(id) {
    if (typeof id === 'number' && Number.isFinite(id)) return id;
    return requireId(id);
}

/** External membership columns. Data IDs and membership strings are authoritative; DOM checks are projections. */
export class GridCheckSets {
    #registrations = [];
    #connected = false;
    constructor(source, body, head, columns, rowFor, read, selection, view, windowed) {
        this.source = source; this.body = body; this.head = head; this.columns = columns;
        this.rowFor = rowFor; this.read = read; this.selection = selection; this.view = view; this.windowed = windowed;
    }
    path(column) { return this.source.absDatapath(column.checked.slice(1)); }
    value(column) {
        const value = this.source.getRelativeData(column.checked.slice(1));
        if (column.check === 'single') return value == null || value === '' ? value : singleId(value);
        return requireIdSet(value);
    }
    id(row, column) {
        const id = this.read(row,column.checkedField);
        if (column.check === 'single') return singleId(id);
        return requireId(id);
    }
    contains(column, value, id) { return column.check === 'single' ? value === id : containsId(value,id); }
    filter() {
        const selected = this.selection();
        const sets = selected === '' ? null : selected.split(',').map(field => {
            const column = this.columns().find(column => column.field === field && column.check === 'multiple');
            if (!column) throw new TypeError(`Unknown external check column: ${field}`);
            return {field:column.checkedField,value:this.value(column)};
        });
        this.view().applySetFilter(sets);
    }
    state(row, column) {
        return column.checkStateField ? this.read(row,column.checkStateField) : null;
    }
    project(content, row, column) {
        const state = this.state(row,column);
        if (state === 'hidden') { content.replaceChildren(); return; }
        const id = this.id(row,column), value = this.value(column);
        let input = content.querySelector('input.grid-set-check');
        if (!input) {
            input = content.ownerDocument.createElement('input');
            input.className = 'grid-set-check'; content.replaceChildren(input);
        }
        input.type = column.check === 'single' ? 'radio' : 'checkbox';
        if (column.check === 'single') input.name = column.field;
        else input.removeAttribute('name');
        input.setAttribute('aria-label', `${column.title ?? column.name}: ${id}`);
        input.disabled = state === 'fixed';
        input.indeterminate = state === 'mixed';
        input.checked = input.disabled || this.contains(column,value,id);
    }
    /** Header checkbox of a multiple column: it checks or unchecks every row of the current view. */
    headerInput(column, label) {
        const input = this.head.ownerDocument.createElement('input');
        input.type = 'checkbox'; input.className = 'grid-set-check-all'; input.dataset.field = column.field;
        input.setAttribute('aria-label', label);
        return input;
    }
    /** IDs of the rows in the current view: base filter, search and set filter applied. */
    viewIds(column) {
        const rows = this.view().getRows().filter(row => !['fixed','hidden'].includes(this.state(row,column)));
        return [...new Set(rows.map(row => this.id(row,column)))];
    }
    /** Checked when every view row is a member, indeterminate when only some are. A windowed grid has no header checkbox. */
    projectHeaders() {
        for (const input of this.head.querySelectorAll('input.grid-set-check-all')) {
            input.hidden = this.windowed();
            if (input.hidden) continue;
            const column = this.columns().find(c => c.field === input.dataset.field);
            const value = this.value(column);
            const ids = this.viewIds(column), members = ids.filter(id => containsId(value,id)).length;
            input.checked = ids.length > 0 && members === ids.length;
            input.indeterminate = members > 0 && members < ids.length;
        }
    }
    changeAll = event => {
        const input = event.target;
        if (!input.matches('input.grid-set-check-all')) return;
        const column = this.columns().find(c => c.field === input.dataset.field);
        const value = this.value(column), ids = this.viewIds(column);
        const all = ids.length > 0 && ids.every(id => containsId(value,id));
        const current = value === '' ? [] : value.split(',');
        const next = all ? current.filter(id => !ids.includes(id))
            : [...current, ...ids.filter(id => !containsId(value,id))];
        this.source.setRelativeData(column.checked.slice(1),next.join(','));
        this.projectHeaders();
    };
    refresh = () => {
        this.filter();
        this.projectHeaders();
        for (const input of this.body.querySelectorAll('input.grid-set-check')) {
            const cell = input.closest('td[data-field]');
            const column = this.columns().find(c => c.field === cell.dataset.field);
            const row = this.rowFor(cell.parentElement);
            if (column?.check && row) this.project(input.parentElement,row,column);
        }
    };
    change = event => {
        const input = event.target;
        if (!input.matches('input.grid-set-check')) return;
        const cell = input.closest('td[data-field]');
        const column = this.columns().find(c => c.field === cell.dataset.field);
        const row = this.rowFor(cell.parentElement);
        if (!row || input.disabled) return;
        const id = this.id(row,column), value = this.value(column);
        const present = this.contains(column,value,id);
        if (input.checked === present) return;
        if (column.check === 'single') {
            if (input.checked) this.source.setRelativeData(column.checked.slice(1),id);
            else this.project(input.parentElement,row,column);
            return;
        }
        const next = input.checked ? (value ? value + ',' + id : id)
            : (',' + value + ',').replace(',' + id + ',', ',').slice(1,-1);
        this.source.setRelativeData(column.checked.slice(1),next);
    };
    configure() {
        for (const registration of this.#registrations) registration.close();
        this.#registrations = [];
        if (!this.#connected) return;
        this.filter();
        for (const column of this.columns().filter(column => column.check)) {
            this.#registrations.push(this.source.rootBuilder.binding.router.register({
                path:this.path(column), recipient:{receive:this.refresh}
            }));
        }
    }
    connect() {
        if (this.#connected) return;
        this.#connected = true;
        this.body.addEventListener('change',this.change);
        this.head.addEventListener('change',this.changeAll);
    }
    disconnect() {
        this.body.removeEventListener('change',this.change);
        this.head.removeEventListener('change',this.changeAll);
        this.#connected = false;
        this.configure();
    }
}
