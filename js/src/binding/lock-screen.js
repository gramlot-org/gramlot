const OPTION_KEYS = new Set(['nodeId', 'delay', 'message']);
// The delay of the layer when `_lockScreen` gives none, as legacy `genro.lockScreen`.
const DEFAULT_DELAY = 200;

/**
 * The `_lockScreen` of a `dataRpc` (#186), as legacy `genro.lockScreen`. One instance per page, owned by its
 * BindingRuntime (`runtime.lockScreen`).
 *
 * A lock covers an element: the element of the Source node `nodeId`, or the root of the page. At the start of
 * the call, at once, the element gets `inert` and the class `gramlot-locked`, and the element that had the focus
 * is kept. After `delay` ms (default 200), if the lock is still on, a layer with `message` covers the element.
 * The locks of an element are counted by reason, as legacy `_lockingElements`: when the last one ends, `inert`,
 * the class and the layer go, and the kept element gets the focus back if it is still in the document.
 */
export class LockScreen {
    #runtime;
    // element → {reasons: Map(reason → timer), focus, layer, positioned}
    #locks = new Map();

    constructor(runtime) {
        this.#runtime = runtime;
    }

    get runtime() { return this.#runtime; }

    /**
     * Lock the element of `options` for `reason` and return the function that ends this lock. `options` is
     * `true` or `{nodeId, delay, message}`; any other key, or a `nodeId` without an element, is an error.
     */
    lock(reason, options) {
        const {nodeId = null, delay = DEFAULT_DELAY, message = null} = options === true ? {} : options;
        const unknown = Object.keys(options === true ? {} : options).find(key => !OPTION_KEYS.has(key));
        if (unknown) throw new TypeError(`_lockScreen does not accept '${unknown}'`);
        const element = this.#element(nodeId);
        let state = this.#locks.get(element);
        if (!state) {
            state = {reasons: new Map(), focus: element.ownerDocument.activeElement, layer: null, positioned: false};
            this.#locks.set(element, state);
            element.setAttribute('inert', '');
            element.classList.add('gramlot-locked');
        }
        const show = () => this.#showLayer(element, state, message);
        state.reasons.set(reason, delay > 0 ? setTimeout(show, delay) : null);
        if (!(delay > 0)) show();
        return () => this.#release(element, state, reason);
    }

    /** The element of the Source node `nodeId`, or the root of the page when `nodeId` is null. */
    #element(nodeId) {
        if (nodeId === null) return this.runtime.renderer.destination;
        const node = this.runtime.nodeIds.get(nodeId);
        const element = node ? this.runtime.gramlot.dom.getDomNode(node) : null;
        if (!element) throw new Error(`_lockScreen: no element for nodeId '${nodeId}'`);
        return element;
    }

    /** The layer over `element`, as the layer of `_waitingMessage`; one for each element. */
    #showLayer(element, state, message) {
        if (state.layer) return;
        const document = element.ownerDocument;
        const layer = document.createElement('div');
        layer.className = 'gramlot-waiting-layer gramlot-lock-layer';
        layer.setAttribute('role', 'status');
        if (message != null) {
            const text = document.createElement('div');
            text.className = 'gramlot-waiting-message';
            text.textContent = String(message);
            layer.append(text);
        }
        state.positioned = document.defaultView.getComputedStyle(element).position === 'static';
        if (state.positioned) element.classList.add('gramlot-waiting-host');
        element.setAttribute('aria-busy', 'true');
        element.append(layer);
        state.layer = layer;
    }

    #release(element, state, reason) {
        clearTimeout(state.reasons.get(reason));
        state.reasons.delete(reason);
        if (state.reasons.size) return;
        this.#locks.delete(element);
        element.removeAttribute('inert');
        element.classList.remove('gramlot-locked');
        if (state.layer) {
            state.layer.remove();
            element.removeAttribute('aria-busy');
            if (state.positioned) element.classList.remove('gramlot-waiting-host');
        }
        if (state.focus?.isConnected) state.focus.focus();
    }
}
