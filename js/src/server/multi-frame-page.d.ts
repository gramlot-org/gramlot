import {FramePage} from './frame-page.js';
/** A bar of icons that opens other pages, each one in its frame. */
export class MultiFramePage extends FramePage {
    static datapath: string;
    /** The tabs of the frames show at start; the field of the settings changes it. */
    static showTabs: boolean;
    /** Menu slot sequence, or null for the instance method. */
    static menubar: string | null;
    commandBar(frame: any): void;
    slot_settings(bar: any): void;
    static themeGroup: string | null;
    /** The file of the class: the files of `css_requires` and `js_requires` are beside it. */
    static module_url: string;
    /** One record for each frame that `openframe` added. */
    frames: Array<{code: string; caption: string; url: string}>;
    /** Write the bar of icons: the page defines it. */
    menubar(bar: any): void;
    /** Add to `bar` the icon that shows the frame of the page `url`; the other keys are attributes of the menuline. */
    openframe(bar: any, options: {caption: string; icon?: string | null; url?: string | null; [attribute: string]: unknown}): any;
    /** Add to `bar` the icon that opens and closes the panel of the settings. */
    opensettings(bar: any, attributes?: Record<string, unknown>): any;
    center(pane: any): void;
    behavior(shell: any): void;
}

export class AppSwitcher extends MultiFramePage {
    static logoUrl: string | null;
    apps(): import('@genrojs/bag').Bag;
    home?(pane: any): void;
    slot_brand(bar: any): void;
    slot_appNavigation(bar: any): void;
}
