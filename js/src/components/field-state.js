import {validateInput, validationParameters} from './validation.js';
import {ValidationRun} from '../validation-run.js';
import {positionPopup} from './popup.js';
import {parameterValues} from './parameters.js';

const MESSAGE_DURATION = 1800;
const MESSAGE_FADE_DURATION = 200;

/** Validation presentation; sessions own execution independently of mounted controls. */
export function FieldState(Base) {
    return class extends Base {
        get supportsFormValidation() { return true; }
        static validationParameters(attrs) {
            const parameters = {...parameterValues(this.gramlotComponent,attrs),...attrs};
            if (this.constrained && parameters.validate_select == null) parameters.validate_select = true;
            return parameters;
        }
        static get validationExecutor() { return validateInput; }
        get validationExecutor() { return this.constructor.validationExecutor; }
        connectedCallback() { super.connectedCallback(); if (this.pageContext?.form) this.pageContext.formValidate(); }
        #rejected = false;
        #projected;
        #messageTimer;
        #messageEvents;
        #validation = new ValidationRun();
        #validationCurrent;
        #rules = {};
        validationResult = null;
        constructor() {
            super();
            this.message = this.ownerDocument.createElement('small');
            this.message.id = 'field-message'; this.message.hidden = true;
            this.message.setAttribute('aria-live', 'polite');
            this.message.setAttribute('popover', 'manual');
            this.message.setAttribute('role', 'tooltip');
            const style = this.ownerDocument.createElement('style');
            style.textContent = `#control[aria-invalid="true"]{background:var(--gramlot-error-background,var(--md-sys-color-error-container,Canvas))}
                input#control[aria-invalid="true"],textarea#control[aria-invalid="true"]{color:var(--md-sys-color-on-error-container,CanvasText);border-color:var(--gramlot-error,var(--md-sys-color-error,Mark))}
                #field-message{position:fixed;inset:auto;margin:0;padding:.4em .65em;border:1px solid var(--gramlot-error,var(--md-sys-color-error,Mark));border-radius:var(--gramlot-radius-sm,4px);
                    color:var(--md-sys-color-on-error-container,CanvasText);background:var(--gramlot-error-background,var(--md-sys-color-error-container,Canvas));font:inherit;font-size:var(--md-sys-typescale-label-medium-size,12px);box-shadow:var(--gramlot-shadow,var(--gramlot-sys-elevation-shadow-2,none));
                    max-width:min(28em,var(--gramlot-popup-available-width,100vw));max-height:var(--gramlot-popup-available-height,100vh);overflow:auto;overflow-wrap:anywhere;opacity:1;transition:opacity ${MESSAGE_FADE_DURATION}ms var(--md-sys-motion-easing-standard-decelerate,ease-out)}
                #field-message[data-severity="warning"]{color:var(--gramlot-sys-color-on-warning-container,CanvasText);border-color:var(--gramlot-warning,var(--gramlot-sys-color-warning,Mark));background:var(--gramlot-warning-background,var(--gramlot-sys-color-warning-container,Canvas))}
                #field-message[data-fading]{opacity:0}
                @media(prefers-reduced-motion:reduce){#field-message{transition:none}}`;
            this.shadowRoot.append(style);
            this.control.setAttribute('aria-describedby', this.message.id);
            this.controlBox.append(this.message);
            this.control.addEventListener('input', () => this.cancelValidation());
            this.control.addEventListener('compositionstart', () => this.cancelValidation());
            this.control.addEventListener('focusin', () => this.#showMessage());
            this.control.addEventListener('mouseenter', () => this.#showMessage());
            this.control.addEventListener('keydown', event => {
                if (event.key === 'Escape') { this.cancelValidation(); this.#hideMessage(); }
            });
        }
        #hideMessage() {
            this.ownerDocument.defaultView.clearTimeout(this.#messageTimer);
            this.#messageEvents?.abort(); this.#messageEvents = null;
            if (!this.message.hidden) this.message.hidePopover();
            this.message.hidden = true;
            this.message.removeAttribute('data-fading');
        }
        #showMessage() {
            if (!this.message.textContent || !this.isConnected) return;
            this.#hideMessage();
            const view = this.ownerDocument.defaultView;
            this.message.hidden = false;
            this.message.showPopover();
            positionPopup(this.message, this.control);
            this.#messageTimer = view.setTimeout(() => {
                if (this.message.hidden) return;
                this.message.setAttribute('data-fading', '');
                this.#messageTimer = view.setTimeout(() => this.#hideMessage(), MESSAGE_FADE_DURATION);
            }, MESSAGE_DURATION);
            this.#messageEvents = new view.AbortController();
            const options = {capture:true, signal:this.#messageEvents.signal};
            view.addEventListener('scroll', () => this.#hideMessage(), options);
            view.addEventListener('resize', () => this.#hideMessage(), options);
        }
        releaseControl() { this.#validation.cancel(); this.#hideMessage(); super.releaseControl(); }
        disconnectedCallback() { this.releaseControl(); }
        setFieldState({invalid = false, pending = false} = {}) {
            this.control.setAttribute('aria-invalid', String(invalid));
            this.control.setAttribute('aria-busy', String(pending));
        }
        error(message) {
            this.#rejected = false;
            if (['input', 'textarea'].includes(this.control.localName)) this.control.setCustomValidity(message);
            this.control.setAttribute('aria-invalid', String(Boolean(message)));
            this.message.textContent = message;
            if (message) this.#showMessage(); else this.#hideMessage();
        }
        restoreFormValue(value) { this.error(''); this.#rejected = false; super.restoreFormValue(value); }
        cancelValidation() {
            if (this.pageContext?.form) this.pageContext.formCancelValidation();
            this.#validation.cancel(); this.#validationCurrent = null;
            this.control.setAttribute('aria-busy', 'false');
        }
        presentValidation(result) {
            this.validationResult = result;
            this.control.setAttribute('aria-busy','false');
            this.error(result.error || '');
            this.message.dataset.severity = result.error ? 'error' : 'warning';
            this.#rejected = Boolean(result.error);
            if (!result.error && result.warnings.length) {
                this.message.textContent = result.warnings.join('\n'); this.#showMessage();
            }
        }
        validateCandidate(value, accept) {
            if (this.pageContext.form) {
                // Capture selection evidence before accepting clears the choice's picked row.
                const selection = this.validationSelection();
                accept(value);
                return this.pageContext.formValidateCandidate(value,selection);
            }
            this.cancelValidation();
            this.#validationCurrent = this.pageContext.validationCurrent();
            return this.#validation.start(value,this.#rules,
                {...this.pageContext,selection:value => this.validateSelection(value)},validateInput,outcome => {
                    this.#validationCurrent = null;
                    if (outcome.ok) {
                        try { accept(outcome.value); }
                        catch (error) { outcome.ok = false; outcome.result.error = error.message; }
                    }
                    this.presentValidation(outcome.result);
                    if (!outcome.ok) this.finishValidation(outcome);
                },() => this.control.setAttribute('aria-busy','true'));
        }
        finishValidation(outcome) {
            if (!outcome.result) return;
            this.pageContext.finishValidation(outcome);
        }
        shouldProjectControlValue(value) {
            if (!this.pageContext?.form && this.#validationCurrent && !this.#validationCurrent()) this.cancelValidation();
            const same = this.sameControlValue(value, this.#projected);
            if (same && this.#rejected) return false;
            if (!same && !this.pageContext?.form) this.cancelValidation();
            this.#projected = value;
            if (!same && this.#rejected) this.error('');
            return true;
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            const rules = Object.fromEntries(Object.entries(attrs).filter(([name]) => name.startsWith('validate_')));
            const keys = new Set([...Object.keys(rules), ...Object.keys(this.#rules)]);
            if (!this.pageContext?.form && ([...keys].some(key => !Object.is(rules[key], this.#rules[key])) || attrs.disabled || attrs.readonly)) this.cancelValidation();
            const rulesChanged = [...keys].some(key => !Object.is(rules[key], this.#rules[key]));
            this.#rules = rules;
            if (rulesChanged && this.pageContext?.form) this.pageContext.formValidate();
            for (const key of Object.keys(rules)) delete rest[key];
            const required = Boolean(this.parameters.validate_notnull);
            this.control.setAttribute('aria-required', String(required));
            // required on a checkbox would mean "must be true", not "must be present".
            if (this.control.localName === 'textarea' || this.control.localName === 'input' && ['text', 'password'].includes(this.control.type)) {
                this.control.required = required;
            }
            return rest;
        }
    };
}
FieldState.parameters = validationParameters;
