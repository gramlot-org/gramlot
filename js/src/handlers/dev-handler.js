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

/** The development tools of one Gramlot page. */
export class DevHandler extends Handler {
    #document;
    #inspector = null;

    constructor(gramlot, document) {
        super(gramlot);
        this.#document = document;
    }

    /**
     * Open the inspector of this page, as legacy `genro.dev.openInspector`. This call loads the optional tool
     * `@gramlot/gramlot/tools/inspector`: the page that never calls it does not load the tool. The inspector
     * shows the Data and the Source of this page. A call with the inspector open adds no second inspector.
     * Resolves to the element `gramlot-tools-inspector`.
     */
    async openInspector() {
        await import(INSPECTOR_MODULE);
        // The close command of the inspector removes its element from the page.
        if (this.#inspector?.isConnected) return this.#inspector;
        this.#inspector = this.#document.createElement('gramlot-tools-inspector');
        this.#inspector.gramlot = this.gramlot;
        this.#document.body.append(this.#inspector);
        return this.#inspector;
    }

    /** Remove the inspector of this page, if it is open. `Gramlot.dispose` calls this method. */
    dispose() {
        this.#inspector?.remove();
        this.#inspector = null;
    }
}
