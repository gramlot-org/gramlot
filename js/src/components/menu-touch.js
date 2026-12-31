/** A press can become a drag even after the popup has opened. Keep the
 * original contact until lift. Ordinary taps and early movement stay native. */
const claimed = new WeakSet();
export function attachTouchDrag(owner, signal, menu=null, open=null) {
    const doc = owner.ownerDocument, win = doc.defaultView;
    const options = {signal, capture:true};
    let contact, suppressUntil = 0;
    const drag = (type, target, point) => target.dispatchEvent(new win.DragEvent(type, {
        bubbles:true, composed:true, cancelable:true, clientX:point.clientX, clientY:point.clientY,
        dataTransfer:contact.transfer
    }));
    function reset() {
        if (!contact) return;
        win.clearTimeout(contact.timer);
        contact.events.abort();
        if (contact.transfer) drag('dragend', contact.target, contact);
        contact = null;
    }
    function hit(x,y) {
        let target = doc.elementFromPoint(x,y);
        while (target?.shadowRoot) {
            const inner = target.shadowRoot.elementFromPoint(x,y);
            if (!inner || inner===target) break;
            target = inner;
        }
        return target;
    }
    function down(e) {
        suppressUntil = 0;
        if (contact) { reset(); return; }
        if (e.pointerType!=='touch' || !e.isPrimary || (menu && (menu.parameters.modifiers!=null || menu.hidden))) return;
        const path=e.composedPath();
        if (!menu && (!path.includes(owner) || !path.some(n=>n.draggable===true))) return;
        if (path.some(n=>n.localName==='gramlot-menu' || n.disabled || n.isContentEditable ||
            n.matches?.('input,textarea,select,button,a[href],[aria-disabled=true],.column-resize,.row-resize'))) return;
        const target=path[0];
        if (claimed.has(e)) return;
        claimed.add(e);
        const {pointerId,clientX,clientY}=e;
        contact={pointerId,clientX,clientY,target,path,start:win.performance.now(),events:new win.AbortController()};
        track(contact.events.signal);
        if (menu) contact.timer=win.setTimeout(()=>{
            if (!target.isConnected) {reset();return;}
            contact.opened=true;
            open(e,path);
        },500);
    }
    function move(e) {
        if (!contact || e.pointerId!==contact.pointerId) return;
        const c=contact;
        if (!c.transfer) {
            if (Math.hypot(c.clientX-e.clientX,c.clientY-e.clientY)<10) return;
            win.clearTimeout(c.timer);
            if (!c.opened && win.performance.now()-c.start<250) {reset();return;}
            if (!c.target.isConnected || !c.path.some(n=>n.draggable===true)) {reset();return;}
            if (menu) menu.close(false);
            c.transfer=new win.DataTransfer();
            if (!drag('dragstart',c.target,c) || !c.transfer.types.length) {reset();return;}
        }
        const target=hit(e.clientX,e.clientY);
        if (c.over && c.over!==target) drag('dragleave',c.over,e);
        c.over=target;
        c.accepted=target && !drag('dragover',target,e);
    }
    function up(e) {
        if (!contact || e.pointerId!==contact.pointerId) return;
        const c=contact;
        if (c.opened || c.transfer) {
            suppressUntil=win.performance.now()+600;
            if (c.accepted && c.over===hit(e.clientX,e.clientY)) drag('drop',c.over,e);
        }
        reset();
    }
    // Give an attached context menu the first chance to claim the gesture.
    (menu ? owner : doc).addEventListener('pointerdown',down,{signal});
    function track(signal) {
        const options={signal,capture:true};
        doc.addEventListener('pointerdown',e=>{if(contact && e.pointerId!==contact.pointerId)reset();},options);
        doc.addEventListener('pointermove',move,options);
        doc.addEventListener('pointerup',up,options);
        doc.addEventListener('pointercancel',reset,options);
        doc.addEventListener('touchmove',e=>{
            if (contact && (contact.opened || contact.transfer || win.performance.now()-contact.start>=250) && e.cancelable) e.preventDefault();
        },{...options,passive:false});
    }
    owner.addEventListener('click',e=>{
        if (win.performance.now()<suppressUntil && e.detail && !e.composedPath().some(n=>n.localName==='gramlot-menu')) {
            e.preventDefault(); e.stopImmediatePropagation(); suppressUntil=0;
        }
    },options);
    owner.addEventListener('dragstart',e=>{if(contact && e.isTrusted)e.preventDefault();},options);
    owner.addEventListener('contextmenu',e=>{
        if(contact || (e.pointerType==='touch' && win.performance.now()<suppressUntil)){
            e.preventDefault(); e.stopImmediatePropagation();
        }
    },options);
    win.addEventListener('blur',reset,{signal});
    signal.addEventListener('abort',reset,{once:true});
}
