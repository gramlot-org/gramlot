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
    static settingsId: string | null;
    static themeGroup: string | null;
    commandBar(frame: any): void;
    toolbar(rail: any): void;
    top(pane: any): void;
    header(pane: any): any;
    settings(pane: any): any;
    left(pane: any): void;
    center(pane: any): void;
    panel(pane: any, node: BagNode): void;
    index_panel(pane: any, params: {selection: Bag}): void;
}
