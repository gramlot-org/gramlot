"""Python authoring for the Gramlot Source dialect."""

import re
from functools import partial
from itertools import chain
from uuid import uuid4

from genro_bag import Bag
from genro_builders.builder import SourceBag, SourceBagNode, container
from genro_builders.contrib.html import HtmlBuilder
from genro_tytx import to_tytx

from ..object_extract import object_extract
from ..webcomponent import webcomponent_code
from ._grammar_load import compose_grammar, load_grammar
from genro_builders.builder.pointers import pointer_transform

# Loading the Gramlot Source classes adds GramlotBuilderBag to the TYTX subtype
# dictionary of X, so every GramlotBuilder user can encode and decode it.
from .name_syntax import NAME_SYNTAX, NameSyntax
from .source import FRAME_DATA_ATTRIBUTES, SYMBOLIC_ATTRIBUTES, GramlotBuilderBag, _SOURCE_MARKER

# P19: `data` is ambiguous between the legacy data-element and the HTML5 element.
DATA_FORBIDDEN = "data is forbidden: write dataSetter for a Data value or html_data for the HTML5 <data> element"
# Declarations that Gramlot does not accept and that fail explicitly (source plan, section 2).
EXCLUDED_ELEMENTS = frozenset()
EXCLUDED_ATTRIBUTES = frozenset({"serverpath", "dbenv", "shared_id"})
EXCLUDED_ATTRIBUTE_PREFIXES = ("formsubscribe_",)
# P18 and B8: the Data path of each data-element, which does not accept `?attr`,
# and its inline attribute, which excludes `func` on the same node, as `_if` does (Q11.1).
DATA_PATH_ATTRIBUTES = {"dataSetter": "destination_path", "dataFormula": "result_path", "dataRpc": "result_path",
                        "dataRemote": "destination_path"}
DATA_INLINE_ATTRIBUTES = {"dataFormula": "formula", "dataController": "script"}


# Builder's framework call keywords, accepted by every element.
FRAMEWORK_ATTRIBUTES = frozenset({"node_label", "node_position", "nodeId", "target_id", "datapath",
                                  "iterate", "store", "_tag", "_meta", "ns"})
# Source meta attributes of every node (JS META_ATTRIBUTES in js/src/renderer/attributes.js).
META_ATTRIBUTES = frozenset({"_meta", "datapath", "nodeId", "ns", "form", "formId", "_anchor", "updateOn",
                             "_workspace", "_workspace_path", "childname"})
# Export formats of the grid:export command, in dialog order.
EXPORT_FORMATS = ("csv", "json", "tytx", "xml", "xlsx")
# frameGrid composes these grid attributes itself; its own parameters reach the grid too.
FRAME_GRID_COMPOSED = frozenset({"node_label", "frameTarget", "nodeId"})
FRAME_GRID_PARAMETERS = frozenset({"storepath", "rowMode", "structpath"})
# An editor frame composes these canvas attributes itself.
EDITOR_FRAME_COMPOSED = frozenset({"node_label", "frameTarget"})
# formStore (PORT-0031): legacy handlers and store types; js/src/form-store.js is the runtime.
FORM_STORE_HANDLERS = ("memory", "document", "record", "rpc")
FORM_STORE_TYPES = ("Item", "Collection")


# linkedForm toolbar: the legacy formhandler slots it supports, in the default order.
LINKED_FORM_TOOLBAR = "navigation,*,delete,add,revert,save,semaphore"
LINKED_FORM_ICONS = {"locker": "^.controller.lockIcon", "dismiss": "cancel", "first": "first", "prev": "previous", "next": "next", "last": "last",
                     "delete": "delete", "add": "new", "discard": "undo", "revert": "undo", "save": "save"}
LINKED_FORM_COMMANDS = {
    "dismiss": {"caption": "Dismiss", "func": "gramlot_form.formStoreDismiss", "disabled": None},
    "locker": {"caption": "Toggle edit lock", "func": "gramlot_form.formStoreLock", "disabled": "^.controller.protect_write"},
    "delete": {"caption": "Delete", "func": "gramlot_form.formStoreDelete", "disabled": "^.controller.deleteDisabled"},
    "add": {"caption": "Add", "func": "gramlot_form.formStoreAdd", "disabled": "^.controller.locked"},
    "revert": {"caption": "Revert", "func": "gramlot_form.formStoreRevert", "disabled": None},
    "discard": {"caption": "Discard changes", "func": "gramlot_form.formStoreDiscard", "disabled": None},
    "save": {"caption": "Save", "func": "gramlot_form.formStoreSave", "disabled": "^.controller.disabled"},
}
# Dismiss is explicit: the dialog already has a close button.
LINKED_FORM_NAVIGATION = (("first", "First", "^.controller.navigation.first"),
                          ("prev", "Previous", "^.controller.navigation.first"),
                          ("next", "Next", "^.controller.navigation.last"),
                          ("last", "Last", "^.controller.navigation.last"))
# Translation of js/src/components/html-editor-commands.js (the reference): same constants, same names.
# Commands of the htmlEditor namespace, delivered by publication to the frame's htmlEditorCanvas.
HTML_EDITOR_COMMANDS = {
    "undo": {"label": "Undo", "publish": "undo", "icon": "undo"},
    "redo": {"label": "Redo", "publish": "redo", "icon": "redo"},
    "paragraph": {"label": "Paragraph", "publish": "paragraph", "icon": "paragraph", "tooltip": "Block format"},
    "bold": {"label": "Bold", "publish": "bold", "icon": "bold"},
    "italic": {"label": "Italic", "publish": "italic", "icon": "italic"},
    "underline": {"label": "Underline", "publish": "underline", "icon": "underline"},
    "strikethrough": {"label": "Strikethrough", "publish": "strikethrough", "icon": "strikethrough"},
    "color": {"label": "Color", "publish": "color", "icon": "palette", "tooltip": "Text and background color"},
    "eraser": {"label": "Clear formatting", "publish": "eraser", "icon": "eraser"},
    "ul": {"label": "Bulleted list", "publish": "ul", "icon": "list-bulleted"},
    "ol": {"label": "Numbered list", "publish": "ol", "icon": "list-numbered"},
    "outdent": {"label": "Decrease indent", "publish": "outdent", "icon": "outdent"},
    "indent": {"label": "Increase indent", "publish": "indent", "icon": "indent"},
    "align": {"label": "Align", "publish": "align", "icon": "align-left"},
    "link": {"label": "Link", "publish": "link", "icon": "link", "tooltip": "Insert or edit a link"},
    "image": {"label": "Image", "publish": "image", "icon": "image", "tooltip": "Insert an image"},
    "table": {"label": "Table", "publish": "table", "icon": "table", "tooltip": "Insert a table"},
    "hr": {"label": "Horizontal line", "publish": "hr", "icon": "horizontal-rule"},
    "find": {"label": "Find", "publish": "find", "icon": "search", "tooltip": "Find and replace"},
    "selectall": {"label": "Select all", "publish": "selectall", "icon": "select-all"},
}
# Block formats of htmlEditor:paragraph, by tag parameter, in menu order.
HTML_EDITOR_BLOCKS = {"p": "Paragraph", "h1": "Heading 1", "h2": "Heading 2", "h3": "Heading 3",
                      "h4": "Heading 4", "blockquote": "Quote", "pre": "Code"}
# Alignments of htmlEditor:align, by value parameter, with their captions and icons.
HTML_EDITOR_ALIGNMENTS = {"left": ("Left", "align-left"), "center": ("Center", "align-center"),
                          "right": ("Right", "align-right"), "justify": ("Justify", "align-justify")}
# Toolbar groups of htmlEditor, by name, with their commands in order.
HTML_EDITOR_GROUPS = {"history": ("undo", "redo"),
                      "format": ("paragraph", "bold", "italic", "underline", "strikethrough", "color", "eraser"),
                      "lists": ("ul", "ol", "outdent", "indent", "align"), "insert": ("link", "image", "table", "hr"),
                      "tools": ("find", "selectall")}
# The standard toolbar: all the groups, in order.
HTML_EDITOR_TOOLBAR = ("history", "format", "lists", "insert", "tools")
# The htmlEditor description for editor_toolbar: submenus by command name, as (parameter, choices).
HTML_EDITOR = {"namespace": "htmlEditor", "commands": HTML_EDITOR_COMMANDS, "groups": HTML_EDITOR_GROUPS,
               "submenus": {"paragraph": ("tag", "blocks"), "align": ("value", "alignments")},
               "choices": {"blocks": {key: (caption, None) for key, caption in HTML_EDITOR_BLOCKS.items()},
                           "alignments": HTML_EDITOR_ALIGNMENTS}}


def _menu_slot_parameters(slots, attributes):
    """Remove the ``<slot>_<parameter>`` attributes of each named slot; return them by slot name."""
    if not isinstance(slots, str):
        raise TypeError("menu slots must be a string")
    parameters = {}
    for entry in slots.split(","):
        name = entry.strip()
        if name in parameters or not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", name):
            continue
        prefix = f"{name}_"
        parameters[name] = {key[len(prefix):]: attributes.pop(key)
                            for key in list(attributes) if key.startswith(prefix)}
    return parameters


def _menu_slots(bar, slots, parameters, *, standalone=None):
    """Expand the menu declaration into ordinary Source children in author order."""
    for entry in slots.split(","):
        token = entry.strip()
        if token == "*":
            bar.spacer(flex=1)
        elif token == "|":
            bar.menuline("-")
        elif re.fullmatch(r"[0-9]+", token):
            bar.spacer(size=int(token))
        else:
            if not re.fullmatch(r"[A-Za-z][A-Za-z0-9]*", token):
                raise ValueError(f"Invalid menu slot: {token!r}")
            page = bar.root_builder.page
            if page is None and standalone is not None:
                standalone(bar, token, **parameters.get(token, {}))
                continue
            if page is None:
                raise ValueError(f"Menu slot '{token}' requires a Page")
            method = getattr(page, f"slot_{token}")
            method(bar, **parameters.get(token, {}))


def _validate_row_defaults(defaults):
    if type(defaults) is dict:
        return
    if not isinstance(defaults, list) or not defaults or not all(
        isinstance(pair, (list, tuple)) and len(pair) == 2 and isinstance(pair[0], str)
        and pair[0].strip() and type(pair[1]) is dict for pair in defaults
    ):
        raise ValueError("addrow_defaults requires a mapping or a nonempty list of (caption, mapping) pairs")


def _grid_view_menu(bar):
    menu = bar.menuline(caption="Grid configurator", icon="settings", labelPosition="tooltip",
                        node_label="configuratorPalette").menu()
    for action, caption, icon in (("edit", "Edit", "edit"), ("save", "Save view", "save"),
                                  ("load", "Load view", "folder"), ("delete", "Delete view", "delete")):
        menu.menuline(command="grid:configuratorPalette", caption=caption, icon=icon,
                      node_label=action, parameters={"action": action})


def grid_slot(bar, name, *, picker=None, defaults=None, label=None, searchOn=True, searchHelp=False, formats=None, printRows=False):
    """Expand a toolbar entry into the existing commands of the central grid."""
    frame = bar.parent_node.parent_node if bar.parent_node is not None else None
    grid = frame.value.get_node("center.grid") if frame is not None and frame.node_tag == "framePane" else None
    if grid is None or grid.node_tag != "grid" or grid.attr.get("frameTarget") is not True:
        raise ValueError(f"Slot '{name}' requires a Grid toolbar")

    def export_line(parent):
        parent.menuline(command="grid:export", labelPosition="tooltip", node_label="export",
                        parameters={"formats": list(EXPORT_FORMATS) if formats is None else formats})

    if name == "searchOn":
        bar.menuline(group=True, node_label="search", **{"class": "gramlot-grid-search"}).searchBox(
            searchOn=searchOn, searchHelp=searchHelp)
    elif name == "picker":
        if not picker:
            raise ValueError("picker slot requires picker")
        bar.menuline(command="grid:picker", node_label="picker", parameters=picker)
    elif name == "addrow":
        if defaults is not None:
            _validate_row_defaults(defaults)
        if isinstance(defaults, list):
            menu = bar.menuline(caption=label if label is not None else "New row", icon="new",
                                node_label="addrow", **{"class": "button--standard"}).menu()
            for index, (caption, values) in enumerate(defaults):
                menu.menuline(command="grid:addrow", caption=caption, node_label=f"preset{index}",
                              parameters={"defaults": values})
        else:
            bar.menuline(command="grid:addrow", node_label="addrow", **{"class": "button--standard"},
                         **({"caption": label} if label is not None else {}),
                         **({"parameters": {"defaults": defaults}} if defaults is not None else {}))
    elif name == "duprow":
        bar.menuline(command="grid:duprow", node_label="duprow")
    elif name == "delrow":
        bar.menuline(command="grid:delrow", node_label="delrow", disabled=True, **{"class": "button--standard"},
                     **({"caption": label} if label is not None else {}))
    elif name == "export":
        export_line(bar)
    elif name == "printRows":
        bar.menuline(command="grid:printRows", node_label="printRows")
    elif name == "advancedTools":
        tools = bar.menuline(caption="Advanced tools", icon="list", labelPosition="tooltip", node_label="advancedTools").menu()
        tools.menuline(command="grid:lineNumbers", node_label="lineNumbers")
        if formats:
            export_line(tools)
        if printRows:
            tools.menuline(command="grid:printRows", node_label="printRows")
    elif name == "saveChangedRows":
        bar.menuline(command="grid:saveChangedRows", node_label="saveChangedRows")
    elif name == "configuratorPalette":
        _grid_view_menu(bar)

    elif name == "configurable":
        bar.menuline(command="grid:configurable", labelPosition="tooltip", node_label="configurable")
    elif name == "gridsemaphore":
        bar.menuline(group=True, node_label="semaphore").editingStatus()
    elif name == "chart":
        bar.menuline(command="grid:chart", labelPosition="tooltip", node_label="chart")
    else:
        raise ValueError(f"Unknown frameGrid toolbar slot '{name}'")


def form_slot(bar, name):
    """Build a standard Form command in its frame, or inside a composite slot."""
    frame = bar.parent_node
    while frame is not None and frame.node_tag != "framePane":
        frame = frame.parent_node
    store = frame.value.get_node("formStore") if frame is not None else None
    if store is None or store.attr.get("func") != "gramlot_form.formStoreMount":
        raise ValueError(f"Slot '{name}' requires a Form toolbar")
    if store.attr["storeType"] != "Collection" and name in ("navigation", "first", "prev", "next", "last"):
        raise ValueError(f"Slot '{name}' requires a collection Form")
    if store.attr["storeType"] == "Item" and store.attr["handler"] == "memory" and name in ("delete", "formcommands"):
        raise ValueError(f"Slot '{name}' requires a store with deletion")
    if name in ("navigation", "formcommands"):
        group = bar.menuline(group=True, node_label=name)
        members = ([cmd for cmd, _, _ in LINKED_FORM_NAVIGATION] if name == "navigation"
                   else ("delete", "add", "revert", "save"))
        page = bar.root_builder.page
        for member in members:
            if page is None:
                form_slot(group, member)
            else:
                getattr(page, f"slot_{member}")(group)
        return
    if name == "semaphore":
        if bar.root_builder.schema_tag("editingStatus") is None:
            raise ValueError("linkedForm semaphore requires the editingStatus collection")
        bar.menuline(group=True, node_label=name).editingStatus(childname="semaphore")
        return
    if name in LINKED_FORM_COMMANDS:
        spec = LINKED_FORM_COMMANDS[name]
        caption, disabled = spec["caption"], spec["disabled"]
        controller = dict(func=spec["func"])
        if name == "delete":
            controller["_ask"] = "Delete this record?"
    else:
        nav = next((item for item in LINKED_FORM_NAVIGATION if item[0] == name), None)
        if nav is None:
            raise ValueError(f"linkedForm toolbar: unknown entry '{name}'")
        _, caption, disabled = nav
        controller = dict(func="gramlot_form.formStoreNavigation", command=name)
    grouped = bar.node_tag == "menuline"
    group = bar if grouped else bar.menuline(group=True, node_label=name)
    group.button(icon=LINKED_FORM_ICONS[name], title=caption, aria_label=caption,
                 class_="button--quiet", node_label=name if grouped else "button",
                 **({} if disabled is None else {"disabled": disabled})).dataController(**controller)


def editor_toolbar(bar, editor, entries):
    """Compose the toolbar of an editor frame in ``bar``, a ``menu(presentation="bar")`` Source node.

    Translation of js/src/components/editor-toolbar.js. ``entries`` is the ordered toolbar: a group
    name, a command name or "-". A group is a segment of its own; consecutive command names form one
    segment; "-" ends a segment. One divider separates two segments. A submenu command shows one line
    for each choice."""
    namespace, commands, groups = editor["namespace"], editor["commands"], editor["groups"]
    submenus, choices = editor["submenus"], editor["choices"]
    segments = [[]]
    for entry in entries:
        if entry == "-":
            segments.append([])
        elif entry in groups:
            segments.extend([list(groups[entry]), []])
        elif entry in commands:
            segments[-1].append(entry)
        else:
            raise ValueError(f"{namespace} toolbar: unknown entry '{entry}'")
    filled = [segment for segment in segments if segment]
    if not filled:
        raise ValueError(f"{namespace} toolbar: no command")
    names = [name for segment in filled for name in segment]
    repeated = next((name for index, name in enumerate(names) if names.index(name) != index), None)
    if repeated is not None:
        raise ValueError(f"{namespace} toolbar: '{repeated}' is given twice")
    for index, segment in enumerate(filled):
        if index:
            bar.menuline("-", node_label=f"divider_{index}")
        for name in segment:
            if name not in submenus:
                bar.menuline(command=f"{namespace}:{name}", node_label=name)
                continue
            parameter, list_ = submenus[name]
            definition = commands[name]
            menu = bar.menuline(caption=definition["label"], icon=definition["icon"], node_label=name).menu()
            for key, (caption, icon) in choices[list_].items():
                menu.menuline(command=f"{namespace}:{name}", caption=caption, parameters={parameter: key},
                              node_label=key, **({} if icon is None else {"icon": icon}))


def html_editor_toolbar(bar, entries=HTML_EDITOR_TOOLBAR):
    """Compose the toolbar lines of ``entries`` (default: the standard toolbar) in ``bar``."""
    editor_toolbar(bar, HTML_EDITOR, entries)

# Translation of js/src/components/markdown-editor-commands.js (the reference): same constants, same names.
# Commands of the markdownEditor namespace, delivered by publication to the frame's markdownEditorCanvas.
MARKDOWN_EDITOR_COMMANDS = {
    "undo": {"label": "Undo", "publish": "undo", "icon": "undo"},
    "redo": {"label": "Redo", "publish": "redo", "icon": "redo"},
    "paragraph": {"label": "Paragraph", "publish": "paragraph", "icon": "paragraph", "tooltip": "Block format"},
    "bold": {"label": "Bold", "publish": "bold", "icon": "bold"},
    "italic": {"label": "Italic", "publish": "italic", "icon": "italic"},
    "code": {"label": "Code", "publish": "code", "icon": "code", "tooltip": "Inline code"},
    "ul": {"label": "Bulleted list", "publish": "ul", "icon": "list-bulleted"},
    "ol": {"label": "Numbered list", "publish": "ol", "icon": "list-numbered"},
    "outdent": {"label": "Decrease indent", "publish": "outdent", "icon": "outdent"},
    "indent": {"label": "Increase indent", "publish": "indent", "icon": "indent"},
    "link": {"label": "Link", "publish": "link", "icon": "link", "tooltip": "Insert or edit a link"},
    "image": {"label": "Image", "publish": "image", "icon": "image", "tooltip": "Insert an image"},
    "hr": {"label": "Horizontal line", "publish": "hr", "icon": "horizontal-rule"},
}
# Block formats of markdownEditor:paragraph, by tag parameter, in menu order.
MARKDOWN_EDITOR_BLOCKS = {"p": "Paragraph", "h1": "Heading 1", "h2": "Heading 2", "h3": "Heading 3",
                          "h4": "Heading 4", "h5": "Heading 5", "h6": "Heading 6", "blockquote": "Quote", "pre": "Code"}
# Toolbar groups of markdownEditor, by name, with their commands in order.
MARKDOWN_EDITOR_GROUPS = {"history": ("undo", "redo"), "block": ("paragraph",), "marks": ("bold", "italic", "code"),
                          "lists": ("ul", "ol", "outdent", "indent"), "insert": ("link", "image", "hr")}
# The standard toolbar: all the groups, in order.
MARKDOWN_EDITOR_TOOLBAR = ("history", "block", "marks", "lists", "insert")
# The markdownEditor description for editor_toolbar: submenus by command name, as (parameter, choices).
MARKDOWN_EDITOR = {"namespace": "markdownEditor", "commands": MARKDOWN_EDITOR_COMMANDS, "groups": MARKDOWN_EDITOR_GROUPS,
                   "submenus": {"paragraph": ("tag", "blocks")},
                   "choices": {"blocks": {key: (caption, None) for key, caption in MARKDOWN_EDITOR_BLOCKS.items()}}}


def markdown_editor_toolbar(bar, entries=MARKDOWN_EDITOR_TOOLBAR):
    """Compose the toolbar lines of ``entries`` (default: the standard toolbar) in ``bar``."""
    editor_toolbar(bar, MARKDOWN_EDITOR, entries)


def keyword_pattern_error(info, attrs):
    """An element with `_meta.keywordPattern` accepts only its declared attributes and matching keywords."""
    pattern = ((info.get("_meta") or {}).get("keywordPattern"))
    if not pattern:
        return None
    declared = info.get("declared_names", set())
    unknown = next((name for name in attrs if name not in declared and name not in FRAMEWORK_ATTRIBUTES
                    and not re.search(pattern, name)), None)
    return None if unknown is None else f"unknown attribute '{unknown}'"


def data_element_error(tag, attrs):
    """The P18 violation of a data-element's attributes, or None."""
    if tag in ("input", "textarea", "select", "webcomponent") and pointer_transform(attrs.get("value")):
        return "'value' does not accept pointer suffixes; use an ordinary value pointer"
    if tag == "html_iframe" and any(
            name in ("lazy", "onStarted", *FRAME_DATA_ATTRIBUTES) or name.startswith("src_") for name in attrs):
        return "plain HTML iframe: use iframe for Gramlot frame attributes"
    if tag == "html_button" and any(
            name in ("action", "ask", "_delay", "fire") or name.startswith("fire_") for name in attrs):
        return "plain HTML button: use button for action, ask, fire or _delay"
    if "ask" in attrs and tag not in ("button", "toggleButton", "dropDownButton", "menuline"):
        return "'ask' is supported on buttons"
    if "_ask" in attrs and tag not in ("dataController", "dataFormula", "dataRpc"):
        return "'_ask' requires a controller, formula or RPC"
    if tag in ("dataSetter", "dataRemote") and any(
            name.startswith(("subscribe_", "selfsubscribe_")) for name in attrs):
        return "topic subscriptions are supported on controllers, formulas, RPCs and rendered elements"
    path_name = DATA_PATH_ATTRIBUTES.get(tag)
    if path_name is not None and "?" in str(attrs.get(path_name, "")):
        return f"'{path_name}' does not accept '?attr': {attrs[path_name]!r}"
    inline_name = DATA_INLINE_ATTRIBUTES.get(tag)
    if inline_name is not None and attrs.get(inline_name) is not None and attrs.get("func") is not None:
        return f"'func' and '{inline_name}' cannot be declared on the same node"
    if inline_name is not None and attrs.get("_if") is not None and attrs.get("func") is not None:
        return "'_if' is inline and cannot be declared with 'func': write the condition in the method"
    return None


def _intl_parameters(info):
    """Names qualified through the declaration signature, including structural Grid nodes."""
    return {p["name"] for p in (info.get("attributes") or {}).get("parameters", ())
            if {"kind": "value", "value": "intl_str"} in (p.get("annotation") or {}).get("metadata", ())}


def _mark_literal(value, language):
    if (not isinstance(value, str) or not value.strip() or value.startswith(("^", "="))
            or _SOURCE_MARKER.search(value)):
        return value
    return f"{value}::[{language}]"


class GramlotBuilder(HtmlBuilder):
    """Describe browser Source: authoring is inert, the static render is ``GramlotHtmlRenderer``."""

    _name = "gramlot"
    _source_class = GramlotBuilderBag
    # The attributes of the symbolic resolution are node metadata, never rendered, as ``_anchor``.
    _meta_attrs = HtmlBuilder._meta_attrs | SYMBOLIC_ATTRIBUTES | FRAME_DATA_ATTRIBUTES
    # Builder applies it on the inherited HtmlBuilder grammar; its data-elements replace Builder's.
    _grammar_documents = ("../collections/binding.json", "../collections/webcomponent.json", "../collections/buttons.json")
    # The composed collection of the class grammar; a prepared builder class of GramlotServer sets it (JS ``_classCollection``).
    _class_collection = None

    def __init__(self, name=None, *, collections=(), auth=None, name_syntax=NAME_SYNTAX, page=None, sourceLanguage=None):
        if not isinstance(name_syntax, NameSyntax):
            raise TypeError(f"name_syntax must be a NameSyntax, not {name_syntax!r}")
        super().__init__(name)
        self._binding_runtime = None
        self._collection = None
        self._base_schema = None
        self._auth = auth
        self._source_language = sourceLanguage
        self._intl_strings: set[str] = set()
        self._page = page
        self._name_syntax = name_syntax
        for collection in collections:
            self.load_collection(collection)

    @classmethod
    def define_grammar(cls, document):
        """Compose a portable grammar collection over the grammar of this class (JS ``defineGrammar``)."""
        cls._class_schema, cls._schema_tag_names, cls._class_collection = compose_grammar(
            cls, cls._class_collection, document)

    def load_grammar(self, document):
        """Load a portable grammar collection on this instance, over the class grammar."""
        return load_grammar(self, document)

    def load_collection(self, document):
        """Add a builder_grammar collection to this builder instance."""
        self.load_grammar(document)
        return self

    @property
    def dialect_prefixes(self):
        """Tag prefixes of the parent dialects, from the ``_name`` of the classes above GramlotBuilder."""
        return tuple(f"{cls.__dict__['_name']}_" for cls in GramlotBuilder.__mro__[1:] if cls.__dict__.get("_name"))

    def schema_tag(self, name):
        """Resolve an authored element name, as the JS ``schemaTag``.

        A direct name gives its schema tag. A parent-dialect prefix reaches an
        element the node API shadows (``html_label``): the prefixed name is
        returned as written and ``element_call`` resolves it.
        The prefix ``gramlot_`` and the excluded declarations are errors.
        """
        lookup = name.lower()
        if lookup.startswith(f"{GramlotBuilder._name}_"):
            raise ValueError(f"{name}: the tag prefix '{GramlotBuilder._name}_' is not accepted; "
                             f"use the prefix '{self.dialect_prefixes[0]}'")
        if lookup in EXCLUDED_ELEMENTS:
            raise ValueError(f"{name}: excluded from Gramlot")
        tag = self._schema_tag_names.get(lookup)
        if tag is not None:
            return tag
        for prefix in self.dialect_prefixes:
            if lookup.startswith(prefix) and lookup[len(prefix):] in self._schema_tag_names:
                return lookup
        return None

    def _authored_tag(self, tag):
        """The schema tag of a ``schema_tag`` result; ``data`` is forbidden (P19)."""
        if tag == "data":
            raise ValueError(DATA_FORBIDDEN)
        if self._schema_tag_names.get(tag.lower()) == tag:
            return tag
        prefix = next(prefix for prefix in self.dialect_prefixes if tag.startswith(prefix))
        return self._schema_tag_names[tag[len(prefix):]]

    def element_call(self, target, tag):
        """The authored element call for a ``schema_tag`` result on a Source Bag or node."""
        def call(*args, **attrs):
            actual = self._authored_tag(tag)
            if isinstance(target, SourceBag):
                return self._bag_call(target, actual)(*args, **attrs)
            return self._command_on_node(target, actual, *args, **attrs)
        return call

    @container
    def languageSelector(self, parent, *, value=None, languages=None, **attrs):
        """A language menu, standalone or inside a toolbar or popup."""
        from ._languages import LANGUAGE_NAMES

        names = LANGUAGE_NAMES
        codes = list(names) if languages is None else [code.strip() for code in languages.split(",")]
        if len(set(codes)) != len(codes) or any(code not in names for code in codes):
            raise ValueError("languageSelector requires distinct supported languages")
        bar = parent if isinstance(parent, SourceBagNode) and parent.node_tag == "menu" else parent.menu(presentation="bar")
        path = "^_gramlot.language" if value is None else value
        line = bar.menuline(**{"icon": "globe", "caption": path, "aria_label": "Language",
                               "labelPosition": "beside", **attrs})
        if value is None:
            choices = line.menu()
            choices.dataController(func="gramlot.languageSelector.mount", _onBuilt=True)
            for code in codes:
                choices.menuline(caption=names[code], checked=path + ":={}=='" + code + "'",
                                 action="gramlot.languageSelector.choose", parameters={"code": code})
        else:
            line.menu(value=path, values=",".join(f"{code}:{names[code]}" for code in codes))
        return line

    @container
    def htmlEditor(self, parent, *, toolbar=True, **attrs):
        """A framePane with the htmlEditorCanvas in its center and the htmlEditor toolbar in top.bar. ``toolbar`` is True
        (the standard toolbar), False (no toolbar) or the list of toolbar entries: group names, command names and "-"."""
        return self._editor_frame(parent, "htmlEditor", "htmlEditorCanvas", self._editor_toolbar_option("htmlEditor", toolbar, html_editor_toolbar), attrs)

    @container
    def markdownEditor(self, parent, *, toolbar=True, split=False, **attrs):
        """A framePane with the markdownEditorCanvas in its center and the markdownEditor toolbar in top.bar. ``toolbar`` is True
        (the standard toolbar), False (no toolbar) or the list of toolbar entries: group names, command names and "-".
        ``split`` True puts a Markdown codeMirror (node ``canvas``) at the left and a markdownPreview (node ``preview``) of
        the same value at the right, with a splitter between them. A split frame has no toolbar; ``preview_`` routes an
        attribute to the preview (GC-225 #353). Translation of the JavaScript markdownEditor (the reference)."""
        if type(split) is not bool:
            raise ValueError("markdownEditor split requires a boolean")
        preview_attrs = object_extract(attrs, "preview_*")
        if not split:
            if preview_attrs:
                raise ValueError("preview_* options require split")
            return self._editor_frame(parent, "markdownEditor", "markdownEditorCanvas", self._editor_toolbar_option("markdownEditor", toolbar, markdown_editor_toolbar), attrs)
        if isinstance(toolbar, list):
            raise ValueError("markdownEditor split has no toolbar")
        self._editor_toolbar_option("markdownEditor", toolbar, markdown_editor_toolbar)
        for tag in ("framePane", "borderContainer", "codeMirror", "markdownPreview"):
            if self.schema_tag(tag) is None:
                raise ValueError(f"markdownEditor requires the {tag} collection")
        for name in ("value", "node_label"):
            if name in preview_attrs:
                raise ValueError(f"markdownEditor: 'preview_{name}' is composed by markdownEditor")
        frame_attrs, routed = self._frame_route(attrs, owner="markdownEditor", tag="codeMirror", prefix="canvas_",
                                                composed=EDITOR_FRAME_COMPOSED | {"language"})
        if "value" not in routed:
            raise ValueError("markdownEditor split requires value")
        canvas_attrs = {**routed, "language": "markdown", "node_label": "canvas", "frameTarget": True, "height": "100%",
                        "box_height": "100%"}
        preview_node_attrs = {**preview_attrs, "value": routed["value"], "node_label": "preview", "height": "100%"}
        self._validate_call_args(self._get_schema_info("codeMirror"), None, canvas_attrs, "codeMirror")
        self._validate_call_args(self._get_schema_info("markdownPreview"), None, preview_node_attrs, "markdownPreview")
        frame = parent.framePane(**{"height": "400px", **frame_attrs})
        panes = frame.center.borderContainer(height="100%")
        panes.contentPane(region="left", splitter=True, width="50%", min_width=0).codeMirror(**canvas_attrs)
        panes.contentPane(region="center", min_width=0).markdownPreview(**preview_node_attrs)
        return frame

    def _editor_toolbar_option(self, owner, toolbar, compose):
        """The toolbar composer of an editor frame for its ``toolbar`` option, or None for no toolbar."""
        if toolbar is True:
            return compose
        if toolbar is False:
            return None
        if isinstance(toolbar, list):
            return lambda bar: compose(bar, toolbar)
        raise ValueError(f"{owner} toolbar requires a boolean or a list")

    def _editor_frame(self, parent, owner, canvas_tag, toolbar, attrs):
        """Compose an editor frame: a framePane, the canvas as frame target in its center (node ``canvas``) and
        the standard toolbar in top.bar. Canvas parameters go to the canvas; ``canvas_``/``frame_`` force any attribute."""
        for tag in ("framePane", canvas_tag):
            if self.schema_tag(tag) is None:
                raise ValueError(f"{owner} requires the {tag} collection")
        frame_attrs, routed = self._frame_route(attrs, owner=owner, tag=canvas_tag, prefix="canvas_",
                                                composed=EDITOR_FRAME_COMPOSED)
        canvas_attrs = {**routed, "node_label": "canvas", "frameTarget": True, "height": "100%", "box_height": "100%"}
        self._validate_call_args(self._get_schema_info(canvas_tag), None, canvas_attrs, canvas_tag)
        frame = parent.framePane(**{"height": "400px", **frame_attrs})
        getattr(frame.center, canvas_tag)(**canvas_attrs)
        if toolbar is not None:
            toolbar(frame.top.menu(presentation="bar", node_label="bar", aria_label="Editor toolbar", labelPosition="tooltip"))
        return frame

    @container
    def frameGrid(self, parent, *, storepath, rowMode, structpath=None, searchOn=False, searchHelp=False, chart=False,
                  export=False, printRows=False, advancedTools=False, addrow=False, addrow_defaults=None, addrow_label=None,
                  duprow=False, delrow=False, delrow_label=None, gridsemaphore=False, table=None, groupable=False, configurable=False, configuratorPalette=False, toolbar=None, **attrs):
        """Compose a real framePane with one central, command-target grid."""
        for tag in ("framePane", "grid"):
            if self.schema_tag(tag) is None:
                raise ValueError(f"frameGrid requires the {tag} collection")
        if toolbar is not None:
            if not isinstance(toolbar, str):
                raise TypeError("frameGrid toolbar requires a comma-separated list")
            slots = [entry.strip() for entry in toolbar.split(",") if entry.strip()]
            names = [name for name in slots if name not in ("*", "|") and not name.isdigit()]
            if len(names) != len(set(names)):
                raise ValueError("Duplicate frameGrid toolbar slot")
            if "delrow" in names and delrow == "row":
                raise ValueError("Choose toolbar delrow or row deletion")
            if "searchOn" in names and searchOn is False:
                searchOn = True
            if "chart" in names and chart is False:
                chart = True
            if "export" in names and export is False:
                export = True
            if "addrow" in names and addrow is False:
                addrow = True
            if "gridsemaphore" in names and gridsemaphore is False:
                gridsemaphore = True
            if "printRows" in names and printRows is False:
                printRows = True
        picker = attrs.pop("picker", None)
        options = object_extract(attrs, "picker_*")
        if picker is not None:
            if not isinstance(picker, str) or not picker.strip() or not all(
                isinstance(options.get(k), str) and options[k].strip() for k in ("storepath", "identifier", "columns")
            ):
                raise ValueError("picker requires a target, storepath, identifier and columns")
            if set(options) - {"storepath", "identifier", "columns", "searchOn", "filter", "defaults", "mapping", "nodup"}:
                raise ValueError("Unknown picker option")
            if type(options.get("nodup", True)) is not bool:
                raise ValueError("picker_nodup requires a boolean")
            if toolbar is not None and "picker" not in slots:
                raise ValueError("Include picker in the toolbar")
        elif options or (toolbar is not None and "picker" in slots):
            raise ValueError("picker options and slot require picker")
        chart_options = object_extract(attrs, "chart_*")
        attrs, routed = self._frame_grid_route(attrs)
        given = {"storepath", "rowMode"} | ({"structpath"} if structpath is not None else set())
        twice = next((name for name in routed if name in given), None)
        if twice is not None:
            raise ValueError(f"frameGrid: '{twice}' is given twice")
        if chart is not False:
            if chart is not True and (not isinstance(chart, str) or not chart):
                raise ValueError("chart requires a boolean or chart type")
            if not attrs.get("datapath"):
                raise ValueError("A chart frameGrid requires its own datapath")
            if self.schema_tag("chartPane") is None:
                raise ValueError("frameGrid requires the chartPane collection")
            if isinstance(chart, str):
                chart_options["chartType"] = chart
        elif chart_options:
            raise ValueError("chart_* options require chart")
        export_formats = self._frame_grid_export_formats(export)
        for name, value in (("printRows", printRows), ("advancedTools", advancedTools),
                            ("addrow", addrow), ("duprow", duprow), ("gridsemaphore", gridsemaphore),
                            ("groupable", groupable), ("configurable", configurable), ("configuratorPalette", configuratorPalette)):
            if type(value) is not bool:
                raise ValueError(f"frameGrid {name} requires a boolean")
        if type(delrow) is not bool and delrow != "row":
            raise ValueError("frameGrid delrow requires a boolean or row")
        if addrow_defaults is not None:
            if not addrow:
                raise ValueError("addrow_defaults requires addrow")
            _validate_row_defaults(addrow_defaults)
        if gridsemaphore:
            if not attrs.get("datapath"):
                raise ValueError("A gridsemaphore frameGrid requires its own datapath")
            if self.schema_tag("editingStatus") is None:
                raise ValueError("frameGrid requires the editingStatus collection")
            attrs["form"] = True
        # Legacy frameGrid default: the current row identity at .selectedId of the frame's own datapath.
        selected = {"selectedId": "^.selectedId"} if attrs.get("datapath") else {}
        grid_attrs = {**dict(storepath=storepath, rowMode=rowMode, node_label="grid",
                             frameTarget=True, height="100%", width="100%"), **selected, **routed}
        if delrow == "row":
            grid_attrs["delrow"] = "row"
            if delrow_label is not None:
                grid_attrs["delrow_label"] = delrow_label
        if chart is not False:
            grid_attrs["nodeId"] = uuid4().hex
        if structpath is not None:
            grid_attrs["structpath"] = structpath
        catalog = table is not None and (configurable if toolbar is None else "configurable" in slots)
        if groupable and (not isinstance(table, str) or not table.strip() or not attrs.get("datapath")):
            raise ValueError("A groupable frameGrid requires table and datapath")
        if catalog or groupable:
            if not isinstance(table, str) or not table.strip():
                raise ValueError("frameGrid requires a table name")
            tag = "columns_" + (uuid4().hex if catalog else attrs["datapath"])
            grid_attrs.update(draggable=True, dragTags=tag, effectAllowed="copyMove", onDrag="gridFields.header")
        if catalog:
            grid_attrs.update(
                              onDrag="gridFields.header", onDragEnd="gridFields.end",
                              dropTarget=True, dropTypes="nodeattr", dropTags=tag,
                              dropEffect="copy", onDrop="gridFields.place")
        if picker is not None:
            if "onDrop" in grid_attrs:
                raise ValueError("picker requires the grid drop target")
            grid_attrs.update(dropTarget=True, dropTypes="picker", dropTags="picker_" + uuid4().hex,
                              dropEffect="copy", onDrop="gridPicker.drop")
        self._validate_call_args(self._get_schema_info("grid"), None, grid_attrs, "grid")
        if searchOn is not False:
            self._validate_call_args(self._get_schema_info("searchBox"), None, dict(searchOn=searchOn, searchHelp=searchHelp), "searchBox")
        frame = parent.framePane(**attrs)
        frame.center.grid(**grid_attrs)
        bar = frame.top.menu(presentation="bar", node_label="bar", aria_label="Grid toolbar",
                             **{"class": "gramlot-grid-toolbar"})
        if groupable:
            bar.menuline(node_label="groupable", icon="panel-left", caption="Grouped view",
                         labelPosition="tooltip", checked="^._groups.open",
                         action="this.SET('._groups.open', !this.GET('._groups.open'))")
            frame.left.set_attr(dict(width="min(590px, 48vw)", splitter=True, hidden="^._groups.open:=!{}"))
            pane = frame.left.div(datapath="._groups", height="100%", min_height=0)
            cells = Bag()
            cells.set_item("dimension", None, tag="cell", field="dimension", name="Group", width="70%")
            cells.set_item("nrows", None, tag="cell", field="nrows", name="Count", dtype="L", width="30%")
            pane.dataSetter(".structure", Bag(dict(view_0=Bag(dict(rows_0=cells)), info=Bag(dict(columnsets=Bag())))))
            pane.dataSetter(".rows", Bag())
            pane.dataBinder(".structure", "selection_group_structure")
            pane.dataBinder(".rows_meta", "selection_group_metadata")
            pane.dataBinder(".rows", "selection_groups")
            grouped = pane.frameGrid(storepath=".rows", structpath=".structure", rowMode="attributes",
                                     height="100%", width="100%", configuratorPalette=True)
            pane.dataBinder(".state", "selection_group_state")
            pane.dataBinder(".error", "selection_group_error")
            pane.dataController("if(reason) gramlot.toast('Grouped view: check fields and aggregation.')", reason="^.error")
            pane.dataBinder(".window", "selection_group_window")
            grouped.toolbar.menuline(caption='Flat', action='gridFields.flat', checked='^.state.tree:=!{}')
            grouped.toolbar.menuline(caption='Hierarchical', action='gridFields.tree', checked='^.state.tree')
            grouped.toolbar.menuline(caption='Count', action='gridFields.counter', checked='^.state.counter')
            grouped.toolbar.value.move(0, len(grouped.toolbar.value)-1)
            grouped.grid.set_attr(dict(dropTags=tag, selectedPkeys='^.keys', selectionMode='multi', windowInfo='^.window', viewport='^.viewport', dropTarget=True, dropTypes='groupfield', dropEffect='copy', onDrop='gridFields.group', selfsubscribe_onToggleBranch="if(p_0.opened) gramlot.publish({topic:'selection_branch',server:true},{path:p_0.path})"))
            pane.dataController("if(active) gramlot.publish({topic:'selection_branch',server:true},{keys:opened && keys || []})", keys='^.keys', opened='^.open', active='^.rows_meta', _delay=100)
            pane.dataController("if(v && win) gramlot.publish({topic:'selection_branch',server:true},{start:v.start,count:v.count,revision:win.getItem('revision')})", v='^.viewport', win='=.window', _delay=35)
            pane.dataController(func="gridFields.reorder", cells='^.structure.view_0.rows_0', state='=.state', _delay=80)
        if toolbar is None:
            slots = [key for key, enabled in (
                ("searchOn", searchOn is not False), ("picker", picker is not None), ("addrow", addrow), ("duprow", duprow),
                ("delrow", delrow is True), ("export", export_formats), ("printRows", printRows),
                ("advancedTools", advancedTools), ("gridsemaphore", gridsemaphore),
                ("configurable", configurable), ("configuratorPalette", configuratorPalette), ("chart", chart)
            ) if enabled]
        parameters = {
            "picker": dict(picker=dict(target=picker, **options)),
            "searchOn": dict(searchOn=searchOn, searchHelp=searchHelp),
            "addrow": {k: v for k, v in (("defaults", addrow_defaults), ("label", addrow_label)) if v is not None},
            "delrow": {} if delrow_label is None else dict(label=delrow_label),
            "export": dict(formats=export_formats),
            "advancedTools": dict(formats=export_formats, printRows=printRows),
        }
        if slots:
            _menu_slots(bar, ",".join(slots), parameters, standalone=grid_slot)
        if catalog:
            bar.value.get_node("configurable").set_attr(dict(icon="panel-right", checked="^._fieldsTree.open"))
            self._fields_tree(frame.right, table, tag)
        if chart is not False:
            window = frame.center.floatingPane(title="Chart", open="^._chart.open", width="820px", height="560px",
                                        movable=True, resizable=True, maximizable=True, node_label="chartWindow")
            window.frame.center.chartPane(storepath=storepath, rowMode=rowMode, gridId=grid_attrs["nodeId"],
                                          configpath="._chart", configDefaults=Bag(chart_options), height="100%")
        return frame

    def _fields_tree(self, right, table, tag):
        right.set_attr(dict(width="248px", splitter=True, hidden="^._fieldsTree.open:=!{}"))
        pane = right.div(datapath="._fieldsTree", display="flex", height="100%", flex_direction="column",
                         padding="6px", gap="4px", box_sizing="border-box")
        pane.dataSetter(".open", False)
        pane.dataSetter(".hideTrash", True)
        pane.dataSetter(".model.search", "")
        bar = pane.menu(presentation="bar")
        pane.dataSetter(".viewName", "Base view::[en]" if self._source_language else "Base view")
        bar.menuline(group=True).span("^.viewName", font_size="12px", font_weight=500)
        bar.spacer(flex=1)
        _grid_view_menu(bar)
        pane.textbox(value="^.model.search", live=True, variant="search", placeholder="Search fields", aria_label="Search fields", font_size="12px")
        area = pane.div(position="relative", flex=1, min_height=0, display="flex", flex_direction="column")
        self.page.fieldsTree(area, table=table, datapath=".model", tree_attributes={
            "draggable": True, "dragTags": tag, "effectAllowed": "copy", "onDrag": "gridFields.field",
            "class": "gramlot-fields-tree", "flex": 1, "min_height": 0, "overflow": "auto",
            "searchText": "^.search", "searchEager": False})
        trash = area.div(hidden="^.hideTrash", position="absolute", left="0", right="0", top="0", bottom="0",
                         z_index=2, display="flex", align_items="center", justify_content="center",
                         background="color-mix(in srgb, var(--gramlot-surface, Canvas) 76%, transparent)",
                         dropTarget=True, dropTypes="gridcolumn", dropTags=tag, dropEffect="move",
                         onDrop="gridFields.remove", aria_label="Remove column", **{"class": "gramlot-fields-trash"})
        trash.div(width="54px", pointer_events="none").menu(presentation="bar", icon_size=44).menuline(
            caption="Remove column", icon="delete", labelPosition="tooltip", showTooltip=False)

    @staticmethod
    def _frame_grid_export_formats(export):
        """``export``: True for every format, False for none, or a comma-separated list such as ``"csv,json"``."""
        if type(export) is bool:
            return list(EXPORT_FORMATS) if export else []
        if type(export) is not str or not export.strip():
            raise ValueError("frameGrid export requires a boolean or a list of formats")
        formats = [item.strip() for item in export.split(",")]
        unknown = next((item for item in formats if item not in EXPORT_FORMATS), None)
        if unknown is not None:
            raise ValueError(f"frameGrid export format '{unknown}' is not one of {', '.join(EXPORT_FORMATS)}")
        return formats

    @container
    def formStore(self, parent, *, handler, storeType, parentStore=None, locationpath=None, identifier="_pkey",
                  newPath=None, table=None, startKey=None, loadMethod=None, saveMethod=None, deleteMethod=None):
        """Legacy formStore: the store of the form root ``parent`` (PORT-0031). It composes one dataController that
        mounts the FormStoreLogic store at build; the record pane (childname ``record``, form=True) holds the record."""
        if handler not in FORM_STORE_HANDLERS:
            raise ValueError(f"formStore handler must be one of {', '.join(FORM_STORE_HANDLERS)}")
        methods = (loadMethod, saveMethod, deleteMethod)
        if handler == "rpc":
            if storeType != "Collection" or table is not None:
                raise ValueError("An rpc store requires a Collection without table")
            if not all(isinstance(m, str) and re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", m) for m in methods):
                raise ValueError("An rpc store requires loadMethod, saveMethod and deleteMethod")
        elif any(m is not None for m in methods):
            raise ValueError("RPC methods require an rpc store")
        if handler == "record" and (not isinstance(table, str) or not table):
            raise ValueError("A record store requires table")
        if storeType not in FORM_STORE_TYPES:
            raise ValueError(f"formStore storeType must be one of {', '.join(FORM_STORE_TYPES)}")
        if storeType == "Collection" and not parentStore:
            raise ValueError("A Collection formStore requires parentStore")
        if storeType == "Item" and handler == "memory" and not locationpath:
            raise ValueError("An Item memory formStore requires locationpath")
        options = {name: value for name, value in dict(handler=handler, storeType=storeType, parentStore=parentStore,
                                                       locationpath=locationpath, identifier=identifier,
                                                       newPath=newPath, table=table, startKey=startKey,
                                                       loadMethod=loadMethod, saveMethod=saveMethod,
                                                       deleteMethod=deleteMethod).items() if value is not None}
        return parent.dataController(func="gramlot_form.formStoreMount", _onBuilt=True, node_label="formStore",
                                     insertedMessage="Record created", savedMessage="Changes saved",
                                     deletedMessage="Record deleted", **options)

    @container
    def fsStore(self, parent, *, folders, include="*.xml", columns=None, childname="store", **attrs):
        """Legacy fsStore on a grid: the rows come from the host method ``getFileSystemSelection``, written at the grid
        storepath. The grid must use rowMode attributes. Firing ``.reload`` of the grid lists the folders again."""
        if parent.node_tag != "grid":
            raise ValueError("fsStore requires a grid")
        if parent.attr.get("rowMode") != "attributes":
            raise ValueError("fsStore requires a grid with rowMode attributes")
        if not isinstance(folders, str) or not folders:
            raise ValueError("fsStore requires folders")
        parent.parent_node.dataSetter(destination_path=parent.attr["storepath"], value=Bag())
        return parent.parent_node.dataRpc("getFileSystemSelection", result_path=parent.attr["storepath"], node_label=childname,
                              folders=folders, include=include, **({} if columns is None else {"columns": columns}),
                              reload="^.reload", **attrs)

    @container
    def frameForm(self, parent, *, frameCode, datapath, store, table=None, store_startKey=None, store_locationpath=".data",
                  toolbar="*,locker,discard,save,semaphore", **attrs):
        """Standalone memory or single-record Form."""
        if not frameCode or not datapath or store not in ("memory", "record"):
            raise ValueError("frameForm requires frameCode, datapath and a memory or record store")
        form = parent.framePane(datapath=datapath, nodeId=f"{frameCode}_form", **attrs)
        self._prepare_form(form)
        self.formStore(form, handler=store, storeType="Item", table=table, startKey=store_startKey,
                       locationpath=store_locationpath if store == "memory" else None)
        self._linked_form_toolbar(form, toolbar)
        return form

    def _prepare_form(self, form):
        form.dataSetter(".record", Bag())
        form.dataSetter(".controller", Bag(dict(open=False, disabled=True, locked=False, lockIcon="unlock")))
        form.dataSetter(".pkey", None)
        form.center.div(inert="^.controller.disabled").div(form=True, datapath=".record", childname="record")

    @container
    def linkedForm(self, parent, *, frameCode, datapath, store, table=None, attachTo=None, formRoot=None, loadEvent="onRowDblClick",
                   handlerType="dialog", childname=None, toolbar=LINKED_FORM_TOOLBAR, identifier="_pkey",
                   newPath=None, loadMethod=None, saveMethod=None, deleteMethod=None, **attrs):
        """Legacy linkedForm on a grid, in a dialog, palette or formRoot panel (PORT-0031). The form root is the frame (nodeId
        ``<frameCode>_form``, Data at ``datapath``); ``store`` is the handler of its Collection store over the grid.
        A double click on a row opens it. Returns the form frame; ``form.record`` is the record pane."""
        if parent.node_tag != "grid":
            raise ValueError("linkedForm requires a grid")
        if not isinstance(frameCode, str) or not frameCode:
            raise ValueError("linkedForm requires frameCode")
        if not isinstance(datapath, str) or not datapath:
            raise ValueError("linkedForm requires datapath")
        if handlerType not in ("dialog", "palette"):
            raise ValueError("linkedForm supports handlerType dialog or palette")
        if loadEvent not in ("onRowDblClick", "onSelected"):
            raise ValueError("Invalid linkedForm loadEvent")
        selected = loadEvent == "onSelected"
        event = "selfsubscribe_onSelectedRow" if selected else "connect_ondblclick"
        if parent.attr.get(event) is not None:
            raise ValueError(f"linkedForm requires a grid without {event}")
        if formRoot is not None and (handlerType == "palette" or attachTo is not None or attrs):
            raise ValueError("formRoot excludes dialog options")
        window_attrs = object_extract(attrs, f"{handlerType}_*")
        if attrs:
            raise ValueError(f"linkedForm: unknown attribute '{next(iter(attrs))}'")
        for key in ("beforeClose", "datapath", "open"):
            if key in window_attrs:
                raise ValueError(f"linkedForm owns {handlerType}_{key}")
        form_id = f"{frameCode}_form"
        grid_id = parent.attr.get("nodeId")
        if grid_id is None:
            grid_id = f"{form_id}_grid"
            parent.set_attr(dict(nodeId=grid_id))
        parent.set_attr({event: "gramlot_form.formStoreSelected" if selected else "gramlot_form.formStoreEditRow"})
        if formRoot is not None:
            form = formRoot.framePane(datapath=datapath)
        else:
            target = attachTo if attachTo is not None else parent.parent_node
            window = target.floatingPane if handlerType == "palette" else target.dialog
            form = window(**window_attrs, datapath=datapath, open="^.controller.open",
                          beforeClose="gramlot_form.formStoreBeforeClose").frame
        form.set_attr(dict(nodeId=form_id, **({} if childname is None else {"childname": childname})))
        self._prepare_form(form)
        self.formStore(form, handler=store, storeType="Collection", parentStore=grid_id, identifier=identifier,
                       newPath=newPath, table=table, loadMethod=loadMethod, saveMethod=saveMethod,
                       deleteMethod=deleteMethod)
        self._linked_form_toolbar(form, toolbar)
        return form

    def _linked_form_toolbar(self, form, toolbar):
        """The linkedForm toolbar shares the editing session of the record pane."""
        if not isinstance(toolbar, str):
            raise ValueError("linkedForm toolbar requires a comma-separated list")
        entries = [entry.strip() for entry in toolbar.split(",") if entry.strip()]
        if not entries:
            return
        bar = form.top.menu(presentation="bar", node_label="bar", aria_label="Form toolbar")
        _menu_slots(bar, ",".join(entries), {}, standalone=form_slot)

    def _frame_grid_route(self, attrs):
        """Split frameGrid keywords: unprefixed grid parameters go to the grid, ``grid_``/``frame_`` force any attribute."""
        return self._frame_route(attrs, owner="frameGrid", tag="grid", prefix="grid_", composed=FRAME_GRID_COMPOSED,
                                 parameters=FRAME_GRID_PARAMETERS)

    def _frame_route(self, attrs, *, owner, tag, prefix, composed, parameters=frozenset()):
        """Split the keywords of a frame composite between the frame and its central ``tag``. Unprefixed
        parameters of ``tag`` go to it; ``prefix`` and ``frame_`` force any attribute. ``composed`` names
        are set by the composite; ``parameters`` are its own keywords."""
        declared = lambda name: set(self._get_schema_info(name).get("declared_names", set()))
        source = FRAMEWORK_ATTRIBUTES | META_ATTRIBUTES
        # A name the frame also accepts stays on the frame unless forced with the prefix.
        routed_names = declared(tag) - declared("framePane") - source - composed - parameters
        # A declared parameter family (grid selected_<field>); most elements declare none.
        pattern = (self._get_schema_info(tag).get("_meta") or {}).get("parameterPattern")
        excluded = declared("framePane") | source
        frame, child = {}, {}
        for key, value in attrs.items():
            if key.startswith(prefix):
                name, target = key[len(prefix):], child
                if name in composed:
                    raise ValueError(f"{owner}: '{key}' is composed by {owner}")
            elif key.startswith("frame_"):
                name, target = key[len("frame_"):], frame
            else:
                by_pattern = pattern is not None and re.search(pattern, key) is not None and key not in excluded
                name, target = key, child if key in routed_names or by_pattern else frame
            if name in target:
                raise ValueError(f"{owner}: '{name}' is given twice")
            target[name] = value
        return frame, child

    @property
    def renderer_html(self):
        """The string renderer of the Gramlot Source (static render; authoring stays inert)."""
        from ..renderer import GramlotHtmlRenderer

        return GramlotHtmlRenderer(builder=self)

    @property
    def page(self):
        """The Page building this Source, or None outside a page build."""
        return self._page

    @property
    def auth(self):
        """The ``auth`` evaluator, ``rule -> None | "not_authenticated" | "not_authorized"``,
        or None: without it every element is serialised."""
        return self._auth

    @property
    def name_syntax(self):
        """The ``NameSyntax`` of the method names of ``remote``: the one of the server that built this
        builder (``GramlotServer.name_syntax``), the core default ``NAME_SYNTAX`` otherwise."""
        return self._name_syntax

    def wire_source(self, localizer=None):
        """Serialization-only Source with a request-local iterator for both TYTX formats."""
        wire = GramlotBuilderBag()
        wire._node_flattener = partial(self.source._prepare_nodes, self.auth, localizer)
        return wire

    def to_tytx(self, localizer=None):
        """The Source of ``wire_source`` encoded as TYTX text, as the JS ``toTytx``.

        It embeds a Source for ``startSource``. The servers do not send this text:
        an RPC answer carries ``wire_source`` as a ``.tytxl`` block."""
        return to_tytx(self.wire_source(localizer))

    @property
    def root(self):
        """The actual document SourceBag used by page authoring."""
        return self.source

    def create(self):
        """Run authoring hooks only; browser declarations remain inert."""
        self.setup(self.data)
        self.main(self.root)

    def compute_logic(self, nodes):
        """The browser owns declarative logic execution."""

    def _start_reactivity(self, logic):
        """Activate this builder's server recipe explicitly, only for PageStore."""
        from .binding_runtime import BindingRuntime
        if self._binding_runtime is not None:
            raise RuntimeError("The server recipe is already active")
        runtime = self._binding_runtime = BindingRuntime(self, logic)
        try:
            runtime.start()
        except BaseException:
            self._stop_reactivity()
            raise

    def _stop_reactivity(self):
        """Release a PageStore recipe; ordinary browser Source has no runtime."""
        runtime = self._binding_runtime
        if runtime is not None:
            runtime.close()
            self._binding_runtime = None

    def _promote_child_content(self, node, value):
        """Preserve HTML mixed text when a node gains structural children.

        The promoted ``_text`` keeps its type (a boolean stays a boolean through TYTX);
        the browser renderer converts it to text once, as the JS ``promoteNodeValue``.
        """
        if value is not None:
            return {"_text": value}
        return None

    def _validate_call_args(self, info, node_value, attr, node_tag=""):
        """Enforce required parameters declared by Gramlot's loaded grammar and the excluded attributes."""
        component = (info.get("_meta", {}) or {}).get("gramlot_component")
        if component:
            if pointer_transform(attr.get("value")):
                raise ValueError("'value' does not accept pointer suffixes")
            variant = attr.get("variant")
            if (component.get("variants") and variant is not None
                    and not (isinstance(variant, str) and len(variant) > 1 and variant.startswith(("^", "=")))
                    and variant not in component["parameters"]["variant"]["enum"]):
                raise ValueError(f"Unknown component variant: {variant}")
        if node_tag == "webcomponent":
            webcomponent_code(attr)
        excluded = next((name for name in attr if name in EXCLUDED_ATTRIBUTES
                         or name.startswith(EXCLUDED_ATTRIBUTE_PREFIXES)), None)
        if excluded is not None:
            raise ValueError(f"{node_tag}: attribute '{excluded}' is excluded from Gramlot")
        error = data_element_error(node_tag, attr) or keyword_pattern_error(info, attr)
        if error is not None:
            raise ValueError(f"{node_tag}: {error}")
        supplied = set(attr)
        if node_value is not None:
            supplied.add("node_value")
        missing = info.get("loaded_required_names", set()) - supplied
        if missing:
            raise ValueError(f"{node_tag}: missing required attributes {sorted(missing)}")
        return super()._validate_call_args(info, node_value, attr, node_tag)

    def _validate_children_tags(self, node_tag, sub_tags_compiled, children_tags):
        """The plain HTML declarations occupy their native slots in content models."""
        native = {"html_button": "button", "html_colgroup": "colgroup", "html_dialog": "dialog", "html_iframe": "iframe"}
        try:
            return super()._validate_children_tags(node_tag, sub_tags_compiled,
                                                  [native.get(tag, tag) for tag in children_tags])
        except ValueError as error:
            if node_tag not in native.values():
                raise
            raise ValueError(f"{error}; for the HTML element use `html_{node_tag}`") from error

    def custom_require_sub_tag_validation(self, node):
        """Custom elements are outside the native HTML child catalogue, as components are."""
        return node.node_tag == "button" or (node.node_tag != "webcomponent" and not node._get_meta("gramlot_component"))

    def set_child(self, build_where, node_tag, node_value=None, node_label=None, node_position=None, **attr):
        """Mark qualified literals with the authoring package's sourceLanguage."""
        if self._source_language:
            info = self._get_schema_info(node_tag)
            component = (info.get("_meta") or {}).get("gramlot_component", {})
            parent = build_where.parent_node
            owner = parent._get_meta("gramlot_component") if parent is not None else None
            child_params = (owner or {}).get("childParameters", {})
            params = component.get("parameters", {})
            annotated = _intl_parameters(info)
            if component.get("_text", {}).get("qualification") == "intl_str":
                node_value = _mark_literal(node_value, self._source_language)
            for name, value in attr.items():
                key = "aria-label" if name == "aria_label" else name
                spec = component.get(key) if key in ("aria-label", "_text") else params.get(key)
                if (key in annotated or (spec or {}).get("qualification") == "intl_str"
                        or child_params.get(key, {}).get("qualification") == "intl_str"):
                    attr[name] = _mark_literal(value, self._source_language)
        child = super().set_child(build_where, node_tag, node_value, node_label, node_position, **attr)
        # Collect once per insertion, including branches later excluded by auth.
        for text in chain((node_value,), attr.values()):
            if (isinstance(text, str) and text.endswith("]") and not text.startswith(("^", "="))
                    and _SOURCE_MARKER.search(text)):
                self._intl_strings.add(text)
        return child

    def _add_element(self, build_where, node_value=None, node_label=None, node_tag="", **attr):
        """Builder's element insertion; a dict ``value`` of ``dataSetter`` becomes ``Bag(value)`` (P25)."""
        if node_tag == "menu":
            slots = attr.pop("slots", None)
            slot_parameters = None if slots is None else _menu_slot_parameters(slots, attr)
        if node_tag == "menu" and node_value is None:
            node_value = GramlotBuilderBag(builder=self)
        if node_tag == "menuline" and node_value is not None and node_value != "-":
            if "command" in attr:
                raise ValueError("menuline command must be declared once")
            attr["command"] = node_value
            node_value = None
        if node_tag == "dataSetter" and isinstance(attr.get("value"), dict):
            attr["value"] = Bag(attr["value"])
        child = super()._add_element(build_where, node_value, node_label, node_tag, **attr)
        if node_tag == "menu" and slots is not None:
            _menu_slots(child, slots, slot_parameters)
        return child

    def _command_on_node(self, node, child_tag, *args, **attrs):
        """Keep a scalar parent intact if insertion fails; retain mixed text."""
        original_value = node.value
        original_attrs = dict(node.attr)
        try:
            child = super()._command_on_node(node, child_tag, *args, **attrs)
        except Exception:
            node.value = original_value
            node.attr.clear()
            node.attr.update(original_attrs)
            raise
        if original_value is not None and not isinstance(original_value, SourceBag):
            node.attr.setdefault("_text", original_value)
        return child

    def reference(self, node):
        """Create a transportable reference to an existing Source node.

        A Source node given as an attribute value becomes this descriptor when the Source
        is rendered or serialized (``GramlotBuilderBagNode.reference_attributes``).
        The browser gets the DOM element with ``gramlot.dom.getDomNode(node)``.
        """
        if not isinstance(node, SourceBagNode):
            raise ValueError("References require an element")
        ref = node.attr.get("__ref")
        if ref is None:
            ref = uuid4().hex
            node.set_attr({"__ref": ref})
        return {"$gramlotRef": ref, "kind": "node"}
