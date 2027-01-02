"""Explanatory prose for the generated collection manuals."""

CATALOG_HOSTING = """Python and Node serve the packaged `authoring/` directory at
`/themes/authoring/` under the page's mount prefix. Standalone hosts
offering Catalog mount it beside the browser runtime on the same origin
and version. Include it explicitly for offline authoring. A hidden Catalog waits until visible before loading
its interface and stylesheet. Selecting a shipped component reads only its
JSON guide, including example titles and source. **Examples** and **Test**
load that component's trusted module when needed. Source text is never evaluated.
Serve JSON as `application/json` and JavaScript with a module-compatible MIME type."""

COLLECTION_EXPLANATIONS = {
    "catalog": """## Select a component or an icon

""" + CATALOG_HOSTING + """

Choose **HTML**, **SVG** or **Gramlot** in the tab strip. Gramlot starts selected and lists the active collections. Switching
roots keeps the search text and clears the previous selection. Try searching
for `circle` and selecting SVG to see the shape and its declaration.
Search can open unresolved groups without constructing their widgets. Only a
selection builds the detail view. A trusted sample can run live. Other items
show the declaration and any required parameter placeholders.

Set `catalog.selectedPage` to `html`, `svg`, `gramlot` or `icons`. Set
`catalog.components.selectedPath` to `inputs.horizontalSlider` to open the
slider and its preview. A branch such as `inputs` is a valid selection too.

Select a component such as `buttons.button` to see its **Variant** selector.
The choices come from the component grammar. Each choice updates the same
live control and adds `variant` to the Python snippet. Choose **Default** to
remove the override. Variants share the component's tree entry and drag tag.

Open **Reference** to expand Description, Preview, Properties and CSS variables
independently. **Test** uses multiValueEditor to edit the selected widget's properties.
Choose General, Behaviour, Validation, Styles or Label and box where available.
A change updates the live example beside or below the editor. Each widget keeps its own
draft while the catalog is open. Structured bindings are edited as Data pointers.
Widgets that need a host or parent can show a declaration until a suitable example is provided.

Each public Gramlot widget has an **Examples** tab between **Reference** and **Test**. Opening it mounts the selected recipe. Open **JavaScript** to see its source. For a service-backed widget such as Terminal, the page must provide the named service to complete the interaction.
For `systools.multiValueEditor`, change the button attributes or edit the shared counter.
Each recipe edits its own local Data. The separate authoring module supplies the ordered
`examples` list. Each entry has a `title` and a `build(pane)` method that declares
the live Source using relative bindings and field defaults.

Select a widget to see **CSS variables**. Search by variable name to see its computed
value on the preview widget, or in the catalog when the widget has no live sample.
Unset means the theme supplies no value there. The widget can still use a CSS fallback.

Expand **edit → align** to compare **align-left** and **align-right**. Search matches the section path and the full Gramlot name.
Choose **Light** or **Dark** in the toolbar to change the whole grid. Open **Options** on the right
to adjust icon size (16–48 px), opacity, glyph color, background, border and hover colors.
Expand **Icon** or **Icon hover** for color, size and opacity. Expand **Icon box** or **Icon box hover** for fill, border, stroke color and radius in pixels. Point to a sample or turn on **Hover** to hold the preview. Compare Phosphor Regular and Fill side by side for each standard Gramlot name. Page-registered images have an Original column.
""",
    "systools": """
## Edit several properties together

Use `multiValueEditor` when you know the Data address but the property list can
change. For example, a palette can edit a button draft stored in the attributes
of the Data node `.button`. Bind the preview to the same attributes, such as
`^.button?disabled`. The editor writes each accepted change immediately.

```python
from genro_bag import Bag

pane = root.div(datapath="draft")
pane.dataSetter(".button", None, variant="primary", disabled=False)
fields = Bag()
fields.set_item("variant", None, dtype="T", widget="filteringSelect",
                values="standard,primary,secondary,quiet")
pane.dataSetter(".fields", fields)
pane.multiValueEditor(storepath=".button", rowMode="attributes", fields="^.fields")
```

The optional `.fields` Bag supplies suggestions for missing properties.
Use `label` for a caption and `dtype` for a stable type. Text, Boolean,
integer, real, decimal, date and time use `T`, `B`, `L`, `R`, `N`, `D` and `H`.
Use `widget="colorpicker"` for a color string or `widget="filteringSelect"`
with `values` for a choice. A new choice starts at its first code.
For a free property, enter its name, choose Text, Number or Boolean and
press **+**. A field definition takes precedence over that selection.
Press **×** to remove a property.

For a flat Bag, omit `rowMode` and use the Bag address as
`storepath`. The editor then changes the values of its children.

## Edit CSS variables

Use `root.cssVariableEditor()` for all variables in the current document. Supply
a list of CSS names, or bind `variables="^.names"`, to show a subset. An empty
list yields no rows. Search the hierarchy and double-click a value or press F2.
The manifest supplies the editor for each type. Edits preview in this document
until you reload it.
""",
    "inputs": """
## Choose the value contract before the appearance

Use `textbox` for a single string, `textBoxArea` for multiline plain text and
`passwordbox` for masked text. All bind their value to Data; password masking is
only visual and does not encrypt that value. `checkbox` stores a Boolean, including
when `mode="switch"` changes its appearance. A single `radioButton` also stores a
Boolean: its Source-scoped `group` clears the other member values. In contrast,
`radioButtonText` stores the chosen option code in one string, and `checkBoxText`
stores comma-separated codes, or null for no selection. Their captions are not
record values. Use `cols` to arrange these inline option groups; `checkBoxText`
also offers `popup=True`, Bag options and complete remote option lists. See [native variants](105-components.md#gc-105-040)
and [multiple choices](105-components.md#gc-105-065).

`filteringSelect` is for a closed local set, `callbackSelect` for a set supplied by
a named browser Logic method, and `comboBox` for suggestions that also allow free
text. Local `values` uses `code:Caption` pairs. The constrained selectors store a
code; `comboBox` stores the caption/text itself, including unlisted text. A query
in a constrained field is an editing draft and never becomes Data merely because
`live=True`. The callback receives `_querystring` or `_id` and returns
`{rows, identifier, caption}`, synchronously or as a Promise. It matches the query;
the control discards obsolete replies. Selection can use mouse or keyboard;
Escape cancels the draft, and an arbitrary unmatched caption remains invalid.
See [choice editing](105-components.md#gc-105-055) and
[free text suggestions](105-components.md#gc-105-060).

To narrow an open list without another lookup, use the
[local choice filter](095-writing-pages.md#gc-095-choice-filter). For example,
`filter="matchesWeather", filter_weather="^.weather"` passes each candidate
and the current weather to a browser Logic method. Changing weather leaves
the selected key and caption intact. Set `maxResults="^.maxResults"` to show
only the first matching records, independently of the provider's `limit`.
The clear action does not count toward the cap. A filter with no matches
shows a message. The clear button on editable nullable fields resets Data
to null. Remote suggestions show a pending status and time out after 12
seconds. Type again to retry.

Use `pane.remoteSelect(value="^.place", select_method="searchPlaces", lbl="Place")`
for [RPC choices without a database](095-writing-pages.md#gc-095-170).
In JavaScript use `pane.remoteSelect({value:'^.place', select_method:'searchPlaces', lbl:'Place'})`.
The required endpoint receives `limit` (10), `ignoreCase` (true) and exactly one
of `select_qs` (filter text, empty to list choices) or `select_id` (initial or
externally assigned key). Return `{"rows":[{"id":0,"name":"Pine Bay"}],"identifier":"id","caption":"name"}`.
The last two fields name the key and text columns. Return an empty rows array
for no matches. Keep keys unique and preserve their type, including zero.
The default search delay is 200 ms. Click a result or press Enter on the
highlighted row to commit. A matching draft alone cannot change the key.

`dbSelect` and `dbComboBox` obtain remote suggestions through `select_method`,
which defaults to `dbSelect` on a `DbPage`. `dbSelect` stores the selected key (text or integer),
while `dbComboBox` accepts free text. `caption_field` controls display separately
from identity; `selectedCaption`, `selectedRecord` and `selectedCb` expose the
selection contract. Database query features require the relevant server
integration. A file-only export cannot execute a Python endpoint or provide a
database integration; a JavaScript Worker endpoint may supply its own values. Authorize access to the table and fields in the host.

`numberTextBox`, `dateTextBox` and `timeTextBox` separate localized editing text
from typed Data. Numbers use finite real values by default; `dtype="L"` requests
safe integers and `dtype="N"` exact Decimal support. Dates are civil `D` values,
times civil `H` values; formatting does not change them into strings. Incomplete
or unparseable drafts retain the last typed Data value. Enter/change/blur commits
valid text, `live=True` commits valid input as it is entered, Escape restores the
accepted value, and clearing writes null. `dateCalendar` edits the same date type
inline; `dateTextBox` provides its calendar popup unless `calendar=False`.
`workdate` sets the reference day for relative date editing, not the field value.
Set `period_to=".end"` to accept periods too: the start becomes the value and the
end is written to that relative Data path after acceptance. Invalid drafts write neither bound.
See [typed editors](105-components.md#gc-105-045) and
[calendar interaction](105-components.md#gc-105-070).

`colorpicker` uses the browser's color chooser and stores a color string.
`horizontalSlider` and `verticalSlider` store numbers within `min`, `max`, `step`.
The native range also corrects finite incoming Data to that grid through a plain
reactive value pointer; controls sharing a path need compatible ranges. This
correction is independent of `live`. Native range keyboard details can vary by
browser. Use `disabled` to lock radios, colors and ranges: native `readonly` does
not lock those controls. Text, password, multiline, color and range controls commit
on change by default and on input with `live=True`.

Bind `value="^.field"` within the intended datapath, load record values into Data,
and reserve `default` for interface defaults. Labels (`lbl`, `lbl_position`) and
`validate_*` are shared field services, not persistence. Parseable values can still
fail validation and block form saving. `editingStatus` presents the nearest shared
editing session's errors and changes; it requires that session and creates neither
a record store nor a save implementation. See [editing sessions](340-components-and-collections-guide.md#gc-340-110),
[validation](105-components.md#gc-105-076) and the parameter contracts below.
""",
    "buttons": """
## Separate commands, selected state and command presentation

Choose `button` for an application action, `toggleButton` when that action also has
a bound Boolean state, and `dropDownButton` for separate main-action and submenu
surfaces. Actions use Gramlot's existing action/Logic services. These components
do not implicitly submit an HTML form; use `html_button` for native submit/reset.
A toggle updates Data before its optional action; confirmation of that action does
not reverse the toggle. `readonly` and `disabled` prevent user toggling while
external Data continues to update its LED. See [button behavior](105-components.md#gc-105-095).

A dropdown's main surface runs its current command; its arrow opens choices.
Ordinary selection executes a command. Shift+selection executes it and installs
it as the new default, including through the keyboard. Each actionable entry needs
a unique `code`; `menuline("-")` declares a separator. With `persist=True`, provide
a stable explicit `id`: browser storage remembers the selected code for this page
URL/id, not application Data or command results. An absent saved code falls back
to the authored default. Changing the default on touch still requires Shift.

Use `menu` for the command hierarchy and `menuline` for commands, submenu parents,
separators or toolbar groups. `presentation="bar"` makes the first level a toolbar;
`orientation="vertical"` makes a rail. The same hierarchy can be authored separately
for a context popup and a toolbar. A normal context menu opens by right-click or
keyboard context action; `modifiers` declares click-based opening. Opening modifiers
are distinct from command activation modifiers. A named registry command inherits
its label/icon and publishes to its frame recipient; it does not itself save Data.
The message contains `sender`, `target`, `command`, resolved `parameters` and
activation `modifiers`. Mark exactly one central descendant `frameTarget=True`;
a nested frame has its own scope. Missing/ambiguous targets are rejected, rather
than dispatched to an implicit global action. See [command registration and routing](350-menus-toolbars-and-windows.md#gc-350-010).

Use `spacer(size=...)` for fixed separation or `spacer(flex=1)` for elastic space.
It has no command or Data write. A `menuline(group=True)` keeps embedded controls
and commands together. The visible prefix stays in declaration order; the
complete non-fitting suffix enters the vertical popup.
`icon` accepts a registered name or an SVG/image asset URL. `labelPosition` and
`icon_size` govern presentation independently of command identity. Bind `disabled`,
`checked` and ordinary visibility to Data as needed; `checked` on a menuline is
presentation, not an implicit toggle writer. Resolver menus require an application
endpoint and own their loading/cache contract. See [groups and overflow](350-menus-toolbars-and-windows.md#gc-350-025)
and [resolver submenus](350-menus-toolbars-and-windows.md#gc-350-030).

Use `navigationList` for destinations that need a title, a description and an icon.
Its rows come from a Data Bag. Use `menu` for commands. See
[navigation lists](350-menus-toolbars-and-windows.md#gc-350-navigation-list).
""",
    "layout": """
<a id="gc-420-home"></a>
## Resume work from a shared Home

Use `welcomePane` for a Home that remains available after startup. By convention
the first direct `contentPane` holds the introduction and the second holds
actions. The grammar accepts arbitrary children. At narrow widths the panes
stack in reading order. In right-to-left layouts the introduction starts on
the right. Keep the toolbar, sidebar, routing and open documents in the host.

Give each instance a Data context. This example uses a decorative illustration
provided by the host. Select Notes to display its stable key below the title.

```python
from genro_bag import Bag

home = root.welcomePane(datapath="home", aria_label="Home")
recent = Bag()
recent.set_item("notes", None, title="Notes", icon="folder")
home.dataSetter(".recent", recent)
intro = home.contentPane()
intro.img(src=artwork, alt="", width="100%")
intro.h1("Workspace")
intro.p("^.active")
actions = home.contentPane()
actions.h2("Recent projects")
actions.navigationList(storepath=".recent", selectedPath="^.active",
                       aria_label="Recent projects")
```

Supply translated text and meaningful alternative text for informative
illustrations. Use one ordered Bag per group, update it as work changes,
and bind an empty-state message when the list is empty. The host resolves
the key and checks access before opening a document.

## Compose retained content and bind only the state you need

`formlet` arranges labelled fields on a grid; choose a positive `columns` count,
a CSS track list or `col_min_width` for fitting columns. It controls presentation,
not record persistence. `groupBox` supplies a labelled Data scope and visual grouping
with bar, underline or card headers; its `copy` capability is separate from saving
a record. `contentPane` is the general content holder used by region compositions.
See [forms and groups](105-components.md#gc-105-085).

A selectable heading uses `lbl_values="internal:Internal note,public:Public note"`
and `lbl_value="^note.kind"`. The existing menu displays captions and writes the
selected code; both attributes can follow Data. Without a binding, the selected
code is retained on the Source node. A plain `lbl` stays fixed. The same renderer
Labelbox supplies this capability to HTML, fields and groupBox, without replacing
their contents. The small chevron inherits the label's size and theme color.

`borderContainer` arranges content panes in unique top, bottom, left, right and
center regions. `framePane` adds convenient region builders (`frame.top`,
`frame.center`, etc.) and is the frame used for command recipients. Put `region`
and the relevant width/height on its children. Splitters and drawers belong to
this shared layout, preserving child Source and bindings during resizing or
opening. `design="headline"` and `design="sidebar"` select region precedence;
`persist` concerns layout state, not the application document. See
[border layout](105-components.md#gc-105-100) and
[frames](350-menus-toolbars-and-windows.md#gc-350-035).

Choose `stackContainer` to show one panel without a tab strip, or `tabContainer`
to expose the selection as tabs. Bind `selectedPage` to a child's unique
`pageName`, or `selected` to its index. Normal selection preserves Source, editor
instances and Data. Tabs add titles, `tabPosition`, `tabAlign` and `tabMode`.
For a guided in-memory Form, declare the steps in Source order:

```python
wizard = pane.stackContainer(variant="wizard", form=True, datapath="record",
                             selectedPage="^currentStep", onFinish="createApp",
                             onCancel="cancel", finishLabel="Create")
for key, title in [("template", "Template"), ("general", "General"),
                   ("images", "Images"), ("readme", "README")]:
    step = wizard.contentPane(pageName=key, title=title, datapath="." + key)
    step.textbox(value="^.name", lbl=title, validate_notnull=key == "general")
```

Initialize `record` as a Bag with a sub-Bag per step. Keep selection outside
that record. Next validates the current step, including asynchronous rules.
Back preserves edits. Only completed steps are selectable in the header.
Finish validates the whole record and calls page logic `createApp(source, {data})`
once with a typed snapshot. Return false to keep editing. Cancel restores the
initial values before invoking `cancel(source, {})`. The app owns persistence
and dismissal. Use `cancelLabel`, `backLabel`, `nextLabel` and `finishLabel`
for localized actions.

A tab panel can set `caption_color` for its caption and `tab_align="end"` to put its tab at
the end of the strip; keys and selection keep the Source order.
Selection publications use the same contract for clicks, keyboard and Data-driven
changes. A closable direct panel may provide synchronous Boolean `onClose`:
false vetoes the close. An accepted close removes the panel Source, keeps its
application Data and emits `closing`/`closed`; ordinary switching does not remove
it. An asynchronous close guard is not provided. See
[panel lifecycle](105-components.md#gc-105-110).

Use `dialog` for a modal window and `floatingPane` for a nonmodal window; each
contains a `framePane`. Bind `open`, `collapsed`, `maximized` and geometry when
application state must reflect those operations. A dialog remains modal when
collapsed or maximized. Floating panes default to movable/resizable/collapsible;
dialogs do not. Set `floatingPane.docked` to present its existing contents inline; set it to false to restore its floating geometry. A docked window still honours `collapsed`, keeping only the framePane top region, and `maximized`, filling the page until restored into its place. Set `floatingPane.titlebar` to false to omit the window's own title bar: the framePane top region then moves the window and remains when it is collapsed. `closable`, `maximizable`, minimum dimensions and `beforeClose`
express the window contract; closing a window is not a record save. See
[windows](350-menus-toolbars-and-windows.md) and the shared window parameters below.

`trayPane` is a workspace for labelled direct children with stable `node_label`
keys. Its `storepath` points to a layout Bag containing position, dimensions,
layer, selection, rotation and scale. The tray owns move/resize; do not add a
second movable/resizable system to the cards. Pointer operations retain content
and editor bindings. Same-layer transformed rectangles stop at contact; separate
layers may overlap. Set `autoSnap=True` for spatial snapping of pointer moves,
resizes and tray drops. Drop handlers receive tray-local `placement.left` and
`placement.top`. Use `formTrayPane` for fields: only selected fields show resize and
rotation handles, and an external palette edits layer and zoom in the same Data rows.
Window cards use `trayPane` and carry their own layer and zoom controls. Shift enables `gridStep` and `rotationStep` snapping;
`gridVisible` only changes presentation. `locked` disables layout editing while
keeping card contents usable. `autoArrange` writes an even grid into the rows on
child changes and pane resize; `autoSize` also fills the visible pane, respecting
each child's `aspectRatio`, `minWidth` and `minHeight`. A user move or resize turns
`autoArrange` off. Closing a closable card removes its Source and its
layout row. Saving/restoring the layout is an explicit application Data operation.
See [tray workspaces](105-components.md#gc-105-970).

`transformPane` tracks `x`, `y`, `rotate` and `zoom` gestures; child Source bindings apply the visual transform to retained content. Their
metadata declares read bindings, but gestures also write changes through simple
reactive `^` pointers as they happen. `onEnd` receives `{x, y, rotate, zoom}` after
a changed gesture completes; it is not required for those Data updates. `min`,
`max` and `step` configure zoom. Use the component for transformed content and the
tray for multi-card arrangement; neither implies automatic durable persistence.
""",
    "tree": """
## Present a Bag and keep identity in its paths

`tree(storepath=...)` reads a Data Bag; `selectedPath` is a two-way path relative
to that store. Rendering reads already loaded values. Explicit expansion evaluates
branch resolvers; external selection can load missing ancestors. `autoCollapse`
closes sibling branches on opening. `navigation=True` makes a navigation tree. A branch row opens and closes its branch and never selects it. A branch has no disclosure arrow and a semibold caption. Opening a branch closes its siblings, as `autoCollapse` does. A leaf row selects its leaf. `hideValues=False` also displays scalar values
as visual children, including zero, false and null; selecting such a row reports
the owning BagNode path, without inserting another Bag node. Use `hideValues=True`
for a navigation-only view. See [tree contracts](105-components.md#gc-105-120).

Captions resolve through `getLabel`, `labelAttribute`, `labelCb`, then the node
label. Callback names refer to synchronous browser Logic, receiving the real
BagNode with path/opened/selected context. A label callback returns exactly
`{text: ...}` or `{html: ...}`; HTML is sanitized and cannot supply form controls
or executable behavior. `getLabelClass`, `getIconClass` and `selectedLabelClass`
control appearance without changing store identity. Callbacks are not asynchronous
caption providers. Bag attributes can supply badges.

Bind `searchText` to an input for case-insensitive literal caption search. After
a short debounce it may load unresolved branches, retaining matches and ancestors;
large remote trees can therefore issue many branch reads. Search is not server-side
pagination. Clearing it restores the previous expansion set and does not change
selection or replace the Bag. Nodes marked `loop=True` stop recursive search.
See [search lifetime](105-components.md#gc-105-965).

`checkedPaths` binds serialized checked paths; `checkedPaths_joiner` chooses the
separator. The list is the only source of the checks, including mixed branches;
`checked_<attribute>` binds the list of an attribute's values of the checked nodes.
Only a node attribute `checked='disabled:on'` or `'disabled:off'` fixes a check.
`checkChildren=True` propagates through loaded descendants and holds for
descendants loaded later. With `eagerCheck=True`, checking or clearing a collapsed branch loads its editable descendants before writing the leaf paths. A synchronous `onChecked`
callback can veto a click by returning false; `onChecked=True` enables ordinary
checks without that callback. Selection and checked paths are separate state.
`favorites` is a Bag of references retaining `originalPath`, not copied tree data.

The experimental `rowActions` child supplies one shared contextual action bar,
containing `button`/`dropDownButton`. Commands receive `{item, path, event}` for
the hovered or focused row. `position` chooses the bar edge; a named synchronous
`actionState` callback derives `{hidden, icon, title}` per identified `rowAction`
from row context and reactive `state`. It is not another store. `draggable` enables
the tree's declared drag behavior; application mutations and authorization still
belong to their owners. Resolver endpoints must authorize client-supplied paths
and attributes. The current store/row-action increment does not claim full legacy
parity or complete visual acceptance.
""",
    "editors": """
## Keep the document in Data and the editing engine retained

`codeMirror` edits source text, `htmlEditor` edits rich HTML and `markdownEditor`
edits Markdown. All store a string with a two-way `value` binding. `htmlPreview`
and `markdownPreview` read that value without editing it. Connect editor and
preview to the same Data path rather than copying content between engine instances.
Engines/resources are bundled in the optional editors collection and load when
needed. Include that graph in a serverless export; no CDN or Python endpoint is
implied. See [editor composition](105-components.md#gc-105-125).

Editors write live by default; `live=False` commits on blur. `readonly` retains
reading/selection while preventing edits, and `disabled` also prevents focus.
Incoming Data still updates the existing engine through supported transactions or
setters, preserving its configuration/history instead of rebuilding the widget.
`undo()`, `redo()` and `historyChanged` expose editor history; Ctrl/Cmd+S publishes
local `save` with the current value. The application owns persistence, permissions,
server errors and a saved/dirty record baseline.

Choose `codeMirror` when exact code/text editing is needed. `language` selects a
supported language, while line numbers, wrapping, folding, indentation, completion
and font settings affect editing/presentation without reformatting the document.
Completion uses local language support rather than an LSP. Ctrl/Cmd+F opens
search/replace; readonly disables replacement. Tab indents, Shift+Tab outdents,
and Escape then Tab leaves the editor. After `ready`, diagnostics and position
revelation use the documented engine API. Unknown language names fail explicitly.

`htmlEditor` is a frame: the editing area (`htmlEditorCanvas`) fills its center and
a Gramlot toolbar of `htmlEditor` commands fills `top.bar`. `toolbar=False` omits
the toolbar; a list of group and command names chooses its content. Other bars go in
the frame regions. See
[HTML behavior](105-components.md#gc-105-135) for the commands and their state.

`htmlEditor` uses the supported Jodit engine and protects active/embedded document
content outside the editable DOM. It edits the body while retaining head, doctype
and document attributes. Removing or duplicating protected placeholders rejects
the edit: use Code for those changes. Rich serialization can normalize markup;
undo to the initial snapshot restores the original source. `htmlPreview` uses an
empty-sandbox iframe where scripts do not run. The editor's document guard,
sanitization and content policy are essential; these components are HTML views,
not execution previews for Python applications. See
[HTML behavior](105-components.md#gc-105-135).

`markdownEditor` is a frame in the same way: the editing area
(`markdownEditorCanvas`) fills its center and a Gramlot toolbar of `markdownEditor`
commands fills `top.bar`. Typed Markdown becomes headings, quotes, lists and code
blocks; pasted Markdown text becomes rich content. See
[Markdown behavior](105-components.md#gc-105-140) for the commands and their state.
`split=True` shows the Markdown source in `codeMirror` beside a live
`markdownPreview` of the same value, with a splitter and no toolbar.

`markdownEditor` uses ProseMirror for the supported rich schema: paragraphs,
headings, lists, quotes, fenced code, links/images and basic emphasis. Tables,
embedded HTML, strikethrough and task lists remain preserved source blocks whose
internals are edited in Code. Frontmatter/reference definitions preserve the
whole document as a source block. This is not full GitHub-flavored Markdown visual
editing, and rich edits may normalize supported syntax. `markdownPreview` renders
Markdown in a sandboxed iframe. `allowHtml=False` shows embedded HTML as text;
True sanitizes rendered HTML before insertion, without rewriting original Markdown.
External image requests remain blocked by preview policy. See
[Markdown behavior](105-components.md#gc-105-140).

Each rendering puts a new iframe with `sandbox=""` in the preview and gives it
the document as `srcdoc`. The frame then loads `about:srcdoc` and sends no
network request. A desktop host that filters frame navigation, for example
through a WebView navigation policy, must allow `about:srcdoc`. If the renderer
cannot load, the preview shows the error in place of the frame. The component
does not detect a host that refuses `about:srcdoc`.

## Connect a terminal to a session of the PageStore

`terminal` is an interactive terminal for programs that work key by key: a shell,
`exec` into a container, a REPL, `top` or `vim`. Every key goes to the server at once.
The server output is written to the screen as it arrives. The component knows no
backend: the page's PageStore connects it to a process or a remote session.

```python
class Page(BasePage):
    def main(self, root):
        root.terminal(session="echo", connected="^.connected", rows="^.rows", columns="^.columns")


class PageStore(BasePageStore):
    @terminal
    async def echo(self, session):
        while data := await session.read():
            await session.write(data)
```

`session` names an async PageStore method declared with `@terminal`
(`from gramlot.page import terminal`). The method receives a `TerminalSession`:

- `await session.read()` returns the next bytes of the keys, `b""` once the session is closed;
- `await session.write(data)` sends output bytes, in frames of at most 1 MB; it waits
  while 1 MB is not yet written by the screen, so a method that reads its process only
  after `write` returns reads it no faster than the browser draws;
- `await session.resized()` returns the next `(rows, columns)`; `session.size` holds the last one;
- `session.host` is the `Host` header of the socket request.

The session closes when the method returns, when the page closes or when the
socket closes. `@terminal(auth="rule")` applies the same auth rules as `@endpoint`.
A page has one open session per name: opening the name again, as a component
attached again to the page does, closes the open one first. More than 1 MB of
input not yet read closes the socket. `connected`, `rows` and `columns` are written to
Data; the terminal bytes never pass through Data. `input(text)` sends text as if typed.

The method runs beside the store's own operations, not inside them: it talks to its
process or remote session and does not write the store's Data.

The bytes travel on a WebSocket of their own, `/gramlot/terminal`, beside the PageStore
channel: enable it with `websocket=True` on the Python host. A large output never
reaches the PageStore channel. xterm.js loads on first use; a page without a terminal
downloads none of it. The frames are in the
[server protocol](101-server-protocol.md#gc-101-325).

A local shell runs with the rights of the server process. The origin check of the
socket compares `Origin` with `Host`, which DNS rebinding can make equal: a shell
method checks `session.host` as well. The gramlot-examples terminal trial offers the
shell only when `GRAMLOT_DEV` is set and the page was opened at `localhost` or `127.0.0.1`.
""",
    "typst": """
## Choosing and using the preview

`typstPreview` is a document reader/compiler surface, rather than a text editor. Use it when a Data string already contains Typst source and the user needs to inspect the document or download its PDF. To edit that string, place `codeMirror` from the separate `editors` collection beside the preview and bind both to the same Data path. The editor writes the draft; `typstPreview.value` reads it. `filename` controls the download name and can also read a binding; downloading does not save the source document.

```python
pane.codeMirror(value="^.content", language="typst", height="360px")
pane.typstPreview(value="^.content", filename="report.pdf", height="480px")
```

Initialize `.content` as text. `editors` is a standard collection; `typst` is not, so the page declares it in `Page.gramlots` (`from gramlot.collections.typst import mygramlot as typst`, then `gramlots = [typst]`). See [declaring typst](340-components-and-collections-guide.md#gc-340-050-typst) and [the Typst contract](105-components.md#gc-105-145).

### Updates, diagnostics and resource limits

Changes to the Typst text schedule browser compilation after a short pause. The current Worker compiles both SVG and PDF for every successful revision; downloading retrieves that PDF rather than starting a separate compilation. The widget immediately hides the previous SVG and disables the previous PDF link, so a user cannot download an apparently current document while a newer draft is compiling. Diagnostics appear in the widget. Late compilation results cannot replace a newer revision. There is no declared completion callback or Data writeback parameter: use the bound source as application state, rather than treating the downloaded PDF as a saved Data value.

The collection bundles its compiler, renderer and five fonts, and shares a browser Worker between previews. Self-contained documents can compile offline; the initial component does not supply includes, custom assets or external packages. Missing resources produce diagnostics. Removing the last preview releases the Worker. The module is large, so select this optional collection only where needed. A browser preview declaration does not create a server compilation endpoint or execute Python recipes. Compiler-version differences and export restrictions are documented in [compiler and resource ownership](105-components.md#gc-105-145).
""",
    "uploads": """
## Choose the control by the stored result

Use `uploader` for a file queue whose progress and per-file metadata matter; use `imageUploader` for one editable image value; use `attachmentManager` for queued uploads combined with an existing attachment list, preview and removal. All three read `disabled`. Initialize each `storepath` as a Data Bag before rendering. A queue contains serializable metadata and progress, not browser File objects or upload authorization. Storage destinations, access checks and cleanup belong to the application's upload operation, not to a browser-selected path. See [upload operations and metadata](105-components.md#gc-105-uploader).

### `uploader`: prepare metadata before starting

`operation` names the application's upload operation and `storepath` identifies the queue. `accept` guides file selection, while `multiple` enables several files; server validation remains necessary. Selection and drop start uploads when `autoUpload=True`. With `autoUpload=False`, `manualUpload=True` leaves an Upload action for the user. Setting `manualUpload=False` hides and disables that action; a later transition of `autoUpload` to true starts queued files too. Set `maxBytes` to display a per-file size limit and reject larger files before queueing them. Enforce the same limit on the server upload target. The drop zone, choose button and file rows use English. File sizes use the page locale for decimal formatting. The `caption` parameter replaces the zone's lead line, for example \"Drag the cost workbook here or\".

`selectedPath` is a two-way binding to a row label relative to `storepath`, not an absolute filesystem path. Removing that selected row clears the selection. Each row's `metadata` Bag can back ordinary bound controls. Give an unselected metadata editor its own empty Data scope, so it does not create accidental queue rows. Edit metadata while a row is queued: automatic upload takes its snapshot immediately.

```python
pane.uploader(operation="receive", storepath=".queue",
              selectedPath="^.selected", multiple=True,
              autoUpload=False, onComplete="fileReceived")
```

Here `.queue` must already be a Bag and `receive` must be implemented by the application. `onComplete` names a Page Logic method receiving `item` and `result`; it is not Python source embedded in the attribute. Optional `contextPath` resolves to another Data Bag whose current contents are sent as `metadata["context"]` during preparation, separately from the row's `metadata["fields"]`. Set record context before enabling deferred uploads. Context is client input, not proof of identity.

The queue supports removal, progress and safe local text/raster previews. A connection failure with an uncertain outcome requires status reconciliation before retry; Check status exposes that step. Host recovery capabilities vary. In particular, file-origin WebKit Workers have a documented File-reading limitation; browser automation does not establish universal native chooser support. See [host and browser limitations](105-components.md#gc-105-uploader).

### `imageUploader`: confirm one cropped PNG

Bind `value` two ways to the displayed image. Without `operation`, confirmation writes a browser data URL. With an operation, the application stores the PNG and returns the displayable URL written to `value`. The required queue Bag still tracks transfer state; `contextPath` and `onComplete` serve the same upload-context/completion roles described above.

PNG, JPEG and WebP input can be selected or dropped, but confirmed output is PNG. Set positive integer `cropWidth`, `cropHeight`, `outputWidth` and `outputHeight` with matching aspect ratios. The crop editor supports moving, zooming and rotating, with keyboard and touch alternatives described in [editable images](105-components.md#gc-105-uploader). Original image/framing are retained while mounted. Editing an existing remote image requires canvas-compatible URL access, including CORS where applicable. Clearing `value` does not delete the application's stored image.

Camera capture appears only with an attached device provider supporting `camera`; browser capture requires an explicitly attached browser provider, a secure context and permission. Screen capture depends on browser support and permission. Both feed the same crop/confirmation path; cancellation preserves the current image. These are capabilities to configure, not guarantees created by an `imageUploader` declaration.

### `attachmentManager`: gate transfer on saved context

Supply `operation`, queue `storepath`, context Bag `contextPath`, and the three application endpoint names `listMethod`, `readMethod`, `removeMethod`. Bind `ready` to whether the record is ready for attachment operations. While false, selected files stay queued; update the context Bag before setting it true. The manager internally uses multiple-file automatic upload gated by `ready`, and refreshes the attachment list after completion. It has no public `onComplete` parameter. Its `selectedPath` concerns the upload queue's metadata editor, not an arbitrary persisted attachment identifier.

The list endpoint receives `context` and returns a Bag: node labels are opaque attachment IDs and `caption` attributes provide display text. Read and remove receive `context` and `selected`. Read returns a Bag with `kind` equal to `text`, `image`, `message` or `link`, plus the appropriate `text`, `src` or `href`; remove returns true after deletion. A list node can also carry an `href` attribute and an optional `download` attribute, and then shows a Download link next to its caption. Use `href` on the list when the URL is known at list time. Use `kind: "link"` from read when the endpoint computes the URL at read time, for example a signed or temporary URL. A false remove result retains selection and reports an error. Context changes clear the previous displayed selection and invalidate late results. Application endpoints own authorization, transactions and durable storage. See [the complete attachment endpoint contract](105-components.md#gc-105-uploader).
""",
    "grid": """
## Separate rows, columns and the data provider

`grid` renders a Bag through a virtualized viewport. Choose it for tabular rows requiring declarative columns, ordering, filtering or local cell editing. It does not load database records by itself. Initialize `storepath` with the appropriate Bag and explicitly select `rowMode="values"` for nested row Bags or `rowMode="attributes"` for fields stored on row-node attributes. The representation is required and is not inferred.

Columns come from one inline `struct` or a structure Bag addressed by `structpath`; do not declare both. `struct`, `column`, `subBagCell` and `colgroup` are Source declarations, not additional browser widgets. A `column` requires its `field`; `name` is its caption and `dtype` describes field type. Widths, alignment and formatting configure presentation. A `colgroup` groups columns beneath a named header and may set group colors. The grammar marks the visible captions (`column.name` and `colgroup.name`) and the accessible column title (`column.title`) as `intl_str`. The header and filter use `title` when supplied, otherwise `name`. Sorting adds the priority and direction to the accessible header name. Removing the sort restores the original accessible name and leaves the visible caption unchanged. The identifiers `field` and `code` stay unchanged, even when displayed in place of missing captions. The [structure reference](445-grid.md#gc-445-390) lists the exact permitted names and value formats.

```python
grid = pane.grid(storepath=".customers", rowMode="values", height="280px")
struct = grid.struct()
struct.column("name", name="Customer")
struct.column("seats", name="Seats", dtype="L", edit=True)
```

### External checkbox sets

A column can project an external Data string instead of editing a record:

```python
struct.column("john", name="John", check="multiple",
              checked="^assignments.john", checkedField="id")
```

Initialize `assignments.john` to `""`. `checked` is a required reactive Data path, resolved relative to the grid Source; `checkedField` is the row identity field. IDs are nonempty strings without commas. Each click adds or removes the ID in comma-separated text using literal wrapped `includes` membership; ordinary Data writes refresh all views. There is no regex or parallel Set cache. Customer records and their editing history are unchanged. A checked column cannot also declare an editor.

Add columns at runtime by inserting ordinary cell nodes with these attributes into the structure Bag. Removing a column retains its set. Offscreen and unloaded IDs remain in the string; individual-row toggles do not require a complete store. Ordinary search and field sorting exclude these external columns. Set column `title` to the full name when `name` uses a compact caption such as J.

A `check="multiple"` column shows a checkbox in its header. A click on it checks every row of the current view: the base `filter`, the search and `setFilter` apply. When every view row is already checked, the click unchecks them. IDs outside the view stay in the string. The header checkbox is checked when every view row is a member and indeterminate when only some are. A `check="single"` column has no header checkbox. A windowed grid (`windowInfo`) hides it, because it does not know every ID.

### Filter by external sets

Bind `setFilter` to a text value: `john` selects members of that checkbox column, `john,fred` intersects both sets, and an empty string removes only the set contribution. Names refer to external check column fields already declared in the structure. The view applies base `filter` AND the current search AND every selected set. Clearing search keeps the base and set criteria; clearing `setFilter` keeps base and search. Changes to a bound set immediately recompute the view without modifying records or memberships.

Set filtering requires a complete resident store: a grid with `windowInfo` rejects nonempty `setFilter`. There is no implicit fetch-all or filtering of only a loaded window. Unknown check columns are configuration errors. Unions, differences and remote set predicates remain outside this increment.

### Column value filters

Date columns additionally provide From/To using the shared date editor. Both bounds are inclusive, open ends are allowed, and From accepts periods through `period_to`. Changing the range selects all dates inside it; checkboxes refine that range. Clearing From clears To and preserves checked dates as explicit values. Reset removes both range and values. Invalid drafts and reversed bounds retain the accepted criterion. Datetime days follow the display convention (D/DH civil, DHZ page timezone).

Set `columnFilters=True` to add a compact filter button to ordinary column headers. The compact popup composes a shared grid (checkbox, value, row count), a search field and a shared menu toolbar. Search values filters only the inner grid using literal case-insensitive text; it never changes hidden selections or the main grid search. Click Value or Rows to sort the choices. Multiple values in one column combine with OR; columns combine with AND, together with the base filter, search and external set criteria.

Counts apply all criteria except the popup column's own selection. Selected values remain available even at zero rows. Null and empty text share the Empty choice. None accepts an empty selection (zero rows); Reset removes only that column's restriction. All explicitly selects all column values, including those hidden by the popup search. Row edits and set changes update counts without editing source records or rebuilding the grid.

Selections live in the Source-owned collection view: `columnFilter(field)` reads them, `applyColumnFilter(field, values)` accepts an array or null to remove the criterion, and `columnFacets(field)` returns `{key, value, count, selected}` entries. Numeric and text identities remain distinct. Only loaded scalar fields in complete resident stores are supported; windowed grids are rejected. Date periods, aggregate-cell membership and remote facets remain separate work.

### Row formulas and footer totals

This is an intermediate implementation. The final placement of row formulas and totals, at the data level or in the grid, is under review; the attributes below may move.

A data formula computes its field for every resident row and writes the result into the row Bag, so every grid and form on the same Bag sees it. Formula identifiers resolve to row fields and to `formula_<name>` parameters. A parameter written `^path` recalculates the formula when that Data changes; `=path` reads the current value without triggering; any other value is a literal. Paths resolve relative to the grid Source.

```python
struct.column("quantity", dtype="L", edit=True)
struct.column("price", dtype="N")
struct.column("total", dtype="N", formula="quantity * price * (1 + vat / 100)",
              formula_vat="^.vat", calculated=True, totalize=True)
struct.column("position", formula="#")
struct.column("running", dtype="N", formula="+=total")
struct.column("share", dtype="N", formula="%=total", footer_format="0.00")
```

- `calculated=True` computes a data formula when the grid configures; otherwise it first runs when a dependency changes.
- Formulas run in dependency order; a dependency cycle rejects the structure.
- A formula recalculates when a committed value reaches the row Bag. Editing drafts do not trigger it.
- `hidden=True` hides a column; its formula still calculates.
- `#` (row number, from 1) and `+=field` (running sum) are view values: each grid computes them on the visible rows of its own view, in view order, and never writes them into the row Bag. A formula depending on a `#` or `+=` column is a view value too. While a filter, column filter or search is active, these cells and the `rowHeaders` numbers get the `filtered-numbering` class, with the `--gramlot-grid-filtered-numbering-background` theme color, because the numbering covers only the visible rows.
- Sorting, column-filtering or searching by a view value is an error: it derives from the order and has no stored field. View columns get no column filter button and are not offered by search. Totals of a view column sum its visible values.
- `%=field` (percentage of the column total over every resident row) is a data value written into the row Bag.
- An arithmetic formula (fields, numeric literals, `+ - * / % **` and parentheses) is evaluated without compiling code: with JavaScript number semantics on plain numbers, exactly when a referenced value is a Decimal. It works from an inline `struct` and from a `structpath` Bag.
- Any other formula is a JavaScript expression compiled as inline code: it runs only when declared in an inline `struct` received with the Source, and a page CSP without `'unsafe-eval'` blocks it. Over Decimal values only arithmetic formulas are supported.
- Formula results and published totals are derived values: an editing session never counts them as changes, and restoring the session recomputes them.
- A null referenced value gives null. A failing formula writes null and keeps its error per field (`formulaErrors` of the grid element). An unchanged result is not written.
- A column accepts its declared attributes and `formula_<name>` keywords only; any other keyword is rejected while authoring.

Set grid `footer=True`, or a caption text, to display a footer row. A column `totalize=True` sums its field over every resident row, not only the displayed ones, and publishes the total to `.totalize.<field>` relative to the grid Source; a text value is the Data path to use. Booleans count as 0/1. Totals are published also without the footer row. `footer_value` is a fixed footer text, `footer_format` the footer number format. A total that cannot be computed is published as null, shows `—` with the error as tooltip and is kept in `totalErrors` of the grid element. Filtered totals are not published.

### Viewport outputs and editing events

`rowHeaders`, `rowResize` and `selfDragRows` enable their respective row affordances. `sortedBy` and `filter` are read inputs. For a windowed store, `windowInfo` and `loading` describe provider state, while bound `viewport` writes requested `{start, count}` and `sortRequest` writes an ordering request. Wire these outputs to the intended store/provider rather than loading every record in response to scrolling. A resident Bag, a cached remote selection and an authorized database query have different capabilities. Neither the grid nor an ordinary endpoint implies SQL or Asqueel access.

Enable local editing with `column(..., edit=True)` or an editor-options dictionary. Cells use ordinary Source controls and share the enclosing form session; a standalone editable grid owns its session. For a Boolean, `column("visible", dtype="B", edit_live=True)` toggles the value on click, tap or Space without selecting the row. A binding such as `edit_live="^.quick"` reads the flag at activation. Flat editor options override matching keys in `edit`. Locked cells cannot toggle. Double-click or Enter/F2 opens a cell; Enter confirms, Tab/Shift+Tab moves and Escape discards unfinished text. Scrolling can release editor DOM while preserving drafts, validation errors and pending checks in the session. Local `load`, `accept` and `restore` do not save database records. This remains a development-preview contract: remote-window editing, autosave, undo/redo and DB writes are not supplied by this local editing slice. See [forms and grids editing](340-components-and-collections-guide.md#gc-340-110).

Use `editDisabled` to prevent editing specific cells. For example, a column
configurator can disable the total checkbox for text fields:

```python
columns.column("totalize", dtype="B", edit=True, editDisabled="^#ROW.locked")
```

Set `locked` to a Boolean on every row. Only an explicit false unlocks a
pointer-controlled cell. A literal true disables the editor for the entire
column. Tab and Shift+Tab skip locked cells. Vertical editor navigation
stays in the column. A newly locked cell closes its editor. Normal validation
and draft tracking still apply to the underlying data.


#### Saving edited rows

For a standalone resident Grid, declare the page endpoint and the Save slot:

```python
frame = pane.frameGrid(datapath="order", storepath=".rows", rowMode="values",
                       saveMethod="saveLines",
                       toolbar="addrow,delrow,*,gridsemaphore,saveChangedRows")
frame.grid.struct().column("quantity", dtype="L", edit=dict(validate_min=1))
```

The `grid:saveChangedRows` command calls `saveChangedRows()` on the Grid
Source. It flushes drafts and validates before sending a single RPC to
`saveLines(self, changeset)`. Invalid drafts and empty changes produce no
request. Inside a Form with a store, omit the Grid's `saveMethod`. Saving
then uses the Form store for the entire record, including its lines.

Use `getChangeset()` on the Grid Source to inspect a detached Bag of committed
edits across the resident store, including rows hidden by filters. Empty groups
are omitted. Each row keeps its local label as `rowId`.

| Group | Row payload |
| --- | --- |
| `inserted` | All stored fields of the new row. |
| `updated` | Changed fields with their previous values in `_loadedValue`. |
| `deleted` | Null value with the original key on the row. |

Existing rows use the original `_pkey`, or their label when no key was supplied.
The application endpoint authorizes and validates writes and chooses persistence.
Return one Bag with two child Bags, even when empty. In `insertedRecords`, map
each new row label to its assigned key. In `wrongUpdates`, use the original
primary key of each conflicting update as its label.

Successful rows advance to the submitted values. Conflicts and edits made while
saving remain pending. A retry sends only the remaining changes. A rejected
request leaves all pending edits intact.

### `searchBox` and `frameGrid`

Use `searchBox` for the grid's filtering UI. It requires a FrameGrid target resolved through Source context; it is not a free-standing text field with a `value` binding. The Python `frameGrid(...)` composition exposes `.grid`, `.top`, `.bottom`, `.left` and `.right`; put the search control in its toolbar. `frameGrid` is a helper, not another widget tag.

`frameGrid(...)` routes its keywords by list. An unprefixed keyword that the grid declares as a parameter (`footer`, `rowHeaders`, `rowResize`, `selfDragRows`, `sortedBy`, `filter`, `columnFilters`, `selectionMode`, …) or as a parameter family (`selected_<field>`) goes to the grid; `storepath`, `rowMode` and `structpath` also go to the grid. Every other keyword (`datapath`, `node_label`, `id`, `height`, style attributes, …) goes to the frame, as does a name that the frame also accepts. `grid_<name>` forces any attribute onto the grid (for example `grid_datapath`, `grid_height`, `grid_class` or a style attribute) and `frame_<name>` onto the frame; the prefix is removed. Giving the same name twice (`footer` and `grid_footer`, `storepath` and `grid_storepath`) is an error. `grid_node_label`, `grid_frameTarget` and `grid_nodeId` are errors because frameGrid composes those grid attributes. The list follows the grid's declared parameters, so a new grid parameter is routed without changing `frameGrid`.

```python
frame = pane.frameGrid(storepath=".rows", rowMode="values", datapath="orders",
                       footer=True, rowHeaders=True, grid_class="compact", frame_height="300px")
```

`frameGrid(...)` also composes toolbar tools, using options on the frame. Each tool is a toolbar `menuline` with a command of the `grid` namespace, delivered to the frame's target grid:

- `export=True` (`grid:export`): an Export button that opens a dialog, as the legacy export slot. The dialog asks the file name (`downloadAs`, default the grid label), the format, the CSV separator (`csv_colseparator`, default `,`) and the rows (`scope`). With a `hierarchical` first column, it also asks `closedBranches`. A list such as `export="csv,json"` restricts the formats of the dialog. The file name is cleaned as in legacy: spaces, `.` and `/` become `_`, the name has at most 64 ASCII characters, and the format extension is added once. Shift+click exports at once with the default values (legacy `skipOn='Shift'`). Formats: CSV (column captions, then the values as the grid shows them); JSON (an array of objects keyed by field with raw values, converted as the groupBox Copy JSON); TYTX (a typed Bag of the rows); XML (the same Bag under a `GenRoBag` root, values as text without type markers); Excel (an XLSX sheet with bold captions and typed number, date, boolean and text cells, written by the `write-excel-file` engine loaded on first use). TYTX and XML keep the row labels; values rows become nested Bags, attribute rows keep their fields as attributes.
- `printRows=True` (`grid:printRows`): a Print button that opens a dialog. The dialog asks a title (`print_title`), the orientation (`orientation`: `V` vertical, `H` horizontal, legacy print_gridres values) and the rows (`scope`, `closedBranches`). The rows print as a plain table.
- Rows of export and print (`scope`): `all` (every row of the store, in view order, without the filter), `visible` (the rows of the current filter, in view order) or `selected` (the selected rows, offered only when rows are selected). The default is `selected` when rows are selected, else `visible`, as legacy `currentData`. With `hierarchical`, the rows of open branches only; `closedBranches` adds the rows of closed branches, in tree order. Virtual branch rows are never exported or printed. Legacy has no `closedBranches`: it exports the rows of open branches only.
- A publication of `grid:export` or `grid:printRows` with the parameter `ask` false skips the dialog. Its parameters replace the default values.
- `chart=True` or a chart type such as `chart="bar"` (`grid:chart`): a Chart tool that opens a chartPane of the rows. It requires the frameGrid's own `datapath`.
- `advancedTools=True`: an "Advanced tools" menu. It contains `grid:lineNumbers`, which shows or hides the row numbers (`rowHeaders`; a `^` pointer writes Data, a literal changes the grid Source), and repeats Export and Print when they are enabled.
- `addrow=True` (`grid:addrow`): appends a row to the store Bag; `addrow_defaults` gives its initial values. Formulas, totals and the editing session see it like any other row change.
- `gridsemaphore=True`: an `editingStatus` in the toolbar. The frame becomes the form whose session the grid uses, so it requires the frameGrid's own `datapath`.

- Use the toolbar captions *New row* and *Delete*, or set `addrow_label` and `delrow_label`. Delete is disabled while the selection is empty. For small editable grids, `delrow="row"` puts a trash button on each row. It removes that row through the editing session and works with selection disabled. The tooltip and accessible name use `delrow_label` when supplied.
- `duprow=True` (`grid:duprow`) appends a copy of each selected row with a new identity; `delrow=True` (`grid:delrow`) removes the selected rows. Both go through the store Bag, so formulas, totals and the editing session react.

The toolbar is always composed, so `frame.toolbar` can receive items. With no search, no tool and no added item it is empty, and the base theme hides it: it takes no space above the grid.

`addrow`, `duprow`, `delrow` and `gridsemaphore` require at least one editable column; `duprow` and toolbar deletion also require a selection mode. Otherwise the grid reports an error when it configures. Batch assignment is not available.

<a id="gc-445-toolbar-slots"></a>
### Order the toolbar and offer row presets

`toolbar` lists the entries of the existing top bar in display order.
Omit it to keep the order provided by the individual frameGrid options.
An application Page can include its own `slot_<name>` methods alongside
the standard entries. Use `*` for flexible space, `|` for a separator
and a number for a fixed gap.

```python
orders = pane.frameGrid(
    datapath=".orders", storepath=".rows", rowMode="values", selectionMode="multi",
    toolbar="addrow,duprow,delrow,|,gridsemaphore,*,configurable,searchOn",
    addrow_label="Add product",
    addrow_defaults=[
        ("Single unit", {"quantity": 1}),
        ("Box of twelve", {"quantity": 12}),
    ],
)
columns = orders.grid.struct()
columns.column(field="name", name="Product", edit=True)
columns.column(field="quantity", name="Quantity", dtype="L", edit=True)
```

| Purpose | Slots | Behavior |
| --- | --- | --- |
| Edit rows | `addrow`, `duprow`, `delrow` | Append a row, duplicate the selection or remove it. Use an editable column. Choose either the delete slot or `delrow="row"`. |
| Configure the Grid | `configuratorPalette` | Edit column records in a linked memory Form and drag rows to reorder. |
| Choose columns | `configurable` | Select visible declared columns or restore the original layout. |
| Find rows | `searchOn` | Search across columns, or narrow the choices with e.g. `searchOn="Product:name,Quantity:quantity"`. |
| Save edits | `saveChangedRows` | Validate and save the Grid or its containing Form. |
| Track edits | `gridsemaphore` | Display the editing session in the frame's own datapath. |
| Output | `export`, `printRows` | Open the existing dialogs. Use e.g. `export="csv,json"` to restrict the formats. |
| Tools | `advancedTools`, `chart` | Show line numbers and enabled output commands in a submenu, or open a chart. Chart requires a frame datapath and the chart collection. |

With no defaults, `addrow` inserts an empty row. With one mapping, e.g.
`addrow_defaults={"quantity": 1}`, it inserts directly. With a nonempty
list of caption and mapping pairs the button opens a menu. Only the chosen
entry issues `grid:addrow` to the central Grid. Both `values` and `attributes`
row modes work. JavaScript uses arrays of pairs, for example
`addrow_defaults: [['Unit', {quantity: 1}], ['Box', {quantity: 12}]]`.
The presets are static. A legacy menu path or a Bag of menu choices is
outside this interface.

<a id="gc-445-grid-picker"></a>
### Pick records from a resident Bag

Use the `picker` slot to add several records to an editable grid. Give the
surrounding pane its own datapath. In this example `.catalog` and `.rows`
are resident Bags in that scope.

```python
frame = pane.frameGrid(
    storepath=".rows", rowMode="values", height="320px",
    toolbar="picker,delrow", picker="product_id",
    picker_storepath=".catalog", picker_identifier="id",
    picker_columns="code,description,unit_price",
    picker_searchOn="code,description",
    picker_filter=dict(columns=["status"], dtype="T", value="^active$"),
    picker_mapping={"description": "name"},
    picker_defaults={"quantity": 1}, picker_nodup=True,
)
cells = frame.grid.struct()
cells.column("product_id", name="Product")
cells.column("name", name="Description")
cells.column("quantity", name="Quantity", dtype="L", edit=True)
```

The catalog can store fields in row attributes or in a Bag per row.
Supply a unique identifier for every candidate. The picker copies defaults,
maps each source field to its destination and writes the identifier to the
field named by `picker`. The optional filter takes the Grid filter definition.
Search narrows the visible choices. Check rows with Space or a tap, then
choose **Add** to keep the palette open or **Add and close** to finish.
Dragging a checked row transfers the same set and keeps the palette open
for further drops. Cancel drops
pending selections. Earlier additions stay in the local editing session.

The picker excludes assigned keys when it opens and checks them again
before insertion. Use `picker_nodup=False` for repeated entries. The page
owns row calculations, relation loading and saving. The picker uses the
grid drop target and cannot share it with another drop handler.

<a id="gc-445-groupable"></a>
For an Asqueel virtual selection with a declared grouping field, set
`groupable=True` on a frameGrid with its own `datapath` and `table`.
The left toolbar button opens the group and count columns. The frame
binds to the store's `selection_groups` automatically. Do not bind a
second copy in the page. The right field tree uses `configurable=True`.
Drag a simple field from the tree onto a column heading to place it
before or after that column. In the grouped grid, choose the aggregation
and confirm. Cancel leaves the grouping unchanged. Only fields available
to the server's report can be grouped. Project many-side fields with an
aggregation first. On touch screens, hold the field briefly before moving
it. Moving immediately scrolls the tree.

Right-click a cell or header, or hold still on touch, for the standard
Grid menu. An explicit default menu replaces it. Modified menus remain
available. Export and Print use the Grid commands. Line numbers toggles
row headers unless resizing requires them. Configure grid and Chart follow
the frame tools. Search filters resident rows when there is no search box.
Clear the search text to restore the previous set of rows.

With the standard menu, drag a header outside the Grid onto free space
to hide a column. This keeps the field in the structure and the query.
Right-click the Grid and choose Add column to see hidden columns. Select
one to restore its place or drag it onto a header to choose its position.
The last visible column stays in the Grid. On touch, hold a header before
dragging and hold a cell to open the menu.

Copy cell uses the displayed text. Copy selected rows writes a typed TYTX
Bag. Paste rows needs an enabled New row command and editable columns.
It appends new rows with the frame defaults and copies only writable
fields. A read-only report never offers Paste rows.

Use `frameGrid(configurable=True)` for the default Columns button or place
`configurable` in an explicit toolbar. The dialog lists declared columns with
their group labels. Restore resets visibility, order and widths for the shared
structure. Finish editing and clear affected filters before hiding columns.
Visibility is a display preference. Never send restricted data to hide it here.
This control neither fetches related fields nor saves user views.

#### Configure a Grid

Use `frameGrid(configuratorPalette=True)` or include `configuratorPalette`
in the toolbar. Both slots can coexist. Each command targets the central
Grid of its own frame. Keep the primary and grouped Grid on separate
`structpath` addresses so applying changes to one leaves the other intact.

The gear menu on the right provides **Edit**, **Save view**, **Load view**
and **Delete view**. Edit opens the current layout. Closing the editor leaves
the changes in place. Save view explicitly writes a named snapshot. Deleting
a snapshot leaves the current layout in place.

* **Columns** supports inline edits and clickable checkboxes. Use the
  pencil for the linked Form with a memory collection. Open **Cell styles**
  for text, background and typography. Edit width (such as `12em`) inline.
  On flat resident data, use sort priority 1 for ascending or -1 for
  descending, then 2 or -2 for a second key. Zero clears a key.
* The column dialog has **General**, **Appearance**, **Advanced** and **Range** tabs.
  Advanced edits the column title, footer text and footer format. A total
  replaces the footer text. Set `footer=True` on the frame to display totals.
  A rejected format leaves the applied layout and sorting unchanged.
  In Range, add one row per condition. Double-click the condition to enter
  `value > 50000`, then choose text or background colors, bold or italic.
  Here `value` is the current cell. Refer to other declared fields by name,
  for example `quantity > 100 && category == 'clothing'`. The condition
  parser extends the arithmetic grammar with comparisons, quoted strings
  and logical operators. It does not execute calls or property access.
  Matching rules combine in order, with later styles overriding the same
  property. Save the column to update the Grid, then save the view to
  retain these rules in this browser.
* **Formula** follows **Heading**. Double-click a calculated expression
  to edit it inline or use the pencil to open the form. Ordinary fields
  have no inline formula editor.
* Use **+** for a calculated field. Enter a unique field and heading.
  Choose N, L or R for arithmetic such as `gross_total - vat_total`,
  T for text such as `customer + ' invoice'`, B for a comparison such as
  `total > 10000`, or D for a date field reference. The **Field** menu
  inserts a reference at the cursor. These expressions are parsed as data.
* Hold Shift and press a column or group heading for a moment to edit it.
  A short Shift click still adds a sort key. A windowed grid with a bound
  `sortRequest` sends the ordering to its provider. Calculated expressions
  cannot be used as remote sort keys.
* **Copy Python** writes Python code that recreates the validated structure
  as a Bag named `structure`. It includes groups and ranges. Invoice records
  and the current sort order are outside the structure.
* **Save** updates this Grid immediately. Drag a row to change column order
  or use **−** to remove the selected column. Closing retains current changes.
  **Save view** persists a named layout in this browser for this page and Grid
  when the page does not specify a service.
* Set `viewStore` on FrameGrid to the name of a page data method. The method
  receives `grid` and `action`. The host supplies the authenticated user and
  the page. Validate the grid against that page. Never accept a user or page
  from the caller. Return a JSON string for `list` (entries with `name`,
  `favorite`, `default`) and `load` (the layout named by `name`). Accept
  `save` with `name` and a JSON `layout`, `delete` with `name`, and `favorite`
  or `default` with `name` and boolean `enabled`. Only one view can be the
  default per user, page and grid. The grid loads that view at startup.
  A configured service never reads or writes local views.
* Select **Subtotals** on a nonnumeric column to close each consecutive run
  of equal values in view order. The sum uses the columns marked **Total**.
  With a paged selection, `selection_totals` receives `subtotal` (field names),
  `start` and `count`. The server verifies the revision and returns
  `subtotals` keyed by zero-based closing position. Each entry is a list of
  fields and their values in total plan order. A group can span pages.
* A DB field drop passes `shiftKey` to the optional named Logic handler
  `onDroppedColumn`. The handler receives the destination column, placement
  and field metadata, including the source `treeNode`. With Shift, the tree
  supplies `fieldcellattr` for single fields. This contains presentation
  attributes only. The server verifies projections and aggregations.
* **Column sets** defines a code and heading. Assign the code to adjacent
  columns using the inline selector. **Styles** controls the shared heading.
  **Cell styles** sets defaults for the member cells. A column's own styles
  override those defaults. Click the style summary or **…** to edit.
  Use the color picker or enter a value such as `rgba(255,107,107,0.3)`.

<a id="gc-445-sub-bag-cell"></a>
#### Edit a nested Bag in a cell

Use `subBagCell` inside a Grid's inline `struct` or `colgroup` for a field
whose value is a Bag. A regular Grid or a frameGrid with resident
`rowMode="values"` rows can use it independently of the configurator.

```python
grid = pane.grid(storepath=".people", rowMode="values")
columns = grid.struct()
columns.column("name", name="Name")
address = columns.subBagCell("address", name="Address", width="18em")
address.textbox(value="^.city", lbl="City")
address.textbox(value="^.postcode", lbl="Postcode")
```

The cell summarizes populated values. Click the summary or the ellipsis
to open the controls. Their relative paths start at the selected row's
`address` Bag. For example, editing City in row `p1` writes to
`.people.p1.address.city`. Escape closes the popup. Committed changes
remain in Data. The popup does not save to a server. It belongs to its
Grid, including inside a linked Form. The Grid configurator uses this
same declaration for column styles, both column set styles and range styles.

<a id="gc-445-cell-template"></a>
#### Show several fields in one cell

Put one `cellTemplate` inside a `column` to show Source content in its cells.

```python
columns = pane.grid(storepath=".people", rowMode="values", variant="list").struct()
person = columns.column("name", name="Person", width="16rem").cellTemplate(fields="handle")
person.div("^.name", font_weight="600")
person.div("^.handle")
columns.column("workspace", name="Workspace")
```

Relative pointers start at the row. Use `^.handle` with `rowMode="values"`
and `^.?handle` with `rowMode="attributes"`. List in `fields` each other field
that the template reads. These fields need no column. An undeclared field is
an error. Code in an `action` is not checked.

The column field stays the only source for sort, filter, search, export, print
and editing. Conditional styles apply to the cell and are independent of the
template. Text in the template selects the row. A link, button or input in the
template owns its clicks and keys. Give each action a name that identifies its row.

The Grid mounts the template for each rendered row. It releases the template
when the row leaves the window. Keep all state in Data. The template does not
accept `id`, `nodeId`, default values or data elements. It requires an inline
`struct`. A hierarchical or check column does not accept a template.

`variant="list"` is a separate choice. It changes the presentation only and
also works without templates. See [Grid list presentation](096-themes-and-css.md#gc-096-grid-list).

<a id="gc-445-cell-ranges"></a>
#### Conditional cell styles

Declare named rules on the column. The same rules appear in **Range**.

```python
columns = grid.struct()
columns.column("total", range_low="value<1000", range_low_color="red",
               range_high="value>10000", range_high_color="green")
```

Use `range_<name>_condition` for names containing underscores, for example
`range_large_order_condition="value > 10000 && quantity > 20"` with
`range_large_order_font_weight="bold"`. Rules use the expression parser
described above. Each matching rule overrides only its own properties.
Supported suffixes are `color`, `background`, `font_size`, `font_style`,
`font_weight`, `font_variant` and `font_family`. Range width is ignored.

A grid with pending edits or a filter can refuse to hide an affected
field. The core owns the current layout. A page handling the Grid's
`selfsubscribe_configuratorPalette` command supplies its own editor for
server-side grouping and persistence.

### Row selection

`selectionMode` is `none`, `single` or `multi` (default). In `single` mode a click selects a row and Up/Down move the current row. In `multi` mode Ctrl/Cmd+click toggles a row, Shift+click selects the range from the anchor row, Shift+Up/Down extend it and Ctrl/Cmd+A selects every visible row. Double-click, Enter and F2 still open a cell editor; while an editor is open the arrow keys move between editors and do not change the selection. Selected rows carry `aria-selected="true"` and the `selected-row` part; a `multi` grid has `aria-multiselectable`.

The identity of a row is its node label. Each publication path is written only when declared, with the legacy meaning: `selectedId` (current row identity), `selectedIndex` (its view index), `selectedLabel`, `selectedPkeys` (list of the selected identities), `selectedRowidx` (their store positions, comma-separated), `selectedNodes` (a Bag of the selected rows with a `count` attribute), `selectedRowData` (a Bag with the current row values) and `selected_<field>` (distinct values of the field, comma-separated). The grid writes the selected row count to `.selectionLength` relative to its datapath context, when it has one (a `datapath` on the grid or on an ancestor); a grid without a datapath context does not write it. The grid publishes `onSelectedRow` with `idx`, `selectedId` and `selectedPkeys`. A sort keeps the selection; a row excluded by a filter or removed leaves it. The published selection, like formula results and totals, is never an editing-session change. `frameGrid` sets `selectedId='^.selectedId'` when it has its own `datapath`. `selected_<field>` is a parameter family declared by the grid, so `frameGrid` routes it to the grid without a prefix.

```python
frame = pane.frameGrid(storepath=".rows", rowMode="values", datapath="orders",
                       export=True, printRows=True, advancedTools=True,
                       addrow=True, addrow_defaults={"quantity": 1}, duprow=True, delrow=True,
                       gridsemaphore=True, selectionMode="multi", selectedPkeys="^.selection")
```

`searchLiteral=True` treats text punctuation literally instead of as a regular expression; accepted queries keep their original text. The column-filter popup uses this same searchBox and its shared theme CSS inside a frameGrid, without a separate input or search handler.

The column caption is an external Labelbox menu, not part of the input capsule. It uses the shared `lbl_value`/`lbl_values` mechanism.

`searchOn=True` exposes the available columns. An explicit column list can restrict choices; unknown fields are rejected. Typing applies filtering after a short pause and Enter applies immediately. Escape or the clear button clears it, and changing column clears the query. Invalid/incomplete expressions report an error and preserve the last accepted filter. Bind `searchTime` if the application wants the measured filter duration; this is an output, not the search text. The active view owns filtering and supplies the rows, so this control does not independently issue application database requests. Start with [grid composition and store responsibilities](445-grid.md#gc-445-start).

## Show a path in the first column

Set `hierarchical` to the path separator on the first column of a resident Grid.
For example, the following structure presents `Colors/Surface/Primary` as three
levels and shows the value of the same record in the second column.

```python
columns = pane.grid(storepath=".rows", rowMode="attributes").struct()
columns.column("path", name="Variable", hierarchical="/")
columns.column("value", name="Value")
```

The Grid orders its resident collection view by the complete path, ascending, on load. This fixed order also applies to replacement records and overrides `sortedBy`. Header clicks, keyboard sort and manual row dragging cannot change it. Other Grids sharing the same Bag keep their own order. Keep presentation metadata in separate fields from the path.

A path segment with children has a disclosure button. Click its arrow or
press Enter or Space to toggle it. Clicking a real row caption selects the row
when selection is enabled. Set `hasChildren=True` in the path metadata to
display the arrow before children arrive. Subscribe to `onToggleBranch` for
`path` and `opened`. When a path opens, the host can load its direct children
and update the rows and metadata at the same address. Keep paths stable within
a result and invalidate old paths when the query changes.
 Ancestors missing from the records appear as unselectable group
rows. Expansion belongs to each Grid and survives replacement of the rows Bag
at the same address. It never writes group rows into Data. Both row modes work.
A windowed provider cannot supply a complete hierarchy.
""",
    "chat": """
## A live Source viewport and a conversation composition

`chatMessages` is the collection's browser widget: a scrolling container for live Source message children. It allows ordinary Source content and declares no component-specific value, provider or send parameters. Its log role and polite live announcement support conversation reading. Choose it alone when the surrounding application already owns the composition; choose the `ChatPane` helper in Python or JavaScript when you need the provided message area, composer, status and toolbar.

```python
from gramlot import ChatPane

chat = ChatPane(root, datapath="assistant", chat_id="main", height="480px")
chat.frame.top.strong("Assistant")
```

`ChatPane` requires `datapath`. It builds real Source controls and initializes conversation, draft, pending/error and attachment state in that Data scope. `.frame`, `.composer`, `.messages` and `.toolbar` expose those existing containers for composition. By default the frame has no top region until the page authors content in `.frame.top`; without a height, that region takes the height of its content. `chat_id` is a literal identifier starting with a letter and continuing with letters, digits or underscores. Separate panes need separate datapaths and IDs; the companion `ChatPageStore.chat_ids` must allow those IDs. The default allowed conversation is `main`.

### Review application history

To show analysis steps alongside a chat, replace the chat declaration in the setup example with these lines.

```python
chat = ChatPane(root, datapath="assistant", height="480px", history=True)
chat.topTools.checkbox(value="^.hideDetails", lbl="Hide details")
chat.history.div("Filtered orders by region")
chat.history.div("Region = North", hidden="^.hideDetails")
```

Chat opens first. Select History to see the steps in place of the messages and composer. The Hide details control remains in the top bar in both views. The application can bind its own history records and controls here. Switching back to Chat reveals the same messages and draft. The composer toolbar (`chat.toolbar`) belongs to Chat only.

### Model selector

Pass `models` to add a model selector to the composer toolbar, beside the attachment button. `models` maps each model value to its caption, in display order: `ChatPane(root, datapath="assistant", models={"haiku": "Haiku", "sonnet": "Sonnet"})`. In JavaScript, pass the same object: `new ChatPane(root, {datapath: "assistant", models: {haiku: "Haiku", sonnet: "Sonnet"}})`. The selector writes the chosen value to `.model` in the chat Data scope. The first model is the initial choice. The selector is disabled while a request is pending. `.modelSelector` exposes the select Source node; it is None (null in JavaScript) without `models`. Each request carries the chosen model to the server: read `self.request_model` in `process_message`, or `model` in the `processMessage` context. Without a selector the value is None (null).

### Sending requires Logic delegates, a PageStore and WebSocket

The Page Logic module delegates `chatRender`, `chatSend`, `chatDraftKey`, `chatCompleted`, `chatReset`, `chatResize`, `chatPickAttachments`, `chatRenderAttachments` and `chatRemoveAttachment` to the exported core functions. Controllers react to conversation changes, render Source children and update status; conversation state stays in Data/Source. This delegation is required wiring, not a second message store. The composer writes its draft through ordinary bindings and disables sending while pending, while picking attachments, before the conversation is ready, or when neither text nor attachments are available.

In the composer, Enter sends the message and Shift+Enter inserts a new line. `chatDraftKey` handles the composer's `keydown`: Enter without modifiers calls the page Logic `chatSend`, so the send button's conditions apply. When sending is not allowed (pending, picking attachments, conversation not ready, or no text and no attachments), Enter does nothing and inserts no new line. Enter that confirms an input-method (IME) composition never sends. The send button's tooltip names the Enter shortcut.

ChatPane uses `dataBinder`, which requires a PageStore WebSocket. Enable the host capability explicitly: for example, Uvicorn `create_application(pages, websocket=True)`. The default HTTP-only application cannot run this composition.

A Python PageStore subclassing `ChatPageStore` supplies processing. Its default `async def process_message(self, text)` echoes text; override it for application behavior. The method must be async. Return a string or Gramlot SourceBag, not HTML or a plain Data Bag, or return None after writing the reply.

When the request arrives, the store shows the user message and an empty assistant message at once. `self.reply_node` (JavaScript `this.replyNode`) is the node of that assistant message. To show a reply in parts while the model writes it, write the node through `run_sync`, the store's way to change Data from async code: `await self.run_sync(self.reply_node.set_value, reply)`. JavaScript writes the same line with `await this.runSync(() => this.replyNode.setValue(reply))`. `process_message` runs outside the store lock, so other operations of the page continue while the model writes. The requests of all the chats of a page run one at a time, in arrival order. When a request fails, the assistant message keeps the parts already written and the composer keeps the draft. Closing the page cancels the running request. Build a SourceBag with `self.source_builder()`: in a PageStore opened by GramlotServer it returns a new builder with the collections of the page already loaded, as for `@source` methods, so the store imports no collection. During processing, `request_attachments` exposes the active request's attachments, `request_model` the selected model, and `await self.feedback(text)` updates transient status. The status row shows `chats.<chat_id>.feedback` whenever it is not empty, also after the request completes. An application that answers later, for example from a thread, writes `chats.<chat_id>.feedback` in the PageStore Data and clears it when the answer is complete. Applications own provider integration, credentials, authorization and persistence. There are no provider or temperature widget parameters, and selecting the collection does not supply an AI service.

Use the complete [ChatPane, Logic and PageStore example](465-widget-examples.md#gc-465-setup-chat) when assembling the page. It needs the chat and layout collections and the normal supporting controls. A file-only export cannot execute this Python PageStore; a viewport appearing successfully does not establish that sending has a working backend.
""",
    "grouplets": """
## Choose a plain fragment host or a card

`grouplet` hosts reusable Source content through the existing remote binding. Use it when the parent layout supplies all visual framing. `groupletCard` adds a title, optional folding, a checkbox, actions and an in-card Markdown guide. Both accept ordinary Source children and a read-bound `remote` endpoint name. A relative `datapath` lets the same Source-building method bind different records without duplicating its implementation.

```python
root.groupletCard(title="Billing", remote="address", datapath="billing",
                  collapsible=True, collapsed="^.folded")
```

Implement `address` as a Page method decorated with `@source`; inside it, controls such as `pane.textbox(value="^.city")` resolve against that instance's Data scope. Include the collections used by those controls. The existing [remote Source mechanism](099-remote-content.md) owns requests, replacing children and cleanup. Do not add parallel requests in DOM lifecycle hooks. Neither fragment host establishes database loading or a save operation.

### Card state and user actions

`title` and `checkboxLabel` are read-bound internationalizable text. `chromeSide` accepts only `top`, `left` or `right`. `collapsible` enables folding; `collapsed` reads and writes the folded state, so bind it when the application needs that state in Data. `checkbox=None` hides the checkbox, whereas `checkbox=False` displays an unchecked control. Its two-way binding writes user changes. These states do not themselves define record acceptance or persistence.

`delitem=None` hides Clear, `False` shows it disabled and `True` enables it. Clear asks for confirmation and works through Source/Data bindings. It clears direct, untransformed reactive `value` pointers within the card's Data scope, preserving bound card checkbox/collapse state; it does not scrape DOM fields, remove the remote fragment or delete an application record. Do not rely on it as a general reset of unrelated Data or an undoable form operation.

`doc` reads Markdown for the card's information popup; empty text hides the information button. User changes to folding and checkbox state use their declared writeback, while `remote`, `title`, `chromeSide`, `collapsible`, `delitem` and `doc` remain read inputs. There is no additional public completion or save callback declared for these widgets. Use ordinary Source controllers for application behavior that follows bound Data changes. The [card guide](455-grouplets.md#gc-455-start) describes these controls; full form/save lifecycles and legacy GroupletForm APIs are separate responsibilities and must not be inferred from a card.
""",
}


COLLECTION_EXPLANATIONS.update({
    'charts': """### Data and configuration

Keep the original rows at storepath and configuration at configpath. Attribute rows and value rows
use their explicit rowMode. Bind selected measures, colors and axes through the configuration Bag.
A gridId links the chart to an existing grid view, so filtering remains the grid's responsibility.

### Engines and time

The configurator offers the types implemented by each adapter. Changing engines keeps the original Data. Playback uses prepared calendar snapshots with stable domains;
previous and empty policies distinguish missing periods. Disposal stops playback and subscriptions.

### Plotting a signal with uPlot

Choose **Bars** to compare harmonics or **Lines** to follow a waveform. For example, under a
container with its own datapath, bind one numeric array and the style Bag for its measure.

```python
pane.dataSetter(".samples", [1.0, 0.55, 0.22, 0.08])
pane.dataSetter(".styles", Bag(dict(level=Bag(dict(axis="left", color="#2879ab")))))
pane.chartView(engine="uplot", chartType="bar", rowMode="samples",
               storepath=".samples", captionField="harmonic", valueFields="level",
               seriesOptions="^.styles", sampleStart=1, sampleStep=1,
               sampleMin=0, sampleMax=1, axes=False, legend=False, height="180px")
```

Replacing `.samples` updates the canvas. The bounds keep the amplitude scale fixed. Bars
start at zero and extend the visible X range by half a step on each side, so both end
bars stay whole. A sample array holds one finite measure. For several measures, use
rows in a Bag. The bars of each row appear side by side.

For **Lines**, **Area** and **Bars**, supply distinct increasing numbers or dates.
Text and Boolean categories use ordinal positions in row order. **Scatter** accepts
unordered numbers or dates, including repeated positions. A null measure in a row
leaves a gap. A line can bridge gaps with `spanGaps=True`.

In chartPane, open **uPlot options** to set the scales, line style, time zone and cursor.
For a chartView bind `engineOptions="^.options"` to a Bag in the same block.
The following settings belong to that Bag.

| Setting | Effect |
| --- | --- |
| `xScale` | Use `linear`, `ordinal` for equal spacing, or `log` for positive numeric X on lines, areas and scatter. |
| `leftScale`, `rightScale` | Use `linear`, `asinh` or `log`. A logarithmic scale requires positive values and bounds. Bars need a zero baseline. |
| `timeZone` | Set an IANA name such as `Europe/Rome` for date labels. |
| `syncKey`, `focusProximity` | Give charts the same key to share the X cursor. Set a focus distance in pixels to highlight a nearby series. |
| `bands` | Each child Bag names `upper` and `lower` measures on one axis and a CSS `fill` colour. Use aligned lines or areas. |
| `xFields` | Map each measure to its X column in a child Bag. Unmapped measures use captionField. Use numeric or date columns of one kind for lines, areas or scatter without fixed domains. |

In `seriesOptions`, each measure keeps its axis, colour and caption. Choose `path` as
`linear`, `stepped` or `spline` for lines and areas. Set `width` in pixels, `dash`
to a list of stroke and gap lengths, `fill` to a CSS colour, `points` to a Boolean and
`size` to the point diameter. Scatter uses `size` and `fill`. Bars use `fill`.
Changing the configuration rebuilds the plot. A data refresh can reset a manual zoom.

### uPlot hooks and plugins

uPlot provides hooks that run when a plot is ready, after each draw and when the
plot is destroyed. A plugin can combine these hooks, for example to draw a
threshold marker again after a resize and release its resources when the chart closes.

As with the other engines, Gramlot keeps this code inside the adapter. A page
cannot register hooks or plugins through `engineOptions` or `seriesOptions`.
A future extension could let a page name a method in its Logic to supply a plugin
or respond to a hook. This is a design possibility only. There is no setting
for it in the current chart API.

### Legend and colours

The legend shows by default. Set `legend` to false to remove it, for example for one series.
With uPlot the plot then takes the full height of the chart. The chart reads its colours from the
theme tokens at each draw: `--gramlot-surface` for the background, `--gramlot-ink` for the text,
`--gramlot-text-secondary` for the axes and `--gramlot-border` for the grid. A page without these
tokens draws a white background with dark text.

### Axes

The X and Y axes show by default. Set `axes` to false to remove them, for example for a small
signal chart. Each engine then draws no axis titles, tick labels, ticks or grid, and the plot takes
the whole area of the chart. A visible legend keeps its space. The parameter applies to the X and Y
axes of two-dimensional charts. Three-dimensional charts, maps, radar and parallel charts keep their axes.

### Geography

GeoJSON requires named Polygon/MultiPolygon features. The host performs matching and aggregation.
Missing territories are not zero values. ECharts geographic bars offer zero or explicitly truncated
extent baselines; their invisible range reference is a documented renderer-only exception.

### One element per chart type

Each chart type has its own element: chartBar, chartLine, chartPie, chartFunnel, chartCandlestick
and the others listed below. The element is chartView with a fixed chartType. Its attributes are the
columns the type reads. A fixed measure is its own attribute: chartCandlestick takes open, high, low
and close; chartBoxplot takes min, q1, median, q3 and max; the types with one measure, such as
chartPie, chartFunnel or chartTreemap, take measure. A type that reads a list of measures takes
measures, comma separated. The Python and JavaScript Builders reject the element without a required
attribute. A misspelt attribute is accepted by the Builders, because every element also accepts
presentation attributes: the missing column then shows the diagnosis described below. chartView with
chartType and valueFields remains for a type chosen at run time, as chartPane does.

```python
pane.chartCandlestick(captionField="day", open="open", high="high", low="low", close="close",
                      storepath=".rows", rowMode="values", seriesOptions="^.options")
```

### The syntax of a chart type

Each chart type declares its syntax: the columns it reads, the chartView parameter of each column,
how many it takes, whether it is required and whether it must be numeric. One check compares the
parameters with this syntax before any engine reads the data. Measures in excess are an error, never
dropped. A missing required column, a repeated code and a second dimension equal to the first are
errors. A chart that takes a list of measures needs at least one. A parameter the type does not
declare is not read: a configuration shared by several types keeps the values of the others.

### When a chart is not drawn

A chart that is not drawn always says why. In its place it shows an icon, one line and More info.
The red icon marks an error: the configuration does not match the syntax, the data break a rule of
the type, or the chart type is unknown. The grey icon informs: there are no rows to draw. More info
opens a dialog. For a syntax error it lists what is wrong, what was expected, what was received and
how to fix it, then what the type shows and the columns it reads. For no data it says where the rows
come from: storepath, the filter of the grid in gridId, the date field of the animation. The notice
follows the --gramlot-* theme colours; the drawn chart area stays white.

### Fixed measures in chartPane

The configurator shows the sections a type declares. A type with fixed measures shows one select per
measure (Open, High, Low, Close; the five boxplot statistics; Measure for the one-measure types). The
choice is stored in configpath.measureRoles and shared by the types that declare the same measure. An
empty measure takes the numeric column at its position. valueFields is read from these selects for
the types with fixed measures and from the measure toggles for the others, so changing type never
sends measures in excess.

### Rules of the data for each type

- All types: a series takes the caption in the seriesOptions of its measure. The legend, the tooltip
  and the axis title show this caption. Without a caption, they show the field.
- Funnel: one measure, drawn in row order; a negative value is an error, an empty one is skipped.
- Radar: one axis per measure, one polygon per row. A row with an empty measure is left out, because
  an empty vertex would read as zero. The axis runs from 0, or the lowest value, to the highest value;
  min and max in the seriesOptions of a measure fix them.
- Parallel coordinates: one vertical axis per measure, one line per row; min and max in seriesOptions
  fix an axis.
- Heatmap: captionField and secondCaptionField index the cells. Two rows for the same cell are an
  error: prepare one row per pair upstream.
- Sankey: links go from captionField to secondCaptionField. A negative value is an error; a cycle is
  an error that names its nodes.
- Candlestick: one candle per row; a row with an empty price is skipped. upColor and downColor in the
  seriesOptions of the open measure set the colours.
- Boxplot: the host supplies the five statistics; raw data is not accepted. Equal values are valid; a
  row whose values decrease is an error naming the row.
- Treemap and sunburst: a nested Bag with rowMode attributes. A node with children is a parent, its
  value is the sum of its children, so a parent carrying the measure is an error. A negative leaf is
  an error, an empty leaf is skipped. Each top-level node takes one palette colour.
- Treemap and sunburst colours: each child takes its own shade of the colour of its parent. The
  shade mixes that colour with white, more for each next sibling, so a branch keeps one hue. A node
  attribute color, written as #rgb or #rrggbb, sets the colour of that node. It is also the base of the
  shades of its descendants. color is a reserved attribute: a caption or a measure named color is an error.
- Sunburst labels: by default, a label is horizontal and shows only on a sector of 24 degrees or more.
  A label longer than 96 pixels is truncated; the tooltip shows the full name. The label Bag in the
  seriesOptions of the measure changes these values with the ECharts label keys, for example rotate,
  minAngle, overflow and width.

Only the ECharts engine draws these nine types.

### Gauge

gauge shows one number: the value of its node, a Data pointer such as ^.cpu.load. min and max set the
range. mask sets the text, with {} for the number rounded to two decimals. thresholds lists ascending
bands as value:colour pairs, for example 65:#e6a23c,85:#c23531; the band colours the needle dial, the
ring or the arc. presentation is needle, ring or arc; caption is a label under the value. An empty
value shows the information notice No value, never zero. The gauge follows the --gramlot-* theme
colours and writes nothing back.
""",
})

COLLECTION_EXPLANATIONS.update({
    'audio': """### Sample values and lifecycle

waveform contains fftSize numeric samples; spectrum contains fftSize / 2 decibel values,
clamped to minimumDb. Each output is one array value in Data. sampleRate is measured in Hz.
fftSize must be a power of two from 256 to 8192; frameRate must be between 1 and 30. minimumDb must be finite,
at least -160 and strictly below 0.
The analyser is invisible; compose controls and charts around its bindings. Starting requests
microphone permission. Stopping releases browser resources; errors clear running and write error.
This is not an audio recorder, and no persistence is implied.
""",
    'drawing': """### Original annotation Bag

annotations must point to a Bag in Data. The component reads the Bag at that address when it
draws and writes shape records there; a change inside the Bag or a new Bag at the address
redraws the surface. image changes the background without replacing the annotation store.
Without an image, coordinates use a 1000 by 1000 surface; an image uses its natural dimensions.
The toolbar is a shared menu. Its tool, color and pen size are Data values in the private area of
the drawingPane node (`_gramlot.workspace.<name>`, the `#WORKSPACE` naming rule). Removing the
component releases event handlers and Data registrations. Save annotations through the
application's own persistence contract; the drawing component does not perform a server save.
""",
})

COLLECTION_EXPLANATIONS['barcodes'] = """### Reading the printed identifier

The image includes the human-readable identifier. Some formats compute a check digit
when supplied with the payload alone. The original Data stays unchanged. To verify
a complete EAN-13, supply all thirteen digits. An incorrect check digit clears the
image. Give the symbol enough space and check the printed result with the intended scanner.
"""
