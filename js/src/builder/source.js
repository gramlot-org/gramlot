import {gridChangeset, saveGridRows} from '../grid-changeset.js';
import {EditingSession} from '../editing-session.js';
import {Bag, BagCbResolver} from '@genrojs/bag';
import {SourceBag, SourceBagNode, sourceAttributeItems, sourceTarget, wrapSource} from '@genrojs/builders';
import {fromTytx, getSubtypeDict, setSubtypeDict, toTytx} from '@genrojs/tytx';
import {pointerTransform, pointerDependencies} from '@genrojs/builders';
import {resolvePointerAttribute} from '../binding/pointer.js';

// The inline code attributes of each tag, besides `connect_on<event>` and the `==` expressions of any tag.
const CODE_ATTRIBUTES = {
    menu: ['action', 'onOpeningMenu'],
    navigationList: ['action'],
    iframe: ['onStarted'],
    dataFormula: ['formula', '_if', '_else', '_ask_if', '_ask_onCancel'],
    dataController: ['script', '_if', '_else', '_ask_if', '_ask_onCancel'],
    dataRpc: ['_ask_if', '_ask_onCancel', '_if', '_else', '_onCalling', '_onResult', '_onError'],
    dataRemote: ['_if', '_else', '_onCalling'],
};

// The control attributes of `remote`, written on the node as they are; every other parameter becomes `remote_<k>`.
const REMOTE_CONTROLS = ['_cachedRemote', '_if', '_else', '_onRemote', '_onCalling', '_waitingMessage', '_delay', '_timing',
    '_userChanges'];
// The inline code attributes of any node whose `remote` is a string.
const REMOTE_CODE_ATTRIBUTES = ['_if', '_else', '_onRemote', '_onCalling'];

/**
 * The requests of one Source node, read as `node.requests`: the one rule of `remote`, `dataRpc`, `dataRemote`
 * and `gramlot.src.remoteSource` (GC-095 §105). The rule is the legacy rule of `remote` (`gnrdomsource.js`
 * `updateRemoteContent`, flag `_pendingRemoteUpdate`).
 *
 * - One request is in flight. It always finishes; only the removal of the node, the close of the page or the
 *   `timeout` of a `dataRpc` aborts it.
 * - A call made while a request is in flight keeps no parameters: it only sets a flag (`pending`). Each call
 *   replaces the call marked before it, whose promise resolves with undefined.
 * - The answer of the request in flight is applied only when no call was made during its flight. With the
 *   flag set, the answer is discarded (`ignored`) and one new request starts at once. Its method, parameters
 *   and `perform` come from the `read` of the last marked call, run at that moment: the callers read them
 *   again from the current Data. Parameters are never compared.
 * - `inflight.cancel()` makes the node ignore the answer of the request in flight and frees it at once. The call
 *   whose `_onCalling` runs the cancel is then sent, in place of a marked call; a cancel made elsewhere sends
 *   the marked call.
 * - A method name that is null, empty or outside the name syntax of the page builder (`nameSyntax` of the
 *   `rootBuilder` of the node) rejects the call when it is sent.
 *
 * `inflight` is `{method, params, sentAt, cancel()}`, or null; its `params` are a copy of the parameters as sent,
 * `sentAt` the send time in ms (`Date.now()`). `pending` is true while the flag is set.
 */
export class NodeRequests {
    #nameSyntax;
    #inflight = null;
    #pending = null;
    // True while the `_onCalling` of a new call runs: a cancel then frees the request for that call.
    #calling = false;

    /** The requests of a node whose method names follow `nameSyntax` (a NameSyntax). */
    constructor(nameSyntax) {
        this.#nameSyntax = nameSyntax;
    }

    /** The request in flight, `{method, params, sentAt, cancel()}`, or null. */
    get inflight() {
        return this.#inflight?.view ?? null;
    }

    /** True while a call made during the flight waits for the answer of the request in flight. */
    get pending() {
        return this.#pending !== null;
    }

    /**
     * Run `onCalling`, the `_onCalling` of a call, before the call: a result `false` blocks it. Without
     * `onCalling` the call is allowed. A refused or failed `onCalling` that cancelled the request in flight
     * sends the marked call.
     */
    calling(onCalling) {
        if (!onCalling) return true;
        let allowed = false;
        const outer = this.#calling;
        this.#calling = true;
        try {
            allowed = onCalling() !== false;
        } finally {
            this.#calling = outer;
            if (!allowed && !this.#inflight) this.#next();
        }
        return allowed;
    }

    /**
     * Send the call of `method` with `params` now, or mark it and discard the answer in flight, by the rule of
     * the class.
     * `perform(request)` sends it and applies the answer; `request` has `method`, `params`, `text` (the TYTX of
     * the parameters), `controller` (its AbortController, aborted by the removal of the node, the close of the
     * page or a `timeout`) and `ignored` (true after `cancel()` or a call made during the flight). `read()` gives `{method, params, perform}` of a
     * marked call when its request starts; without `read` the call keeps `method`, `params` and `perform`.
     * Returns the promise of `perform`, settled when the call has run; a call replaced by a later call, or a
     * marked call never sent, gives undefined.
     */
    submit(method, params, perform, read = () => ({method, params, perform})) {
        if (this.#inflight) {
            this.#inflight.ignored = true;
            this.#pending?.resolve(undefined);
            return new Promise((resolve, reject) => {
                this.#pending = {read, resolve, reject};
            });
        }
        // A call sent while another is marked follows a cancel made by its `_onCalling`: it is newer, the marked one is dropped.
        this.#pending?.resolve(undefined);
        this.#pending = null;
        return this.#start(method, params, perform);
    }

    /**
     * Run the synchronous call of `method` now: `perform()` sends it and returns its value, which this method
     * returns. It is never in flight for another call: nothing else runs while it waits. A request of the node
     * in flight, or a method outside the name syntax, is an error.
     */
    submitSync(method, perform) {
        if (this.#inflight) throw new Error('A synchronous call cannot start while a request of the node is in flight');
        if (!this.#nameSyntax.matches(method)) {
            throw new TypeError(`Method name must match ${this.#nameSyntax.pattern}, not ${JSON.stringify(method)}`);
        }
        return perform();
    }

    /** Start the request of the marked call, if any, with the method, parameters and `perform` its `read` gives now. */
    #next() {
        const pending = this.#pending;
        if (!pending) return;
        this.#pending = null;
        let result;
        try {
            const {method, params, perform} = pending.read();
            result = this.#start(method, params, perform);
        } catch (error) {
            result = Promise.reject(error);
        }
        result.then(pending.resolve, pending.reject);
    }

    #start(method, params, perform) {
        let text;
        try {
            text = toTytx(params);
        } catch (error) {
            return Promise.reject(error);
        }
        if (!this.#nameSyntax.matches(method)) {
            return Promise.reject(new TypeError(`Method name must match ${this.#nameSyntax.pattern}, not ${JSON.stringify(method)}`));
        }
        const controller = new AbortController();
        const record = {method, params, text, controller, ignored: false};
        record.view = Object.freeze({method, get params() { return fromTytx(text); }, sentAt: Date.now(),
            cancel: () => this.#cancel(record)});
        this.#inflight = record;
        // An abort ends the request at once: the marked call does not wait for an answer that is not applied.
        controller.signal.addEventListener('abort', () => this.#finish(record), {once: true});
        let result;
        try {
            result = Promise.resolve(perform(record));
        } catch (error) {
            result = Promise.reject(error);
        }
        result.then(() => this.#finish(record), () => this.#finish(record));
        return result;
    }

    #finish(record) {
        if (this.#inflight !== record) return;
        this.#inflight = null;
        this.#next();
    }

    #cancel(record) {
        if (this.#inflight !== record) return;
        record.ignored = true;
        this.#inflight = null;
        if (!this.#calling) this.#next();
    }
}

/** Whether `value` is a `==` expression (Q11.2). */
function isExpression(value) {
    return typeof value === 'string' && value.startsWith('==');
}

/**
 * Gramlot Source node: Builder's SourceBagNode plus the Data behavior Builder lacks.
 *
 * SET and GET remain Builder's and go through setRelativeData and getRelativeData, which apply
 * the null path rule (Q7): a read gives null, a write is an error. FIRE writes through
 * setRelativeData too, with the Gramlot reset rules.
 */
/**
 * The column formulas of a grid's nested struct, as `[struct.<field>.formula, text]`: the struct is
 * consumed into Data at installation, so its formula texts are activated on the grid node.
 */
function structFormulaCode(grid) {
    const items = [];
    const visit = bag => {
        for (const child of bag.getNodes()) {
            if (child.nodeTag === 'column' && typeof child.getAttr('formula') === 'string') {
                items.push([`struct.${child.getAttr('field')}.formula`, child.getAttr('formula')]);
            } else if ((child._getMeta('gridStruct') || child.nodeTag === 'colgroup') && child.staticValue instanceof SourceBag) visit(child.staticValue);
        }
    };
    if (grid.staticValue instanceof SourceBag) visit(grid.staticValue);
    return items;
}

/** Source attributes of the symbolic resolution, which never reach the DOM: the metadata of a node like `_anchor`. */
export const SYMBOLIC_ATTRIBUTES = ['_workspace', '_workspace_path', 'childname'];
/** The attributes of an iframe that name the Data paths that the page sends to the page in the frame. */
export const FRAME_DATA_ATTRIBUTES = ['publish_paths', 'copy_paths'];

/** The legacy `stringHash` of a text: 32-bit `h * 31 + code` over its UTF-16 units, as a positive number. */
export function stringHash(text) {
    let hash = 0;
    for (let index = 0; index < text.length; index++) hash = (((hash << 5) - hash) + text.charCodeAt(index)) | 0;
    return Math.abs(hash);
}

// Resolver captions are data even when their text starts with a pointer symbol.
export const resolverMenuLines = new WeakSet();

function literalMenuField(node, name, value) {
    if (node.nodeTag !== 'menuline') return false;
    if (name === 'caption') return resolverMenuLines.has(node) || typeof value !== 'string' || !value.startsWith('^');
    return ['tooltip','command'].includes(name);
}

/** The nearest node of `bag` whose `childname` is `name`: direct children first, then unnamed children's descendants. */
function namedChild(bag, name) {
    const nodes = bag.getNodes();
    const direct = nodes.find(node => node.getAttr('childname') === name);
    if (direct) return direct;
    for (const node of nodes) {
        if (node.getAttr('childname') != null || !(node.staticValue instanceof SourceBag)) continue;
        const found = namedChild(node.staticValue, name);
        if (found) return found;
    }
    return null;
}

export class GramlotBuilderBagNode extends SourceBagNode {
    #formState = null;
    #internal = null;

    /**
     * Replace each attribute value that is a Source node with its reference (`GramlotBuilder.reference`), as the
     * Python `reference_attributes`. The author can give a Source node as an attribute value at any time. The render
     * and the serialization call this method, so the Source carries only descriptors at that point (#241). The
     * replacement sends no event: the attribute keeps its meaning.
     */
    referenceAttributes() {
        const references = Object.fromEntries(Object.entries(this.getAttr())
            .filter(([, value]) => sourceTarget(value) instanceof SourceBagNode)
            .map(([name, value]) => [name, this.rootBuilder.reference(value)]));
        if (Object.keys(references).length) this.setAttr(references, false);
    }

    /**
     * Internal state of this node for its component or runtime (GC-225): a plain object, created on first read.
     * It is not reactive, not an attribute, not Data and not serialized. It holds plain values and component helper
     * instances that hold no Bag, BagNode or Source node and reach Data and structure by address; state an author may
     * read or bind goes to `#WORKSPACE` in Data.
     */
    get _internal() { return this.#internal ??= {}; }

    /** The local form lifecycle owned by the nearest marked Source ancestor. */
    get formState() {
        for (let owner = this; owner; owner = owner.parentNode) {
            if (owner.#formState && owner._getMeta('gramlot_component')?.parameters?.storepath) return owner.#formState;
            const step = owner.nodeTag === 'contentPane' && owner.parentNode?.nodeTag === 'stackContainer' &&
                owner.parentNode.getAttr('variant') === 'wizard';
            if (step || owner.getAttr('formId') != null || owner.getAttr('form') === true) {
                if (!owner.#formState) {
                    owner.#formState = new EditingSession(owner, this.rootBuilder.binding);
                    owner.#formState.initializeSubBag();
                }
                owner.#formState.rebind();
                return owner.#formState;
            }
        }
        return null;
    }

    saveChangedRows() { return saveGridRows(this); }

    getChangeset() { return gridChangeset(this); }

    editCollection(path) {
        const parent = this.parentNode?.formState;
        if (parent) {
            if (path !== parent.path && !path.startsWith(parent.path + '.')) throw new Error('An edited grid in a form must use data within that form.');
            return parent;
        }
        if (this.#formState && this.#formState.path !== path) throw new Error('An active grid editing session cannot change its storepath.');
        return this.#formState ??= new EditingSession(this, this.rootBuilder.binding, path);
    }

    get frame() {
        if (!['dialog','floatingPane'].includes(this.nodeTag)) throw new TypeError('frame accessor requires a window');
        const children = this.value instanceof SourceBag ? this.value.getNodes() : [];
        if (children.length) {
            if (children.length !== 1 || children[0].nodeTag !== 'framePane') throw new TypeError('A window requires exactly one framePane');
            return this.builder.wrapSource(children[0]);
        }
        return this.builder.wrapSource(this.builder.commandOnNode(this, 'framePane', null, {node_label:'frame'}));
    }
    requestClose(reason = 'application') {
        if (!['dialog','floatingPane'].includes(this.nodeTag)) throw new TypeError('requestClose requires a window');
        return this.rootBuilder.binding.gramlot.dom.getDomNode(this).requestClose(reason);
    }
    /** The `form=true` record pane of a linkedForm frame (legacy `form.record`). */
    get record() {
        if (this.nodeTag !== 'framePane') throw new TypeError('record accessor requires a form frame');
        const record = this.getChild('record');
        if (!record || record.getAttr('form') !== true) throw new TypeError('This frame has no form record');
        return this.builder.wrapSource(record);
    }
    /** frameGrid returns an ordinary frame; its grid remains an ordinary Source node. */
    get grid() {
        if (this.nodeTag === 'framePane') {
            const grid = this.staticValue instanceof SourceBag ? this.staticValue.getNode('center.grid') : null;
            if (!grid || grid.nodeTag !== 'grid') throw new TypeError('This frame has no central grid');
            return this.builder.wrapSource(grid);
        }
        return (attrs = {}) => this.builder.wrapSource(this.builder.commandOnNode(this, 'grid', null, attrs));
    }
    get toolbar() {
        if (this.nodeTag !== 'framePane') throw new TypeError('toolbar accessor requires framePane');
        const bar = this.staticValue instanceof SourceBag ? this.staticValue.getNode('top.bar') : null;
        if (!bar || bar.nodeTag !== 'menu') throw new TypeError('This frame has no toolbar');
        return this.builder.wrapSource(bar);
    }
    get top() { return this.frameRegion('top'); }
    get bottom() { return this.frameRegion('bottom'); }
    get left() { return this.frameRegion('left'); }
    get right() { return this.frameRegion('right'); }
    get center() { return this.frameRegion('center'); }
    frameRegion(region) {
        if (this.nodeTag !== 'framePane') throw new TypeError('Region accessors require framePane');
        const existing = this.value instanceof SourceBag
            ? this.value.getNodes().find(child => child.nodeTag === 'contentPane' && child.getAttr('region') === region) : null;
        if (existing) return this.builder.wrapSource(existing);
        const attrs = {region, node_label: region};
        if (region !== 'center') Object.assign(attrs, {display: 'flex', flex_direction: ['top', 'bottom'].includes(region) ? 'column' : 'row'});
        return this.builder.wrapSource(this.builder.commandOnNode(this, 'contentPane', null, attrs));
    }

    // Attributes ending in `_path` whose pointer symbol was already reported.
    #reportedPathPointers = new Set();
    // The texts of the inline code received with the Source, by the name InlineCompiler uses; null before activation.
    #activatedCode = null;
    #requests = null;
    #watches = new Map();

    /** The requests of this node (NodeRequests): the request in flight and the marked call of remote, dataRpc, dataRemote and remoteSource. */
    get requests() {
        return this.#requests ??= new NodeRequests(this.rootBuilder.nameSyntax);
    }

    /**
     * The inline code attributes of this node as `[name, text]`, under the names InlineCompiler uses:
     * `formula` of a dataFormula, `script` of a dataController, `_if`/`_else` of the four providers, the
     * `_onCalling`/`_onResult`/`_onError` of a dataRpc and the `_onCalling` of a dataRemote, `action` of a
     * button or a navigationList, `_if`/`_else`/`_onRemote`/`_onCalling` of a node whose `remote` is a string, every `connect_on<event>`,
     * every `==` attribute (canonical name) and a `==` node value (`''`). Script elements also retain
     * their literal executable text and URLs here for the live renderer's activation check.
     */
    codeAttributes() {
        const own = [...(CODE_ATTRIBUTES[this.nodeTag] ?? []),
            ...Object.entries(this.parentNode?._getMeta('gramlot_component')?.childParameters ?? {}).filter(([, spec]) => spec.inline).map(([name]) => name),
            ...(this._getMeta('gramlot_component')?.command ? ['action', '_ask_if'] : []),
            ...(typeof this.getAttr('remote') === 'string' ? REMOTE_CODE_ATTRIBUTES : [])];
        const items = [];
        for (const [name, value] of Object.entries(this.getAttr() ?? {})) {
            if (typeof value === 'string' && (own.includes(name) || name === 'validate_call' || name === 'validate__onResult' || name === 'validate_onAccept' || name === 'validate_onReject' || /^validate_\w+_if$/.test(name) || name.startsWith('connect_on') || name.startsWith('subscribe_') || name.startsWith('selfsubscribe_'))) items.push([name, value]);
        }
        for (const attribute of ['ask', '_ask']) {
            const spec = this.getAttr(attribute);
            if (spec && typeof spec === 'object') {
                for (const key of ['_if', 'askIf']) {
                    if (typeof spec[key] === 'string') items.push([`${attribute}.${key}`, spec[key]]);
                }
            }
        }
        for (const [name, value] of sourceAttributeItems(this.getAttr())) {
            if (isExpression(value)) items.push([name, value]);
            if (this.nodeTag === 'script' && typeof value === 'string') {
                const prefix = this.builder.constructor.dialectPrefixes.find(prefix => name.startsWith(prefix)) ?? '';
                if (['src', 'href', 'xlink:href', 'xlink_href', '_text'].includes(name.slice(prefix.length).toLowerCase())) items.push([name, value]);
            }
        }
        if (isExpression(this.staticValue) || this.nodeTag === 'script' && typeof this.staticValue === 'string') items.push(['', this.staticValue]);
        if (this._getMeta('gramlot_component')?.parameters?.structpath) items.push(...structFormulaCode(this));
        return items;
    }

    /**
     * Activate the inline code of this node: the current texts of its code attributes become the only
     * texts InlineCompiler runs for it. Called by GramlotBuilderBag.activateCode, from SourceHandler.prepareSource:
     * a text written later is not run. A code attribute holding a `^`/`=` pointer is an error, because
     * its text would come from Data.
     */
    activateCode() {
        const code = new Map();
        for (const [name, text] of this.codeAttributes()) {
            if (this.pointerType(text)) {
                throw new Error(`${this.nodeTag} '${this.label}': '${name}' is inline code and cannot be the pointer `
                    + `'${text}'; inline code is never read from Data`);
            }
            code.set(name, text);
        }
        for (const [name, text] of [...sourceAttributeItems(this.getAttr()), ['datapath', this.getAttr('datapath')]]) {
            if (pointerTransform(text)?.expression) code.set(name, text);
        }
        this.#activatedCode = code;
    }

    /** The text of the inline code `name` received with the Source, or null when it was not received. */
    activatedCode(name) {
        return this.#activatedCode?.get(name) ?? null;
    }

    /**
     * Declare the content of this element as the fragment `name` of a `@source` method: writes
     * `remote = name` and one `remote_<k> = v` per entry of `params` on this node; the control attributes
     * `_cachedRemote`, `_if`, `_else`, `_onRemote`, `_onCalling`, `_waitingMessage`, `_delay`, `_timing` and
     * `_userChanges` are
     * written as they are. Returns this node. `name` is a method name, matched by the name syntax of the
     * page builder (`nameSyntax` of `rootBuilder`), or a `^`/`=` pointer to it; any other name, or another
     * `_` parameter, is a TypeError.
     */
    remote(name, params = {}) {
        const syntax = this.rootBuilder.nameSyntax;
        if (typeof name !== 'string' || !(this.pointerType(name) || syntax.matches(name))) {
            throw new TypeError(`${this.nodeTag} '${this.label}': remote name must be a pointer or match `
                + `${syntax.pattern}, not ${JSON.stringify(name)}`);
        }
        const invalid = Object.keys(params).find(key => key.startsWith('_') && !REMOTE_CONTROLS.includes(key));
        if (invalid) {
            throw new TypeError(`${this.nodeTag} '${this.label}': remote parameter '${invalid}' is not accepted; `
                + `the control attributes are ${REMOTE_CONTROLS.join(', ')}`);
        }
        const attributes = {remote: name};
        for (const [key, value] of Object.entries(params)) {
            attributes[REMOTE_CONTROLS.includes(key) ? key : `remote_${key}`] = value;
        }
        this.setAttr(attributes);
        return wrapSource(this);
    }

    /** Publish to this node's selfsubscribe topics, as in the legacy Source API. */
    publish(topic, payload = {}) {
        return this.rootBuilder.binding.subscriptions.publishNode(this, topic, payload);
    }

    /** Builder's `^` pointers, except the attributes ending in `_path`, which hold a bare path. */
    pointers() {
        const datapath = this.getAttr('datapath');
        const dependencies = pointerTransform(datapath) ? pointerDependencies(this, datapath) : new Set();
        const result = super.pointers().filter(([name, pointer]) => !literalMenuField(this, name, pointer) && !dependencies.has(name) && !this.#isPathAttribute(name, pointer))
            .map(([name, pointer]) => [name, pointerTransform(pointer)?.pointer ?? pointer]);
        for (const name of dependencies) {
            const value = this.getAttr(name);
            if (this.pointerType(value) === '^') result.push(['datapath', pointerTransform(value)?.pointer ?? value]);
        }
        return result;
    }

    /**
     * Builder's items to resolve, with the Gramlot rules applied before Builder's runtimeValues:
     * an attribute ending in `_path` loses its pointer symbol; a pointer on a null path (Q7)
     * is resolved as null.
     */
    runtimeToEvaluate() {
        const items = super.runtimeToEvaluate();
        for (const [name, value] of items) {
            if (literalMenuField(this, name, value)) {
                items.set(name, new BagCbResolver(() => value));
                continue;
            }
            if (!this.pointerType(value)) continue;
            if (pointerTransform(value)) {
                if (typeof name !== 'string') throw new Error(`${this.nodeTag} '${this.label}': pointer suffixes belong to attributes; use format/mask for node text`);
                // Gramlot's empty variable context has no absolute Data path. Resolve
                // that structural state here; Builder receives an already typed value.
                if (this.absDatapath(value) === null) {
                    items.set(name, new BagCbResolver(() => resolvePointerAttribute(this, name)));
                }
                continue;
            }
            if (this.#isPathAttribute(name, value)) items.set(name, value.slice(1));
            else if (this.absDatapath(value) === null) items.set(name, null);
        }
        return items;
    }

    /**
     * The value of the attribute `name`; for an attribute ending in `_path` written as a pointer, the
     * bare path, with the one warning per declaration of the `_path` rule (the same check as
     * runtimeToEvaluate).
     */
    pathAttribute(name) {
        const value = this.getAttr(name);
        if (pointerTransform(value)) return resolvePointerAttribute(this, name);
        return this.pointerType(value) && this.#isPathAttribute(name, value) ? value.slice(1) : value;
    }

    /** Builder's read; null on a null path (Q7). */
    getRelativeData(path, defaultValue = null, options = {}) {
        if (this.absDatapath(path) === null) return null;
        return super.getRelativeData(path, defaultValue, options);
    }

    /** Builder's write; an error on a null path (Q7). */
    setRelativeData(path, value, options = {}) {
        this.#requireWritablePath(path);
        super.setRelativeData(path, value, options);
    }

    /** Write without any Data event (Bag doTrigger=false); an error on a null path (Q7). */
    PUT(path, value) {
        this.#requireWritablePath(path);
        this.data.setItem(this.absDatapath(path), value, null, '>', false, true, this, false, false);
    }

    /**
     * A fired write that always fires (Q8): the current value is reset to null silently, then written
     * with `fired`; a null value writes `true` (D4). The value is reset to null in a `finally`, also
     * when a recipient raises, and the error propagates (P12, R10). A `?attr` path fires the
     * attribute with the same rules and leaves the node value alone, as legacy `fireEvent`.
     * `attributes` are written on the Data node with the fired value, as legacy `setRelativeData`
     * with `fired` (a button's `fire` writes `modifier` and `_counter`, S12); they stay after the reset.
     */
    FIRE(path, value = true, attributes = null) {
        if (value === null) value = true;
        this.#requireWritablePath(path);
        const absolute = this.absDatapath(path);
        if (absolute.includes('?')) {
            this.#fireAttribute(absolute, value);
            return;
        }
        this.data.getNode(absolute)?.setValue(null, false);
        try {
            this.fireEvent(path, value, {attributes});
        } finally {
            this.data.getNode(absolute)?.setValue(null, false);
        }
    }

    /**
     * FIRE of the attribute `attr` of `target?attr`: silent reset of the attribute, the write of the
     * attribute alone with `fired` (the node value is kept; a missing node is created with null), then
     * the silent reset to null in a `finally`.
     */
    #fireAttribute(absolute, value) {
        const [target, attr] = absolute.split('?', 2);
        const data = this.data;
        data.getNode(target)?.setAttr({[attr]: null}, false);
        try {
            const existing = data.getNode(target);
            if (existing) existing.setValue(existing.staticValue, true, {[attr]: value}, true, true, true, true);
            else data.setItem(target, null, {[attr]: value}, '>', true, true, true, true);
        } finally {
            data.getNode(target)?.setAttr({[attr]: null}, false);
        }
    }

    /**
     * FIRE after `delay` ms. A null path (Q7) is an error at the call, not inside the timer. The timer
     * is tracked on the node's NodeBinding when the node has one, so the close of the node cancels it;
     * the returned function cancels it as well. As legacy `fireAfter` (`genro.js:1216`), a call
     * cancels the fire still pending for the same absolute path, whichever node scheduled it: the
     * registry is the page's BindingRuntime. A node without a page runtime has no registry.
     */
    FIRE_AFTER(path, value = true, delay = 10) {
        this.#requireWritablePath(path);
        const runtime = this.rootBuilder?.binding ?? null;
        const binding = runtime?.bindingFor(this) ?? null;
        if (runtime) return runtime.fireAfter(this.absDatapath(path), delay, binding, () => this.FIRE(path, value));
        const timer = setTimeout(() => this.FIRE(path, value), delay);
        return () => clearTimeout(timer);
    }

    /**
     * Legacy `watch` (`gnrdomsource.js:1937`): poll `conditionCb` every `delay` ms (default 200). When it is
     * already true, `action` runs at once; otherwise the first poll that finds it true stops the watch, then
     * runs `action`. A second `watch` with the same `watchId` replaces the first. `action` may be null: a
     * `conditionCb` that works and returns false then runs until `unwatch`. The watches of a node stop when
     * the node closes (the timer is tracked on its NodeBinding, as `FIRE_AFTER`).
     */
    watch(watchId, conditionCb, action = null, delay = 200) {
        delay = delay || 200;
        this.unwatch(watchId);
        if (conditionCb()) {
            action?.();
            return;
        }
        const binding = this.#openBinding();
        const timer = setInterval(() => {
            if (!conditionCb()) return;
            this.unwatch(watchId);
            action?.();
        }, delay);
        const release = binding?.track(() => clearInterval(timer)) ?? null;
        this.#watches.set(watchId, () => {
            clearInterval(timer);
            release?.();
        });
    }

    /** Legacy `unwatch` (`gnrdomsource.js:1930`): stop the watch `watchId` of this node; an unknown id does nothing. */
    unwatch(watchId) {
        const stop = this.#watches.get(watchId);
        if (!stop) return;
        this.#watches.delete(watchId);
        stop();
    }

    /**
     * Legacy `fireNode` (`gnrdomsource.js:179`): run now the provider of this node (`dataFormula`,
     * `dataController`, `dataRpc`, `dataRemote`) with `runKwargs` merged over its arguments, trigger kind
     * `fireNode`. Returns what `invoke` returns (the promise of a `dataRpc`). A node without a provider is
     * an error; a node without an open NodeBinding runs nothing, as a closed provider.
     */
    fireNode(runKwargs = {}) {
        const binding = this.#openBinding();
        if (binding === null) return undefined;
        const [provider] = binding.providers;
        if (!provider) throw new Error(`fireNode: '${this.label}' has no provider`);
        return provider.invoke({kind: 'fireNode', change: null, runKwargs});
    }

    /** The open NodeBinding of this node; null for a node outside a Source or without one. */
    #openBinding() {
        if (this.parentBag === null) return null;
        return this.rootBuilder?.binding?.bindingFor(this) ?? null;
    }

    /**
     * Builder's absDatapath, keeping `?attr` on symbolic paths. `row` is the row context of `#ROW`:
     * the key (label) of the row inside the collection at the `storepath` of the nearest node that
     * declares one; it is ignored by any other path. `#ROW` without a row context is an error.
     */
    absDatapath(path, {row = null} = {}) {
        path = pointerTransform(path)?.pointer ?? path;
        const bare = this.pointerType(path) ? path.slice(1) : path;
        if (bare.startsWith('#') && bare.indexOf('?') !== bare.lastIndexOf('?')) throw new Error(`a symbolic path has one ?attr suffix at most: ${path}`);
        if (bare === '#ROW' || bare.startsWith('#ROW.') || bare.startsWith('#ROW?')) return this.#rowDatapath(bare, row, path);
        if (bare.startsWith('#') && bare.includes('?')) {
            const [target, attr] = bare.split('?', 2);
            const resolved = super.absDatapath(target);
            return resolved === null ? null : `${resolved}?${attr}`;
        }
        return super.absDatapath(path);
    }

    /**
     * Builder's datapath climb, reading a pointer datapath from Data (variable datapath).
     * A datapath that makes the path symbolic (`#<id>`, `#FORM`, `#ANCHOR`), written or read
     * from Data, is resolved from the parent of the node that carries it.
     */
    _composeRelativeDatapath(path, raw) {
        let current = this;
        while (current !== null && path.startsWith('.')) {
            let datapath = current.getAttr('datapath');
            if (this.pointerType(datapath)) {
                datapath = this.#variableDatapath(current, datapath);
                if (datapath === null) return null;
            }
            if (datapath !== null && datapath !== undefined) {
                path = path === '.' ? datapath : datapath + path;
            }
            if (path.startsWith('#')) return current.parentNode._resolveSymbolicDatapath(path, raw);
            current = current.parentNode;
        }
        if (path.startsWith('.')) {
            throw new Error(`unresolved relative datapath: ${raw}`);
        }
        return path;
    }

    /** An empty variable datapath gives a null path. */
    _finalizeAbsPath(path, attr) {
        return path === null ? null : super._finalizeAbsPath(path, attr);
    }

    /**
     * Symbolic resolution of `#<head>[.relpath]`, in the legacy order: `#ROW`, `#WORKSPACE`,
     * `#DATA`, then a start node (`#FORM`, `#ANCHOR`, `#<nodeId>`, `#/<childpath>`, each with an
     * optional `/<childpath>`), from which `relpath` is resolved relatively.
     */
    _resolveSymbolicDatapath(path, raw) {
        const symbolic = path.slice(1);
        const dot = symbolic.indexOf('.');
        const head = dot === -1 ? symbolic : symbolic.slice(0, dot);
        const relpath = dot === -1 ? '' : symbolic.slice(dot + 1);
        if (head === 'ROW') throw new Error(`#ROW: no row context for ${raw}`);
        if (head === 'WORKSPACE') {
            const base = this.#workspaceDatapath(raw);
            return relpath ? `${base}.${relpath}` : base;
        }
        if (head === 'DATA') {
            if (!relpath) throw new Error(`#DATA requires a path: ${raw}`);
            return relpath;
        }
        return this.#symbolicNode(head, raw).absDatapath(relpath ? `.${relpath}` : '.');
    }

    /**
     * The node reached by a child path from this node, as legacy `getChild`: the segments are
     * separated by `/`; `parent` moves to the parent node, `#<nodeId>` (also `#FORM`, `#ANCHOR`) to the
     * node of that symbol seen from the current node, any other segment to the nearest descendant whose
     * `childname` is the segment (direct children first; a named node hides its descendants). Null when
     * a step finds no node.
     */
    getChild(childpath) {
        let node = this;
        for (const segment of childpath.split('/')) {
            if (segment === 'parent') node = node.parentNode;
            else if (segment.startsWith('#')) node = node.#symbolicNode(segment.slice(1), childpath);
            else {
                this.#dependOn(`childname:${segment}`);
                node = node.staticValue instanceof SourceBag ? namedChild(node.staticValue, segment) : null;
            }
            if (!node) return null;
            this.#dependOn(node);
        }
        return node;
    }

    /**
     * The name of the private Data area of this node: the `_workspace` string value, or for `true`
     * the nodeId, else the tag followed by a hash of the node's Source path, as legacy. A node that
     * declares no `_workspace` has the name it would have with `_workspace=true`.
     */
    get workspaceName() {
        const value = this.getAttr('_workspace') ?? true;
        if (value === true) return this.getAttr('nodeId') ?? `${this.nodeTag}_${stringHash(this.fullpath)}`;
        if (typeof value === 'string' && value) return value;
        throw new TypeError(`${this.nodeTag} '${this.label}': _workspace must be true or a name, not ${value}`);
    }

    /**
     * The private Data area of this node, as `#WORKSPACE` sees it from the node that owns it:
     * `_workspace_path` resolved from this node, else `_gramlot.workspace.<workspaceName>`. A component
     * keeps its private states under the area of its own node, addressed by path.
     */
    get workspaceDatapath() {
        const explicit = this.getAttr('_workspace_path');
        return explicit == null ? `_gramlot.workspace.${this.workspaceName}` : this.absDatapath(explicit);
    }

    /** `#WORKSPACE`: the private Data area of the nearest node with `_workspace`. */
    #workspaceDatapath(raw) {
        const owner = this.attributeOwnerNode('_workspace');
        if (!owner) throw new Error(`#WORKSPACE: no ancestor with _workspace for ${raw}`);
        return owner.workspaceDatapath;
    }

    /**
     * The inverse of `#ROW.<field>`: `{row, field}` when the absolute Data path `path` is a direct field of
     * a row of the collection at the `storepath` of the nearest node that declares one, as `#ROW.<field>`
     * gives it for that row key and `rowMode`; null for any other path.
     */
    rowField(path) {
        const owner = this.attributeOwnerNode('storepath');
        if (!owner) throw new Error(`#ROW: no ancestor with storepath for ${path}`);
        const prefix = `${owner.absDatapath(owner.getAttr('storepath'))}.`;
        const match = path.startsWith(prefix) ? /^([^.?]+)[.?]([^.?]+)$/.exec(path.slice(prefix.length)) : null;
        if (!match) return null;
        const [, row, field] = match;
        return this.absDatapath(`#ROW.${field}`, {row}) === path ? {row, field} : null;
    }

    /** `#ROW[.field][?attr]` for the row `row` of the nearest node with `storepath`, following its `rowMode`. */
    #rowDatapath(bare, row, raw) {
        if (row === null) throw new Error(`#ROW: no row context for ${raw}`);
        const owner = this.attributeOwnerNode('storepath');
        if (!owner) throw new Error(`#ROW: no ancestor with storepath for ${raw}`);
        const mode = owner.getAttr('rowMode');
        if (mode !== 'values' && mode !== 'attributes') throw new Error(`#ROW: rowMode must be 'values' or 'attributes' for ${raw}`);
        const rowpath = `${owner.absDatapath(owner.getAttr('storepath'))}.${row}`;
        let [rest, attr = null] = bare.slice('#ROW'.length).split('?', 2);
        if (mode === 'attributes' && rest) {
            const field = rest.slice(1);
            if (field.includes('.') || attr !== null) throw new Error(`#ROW: a row in rowMode 'attributes' has only attribute fields: ${raw}`);
            return `${rowpath}?${field}`;
        }
        return `${rowpath}${rest}${attr === null ? '' : `?${attr}`}`;
    }

    /**
     * The start node of a symbolic head, as legacy `nodeById`: `/<childpath>` from the nearest ancestor
     * with a nodeId, through the `childname`s of the nodes in between; otherwise `<symbol>[/<childpath>]`
     * where the symbol is `FORM`, `ANCHOR` or a nodeId of the page (R06: the nodeId map of the runtime).
     */
    #symbolicNode(head, raw) {
        let node, childpath;
        if (head.startsWith('/')) {
            childpath = head.slice(1);
            node = this;
            while (node && node.getAttr('nodeId') == null) {
                if (node.getAttr('childname') != null) childpath = `${node.getAttr('childname')}/${childpath}`;
                node = node.parentNode;
            }
            if (!node) throw new Error(`#/: no ancestor with a nodeId for ${raw}`);
        } else {
            const slash = head.indexOf('/');
            const symbol = slash === -1 ? head : head.slice(0, slash);
            childpath = slash === -1 ? '' : head.slice(slash + 1);
            if (symbol === 'FORM') node = this._findMarkedDatapathAncestor(true, false, raw);
            else if (symbol === 'ANCHOR') node = this._findMarkedDatapathAncestor(false, true, raw);
            else {
                this.#dependOn(`id:${symbol}`);
                const runtime = this.rootBuilder?.binding;
                if (!runtime && !this.rootBuilder) throw new Error(`#<id>: cannot resolve ${raw} on a node without builder`);
                node = runtime ? runtime.nodeIds.get(symbol) : this.rootBuilder.source.getNodeByAttr('nodeId', symbol);
                if (!node) throw new Error(`#<id>: cannot resolve ${raw}`);
                this.#dependOn(node);
            }
        }
        if (!childpath) return node;
        const child = node.getChild(childpath);
        if (!child) throw new Error(`#<id>: no child '${childpath}' for ${raw}`);
        return child;
    }

    /** Record, for the NodeBinding whose registrations are being resolved, that the resolution read `key`. */
    #dependOn(key) {
        this.rootBuilder?.binding?.dependOn(key);
    }

    /**
     * The datapath read from Data for a pointer datapath, or null when empty. The pointer is read in
     * the context of the carrier's parent; the value counts as if written in place of the pointer.
     */
    #variableDatapath(carrier, pointer) {
        if (pointerTransform(pointer)) {
            const value = resolvePointerAttribute(carrier, 'datapath', carrier.parentNode);
            return value == null || value === '' ? null : value;
        }
        const path = carrier.parentNode.absDatapath(pointer);
        if (path === null) return null;
        const value = this.data.getItem(path);
        return value === null || value === undefined || value === '' ? null : value;
    }

    /** Whether `name` ends in `_path`; a pointer there loses its symbol, with one warning per attribute. */
    #isPathAttribute(name, value) {
        if (pointerTransform(value)) return false;
        if (typeof name !== 'string' || !name.endsWith('_path')) return false;
        if (!this.#reportedPathPointers.has(name)) {
            this.#reportedPathPointers.add(name);
            console.warn(`${this.nodeTag} '${this.label}': '${name}' holds a bare Data path; `
                + `the pointer symbol of '${value}' is removed`);
        }
        return true;
    }

    /** A write on a null path (Q7) is an error naming the node and the path. */
    #requireWritablePath(path) {
        if (this.absDatapath(path) === null) {
            throw new Error(`${this.nodeTag} '${this.label}': write on a null path: '${path}'`);
        }
    }
}

export const SOURCE_MARKER = /::\[[a-zA-Z]+(?:-[a-zA-Z0-9]+)*(?:\/[^\[\]\r\n]+)?\]$/;

function localize(value, localizer) {
    if (typeof value !== 'string' || /^[=^]/.test(value)) return value;
    const marker = SOURCE_MARKER.exec(value);
    if (!marker) return value;
    const translated = localizer?.(value);
    if (translated == null || translated === '') return value.slice(0, marker.index);
    if (typeof translated !== 'string') throw new TypeError('localizer must return a string or null');
    return translated;
}

// Internal only. Substituted values may themselves end in a source marker.
class RenderedText {
    constructor(text) {
        if (typeof text !== 'string') throw new TypeError('A rendered RPC template must be a string');
        this.text = text;
    }
}

export function resultLocalizer(lookup) {
    return (marked, values) => {
        if (typeof marked !== 'string' || !SOURCE_MARKER.test(marked) || /^[=^]/.test(marked))
            throw new TypeError('An RPC template requires a qualified literal');
        if (values === null || typeof values !== 'object' ||
                ![Object.prototype, null].includes(Object.getPrototypeOf(values)))
            throw new TypeError('RPC template values must be a mapping');
        return new RenderedText(lookup(marked, values));
    };
}

/** Project marked Data values without touching keys, resolver payloads or the original Bag. */
export function localizeData(value, localizer) {
    if (value instanceof RenderedText) return value.text;
    if (value instanceof Bag) {
        const wire = new value.constructor();
        wire._nodeFlattener = function* (signKey = null, expiresIn = null) {
            let current;
            const include = node => { current = node; return true; };
            for (const row of value._nodeFlattener(signKey, expiresIn, include))
                yield localizedRow(row, current, localizer);
        };
        return wire;
    }
    if (Array.isArray(value)) return value.map(item => localizeData(item, localizer));
    if (value !== null && typeof value === 'object' &&
            [Object.prototype, null].includes(Object.getPrototypeOf(value)))
        return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localizeData(v, localizer)]));
    return localize(value, localizer);
}

function localizedRow(row, node, localizer) {
    const project = (raw, encoded) => {
        if (typeof raw === 'string' || raw instanceof RenderedText) {
            const text = raw instanceof RenderedText ? raw.text : localize(raw, localizer);
            if (text === raw) return encoded;
            return text.includes('::') ? text + '::T' : text;
        }
        if (raw instanceof Bag) return localizeData(raw, localizer);
        if (Array.isArray(raw)) return raw.map((v, i) => project(v, encoded[i]));
        if (raw !== null && typeof raw === 'object' &&
                [Object.prototype, null].includes(Object.getPrototypeOf(raw)))
            return Object.fromEntries(Object.entries(raw).map(([k,v]) => [k, project(v, encoded[k])]));
        return encoded;
    };
    if (!(node.staticValue instanceof Bag) && !node.resolver)
        row[3] = project(node.staticValue, row[3]);
    for (const key of Object.keys(row[4])) {
        const raw = node.attr[key];
        if (node instanceof GramlotBuilderBagNode && typeof raw !== 'string' && !(raw instanceof Bag)) continue;
        row[4][key] = project(raw, row[4][key]);
    }
    return row;
}

/** Gramlot Source Bag: every node it creates is a GramlotBuilderBagNode. */
export class GramlotBuilderBag extends SourceBag {
    /** Use the same document Builder as the nodes in this Bag. */
    get rootBuilder() { return this.root._builder; }

    get nodeClass() {
        return GramlotBuilderBagNode;
    }

    /** Project authorized Source and marked Data. Keep resolver encodings intact. */
    *_prepareNodes(auth, localizer, signKey = null, expiresIn = null) {
        const excluded = new Set();
        const allowed = node => {
            const rule = node.getAttr('auth') ?? null;
            if (rule === null) return true;
            if (typeof rule !== 'string') {
                throw new TypeError(`${node.nodeTag} '${node.label}': 'auth' must be a string rule, not ${typeof rule}`);
            }
            if (auth(rule) === null) return true;
            excluded.add(node);
            return false;
        };
        this.referenceAttributes(auth === null ? null : allowed);
        let current;
        const include = node => {
            current = node;
            return !excluded.has(node);
        };
        for (const row of this._nodeFlattener(signKey, expiresIn, include)) {
            if (current instanceof GramlotBuilderBagNode && auth !== null) delete row[4].auth;
            yield localizedRow(row, current, localizer);
        }
    }

    /** Assign target IDs before the first row, including backward references. */
    referenceAttributes(condition = null) {
        for (const node of this.getNodes()) {
            if (condition !== null && !condition(node)) continue;
            node.referenceAttributes();
            if (node.staticValue instanceof GramlotBuilderBag) node.staticValue.referenceAttributes(condition);
        }
        return this;
    }

    /** Activate the inline code of every node, nested Source branches included (GramlotBuilderBagNode.activateCode); returns this. */
    activateCode() {
        for (const node of this.getNodes()) {
            node.activateCode();
            if (node.staticValue instanceof GramlotBuilderBag) node.staticValue.activateCode();
        }
        return this;
    }
}

// GramlotBuilderBag travels on the TYTX wire as "::X" with __cls "GramlotBuilderBag":
// its name joins the subtype dictionary of its type, as Builder does for SourceBag.
// The name already owned by another class is a collision.
if ((getSubtypeDict(GramlotBuilderBag.tytxSuffix).GramlotBuilderBag ?? GramlotBuilderBag) !== GramlotBuilderBag) {
    throw new Error("TYTX subtype name 'GramlotBuilderBag' is already registered for another class");
}
setSubtypeDict(GramlotBuilderBag.tytxSuffix, {...getSubtypeDict(GramlotBuilderBag.tytxSuffix), GramlotBuilderBag});
