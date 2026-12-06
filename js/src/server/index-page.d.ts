import {FramePage} from './frame-page.js';
import type {Bag, BagNode} from '@genrojs/bag';
/** Tree navigation on a Bag and URL-identified retained tab panels. */
export class IndexPage extends FramePage {
    static navigation: Bag;
    static datapath: string;
    static navigationSelection: string | null;
    static indexUrl: string | null;
    static logoUrl: string | null;
    static sidebarTools: ReadonlyArray<'navigation' | 'toolbar' | 'settings' | Record<string, unknown>>;
    static themeGroup: string | null;
    commandBar(frame: any): void;
    toolbar(rail: any): void;
    top(pane: any): void;
    header(pane: any): any;
    left(pane: any): void;
    center(pane: any): void;
    panel(pane: any, node: BagNode): void;
    /** Add to `pane` the frame of the page `url`; the other keys are attributes of the iframe. */
    openframe(pane: any, options: {caption: string; url?: string | null; [attribute: string]: unknown}): any;
    index_panel(pane: any, params: {selection: Bag}): void;
}
