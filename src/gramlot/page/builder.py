"""Python authoring for the Gramlot Source dialect."""

import re
from uuid import uuid4

from genro_bag import Bag
from genro_builders.builder import SourceBag, SourceBagNode, container
from genro_builders.contrib.html import HtmlBuilder
from genro_tytx import to_tytx

from ..renderer import GramlotHtmlRenderer
from ..object_extract import object_extract
from ..webcomponent import webcomponent_code
from ._grammar_load import compose_grammar, load_grammar
from genro_builders.builder.pointers import pointer_transform

# Loading the Gramlot Source classes adds GramlotBuilderBag to the TYTX subtype
# dictionary of X, so every GramlotBuilder user can encode and decode it.
from .name_syntax import NAME_SYNTAX, NameSyntax
from .source import FRAME_DATA_ATTRIBUTES, SYMBOLIC_ATTRIBUTES, GramlotBuilderBag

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


def _menu_slots(bar, slots, parameters):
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
            if page is None:
                raise ValueError(f"Menu slot '{token}' requires a Page")
            method = getattr(page, f"slot_{token}")
            method(bar, **parameters[token])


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

    def __init__(self, name=None, *, collections=(), auth=None, name_syntax=NAME_SYNTAX, page=None):
        if not isinstance(name_syntax, NameSyntax):
            raise TypeError(f"name_syntax must be a NameSyntax, not {name_syntax!r}")
        super().__init__(name)
        self._binding_runtime = None
        self._collection = None
        self._base_schema = None
        self._auth = auth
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
    def htmlEditor(self, parent, *, toolbar=True, **attrs):
        """A framePane with the htmlEditorCanvas in its center and the htmlEditor toolbar in top.bar. ``toolbar`` is True
        (the standard toolbar), False (no toolbar) or the list of toolbar entries: group names, command names and "-"."""
        return self._editor_frame(parent, "htmlEditor", "htmlEditorCanvas", self._editor_toolbar_option("htmlEditor", toolbar, html_editor_toolbar), attrs)

    @container
    def markdownEditor(self, parent, *, toolbar=True, **attrs):
        """A framePane with the markdownEditorCanvas in its center and the markdownEditor toolbar in top.bar. ``toolbar`` is True
        (the standard toolbar), False (no toolbar) or the list of toolbar entries: group names, command names and "-"."""
        return self._editor_frame(parent, "markdownEditor", "markdownEditorCanvas", self._editor_toolbar_option("markdownEditor", toolbar, markdown_editor_toolbar), attrs)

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
                  duprow=False, delrow=False, delrow_label=None, gridsemaphore=False, **attrs):
        """Compose a real framePane with one central, command-target grid."""
        for tag in ("framePane", "grid"):
            if self.schema_tag(tag) is None:
                raise ValueError(f"frameGrid requires the {tag} collection")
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
                            ("addrow", addrow), ("duprow", duprow), ("gridsemaphore", gridsemaphore)):
            if type(value) is not bool:
                raise ValueError(f"frameGrid {name} requires a boolean")
        if type(delrow) is not bool and delrow != "row":
            raise ValueError("frameGrid delrow requires a boolean or row")
        if addrow_defaults is not None and (not addrow or type(addrow_defaults) is not dict):
            raise ValueError("addrow_defaults requires addrow and a mapping")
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
        self._validate_call_args(self._get_schema_info("grid"), None, grid_attrs, "grid")
        if searchOn is not False:
            self._validate_call_args(self._get_schema_info("searchBox"), None, dict(searchOn=searchOn, searchHelp=searchHelp), "searchBox")
        frame = parent.framePane(**attrs)
        frame.center.grid(**grid_attrs)
        bar = frame.top.menu(presentation="bar", node_label="bar", aria_label="Grid toolbar",
                             **{"class": "gramlot-grid-toolbar"})
        if searchOn is not False:
            bar.menuline(group=True, node_label="search", **{"class": "gramlot-grid-search"}).searchBox(searchOn=searchOn, searchHelp=searchHelp)
        if addrow:
            bar.menuline(command="grid:addrow", node_label="addrow", **{"class": "button--standard"},
                         **({"caption": addrow_label} if addrow_label is not None else {}),
                         **({"parameters": {"defaults": addrow_defaults}} if addrow_defaults is not None else {}))
        if duprow:
            bar.menuline(command="grid:duprow", node_label="duprow")
        if delrow is True:
            bar.menuline(command="grid:delrow", node_label="delrow", disabled=True, **{"class": "button--standard"},
                         **({"caption": delrow_label} if delrow_label is not None else {}))
        # One Export command: its dialog lists the formats (legacy export slot with ask).
        def export_line(parent):
            parent.menuline(command="grid:export", labelPosition="tooltip", node_label="export", parameters={"formats": export_formats})
        if export_formats:
            export_line(bar)
        if printRows:
            bar.menuline(command="grid:printRows", node_label="printRows")
        if advancedTools:
            tools = bar.menuline(caption="Advanced tools", icon="list", labelPosition="tooltip", node_label="advancedTools").menu()
            tools.menuline(command="grid:lineNumbers", node_label="lineNumbers")
            if export_formats:
                export_line(tools)
            if printRows:
                tools.menuline(command="grid:printRows", node_label="printRows")
        if gridsemaphore:
            bar.menuline(group=True, node_label="semaphore").editingStatus()
        if chart is not False:
            bar.menuline(command="grid:chart", labelPosition="tooltip", node_label="chart")
            window = frame.center.floatingPane(title="Chart", open="^._chart.open", width="820px", height="560px",
                                        movable=True, resizable=True, maximizable=True, node_label="chartWindow")
            window.frame.center.chartPane(storepath=storepath, rowMode=rowMode, gridId=grid_attrs["nodeId"],
                                          configpath="._chart", configDefaults=Bag(chart_options), height="100%")
        return frame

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

    def wire_source(self):
        """The Source as it is sent, as the JS ``wireSource``. With an ``auth``
        evaluator, the elements whose ``auth`` rule it refuses are left out
        (``GramlotBuilderBag.authorized_copy``). A Source node given as an attribute
        value is serialized as its reference (``GramlotBuilderBag.reference_attributes``)."""
        self.source.reference_attributes()
        return self.source if self.auth is None else self.source.authorized_copy(self.auth)

    def to_tytx(self):
        """The Source of ``wire_source`` encoded as TYTX text, as the JS ``toTytx``.

        It embeds a Source for ``startSource``. The servers do not send this text:
        an RPC answer carries ``wire_source`` as a ``.tytxl`` block."""
        return to_tytx(self.wire_source())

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
