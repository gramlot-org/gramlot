/**
 * The development tools of one Gramlot page (`gramlot.dev`).
 *
 * @module
 */
import type {DomDocument, DomElement} from '../dom.d.ts';
import type {Gramlot} from '../gramlot.js';
import {Handler} from './handler.js';

/** Register the legacy Inspector shortcuts in an owning rendering surface. */
export function connectInspectorShortcut(target: DomDocument | DomElement, dev: DevHandler): () => void;

/** The development tools of one Gramlot page. */
export class DevHandler extends Handler {
    /** Create the development tools of `gramlot`. */
    constructor(gramlot: Gramlot, document: DomDocument, keyTarget?: DomDocument | DomElement);
    /**
     * Open the inspector of this page. This call loads the optional tool `@gramlot/gramlot/tools/inspector`.
     * The inspector shows the Data and the Source of this page. A call with the inspector open adds no second
     * inspector. Resolves to the element `gramlot-tools-inspector`.
     */
    openInspector(): Promise<HTMLElement>;
    /** Remove the inspector of this page, if it is open. */
    dispose(): void;
}
