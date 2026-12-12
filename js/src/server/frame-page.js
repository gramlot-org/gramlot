/* @ts-self-types="./frame-page.d.ts" */
/** A reusable five-region page, composed entirely through Source hooks. */
import {Page} from './page-base.js';
import {densitySlider} from './density-slider.js';

// Built-in texts by language of the page locale; English when the language has none.
export const TEXTS = {
    en: {navigation:'Navigation', settings:'Settings', tools:'Application tools',
        appearance:'Theme', density:'Density', palette:'Palette', theme:'Mode',
        focusRing:'Focus ring', preview:'Preview',
        rings:'none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom',
        width:'Width (px)', style:'Style', color:'Color', offset:'Offset (px)',
        styles:'solid:Solid,dashed:Dashed,dotted:Dotted,double:Double',
        palettes:'default:Radix Gray & Blue,compact:Blue & slate,mimi:Sage & green,joanna:Warm gray & blue,sandOrange:Radix Sand & Orange',
        themes:'auto:System,light:Light,dark:Dark', tabs:'Tabs', search:'Search', clearSearch:'Clear search'},
    it: {navigation:'Navigazione', settings:'Impostazioni', tools:"Strumenti dell'applicazione",
        appearance:'Tema', density:'Densità', palette:'Palette', theme:'Modalità',
        focusRing:'Contorno focus', preview:'Anteprima',
        rings:'none:Nessuno,thin:Sottile,dashed:Tratteggiato,standard:Standard,custom:Personalizzato',
        width:'Spessore (px)', style:'Stile', color:'Colore', offset:'Distanza (px)',
        styles:'solid:Continuo,dashed:Tratteggiato,dotted:Punteggiato,double:Doppio',
        palettes:'default:Radix Gray & Blue,compact:Blu e ardesia,mimi:Salvia e verde,joanna:Grigio caldo e blu,sandOrange:Radix Sand & Orange',
        themes:'auto:Sistema,light:Chiaro,dark:Scuro', tabs:'Schede', search:'Cerca', clearSearch:'Cancella ricerca'},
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

    /** Write the fields of the settings that every page has: appearance, density, palette, mode and focus ring.
     * A page class that has a panel of settings calls it. A page adds its fields to the result of
     * `super.settings(pane)`. */
    settings(pane) {
        const fields = pane.formlet({columns:1, lbl_position:'L', lbl_text_align:'right',
            box_c_width:'100%', gap:'8px 12px'});
        const prefix = this.constructor.settingsId ?? this.constructor.shellId;
        const texts = this._texts();
        fields.filteringSelect({id:`${prefix}-appearance`, lbl:texts.appearance, value:'^.appearance',
            values:'base:Base,compact:Compact,mimi:Mimi,joanna:Joanna,mela:Mela',validate_notnull:true});
        densitySlider(fields, {label:texts.density, fieldId:`${prefix}-density`});
        for (const [name,lbl,values] of [
            ['palette',texts.palette,texts.palettes],
            ['theme',texts.theme,texts.themes],
            ['focusRing',texts.focusRing,texts.rings],
        ]) fields.filteringSelect({id:`${prefix}-${name}`, lbl, value:`^.${name}`, values, validate_notnull:true});
        const group = fields.div({class:'gramlot-focus-editor', data_preset:'^.focusRing'});
        const outline = group.formlet({datapath:'.outline', columns:2, lbl_position:'TL',
            lbl_text_align:'left', gap:'8px 12px'});
        outline.numberTextBox({id:`${prefix}-outline-width`, lbl:texts.width, value:'^.width',
            dtype:'L', min:1, max:6, validate_notnull:true});
        outline.filteringSelect({id:`${prefix}-outline-style`, lbl:texts.style, value:'^.style',
            values:texts.styles, validate_notnull:true});
        outline.colorpicker({id:`${prefix}-outline-color`, lbl:texts.color, value:'^.color'});
        outline.numberTextBox({id:`${prefix}-outline-offset`, lbl:texts.offset, value:'^.offset',
            dtype:'L', min:-6, max:6, validate_notnull:true});
        group.div(texts.preview, {class:'gramlot-focus-preview'});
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
