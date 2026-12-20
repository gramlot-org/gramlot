import {Bag} from '@genrojs/bag';
import {NativeControl} from './bases.js';
import {Labelbox} from './labelbox.js';
import {defineComponent} from './registry.js';

const number = value => ({dtype:'R', binding:'read', default:value});
const directions = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,-1],ArrowUp:[0,1]};

// Studio's two native axes share one point. Source context commits both
// coordinates in one Bag so a drag cannot expose a half-updated position.
export const Slider2d = defineComponent({
    name:'slider2d', tag:'gramlot-slider2d', base:NativeControl, mixins:[Labelbox],sourceContext:true,
    variants:[{name:'joystick'}],
    parameters:{
        curve:{dtype:'T',binding:'read',default:'linear',enum:['linear','quadratic']},
        point:{dtype:'X',binding:'twoWay',nullable:true,default:null},
        min:number(-4),max:number(4),step:number(1),returnSpeed:number(8),
        returnEasing:{dtype:'T',binding:'read',default:'ease-out'}
    },
    examples:[
        {title:'Move a point', build(pane) {
            pane.slider2d({lbl:'Position',point:'^.point'});
            pane.p('^.point.x'); pane.p('^.point.y');
        }},
        {title:'Return to center', build(pane) {
            pane.slider2d({lbl:'Joystick',variant:'joystick',point:'^.stick',step:0.1,returnSpeed:8,returnEasing:'ease-out'});
            pane.p('^.stick.x'); pane.p('^.stick.y');
        }}
    ],
    css:`
        :host{inline-size:7rem;max-inline-size:100%}
        .option{display:block}
        #control{display:block;position:relative;inline-size:100%;aspect-ratio:1;cursor:crosshair;
            touch-action:none;user-select:none;border:1px solid var(--gramlot-border-control,GrayText);
            background:var(--gramlot-field-background,Canvas);border-radius:var(--gramlot-radius-sm,4px)}
        #control:focus-within{outline:2px solid var(--gramlot-color-primary,Highlight);outline-offset:2px}
        #control[aria-disabled=true]{opacity:.5;cursor:default}
        .plane{position:absolute;inset:8px;pointer-events:none}
        .plane::before,.plane::after{content:"";position:absolute;border:0 dashed var(--gramlot-border-control,GrayText)}
        .plane::before{inset:0 auto 0 50%;border-left-width:1px}
        .plane::after{inset:50% 0 auto;border-top-width:1px}
        .point{position:absolute;width:12px;height:12px;transform:translate(-50%,50%);
            border-radius:50%;background:var(--gramlot-color-primary,Highlight);box-shadow:0 0 0 1px var(--gramlot-surface,Canvas)}
        #control > input{position:absolute;opacity:0;width:1px;height:1px;pointer-events:none}`,
    implementation:Base=>class extends Base {
        #axes; #plane; #point; #context; #pointer; #animation; #frame; #tap; #bounds;
        createControl() { return this.ownerDocument.createElement('span'); }
        constructor() {
            super();
            const doc = this.ownerDocument;
            const pad = this.control;
            pad.setAttribute('role','group');
            this.#plane = doc.createElement('span');
            this.#plane.className = 'plane';
            this.#point = doc.createElement('span');
            this.#point.className = 'point';
            this.#plane.append(this.#point);
            this.#axes = ['x','y'].map(axis=>{
                const input = doc.createElement('input');
                input.type = 'range';
                input.setAttribute('aria-orientation',axis==='x'?'horizontal':'vertical');
                input.addEventListener('change',event=>event.stopPropagation());
                input.addEventListener('input',event=>{
                    event.stopPropagation();
                    this.#commit();
                });
                return input;
            });
            pad.append(this.#plane,...this.#axes);
            pad.addEventListener('pointerdown',event=>{
                if (this.#pointer!=null || !event.isPrimary || event.button!==0 || this.#locked) return;
                event.preventDefault();
                this.#stop();
                this.#axes[0].focus({preventScroll:true});
                // Density edits may move the panel itself. Keep one coordinate system per gesture.
                this.#bounds = this.#plane.getBoundingClientRect();
                this.#pointer = event.pointerId;
                pad.setPointerCapture(event.pointerId);
                this.#move(event);
            });
            pad.addEventListener('pointermove',event=>this.#move(event));
            pad.addEventListener('pointerup',event=>{
                if (event.pointerId!==this.#pointer) return;
                this.#move(event);
                if (event.pointerType==='touch') {
                    const last = this.#tap;
                    if (last && event.timeStamp-last.timeStamp<350 &&
                        Math.hypot(event.clientX-last.clientX,event.clientY-last.clientY)<16) {
                        this.#tap = null;
                        this.#set(0,0);
                    } else this.#tap = {timeStamp:event.timeStamp,clientX:event.clientX,clientY:event.clientY};
                }
                this.#release();
            });
            for (const type of ['lostpointercapture','pointercancel']) pad.addEventListener(type,event=>{
                if (event.pointerId===this.#pointer) this.#release();
            });
            pad.addEventListener('dblclick',()=>{if (!this.#locked) {this.#stop();this.#set(0,0);}});
            pad.addEventListener('keydown',event=>{
                if (!Object.hasOwn(directions,event.key) && event.key!=='Home') return;
                event.preventDefault();
                if (this.#locked) return;
                this.#stop();
                if (event.key==='Home') return this.#set(0,0);
                const [dx,dy] = directions[event.key];
                const [x,y] = this.#axes.map(input=>input.valueAsNumber);
                this.#set(x+dx*this.parameters.step,y+dy*this.parameters.step);
            });
            pad.addEventListener('keyup',event=>{
                if (Object.hasOwn(directions,event.key)) this.#release();
            });
            pad.addEventListener('focusout',()=>{if(this.#pointer==null && !this.#animation)this.#release();});
        }
        setSourceContext(context){this.#context=context;}
        get #locked(){return this.control.disabled || this.control.readOnly;}
        focus(options){this.#axes[0].focus(options);}
        projectAttributes(attrs,adapt){
            const rest = super.projectAttributes(attrs,adapt);
            const {min,max,step,lbl,returnSpeed} = this.parameters;
            if (!(min<=0 && max>=0 && step>0 && returnSpeed>0)) throw new RangeError('Invalid slider2d bounds, step or speed');
            if (this.#locked) {this.#pointer=null;this.#stop();}
            this.control.setAttribute('aria-disabled',String(this.control.disabled));
            this.#axes.forEach((input,i)=>{
                input.min=min; input.max=max; input.step=step;
                input.disabled=this.control.disabled;
                input.setAttribute('aria-label',(lbl??'')+(i?' Y':' X'));
            });
            const point=this.#context.getStaticData(this.#context.attrDatapath('point'));
            if (this.#animation && (point?.getItem('x')!==this.#axes[0].valueAsNumber ||
                point?.getItem('y')!==this.#axes[1].valueAsNumber || this.parameters.variant!=='joystick')) this.#stop();
            this.#axes[0].value=point?.getItem('x') ?? 0;
            this.#axes[1].value=point?.getItem('y') ?? 0;
            this.#render();
            return rest;
        }
        #render(){
            for (const i of [0,1]) {
                const input = this.#axes[i];
                const n=input.valueAsNumber;
                const ratio=n/(n<0?-input.min:+input.max || 1);
                const offset=this.parameters.curve==='quadratic' ? Math.sign(ratio)*Math.sqrt(Math.abs(ratio)) : ratio;
                this.#point.style[i?'bottom':'left']=(50+50*offset)+'%';
            }
        }
        #move(event){
            if (event.pointerId!==this.#pointer || this.#locked) return;
            const rect=this.#bounds;
            const {min,max}=this.parameters;
            const coordinate=t=>(t<0 ? -min : max)*t*(this.parameters.curve==='quadratic'?Math.abs(t):1);
            this.#set(coordinate(2*(event.clientX-rect.left)/rect.width-1),
                coordinate(2*(rect.bottom-event.clientY)/rect.height-1));
        }
        #set(x,y){
            this.#axes[0].value=x;this.#axes[1].value=y;
            this.#commit();
        }
        #commit(){
            if(this.#locked)return;
            const [x,y]=this.#axes.map(input=>input.valueAsNumber);
            const point=this.#context.getStaticData(this.#context.attrDatapath('point'));
            if (point?.getItem('x')===x && point.getItem('y')===y) return;
            this.#render();
            this.#context.writeParameter('point',new Bag({x,y}));
        }
        #release(){
            this.#pointer=null;
            if (this.parameters.variant!=='joystick' || this.#locked || !this.isConnected) return;
            this.#stop();
            const [x,y]=this.#axes.map(input=>input.valueAsNumber);
            const duration=1000*Math.hypot(x,y)/this.parameters.returnSpeed;
            if (!duration) return;
            const win=this.ownerDocument.defaultView;
            const animation=this.#animation=this.control.animate([],{duration,easing:this.parameters.returnEasing,fill:'both'});
            const tick=()=>{
                const progress=animation.effect.getComputedTiming().progress;
                if (animation.playState==='finished') {this.#stop();this.#set(0,0);return;}
                this.#set(x*(1-progress),y*(1-progress));
                if (this.#animation===animation)this.#frame=win.requestAnimationFrame(tick);
            };
            this.#frame=win.requestAnimationFrame(tick);
        }
        #stop(){
            if (!this.#animation) return;
            this.ownerDocument.defaultView.cancelAnimationFrame(this.#frame);
            this.#animation.cancel();
            this.#animation=null;
        }
        disconnectedCallback(){this.#stop();this.#pointer=null;}
        releaseControl(){this.#stop();super.releaseControl();}
    }
});
