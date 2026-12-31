"""Attribute rules shared by GramlotHtmlRenderer and GramlotSvgRenderer.

Same table and same functions as ``js/src/renderer/attributes.js`` (source plan §1 rule 10).
"""

import re
from urllib.parse import quote, unquote_plus, urlencode

from ..format import apply_mask

XHTML_NS = "http://www.w3.org/1999/xhtml"
SVG_NS = "http://www.w3.org/2000/svg"

# Binding attributes are read by the Gramlot runtime and never reach the output (source plan, S02).
# The names are the resolved ones: runtime_values turns the keyword names ``_if``/``_else`` into ``if``/``else``.
BINDING_ATTRIBUTES = frozenset({
    "default", "default_value", "live", "group", "visible", "action", "fire", "ask", "_ask", "_ask_if", "_ask_title", "_ask_onCancel",
    "if", "else", "_init", "_onStart", "_onBuilt", "_delay", "_timing", "_userChanges",
    "remote", "_cachedRemote", "_onRemote", "_onCalling", "_waitingMessage", "onComplete", "onFinish", "onCancel", "onClose", "onEnd", "onChecked", "onOpeningMenu", "onDroppedColumn", "onDrag", "onDrop", "dropTargetCb", "onDragEnd",
    "dropTarget", "dropTypes", "dragTags", "dropTags", "effectAllowed", "dropEffect", "dragClass",
})
BINDING_ATTRIBUTE_PREFIXES = ("default_", "attr_", "fire_", "connect_on", "subscribe_", "selfsubscribe_", "formsubscribe_", "remote_")

# Legacy noConvertStyle (genro_wdg.js:102-108): these attributes stay native attributes, never style.
NATIVE_ATTRIBUTES = {
    "table": ("width", "border"),
    "editor": ("height",),
    "embed": ("width", "height"),
    "img": ("width", "height"),
    "canvas": ("width", "height"),
}



# Display directives of the node text: consumed by the renderer, never written as attributes.
DISPLAY_ATTRIBUTES = ("format", "mask", "locale", "timeZone", "places", "dtype", "currency")

# Output URL attributes, including the native form action authored as html_action.
URL_ATTRIBUTES = frozenset({"href", "src", "data", "action", "formaction", "xlink:href", "xlink_href"})

# The form of a native event handler: ``on`` followed by at least one character.
EVENT_HANDLER = re.compile(r"^on.", re.IGNORECASE)

# A ``javascript:`` URL as the URL parser reads it: tabs and newlines removed, leading controls and spaces trimmed.
URL_TABS_AND_NEWLINES = re.compile(r"[\t\n\r]")
URL_LEADING_CONTROLS = re.compile(r"^[\x00-\x20]+")
JAVASCRIPT_SCHEME = re.compile(r"^javascript:", re.IGNORECASE | re.ASCII)


def without_binding_attributes(attrs):
    """The attributes of ``attrs`` that are not binding attributes."""
    return {name: value for name, value in attrs.items()
            if not (isinstance(value, dict) and "$gramlotRef" in value)
            and name not in BINDING_ATTRIBUTES and not name.startswith(BINDING_ATTRIBUTE_PREFIXES)}


def require_style_class_attributes(node, attrs, prefixes=()):
    """Validate resolved style/class before style composition, including literal dialect attributes."""
    for name, value in attrs.items():
        prefix = next((candidate for candidate in prefixes if name.startswith(candidate)), "")
        bare = name[len(prefix):]
        if bare in ("style", "class", "_class") and value is not None and not isinstance(value, str):
            raise TypeError(f"{node.node_tag} '{node.label}': '{name}' must be a string or null")


def require_no_script_attributes(node, attrs, prefixes=()):
    """No attribute of ``attrs`` (resolved, ``==`` handled) makes the browser run a text outside InlineCompiler.

    A name starting with ``on`` and longer than it, the form of the native event handlers, is an error
    pointing to ``connect_on<event>``; a ``javascript:`` URL is an error pointing to ``connect_onclick``.
    Every such name is refused, not a list of events, so an event a browser adds is refused too. The
    names are read without the dialect ``prefixes`` (``html_``).
    """
    if node.node_tag == "script":
        executable = [("", node.value)]
        for name, value in node.fixed_attr_items():
            prefix = next((prefix for prefix in prefixes if name.startswith(prefix)), "")
            if name[len(prefix):].lower() in {"src", "href", "xlink:href", "xlink_href", "_text"}:
                executable.append((name, value))
        for name, value in executable:
            if node.pointer_type(value) or is_expression(value):
                raise ValueError(f"script '{node.label}': '{name}' must be literal Source; script code and URLs cannot come from Data")
    if attrs.get("onEnd") is not None and (node.node_tag.lower() != "transformpane" or not (node._get_meta("gramlot_component") or {}).get("parameters", {}).get("onEnd")):
        raise ValueError("onEnd is only supported on transformPane")
    if attrs.get("onOpeningMenu") is not None:
        handler = attrs["onOpeningMenu"]
        if (not (node._get_meta("gramlot_component") or {}).get("parameters", {}).get("onOpeningMenu")
                or not isinstance(handler, str) or handler in ("null", "true", "false")
                or not re.fullmatch(r"[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*", handler, re.ASCII)):
            raise ValueError("onOpeningMenu requires a named menu Logic method")
    if attrs.get("onDroppedColumn") is not None:
        handler = attrs["onDroppedColumn"]
        if (not (node._get_meta("gramlot_component") or {}).get("parameters", {}).get("onDroppedColumn")
                or not isinstance(handler, str) or handler in ("null", "true", "false")
                or not re.fullmatch(r"[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*", handler, re.ASCII)):
            raise ValueError("onDroppedColumn requires a named grid Logic method")
    if attrs.get("onChecked") is not None and not (node._get_meta("gramlot_component") or {}).get("parameters", {}).get("onChecked"):
        raise ValueError("onChecked is only supported on a component that declares it")
    if attrs.get("onComplete") is not None and node.node_tag not in ("uploader", "imageUploader"):
        raise ValueError("onComplete is only supported on an uploader or imageUploader")
    if (attrs.get("onFinish") is not None or attrs.get("onCancel") is not None) and (
            node.node_tag != "stackContainer" or attrs.get("variant") != "wizard" or
            not (node._get_meta("gramlot_component") or {}).get("parameters", {}).get("onFinish")):
        raise ValueError("onFinish and onCancel require a wizard Stack")
    if attrs.get("onClose") is not None and (node.parent_node is None or not (node.parent_node._get_meta("gramlot_component") or {}).get("childParameters", {}).get("onClose")):
        raise ValueError("onClose is only supported on a tab/stack panel")
    for name, value in without_null_values(without_binding_attributes(attrs)).items():
        prefix = next((candidate for candidate in prefixes if name.startswith(candidate)), None)
        bare = name[len(prefix):] if prefix else name
        if EVENT_HANDLER.match(bare):
            raise ValueError(f"{node.node_tag} '{node.label}': '{name}' has the form of a native event handler, run by "
                             f"the browser outside Gramlot; write connect_{bare} for an event, or rename the attribute")
        if bare.lower() in URL_ATTRIBUTES and is_javascript_url(value):
            raise ValueError(f"{node.node_tag} '{node.label}': '{name}' holds a javascript: URL, run by the browser "
                             "as code; write connect_onclick or the action of a button instead")


def is_javascript_url(value):
    """Whether ``value`` is a ``javascript:`` URL as the URL parser reads it."""
    if not isinstance(value, str):
        return False
    return bool(JAVASCRIPT_SCHEME.match(URL_LEADING_CONTROLS.sub("", URL_TABS_AND_NEWLINES.sub("", value))))


def with_frame_query(attrs):
    """Project resolved src_* parameters into an iframe URL without changing the Source."""
    result = dict(attrs)
    result.pop("lazy", None)
    result.pop("onStarted", None)
    params = {}
    for key, value in attrs.items():
        if key.startswith("src_") and key != "src_":
            del result[key]
            if value is not None and value != "":
                params[key[4:]] = text_value(value)
    if not result.get("src") or not params:
        return result

    path, marker, fragment = result["src"].partition("#")
    base, _, query = path.partition("?")
    fields = [field for field in query.split("&")
              if field and unquote_plus(field.partition("=")[0]) not in params]
    # The wrapper list is also a navigation key. Keep its separator literal.
    for name, value in params.items():
        safe = "!'()*," if name == "wrapper" else "!'()*"
        fields.append(urlencode({name: value}, quote_via=quote, safe=safe))
    result["src"] = base + "?" + "&".join(fields) + marker + fragment
    return result


def with_data_srcdoc_sandbox(node, attrs, prefixes=()):
    """``attrs`` of an ``iframe`` whose ``srcdoc`` comes from Data, with an empty ``sandbox`` first.

    The browser shows the HTML of a datum and runs nothing of it. ``srcdoc`` comes from Data when it is
    a ``^``/``=`` pointer or a ``==`` expression, or when the node value
    is a pointer, whose datum can carry ``srcdoc`` in its ``_wdg``. The declaration decides, so the iframe
    has ``sandbox`` while ``srcdoc`` is still None. A ``sandbox`` declared in the Source stays as declared;
    a literal ``srcdoc`` gets none. The names are read without the dialect ``prefixes`` (``html_``);
    ``sandbox`` takes the prefix of ``srcdoc``.
    """
    if node.node_tag not in ("iframe", "html_iframe"):
        return attrs

    def bare(name):
        prefix = next((candidate for candidate in prefixes if name.startswith(candidate)), "")
        return prefix, name[len(prefix):].lower()

    declared = dict(node.fixed_attr_items())
    srcdoc = next((name for name in [*declared, *attrs] if bare(name)[1] == "srcdoc"), None)
    if srcdoc is None or any(bare(name)[1] == "sandbox" for name in declared):
        return attrs

    if node.pointer_type(node.value) is None and not (srcdoc in declared and (
            node.pointer_type(declared[srcdoc]) is not None or is_expression(declared[srcdoc]))):
        return attrs
    rest = {name: value for name, value in attrs.items() if bare(name)[1] != "sandbox"}
    return {f"{bare(srcdoc)[0]}sandbox": "", **rest}


def without_null_values(attrs):
    """The attributes of ``attrs`` whose value is not None."""
    return {name: value for name, value in attrs.items() if value is not None}


# Style keywords whose value is a CSS name: there a leading ``--`` is a dashed ident, not a variable (#246).
CSS_NAME_ATTRIBUTES = frozenset({"position_anchor", "font_palette", "transition", "transition_property",
                                 "grid_area", "grid_row", "grid_row_start", "grid_row_end", "grid_column",
                                 "grid_column_start", "grid_column_end", "grid_template_areas"})


def css_variable(value):
    """A CSS value ``--name`` becomes ``var(--name)``; any other value is unchanged (#246)."""
    return f"var({value})" if isinstance(value, str) and value.startswith("--") else value


def with_css_variables(attrs, is_style):
    """The style keywords of ``attrs`` (``is_style(name)``) with ``css_variable`` applied to their values.

    ``style``, ``style_<name>`` and the CSS-name keywords stay literal (#246).
    """
    return {name: value if name == "style" or name.startswith("style_") or name in CSS_NAME_ATTRIBUTES
            or not is_style(name) else css_variable(value) for name, value in attrs.items()}


def dom_names(attrs):
    """DOM attribute names: ``data_*``/``aria_*`` → ``data-*``/``aria-*``, ``xmlns_x`` → ``xmlns:x``."""
    result = {}
    for name, value in attrs.items():
        if name.startswith("xmlns_"):
            name = f"xmlns:{name[len('xmlns_'):]}"
        elif name.startswith(("data_", "aria_")):
            name = name.replace("_", "-")
        result[name] = value
    return result


def boundary_attributes(attrs):
    """The attributes of a sub-builder boundary node: no dialect adaptation, only the Gramlot filters and names."""
    rest = {name: value for name, value in attrs.items() if name != "_meta"}
    return dom_names(without_null_values(without_binding_attributes(rest)))


def split_native_attributes(tag, attrs):
    """``(attrs, native)``: the noConvertStyle attributes of ``tag`` taken out of ``attrs``."""
    names = NATIVE_ATTRIBUTES.get(str(tag).lower(), ())
    rest = {name: value for name, value in attrs.items() if name not in names}
    native = {name: value for name, value in attrs.items() if name in names}
    return rest, native


def text_value(value):
    """The node text of a scalar value: booleans as ``true``/``false``, as in JavaScript."""
    if value is True:
        return "true"
    if value is False:
        return "false"
    return str(value)


def display_item(item, attrs, format=None):
    """``(item, attrs)`` with the display directives consumed (HTML only).

    The renderer supplies its formatter. Plain masks use the same {} composition as the formatter,
    skipping empty text.
    """
    rest = dict(attrs)
    mask, pattern, locale, time_zone, dtype, places, currency = (
        rest.get(name) for name in ("mask", "format", "locale", "timeZone", "dtype", "places", "currency"))
    for name in DISPLAY_ATTRIBUTES:
        rest.pop(name, None)

    def display(value):
        if format and pattern is not None:
            if places is not None:
                raise ValueError("places is not implemented; specify precision in format")
            return format(value, {"pattern": pattern, "mask": mask, **({} if locale is None else {"locale": locale}),
                                  **({} if time_zone is None else {"timeZone": time_zone}),
                                  **({} if dtype is None else {"dtype": dtype}),
                                  **({} if currency is None else {"currency": currency})})
        if isinstance(value, bool):
            value = text_value(value)
        if mask is None:
            return value
        text = "" if value is None else text_value(value)
        return text if text == "" else apply_mask(text, mask)

    if isinstance(item, list):
        if "_text" in rest:
            rest["_text"] = display(rest["_text"])
        return item, rest
    return display(item), rest


def is_expression(value):
    """Whether ``value`` is a ``==`` expression (Q11.2)."""
    return isinstance(value, str) and value.startswith("==")
