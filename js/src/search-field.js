/** Shared Source for a live search input and its clear button. */
export function searchField(pane, value, label, {clearLabel, fieldClass = '', ...attributes}) {
    const field = pane.div({class:('gramlot-search-field ' + fieldClass).trim(),
        connect_onkeydown:'gramlot_search.clear'});
    field.span({class:'gramlot-search-icon', aria_hidden:'true'});
    field.input({node_label:'query', type:'search', value, default:'', live:true,
        placeholder:label, aria_label:label, ...attributes});
    field.html_button({type:'button', class:'gramlot-search-clear', aria_label:clearLabel, title:clearLabel,
        connect_onclick:'gramlot_search.clear'});
    return field;
}

/** Resolve the input in the declaring field, including detached and repeated panes. */
export class SearchLogic {
    clear(node, event) {
        const keyboard = event.type === 'keydown';
        if (keyboard && (event.key !== 'Escape' || event.defaultPrevented || event.isComposing)) return;
        const field = keyboard ? node : node.parentNode;
        const input = field.value.getNode('query');
        const pointer = input.getAttr('value');
        if (keyboard && !input.GET(pointer)) return;
        event.preventDefault();
        event.stopPropagation();
        input.SET(pointer, '');
        this.page.dom.getDomNode(input).focus();
    }
}
