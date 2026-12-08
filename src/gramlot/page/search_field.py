"""Shared Source for a live search input and its clear button."""


def _search_field(pane, value, label, *, clear_label, field_class="", **attributes):
    field = pane.div(class_=("gramlot-search-field " + field_class).strip(),
                     connect_onkeydown="gramlot_search.clear")
    field.span(class_="gramlot-search-icon", aria_hidden="true")
    field.input(node_label="query", type="search", value=value, default="", live=True,
                placeholder=label, aria_label=label, **attributes)
    field.html_button(type="button", class_="gramlot-search-clear", aria_label=clear_label,
                      title=clear_label, connect_onclick="gramlot_search.clear")
