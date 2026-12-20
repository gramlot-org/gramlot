import type {Bag, BagNode} from '@genrojs/bag';
export interface IndexEntry {url: string; path: string; paneLabel: string; readonly node: BagNode; readonly pane: any; title: string; loading: boolean;}
export function mountIndexPage(renderer: any, root: any,
    onSelection?: (entries: Map<string, IndexEntry>, active: string | null) => void,
    prepareEntry?: (entry: IndexEntry) => void,
    options?: {state?: string; createEntry?: (entry: IndexEntry) => Promise<void>;
        onLoad?: (url: string, status: 'loading' | 'ready' | 'error' | 'cancelled', error?: Error) => void}): {entries: Map<string, IndexEntry>; dispose(): void};
export class IndexLogic {
    indexMount(node: any): void;
    indexResetSlider(node: any): void;
    indexWidgetStep(params: {key:string, role:string}): number;
    indexWidgetStepLabel(params: {step:number}): string;
    indexSetWidgetStep(node: any, params: {key:string, step:number}): void;
    indexResetWidgets(node: any): void;
    indexResetStyling(node: any): void;
    indexDensityScale(node: any, params: {density: number}): void;
    indexToggleNavigation(node: any): void;
    indexToggleSettings(node: any): void;
    indexNavigationDrawer(params: {open: boolean}): true | 'close';
    indexNavigationHidden(params: {open: boolean}): boolean;
    indexHidden(params: {active: string | null}): boolean;
    indexTabsHidden(params: {active: string | null}): boolean;
    indexNavigationChange(node: any, params: {open: boolean}): void;
}
export const THEME_READY: string;
export const THEME_SET: string;
export const THEMES: Set<string>;
export const APPEARANCES: Set<string>;
