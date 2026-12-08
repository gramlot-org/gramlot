/** Measure a live frame without cloning its widgets or navigating its iframes. */
const stacks = new WeakMap();
const elastic = 'gramlot-border-container,gramlot-frame-pane,gramlot-stack-container,gramlot-tab-container';

export function validateWindowSize({autoSize,windowRatio,parentRatio}) {
    if (![false,true,'height'].includes(autoSize)) throw new TypeError('autoSize expects a boolean or "height"');
    if (windowRatio != null && parentRatio != null) throw new TypeError('Choose windowRatio or parentRatio');
    for (const [name,value] of Object.entries({windowRatio,parentRatio})) {
        if (value == null) continue;
        if (!(Number.isFinite(value) && value > 0 && value <= 1)) throw new RangeError(name+' must be in (0, 1]');
    }
}

export class WindowSizing {
    #parent;
    #resize;
    #changes;
    #frame;
    #moved = false;
    #manual = false;
    constructor(surface,refresh) {
        this.surface = surface;
        this.refresh = refresh;
    }
    get active() {
        const p = this.surface.parameters;
        return !this.#manual && (this.surface.area != null || p.autoSize || p.windowRatio != null || p.parentRatio != null);
    }
    open() {
        this.#manual = this.#moved = false;
        if (!this.surface.modal) {
            this.observe();
            return;
        }
        const doc = this.surface.ownerDocument;
        let stack = stacks.get(doc);
        if (!stack) stacks.set(doc, stack = []);
        this.#parent = stack.at(-1);
        stack.push(this.surface);
        this.observe();
    }
    close() {
        this.#stop();
        if (!this.surface.modal) return;
        const stack = stacks.get(this.surface.ownerDocument);
        const index = stack?.indexOf(this.surface);
        if (index >= 0) stack.splice(index,1);
        this.#parent = null;
    }
    commit(kind) {
        if (kind === 'move') this.#moved = true;
        else {
            this.#manual = true;
            this.#stop();
        }
    }
    #stop() {
        this.#changes?.disconnect();
        this.#resize?.disconnect();
        const view = this.surface.ownerDocument.defaultView;
        if (this.#frame != null) view.cancelAnimationFrame(this.#frame);
        this.#frame = null;
    }
    observe() {
        this.#stop();
        if (!this.active || (!this.surface.modal && !this.surface.parameters.autoSize)) return;
        const view = this.surface.ownerDocument.defaultView;
        const schedule = () => {
            if (this.#frame == null) this.#frame = view.requestAnimationFrame(() => {
                this.#frame = null;
                this.refresh();
            });
        };
        this.#resize = new view.ResizeObserver(schedule);
        const frame = this.surface.content();
        const watch = () => {
            this.#resize.disconnect();
            if (this.surface.parameters.parentRatio != null && this.#parent) this.#resize.observe(this.#parent.shell);
            if (this.surface.parameters.autoSize) {
                for (const child of frame.children) {
                    if (child.slot === 'center') {
                        for (const item of child.children) this.#resize.observe(item);
                    } else this.#resize.observe(child);
                }
            }
        };
        watch();
        if (this.surface.parameters.autoSize) {
            this.#changes = new view.MutationObserver(records => {
                if (records.some(r => r.type === 'childList')) watch();
                schedule();
            });
            this.#changes.observe(frame,{childList:true,subtree:true,characterData:true,
                attributes:true,attributeFilter:['hidden','class','style','slot']});
        }
    }
    apply(geometry) {
        const {shell,parameters:p,ownerDocument:doc} = this.surface;
        const viewport = doc.documentElement;
        const area = p.windowRatio == null ? this.surface.area : null;
        const parent = p.parentRatio != null && this.#parent?.opened ? this.#parent.shell : null;
        const ratio = p.parentRatio ?? p.windowRatio ?? 0.9;
        const width = Math.round((area?.width ?? parent?.offsetWidth ?? viewport.clientWidth) * ratio);
        const height = Math.round((area?.height ?? parent?.offsetHeight ?? viewport.clientHeight) * ratio);
        const style = shell.style;
        if (p.autoSize || p.parentRatio != null || p.windowRatio != null) style.height = height+'px';
        if (!p.autoSize && (p.parentRatio != null || p.windowRatio != null)) style.width = width+'px';
        if (p.autoSize) {
            if (p.autoSize === true && shell.offsetWidth > width) style.width = width+'px';
            const center = this.surface.content().querySelector(':scope > [slot="center"]');
            if (center && !center.querySelector(elastic)) this.#fitContent(center,width,height);
        }
        if (geometry && this.#moved) {
            style.left = geometry.left+'px';
            style.top = geometry.top+'px';
        }
        return this.#moved && geometry != null;
    }
    #fitContent(center,width,height) {
        const {shell,parameters:p} = this.surface;
        const box = center.controlBox;
        // Keep the frame in place. Only its inner flow gets intrinsic height.
        const old = box.style.height;
        box.style.height = 'auto';
        try {
            if (p.autoSize === true) {
                const extra = Math.max(0,box.scrollWidth - box.clientWidth);
                if (extra) shell.style.width = Math.min(width,shell.offsetWidth + extra)+'px';
            }
            // Measure after wrapping at the final width. The difference includes
            // the title, frame regions, menus, padding and borders.
            const chrome = shell.offsetHeight - center.clientHeight;
            const css = shell.ownerDocument.defaultView.getComputedStyle(center);
            const padding = (parseFloat(css.paddingTop) || 0) + (parseFloat(css.paddingBottom) || 0);
            const needed = Math.ceil(box.getBoundingClientRect().height + padding + chrome);
            shell.style.height = Math.min(height,needed)+'px';
        } finally {
            box.style.height = old;
        }
    }
}
