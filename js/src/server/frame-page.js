/* @ts-self-types="./frame-page.d.ts" */
/** A reusable five-region page, composed entirely through Source hooks. */
import {Page} from './page-base.js';

const WIDGET_TEXTS = {
    "widget": "Widgets",
    "position": "Label position",
    "top": "Top left",
    "positions": "TL:Top left,TC:Top center,TR:Top right,L:Left,R:Right,BL:Bottom left,BC:Bottom center,BR:Bottom right",
    "color": "Label color",
    "background": "Box background",
    "border": "Border",
    "shadow": "Shadow",
    "radius": "Rounded",
    "variant": "Variant",
    "reset": "Reset widgets",
    "colors": "theme:Theme default,ink:On surface,muted:Secondary text,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
    "backgrounds": "theme:Theme default,none:Transparent,surface:Surface,low:Low surface,high:High surface,primary:Primary,secondary:Secondary,tertiary:Tertiary,custom:Custom",
    "borders": "theme:Theme default,none:None,subtle:Subtle,outline:Outline,primary:Primary,strong:Strong,custom:Custom"
};

export class FramePage extends Page {
    static styleThemes = null;
    static shellId = 'frame';
    static datapath = null;
    static settingsId = null;

    /** Add application sections to the SettingsPane supplied by the shell. */
    settings(options) {}

    _commonSettings(options) {}

    _appearanceSettings(section) {
        const labels = WIDGET_TEXTS;
        const styleTools = bar => {
            bar.setAttr({datapath:'.style'});
            bar.menuline({caption:'Reset style', icon:'undo', labelPosition:'tooltip',
                action:'gramlot_index.indexResetStyling'});
        };
        const widgetTools = bar => {
            bar.setAttr({datapath:'_gramlot.settings'});
            bar.menuline({caption:labels.reset, icon:'undo', labelPosition:'tooltip',
                action:'gramlot_index.indexResetWidgets'});
        };
        const general = section('appearance.theme', 'Theme').div({
            class:'gramlot-settings-editor', data_settings_controls:true});
        const style = section('appearance.style', 'Style', {tools:styleTools}).div({
            class:'gramlot-settings-editor', datapath:'.style', data_settings_controls:true});
        const fields = general.formlet({columns:1, lbl_position:'L', lbl_text_align:'right',
            box_c_width:'100%', gap:'8px 12px'});
        const prefix = this.constructor.settingsId ?? this.constructor.shellId;
        fields.filteringSelect({id:prefix+'-theme', lbl:'Scheme', value:'^.theme',
            values:'auto:System,light:Light,dark:Dark', width:'min(100%, 12rem)', validate_notnull:true});
        fields.horizontalSlider({id:prefix+'-brightness', lbl:'Brightness',
            value:'^.brightness', thin:true, min:-4, max:4, step:1, live:true, width:'min(100%, 12rem)'});
        fields.colorpicker({id:prefix+'-tint', lbl:'Tint', value:'^.tint', live:true});
        fields.filteringSelect({id:prefix+'-focusRing', lbl:'Focus ring', value:'^.focusRing', values:'none:None,thin:Thin,dashed:Dashed,standard:Standard,custom:Custom', validate_notnull:true});
        const group = fields.div({class:'gramlot-focus-editor', data_preset:'^.focusRing'});
        const outline = group.formlet({datapath:'.outline', columns:2, lbl_position:'TL',
            lbl_text_align:'left', gap:'8px 12px'});
        outline.numberTextBox({id:`${prefix}-outline-width`, lbl:'Width (px)', value:'^.width',
            dtype:'L', min:1, max:6, validate_notnull:true});
        outline.filteringSelect({id:`${prefix}-outline-style`, lbl:'Style', value:'^.style',
            values:'solid:Solid,dashed:Dashed,dotted:Dotted,double:Double', validate_notnull:true});
        outline.colorpicker({id:`${prefix}-outline-color`, lbl:'Color', value:'^.color'});
        outline.numberTextBox({id:`${prefix}-outline-offset`, lbl:'Offset (px)', value:'^.offset',
            dtype:'L', min:-6, max:6, validate_notnull:true});
        group.div('Preview', {class:'gramlot-focus-preview'});
        const panel = style.formlet({columns:1, lbl_position:'L', lbl_text_align:'right', gap:'2px 10px'});
        panel.filteringSelect({id:prefix+'-baseTheme', lbl:'Base theme',
            width:'min(100%, 12rem)', value:'^.name', values:'^.names', validate_notnull:true});
        panel.filteringSelect({id:prefix+'-palette', lbl:'Color variant',
            width:'min(100%, 12rem)', value:'^.palette', values:'default:Theme default,indigo:Indigo,purple:Purple,green:Green,teal:Teal,orange:Orange,red:Red,neutral:Neutral', hidden:'^.locked.palette', validate_notnull:true});
        for (const [key,lbl] of [['roundness','Rounding'], ['density','Spacing'],
            ['fontSize','Font size']]) {
            if (key === 'density') {
                panel.slider2d({id:prefix+'-density', lbl, point:'^.spacing',
                    min:-50, max:50, step:0.1, curve:'quadratic', hidden:'^.locked.density'});
                continue;
            }
            panel.horizontalSlider({id:prefix+'-'+key, lbl, value:'^.'+key, width:'min(100%, 10rem)',
                min:'^.min.'+key, max:'^.max.'+key, hidden:'^.locked.'+key, step:1, live:true, thin:true});
        }
        for (const [key,label] of [['bevel','Curvature'],['iconSize','Icon size'],
            ['iconBoxPadding','Icon box padding'],['iconBoxRadius','Icon box radius']]) {
            const row = panel.div({lbl:label, class:'gramlot-widget-scale', hidden:'^.locked.'+key});
            row.horizontalSlider({id:prefix+'-'+key, aria_label:label, value:'^.'+key, width:'100%',
                min:'^.min.'+key, max:'^.max.'+key, step:1, live:true, thin:true});
            row.span('^.reading.'+key);
        }
        panel.filteringSelect({id:prefix+'-labelPosition', lbl:'Toolbar labels',
            width:'min(100%, 12rem)', value:'^.labelPosition', validate_notnull:true, values:'auto:Automatic,beside:Beside,below:Below,tooltip:Icons only'});
        panel.checkbox({id:prefix+'-motion', lbl:'Animations',
            value:'^.motion', hidden:'^.locked.motion', mode:'switch'});
        const widgets = section('appearance.widgets', labels.widget, {tools:widgetTools}).div({
            class:'gramlot-settings-editor'});
        const preview = widgets.div({class:'gramlot-widget-preview'});
        preview.textbox({id:`${prefix}-widget-preview`, lbl:'Name', value:'Ada'});
        preview.numberTextBox({lbl:'Quantity', dtype:'L', value:3});
        const controls = widgets.formlet({datapath:'_gramlot.settings', data_settings_controls:true,
            columns:1, lbl_position:'L', lbl_text_align:'right', gap:'2px 10px'});
        controls.radioButtonText({id:`${prefix}-widget-variant`, lbl:labels.variant, cols:2,
            value:'^.widgets.variant', default:'theme', values:'theme:Theme,card:Card'});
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
