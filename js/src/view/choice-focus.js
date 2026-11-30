// Editable inputs can match :focus-visible after a mouse click. Keep the ring
// on the field when keyboard interaction resumes, including on its arrow.
export function trackChoiceFocus(field) {
    const pointer = () => field.classList.add('pointer-focus');
    const keyboard = () => field.classList.remove('pointer-focus');
    const leave = event => {
        if (!field.contains(event.relatedTarget)) field.classList.remove('pointer-focus');
    };
    field.addEventListener('pointerdown', pointer);
    field.addEventListener('keydown', keyboard);
    field.addEventListener('focusout', leave);
    return () => {
        field.removeEventListener('pointerdown', pointer);
        field.removeEventListener('keydown', keyboard);
        field.removeEventListener('focusout', leave);
    };
}
