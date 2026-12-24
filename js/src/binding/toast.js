import {Bag} from '@genrojs/bag';
import {GramlotBuilder} from '../builder/gramlot-builder.js';
import {renderIcon} from '../icons.js';
import {randomId} from '../random-id.js';

/** One short, non-interactive confirmation per page. */
export class Toast {
    #app;
    #id = 'toast_' + randomId();
    #timer;

    constructor(app) { this.#app = app; }

    show(message, warning = false) {
        const app = this.#app, id = this.#id;
        if (app.state === 'disposed') return;
        this.clear();
        const builder = new GramlotBuilder();
        const panel = builder.root.aside({nodeId:id, datapath:id, role:'status', 'aria-atomic':'true',
            class:'gramlot-toast', popover:'manual',
            style:'position:fixed;inset:auto 0 max(24px,env(safe-area-inset-bottom));margin:auto;width:max-content;' +
                'box-sizing:border-box;max-width:calc(100vw - 32px);pointer-events:none;padding:.65rem 1rem;' +
                'border:1px solid var(--gramlot-border-control,GrayText);border-radius:.75rem;' +
                'color:var(--gramlot-ink,CanvasText);background:var(--gramlot-surface,Canvas);' +
                'font:inherit;box-shadow:0 4px 18px #0002;'});
        const line = panel.div({style:'display:flex;align-items:center;gap:.6rem;'});
        line.span({nodeId:id+'_icon', style:'--gramlot-icon-original:hidden;--gramlot-icon-default-color:' +
            (warning ? 'var(--gramlot-warning,#ba6900)' : 'var(--gramlot-success,#198754)')});
        line.span('^.message', {dir:'auto', style:'overflow-wrap:anywhere;'});
        app.data.setItem(id, new Bag({message}));
        app.src.source.setItem(id, app.src.prepareSource(builder.source));
        const element = app.dom.getDomNode(app.src.binding.nodeIds.get(id));
        renderIcon(element, app.dom.getDomNode(app.src.binding.nodeIds.get(id+'_icon')), warning ? 'warning' : 'success');
        element.showPopover();
        this.#timer = setTimeout(() => this.clear(), warning ? 5500 : 1500);
    }

    clear() {
        if (this.#timer === undefined) return;
        clearTimeout(this.#timer);
        this.#timer = undefined;
        this.#app.src.source.popNode(this.#id);
        this.#app.data.popNode(this.#id);
    }
}
