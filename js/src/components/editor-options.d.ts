import type {SourceBag, SourceBagNode} from '@genrojs/builders';
/** Reusable Source composition; relative value pointers resolve within datapath. */
export function codeMirrorWithOptions(parent: SourceBag | SourceBagNode, options: {
    datapath: string;
    value: string;
    language?: string;
    theme?: 'light' | 'dark' | 'one-dark' | 'dracula' | 'monokai' | 'solarized' | `^${string}` | null;
    height?: string;
    /** Existing commands scoped to the same document. */
    toolbar?: SourceBagNode;
    [attribute: string]: unknown;
}): SourceBagNode;
