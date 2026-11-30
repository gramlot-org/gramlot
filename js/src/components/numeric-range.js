export const numericRangeParameters = {
    value: {dtype: 'R', default: 0, binding: 'twoWay'},
    min: {dtype: 'R', default: 0, binding: 'read', target: 'control'},
    max: {dtype: 'R', default: 100, binding: 'read', target: 'control'},
    step: {dtype: 'R', default: 1, binding: 'read', target: 'control'}
};

// The native range owns step rounding, clamping and keyboard interaction.
export function numericRange(Base) {
    return class extends Base {
        #sourceContext;
        #correcting = false;

        setSourceContext(context) { this.#sourceContext = context; }
        createControl() {
            const control = this.ownerDocument.createElement('input');
            control.type = 'range';
            return control;
        }
        readControlValue() { return this.control.valueAsNumber; }
        writeControlValue(value) {
            this.control.value = String(value);
            const corrected = this.control.valueAsNumber;
            if (!this.#correcting && Number.isFinite(value) && corrected !== value) {
                this.#correcting = true;
                try { this.#sourceContext.writeParameter('value', corrected); }
                finally { this.#correcting = false; }
            }
        }
        projectAttributes(attrs, adapt) {
            const previous = this.parameters;
            const rest = super.projectAttributes(attrs, adapt);
            if (previous && ['min', 'max', 'step'].some(name => previous[name] !== this.parameters[name])) {
                this.writeControlValue(this.parameters.value);
            }
            return rest;
        }
    };
}
