# Layout and windows

Document ID: **GC-420**.

<a id="gc-420-start"></a>
## Start here

Choose `formlet` for aligned fields, `borderContainer` for regions, `tabContainer` for selectable panels and `framePane` for reusable toolbar/content compositions. `dialog` is modal; `floatingPane` keeps the rest of the page usable.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-layout).

This example also uses the inputs collection. Distinct relative datapaths isolate each panel's Data. `title` is a child parameter projected by the tab container, not a textbox parameter. See [containers](105-components.md#gc-105-085).

Use the shared Labelbox (`lbl`, `lbl_*`, `box_*`) around HTML or components. A `trayPane` owns card geometry and selection through its `storepath` Bag; moving/resizing its DOM must retain content and bindings. [Tray workspaces](105-components.md#gc-105-970). `transformPane` metadata declares read bindings, but user gestures write simple reactive `^` pointers during interaction; `onEnd` receives final values. [Form state and editingStatus](340-components-and-collections-guide.md#gc-340-110) track local changes/errors/pending validation; accepting a local baseline is not a server save.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

<a id="gc-420-home"></a>
## Resume work from a shared Home

Use `welcomePane` for a Home that remains available after startup. By convention
the first direct `contentPane` holds the introduction and the second holds
actions. The grammar accepts arbitrary children. At narrow widths the panes
stack in reading order. In right-to-left layouts the introduction starts on
the right. Keep the toolbar, sidebar, routing and open documents in the host.

Give each instance a Data context. This example uses a decorative illustration
provided by the host. Select Notes to display its stable key below the title.

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-layout).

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

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-layout).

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

## Choose a component

- [`welcomePane`](#gc-420-welcomepane): Places an introduction beside live actions and stacks them in reading order on narrow screens.
- [`transformPane`](#gc-420-transformpane): Tracks translation, rotation and scale gestures; child Source bindings own the visual transform. Gestures write simple reactive pointers despite read-only binding metadata; onEnd reports final values.
- [`dialog`](#gc-420-dialog): A modal window containing a framePane; remains modal when collapsed or maximized.
- [`floatingPane`](#gc-420-floatingpane): A nonmodal window containing a framePane.
- [`framePane`](#gc-420-framepane): A border composition exposing top, bottom, left, right and center region builders.
- [`trayPane`](#gc-420-traypane): Data-owned arrangement of labelled live cards with selection, movement, resize, layers, rotation, zoom and snapping.
- [`formTrayPane`](#gc-420-formtraypane): Field cards with selection handles and palette-owned zoom and layer, using the shared tray geometry Bag.
- [`formlet`](#gc-420-formlet): Responsive field layout with shared label alignment.
- [`groupBox`](#gc-420-groupbox): A labelled content group with an optional scoped Data copy command.
- [`contentPane`](#gc-420-contentpane): A content area or a child region/panel of a layout container.
- [`borderContainer`](#gc-420-bordercontainer): Five regions with optional splitters, drawers and nested layouts.
- [`stackContainer`](#gc-420-stackcontainer): One selected panel at a time, without a tab strip.
- [`stackButtons`](#gc-420-stackbuttons): External page buttons for one Stack, with shared selection and close controls.
- [`tabContainer`](#gc-420-tabcontainer): Selected panels with shaped or underlined tabs on any side.


<a id="gc-420-005"></a>
<a id="gc-420-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-420-230"></a>
<a id="gc-420-shared-labels"></a>
## Labels and field presentation

lbl supplies a field label; lbl_position places it. The lbl_* and box_* style families are described in [Themes and CSS](096-themes-and-css.md).

Applies to: [groupBox](#gc-420-groupbox).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `lbl` | T or None | — | read | qualification="intl_str" | All listed above |
| `lbl_position` | T | 'TL' | read | enum=['TL', 'TC', 'TR', 'L', 'R', 'BL', 'BC', 'BR'] | All listed above |

<a id="gc-420-255"></a>
<a id="gc-420-shared-windows"></a>
## Window behavior and geometry

Dialog and floatingPane share controls, geometry and state. Their movement, resize and collapse defaults differ as shown below. Dialog remains modal, including when collapsed or maximized. See [Windows](350-menus-toolbars-and-windows.md).

Applies to: [dialog](#gc-420-dialog), [floatingPane](#gc-420-floatingpane).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `title` | T | '' | read | qualification="intl_str" | All listed above |
| `open` | B | False | twoWay | — | All listed above |
| `collapsed` | B | False | twoWay | — | All listed above |
| `closable` | B | True | read | — | All listed above |
| `movable` | B | False | read | — | [dialog](#gc-420-dialog) |
| `resizable` | B | False | read | — | [dialog](#gc-420-dialog) |
| `collapsible` | B | False | read | — | [dialog](#gc-420-dialog) |
| `maximizable` | B | False | read | — | All listed above |
| `maximized` | B | False | twoWay | — | All listed above |
| `beforeClose` | T or None | — | — | — | All listed above |
| `width` | T or None | — | twoWay | — | All listed above |
| `height` | T or None | — | twoWay | — | All listed above |
| `left` | T or None | — | twoWay | — | All listed above |
| `top` | T or None | — | twoWay | — | All listed above |
| `minWidth` | T or None | — | read | — | All listed above |
| `minHeight` | T or None | — | read | — | All listed above |
| `autoSize` | B / T | False | read | — | All listed above |
| `windowRatio` | R / L or None | None | read | — | All listed above |
| `parentRatio` | R / L or None | None | read | — | All listed above |
| `movable` | B | True | read | — | [floatingPane](#gc-420-floatingpane) |
| `resizable` | B | True | read | — | [floatingPane](#gc-420-floatingpane) |
| `collapsible` | B | True | read | — | [floatingPane](#gc-420-floatingpane) |
| `constrainTo` | Any or None | None | read | annotation={"kind": "any"} | [floatingPane](#gc-420-floatingpane) |
| `docked` | B | False | twoWay | — | [floatingPane](#gc-420-floatingpane) |
| `titlebar` | B | True | read | — | [floatingPane](#gc-420-floatingpane) |
| `detachable` | B | False | read | — | [floatingPane](#gc-420-floatingpane) |

<a id="gc-420-260"></a>
<a id="gc-420-shared-regions"></a>
## Border and frame regions

With inherited HTML `dir="rtl"`, `left` starts on the right and `right`
starts on the left. Keep the same authored region names and saved sizes.
Drawers, splitter drag and arrow keys follow the visible edges. Top and
bottom keep their orientation. Tree and menu navigation follows the same
direction. A submenu prefers the left edge when it has room.

BorderContainer and framePane share region arrangement and persistence. Child region parameters stay with each parent below. See [Containers](105-components.md#gc-105-085).

Applies to: [framePane](#gc-420-framepane), [borderContainer](#gc-420-bordercontainer).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `design` | T | 'headline' | read | enum=['headline', 'sidebar'] | All listed above |
| `persist` | B | False | read | — | All listed above |

<a id="gc-420-265"></a>
<a id="gc-420-shared-selection"></a>
## Panel selection

StackContainer and tabContainer select one child panel; selectedPage uses its page name and selected its index. See [Containers](105-components.md#gc-105-085).

Applies to: [stackContainer](#gc-420-stackcontainer), [tabContainer](#gc-420-tabcontainer).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `selectedPage` | T or None | None | twoWay | — | All listed above |
| `selected` | L or None | None | twoWay | — | All listed above |

<a id="gc-420-320"></a>
## Forms and containers


<a id="gc-420-155"></a>
<a id="gc-420-formlet"></a>
### `formlet`

Responsive field layout with shared label alignment.

Collection: **layout**. Browser element: `gramlot-formlet`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-formlet).


**Data contract.** Fields retain their own Data bindings. Resolved lbl_* and box_* defaults are inherited by descendants from the declaring scope, and explicit child values override them.


**Interaction and events.** The grid and label projection update when presentation inputs change, keeping field drafts and focus with their existing controls.


**Composition.** Place fields or nested layout children inside the formlet. columns can specify a positive integer or CSS track list. col_min_width switches to an auto-fitting grid.


**Limits and lifecycle.** Invalid numeric column counts raise an error. This layout does not create an editing session. Label measurement observers are released on detach.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `columns` | L / T | 1 | read | — |
| `col_min_width` | T or None | — | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-160"></a>
<a id="gc-420-groupbox"></a>
### `groupBox`

A labelled content group with an optional scoped Data copy command.

Collection: **layout**. Browser element: `gramlot-group-box`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-groupbox).


**Data contract.** Descendants use the enclosing Source Data scope. Copy reads the current scoped Bag. TYTX retains types and attributes, and JSON contains values only.


**Interaction and events.** With copy enabled, the header action copies TYTX and the format menu offers TYTX or JSON. The header reports clipboard success or failure.


**Composition.** Place arbitrary Source content under the labeled group. Choose bar, underline or card presentation through lbl_variant.


**Limits and lifecycle.** Copy requires a usable browser clipboard. The box disables its copy actions while a copy is pending and ignores late feedback after detaching. The heading has no collapse control or state.

Shared contracts: [Labels and field presentation](#gc-420-shared-labels).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `copy` | B | False | read | — |
| `lbl_variant` | T | 'bar' | read | enum=['bar', 'underline', 'card'] |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-165"></a>
<a id="gc-420-contentpane"></a>
### `contentPane`

A content area or a child region/panel of a layout container.

Collection: **layout**. Browser element: `gramlot-content-pane`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-contentpane).


**Data contract.** The pane has no value binding. Content and its Data scope follow the Source composition. Authored flex layout is projected into the wrapper containing the slotted children.


**Interaction and events.** The pane scrolls its content when needed. In a frame or border container the parent owns region events and chrome.


**Composition.** Accepts arbitrary Source children. Use it as a direct framePane region or as a standalone scrollable pane.


**Limits and lifecycle.** Flex projection covers direction, wrapping, alignment and gaps. Region sizing and splitter writeback are provided by the owning container.

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-170"></a>
<a id="gc-420-bordercontainer"></a>
### `borderContainer`

Five regions with optional splitters, drawers and nested layouts.

Collection: **layout**. Browser element: `gramlot-border-container`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-bordercontainer).


**Data contract.** Numeric regional width or height with a writable binding receives live splitter updates. Literal, read-only, CSS string and transformed dimensions do not gain writeback. With persist enabled, sizes can be restored by stable container id.


**Interaction and events.** Splitters support pointer and keyboard resizing. Drawer activation can call drawer_onclick with evt and show. Region events include closable_change on the child and splitter_resize on the parent.


**Composition.** Give each direct child a distinct top, bottom, left, right or center region. Side children can opt into splitters, drawers or detachment while retaining their Source content.


**Limits and lifecycle.** Splitters are always live. Invalid or duplicate regions, inconsistent size limits and persistence without a stable id raise errors.

Shared contracts: [Border and frame regions](#gc-420-shared-regions).

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

Parameters projected by this parent from its children:
| Child parameter | Contract |
| --- | --- |
| `detachable` | `{"default": false, "dtype": "B"}` |
| `title` | `{"default": "", "dtype": "T", "qualification": "intl_str"}` |
| `region` | `{"enum": ["top", "bottom", "left", "right", "center"], "required": true, "unique": true}` |
| `width` | `{}` |
| `height` | `{}` |
| `hidden` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `splitter` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `drawer` | `{"binding": "read", "default": null, "dtype": ["B", "T"], "enum": [true, false, "close"], "nullable": true}` |
| `minSize` | `{"binding": "read", "default": 0, "dtype": "N"}` |
| `maxSize` | `{"binding": "read", "default": null, "dtype": "N", "nullable": true}` |
| `drawer_label` | `{"binding": "read", "default": null, "dtype": "T", "nullable": true, "qualification": "intl_str"}` |
| `drawer_icon` | `{"binding": "read", "default": null, "dtype": "T", "nullable": true}` |
| `drawer_minimize` | `{"binding": "read", "default": true, "dtype": "B"}` |
| `drawer_onclick` | `{"inline": ["evt", "show"]}` |

The parent also reads the child attributes whose names match `^(splitter|drawer)_[A-Za-z_][A-Za-z0-9_]*$`.

<a id="gc-420-150"></a>
<a id="gc-420-framepane"></a>
### `framePane`

A border composition exposing top, bottom, left, right and center region builders.

Collection: **layout**. Browser element: `gramlot-frame-pane`.

[Window and frame composition](350-menus-toolbars-and-windows.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-framepane).


**Data contract.** Uses the border layout sizing and persistence contract. Frame regions keep their field bindings, and a nested frame keeps an independent command recipient boundary.


**Interaction and events.** Regional splitters and drawers behave as in borderContainer. Commands composed in a frame can address its own recipient.


**Composition.** Direct children are contentPane regions. Frame helpers create or retrieve Source regions without duplicating them. Compose toolbars or working content inside those regions.


**Limits and lifecycle.** There is at most one direct contentPane per region. Frame sizing and persistence follow the same validation and stable-id requirements as borderContainer.

Shared contracts: [Border and frame regions](#gc-420-shared-regions).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `icon_color` | T or None | — | read | — |
| `icon_opacity` | R or None | — | read | — |

Child grammar: `contentPane,menu`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

Parameters projected by this parent from its children:
| Child parameter | Contract |
| --- | --- |
| `detachable` | `{"default": false, "dtype": "B"}` |
| `title` | `{"default": "", "dtype": "T", "qualification": "intl_str"}` |
| `region` | `{"binding": "read", "enum": ["top", "bottom", "left", "right", "center"], "required": true}` |
| `width` | `{}` |
| `height` | `{}` |
| `hidden` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `splitter` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `drawer` | `{"binding": "read", "default": null, "dtype": ["B", "T"], "enum": [true, false, "close"], "nullable": true}` |
| `minSize` | `{"binding": "read", "default": 0, "dtype": "N"}` |
| `maxSize` | `{"binding": "read", "default": null, "dtype": "N", "nullable": true}` |
| `drawer_label` | `{"binding": "read", "default": null, "dtype": "T", "nullable": true, "qualification": "intl_str"}` |
| `drawer_icon` | `{"binding": "read", "default": null, "dtype": "T", "nullable": true}` |
| `drawer_minimize` | `{"binding": "read", "default": true, "dtype": "B"}` |
| `drawer_onclick` | `{"inline": ["evt", "show"]}` |

The parent also reads the child attributes whose names match `^(splitter|drawer)_[A-Za-z_][A-Za-z0-9_]*$`.

Parameters read by this element from any descendant:
| Descendant parameter | Contract |
| --- | --- |
| `frameTarget` | `{"default": false, "dtype": "B"}` |

<a id="gc-420-175"></a>
<a id="gc-420-stackcontainer"></a>
### `stackContainer`

One selected panel at a time, without a tab strip.

Collection: **layout**. Browser element: `gramlot-stack-container`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-stackcontainer).


**Data contract.** selectedPage identifies a panel by its Source pageName. selected is its zero-based position among direct panels. Both support two-way binding, and a valid named selection takes precedence when both values change together.


**Interaction and events.** On a selection change, hiding and showing announce the outgoing and incoming panels before selected reports their resulting active states. A close uses the child onClose guard and publishes closing and closed when accepted.


**Composition.** Direct Source children are panels. Give panels stable pageName values when selecting by name. The stack has no built-in tab strip. External controls can set its selection.


**Limits and lifecycle.** Duplicate non-null page names and negative or noninteger indices raise errors. An out-of-range index leaves the current available panel selected or uses the normal fallback. Inactive panels stay mounted, and closing a panel removes its Source while retaining application Data.

Shared contracts: [Panel selection](#gc-420-shared-selection).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `onFinish` | T or None | None | — | — |
| `onCancel` | T or None | None | — | — |
| `cancelLabel` | T | 'Cancel' | — | qualification="intl_str" |
| `backLabel` | T | 'Back' | — | qualification="intl_str" |
| `nextLabel` | T | 'Next' | — | qualification="intl_str" |
| `finishLabel` | T | 'Finish' | — | qualification="intl_str" |
| `variant` | T or None | None | read | enum=['wizard'] |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

Parameters projected by this parent from its children:
| Child parameter | Contract |
| --- | --- |
| `pageName` | `{"dtype": "T", "nullable": true, "unique": true}` |
| `title` | `{"default": "", "dtype": "T", "qualification": "intl_str"}` |
| `onClose` | `{"inline": []}` |
| `hidden` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `disabled` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `closable` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `iconTitle` | `{"binding": "read", "default": "", "dtype": "T"}` |

The parent also reads the child attributes whose names match `^stackbutton_[A-Za-z_][A-Za-z0-9_]*$`.

<a id="gc-420-715"></a>
<a id="gc-420-stackbuttons"></a>
### `stackButtons`

External page buttons for one Stack, with shared selection and close controls.

Collection: **layout**. Browser element: `gramlot-stack-buttons`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-stackbuttons).


**Data contract.** Selection belongs to the target stackContainer. Its titled panels supply the buttons.


**Interaction and events.** Selecting a button selects its panel. A close request uses the Stack close guard.


**Composition.** Put fixed actions in adjacent menu slots. Place the panels on the Stack.


**Limits and lifecycle.** Pass stack or stackNodeId when the frame cannot identify one central Stack.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `stack` | Any or None | None | — | annotation={"kind": "any"} |
| `stackNodeId` | T or None | None | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-180"></a>
<a id="gc-420-tabcontainer"></a>
### `tabContainer`

Selected panels with shaped or underlined tabs on any side.

Collection: **layout**. Browser element: `gramlot-tab-container`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-tabcontainer).


**Data contract.** selectedPage identifies a panel by its Source pageName. selected is its zero-based position among direct panels. Both support two-way binding, and a valid named selection takes precedence when both values change together.


**Interaction and events.** On a selection change, hiding and showing announce the outgoing and incoming panels before selected reports their resulting active states. A close uses the child onClose guard and publishes closing and closed when accepted. The tab strip adds pointer and keyboard selection. An eligible detachable tab can open in a floating window and reattach when that window closes.


**Composition.** Author a titled direct Source child for each tab. Child metadata can supply a name, icon, badge, closability and detachment. Inactive panel controls remain mounted.


**Limits and lifecycle.** Hidden, disabled and detached panels are skipped for strip selection. onClose must return a synchronous boolean. Detaching moves the slot presentation while preserving the controls.

Shared contracts: [Panel selection](#gc-420-shared-selection).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `tabMode` | T | 'tabs' | read | enum=['tabs', 'underline', 'tabBar'] |
| `tabPosition` | T | 'top' | read | enum=['top', 'bottom', 'left', 'right'] |
| `tabAlign` | T | 'start' | read | enum=['start', 'center', 'end'] |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

Parameters projected by this parent from its children:
| Child parameter | Contract |
| --- | --- |
| `pageName` | `{"dtype": "T", "nullable": true, "unique": true}` |
| `title` | `{"default": "", "dtype": "T", "qualification": "intl_str", "required": true}` |
| `onClose` | `{"inline": []}` |
| `hidden` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `disabled` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `detachable` | `{"dtype": "B"}` |
| `closable` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `reloadable` | `{"binding": "read", "default": false, "dtype": "B"}` |
| `icon` | `{"binding": "read", "default": "", "dtype": "T"}` |
| `icon_size` | `{"binding": "read", "dtype": "R", "nullable": true}` |
| `icon_color` | `{"binding": "read", "dtype": "T", "nullable": true}` |
| `icon_opacity` | `{"binding": "read", "dtype": "R", "nullable": true}` |
| `badge` | `{"binding": "read", "dtype": ["T", "L", "R"], "nullable": true}` |
| `badge_color` | `{"binding": "read", "default": "", "dtype": "T"}` |
| `caption_color` | `{"binding": "read", "dtype": "T", "nullable": true}` |
| `tab_align` | `{"binding": "read", "default": "start", "dtype": "T", "enum": ["start", "end"]}` |

<a id="gc-420-405"></a>
<a id="gc-420-traypane"></a>
### `trayPane`

Data-owned arrangement of labelled live cards with selection, movement, resize, layers, rotation, zoom and snapping.

Collection: **layout**. Browser element: `gramlot-tray-pane`.

[Tray workspaces and shared Labelboxes](105-components.md#gc-105-970).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-traypane).


**Data contract.** storepath resolves to a Bag keyed by direct child Source labels. Each position Bag holds left, top, width, height, rotation, scale, selected and layer. Gesture changes write geometry and selection to those rows while the existing controls stay mounted. With autoArrange, the tray writes an even grid into the rows when children are added or removed and when the pane is resized; autoSize also writes width and height to fill the visible pane.


**Interaction and events.** Drag, resize and rotation handles edit geometry. Shift applies configured snapping. Click and marquee gestures select blocks, and selected blocks can move together. Opt-in close removes the block Source and its geometry row. A user move or resize writes autoArrange false, keeping the user arrangement; setting it true again rearranges immediately.


**Composition.** Give each direct child a Labelbox with lbl. Child options include minWidth, minHeight, aspectRatio and closable. A tray can contain interactive fields and nested trays.


**Limits and lifecycle.** Bounds and same-layer contact constrain edits. Lock hides editing chrome while external Data still projects. Cancellation restores the gesture state, and store replacement ends the old gesture without overwriting the replacement. Automatic arrangement ignores rotation and scale; minimum dimensions take precedence over the visible area.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `storepath` | T | — | — | — |
| `locked` | B | False | read | — |
| `gridStep` | L | 10 | read | — |
| `gridVisible` | B | False | read | — |
| `autoSnap` | B | False | read | — |
| `rotationStep` | N | 15 | read | — |
| `autoArrange` | B | False | twoWay | — |
| `autoSize` | B | False | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

Parameters projected by this parent from its children:
| Child parameter | Contract |
| --- | --- |
| `closable` | `{"default": false, "dtype": "B"}` |
| `minWidth` | `{"default": 100, "dtype": "N"}` |
| `minHeight` | `{"default": 64, "dtype": "N"}` |
| `aspectRatio` | `{"default": null, "dtype": "N", "nullable": true}` |

<a id="gc-420-415"></a>
<a id="gc-420-formtraypane"></a>
### `formTrayPane`

Field cards with selection handles and palette-owned zoom and layer, using the shared tray geometry Bag.

Collection: **layout**. Browser element: `gramlot-form-tray-pane`.

[Tray workspaces and shared Labelboxes](105-components.md#gc-105-970).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-formtraypane).


**Data contract.** The storepath Bag holds the same geometry, layer, scale and selection as trayPane.


**Interaction and events.** Selected fields show resize and rotation handles. Palette changes to the geometry row update the field in place. Drops supply local left and top coordinates.


**Composition.** Give each field a labelled direct child with a stable node_label. Keep field-specific parameters and the external palette in the application.


**Limits and lifecycle.** Lock hides editing handles. Spatial snapping, containment and contact use the shared tray rules.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `storepath` | T | — | — | — |
| `locked` | B | False | read | — |
| `gridStep` | L | 10 | read | — |
| `gridVisible` | B | False | read | — |
| `autoSnap` | B | False | read | — |
| `rotationStep` | N | 15 | read | — |
| `autoArrange` | B | False | twoWay | — |
| `autoSize` | B | False | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

Parameters projected by this parent from its children:
| Child parameter | Contract |
| --- | --- |
| `closable` | `{"default": false, "dtype": "B"}` |
| `minWidth` | `{"default": 100, "dtype": "N"}` |
| `minHeight` | `{"default": 64, "dtype": "N"}` |
| `aspectRatio` | `{"default": null, "dtype": "N", "nullable": true}` |

<a id="gc-420-410"></a>
<a id="gc-420-transformpane"></a>
### `transformPane`

Tracks translation, rotation and scale gestures; child Source bindings own the visual transform. Gestures write simple reactive pointers despite read-only binding metadata; onEnd reports final values.

Collection: **layout**. Browser element: `gramlot-transform-pane`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-transformpane).


**Data contract.** x and y express translation, rotate is an angle in degrees, and zoom is a scale factor. Gestures write these values to Data through plain reactive pointers without a transform. min, max and step constrain zoom.


**Interaction and events.** One pointer translates. Two touches also rotate and zoom. When the last pointer is released after a changed gesture, onEnd Logic receives x, y, rotate and zoom.


**Composition.** Place arbitrary Source content inside the gesture surface. The pane tracks gesture values. Bind the child presentation separately to apply a CSS transform from those Data values.


**Limits and lifecycle.** Parameters must be finite, min and step positive, and max at least min. An external parameter change cancels the gesture. A stationary gesture or cancellation does not call onEnd.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `x` | R | 0 | read | — |
| `y` | R | 0 | read | — |
| `rotate` | R | 0 | read | — |
| `zoom` | R | 1 | read | — |
| `min` | R | 0.5 | read | — |
| `max` | R | 3 | read | — |
| `step` | R | 0.01 | read | — |
| `onEnd` | T or None | — | — | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-730"></a>
<a id="gc-420-welcomepane"></a>
### `welcomePane`

Places an introduction beside live actions and stacks them in reading order on narrow screens.

Collection: **layout**. Browser element: `gramlot-welcome-pane`.

[Forms, borders, panels and tabs](105-components.md#gc-105-085).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-welcomepane).


**Data contract.** The host supplies Data. Set datapath on the pane and use relative bindings in its descendants.


**Interaction and events.** Actions belong to child controls. A navigationList can update selectedPath or call host Logic.


**Composition.** Use two direct contentPane children in reading order for the introduction and action groups.


**Limits and lifecycle.** The two panes are a convention. The grammar allows arbitrary children. The host owns history and access.

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-325"></a>
## Dialogs and floating windows


<a id="gc-420-140"></a>
<a id="gc-420-dialog"></a>
### `dialog`

A modal window containing a framePane; remains modal when collapsed or maximized.

Collection: **layout**. Browser element: `gramlot-dialog`.

[Window and frame composition](350-menus-toolbars-and-windows.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-dialog).


**Data contract.** Bind open, collapsed and maximized to retain window state in Data. Width, height, left and top accept CSS lengths and support writeback for user geometry changes. The expanded geometry is retained across collapse and maximize. For a dialog, windowRatio or parentRatio requests a proportional size. With autoSize the ratio caps the fitted content. A manual resize suspends fitting and ratios until the next opening.


**Interaction and events.** The window publishes opened and closed. A close request calls the optional beforeClose Logic with reason and waits for its boolean decision. A pending decision deduplicates close requests, and an obsolete decision cannot close a later window session. Escape requests closure through the same guard.


**Composition.** Provide exactly one framePane child. Closing and reopening preserves the mounted frame, its controls and bindings.


**Limits and lifecycle.** The window remains modal while collapsed or maximized. Movement, resizing, collapse and maximize are opt-in. A non-boolean guard result leaves the dialog open and reports a diagnostic.

Shared contracts: [Window behavior and geometry](#gc-420-shared-windows).

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `framePane`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-420-145"></a>
<a id="gc-420-floatingpane"></a>
### `floatingPane`

A nonmodal window containing a framePane.

Collection: **layout**. Browser element: `gramlot-floating-pane`.

[Window and frame composition](350-menus-toolbars-and-windows.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-floatingpane).


**Data contract.** Bind open, collapsed and maximized to retain window state in Data. Width, height, left and top accept CSS lengths and support writeback for user geometry changes. The expanded geometry is retained across collapse and maximize. Use constrainTo with a nodeId or Source reference for local geometry. The parentRatio uses the container, windowRatio the viewport. With autoSize a ratio caps the fitted content. Resizing manually suspends automatic sizing until reopening.


**Interaction and events.** The window publishes opened and closed. A close request calls the optional beforeClose Logic with reason and waits for its boolean decision. A pending decision deduplicates close requests, and an obsolete decision cannot close a later window session. Activating a floating window raises it above its peers.


**Composition.** Provide exactly one framePane child. Closing and reopening preserves the mounted frame, its controls and bindings.


**Limits and lifecycle.** This window is nonmodal. Movement, resize and collapse default on, while maximize is opt-in. Disposal invalidates pending close decisions and releases interaction resources.

Shared contracts: [Window behavior and geometry](#gc-420-shared-windows).

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `framePane`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
