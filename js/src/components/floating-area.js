/** A container is identified in Source, independently of the window's Data scope. */
export function floatingArea(node, target) {
    if (target == null) return null;
    const {nodeIds,renderer} = node.rootBuilder.binding;
    let owner;
    if (typeof target === 'string') {
        owner = nodeIds.get(target);
        if (!owner) throw new TypeError(`constrainTo: unknown nodeId '${target}'`);
    } else {
        if (target.kind !== 'node') throw new TypeError('constrainTo requires a nodeId or Source reference');
        owner = renderer.references.resolve(target);
    }
    const element = renderer.getDomNode(owner);
    if (!element || owner === node) throw new TypeError('constrainTo requires a rendered container');
    return element;
}

// One measurement per area, even when many windows share it. Position can
// change without a resize (e.g. scroll, a moving splitter or an animated bar).
const areas = new WeakMap();
export function followArea(element, update) {
    const view = element.ownerDocument.defaultView;
    let area = areas.get(element);
    if (!area) {
        const listeners = new Set();
        const measure = () => {
            const box = element.getBoundingClientRect();
            const visible = box.width > 0 && box.height > 0 && view.getComputedStyle(element).visibility === 'visible';
            const next = {left:box.left + element.clientLeft, top:box.top + element.clientTop,
                width:element.clientWidth, height:element.clientHeight, visible};
            const prev = area.rect;
            if (!prev || Object.keys(next).some(key => next[key] !== prev[key])) {
                area.rect = next;
                for (const listener of listeners) listener(next,prev);
            }
            area.frame = view.requestAnimationFrame(measure);
        };
        area = {listeners};
        areas.set(element,area);
        measure();
    }
    area.listeners.add(update);
    update(area.rect);
    return () => {
        area.listeners.delete(update);
        if (!area.listeners.size) {
            view.cancelAnimationFrame(area.frame);
            areas.delete(element);
        }
    };
}
