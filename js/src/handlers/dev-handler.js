/* @ts-self-types="./dev-handler.d.ts" */
/**
 * The development tools of one Gramlot page (`gramlot.dev`).
 *
 * @module
 */
import {Handler} from './handler.js';

// The import map of the page resolves this name. A bundler does not follow an import of a name that is not
// a literal: a bundle of the core sources does not contain the tool.
const INSPECTOR_MODULE = '@gramlot/gramlot/tools/inspector';

// A rendering canvas has its own document but inspects the same owning page.
export function connectInspectorShortcut(target, dev) {
    const keydown = event => {
        if (!event.ctrlKey || !event.shiftKey || event.altKey || event.metaKey || event.isComposing) return;
        const key = event.key.toLowerCase();
        if (key !== 'd' && key !== 'i') return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) void dev.openInspector();
    };
    target.addEventListener('keydown', keydown, true);
    return () => target.removeEventListener('keydown', keydown, true);
}

/** The development tools of one Gramlot page. */
export class DevHandler extends Handler {
    #document;
    #inspector = null;
    #disconnectShortcut;

    constructor(gramlot, document, keyTarget = document) {
        super(gramlot);
        this.#document = document;
        this.#disconnectShortcut = connectInspectorShortcut(keyTarget, this);
    }

    /**
     * Open the inspector of this page, as legacy `genro.dev.openInspector`. This call loads the optional tool
     * `@gramlot/gramlot/tools/inspector`: the page that never calls it does not load the tool. The inspector
     * shows the Data and the Source of this page. A call with the inspector open adds no second inspector.
     * Resolves to the element `gramlot-tools-inspector`.
     */
    async openInspector() {
        await import(INSPECTOR_MODULE);
        if (this.gramlot.state === 'disposed') throw new Error('Inspector page was disposed');
        // The close command of the inspector removes its element from the page.
        if (this.#inspector?.isConnected) return this.#inspector;
        this.#inspector = this.#document.createElement('gramlot-tools-inspector');
        this.#inspector.gramlot = this.gramlot;
        this.#document.body.append(this.#inspector);
        return this.#inspector;
    }

    /** Remove the inspector of this page, if it is open. `Gramlot.dispose` calls this method. */
    dispose() {
        this.#disconnectShortcut();
        this.#inspector?.remove();
        this.#inspector = null;
    }
}
