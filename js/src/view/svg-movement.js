import {Bag} from '@genrojs/bag';

const threshold = 5; // CSS pixels, independent of the SVG scale
const holdDelay = 500;
const zero = {dx:0, dy:0};
const number = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;

function cubic(d) {
    const tokens = d.replace(number, '#').replace(/[\s,]/g, '');
    if (tokens !== 'M##C######') throw new TypeError('A movable path requires one absolute M … C … cubic');
    return d.match(number).map(Number);
}

function viewport(svg) {
    if (svg.parentElement.localName === 'gramlot-canvas-svg') return svg.assignedSlot.parentElement;
    const win = svg.ownerDocument.defaultView;
    for (let parent = svg.parentElement; parent; parent = parent.parentElement) {
        const style = win.getComputedStyle(parent);
        if ([style.overflowX, style.overflowY, style.overflow].some(value => /^(auto|scroll)$/.test(value)))
            return parent;
    }
    return svg.ownerDocument.scrollingElement;
}

function local(element, point) {
    return point.matrixTransform(element.getScreenCTM().inverse());
}

function pinch(points) {
    const [a,b] = points.values();
    return {x:(a.x+b.x)/2, y:(a.y+b.y)/2, distance:Math.hypot(a.x-b.x,a.y-b.y)};
}

/** One live SVG. Source holds the original geometry. Only a gesture owns a preview. */
export class SvgMovement {
    #root;
    #renderer;
    #svg;
    #events;
    #groups = new Map();
    #edges = [];
    #children = new Map();
    #points = new Map();
    #captures = new Map();
    #gesture;
    #timer;
    #suppress = false;
    #offsets = new Bag();
    #undo = new Bag();
    #redo = new Bag();
    #zoom = 100;
    #trackpad;
    #wheelGesture;

    constructor(renderer, record) {
        this.#renderer = renderer;
        this.#root = record;
        const svg = this.#svg = record.element;
        this.#events = new svg.ownerDocument.defaultView.AbortController();
        const options = {signal:this.#events.signal, capture:true};

        const zoomOptions = {...options, passive:false};
        svg.addEventListener('wheel', event => this.#wheel(event),zoomOptions);
        for (const type of ['gesturestart','gesturechange','gestureend'])
            svg.addEventListener(type, event => this.#gestureEvent(event),zoomOptions);
        svg.addEventListener('pointerdown', event => this.#down(event), options);
        svg.addEventListener('pointermove', event => this.#move(event), options);
        svg.addEventListener('pointerup', event => this.#up(event), options);
        for (const name of ['pointercancel','lostpointercapture']) {
            svg.addEventListener(name, event => {
                if (this.#points.has(event.pointerId)) this.cancel();
            }, options);
        }
        svg.addEventListener('click', event => {
            if (this.#suppress && event.detail !== 0) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }, options);
        try {
            this.refreshGeometry();
            this.project();
        }
        catch (error) {
            this.dispose();
            throw error;
        }
    }

    project() {
        const {resolved, node} = this.#root;
        if (node.getAttr('moveOffsets') != null) {
            if (resolved.moveOffsets !== this.#offsets && (resolved.moveOffsets != null || this.#offsets.length)) {
                this.#offsets = resolved.moveOffsets ?? new Bag();
                this.#clearHistory();
                this.#showHistory();
            }
            if (!(this.#offsets instanceof Bag)) throw new TypeError('moveOffsets requires a Bag');
        }
        if (node.getAttr('zoom') != null) this.#zoom = resolved.zoom ?? 100;
        if (!Number.isFinite(this.#zoom) || this.#zoom <= 0) throw new RangeError('SVG zoom must be positive');
        if (resolved.movable) {
            this.#svg.style.touchAction = 'none';
            this.#svg.style.userSelect = 'none';
        }
        this.#applyZoom();
        if (!this.#gesture?.pinch) this.#paint(this.#gesture?.ids ? this.#gesture : null);
    }

    /** Reindex only when SVG Source children change, never for a zoom frame. */
    refreshGeometry() {
        this.#groups.clear();
        this.#children.clear();
        this.#edges = [];
        for (const element of this.#svg.querySelectorAll('g,line,path')) {
            if (element.ownerSVGElement !== this.#svg) continue;
            const record = this.#renderer.elements.get(element);
            if (!record) continue;
            const attrs = record.resolved;
            if (element.localName === 'g' && attrs.movable) {
                const id = attrs.moveId;
                if (typeof id !== 'string' || !/^[a-zA-Z0-9_]+$/.test(id) || this.#groups.has(id))
                    throw new TypeError('A movable group requires a unique moveId (letters, digits, underscore)');
                this.#groups.set(id, {element, attrs});
                if (attrs.moveParent != null) {
                    if (!this.#children.has(attrs.moveParent)) this.#children.set(attrs.moveParent,[]);
                    this.#children.get(attrs.moveParent).push(id);
                }
                element.style.touchAction = 'none';
                element.style.userSelect = 'none';
            } else if (attrs.moveFrom != null || attrs.moveTo != null) {
                if (!attrs.moveFrom || !attrs.moveTo) throw new TypeError('An edge requires moveFrom and moveTo');
                this.#edges.push({element, attrs, curve:element.localName === 'path' ? cubic(attrs.d) : null});
            }
        }
        if (this.#gesture?.group && !this.#groups.has(this.#gesture.group)) this.cancel();
        else this.#paint(this.#gesture?.ids ? this.#gesture : null);
    }

    #offset(id) {
        const row = this.#offsets.getItem(id);
        if (row == null) return zero;
        const dx = row.getItem('dx'), dy = row.getItem('dy');
        if (!Number.isFinite(dx) || !Number.isFinite(dy)) throw new TypeError('Expected numeric SVG dx and dy');
        return {dx,dy};
    }

    #paint(preview) {
        const offsets = new Map();
        for (const id of preview?.ids ?? this.#groups.keys()) {
            const {element,attrs} = this.#groups.get(id);
            let {dx,dy} = this.#offset(id);
            if (preview) {
                dx += preview.dx;
                dy += preview.dy;
            }
            offsets.set(id,{dx,dy});
            const base = attrs.transform ?? '';
            const transform = dx || dy ? `translate(${dx} ${dy}) ${base}`.trim() : base;
            if (transform) element.setAttribute('transform',transform);
            else element.removeAttribute('transform');
        }
        for (const {element,attrs,curve} of this.#edges) {
            if (preview && !preview.ids.has(attrs.moveFrom) && !preview.ids.has(attrs.moveTo)) continue;
            const a = offsets.get(attrs.moveFrom) ?? this.#offset(attrs.moveFrom);
            const b = offsets.get(attrs.moveTo) ?? this.#offset(attrs.moveTo);
            if (curve) {
                const [x,y,u,v,r,s,w,h] = curve;
                element.setAttribute('d', a.dx || a.dy || b.dx || b.dy
                    ? `M${x+a.dx} ${y+a.dy} C${u+a.dx} ${v+a.dy} ${r+b.dx} ${s+b.dy} ${w+b.dx} ${h+b.dy}`
                    : attrs.d);
            } else {
                for (const [key,delta] of [['x1',a.dx],['y1',a.dy],['x2',b.dx],['y2',b.dy]])
                    element.setAttribute(key,Number(attrs[key] ?? 0)+delta);
            }
        }
    }

    get zoom() { return this.#zoom; }

    #applyZoom() {
        this.#svg.style.zoom = this.#zoom / 100;
        const canvas = this.#svg.parentElement;
        if (canvas?.localName === 'gramlot-canvas-svg' && canvas.isConnected) canvas.showZoom(this.#zoom);
    }

    zoomBy(factor) {
        const box = viewport(this.#svg);
        const rect = box.getBoundingClientRect();
        const x = rect.left + box.clientLeft + box.clientWidth/2;
        const y = rect.top + box.clientTop + box.clientHeight/2;
        this.#zoomAt(this.#zoomStart(x,y),factor,x,y);
    }

    get canUndo() { return this.#undo.length > 0; }
    get canRedo() { return this.#redo.length > 0; }

    #showHistory() {
        const canvas = this.#svg.parentElement;
        if (canvas?.localName === 'gramlot-canvas-svg' && canvas.isConnected)
            canvas.showHistory(this.canUndo,this.canRedo);
    }

    #clearHistory() {
        this.#undo = new Bag();
        this.#redo = new Bag();
    }

    // One entry per gesture. Remember only the affected rows, including missing ones.
    #remember(stack,ids) {
        const rows = new Bag();
        for (const id of ids) rows.setItem(id,this.#offsets.getItem(id)?.deepcopy() ?? null);
        stack.setItem('move_'+stack.length,rows);
    }

    undo() { this.#replay(this.#undo,this.#redo); }
    redo() { this.#replay(this.#redo,this.#undo); }

    #replay(from,to) {
        if (!from.length) return;
        this.cancel();
        const rows = from.pop('move_'+(from.length-1));
        this.#remember(to,rows.keys());
        const offsets = this.#offsets.deepcopy();
        for (const row of rows.getNodes()) {
            if (row.value == null) offsets.pop(row.label);
            else offsets.setItem(row.label,row.value.deepcopy());
        }
        this.#commit(offsets);
    }

    #commit(offsets) {
        this.#offsets = offsets;
        this.#paint();
        this.#renderer.html.writeParameter(this.#root.node,'moveOffsets',offsets.length ? offsets : null);
        this.#showHistory();
    }

    restoreLayout() {
        this.cancel();
        this.#clearHistory();
        this.#commit(new Bag());
    }

    // Preserve the original point in drawing coordinates. Reading back the previous
    // scroll position as the next anchor accumulates pixel rounding and edge clamping.
    #zoomStart(x,y) {
        const rect = this.#svg.getBoundingClientRect();
        return {box:viewport(this.#svg),zoom:this.#zoom,x:x-rect.left,y:y-rect.top};
    }

    #zoomAt(start,scale,x,y) {
        const zoom = Math.round(start.zoom * scale * 100) / 100;
        if (!Number.isFinite(zoom) || zoom <= 0) return;
        scale = zoom / start.zoom;
        this.#zoom = zoom;
        this.#applyZoom();
        const rect = this.#svg.getBoundingClientRect();
        start.box.scrollLeft += rect.left + start.x*scale - x;
        start.box.scrollTop += rect.top + start.y*scale - y;
        this.#renderer.html.writeParameter(this.#root.node,'zoom',zoom);
    }

    #wheel(event) {
        if (!event.ctrlKey || !this.#root.resolved.movable || this.#points.size ||
            event.target.closest('svg') !== this.#svg) return;
        event.preventDefault();
        if (this.#trackpad) return;
        const {clientX:x,clientY:y} = event;
        // A wheel stream has no explicit start/end. Keep its fractional deltas together
        // so very slow pinches still move the viewport by whole screen pixels.
        let g = this.#wheelGesture;
        if (!g || event.timeStamp-g.time > 200 || x !== g.x || y !== g.y || g.zoom !== this.#zoom ||
            g.left !== g.start.box.scrollLeft || g.top !== g.start.box.scrollTop) {
            g = this.#wheelGesture = {start:this.#zoomStart(x,y),x,y,delta:0};
        }
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? g.start.box.clientHeight : 1;
        g.delta += event.deltaY*unit;
        g.time = event.timeStamp;
        this.#zoomAt(g.start,Math.exp(-g.delta/100),x,y);
        g.zoom = this.#zoom;
        g.left = g.start.box.scrollLeft;
        g.top = g.start.box.scrollTop;
    }

    #gestureEvent(event) {
        if (!this.#root.resolved.movable || event.target.closest('svg') !== this.#svg) return;
        event.preventDefault();
        // Native touch already has two pointer coordinates. Never apply the zoom twice.
        if (this.#points.size) return;
        const {clientX:x,clientY:y} = event;
        if (event.type === 'gesturestart') {
            this.#wheelGesture = null;
            this.#trackpad = this.#zoomStart(x,y);
        }
        else if (event.type === 'gestureend') this.#trackpad = null;
        else if (this.#trackpad) this.#zoomAt(this.#trackpad,event.scale,x,y);
    }

    #down(event) {
        if (event.button !== 0 || this.#points.size >= 2 || event.target.closest('svg') !== this.#svg) return;
        const point = new this.#svg.ownerDocument.defaultView.DOMPoint(event.clientX,event.clientY);
        if (this.#points.size) {
            if (!this.#root.resolved.movable || event.pointerType !== 'touch') return;
            clearTimeout(this.#timer);
            this.#paint();
            this.#suppress = true;
            this.#points.set(event.pointerId,point);
            this.#capture(this.#svg,event.pointerId);
            const center = pinch(this.#points);
            this.#gesture = {pinch:center, start:this.#zoomStart(center.x,center.y)};
            return;
        }
        this.#wheelGesture = null;
        this.#trackpad = null;
        this.#suppress = false;
        let group;
        for (let target = event.target; target !== this.#svg; target = target.parentElement) {
            const id = this.#renderer.elements.get(target)?.resolved.moveId;
            if (this.#groups.get(id)?.element === target) { group = id; break; }
        }
        if (!group && !this.#root.resolved.movable) return;
        // A second touch must be able to start a pinch even when nothing overflows.
        const pan = !group && event.target === this.#svg;
        if (!group && !pan && event.pointerType !== 'touch') return;
        const box = viewport(this.#svg);
        if (pan && event.pointerType !== 'touch' &&
            box.scrollWidth <= box.clientWidth && box.scrollHeight <= box.clientHeight) return;
        this.#points.set(event.pointerId,point);
        const gesture = this.#gesture = {group,point,box,pan,branch:event.shiftKey,
            left:box.scrollLeft,top:box.scrollTop};
        if (group && event.pointerType === 'touch')
            this.#timer = setTimeout(() => { gesture.branch = true; },holdDelay);
        // Keep the original target for an ordinary click, including a label inside a group.
        this.#capture(event.target,event.pointerId);
    }

    #capture(target,id) {
        target.setPointerCapture(id);
        this.#captures.set(id,target);
    }

    #move(event) {
        if (!this.#points.has(event.pointerId)) return;
        const g = this.#gesture;
        const point = new this.#svg.ownerDocument.defaultView.DOMPoint(event.clientX,event.clientY);
        this.#points.set(event.pointerId,point);
        if (g.pinch) {
            const center = pinch(this.#points);
            if (!g.pinch.distance || !center.distance) return;
            this.#zoomAt(g.start,center.distance/g.pinch.distance,center.x,center.y);
            return;
        }
        if (!g.group && !g.pan) return;
        const x = point.x-g.point.x, y = point.y-g.point.y;
        if (!g.active && Math.hypot(x,y) < threshold) return;
        clearTimeout(this.#timer);
        this.#suppress = g.active = true;
        if (!g.group) {
            g.box.scrollLeft = g.left-x;
            g.box.scrollTop = g.top-y;
            return;
        }
        if (!g.ids) {
            const canvas = this.#svg.parentElement;
            if (canvas.localName === 'gramlot-canvas-svg' && canvas.snapStep) {
                const group = this.#groups.get(g.group).element;
                const origin = this.#svg.getCTM().inverse().multiply(group.getCTM());
                g.snap = {step:canvas.snapStep,x:origin.e,y:origin.f};
            }
            g.ids = new Set([g.group]);
            if (g.branch) {
                for (const parent of g.ids) {
                    for (const id of this.#children.get(parent) ?? []) g.ids.add(id);
                }
            }
        }
        const space = this.#groups.get(g.group).element.parentElement;
        const start = local(space,g.point), end = local(space,point);
        g.dx = end.x-start.x;
        g.dy = end.y-start.y;
        if (g.snap) {
            const {step,x,y} = g.snap;
            g.dx = Math.round((x+g.dx)/step)*step-x;
            g.dy = Math.round((y+g.dy)/step)*step-y;
        }
        this.#paint(g);
    }

    #up(event) {
        if (!this.#points.has(event.pointerId)) return;
        const g = this.#gesture;
        if (!g.pinch) this.#move(event);
        this.#release();
        if (!g.ids) return;
        if (!g.dx && !g.dy) return;
        const offsets = this.#offsets.deepcopy();
        for (const id of g.ids) {
            const {dx,dy} = this.#offset(id);
            offsets.setItem(id,new Bag({dx:dx+g.dx,dy:dy+g.dy}));
        }
        if (this.#svg.parentElement.localName === 'gramlot-canvas-svg') {
            this.#remember(this.#undo,g.ids);
            this.#redo = new Bag();
        }
        this.#commit(offsets);
    }

    #release() {
        clearTimeout(this.#timer);
        this.#points.clear();
        this.#gesture = null;
        for (const [id,target] of this.#captures) {
            if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
        }
        this.#captures.clear();
    }

    cancel() {
        if (!this.#gesture) return;
        this.#suppress = true;
        this.#release();
        this.#paint();
    }

    dispose() {
        this.#events.abort();
        this.#release();
    }
}
