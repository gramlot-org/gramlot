import {GramlotBuilder} from '../builder/gramlot-builder.js';
import {randomId} from '../random-id.js';

/** One modal per physical channel, with a nonmodal confirmation after resubscription. */
export class ServiceNotice {
    #app;
    #id = 'service_'+randomId();
    #timer;
    #showing = false;
    #registered = false;

    constructor(app) { this.#app = app; }

    clear() {
        clearTimeout(this.#timer);
        if (!this.#showing) return;
        this.#showing = false;
        if (this.#app.state !== 'disposed') this.#app.src.source.popNode(this.#id);
    }

    show(waiting) {
        this.clear();
        const app = this.#app;
        const it = app.locale.split('-')[0] === 'it';
        const builder = new GramlotBuilder();
        const id = this.#id;
        const style = 'box-sizing:border-box;max-width:calc(100vw - 32px);padding:18px 24px;' +
            'color:var(--gramlot-ink,CanvasText);background:var(--gramlot-surface,Canvas);' +
            'border:1px solid var(--gramlot-border-control,GrayText);border-radius:12px;' +
            'font:inherit;text-align:center;box-shadow:0 6px 24px #0003';
        if (waiting) {
            if (!this.#registered) {
                class Service { stay(node,event) { event.preventDefault(); } }
                app.src.binding.logicRegistry.register(Service,{group:id,resource:'gramlot:service-notice'});
                this.#registered = true;
            }
            const dialog = builder.root.html_dialog({nodeId:id,class:'gramlot-service-pause',style,
                connect_oncancel:id+'.stay',role:'alertdialog','aria-labelledby':id+'_title','aria-describedby':id+'_detail'});
            dialog.strong(it?'Server temporaneamente non disponibile':'Server temporarily unavailable',{id:id+'_title'});
            dialog.p(it?'Attendi la riconnessione.':'Please wait while we reconnect.',{id:id+'_detail',style:'margin:6px 0 0'});
        } else {
            builder.root.aside(it?'Puoi continuare.':'You can continue.',{nodeId:id,role:'status',popover:'manual',
                style:style+';position:fixed;inset:auto 0 max(20px,env(safe-area-inset-bottom));margin:auto;width:max-content'});
        }
        app.src.source.setItem(id, app.src.prepareSource(builder.source));
        this.#showing = true;
        const element = app.dom.getDomNode(app.src.binding.nodeIds.get(id));
        if (waiting) element.showModal();
        else {
            element.showPopover();
            this.#timer = setTimeout(()=>this.clear(),3000);
        }
    }
}
