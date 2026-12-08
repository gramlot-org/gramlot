import tree from './tree.js';
import {MultiValueEditor} from './multi-value-editor.js';
import {checkBoxChoices} from './check-box-text.js';
import {EditingStatus} from './editing-status.js';
import {defineComponent, defineCollection} from './registry.js';
import {numericRange, numericRangeParameters} from './numeric-range.js';
import {Knob, StarRating} from './graphical-ranges.js';
import {NativeControl, ChoiceGroup} from './bases.js';
import {Labelbox} from './labelbox.js';
import {TypedEditor, numberEditor, dateEditor, timeEditor} from './typed-editor.js';
import {CalendarControl} from './date-calendar.js';
import {FieldState} from './field-state.js';
import {searchField, searchVariant} from './search-field.js';
import {ChoiceEditor, localChoices, callbackChoices} from './choice-editor.js';
import {databaseChoices, databaseParameters} from './database-choices.js';

export const Textbox = defineComponent({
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
                margin:0;border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,ButtonBorder);border-radius:var(--md-sys-shape-corner-full,999px);
                background:var(--gramlot-switch-off,var(--md-sys-color-surface-container-highest,Canvas));transition:background var(--md-sys-motion-duration-short2,100ms) var(--md-sys-motion-easing-standard,ease)}
                input[role=switch]::before{content:'';position:absolute;top:var(--gramlot-switch-inset,2px);bottom:var(--gramlot-switch-inset,2px);left:var(--gramlot-switch-inset,2px);width:calc(var(--gramlot-switch-height,1.4em) - 2 * var(--gramlot-switch-inset,2px) - 2px);
                    border-radius:50%;background:var(--gramlot-switch-thumb,var(--md-sys-color-outline,ButtonText));box-shadow:var(--gramlot-sys-elevation-shadow-1,none);transition:left var(--md-sys-motion-duration-short2,100ms) var(--md-sys-motion-easing-standard,ease)}
                input[role=switch]:checked{background:var(--gramlot-switch-on,var(--md-sys-color-primary,Highlight));border-color:transparent}
                input[role=switch]:checked::before{background:var(--gramlot-switch-thumb,var(--md-sys-color-on-primary,HighlightText));left:calc(100% - var(--gramlot-switch-height,1.4em) + var(--gramlot-switch-inset,2px) + 2px)}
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
    name: 'passwordbox', tag: 'gramlot-passwordbox', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        placeholder: {dtype: 'T', qualification: 'intl_str', default: '', target: 'control'}
    },
    implementation: textEditor('input', 'password')
});
export const RadioButton = defineComponent({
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
    name: 'colorpicker', tag: 'gramlot-colorpicker', base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: 'T', default: '#000000', binding: 'twoWay'}},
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
                :host([data-thin]) input[type=range]{min-block-size:max(32px,var(--gramlot-touch-target,0px))}
                .range-anchor{display:inline-flex;position:relative;vertical-align:middle;max-width:100%;${vertical ? '' : 'width:100%'}}
                .range-anchor input{margin:0}
                .range-value{position:absolute;pointer-events:none;padding:3px 7px;border-radius:var(--gramlot-radius-sm,var(--md-sys-shape-corner-extra-small,4px));white-space:nowrap;
                  z-index:1;font:inherit;font-weight:var(--md-sys-typescale-emphasized-label-large-weight,600);font-size:var(--md-sys-typescale-label-large-size,13px);line-height:var(--md-sys-typescale-label-large-line-height,1.25);font-variant-numeric:tabular-nums;
                  background:var(--md-sys-color-inverse-surface,CanvasText);color:var(--md-sys-color-inverse-on-surface,Canvas);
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
    name: 'horizontalSlider', tag: 'gramlot-horizontal-slider', base: NativeControl,
    mixins: [Labelbox, FieldState], parameters: rangeParameters, sourceContext: true, implementation: rangeEditor(false)
});
export const VerticalSlider = defineComponent({
    name: 'verticalSlider', tag: 'gramlot-vertical-slider', base: NativeControl,
    mixins: [Labelbox, FieldState], parameters: rangeParameters, sourceContext: true, implementation: rangeEditor(true)
});
export const NumberTextBox = defineComponent({
    name: 'numberTextBox', tag: 'gramlot-number-text-box', base: TypedEditor, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: ['L', 'R', 'N'], nullable: true, binding: 'twoWay'},
        dtype: {dtype: 'T', default: 'R'}, min: {dtype: 'R', nullable: true, binding: 'read'},
        max: {dtype: 'R', nullable: true, binding: 'read'}}, implementation: numberEditor
});
export const DateTextBox = defineComponent({
    name: 'dateTextBox', tag: 'gramlot-date-text-box', base: TypedEditor, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: 'D', nullable: true, binding: 'twoWay'},
        workdate: {dtype: 'T', nullable: true, binding: 'read'},
        period_to: {dtype: 'T', nullable: true},
        calendar: {dtype: 'B', default: true, binding: 'read'}}, implementation: dateEditor
});
export const DateCalendar = defineComponent({
    name:'dateCalendar', tag:'gramlot-date-calendar', base:CalendarControl, mixins:[Labelbox, FieldState],
    parameters:{}, implementation:Base => class extends Base {}
});
export const TimeTextBox = defineComponent({
    name: 'timeTextBox', tag: 'gramlot-time-text-box', base: TypedEditor, mixins: [Labelbox, FieldState],
    parameters: {value: {dtype: 'H', nullable: true, binding: 'twoWay'}}, implementation: timeEditor
});
export const FilteringSelect = defineComponent({
    name: 'filteringSelect', tag: 'gramlot-filtering-select', base: ChoiceEditor, mixins: [Labelbox, FieldState],
    parameters: {values: {dtype: 'T', default: '', binding: 'read'}, separator: {dtype: 'T', default: ',', binding: 'read'}},
    variants:[{...searchVariant, css:searchVariant.css + '.search-entry>.choice-toggle{display:none}'}],
    implementation: Base => class extends searchField(localChoices(Base), field => field.choose({id:null, caption:''})) {
        constructor() {
            super();
            this.control.addEventListener('click', () => {
                if (this.parameters.variant === 'search' && this.choices.hidden) this.search('');
            });
        }
    }
});
export const CallbackSelect = defineComponent({
    name: 'callbackSelect', tag: 'gramlot-callback-select', base: ChoiceEditor, mixins: [Labelbox, FieldState],
    parameters: {callback: {dtype: 'T'}}, implementation: callbackChoices
});
export const ComboBox = defineComponent({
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
        get choiceSource() { return this.#storeSource ?? super.choiceSource; }
        loadChoices(keywords) {
            const store = this.#context.getStaticData(this.#context.attrDatapath('store'));
            return this.constructor.loadChoices({...this.parameters, store}, this.pageContext, keywords);
        }
    }
});
export const DbSelect = defineComponent({
    name:'dbSelect', tag:'gramlot-db-select', base:ChoiceEditor, mixins:[Labelbox, FieldState],
    parameters:{...databaseParameters, value:{dtype:['T','L'], nullable:true, binding:'twoWay'},
        autoSelect:{dtype:'B', default:false, binding:'read'}}, implementation:databaseChoices
});
export const DbComboBox = defineComponent({
    name:'dbComboBox', tag:'gramlot-db-combo-box', base:ChoiceEditor, mixins:[Labelbox, FieldState],
    parameters:databaseParameters, implementation:Base => class extends databaseChoices(Base) {
        static get constrained() { return false; }
    }
});
export const CheckBoxText = defineComponent({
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
        dbtable: {dtype: 'T', binding: 'read'},
        method: {dtype: 'T', binding: 'read'},
        caption_field: {dtype: 'T', binding: 'read'},
        order_by: {dtype: 'T', binding: 'read'},
        condition: {dtype: 'T', binding: 'read'}
    }, implementation: checkBoxChoices
});
export default defineCollection({name: 'inputs', dependencies:[tree], components: [EditingStatus, Textbox, Checkbox, RadioButtonText,
    TextBoxArea, Passwordbox, RadioButton, Colorpicker, HorizontalSlider, VerticalSlider, Knob, StarRating,
    NumberTextBox, DateTextBox, TimeTextBox, FilteringSelect, CallbackSelect, ComboBox, DbSelect, DbComboBox, CheckBoxText, DateCalendar, MultiValueEditor]});
