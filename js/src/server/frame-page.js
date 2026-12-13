/* @ts-self-types="./frame-page.d.ts" */
/** A reusable five-region page, composed entirely through Source hooks. */
import {Page} from './page-base.js';

// Built-in texts by language of the page locale; English when the language has none.
export const TEXTS = {
    en: {navigation:'Navigation', settings:'Settings', tools:'Application tools',
        baseStyle:'Base style', typography:'Typography', geometry:'Geometry', spacing:'Spacing', icons:'Icons', iconWeight:'Icon weight', states:'States', stateHint:'Keyboard focus is set in General.',
        general:'General', weight:'Text weight', roundness:'Corners', elevation:'Depth',
        transparency:'Transparency', contrast:'Contrast', saturation:'Saturation', borders:'Borders',
        reset:'Reset all', hint:'Double-click a slider to reset it.',
        appearance:'Variant', savePreset:'Save preset', custom:'Custom',
        presetName:'Preset name', cancel:'Cancel', save:'Save',
        derive:'Change the name to save a copy. Keep your preset’s name to update it.', density:'Spacing', palette:'Palette', themeName:'Theme', theme:'Scheme',
        focusRing:'Focus ring', preview:'Preview',
        rings:'none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom',
        width:'Width (px)', style:'Style', color:'Color', offset:'Offset (px)',
        styles:'solid:Solid,dashed:Dashed,dotted:Dotted,double:Double',
        palettes:'default:Theme default,indigo:Indigo,purple:Purple,green:Green,teal:Teal,orange:Orange,red:Red,neutral:Neutral',
        themes:'auto:System,light:Light,dark:Dark', tabs:'Tabs', search:'Search', clearSearch:'Clear search'},
    it: {navigation:'Navigazione', settings:'Impostazioni', tools:"Strumenti dell'applicazione",
        baseStyle:'Stile base', typography:'Tipografia', geometry:'Geometria', spacing:'Spaziatura', icons:'Icone', iconWeight:'Peso icone', states:'Stati', stateHint:'Il focus da tastiera si imposta in Generale.',
        general:'Generale', weight:'Peso testo', roundness:'Angoli', elevation:'Rilievo',
        transparency:'Trasparenza', contrast:'Contrasto', saturation:'Saturazione', borders:'Bordi',
        reset:'Ripristina', hint:'Doppio clic per ripristinare un cursore.',
        appearance:'Variante', savePreset:'Salva preset', custom:'Personalizzato',
        presetName:'Nome preset', cancel:'Annulla', save:'Salva',
        derive:'Cambia nome per creare una copia. Mantieni il nome del tuo preset per aggiornarlo.', density:'Spaziatura', palette:'Palette', themeName:'Tema', theme:'Schema',
        focusRing:'Contorno focus', preview:'Anteprima',
        rings:'none:Nessuno,thin:Sottile,dashed:Tratteggiato,standard:Standard,custom:Personalizzato',
        width:'Spessore (px)', style:'Stile', color:'Colore', offset:'Distanza (px)',
        styles:'solid:Continuo,dashed:Tratteggiato,dotted:Punteggiato,double:Doppio',
        palettes:'default:Del tema,indigo:Indaco,purple:Viola,green:Verde,teal:Petrolio,orange:Arancio,red:Rosso,neutral:Neutro',
        themes:'auto:Sistema,light:Chiaro,dark:Scuro', tabs:'Schede', search:'Cerca', clearSearch:'Cancella ricerca'},
};

const WIDGET_TEXTS = {
    "en": {
        "widget": "Widgets",
        "position": "Label position",
        "top": "Top left", "positions": "TL:Top left,TC:Top center,TR:Top right,L:Left,R:Right,BL:Bottom left,BC:Bottom center,BR:Bottom right",
        "color": "Text color",
        "background": "Background",
        "border": "Border",
        "shadow": "Shadow",
        "radius": "Rounded",
        "variant": "Variant",
        "theme": "Theme default",
        "sample": "Sample field",
        "reset": "Reset widgets",
        "colors": "theme:Theme default,ink:On surface,muted:Secondary text,primary:Primary,secondary:Secondary,tertiary:Tertiary",
        "backgrounds": "theme:Theme default,none:Transparent,surface:Surface,low:Low surface,high:High surface,primary:Primary container,secondary:Secondary container,tertiary:Tertiary container",
        "borders": "theme:Theme default,none:None,subtle:Subtle,outline:Outline,primary:Primary,strong:Strong",
        "shadows": "theme:Theme default,none:None,1:Level 1,2:Level 2,3:Level 3,4:Level 4,5:Level 5",
        "radii": "theme:Theme default,none:Square,extra-small:Extra small,small:Small,medium:Medium,large:Large,extra-large:Extra large",
        "variants": "theme:Theme default,card:Card"
    },
    "it": {
        "widget": "Widget",
        "position": "Etichetta",
        "top": "In alto a sinistra", "positions": "TL:In alto a sinistra,TC:In alto al centro,TR:In alto a destra,L:A sinistra,R:A destra,BL:In basso a sinistra,BC:In basso al centro,BR:In basso a destra",
        "color": "Colore testo",
        "background": "Sfondo",
        "border": "Bordo",
        "shadow": "Ombra",
        "radius": "Rounded",
        "variant": "Variante",
        "theme": "Da tema",
        "sample": "Campo di esempio",
        "reset": "Ripristina widget",
        "colors": "theme:Da tema,ink:Su superficie,muted:Testo secondario,primary:Primario,secondary:Secondario,tertiary:Terziario",
        "backgrounds": "theme:Da tema,none:Trasparente,surface:Superficie,low:Superficie bassa,high:Superficie alta,primary:Contenitore primario,secondary:Contenitore secondario,tertiary:Contenitore terziario",
        "borders": "theme:Da tema,none:Nessuno,subtle:Leggero,outline:Contorno,primary:Primario,strong:Marcato",
        "shadows": "theme:Da tema,none:Nessuna,1:Livello 1,2:Livello 2,3:Livello 3,4:Livello 4,5:Livello 5",
        "radii": "theme:Da tema,none:Squadrati,extra-small:Minimi,small:Piccoli,medium:Medi,large:Grandi,extra-large:Molto grandi",
        "variants": "theme:Da tema,card:Card"
    }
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
        const texts = this._texts();
        const tabs = pane.tabContainer({height:'100%'});
        const general = tabs.contentPane({node_label:'general', title:texts.general, data_settings_controls:true, overflow:'auto', padding:'10px 4px'});
        const styling = tabs.contentPane({node_label:'styling', title:'Styling', data_settings_controls:true, overflow:'auto'});
        const fields = general.formlet({columns:1, lbl_position:'L', lbl_text_align:'right',
            box_c_width:'100%', gap:'8px 12px'});
        const prefix = this.constructor.settingsId ?? this.constructor.shellId;
        for (const [name,lbl,values] of [
            ['themeName',texts.themeName,'base:Base,mimi:Mimi,joanna:Joanna'],
            ['theme',texts.theme,texts.themes],
            ['appearance',texts.appearance,'^.themeVariants'],
            ['palette',texts.palette,texts.palettes],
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
        const presets = styling.div({datapath:'.preset', class:'gramlot-styling-presets'});
        presets.dataSetter({destination_path:'.language', value:this._language()});
        presets.filteringSelect({id:`${prefix}-preset`, aria_label:'Preset', value:'^.selected',
            values:'^.options', separator:'\n', placeholder:texts.custom, width:'100%'});
        presets.button(texts.savePreset, {fire:'.edit'});
        const naming = presets.dialog({title:texts.savePreset, open:'^.open', width:'360px', height:'252px'});
        const form = naming.frame.center.div({padding:'12px'});
        form.textbox({id:`${prefix}-preset-name`, value:'^.draft', lbl:texts.presetName, width:'100%'});
        form.p(texts.derive, {class:'muted', margin:'8px 0'});
        form.p('^.error', {role:'status', color:'var(--gramlot-error)', margin:'4px 0'});
        const commands = naming.frame.bottom.div({display:'flex', justify_content:'flex-end', gap:'8px', padding:'8px'});
        commands.button(texts.cancel, {fire:'.cancel', class:'button--quiet'});
        commands.button(texts.save, {fire:'.save'});
        const mixer = styling.div({class:'gramlot-styling'});
        for (const [section,names] of [
            ['spacing',['density']], ['baseStyle',['transparency']],
            ['palette',['contrast','saturation']], ['typography',['weight']],
            ['geometry',['roundness','elevation','borders']], ['icons',['iconWeight']],
        ]) {
            mixer.strong(texts[section]);
            for (const name of names) {
                const value = name === 'density' ? '^.density' : '^.styling.' + name;
                mixer.horizontalSlider({id:`${prefix}-${name}`, lbl:texts[name], lbl_position:'L', value,
                    lbl_width:'7.5em', width:'100%', thin:true, min:name === 'borders' ? 0 : -4, max:4,
                    step:1, live:true, connect_ondblclick:'gramlot_index.indexResetSlider'});
                mixer.span(name === 'density' ? '^.spacingLabel' : value, {class:'gramlot-slider-value'});
            }
        }
        mixer.strong(texts.states);
        mixer.div(texts.stateHint, {class:'muted'});
        const footer = styling.div({class:'gramlot-styling-footer'});
        footer.div(texts.hint, {class:'muted'});
        footer.button(texts.reset, {action:'gramlot_index.indexResetStyling'});
        const labels = WIDGET_TEXTS[this._language()];
        const widgets = tabs.contentPane({node_label:'widgets', title:labels.widget, overflow:'auto', padding:'10px 6px'});
        const controls = widgets.formlet({datapath:'_gramlot.settings', data_settings_controls:true,
            columns:1, lbl_position:'L', lbl_text_align:'right', gap:'6px 10px'});
        controls.filteringSelect({id:`${prefix}-widget-position`, lbl:labels.position, value:'^.lbl_position',
            values:labels.positions, placeholder:labels.top, validate_notnull:true});
        for (const [key, choices] of [['variant','variants'],['color','colors'],['background','backgrounds'],
            ['border','borders'],['shadow','shadows'],['radius','radii']]) {
            controls.filteringSelect({id:`${prefix}-widget-${key}`, lbl:labels[key], value:'^.widgets.' + key,
                values:labels[choices], placeholder:labels.theme, validate_notnull:true});
        }
        const preview = widgets.div({class:'gramlot-widget-preview'});
        preview.textbox({id:`${prefix}-widget-preview`, lbl:texts.preview, value:labels.sample});
        preview.button(labels.reset, {datapath:'_gramlot.settings', action:'gramlot_index.indexResetWidgets'});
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
