import {SVG_NS} from '../renderer/attributes.js';
import {NativeControl} from './bases.js';
import {FieldState} from './field-state.js';
import {Labelbox} from './labelbox.js';
import {numericRange, numericRangeParameters} from './numeric-range.js';
import {defineComponent} from './registry.js';

function svg(doc, tag, attrs) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
    return node;
}

// Pointer geometry belongs to the illustrated surface. The underlying range still
// provides the single focus stop, accessible value, keyboard steps and Data events.
function graphicalRange(Base) {
    return class extends numericRange(Base) {
        #drag;

        constructor() {
            super();
            const doc = this.ownerDocument;
            const style = doc.createElement('style');
            style.textContent = `
                .option{position:relative;display:inline-flex;max-width:100%;vertical-align:middle;
                  border-radius:var(--gramlot-radius-sm,4px);color:var(--gramlot-action,Highlight);
                  touch-action:none;user-select:none;cursor:pointer}
                .option:has(.knob){border-radius:50%}
                .option:not(.pointer-focus):has(input:focus-visible){outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
                .option:has(:disabled){opacity:var(--gramlot-sys-state-disabled-state-layer-opacity,.38);cursor:default}
                .option input[type=range]{position:absolute;inset:0;margin:0;width:100%;height:100%;opacity:0;pointer-events:none}
                .range-art{display:block;pointer-events:none;max-width:100%}
                .knob{width:5rem;height:5rem;border-radius:50%}
                .dial-track{stroke:var(--gramlot-border-control,GrayText)}
                .dial-face{fill:var(--gramlot-field-background,Canvas);stroke:var(--gramlot-border,GrayText)}
                .dial-value{fill:var(--gramlot-ink,CanvasText);font-family:var(--gramlot-font-ui,inherit);font-weight:var(--gramlot-sys-typescale-emphasized-label-medium-weight,600);font-variant-numeric:tabular-nums}
                .rating{border-radius:var(--gramlot-radius-sm,4px);display:inline-flex;align-items:center;min-height:max(2rem,var(--gramlot-touch-target,0px))}
                .rating svg{width:1.65rem;height:1.65rem;stroke-width:1.6;stroke-linejoin:round;stroke:var(--gramlot-border-control,GrayText);fill:none}
                .rating svg[data-filled]{stroke:currentColor;fill:currentColor}
            `;
            this.shadowRoot.append(style);
            this.surface = this.control.parentElement;
            this.surface.append(this.createArt(doc));
            this.control.addEventListener('input', () => this.paint());
            this.control.addEventListener('blur', () => this.surface.classList.remove('pointer-focus'));
            this.control.addEventListener('keydown', event => {
                this.surface.classList.remove('pointer-focus');
                if (this.control.readOnly && ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key)) event.preventDefault();
            });
            this.surface.addEventListener('pointerdown', event => {
                if (this.#drag || !event.isPrimary || event.button !== 0 || this.control.disabled || this.control.readOnly) return;
                event.preventDefault();
                this.surface.classList.add('pointer-focus');
                this.control.focus({preventScroll:true});
                this.surface.setPointerCapture(event.pointerId);
                this.#drag = {id:event.pointerId, start:this.control.value};
                this.#move(event);
            });
            this.surface.addEventListener('pointermove', event => this.#move(event));
            this.surface.addEventListener('pointerup', event => {
                if (this.#drag?.id !== event.pointerId) return;
                this.#move(event);
                const changed = this.control.value !== this.#drag.start;
                this.#drag = null;
                if (changed) this.#emit('change');
            });
            for (const type of ['pointercancel','lostpointercapture']) this.surface.addEventListener(type, event => {
                if (this.#drag?.id === event.pointerId) this.#cancel();
            });
        }
        #emit(type) {
            this.control.dispatchEvent(new this.ownerDocument.defaultView.Event(type, {bubbles:true}));
        }
        #move(event) {
            if (this.#drag?.id !== event.pointerId) return;
            const value = this.valueAt(event, this.surface.getBoundingClientRect());
            if (value == null) return;
            const previous = this.control.value;
            this.control.valueAsNumber = value;
            if (this.control.value !== previous) this.#emit('input');
        }
        #cancel() {
            if (!this.#drag) return;
            const {id,start} = this.#drag;
            this.#drag = null;
            if (this.surface.hasPointerCapture(id)) this.surface.releasePointerCapture(id);
            if (this.control.value !== start) {
                this.control.value = start;
                this.#emit('input');
            }
        }
        releaseControl() {
            this.#cancel();
            super.releaseControl();
        }
        projectAttributes(attrs, adapt) {
            const rest = super.projectAttributes(attrs, adapt);
            if (this.control.disabled || this.control.readOnly) this.#cancel();
            this.paint();
            return rest;
        }
        writeControlValue(value) {
            super.writeControlValue(value);
            this.paint();
        }
    };
}

// The value fits a box of 29 units inside the free circle of radius 15.5.
// A digit of a tabular system-ui font is at most 0.6 em wide, so the font
// size comes from the number of characters, with a maximum of 12 units.
// The size is an SVG attribute: a page can replace it with ::part(value).
const VALUE_WIDTH = 29, VALUE_FONT_SIZE = 12, CHARACTER_WIDTH = 0.6;

function valueFontSize(characters) {
    return String(Math.min(VALUE_FONT_SIZE, Math.floor(VALUE_WIDTH / (CHARACTER_WIDTH * characters) * 10) / 10));
}

export const Knob = defineComponent({
    examples:[{
        title: "Adjust the gain",
        build(pane) {
            pane.knob({value:'^.setting', lbl:'Gain', min:0, max:100, default:35, showValue:true});
        }
    }],
    name:'knob', tag:'gramlot-knob', base:NativeControl, mixins:[Labelbox, FieldState], sourceContext:true,
    parameters:{...numericRangeParameters, showValue:{dtype:'B', default:false, binding:'read'}},
    implementation:Base => class extends graphicalRange(Base) {
        createArt(doc) {
            const art = svg(doc,'svg',{class:'range-art knob',viewBox:'0 0 72 72','aria-hidden':true});
            const arc = {d:'M16.201 55.799a28 28 0 1 1 39.598 0',fill:'none','stroke-width':4,'stroke-linecap':'round',pathLength:1};
            this.progress = svg(doc,'path',{...arc,stroke:'currentColor'});
            // The indicator turns on the rim of the face (radius 18 to 22, face radius 23).
            // Its round cap reaches radius 16.5, so the value has a free circle of radius 15.5.
            this.indicator = svg(doc,'path',{d:'M36 14v4',stroke:'currentColor','stroke-width':3,'stroke-linecap':'round'});
            this.number = svg(doc,'text',{class:'dial-value',part:'value',x:36,y:36,'text-anchor':'middle','dominant-baseline':'central'});
            art.append(svg(doc,'path',{...arc,class:'dial-track'}),this.progress,
                svg(doc,'circle',{class:'dial-face',cx:36,cy:36,r:23}),this.indicator,this.number);
            return art;
        }
        valueAt(event, box) {
            const x = event.clientX - box.left - box.width / 2;
            const y = box.top + box.height / 2 - event.clientY;
            if (Math.hypot(x,y) < Math.min(box.width,box.height) * 0.12) return null;
            const angle = Math.atan2(x,y) * 180 / Math.PI;
            const fraction = (Math.max(-135, Math.min(135,angle)) + 135) / 270;
            return Number(this.control.min) + fraction * (Number(this.control.max) - Number(this.control.min));
        }
        paint() {
            const value = this.control.valueAsNumber, min = Number(this.control.min), max = Number(this.control.max);
            const fraction = max > min ? (value - min) / (max - min) : 0;
            this.progress.setAttribute('stroke-dasharray', fraction + ' 1');
            this.indicator.setAttribute('transform', 'rotate(' + (fraction*270-135) + ' 36 36)');
            this.number.textContent = this.parameters.showValue ? value.toLocaleString(this.closest('[lang]')?.lang || this.pageContext?.locale,
                {maximumSignificantDigits:21}) : '';
            this.number.setAttribute('font-size', valueFontSize(this.number.textContent.length));
        }
    }
});

export const StarRating = defineComponent({
    examples:[{
        title: "Adjust the rating",
        build(pane) {
            pane.starRating({value:'^.setting', lbl:'Rating', max:5, default:3});
        }
    }],
    name:'starRating', tag:'gramlot-star-rating', base:NativeControl, mixins:[Labelbox,FieldState], sourceContext:true,
    parameters:{
        value:{dtype:'L', default:0, binding:'twoWay'},
        max:{dtype:'L', default:5, binding:'read', target:'control'}
    },
    implementation:Base => class extends graphicalRange(Base) {
        createArt(doc) {
            this.control.min = '0';
            this.control.step = '1';
            this.stars = doc.createElement('span');
            this.stars.className = 'range-art rating';
            this.stars.setAttribute('aria-hidden','true');
            return this.stars;
        }
        valueAt(event, box) {
            const x = this.matches(':dir(rtl)') ? box.right - event.clientX : event.clientX - box.left;
            const count = this.stars.childElementCount;
            return Math.max(0, Math.min(count, Math.ceil(x * count / box.width)));
        }
        paint() {
            const count = Number(this.control.max);
            if (!Number.isSafeInteger(count) || count < 1) throw new RangeError('starRating max must be a positive integer');
            while (this.stars.childElementCount > count) this.stars.lastElementChild.remove();
            while (this.stars.childElementCount < count) {
                const star = svg(this.ownerDocument, 'svg', {viewBox:'0 0 24 24'});
                star.append(svg(this.ownerDocument, 'path', {
                    d:'m12 2.8 2.8 5.7 6.3.9-4.6 4.5 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.5 6.3-.9z'
                }));
                this.stars.append(star);
            }
            const value = this.control.valueAsNumber;
            Array.from(this.stars.children).forEach((star,index) => star.toggleAttribute('data-filled', index < value));
        }
    }
});
