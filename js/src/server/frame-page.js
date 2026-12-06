/* @ts-self-types="./frame-page.d.ts" */
/** A reusable five-region page, composed entirely through Source hooks. */
import {Page} from './page-base.js';

// Built-in texts by language of the page locale; English when the language has none.
export const TEXTS = {
    en: {navigation:'Navigation', settings:'Settings', tools:'Application tools',
        appearance:'Theme', palette:'Colors', theme:'Color mode',
        palettes:'default:Theme default,compact:Blue & slate,mimi:Sage & green,joanna:Warm gray & blue',
        themes:'auto:System,light:Light,dark:Dark', tabs:'Tabs', search:'Search'},
    it: {navigation:'Navigazione', settings:'Impostazioni', tools:"Strumenti dell'applicazione",
        appearance:'Tema', palette:'Colori', theme:'Modalità colore',
        palettes:'default:Predefiniti del tema,compact:Blu e ardesia,mimi:Salvia e verde,joanna:Grigio caldo e blu',
        themes:'auto:Sistema,light:Chiaro,dark:Scuro', tabs:'Schede', search:'Cerca'},
};

export class FramePage extends Page {
    static shellId = 'frame';
    static datapath = null;
    static settingsId = null;

    _language() {
        const language = (this.constructor.locale ?? '').split('-')[0].toLowerCase();
        return TEXTS[language] ? language : 'en';
    }
    _texts() { return TEXTS[this._language()]; }

    /** Write the fields of the settings that every page has: appearance, palette and theme.
     * A page class that has a panel of settings calls it. A page adds its fields to the result of
     * `super.settings(pane)`. */
    settings(pane) {
        const fields = pane.formlet({columns:1, lbl_position:'L', lbl_text_align:'right',
            box_c_width:'100%', gap:'8px 12px'});
        const prefix = this.constructor.settingsId ?? this.constructor.shellId;
        const texts = this._texts();
        for (const [name,lbl,values] of [
            ['appearance',texts.appearance,'base:Base,compact:Compact,mimi:Mimi,joanna:Joanna,mela:Mela'],
            ['palette',texts.palette,texts.palettes],
            ['theme',texts.theme,texts.themes],
        ]) fields.filteringSelect({id:`${prefix}-${name}`, lbl, value:`^.${name}`, values, validate_notnull:true});
        return fields;
    }

    main(root) {
        const shell = root.div({id: this.constructor.shellId, datapath: this.constructor.datapath, class: 'frame-page',
            height: '100vh', display: 'flex', flex_direction: 'column', min_height: 0});
        const frame = shell.borderContainer({node_label: 'frame', height: '100%', flex: '1', min_height: 0});
        for (const region of ['top', 'bottom', 'left', 'right', 'center']) {
            if (this[region] !== undefined) {
                const pane = frame.contentPane({region, node_label: region});
                this[region](pane);
            }
        }
        this.behavior(shell);
    }
    center(pane) {}
    behavior(shell) {}
}
