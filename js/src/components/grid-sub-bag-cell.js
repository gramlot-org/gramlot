import {positionPopup} from './popup.js';
import {sourceTarget} from '@genrojs/builders';

// One popup for the Grid. Resolve the Bag again when a virtual cell is reused.
export class GridSubBagCell {
    #close;
    disconnect() { this.#close?.(); }

    project(source,content,row,definition,summary) {
        let button=content.firstElementChild;
        if (!button) {
            button=content.ownerDocument.createElement('button');
            button.type='button';
            button.className='sub-bag-summary';
            content.append(button);
        }
        button.onclick=()=>this.#open(source,button,row,definition);
        button.textContent=summary || '…';
        button.title=definition.title+(summary?' — '+summary:'');
        button.setAttribute('aria-label',button.title);
    }

    #open(source,anchor,row,definition) {
        this.disconnect();
        const app=source.rootBuilder.binding.gramlot;
        const {title,field}=definition;
        const builder=source.rootBuilder;
        const pane=builder.wrapSource(source).div({datapath:source.absDatapath('#ROW.'+field,{row}),
            display:'grid',gap:'8px 12px',grid_template_columns:'repeat(2,minmax(0,1fr))',padding:'12px'});
        const node=sourceTarget(pane);
        try {
            pane.div(title,{grid_column:'1 / -1',font_weight:'600'});
            sourceTarget(pane.div({display:'contents'})).setValue(app.src.prepareSource(definition.template));
        } catch (error) {
            node.parentBag.popNode(node.label);
            throw error;
        }
        const panel=app.dom.getDomNode(node);
        this.#close=()=>{
            this.#close=null;
            panel.ontoggle=null;
            node.parentBag.popNode(node.label);
        };
        panel.ontoggle=event=>{ if (event.newState==='closed') this.disconnect(); };
        panel.setAttribute('popover','auto');
        panel.setAttribute('aria-label',title);
        panel.style.cssText='position:fixed;inset:auto;margin:0;padding:0;width:min(390px,94vw);max-height:var(--gramlot-popup-available-height,90vh);overflow:auto;border:1px solid var(--gramlot-border,ButtonBorder);border-radius:8px;box-shadow:0 6px 24px #0003;background:var(--gramlot-surface,Canvas);color:var(--gramlot-ink,CanvasText)';
        panel.onkeydown=event=>{
            if (event.key==='Escape' && !event.defaultPrevented) {
                event.preventDefault();
                panel.hidePopover();
                anchor.focus({preventScroll:true});
            }
        };
        panel.showPopover();
        panel.tabIndex=-1;
        panel.focus({preventScroll:true});
        positionPopup(panel,anchor);
    }
}
