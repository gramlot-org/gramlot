/* @ts-self-types="./frame-page.d.ts" */
/** A reusable five-region page, composed entirely through Source hooks. */
import {Page} from './page-base.js';

// Built-in texts by language of the page locale; English when the language has none.
export const TEXTS = {
    en: {navigation:'Navigation', settings:'Settings', tools:'Application tools',
        baseStyle:'Base style', typography:'Typography', geometry:'Geometry', spacing:'Spacing', icons:'Icons', iconWeight:'Icon weight', states:'States', stateHint:'Keyboard focus is set in Theme.',
        appearanceSection:'Appearance', styleTab:'Style', general:'General', weight:'Text weight', roundness:'Corners', elevation:'Depth',
        transparency:'Transparency', contrast:'Contrast', saturation:'Saturation', borders:'Borders',
        reset:'Reset style', hint:'Double-click a slider to reset it.',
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
        baseStyle:'Stile base', typography:'Tipografia', geometry:'Geometria', spacing:'Spaziatura', icons:'Icone', iconWeight:'Peso icone', states:'Stati', stateHint:'Il focus da tastiera si imposta in Tema.',
        appearanceSection:'Aspetto', styleTab:'Stile', general:'Generale', weight:'Peso testo', roundness:'Angoli', elevation:'Rilievo',
        transparency:'Trasparenza', contrast:'Contrasto', saturation:'Saturazione', borders:'Bordi',
        reset:'Ripristina stile', hint:'Doppio clic per ripristinare un cursore.',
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
        "color": "Label color",
        "background": "Box background",
        "border": "Border",
        "shadow": "Shadow",
        "radius": "Rounded",
        "variant": "Variant",

        "reset": "Reset widgets",
        "colors": "theme:Theme default,ink:On surface,muted:Secondary text,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
        "backgrounds": "theme:Theme default,none:Transparent,surface:Surface,low:Low surface,high:High surface,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
        "borders": "theme:Theme default,none:None,subtle:Subtle,outline:Outline,primary:Primary,strong:Strong,custom:Custom",

    },
    "it": {
        "widget": "Widget",
        "position": "Etichetta",
        "top": "In alto a sinistra", "positions": "TL:In alto a sinistra,TC:In alto al centro,TR:In alto a destra,L:A sinistra,R:A destra,BL:In basso a sinistra,BC:In basso al centro,BR:In basso a destra",
        "color": "Colore etichetta",
        "background": "Sfondo riquadro",
        "border": "Bordo",
        "shadow": "Ombra",
        "radius": "Angoli",
        "variant": "Variante",

        "reset": "Ripristina widget",
        "colors": "theme:Da tema,ink:Su superficie,muted:Testo secondario,primary:Primario,secondary:Secondario,tertiary:Terziario,custom:Personalizzato",
        "backgrounds": "theme:Da tema,none:Trasparente,surface:Superficie,low:Superficie bassa,high:Superficie alta,primary:Primario,secondary:Secondario,tertiary:Terziario,custom:Personalizzato",
        "borders": "theme:Da tema,none:Nessuno,subtle:Leggero,outline:Contorno,primary:Primario,strong:Marcato,custom:Personalizzato",

    }
};

export class FramePage extends Page {
    static styleThemes = null;
    static shellId = 'frame';
    static datapath = null;
    static settingsId = null;

    _language() {
        const language = (this.constructor.locale ?? '').split('-')[0].toLowerCase();
        return TEXTS[language] ? language : 'en';
    }
    _texts() { return TEXTS[this._language()]; }

    /** Add application sections to the SettingsPane supplied by the shell. */
    settings(options) {}

    _commonSettings(options) {}

    _appearanceSettings(section) {
        const texts = this._texts();
        const it = this._language() === 'it';
        const labels = WIDGET_TEXTS[this._language()];
        const styleTools = bar => {
            bar.setAttr({datapath:'.style'});
            bar.menuline({caption:texts.reset, icon:'undo', labelPosition:'tooltip',
                action:'gramlot_index.indexResetStyling'});
        };
        const widgetTools = bar => {
            bar.setAttr({datapath:'_gramlot.settings'});
            bar.menuline({caption:labels.reset, icon:'undo', labelPosition:'tooltip',
                action:'gramlot_index.indexResetWidgets'});
        };
        const general = section('appearance.theme', texts.themeName).div({
            class:'gramlot-settings-editor', data_settings_controls:true});
        const style = section('appearance.style', it?'Stile':'Style', {tools:styleTools}).div({
            class:'gramlot-settings-editor', datapath:'.style', data_settings_controls:true});
        const fields = general.formlet({columns:1, lbl_position:'L', lbl_text_align:'right',
            box_c_width:'100%', gap:'8px 12px'});
        const prefix = this.constructor.settingsId ?? this.constructor.shellId;
        fields.filteringSelect({id:prefix+'-theme', lbl:texts.theme, value:'^.theme',
            values:texts.themes, width:'min(100%, 12rem)', validate_notnull:true});
        fields.filteringSelect({id:prefix+'-focusRing', lbl:texts.focusRing, value:'^.focusRing', values:texts.rings, validate_notnull:true});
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
        const panel = style.formlet({columns:1, lbl_position:'L', lbl_text_align:'right', gap:'2px 10px'});
        panel.filteringSelect({id:prefix+'-baseTheme', lbl:it?'Tema base':'Base theme',
            width:'min(100%, 12rem)', value:'^.name', values:'^.names', validate_notnull:true});
        panel.filteringSelect({id:prefix+'-palette', lbl:it?'Variante cromatica':'Color variant',
            width:'min(100%, 12rem)', value:'^.palette', values:texts.palettes, hidden:'^.locked.palette', validate_notnull:true});
        for (const [key,lbl] of [['roundness',it?'Arrotondamento':'Rounding'], ['density',texts.density],
            ['fontSize',it?'Dimensione caratteri':'Font size']]) {
            if (key === 'density') {
                panel.slider2d({id:prefix+'-density', lbl, point:'^.spacing',
                    min:-50, max:50, step:0.1, curve:'quadratic', hidden:'^.locked.density'});
                continue;
            }
            panel.horizontalSlider({id:prefix+'-'+key, lbl, value:'^.'+key, width:'min(100%, 10rem)',
                min:'^.min.'+key, max:'^.max.'+key, hidden:'^.locked.'+key, step:1, live:true, thin:true});
        }
        for (const [key,label] of [['bevel',it?'Bombatura':'Curvature'],['iconSize',it?'Dimensione icona':'Icon size'],
            ['iconBoxPadding',it?'Spazio icona':'Icon box padding'],['iconBoxRadius',it?'Angoli icona':'Icon box radius']]) {
            const row = panel.div({lbl:label, class:'gramlot-widget-scale', hidden:'^.locked.'+key});
            row.horizontalSlider({id:prefix+'-'+key, aria_label:label, value:'^.'+key, width:'100%',
                min:'^.min.'+key, max:'^.max.'+key, step:1, live:true, thin:true});
            row.span('^.reading.'+key);
        }
        panel.filteringSelect({id:prefix+'-labelPosition', lbl:it?'Etichette toolbar':'Toolbar labels',
            width:'min(100%, 12rem)', value:'^.labelPosition', validate_notnull:true, values:it?'auto:Automatica,beside:A fianco,below:Sotto,tooltip:Solo icone':
            'auto:Automatic,beside:Beside,below:Below,tooltip:Icons only'});
        panel.checkbox({id:prefix+'-motion', lbl:it?'Animazioni':'Animations',
            value:'^.motion', hidden:'^.locked.motion', mode:'switch'});
        const widgets = section('appearance.widgets', labels.widget, {tools:widgetTools}).div({
            class:'gramlot-settings-editor'});
        const preview = widgets.div({class:'gramlot-widget-preview'});
        preview.textbox({id:`${prefix}-widget-preview`, lbl:it?'Nome':'Name', value:'Ada'});
        preview.numberTextBox({lbl:it?'Quantità':'Quantity', dtype:'L', value:3});
        const controls = widgets.formlet({datapath:'_gramlot.settings', data_settings_controls:true,
            columns:1, lbl_position:'L', lbl_text_align:'right', gap:'2px 10px'});
        controls.radioButtonText({id:`${prefix}-widget-variant`, lbl:labels.variant, cols:2,
            value:'^.widgets.variant', default:'theme', values:it?'theme:Tema,card:Card':'theme:Theme,card:Card'});
        controls.filteringSelect({id:`${prefix}-widget-position`, lbl:labels.position, value:'^.lbl_position',
            width:'min(100%, 12rem)', values:labels.positions, placeholder:labels.top, validate_notnull:true});
        for (const [key, choices, custom] of [['color','colors','customColor'],
            ['background','backgrounds','customBackground'],['border','borders','customBorder']]) {
            const row = controls.div({lbl:labels[key], class:'gramlot-widget-color', datapath:'.widgets', data_preset:'^.'+key});
            row.filteringSelect({id:prefix+'-widget-'+key, aria_label:labels[key], value:'^.'+key,
                width:'100%', values:labels[choices], default:'theme', validate_notnull:true,
                data_widget_sample:key, data_widget_color:'^.'+custom});
            row.colorpicker({id:prefix+'-widget-'+custom, aria_label:labels[key], value:'^.'+custom, default:'#000000', live:true});
        }
        for (const key of ['radius','shadow']) {
            const row = controls.div({lbl:labels[key], class:'gramlot-widget-scale'});
            row.dataFormula({result_path:'.'+key+'Step', func:'gramlot_index.indexWidgetStep', key,
                role:'^.widgets.'+key, _init:true});
            row.horizontalSlider({id:prefix+'-widget-'+key, aria_label:labels[key], value:'^.'+key+'Step',
                width:'100%', min:-1, max:5, step:1, live:true, thin:true});
            row.dataFormula({result_path:'.'+key+'StepLabel', func:'gramlot_index.indexWidgetStepLabel',
                step:'^.'+key+'Step', _init:true});
            row.span('^.'+key+'StepLabel');
            row.dataController({func:'gramlot_index.indexSetWidgetStep', key, step:'^.'+key+'Step', _userChanges:true});
        }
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
