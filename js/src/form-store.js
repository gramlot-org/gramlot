/* @ts-self-types="./form-store.d.ts" */
/**
 * Form stores (PORT-0031): port of the legacy `gnr.formstores` of GenroPy genro_frm.js (Base, Item,
 * Collection) with the `memory`, `record`, `rpc` and `document` handlers. The legacy names are kept (owner, 2026-12-22).
 *
 * The form Data scope follows legacy frameForm: relative to the form root node, `.record` holds the
 * edited record, `.controller` the controller values and `.pkey` the current key. The record node has
 * `form=true` and owns the EditingSession (registers, validation, drafts). A store holds no Bag and no
 * other Source node: it reaches Data and the parent grid by address (GC-225 `_internal`).
 * The host owns every file access: the `document` handler calls the legacy host methods
 * `getSiteDocument`, `saveSiteDocument` and `deleteFileRows` through the page RPC.
 */
import {validateStoreMethods} from './form-store-methods.js';
import {Bag} from '@genrojs/bag';
import {fromTytx, toTytx} from '@genrojs/tytx';
import {sourceTarget} from '@genrojs/builders';

// Legacy pkey markers.
export const NEWRECORD = '*newrecord*';
export const NORECORD = '*norecord*';
export const LOADITEM = '*loaditem*';
export const DISMISS = '*dismiss*';
export const HANDLERS = Object.freeze(['memory', 'document', 'record', 'rpc']);
export const STORE_TYPES = Object.freeze(['Item', 'Collection']);
// Legacy getRecordCopy / load_memory: the record attributes read from the source node.
const RECORD_ATTRIBUTES = ['lastTS', 'caption', '_protect_delete', '_protect_write', '_pkey'];

const copy = value => fromTytx(toTytx(value));
const recordAttributes = attr => Object.fromEntries(RECORD_ATTRIBUTES.filter(name => attr?.[name] != null).map(name => [name, attr[name]]));

/** Legacy `gnr.formstores.Base`: the form lifecycle over one handler; subclasses give the storeType. */
export class FormStore {
    #messages;
    #nodePath;
    get node() { return this.gramlot.src.source.getNode(this.#nodePath); }
    #request = null;
    #revision = null;
    #answer = null;
    /** One attempt at a time. Never reuse an answer for another destination. */
    async requestLoad(destPkey, closingWindow = false, saveBeforeMove = false) {
        if (this.disposed || this.opStatus || this.#answer || (this.locked && destPkey === NEWRECORD)) return false;
        if (destPkey === this.getCurrentPkey() && destPkey !== NEWRECORD) return this.goToRecord(destPkey);
        if (!this.session.hasUnsavedChanges) return closingWindow ? this.doDismiss(false) : this.load({destPkey});
        this.setControllerData('pendingChanges', destPkey);
        const binding = this.gramlot.src.binding;
        try {
            this.#answer = saveBeforeMove ? Promise.resolve('save')
                : binding.askDialog.pendingChanges(binding.bindingFor(this.node));
            const command = await this.#answer;
            if (this.disposed) return false;
            if (command === 'cancel') {
                this.node.publish('onCancel', {formEvent:'loadRecord'});
                return false;
            }
            if (command === 'save') {
                if (!await this.save() || this.disposed || this.session.hasUnsavedChanges) return false;
            }
            if (closingWindow) return this.doDismiss(false);
            return await this.load({destPkey, discardChanges:command === 'discard'});
        } finally {
            this.#answer = null;
            if (!this.disposed) this.setControllerData('pendingChanges', null);
        }
    }
    get locked() { return this.getControllerData('locked') === true; }
    isDisabled() { return this.locked || this.getCurrentPkey() == null || Boolean(this.getControllerData('protect_write')); }
    applyDisabledStatus() {
        this.setControllerData('disabled',this.isDisabled());
        this.setControllerData('deleteDisabled',this.isDisabled() || Boolean(this.getControllerData('protect_delete')));
        this.setControllerData('lockIcon',this.isDisabled() ? 'lock' : 'unlock');
        this.session.notify();
    }
    setLocked(value) {
        if (this.disposed || this.opStatus) return false;
        const locked = value === 'toggle' ? !this.locked : value;
        if (typeof locked !== 'boolean') throw new TypeError('Expected boolean or toggle');
        this.setControllerData('locked',locked);
        this.applyDisabledStatus();
        this.node.publish('onLockChange',{locked});
        return true;
    }
    get saveError() {
        return this.getControllerData('save_failed') === 'error' && this.session.hasUnsavedChanges
            ? this.getControllerData('error') : null;
    }
    get status() {
        if (this.getCurrentPkey() == null) return 'noItem';
        if (this.isDisabled()) return 'readOnly';
        if (this.saveError) return 'error';
        const {status:state} = this.session.status;
        return state === 'ok' && this.isNewRecord() ? 'changed' : state;
    }
    constructor(gramlot, node, {handler, messages, parentStore = null, locationpath = null, identifier = '_pkey', newPath = null, table = null, startKey = null, loadMethod = null, saveMethod = null, deleteMethod = null} = {}) {
        if (!HANDLERS.includes(handler)) throw new TypeError(`formStore handler must be one of ${HANDLERS.join(', ')}: ${handler}`);
        this.gramlot = gramlot;
        this.#messages = messages;
        this.#nodePath = node.fullpath.slice("_root_.".length);
        if (handler === 'record' && (typeof table !== 'string' || !table)) throw new TypeError('A record store requires table');
        this.table = table;
        this.startKey = startKey;
        validateStoreMethods(handler, this instanceof CollectionFormStore ? 'Collection' : 'Item', table, loadMethod, saveMethod, deleteMethod);
        if (handler === 'rpc') Object.assign(this, {loadMethod, saveMethod, deleteMethod});
        this.handler = handler;
        this.parentStore = parentStore;
        this.locationpath = locationpath;
        this.identifier = identifier;
        this.newPath = newPath;
        // Legacy opStatus: null, 'saving' or 'deleting'. A load is a request, replaced by a newer load.
        this.opStatus = null;
        this.disposed = false;
    }
    /** The record node: the `form=true` child named `record`; its formState is the EditingSession. */
    get session() {
        const record = this.node.getChild('record');
        if (!record || record.getAttr('form') !== true) throw new Error('formStore requires a form=true child with childname record');
        return record.formState;
    }
    getCurrentPkey() { return this.node.getRelativeData('.pkey'); }
    setCurrentPkey(pkey) { this.node.setRelativeData('.pkey', pkey ?? null); }
    getControllerData(path) { return this.node.getRelativeData(`.controller.${path}`); }
    setControllerData(path, value) { this.node.setRelativeData(`.controller.${path}`, value); }
    isNewRecord() { return this.getCurrentPkey() === NEWRECORD; }
    getDefaultDestPkey() { return NORECORD; }

    /** Legacy form.load: a dirty form refuses another key and records it in controller.pendingChanges. */
    async load({destPkey = this.getDefaultDestPkey(), discardChanges = false} = {}) {
        if (this.disposed || this.opStatus) return false;
        if (this.locked && destPkey === NEWRECORD) return false;
        if (!discardChanges && this.session.hasUnsavedChanges) {
            this.setControllerData('pendingChanges', destPkey);
            return false;
        }
        this.setControllerData('pendingChanges', null);
        this.#request?.abort();
        this.#request = null;
        if (destPkey === DISMISS) return this.doDismiss();
        if (destPkey === NORECORD) {
            this.setCurrentPkey(null);
            this.loaded(NORECORD, {value:new Bag(), attr:{}});
            return true;
        }
        const startRevision = this.session.validationRevision;
        const request = this.#request = new AbortController();
        this.setControllerData('error', null);
        this.setControllerData('loading', true);
        this.node.publish('onLoading', {destPkey});
        try {
            const record = await this[`load_${this.handler}`]({destPkey, signal:request.signal});
            if (this.disposed || request !== this.#request) return false;
            if (this.session.hasUnsavedChanges && (!discardChanges || startRevision !== this.session.validationRevision)) {
                this.setControllerData('pendingChanges', destPkey);
                this.setControllerData('loading', false);
                return false;
            }
            this.loaded(destPkey, record);
            return true;
        } catch (error) {
            if (this.disposed || request !== this.#request) return false;
            this.setControllerData('loading', false);
            this.setControllerData('error', error.message);
            return false;
        } finally {
            if (this.#request === request) this.#request = null;
        }
    }
    goToRecord(pkey) {
        if (pkey === this.getCurrentPkey() && pkey !== NEWRECORD) {
            this.#request?.abort();
            this.#request = null;
            this.setControllerData('loading', false);
            this.setControllerData('open', true);
            return Promise.resolve(true);
        }
        return this.load({destPkey:pkey});
    }
    newrecord() { return this.load({destPkey:NEWRECORD}); }
    norecord() { return this.load({destPkey:NORECORD}); }
    /** Legacy reload: load the current key again, discarding the local changes. */
    reload() { return this.load({destPkey:this.getCurrentPkey() ?? this.getDefaultDestPkey(), discardChanges:true}); }

    /** Legacy loaded: the record becomes the session baseline and the working Data. */
    loaded(pkey, {value, attr, revision = null}) {
        if (!(value instanceof Bag)) throw new TypeError('A form store record must be a Bag');
        this.setControllerData('save_failed', null);
        this.session.load(value);
        this.#revision = revision;
        this.setCurrentPkey(pkey === NORECORD ? null : pkey);
        this.setControllerData('loading', false);
        this.setControllerData('is_newrecord', pkey === NEWRECORD);
        this.setControllerData('protect_write', Boolean(attr._protect_write));
        this.setControllerData('protect_delete', pkey === NEWRECORD || pkey === NORECORD || Boolean(attr._protect_delete));
        this.setControllerData('caption', attr.caption ?? null);
        this.applyDisabledStatus();
        this.setNavigationStatus(pkey);
        if (pkey !== NORECORD) this.setControllerData('open', true);
        this.node.publish('onLoaded', {pkey});
    }

    /**
     * Legacy form.save. Refused while another operation runs, on a protected record, on a record that does
     * not validate and without changes (a new record always saves). The handler receives a copy of the
     * Data: on success that copy becomes the baseline, so edits typed during the save remain changes.
     * On failure the baseline, the Data and the drafts stay; controller.error holds the host message.
     */
    async save() {
        if (this.disposed || this.opStatus || this.#request) return false;
        const pkey = this.getCurrentPkey();
        if (pkey === null || pkey === NORECORD) return false;
        if (this.isDisabled()) { this.setControllerData('save_failed', 'protected'); return false; }
        const session = this.session;
        this.opStatus = 'saving';
        this.setControllerData('saving', true);
        try {
            if (!(await session.validate())) { this.setControllerData('save_failed', 'invalid'); return false; }
            if (this.disposed) return false;
            if (!session.status.dirty && pkey !== NEWRECORD) { this.setControllerData('save_failed', 'nochange'); return false; }
            const data = copy(session.data);
            this.setControllerData('error', null);
            let result;
            try { result = await this[`save_${this.handler}`]({pkey, data}); }
            catch (error) {
                if (!this.disposed) {
                    this.setControllerData('error', error.message);
                    this.setControllerData('save_failed', 'error');
                    session.notify();
                }
                return false;
            }
            if (this.disposed) return false;
            this.saved(result, data);
            return true;
        } finally {
            if (!this.disposed) { this.opStatus = null; this.setControllerData('saving', false); }
        }
    }
    /** Legacy saved: acknowledge the submitted snapshot, then publish onSaved with the saved key. */
    saved({savedPkey, revision = null}, data) {
        this.#revision = revision;
        this.setControllerData('error', null);
        const inserted = this.isNewRecord();
        if (inserted) this.setControllerData('protect_delete', false);
        this.setCurrentPkey(savedPkey);
        this.applyDisabledStatus();
        this.session.acknowledge(data);
        this.setControllerData('save_failed', null);
        this.setControllerData('is_newrecord', false);
        this.reloadParent();
        this.setNavigationStatus(savedPkey);
        this.node.publish('onSaved', {pkey:savedPkey});
        if (this.#messages) this.gramlot.toast(inserted ? this.#messages.inserted : this.#messages.saved);
    }

    /** Legacy deleteItem without the confirmation dialog: the host decides; a failure keeps the record. */
    async deleteItem() {
        if (this.disposed || this.opStatus || this.#request) return false;
        const pkey = this.getCurrentPkey();
        if (pkey === null || pkey === NORECORD || pkey === NEWRECORD) return false;
        if (this.isDisabled() || this.getControllerData('protect_delete')) return false;
        this.opStatus = 'deleting';
        try {
            try { await this[`del_${this.handler}`](pkey); }
            catch (error) { if (!this.disposed) this.setControllerData('error', error.message); return false; }
            if (this.disposed) return false;
            this.deleted();
            return true;
        } finally { if (!this.disposed) this.opStatus = null; }
    }
    /** Legacy deleted: the form is dismissed and the parent store reloaded. */
    deleted() {
        this.reloadParent();
        this.doDismiss();
        this.node.publish('onDeleted', {});
        if (this.#messages) this.gramlot.toast(this.#messages.deleted);
    }

    /** Legacy dismiss: refused with changes (pendingChanges is `*dismiss*`); else close and forget the key. */
    dismiss() { return this.load({destPkey:DISMISS}); }
    doDismiss(writeOpen = true) {
        this.#request?.abort();
        this.#request = null;
        this.setCurrentPkey(null);
        this.session.load(new Bag());
        this.applyDisabledStatus();
        this.setControllerData('loading', false);
        if (writeOpen) this.setControllerData('open', false);
        this.node.publish('onDismissed', {});
        return true;
    }
    /** Discard the changes of a refused navigation and perform it (legacy pending-changes answer `discard`). */
    discardChanges() {
        const destPkey = this.getControllerData('pendingChanges');
        if (destPkey == null) return Promise.resolve(false);
        return this.load({destPkey, discardChanges:true});
    }
    navigationEvent(command) {
        if (command === 'dismiss') return this.dismiss();
        const pkey = this.getNavigationPkey(command, this.getCurrentPkey());
        return pkey == null ? Promise.resolve(false) : this.load({destPkey:pkey});
    }
    getNavigationPkey() { return null; }
    setNavigationStatus() {}
    reloadParent() {}

    // memory handler of the Item store: `locationpath` relative to the form root.
    load_memory({destPkey}) { return this.handlerMissing('load', destPkey); }
    save_memory() { return this.handlerMissing('save'); }
    del_memory() { return this.handlerMissing('del'); }
    handlerMissing(action) { throw new Error(`${this.constructor.name} has no ${action}_${this.handler}`); }

    /** The portable record store edits one row. The page owns access to the named table. */
    async load_record({destPkey, signal}) {
        if (destPkey === NEWRECORD) return {value:new Bag(), attr:{}};
        const value = await this.gramlot.rpc.call('data','getRecord',{table:this.table,pkey:destPkey},{signal});
        if (!(value instanceof Bag)) throw new TypeError('getRecord must return a Bag');
        return {value,attr:this.recordAttributes(destPkey)};
    }
    async save_record({pkey,data}) {
        for (const field of data.getNodes()) {
            if (field.staticValue instanceof Bag || field.label.startsWith('@')) throw new TypeError('saveRecord requires a flat record');
        }
        const result = await this.gramlot.rpc.call('data','saveRecord',{table:this.table,pkey,data});
        return this.savedKey(result, 'saveRecord');
    }

    savedKey(result, method) {
        const key = result?.pkey;
        if (!(Number.isSafeInteger(key) || (typeof key === 'string' && key && ![NEWRECORD,NORECORD,DISMISS,LOADITEM].includes(key)))) {
            throw new TypeError(`${method} must return the saved pkey`);
        }
        return {savedPkey:key};
    }

    async del_record(pkey) {
        const result = await this.gramlot.rpc.call('data','deleteRecord',{table:this.table,pkey});
        if (result?.deleted !== 1) throw new Error('Record deletion was not confirmed');
    }

    /** Legacy load_document: the host reads the document; its `content` Bag becomes the record. */
    async load_document({destPkey, signal}) {
        if (destPkey === NEWRECORD) return {value:new Bag(), attr:{}};
        const result = await this.gramlot.rpc.call('data', 'getSiteDocument', {path:destPkey}, {signal});
        if (!(result instanceof Bag)) throw new TypeError('getSiteDocument must return a Bag');
        const content = result.getItem('content');
        const revision = result.getItem('revision'), writable = result.getItem('writable');
        if (typeof revision !== 'string' || !revision || typeof writable !== 'boolean') throw new TypeError('Invalid document metadata');
        const attr = this.recordAttributes(destPkey);
        if (!writable) attr._protect_write = attr._protect_delete = true;
        return {value:content, attr, revision};
    }
    /** Legacy save_document: a new document takes its path from the `newPath` logic method. */
    async save_document({pkey, data}) {
        let path = pkey;
        if (pkey === NEWRECORD) {
            if (!this.newPath) throw new Error('A new document requires the formStore newPath method');
            const {group, method} = this.gramlot.src.logicRegistry.resolve(this.newPath, this.node);
            path = method.call(group, this.node, {record:data});
            if (typeof path !== 'string' || !path) throw new Error(`${this.newPath} must return a document path`);
        }
        const result = await this.gramlot.rpc.call('data', 'saveSiteDocument', {path, data, revision:this.#revision});
        if (result.path !== path || !result.revision || typeof result.revision !== 'string') throw new TypeError('Invalid saved document');
        return {savedPkey:path, revision:result.revision};
    }
    /** Legacy del_document: the host deletes the file (`deleteFileRows`). */
    async del_document(pkey) {
        await this.gramlot.rpc.call('data', 'deleteFileRows', {files:pkey, revision:this.#revision});
    }
    recordAttributes() { return {}; }
    dispose() {
        this.disposed = true;
        this.#request?.abort();
        this.#request = null;
    }
}

/** Legacy `gnr.formstores.Item`: the record is the Bag at `locationpath`; saving merges the record back. */
export class ItemFormStore extends FormStore {
    getDefaultDestPkey() { return this.handler === 'record' ? this.startKey ?? NEWRECORD : LOADITEM; }
    get location() {
        if (typeof this.locationpath !== 'string' || !this.locationpath) throw new TypeError('An Item memory store requires a locationpath');
        return this.node.absDatapath(this.locationpath);
    }
    load_memory({destPkey}) {
        const data = this.gramlot.data, node = data.getNode(this.location);
        const source = node?.staticValue;
        if (destPkey === NEWRECORD || !(source instanceof Bag)) return {value:new Bag(), attr:{}};
        return {value:copy(source), attr:recordAttributes(node.attr)};
    }
    /** Legacy Item save_memory: changed values are written over the location; labels it lacks stay. */
    save_memory({data}) {
        const store = this.gramlot.data, path = this.location;
        let target = store.getItem(path);
        if (target == null) { target = new Bag(); store.setItem(path, target); }
        if (!(target instanceof Bag)) throw new TypeError(`The Item location ${path} must hold a Bag`);
        writeBack(target, data);
        return {savedPkey:LOADITEM};
    }
}

/** Legacy `gnr.formstores.Collection`: the record is a row of the parent grid store, by identifier. */
export class CollectionFormStore extends FormStore {
    constructor(gramlot, node, options) {
        super(gramlot, node, options);
        if (typeof this.parentStore !== 'string' || !this.parentStore) throw new TypeError('A Collection store requires parentStore, the nodeId of its grid');
        this.loadedIndex = -1;
    }
    get grid() { return sourceTarget(this.node.rootBuilder.nodeById(this.parentStore)); }
    get rows() {
        const grid = this.grid, rows = this.gramlot.data.getItem(grid.absDatapath(grid.getAttr('storepath')));
        if (!(rows instanceof Bag)) throw new TypeError(`The parent store of ${this.parentStore} holds no rows`);
        return rows;
    }
    /** The identifier of a row: its label for `nodelabel`, else the row attribute named by `identifier`. */
    pkeyOf(row) { return this.identifier === 'nodelabel' ? row.label : row.getAttr(this.identifier); }
    rowBagNodeByIdentifier(pkey) {
        return this.rows.getNodes().find(row => this.pkeyOf(row) === pkey) ?? null;
    }
    pkeyOfLabel(label) {
        const row = this.rows.getNode(label);
        if (!row) throw new Error(`The parent store has no row ${label}`);
        return this.pkeyOf(row);
    }
    /** The keys in the order of the grid view (its sort and filter). */
    viewPkeys() {
        const view = this.grid._internal.gridCollectionView;
        if (!view) throw new Error(`The grid ${this.parentStore} has no collection view`);
        return view.getRows().map(row => this.pkeyOf(row));
    }
    syncSelection() {
        const grid = this.grid;
        if (grid.getAttr('selfsubscribe_onSelectedRow') !== 'gramlot_form.formStoreSelected') return;
        const key = this.getCurrentPkey();
        const label = key == null || key === NEWRECORD ? null : this.rowBagNodeByIdentifier(key)?.label;
        if (label === undefined) return;
        this.syncingSelection = true;
        try { this.gramlot.dom.getDomNode(grid).selectRow(label); }
        finally { this.syncingSelection = false; }
    }
    setNavigationStatus(pkey) {
        this.syncSelection();
        const keys = pkey === NORECORD || pkey === NEWRECORD ? [] : this.viewPkeys();
        const index = keys.indexOf(pkey);
        this.loadedIndex = index;
        this.setControllerData('navigation.first', index <= 0);
        this.setControllerData('navigation.last', index < 0 || index >= keys.length - 1);
    }
    getNavigationPkey(nav, currentPkey) {
        const keys = this.viewPkeys();
        let index;
        if (nav === 'first') index = 0;
        else if (nav === 'last') index = keys.length - 1;
        else {
            index = keys.indexOf(currentPkey);
            if (index < 0) index = this.loadedIndex < 0 ? -1 : nav === 'next' ? this.loadedIndex : this.loadedIndex - 1;
            else index = nav === 'next' ? index + 1 : index - 1;
        }
        return index >= 0 && index < keys.length ? keys[index] : null;
    }
    recordAttributes(pkey) {
        const row = this.rowBagNodeByIdentifier(pkey);
        return row ? recordAttributes(row.attr) : {};
    }
    /** The page supplies a detail Bag independently of the summary row. */
    async load_rpc({destPkey, signal}) {
        if (destPkey === NEWRECORD) return {value:new Bag(), attr:{}};
        const value = await this.gramlot.rpc.call('data', this.loadMethod, {pkey:destPkey}, {signal});
        if (!(value instanceof Bag)) throw new TypeError(`${this.loadMethod} must return a Bag`);
        return {value, attr:this.recordAttributes(destPkey)};
    }
    async save_rpc({pkey, data}) {
        const result = await this.gramlot.rpc.call('data', this.saveMethod, {pkey, data});
        return this.savedKey(result, this.saveMethod);
    }
    async del_rpc(pkey) {
        const result = await this.gramlot.rpc.call('data', this.deleteMethod, {pkey});
        if (result?.deleted !== 1) throw new Error('Record deletion was not confirmed');
    }
    /** The remote parent Grid reloads its selection through the page binding. */
    reloadParent() { if (this.handler !== 'memory') this.grid.FIRE('.reload'); }

    /** Grid selection contains row labels. Resolve all of them before sending the authorized keys. */
    async deleteSelection(labels) {
        if (this.handler !== 'record' || this.disposed || this.locked || this.opStatus ||
            this.getControllerData('loading') || this.getControllerData('pendingChanges') != null ||
            this.session.hasUnsavedChanges || !Array.isArray(labels) || !labels.length) return false;
        const keys = [];
        for (const label of labels) {
            if (typeof label !== 'string') return false;
            const row = this.rows.getNode([label]);
            if (!row || row.getAttr('_protect_write') || row.getAttr('_protect_delete')) return false;
            const key = this.pkeyOf(row);
            if (key == null || key === NEWRECORD) return false;
            keys.push(key);
        }
        if (new Set(keys).size !== keys.length) return false;
        this.opStatus = 'deleting';
        try {
            const result = await this.gramlot.rpc.call('data','deleteSelection',{table:this.table,pkeys:keys});
            if (this.disposed) return false;
            if (result?.deleted !== keys.length) throw new Error('Selection deletion was not confirmed');
            this.setControllerData('error',null);
            if (keys.includes(this.getCurrentPkey())) this.deleted();
            else this.reloadParent();
            return true;
        } catch (error) {
            if (!this.disposed) this.setControllerData('error',error.message);
            return false;
        } finally { this.opStatus = null; }
    }

    load_memory({destPkey}) {
        if (this.grid.getAttr('rowMode') !== 'values') throw new TypeError('A Collection memory store requires rowMode values');
        if (destPkey === NEWRECORD) return {value:new Bag(), attr:{}};
        const row = this.rowBagNodeByIdentifier(destPkey);
        if (!row) throw new Error(`Missing data for ${destPkey}`);
        if (!(row.staticValue instanceof Bag)) throw new TypeError(`The row ${row.label} must contain a Bag`);
        return {value:copy(row.staticValue), attr:recordAttributes(row.attr)};
    }
    /** Legacy Collection save_memory: a new row takes the label `r_<count>`; an existing label is an error. */
    save_memory({pkey, data}) {
        const rows = this.rows;
        let row;
        if (pkey === NEWRECORD) {
            if (this.identifier !== 'nodelabel') throw new TypeError('A new memory row requires the nodelabel identifier');
            const label = `r_${rows.length}`;
            if (rows.getNode(label)) throw new Error(`The parent store already has a row ${label}`);
            rows.setItem(label, new Bag());
            row = rows.getNode(label);
        } else {
            row = this.rowBagNodeByIdentifier(pkey);
            if (!row) throw new Error(`Missing data for ${pkey}`);
        }
        writeBack(row.staticValue, data);
        return {savedPkey:this.pkeyOf(row)};
    }
    del_memory(pkey) {
        const row = this.rowBagNodeByIdentifier(pkey);
        if (!row) throw new Error(`Missing data for ${pkey}`);
        this.rows.popNode(row.label);
    }
}

/** Legacy writeBackBag and the walk of save_memory: a nested Bag is replaced by a copy, a changed value is set. */
function writeBack(target, data) {
    for (const node of data.getNodes()) {
        const value = node.staticValue, existing = target.getNode(node.label);
        if (value instanceof Bag) {
            const attributes = existing ? {...existing.attr} : {};
            if (existing) target.popNode(node.label);
            target.setItem(node.label, copy(value), attributes);
        } else if (!existing || toTytx(existing.staticValue) !== toTytx(value)) {
            target.setItem(node.label, value, node.attr);
        }
    }
}

const STORE_CLASSES = {Item:ItemFormStore, Collection:CollectionFormStore};

/** The form store of the nearest form root above `node` (legacy `this.form`). */
export function formStoreOf(node) {
    for (let current = node; current; current = current.parentNode) {
        const store = current._internal?.formStore;
        if (store) return store;
    }
    throw new Error('No formStore above this node');
}

/** Named Logic of the form store; the stores live on their Source nodes, never on the Logic group. */
export class FormStoreLogic {
    formStoreMount(node, {handler, storeType, insertedMessage, savedMessage, deletedMessage, parentStore = null, locationpath = null, identifier = '_pkey', newPath = null, table = null, startKey = null, loadMethod = null, saveMethod = null, deleteMethod = null}) {
        const StoreClass = STORE_CLASSES[storeType];
        if (!StoreClass) throw new TypeError(`formStore storeType must be one of ${STORE_TYPES.join(', ')}: ${storeType}`);
        const root = node.parentNode;
        const messages = {inserted:insertedMessage, saved:savedMessage, deleted:deletedMessage};
        const store = new StoreClass(this.page, root, {handler, messages, parentStore, locationpath, identifier, newPath, table, startKey, loadMethod, saveMethod, deleteMethod});
        root._internal.formStore = store;
        this.page.src.renderer.onDispose(root, () => store.dispose());
        if (storeType === 'Collection') {
            const formId = root.getAttr('nodeId');
            if (formId == null) throw new TypeError('A Collection form root requires a nodeId');
            store.grid._internal.linkedFormId = formId;
        }
        return storeType === 'Item' ? store.load() : store.norecord();
    }
    /** `connect_ondblclick` of a linked grid: open the double-clicked row in its form (legacy editrow). */
    formStoreEditRow(node, event) {
        const row = event.composedPath().find(target => target.dataset?.row !== undefined);
        if (!row) return null;
        const formId = node._internal.linkedFormId;
        if (formId == null) throw new Error('This grid has no linked form');
        const store = sourceTarget(node.rootBuilder.nodeById(formId))._internal.formStore;
        return store.requestLoad(store.pkeyOfLabel(row.dataset.row));
    }
    async formStoreSelected(node, {selectedId}) {
        const formId = node._internal.linkedFormId;
        if (formId == null) return;
        const store = sourceTarget(node.rootBuilder.nodeById(formId))._internal.formStore;
        if (store.syncingSelection) return;
        const loaded = await store.requestLoad(selectedId == null ? NORECORD : store.pkeyOfLabel(selectedId));
        if (!loaded && !store.disposed && !store.getControllerData('loading')) store.syncSelection();
        return loaded;
    }
    formStoreLock(node) { return formStoreOf(node).setLocked('toggle'); }
    formStoreBeforeClose(node) {
        return sourceTarget(node.frame)._internal.formStore.requestLoad(DISMISS, true);
    }
    async formStoreSave(node, {button_shift} = {}) {
        const store = formStoreOf(node);
        const saveAndNew = button_shift && store.isNewRecord();
        if (!await store.save()) return false;
        if (!saveAndNew) return true;
        if (store.disposed || store.session.hasUnsavedChanges) return false;
        return store.newrecord();
    }
    formStoreDelete(node) { return formStoreOf(node).deleteItem(); }
    formStoreAdd(node) { return formStoreOf(node).requestLoad(NEWRECORD); }
    formStoreRevert(node) { return formStoreOf(node).reload(); }
    async formStoreDiscard(node) {
        const store = formStoreOf(node);
        if (!store.session.hasUnsavedChanges || store.opStatus) return false;
        const binding = this.page.src.binding;
        const confirmed = await binding.askDialog.show(binding.bindingFor(node), 'Discard changes?', {});
        if (!confirmed || store.disposed) return false;
        store.setControllerData('save_failed', null);
        store.session.restore();
        return true;
    }
    formStoreDismiss(node) { return formStoreOf(node).requestLoad(DISMISS); }
    formStoreNavigation(node, {command, button_shift}) {
        const store = formStoreOf(node);
        const key = command === 'dismiss' ? DISMISS : store.getNavigationPkey(command, store.getCurrentPkey());
        return key == null ? false : store.requestLoad(key, false, button_shift && command !== 'dismiss');
    }
}
