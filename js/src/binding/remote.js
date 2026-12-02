import {invokeHook} from './hooks.js';
import {toTytx} from '@genrojs/tytx';
import {TriggerTimers} from './providers.js';
import {objectExtract} from '../object-extract.js';

/**
 * The `remote` attribute of a Source node (GC-095 §105): the content of the element is the fragment of a
 * `@source` method, requested through `gramlot.src.mountRemote` when the node starts and again when a
 * `^` pointer of `remote` or of a `remote_<k>` parameter changes. Owned by the node's NodeBinding. The
 * requests follow the rule of `node.requests` (NodeRequests): one in flight; a change during the flight sets a
 * flag, the answer is then discarded, and the node reads its attributes again and requests the fragment for
 * the current parameters; the removal of the node cancels them (P24).
 *
 * The control attributes: `_cachedRemote` (no call when name and parameters equal those of the request in
 * flight, or of the fragment mounted last when none is in flight), `_if` (inline, false → no call, and `_else`
 * runs when present; a readiness condition that never cancels a request), `_onCalling` (inline, before the
 * call; `false` makes no call), `_onRemote` (inline, after the fragment is mounted), `_waitingMessage` (a layer
 * with a message over the element while the request runs), `_delay` (ms of debounce
 * of a Data change), `_timing` (seconds between two calls) and `_userChanges` (only the changes of level
 * `node` call). The inline code has the parameters as locals and `this` = the node. The parameter
 * `sendInheritedAttributes` sends `node.getInheritedAttributes()` as `_inheritedAttributes`: the server
 * builds the fragment on a root that carries them.
 */
export class RemoteBinding {
    #binding;
    #timers;
    #closed = false;
    // The name and TYTX parameters of the fragment mounted last on the node, whoever requested it.
    #lastName = null;
    #lastParams = null;

    constructor(binding) {
        this.#binding = binding;
        this.#timers = new TriggerTimers(binding);
    }

    get binding() { return this.#binding; }
    get node() { return this.binding.node; }
    get closed() { return this.#closed || this.binding.closed; }

    /** Removing the declaration releases scheduled calls; an in-flight fragment keeps the node request contract. */
    close() {
        this.#closed = true;
        this.#timers.cancel();
    }

    /** Start `_timing` again from its current value: called at every registration of the node's pointers. */
    register() {
        this.#timers.startTiming(this.#control('_timing'), () => this.trigger());
    }

    /**
     * A Data change of `remote` or of a `remote_<k>` parameter: `_userChanges` lets only the level `node`
     * through; `_delay` debounces, the last change wins and the parameters are read when the call starts.
     */
    receive(change) {
        if (this.#control('_userChanges') && change.level !== 'node') return;
        const delay = this.#control('_delay');
        if (delay > 0) this.#timers.debounce(delay, () => this.trigger());
        else this.trigger();
    }

    /** Runtime-owned triggers report failures; explicit update callers still receive rejection. */
    trigger() {
        void this.update().catch(error => {
            if (!this.closed) this.binding.runtime.reportError(error, 'Content could not be loaded');
        });
    }

    /**
     * Request the fragment for the current parameters. Nothing happens before the node's `start` step,
     * on a closed node, or when `_if`, `_cachedRemote` or `_onCalling` stop the call. A call made while a
     * request is in flight sets the flag of NodeRequests: when the answer arrives, it is discarded, and the node
     * reads its attributes again from the current Data, evaluates `_if` (false: `_else` runs) and
     * `_cachedRemote` again, and sends the new request. A discarded answer, or a call replaced by a later call,
     * resolves without `_onRemote`. A failure of the request, a method name outside the syntax included, rejects with an error
     * naming the node, its cause attached.
     */
    async update() {
        if (this.closed || !this.binding.hasStamp('start')) return;
        const node = this.node;
        let call = this.#read();
        if (!this.#ready(call)) return;
        let mounted;
        try {
            if (call.attrs._cachedRemote && this.#cached(call.name, toTytx(call.params))) return;
            const onCalling = node.getAttr('_onCalling');
            if (!node.requests.calling(onCalling ? () => this.#inline('_onCalling', onCalling, onCalling, call.params) : null)) return;
            const hide = this.#showWaiting(call.attrs._waitingMessage);
            const src = this.binding.runtime.gramlot.src;
            const perform = request => src.mountRemote(node, this.binding, request);
            // The request of a marked call: the attributes are read again when it starts.
            const read = () => {
                call = this.#read();
                return {method: call.name, params: call.params, perform: request => this.#ready(call)
                    && !(call.attrs._cachedRemote && this.#mounted(call.name, request.text)) ? perform(request) : false};
            };
            try { mounted = await node.requests.submit(call.name, call.params, perform, read); }
            finally { hide(); }
        } catch (error) {
            throw new Error(`${node.nodeTag} '${node.label}': remote '${call.name}' failed: ${error.message}`, {cause: error});
        }
        const onRemote = node.getAttr('_onRemote');
        if (!this.closed && mounted && onRemote) await this.#inline('_onRemote', onRemote, onRemote, call.params);
    }

    /** The current call of the node: the name of `remote`, its parameters and the runtime attributes. */
    #read() {
        const node = this.node;
        const [, attrs] = node.rootBuilder.runtimeValues(node);
        const params = objectExtract(attrs, 'remote_*', {pop: false});
        // As legacy: the server builds the fragment on a root that carries the inherited attributes.
        if (objectExtract(params, 'sendInheritedAttributes').sendInheritedAttributes) {
            params._inheritedAttributes = node.getInheritedAttributes();
        }
        return {name: attrs.remote, params, attrs};
    }

    /** Whether the `_if` of the node lets `call` through; a false `_if` runs `_else` with the parameters. */
    #ready(call) {
        const condition = this.node.getAttr('_if');
        if (!condition || this.#inline('_if', condition, `return (${condition})`, call.params)) return true;
        const otherwise = this.node.getAttr('_else');
        if (otherwise) this.#inline('_else', otherwise, otherwise, call.params);
        return false;
    }

    /**
     * Record the fragment `mountRemote` mounted on the node, with its method and the TYTX of its parameters:
     * `_cachedRemote` compares with it. A fragment requested from code replaces the record too.
     */
    fragmentMounted(method, text) {
        this.#lastName = method;
        this.#lastParams = text;
    }

    /** Whether `name` and `text` equal the request in flight, or the fragment mounted last when none is in flight. */
    #cached(name, text) {
        const inflight = this.node.requests.inflight;
        if (inflight) return inflight.method === name && toTytx(inflight.params) === text;
        return this.#mounted(name, text);
    }

    /** Whether `name` and `text` equal the fragment mounted last. */
    #mounted(name, text) {
        return name === this.#lastName && text === this.#lastParams;
    }

    /**
     * `_waitingMessage`, as legacy (`gnrdomsource.js:1820`): while the request runs, a layer with the message
     * (`'Loading content'` for `true`) covers the element of the node, which is marked `aria-busy`. A static
     * element is positioned for the time of the layer. Returns the function that removes the layer.
     */
    #showWaiting(message) {
        // An element is missing only before the node's first build, when no request starts.
        const element = message ? this.binding.runtime.gramlot.dom.getDomNode(this.node) : null;
        if (!element) return () => {};
        const document = element.ownerDocument;
        const layer = document.createElement('div');
        layer.className = 'gramlot-waiting-layer';
        layer.setAttribute('role', 'status');
        const text = document.createElement('div');
        text.className = 'gramlot-waiting-message';
        text.textContent = message === true ? 'Loading content' : String(message);
        layer.append(text);
        const positioned = document.defaultView.getComputedStyle(element).position === 'static';
        if (positioned) element.classList.add('gramlot-waiting-host');
        element.setAttribute('aria-busy', 'true');
        element.append(layer);
        return () => {
            layer.remove();
            element.removeAttribute('aria-busy');
            if (positioned) element.classList.remove('gramlot-waiting-host');
        };
    }

    /** The current value of a control attribute: a pointer is read from Data. */
    #control(name) {
        const [, attrs] = this.node.rootBuilder.runtimeValues(this.node);
        return attrs[name] ?? null;
    }

    #inline(attr, code, source, params) {
        if (attr === '_onRemote') return invokeHook(this.binding.runtime, this.node, attr, code, params);
        return this.binding.runtime.inlineCompiler.compile(this.node, attr, code, Object.keys(params), source)(params);
    }
}
