import type {SettingsPane} from './settings-pane.js';
import {Page} from './page.js';
/** Five optional region hooks; the center exists by default. */
export class FramePage extends Page {
    static styleThemes: import('@genrojs/bag').Bag | null;
    static shellId: string;
    static datapath: string | null;
    static settingsId: string | null;
    /** Add application sections before the inherited settings. */
    settings(options: SettingsPane): void;
    top?(pane: any): void;
    bottom?(pane: any): void;
    left?(pane: any): void;
    right?(pane: any): void;
    center(pane: any): void;
    behavior(shell: any): void;
}
