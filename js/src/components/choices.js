import messages from './choice-messages.json' with {type:'json'};

// UI language belongs to the page. Never look up a row caption or a user value.
export function choiceText(context, key) {
    return messages[key][context.language] ?? key;
}

export class InvalidChoice extends TypeError {}

export function choiceFailure(context, error, lookup) {
    if (error instanceof InvalidChoice) return choiceText(context, 'Invalid or duplicate options.');
    return lookup ? choiceText(context, 'Lookup unavailable') : choiceText(context, 'Search unavailable');
}

// Only text codes representable by the choice grammar can be exposed verbatim.
export function enumChoices(items) {
    if (!items?.length || !items.every(item => typeof item === 'string' && item && !/[:,]/.test(item))) return null;
    return items.join(',');
}

/** Local choices share the same code:caption grammar in editors and groups. */
export function parseChoices(values, separator = ',') {
    if (typeof separator !== 'string' || !separator) throw new TypeError('separator must be a nonempty string');
    if (values === '') return [];
    const ids = new Set();
    return values.split(separator).map(item => {
        const colon = item.indexOf(':');
        const id = colon < 0 ? item : item.slice(0, colon);
        const caption = colon < 0 ? item : item.slice(colon + 1);
        if (!id || ids.has(id)) throw new Error('Invalid or duplicate choice code');
        ids.add(id);
        return {id, caption};
    });
}

/** Resolve the visible caption without changing the selected code. */
export function choiceCaption(choices, value, placeholder = '') {
    return choices.find(choice => choice.id === value)?.caption ?? placeholder ?? '';
}
