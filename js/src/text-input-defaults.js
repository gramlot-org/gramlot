/** Native editing hints belong on the element that receives the user's text. */
export const textInputDefaults = Object.freeze({
    autocomplete:'off', autocorrect:'off', autocapitalize:'off', spellcheck:'false', writingsuggestions:'false'
});

export function isTextInput(tag, type = 'text') {
    return tag === 'textarea' || (tag === 'input' && ['text','search','email','tel','url','password'].includes(type.toLowerCase()));
}

export function applyTextInputDefaults(control) {
    for (const [name,value] of Object.entries(textInputDefaults)) {
        if (!control.hasAttribute(name)) control.setAttribute(name,value);
    }
}
