/** Drag the title of a tab out of the strip: the gesture that detaches a detachable panel. */
export function dragTabOut(window, button, {shiftKey = false} = {}) {
    let capture = null;
    button.setPointerCapture = id => { capture = id; };
    button.hasPointerCapture = id => capture === id;
    button.releasePointerCapture = () => { capture = null; };
    for (const [type, x, y] of [['pointerdown', 30, 20], ['pointermove', 200, 120], ['pointerup', 300, 180]]) {
        const event = new window.MouseEvent(type, {button: 0, clientX: x, clientY: y, bubbles: true, composed: true, shiftKey});
        Object.defineProperties(event, {pointerId: {value: 1}, isPrimary: {value: true}});
        button.dispatchEvent(event);
    }
}
