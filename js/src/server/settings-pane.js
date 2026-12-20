import {OptionsPane} from './options-pane.js';

/** The application contributes sections before the frame and Appearance. */
export class SettingsPane extends OptionsPane {
    #appearanceTitle;
    #complete = false;

    constructor(parent, {page}) {
        const texts = page._texts();
        super(parent, {datapath:page.constructor.datapath, title:texts.settings, toolbar:true,
            searchLabel:texts.search, clearLabel:texts.clearSearch});
        this.#appearanceTitle = texts.appearanceSection;
        page.settings(this);
        page._commonSettings(this);
        this._group('appearance', this.#appearanceTitle);
        page._appearanceSettings(super.section.bind(this));
        this.#complete = true;
    }

    section(path, title, options) {
        if (this.#complete) throw new Error('Declare sections inside the settings hook');
        if (typeof path === 'string' && (/^appearance(?:\.|$)/i.test(path)
                || (!path.includes('.') && title === this.#appearanceTitle))) {
            throw new Error('Appearance is provided by SettingsPane');
        }
        return super.section(path, title, options);
    }
}
