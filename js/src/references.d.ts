/**
 * Opaque references to mounted Source nodes.
 *
 * @module
 */
import type {SourceBag, SourceBagNode} from '@genrojs/builders';

/** @internal Reject live Source/DOM objects and cycles before serializing transport data. */
export function assertTransportData(value: unknown): void;

/** A transportable descriptor of one Source node, as made by `GramlotBuilder.reference`. */
export interface SourceReference {
    /** The unique id stored in the `__ref` attribute of the Source node. */
    $gramlotRef: string;
    /** The descriptor resolves to the Source node; the DOM element comes from `gramlot.dom.getDomNode(node)`. */
    kind: 'node';
}

/** The table of the references of one mounted Source. */
export class References {
    /** The mounted entries by reference id. */
    entries: Map<string, SourceBagNode>;
    /** The Source root against which a candidate block is validated, or null. */
    sourceRoot: SourceBag | null;
    /** Create a table for the Source `sourceRoot`. */
    constructor(sourceRoot?: SourceBag | null);
    /** Reject a duplicate reference id in `block`, also against the mounted entries not in `excluded`. */
    validate(block: SourceBag, excluded?: Set<SourceBagNode>): void;
    /** Register the reference of `node`, if it has one. */
    register(node: SourceBagNode): void;
    /** Remove the reference of `node`. */
    remove(node: SourceBagNode): void;
    /** The Source node a descriptor points to; raises when it is not mounted. */
    resolve(reference: SourceReference): SourceBagNode;
    /** Resolve direct reference-valued arguments against the currently mounted Source. */
    resolveArguments(attributes: Record<string, unknown>): Record<string, unknown>;
}
