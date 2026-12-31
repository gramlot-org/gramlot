import {Bag} from '@genrojs/bag';
import {compileFilter} from '../stores/collection-filter.js';
import {randomId} from '../random-id.js';
import {gridText} from './grid-messages.js';

const sessions = new WeakMap();

function registry(runtime) {
    if (!sessions.has(runtime)) {
        const requests = new Map();
        class Logic {
            cancel(node) { requests.get(node.getAttr('request'))?.close(); }
            add(node) { requests.get(node.getAttr('request'))?.apply(false); }
            confirm(node) { requests.get(node.getAttr('request'))?.apply(true); }
            drag(node, {path, dragValues}) {
                const picker = requests.get(node.getAttr('request'));
                if (!picker || !picker.enabled()) return false;
                dragValues.picker = picker.selection(path);
            }
            drop(node, {dropValues}) {
                const picker = requests.get(node.getAttr('dropTags'));
                if (picker?.source === node) picker.apply(false, dropValues.picker);
            }
        }
        runtime.logicRegistry.register(Logic, {group:'gridPicker', resource:'gramlot:grid'});
        sessions.set(runtime, requests);
    }
    return sessions.get(runtime);
}

function read(node, field) {
    return node.staticValue instanceof Bag ? node.staticValue.getItem(field) : node.getAttr(field);
}

/** A temporary resident projection. Only the destination grid inserts rows. */
export class GridPicker {
    constructor(runtime, source, insert) {
        this.app = runtime.gramlot;
        this.requests = registry(runtime);
        this.source = source;
        this.insert = insert;
        this.tag = source.getAttr('dropTags');
    }

    enabled() {
        const [, command] = this.sender.rootBuilder.runtimeValues(this.sender);
        if (command.disabled || command.hidden) return false;
        for (let node = this.source; node; node = node.parentNode) {
            if (node._internal.formStore?.isDisabled()) return false;
            const [, attrs] = node.rootBuilder.runtimeValues(node);
            if (attrs.disabled || attrs.readOnly || attrs.readonly) return false;
        }
        return true;
    }

    candidates() {
        const {target, storepath, identifier, nodup = true, filter = null} = this.options;
        const assigned = new Set();
        if (nodup) {
            const rows = this.source.getRelativeData(this.source.getAttr('storepath'));
            for (const row of rows.getNodes()) assigned.add(read(row, target));
        }
        const matches = compileFilter(filter);
        const result = new Map();
        for (const node of this.source.getRelativeData(storepath).getNodes()) {
            const key = read(node, identifier);
            if (key == null || key === '') throw new TypeError('Missing picker identifier');
            if (assigned.has(key) || (matches && !matches(field => read(node, field)))) continue;
            if (result.has(key)) throw new TypeError('Duplicate picker identifier');
            result.set(key, node);
        }
        return result;
    }

    project() {
        const rows = new Bag();
        for (const [key, node] of this.candidates()) {
            // Fresh labels prevent a prior row selection from moving to a different record after Add.
            const label = 'r_' + this.sequence++;
            const values = {_pickerLabel:label, _pickerKey:key};
            for (const field of this.fields) values[field] = read(node, field);
            rows.setItem(label, null, values);
        }
        return rows;
    }

    selection(path) {
        const checked = this.data.getItem('checked');
        const labels = checked ? checked.split(',') : this.data.getItem('selected') ?? [];
        const chosen = path && !labels.includes(path) ? [path] : labels;
        return chosen.map(label => this.data.getNode('rows.' + label).getAttr('_pickerKey'));
    }

    apply(close, keys = this.selection()) {
        if (!this.enabled()) return this.close();
        if (!keys.length) return;
        const {target, mapping = {}, defaults = {}} = this.options;
        const candidates = this.candidates();
        for (const key of new Set(keys)) {
            const node = candidates.get(key);
            if (!node) continue;
            const row = {...defaults};
            for (const [field, dest] of Object.entries(mapping)) row[dest] = read(node, field);
            row[target] = key;
            this.insert(row);
        }
        if (close) return this.close();
        this.data.setItem('checked', '');
        this.data.setItem('selected', []);
        this.data.setItem('rows', this.project());
    }

    close() {
        if (this.requests.get(this.tag) !== this) return;
        this.requests.delete(this.tag);
        this.data.unsubscribe(this.id, {any:true});
        if (this.app.src.source.getNode(this.id)) this.app.src.source.popNode(this.id);
        this.app.data.popNode(this.id);
        this.data = null;
    }

    open({sender, parameters:options}) {
        if (this.data) return;
        this.sender = sender;
        if (!this.enabled()) return;
        this.sequence = 0;
        this.options = options;
        this.fields = options.columns.split(',').map(field => field.trim());
        const id = this.id = 'picker_' + randomId();
        const tr = key => gridText(this.app.src.renderer.destination.ownerDocument, key);
        const data = this.data = new Bag({rows:this.project(), checked:'', open:true});
        this.requests.set(this.tag, this);
        this.app.data.setItem(id, data);
        data.subscribe(id, {any:() => {
            if (!data.getItem('open')) queueMicrotask(() => { if (data === this.data) this.close(); });
        }});
        try {
            const builder = this.app.src.createPageBuilder();
            const dialog = builder.root.floatingPane({nodeId:id, datapath:id, title:tr('Pick records'),
                open:'^.open', movable:true, resizable:true, collapsible:false,
                width:'min(520px,94vw)', height:'min(410px,72vh)'});
            const search = options.searchOn ?? true;
            const searchOn = typeof search === 'string' && search.includes(',')
                ? tr('All columns') + ':' + search.split(',').map(s => s.trim()).join('+') + ',' + search : search;
            const frame = dialog.frame.center.frameGrid({storepath:'.rows', rowMode:'attributes', height:'100%',
                searchOn, selectionMode:'multi', selectedPkeys:'^.selected'});
            frame.grid.setAttr({request:this.tag, draggable:true, dragTags:this.tag, effectAllowed:'copy', onDrag:'gridPicker.drag'});
            const columns = frame.grid.struct();
            columns.column({field:'_pickerCheck', name:'', title:tr('Select'), width:'44px', align:'center',
                check:'multiple', checked:'^.checked', checkedField:'_pickerLabel'});
            for (const field of this.fields) columns.column({field, name:field.replaceAll('_',' '), width:'140px'});
            const bar = frame.bottom.menu({presentation:'bar'});
            for (const [caption, method] of [['Cancel','cancel'],['Add','add'],['Add and close','confirm']])
                bar.menuline({caption:tr(caption), request:this.tag, action:'gridPicker.' + method});
            this.app.src.source.setItem(id, this.app.src.prepareSource(builder.source));
        } catch (error) {
            this.close();
            throw error;
        }
    }
}
