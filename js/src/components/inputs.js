import {Slider2d} from './slider2d.js';
import tree from './tree.js';
import {renderIcon} from '../icons.js';
import {contentText} from './content-messages.js';
import {checkBoxChoices} from './check-box-text.js';
import {EditingStatus} from './editing-status.js';
import {defineComponent, defineCollection} from './registry.js';
import {numericRange, numericRangeParameters} from './numeric-range.js';
import {Knob, StarRating} from './graphical-ranges.js';
import {NativeControl, ChoiceGroup} from './bases.js';
import {Labelbox} from './labelbox.js';
import {widgetSample} from '../view/labelbox.js';
import {TypedEditor, numberEditor, dateEditor, timeEditor} from './typed-editor.js';
import {CalendarControl} from './date-calendar.js';
import {FieldState} from './field-state.js';
import {searchField, searchVariant} from './search-field.js';
import {ChoiceEditor, localChoices, callbackChoices} from './choice-editor.js';
import {databaseChoices, databaseParameters} from './database-choices.js';

export const Textbox = defineComponent({
    examples:[{
        title: "Edit a title",
        build(pane) {
            pane.textbox({value:'^.title', default:'Reading list', lbl:'Title', live:true});
            pane.p('^.title');
        }
    }],
    name: 'textbox', tag: 'gramlot-textbox', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        placeholder: {dtype: 'T', qualification: 'intl_str', default: '', target: 'control'}
    },
    variants:[searchVariant],
    implementation: Base => searchField(textEditor('input', 'text')(Base), field => {
        const {Event} = field.ownerDocument.defaultView;
        field.control.value = '';
        field.control.dispatchEvent(new Event('input', {bubbles:true, composed:true}));
        field.control.dispatchEvent(new Event('change', {bubbles:true}));
    })
});
export const Checkbox = defineComponent({
    examples: [{
        title: 'Toggle a button',
        build(pane) {
            pane.checkbox({value: '^.disabled', default: true, label: 'Disable button'});
            pane.button('Continue', {disabled: '^.disabled'});
        }
    }],
    name: 'checkbox', tag: 'gramlot-checkbox', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'B', binding: 'twoWay'},
        mode: {dtype: 'T', default: 'checkbox', binding: 'read', enum: ['checkbox', 'switch']},
        switch_color: {dtype: 'T', nullable: true, default: null, binding: 'read'},
        label: {dtype: 'T', qualification: 'intl_str', default: '', target: 'optionCaption'}
    },
    implementation: Base => class extends Base {
        createControl() { const input = this.ownerDocument.createElement('input'); input.type = 'checkbox'; return input; }
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = `input[role=switch]{appearance:none;position:relative;flex:none;cursor:pointer;
                width:var(--gramlot-switch-width,2.5em);height:var(--gramlot-switch-height,1.4em);min-width:0;min-height:0;
                margin:0;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,ButtonBorder);border-radius:var(--gramlot-sys-shape-corner-full,999px);
                background:var(--gramlot-switch-off,var(--gramlot-color-fill-secondary,Canvas));transition:background var(--gramlot-sys-motion-duration-short2,100ms) var(--gramlot-sys-motion-easing-standard,ease)}
                input[role=switch]::before{content:'';position:absolute;top:var(--gramlot-switch-inset,2px);bottom:var(--gramlot-switch-inset,2px);left:var(--gramlot-switch-inset,2px);width:calc(var(--gramlot-switch-height,1.4em) - 2 * var(--gramlot-switch-inset,2px) - 2px);
                    border-radius:50%;background:var(--gramlot-switch-thumb,var(--gramlot-color-border,ButtonText));box-shadow:var(--gramlot-sys-elevation-shadow-1,none);transition:left var(--gramlot-sys-motion-duration-short2,100ms) var(--gramlot-sys-motion-easing-standard,ease)}
                input[role=switch]:checked{background:var(--gramlot-switch-on,var(--gramlot-color-primary,Highlight));border-color:transparent}
                input[role=switch]:checked::before{background:var(--gramlot-switch-thumb,var(--gramlot-color-primary-ink,HighlightText));left:calc(100% - var(--gramlot-switch-height,1.4em) + var(--gramlot-switch-inset,2px) + 2px)}
                input[role=switch]:disabled{cursor:not-allowed}
                @media(forced-colors:active){
                    input[role=switch]{forced-color-adjust:none;background:Canvas;border-color:ButtonText}
                    input[role=switch]::before{background:ButtonText}
                    input[role=switch]:checked{background:Highlight;border-color:Highlight}
                    input[role=switch]:checked::before{background:HighlightText}
                    input[role=switch]:disabled{border-color:GrayText}
                }
                @media(prefers-reduced-motion:reduce){input[role=switch],input[role=switch]::before{transition:none}}`;
            this.shadowRoot.append(style);
            this.control.addEventListener('click', event => { if (this.control.readOnly) event.preventDefault(); });
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const mode = this.parameters.mode;
            if (!this.constructor.gramlotComponent.parameters.mode.enum.includes(mode)) throw new TypeError('checkbox mode must be checkbox or switch');
            if (mode === 'switch') this.control.setAttribute('role', 'switch');
            else this.control.removeAttribute('role');
            if (mode === 'switch' && this.parameters.switch_color != null) {
                this.control.style.setProperty('--gramlot-switch-on', this.parameters.switch_color);
            } else this.control.style.removeProperty('--gramlot-switch-on');
            return rest;
        }
        readControlValue() { return this.control.checked; }
        writeControlValue(value) { this.control.checked = value; }
    }
});
export const RadioButtonText = defineComponent({
    examples:[{
        title: "Choose a delivery method",
        build(pane) {
            pane.radioButtonText({value:'^.delivery', default:'mail', values:'mail:Mail,pickup:Pickup', lbl:'Delivery'});
        }
    }],
    name: 'radioButtonText', tag: 'gramlot-radio-button-text', base: ChoiceGroup, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        values: {dtype: 'T', binding: 'read'},
        cols: {dtype: 'L', default: 1, binding: 'read'}
    },
    implementation: Base => class extends Base {
        get choiceType() { return 'radio'; }
        get multiple() { return false; }
    }
});
// Text variants keep the same editing contract, including IME and live/commit.
function textEditor(tag, type) {
    return Base => class extends Base {
        createControl() {
            const control = this.ownerDocument.createElement(tag);
            if (tag === 'input') control.type = type;
            return control;
        }
        readControlValue() { return this.control.value; }
        writeControlValue(value) { if (this.control.value !== (value ?? '')) this.control.value = value ?? ''; }
    };
}
export const TextBoxArea = defineComponent({
    examples:[{
        title: "Edit meeting notes",
        build(pane) {
            pane.textBoxArea({value:'^.notes', default:'Discuss the next edition.', lbl:'Notes', rows:3});
        }
    }],
    name: 'textBoxArea', tag: 'gramlot-text-box-area', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        placeholder: {dtype: 'T', qualification: 'intl_str', default: '', target: 'control'},
        rows: {dtype: 'L', default: 4, binding: 'read', target: 'control'},
        cols: {dtype: 'L', default: 24, binding: 'read', target: 'control'}
    },
    implementation: textEditor('textarea')
});
export const Passwordbox = defineComponent({
    examples:[{
        title: "Enter a masked value",
        build(pane) {
            pane.passwordbox({value:'^.entry', lbl:'Sample password', placeholder:'Try a sample value', reveal:true});
        }
    }],
    name: 'passwordbox', tag: 'gramlot-passwordbox', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        placeholder: {dtype: 'T', qualification: 'intl_str', default: '', target: 'control'},
        reveal: {dtype: 'B', default: false, binding: 'read'}
    },
    css: `
        .reveal-entry { position:relative; }
        .reveal-entry > input#control { padding-inline-end:calc(max(24px, var(--gramlot-touch-target,0px)) + 4px); }
        .reveal { position:absolute; inset-inline-end:1px; inset-block:1px; display:grid; place-items:center; padding:0;
            inline-size:max(24px, var(--gramlot-touch-target,0px)); min-block-size:0; border:0;
            border-radius:var(--gramlot-field-radius,4px); background:transparent; color:var(--gramlot-text-secondary,GrayText); cursor:pointer; }
        .reveal:enabled:hover { color:var(--gramlot-ink,CanvasText); background:var(--gramlot-surface-subtle,ButtonFace); }
        .reveal:disabled { cursor:not-allowed; opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38); }
    `,
    implementation: Base => passwordReveal(textEditor('input', 'password')(Base))
});
// The reveal button changes only the input type: the value and its binding stay as they are.
function passwordReveal(Base) {
    return class extends Base {
        #reveal = null;
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const entry = this.control.parentElement;
            if (this.parameters.reveal && !this.#reveal) {
                const button = this.ownerDocument.createElement('button');
                button.type = 'button';
                button.className = 'reveal';
                const icon = this.ownerDocument.createElement('span');
                button.append(icon);
                // A pointer click keeps the caret in the field; Tab still reaches the button.
                button.addEventListener('mousedown', event => event.preventDefault());
                button.addEventListener('click', () => this.#show(this.control.type === 'password'));
                entry.append(button);
                entry.classList.add('reveal-entry');
                this.#reveal = {button, icon};
                this.#show(false);
            } else if (!this.parameters.reveal && this.#reveal) {
                this.#show(false);
                this.#reveal.button.remove();
                entry.classList.remove('reveal-entry');
                this.#reveal = null;
            }
            if (this.#reveal) this.#reveal.button.disabled = this.control.disabled;
            return rest;
        }
        #show(visible) {
            this.control.type = visible ? 'text' : 'password';
            if (!this.#reveal) return;
            const {button, icon} = this.#reveal;
            const label = contentText(this.ownerDocument, visible ? 'Hide password' : 'Show password');
            button.setAttribute('aria-pressed', String(visible));
            button.setAttribute('aria-label', label);
            button.title = label;
            renderIcon(this, icon, visible ? 'eye-off' : 'eye');
        }
        writeControlValue(value) {
            // A new value from Data hides the text again.
            const changed = this.control.value !== (value ?? '');
            super.writeControlValue(value);
            if (changed && this.#reveal) this.#show(false);
        }
    };
}
export const RadioButton = defineComponent({
    examples:[{
        title: "Select a response",
        build(pane) {
            pane.radioButton({value:'^.accept', label:'Accept', group:'response'});
            pane.radioButton({value:'^.decline', label:'Decline', group:'response'});
        }
    }],
    name: 'radioButton', tag: 'gramlot-radio-button', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'B', default: false, binding: 'twoWay'},
        label: {dtype: 'T', qualification: 'intl_str', default: '', target: 'optionCaption'},
        group: {dtype: 'T', nullable: true, binding: 'read'}
    },
    implementation: Base => class extends Base {
        createControl() { const input = this.ownerDocument.createElement('input'); input.type = 'radio'; return input; }
        readControlValue() { return this.control.checked; }
        writeControlValue(value) { this.control.checked = value; }
    }
});
export const Colorpicker = defineComponent({
    examples:[{
        title: "Choose a swatch",
        build(pane) {
            pane.colorpicker({value:'^.ink', default:'#266853', lbl:'Ink'});
            pane.div('Swatch', {background:'^.ink', height:'3rem', aria_label:'Selected color'});
        }
    }],
    name: 'colorpicker', tag: 'gramlot-colorpicker', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: 'T', default: '#000000', binding: 'twoWay'}},
    css: `
        input[type=color] {
            appearance:none;
            inline-size:max(24px, var(--gramlot-field-height,28px), var(--gramlot-touch-target,0px));
            block-size:max(24px, var(--gramlot-field-height,28px), var(--gramlot-touch-target,0px));
            padding:2px;
            border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,ButtonBorder);
            border-radius:min(var(--gramlot-radius-sm,4px),4px);
            background:var(--gramlot-surface,Canvas);
        }
        input[type=color]:enabled { cursor:pointer; }
        input[type=color]::-webkit-color-swatch-wrapper { padding:0; }
        input[type=color]::-webkit-color-swatch { border:0; border-radius:1px; }
        input[type=color]::-moz-color-swatch { border:0; border-radius:1px; }
    `,
    implementation: textEditor('input', 'color')
});
const rangeParameters = {
    thin: {dtype:'B', default:false, binding:'read'},
    showValue: {dtype:'B', default:false, binding:'read'},
    ...numericRangeParameters
};
function rangeEditor(vertical) {
    return Base => class extends numericRange(Base) {
        #bubble;
        #dragEvents;

        constructor() {
            super();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = `
                :host([data-thin]) input{appearance:none;background:transparent;border:0;padding:0}
                :host([data-thin]) input::-webkit-slider-runnable-track{block-size:2px;background:var(--gramlot-border-control,GrayText);border-radius:2px}
                :host([data-thin]) input::-webkit-slider-thumb{appearance:none;inline-size:12px;block-size:12px;margin-block-start:-5px;
                  background:var(--gramlot-action,Highlight);border-radius:50%}
                :host([data-thin]) input::-moz-range-track{block-size:2px;background:var(--gramlot-border-control,GrayText)}
                :host([data-thin]) input::-moz-range-thumb{width:12px;height:12px;border:0;border-radius:50%;background:var(--gramlot-action,Highlight)}
                :host([data-thin]) input[type=range]{min-block-size:max(var(--gramlot-slider-min-height,32px),var(--gramlot-touch-target,0px))}
                .range-anchor{display:inline-flex;position:relative;vertical-align:middle;max-width:100%;${vertical ? '' : 'width:100%'}}
                .range-anchor input{margin:0}
                .range-value{position:absolute;pointer-events:none;padding:3px 7px;border-radius:var(--gramlot-radius-sm,var(--gramlot-sys-shape-corner-extra-small,4px));white-space:nowrap;
                  z-index:1;font:inherit;font-weight:var(--gramlot-sys-typescale-emphasized-label-large-weight,600);font-size:var(--gramlot-sys-typescale-label-large-size,13px);line-height:var(--gramlot-sys-typescale-label-large-line-height,1.25);font-variant-numeric:tabular-nums;
                  background:var(--gramlot-color-bg-spotlight,CanvasText);color:var(--gramlot-color-text-light-solid,Canvas);
                  ${vertical ? 'left:100%;bottom:var(--range-position);transform:translateY(50%)' :
                    'bottom:calc(50% + 10px);inset-inline-start:var(--range-position);transform:translateX(-50%)'}}
                ${vertical ? '' : '.range-anchor:dir(rtl) .range-value{transform:translateX(50%)}'}
                .range-value[hidden]{display:none}
            `;
            this.shadowRoot.append(style);
            this.control.addEventListener('pointerdown', event => {
                if (!this.parameters.showValue || !event.isPrimary || event.button !== 0) return;
                this.#hideValue();
                const win = doc.defaultView;
                this.#dragEvents = new win.AbortController();
                const options = {capture:true, signal:this.#dragEvents.signal};
                for (const type of ['pointerup','pointercancel']) win.addEventListener(type, end => {
                    if (end.pointerId === event.pointerId) this.#hideValue();
                }, options);
                win.addEventListener('blur', () => this.#hideValue(), options);
                this.#showValue();
            });
            this.control.addEventListener('blur', () => this.#hideValue());
            this.control.addEventListener('keydown', event => {
                if (this.parameters.showValue && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(event.key)) {
                    this.#showValue();
                }
            });
            this.control.addEventListener('input', () => this.#updateValue());
        }
        #showValue() {
            this.#bubble.hidden = false;
            this.#updateValue();
        }
        #updateValue() {
            if (!this.#bubble || this.#bubble.hidden) return;
            const control = this.control;
            const min = Number(control.min), max = Number(control.max);
            const fraction = max > min ? (control.valueAsNumber - min) / (max - min) : 0;
            const radius = this.parameters.thin ? 6 : 8;
            this.#bubble.style.setProperty('--range-position', `calc(${fraction * 100}% + ${(1 - 2 * fraction) * radius}px)`);
            this.#bubble.textContent = control.valueAsNumber.toLocaleString(this.closest('[lang]')?.lang || this.pageContext.locale,
                {maximumSignificantDigits:21});
        }
        #hideValue() {
            this.#dragEvents?.abort();
            this.#dragEvents = null;
            if (this.#bubble) this.#bubble.hidden = true;
        }
        #prepareBubble() {
            const anchor = this.ownerDocument.createElement('span');
            anchor.className = 'range-anchor';
            this.control.before(anchor);
            this.#bubble = this.ownerDocument.createElement('span');
            this.#bubble.className = 'range-value';
            this.#bubble.hidden = true;
            this.#bubble.setAttribute('aria-hidden','true');
            anchor.append(this.control, this.#bubble);
        }
        releaseControl() {
            this.#hideValue();
            super.releaseControl();
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            this.toggleAttribute('data-thin', this.parameters.thin);
            if (this.parameters.showValue && !this.#bubble) this.#prepareBubble();
            if (!this.parameters.showValue || this.parameters.disabled) this.#hideValue();
            else this.#updateValue();
            return rest;
        }
        createControl() {
            const control = super.createControl();
            if (vertical) {
                control.style.cssText = 'writing-mode:vertical-lr;direction:rtl;width:var(--gramlot-slider-width,1.5rem);height:var(--gramlot-slider-height,10rem)';
                control.setAttribute('aria-orientation', 'vertical');
            } else control.style.width = '100%';
            return control;
        }
        writeControlValue(value) {
            super.writeControlValue(value);
            this.#updateValue();
        }
    };
}
export const HorizontalSlider = defineComponent({
    examples: [{
        title: 'Adjust a number',
        build(pane) {
            pane.horizontalSlider({lbl: 'Volume', value: '^.volume', default: 40, min: 0, max: 100});
            pane.numberTextBox({lbl: 'Volume', value: '^.volume', min: 0, max: 100});
        }
    }],
    name: 'horizontalSlider', tag: 'gramlot-horizontal-slider', base: NativeControl,
    mixins: [Labelbox, FieldState], parameters: rangeParameters, sourceContext: true, implementation: rangeEditor(false)
});
export const VerticalSlider = defineComponent({
    examples:[{
        title: "Adjust the volume",
        build(pane) {
            pane.verticalSlider({value:'^.setting', lbl:'Volume', min:0, max:100, default:35, showValue:true, height:'130px'});
        }
    }],
    name: 'verticalSlider', tag: 'gramlot-vertical-slider', base: NativeControl,
    mixins: [Labelbox, FieldState], parameters: rangeParameters, sourceContext: true, implementation: rangeEditor(true)
});
export const NumberTextBox = defineComponent({
    examples:[{
        title: "Edit a bounded quantity",
        build(pane) {
            pane.numberTextBox({value:'^.quantity', default:4, dtype:'L', min:1, max:12, lbl:'Quantity'});
        }
    }],
    name: 'numberTextBox', tag: 'gramlot-number-text-box', base: TypedEditor, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: ['L', 'R', 'N'], nullable: true, binding: 'twoWay'},
        dtype: {dtype: 'T', default: 'R'}, min: {dtype: 'R', nullable: true, binding: 'read'},
        max: {dtype: 'R', nullable: true, binding: 'read'},
        spinner: {dtype: 'B', default: false}, step: {dtype: 'R', default: 1, binding: 'read'}}, implementation: numberEditor
});
export const DateTextBox = defineComponent({
    examples:[{
        title: "Choose a date",
        build(pane) {
            pane.dateTextBox({value:'^.day', lbl:'Appointment date'});
        }
    }],
    name: 'dateTextBox', tag: 'gramlot-date-text-box', base: TypedEditor, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: 'D', nullable: true, binding: 'twoWay'},
        workdate: {dtype: 'T', nullable: true, binding: 'read'},
        period_to: {dtype: 'T', nullable: true},
        calendar: {dtype: 'B', default: true, binding: 'read'}}, implementation: dateEditor
});
export const DateCalendar = defineComponent({
    examples:[{
        title: "Pick a calendar day",
        build(pane) {
            pane.dateCalendar({value:'^.day', lbl:'Appointment'});
            pane.dateTextBox({value:'^.day', lbl:'Selected date'});
        }
    }],
    name:'dateCalendar', tag:'gramlot-date-calendar', base:CalendarControl, mixins:[Labelbox, FieldState],
    parameters:{}, implementation:Base => class extends Base {}
});
export const TimeTextBox = defineComponent({
    examples:[{
        title: "Enter a start time",
        build(pane) {
            pane.timeTextBox({value:'^.opening', lbl:'Opening time'});
        }
    }],
    name: 'timeTextBox', tag: 'gramlot-time-text-box', base: TypedEditor, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: 'H', nullable: true, binding: 'twoWay'}}, implementation: timeEditor
});
export const FilteringSelect = defineComponent({
    examples:[{
        title: "Search the list of cities",
        build(pane) {
            pane.filteringSelect({value:'^.city', default:'to', values:'to:Turin,mi:Milan,ge:Genoa', lbl:'City'});
        }
    }],
    name: 'filteringSelect', tag: 'gramlot-filtering-select', base: ChoiceEditor, mixins: [Labelbox, FieldState],
    parameters: {values: {dtype: 'T', default: '', binding: 'read'}, separator: {dtype: 'T', default: ',', binding: 'read'}},
    variants:[{...searchVariant, css:searchVariant.css + '.search-entry>.choice-toggle{display:none}'}],
    implementation: Base => class extends searchField(localChoices(Base), field => field.choose({id:null, caption:''})) {
        #sample;
        constructor() {
            super();
            this.control.addEventListener('click', () => {
                if ((this.dataset.widgetSample || this.parameters.variant === 'search') && this.choices.hidden) this.search('');
            });
        }
        connectedCallback() {
            super.connectedCallback();
            if (!this.dataset.widgetSample || this.#sample) return;
            this.control.inputMode = 'none';
            this.control.setAttribute('aria-autocomplete','none');
            this.control.addEventListener('beforeinput', event => event.preventDefault());
            this.#sample = this.ownerDocument.createElement('span');
            this.#sample.setAttribute('aria-hidden','true');
            this.control.parentElement.append(this.#sample);
            this.selectionResolved(null);
        }
        static get observedAttributes() { return ['data-widget-color']; }
        attributeChangedCallback(name, previous, color) {
            this.controlBox.style.setProperty('--_gramlot-widget-color',color);
        }
        renderChoice(row, item) {
            if (!this.dataset.widgetSample) return super.renderChoice(row,item);
            item.setAttribute('aria-label',row.caption);
            const sample = this.ownerDocument.createElement('span');
            sample.setAttribute('aria-hidden','true');
            item.append(sample,this.ownerDocument.createTextNode(row.caption));
            this.paintSample(sample,row.id);
        }
        paintSample(sample, key) {
            sample.className = 'widget-sample';
            sample.removeAttribute('style');
            Object.assign(sample.style,widgetSample(this.dataset.widgetSample,key));
        }
        selectionAccepted(row) { this.selectionResolved(row); }
        selectionResolved(row) {
            if (this.#sample) this.paintSample(this.#sample,row?.id ?? 'theme');
        }
    }
});
export const CallbackSelect = defineComponent({
    examples:[{
        title: "Filter local cities with a page callback",
        build(pane) {
            const {binding} = pane.rootBuilder;
            if (!Object.hasOwn(binding.gramlot.logic, 'catalog_example_cities')) {
                class Cities {
                    search(node, query) {
                        const cities = [{id:'to',name:'Turin'}, {id:'ge',name:'Genoa'}, {id:'mi',name:'Milan'}];
                        const rows = cities.filter(city => '_id' in query ? city.id === query._id
                            : city.name.toLowerCase().includes((query._querystring ?? '').toLowerCase()));
                        return {rows, identifier:'id', caption:'name'};
                    }
                }
                binding.logicRegistry.register(Cities,{group:'catalog_example_cities',resource:'gramlot:inputs'});
            }
            pane.callbackSelect({value:'^.city',callback:'catalog_example_cities.search',lbl:'City'});
        }
    }],
    name: 'callbackSelect', tag: 'gramlot-callback-select', base: ChoiceEditor, mixins: [Labelbox, FieldState],
    parameters: {callback: {dtype: 'T'}}, implementation: callbackChoices
});
export const ComboBox = defineComponent({
    examples:[{
        title: "Choose or enter a city",
        build(pane) {
            pane.comboBox({value:'^.city', values:'Turin,Milan,Genoa', lbl:'City'});
        }
    }],
    name: 'comboBox', tag: 'gramlot-combo-box', base: ChoiceEditor, mixins: [Labelbox, FieldState], sourceContext: true,
    parameters: {values: {dtype: 'T', default: '', binding: 'read'}, separator: {dtype: 'T', default: ',', binding: 'read'},
        store: {dtype: 'X', nullable: true, default: null, binding: 'read'}},
    implementation: Base => class extends localChoices(Base) {
        static get constrained() { return false; }
        // The store choices are read at the address of the `store` pointer when they load; the control
        // keeps only the path. `#storeSource` holds the path and is renewed when a Data change reaches it.
        #context; #storeSource = null;
        setSourceContext(context) { this.#context = context; }
        // `store` is a `^` parameter of dtype 'X': a change inside the choices Bag or a replacement at its
        // address projects the control again, and the renewed source makes it read the choices again.
        projectAttributes(attrs, adapt, changedPath = null) {
            const path = this.#context.attrDatapath('store');
            if (path === null) this.#storeSource = null;
            else if (this.#storeSource?.path !== path || changedPath === null || changedPath === path
                || changedPath.startsWith(`${path}.`) || path.startsWith(`${changedPath}.`)) this.#storeSource = {path};
            return super.projectAttributes(attrs, adapt);
        }
        get hasChoiceStore() { return this.#storeSource !== null; }
        get choiceSource() { return this.#storeSource ?? super.choiceSource; }
        loadChoices(keywords) {
            const store = this.#context.getStaticData(this.#context.attrDatapath('store'));
            return this.constructor.loadChoices({...this.parameters, store}, this.pageContext, keywords);
        }
    }
});
export const RemoteSelect = defineComponent({
    examples:[{
        title: "Search places through a page endpoint",
        build(pane) {
            pane.remoteSelect({value:'^.place', select_method:'searchPlaces', lbl:'Place'});
        }
    }],
    name:'remoteSelect', tag:'gramlot-remote-select', base:ChoiceEditor, mixins:[Labelbox, FieldState],
    parameters:{
        value:{dtype:['T','L'], nullable:true, binding:'twoWay'},
        select_method:{dtype:'T', binding:'read'},
        enrich_method:{dtype:'T', binding:'read'},
        template:databaseParameters.template, templateNull:databaseParameters.templateNull,
        columns:databaseParameters.columns, auxColumns:databaseParameters.auxColumns,
        hiddenColumns:databaseParameters.hiddenColumns, order_by:databaseParameters.order_by,
        limit:databaseParameters.limit, ignoreCase:databaseParameters.ignoreCase,
        searchDelay:databaseParameters.searchDelay, hasDownArrow:databaseParameters.hasDownArrow,
        emptyLabel:databaseParameters.emptyLabel, selectedCaption:databaseParameters.selectedCaption,
        selectedRecord:databaseParameters.selectedRecord, selectedCb:databaseParameters.selectedCb
    },
    implementation:Base => class extends databaseChoices(Base) {
        get matchTypedChoice() { return false; }
        projectAttributes(attrs, adapt) {
            if (!attrs.select_method?.trim()) throw new TypeError('remoteSelect requires select_method.');
            return super.projectAttributes(attrs, adapt);
        }
    }
});
export const DbSelect = defineComponent({
    examples:[{
        title: "Search a table provided by the page",
        build(pane) {
            pane.textbox({lbl:'Table', value:'^.table', placeholder:'package.table'});
            pane.dbSelect({value:'^.record', table:'^.table', disabled:'^.table:=!{}', lbl:'Record'});
            pane.p('Enter a table available to this page’s database selector.');
        }
    }],
    name:'dbSelect', tag:'gramlot-db-select', base:ChoiceEditor, mixins:[Labelbox, FieldState],
    parameters:{...databaseParameters, value:{dtype:['T','L'], nullable:true, binding:'twoWay'},
        autoSelect:{dtype:'B', default:false, binding:'read'}}, implementation:databaseChoices
});
export const DbComboBox = defineComponent({
    examples:[{
        title: "Search a table provided by the page",
        build(pane) {
            pane.textbox({lbl:'Table', value:'^.table', placeholder:'package.table'});
            pane.dbComboBox({value:'^.record', table:'^.table', disabled:'^.table:=!{}', lbl:'Record'});
            pane.p('Enter a table available to this page’s database selector.');
        }
    }],
    name:'dbComboBox', tag:'gramlot-db-combo-box', base:ChoiceEditor, mixins:[Labelbox, FieldState],
    parameters:databaseParameters, implementation:Base => class extends databaseChoices(Base) {
        static get constrained() { return false; }
    }
});
export const CheckBoxText = defineComponent({
    examples:[{
        title: "Select channels",
        build(pane) {
            pane.checkBoxText({value:'^.channels', default:'email', values:'email:Email,sms:SMS,post:Post', lbl:'Channels'});
        }
    }],
    name: 'checkBoxText', tag: 'gramlot-check-box-text', sourceContext:true, base: ChoiceGroup, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        values: {dtype: ['T','X'], default: '', binding: 'read'},
        cols: {dtype: 'L', default: 1, binding: 'read'},
        popup: {dtype: 'B', default: false, binding: 'read'},
        hierarchical: {dtype: 'B', default: false, binding: 'read'},
        eagerCheck: {dtype: 'B', default: false, binding: 'read'},
        checkChildren: {dtype: 'B', default: true, binding: 'read'},
        identifier: {dtype: 'T', binding: 'read'},
        labelAttribute: {dtype: 'T', binding: 'read'},
        table: {dtype: 'T', binding: 'read'},
        select_method: {dtype: 'T', binding: 'read'},
        caption_field: {dtype: 'T', binding: 'read'},
        order_by: {dtype: 'T', binding: 'read'},
        condition: {dtype: 'T', binding: 'read'}
    }, implementation: checkBoxChoices
});
export default defineCollection({name: 'inputs', dependencies:[tree], components: [EditingStatus, Textbox, Checkbox, RadioButtonText,
    TextBoxArea, Passwordbox, RadioButton, Colorpicker, HorizontalSlider, VerticalSlider, Slider2d, Knob, StarRating,
    NumberTextBox, DateTextBox, TimeTextBox, FilteringSelect, CallbackSelect, ComboBox, RemoteSelect, DbSelect, DbComboBox, CheckBoxText, DateCalendar]});
