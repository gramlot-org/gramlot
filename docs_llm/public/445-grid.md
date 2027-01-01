# Grids

Document ID: **GC-445**.

<a id="gc-445-start"></a>
## Start here

A grid displays rows from a Bag and columns from a Source struct or a separate structure Bag. Loading records is the responsibility of a selection store/provider. The grid itself is independent of SQL and Asqueel.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-grid).

Load `customers` with a Bag whose row nodes contain Bags with `name` and `seats` fields. `storepath` and `rowMode` are required. Use `values` for nested row Bags or `attributes` for rows whose fields are node attributes; these representations are explicit, not guessed. Declare an inline `struct` or use `structpath`, not both.

For a small editable grid, `delrow="row"` gives each row a Delete action. Set `delrow=True` for a toolbar Delete button that enables on selection. Use `addrow_label` and `delrow_label` to customize the captions.

The grid's built-in captions and tooltips use English. This includes the empty-body text, the header and resize tooltips and the row trash caption. Set `emptyText` to show a specific text when the grid has no rows, for example `emptyText="Nessuna anomalia"`. The empty text is centred on the visible width of the grid. The `--gramlot-grid-empty-background` theme color is the body background under the last row. The body shows a vertical scrollbar only when the rows overflow. A column with `white_space="normal"` or `"pre-wrap"` wraps at spaces, hyphens and slashes. A word breaks inside only when it is wider than the column.

Set `autoHeight=True` to give the grid the height of its rows, for a short list in a column of other content. Header, rows and footer give the height; an empty grid keeps one row for the empty text. A `max_height` style, for example `max_height="20em"`, caps the height; beyond it the body scrolls and shows only the visible rows. In `frameGrid`, `autoHeight` goes to the grid and `max_height` goes to the frame, so the cap includes the toolbar. `autoHeight` replaces any `height` of the grid.

`frameGrid(...)` is a Python composition helper: it returns a frame with `.grid`, `.top`, `.bottom`, `.left` and `.right` for ordinary Source controls. `searchBox` requires a grid Source context; place it in that composition's toolbar.

Columns are described below, including nested column groups and validation constraints. Column editing uses the shared field/form contract; see [local editing](340-components-and-collections-guide.md#gc-340-110). A resident Bag, server-backed cached selection and database query are different store capabilities. Generic endpoints remain application-owned; Asqueel-only query options require the Asqueel host and its authorization policy. No DB access is implied by `grid`. Viewport output is for the configured store/provider, not an instruction to fetch every row.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)


<a id="gc-445-hierarchical"></a>
## Show a path in the first column

Set `hierarchical` to the path separator on the first column of a resident Grid.
With `hierarchical="/"`, the path `Colors/Surface/Primary` has three levels.
Additional columns show values from the same record.
[See the grid setup example](465-widget-examples.md#gc-465-setup-grid).

Searching with the Grid search box opens the ancestors of every matching row. You can collapse branches while searching. Changing the query reveals its matches, and clearing it restores the branches you had open before searching.

The optional store field `path_order` supplies the numeric position of each level.
For example, the record with path `months/February` can carry `path_order="1/2"`.
It precedes `months/October` with `path_order="1/10"`. The order field can stay
out of the Grid structure. The Grid uses it when all resident rows supply a
position. Otherwise the view sorts by the complete identifier path, ascending.
Expansion, captions and metadata always use the identifier path. This fixed order also applies to replacement records and overrides `sortedBy`. Header clicks, keyboard sort and manual row dragging cannot change it. Other Grids sharing the same Bag keep their own order. The optional metadata Bag supplies presentation independently of the records. For
`storepath=".rows"` the Grid observes the sibling `.rows_meta`. Set
`store_meta_path=".presentation"` on the Grid to use that path relative to the
widget instead. An absent metadata entry uses the segment text and theme defaults.

Prefix a segment with a fixed-width decimal order such as `[[01]]gennaio` or
`[[02]]febbraio` to supply a nonalphabetical sequence. The view sorts the original
text first. When projecting the hierarchy, it strips the leading marker from
each segment. For example, `months/[[01]]gennaio` has the identifier
`months/gennaio` and the default caption `gennaio`. Moving that node to
`[[03]]gennaio` keeps its expansion and metadata. The source rows retain their
original values.

Each metadata node has the full identifier path as its literal label and a Bag
value with optional `caption`, `icon`, `color`, `fontWeight` and `background` fields.
`color` paints the hierarchy label and disclosure. Set `fontWeight=700` for a bold section title. `background` paints the entire unselected row and accepts a CSS color or theme variable. With the slash separator
in the example above, a JSON metadata document can contain:

```json
{"Colors/Surface": {"caption": "Surface colors", "icon": "palette"}}
```

The same entry applies to a real row or a generated ancestor at that path.
Changes redraw the caption and icon while retaining expansion and path order.
The caption color accepts a CSS color, including a theme variable.

For a value column containing different kinds of data, declare
`edit={"tag": "=#ROW.editor"}`. The named row field supplies an installed widget
with a two-way `value`, such as `colorpicker` or `textbox`. The Grid reads the
tag when it creates the editor for that record. Its value binding and validation
still belong to the edited cell. Other editor options can use row pointers.
Generated ancestor rows hold no editable value.

A path segment with children has a disclosure button. Expand it with a click,
Enter or Space. Ancestors missing from the records appear as unselectable group
rows. Expansion belongs to each Grid and survives replacement of the rows Bag
at the same address. It never writes group rows into Data. Both row modes work.
A windowed provider cannot supply a complete hierarchy.

<a id="gc-445-toolbar-slots"></a>
### Order the toolbar and offer row presets

`toolbar` lists the entries of the existing top bar in display order.
Omit it to keep the order provided by the individual frameGrid options.
An application Page can include its own `slot_<name>` methods alongside
the standard entries. Use `*` for flexible space, `|` for a separator
and a number for a fixed gap.

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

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

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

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

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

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

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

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

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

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


### Viewport outputs and editing events

`rowHeaders`, `rowResize` and `selfDragRows` enable their respective row affordances. `sortedBy` and `filter` are read inputs. For a windowed store, `windowInfo` and `loading` describe provider state, while bound `viewport` writes requested `{start, count}` and `sortRequest` writes an ordering request. Wire these outputs to the intended store/provider rather than loading every record in response to scrolling. A resident Bag, a cached remote selection and an authorized database query have different capabilities. Neither the grid nor an ordinary endpoint implies SQL or Asqueel access.

Enable local editing with `column(..., edit=True)` or an editor-options dictionary. Cells use ordinary Source controls and share the enclosing form session; a standalone editable grid owns its session. For a Boolean, `column("visible", dtype="B", edit_live=True)` toggles the value on click, tap or Space without selecting the row. A binding such as `edit_live="^.quick"` reads the flag at activation. Flat editor options override matching keys in `edit`. Locked cells cannot toggle. Double-click or Enter/F2 opens a cell; Enter confirms, Tab/Shift+Tab moves and Escape discards unfinished text. Scrolling can release editor DOM while preserving drafts, validation errors and pending checks in the session. Local `load`, `accept` and `restore` do not save database records. This remains a development-preview contract: remote-window editing, autosave, undo/redo and DB writes are not supplied by this local editing slice. See [forms and grids editing](340-components-and-collections-guide.md#gc-340-110).

Use `editDisabled` to prevent editing specific cells. For example, a column
configurator can disable the total checkbox for text fields:

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

Set `locked` to a Boolean on every row. Only an explicit false unlocks a
pointer-controlled cell. A literal true disables the editor for the entire
column. Tab and Shift+Tab skip locked cells. Vertical editor navigation
stays in the column. A newly locked cell closes its editor. Normal validation
and draft tracking still apply to the underlying data.


#### Saving edited rows

For a standalone resident Grid, declare the page endpoint and the Save slot:

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-grid).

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


<a id="gc-445-005"></a>
<a id="gc-445-010"></a>

Ordinary Source/CSS attributes remain in Writing pages and Themes and CSS.
Pages inherit environment collections; Page.gramlots adds missing ones. Buttons are built in.
Contract JSON omits only undeclared keys: no default is not the same as null. dtype: T text, B Boolean, L integer, R real, X structured value; remaining codes are TYTX. binding: read = Data to widget, write = widget to Data, twoWay = both. nullable permits None; enum restricts values; annotation preserves type/regex constraints. Parameters sharing a table row have exactly the same contract. Child grammar: * allows arbitrary Source children; empty permits none. Parent None means no declared restriction.


<a id="gc-445-230"></a>
<a id="gc-445-shared-labels"></a>
## Labels and field presentation

lbl supplies a field label; lbl_position places it. The lbl_* and box_* style families are described in [Themes and CSS](096-themes-and-css.md).

| Parameters | Contract | Applies to |
| --- | --- | --- |
| `lbl` | `{"binding":"read","dtype":"T","nullable":true,"qualification":"intl_str"}` | searchBox |
| `lbl_position` | `{"binding":"read","default":"L","dtype":"T"}` | searchBox |

<a id="gc-445-430"></a>
## Grids and search


<a id="gc-445-365"></a>
<a id="gc-445-grid"></a>
### `grid`

Collection: grid. Virtualized Bag rows with a declarative column structure; database access belongs to the store/provider.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-grid).


**Data contract.** storepath identifies the row Bag. Explicit rowMode selects nested value Bags or row-node attributes. Resident grids share row identity and own independent order and filter. A windowed provider supplies windowInfo and loading and can consume viewport and sortRequest writes.


**Interaction and events.** Headers support ordering and column manipulation. Optional row headers, resizing and self-drag expose row operations. Double-click or Enter/F2 opens an editable cell, Enter commits, Tab moves and Escape discards unfinished text.


**Composition.** Provide one inline struct or an external structure Bag via structpath. The frameGrid recipe supplies toolbar and search composition. Local editors use ordinary Source controls in an enclosing form session or a standalone session.


**Limits and lifecycle.** Resident virtualization bounds rendered rows while the Bag stays resident. Windowed data needs a provider and local editing is resident-only. Local changes, drafts and errors survive viewport recycling. footer displays the footer row; column totals cover every resident row. Database queries and durable writes belong to the application integration.


| Parameters | Contract |
| --- | --- |
| `draggable, columnFilters, loading, autoHeight, rowHeaders, rowResize, selfDragRows` | `{"binding":"read","default":false,"dtype":"B"}` |
| `setFilter, sortedBy` | `{"binding":"read","default":"","dtype":"T"}` |
| `windowInfo` | `{"binding":"read","default":null,"dtype":"X","nullable":true}` |
| `viewStore, onDroppedColumn, saveMethod, store_meta_path, delrow` | `{"default":null,"dtype":"T","nullable":true}` |
| `viewport, selectedPkeys, selectedNodes, selectedRowData` | `{"binding":"write","default":null,"dtype":"X","nullable":true}` |
| `sortRequest` | `{"binding":"write","default":"","dtype":"T"}` |
| `storepath, structpath, rowMode` | `{"dtype":"T"}` |
| `delrow_label, emptyText` | `{"binding":"read","default":null,"dtype":"T","nullable":true,"qualification":"intl_str"}` |
| `footer` | `{"binding":"read","default":false,"dtype":["B","T"]}` |
| `selectionMode` | `{"binding":"read","default":"multi","dtype":"T"}` |
| `selectedId, selectedLabel, selectedRowidx` | `{"binding":"write","default":null,"dtype":"T","nullable":true}` |
| `selectedIndex` | `{"binding":"write","default":null,"dtype":"L","nullable":true}` |
| `filter` | `{"annotation":{"kind":"type","module":"builtins","name":"dict"},"binding":"read","default":null,"nullable":true}` |
| `variant` | `{"binding":"read","default":null,"dtype":"T","enum":["list"],"nullable":true}` |

Child grammar: `struct,div,menu`; parent grammar: `None`.

<a id="gc-445-370"></a>
<a id="gc-445-searchbox"></a>
### `searchBox`

Collection: grid. Search control connected to the enclosing grid Source context.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-searchbox).


**Data contract.** searchOn chooses eligible columns. searchLiteral=True uses literal case-insensitive text matching; the default retains regular expressions. Accepted queries update only the target view's search contribution, in AND with its base filter and setFilter; clearing search preserves both. Bind searchTime to record elapsed filter evaluation time. The input draft stays local until it can be applied.


**Interaction and events.** Typing starts a short debounce and Enter applies immediately. Changing columns, Escape or Clear removes the filter. Invalid or incomplete expressions retain the last accepted filter.


**Composition.** Leaf control that resolves the grid through its FrameGrid recipient. Put it in the FrameGrid search composition.


**Limits and lifecycle.** Works against the resident view. Number and date syntax depends on the column type and locale. Removal cancels the timer and releases view subscriptions.

Shared contracts: [Labels and field presentation](#gc-445-shared-labels).


| Parameters | Contract |
| --- | --- |
| `lbl_value` | `{"binding":"twoWay","dtype":"T","nullable":true}` |
| `lbl_values` | `{"binding":"read","dtype":"T","nullable":true}` |
| `searchLiteral, searchHelp` | `{"binding":"read","default":false,"dtype":"B"}` |
| `searchOn` | `{"binding":"read","default":true,"dtype":["B","T"]}` |
| `searchTime` | `{"binding":"write","default":null,"dtype":"R","nullable":true}` |

Child grammar: `''`; parent grammar: `None`.

<a id="gc-445-720"></a>
<a id="gc-445-windowselection"></a>
### `windowSelection`

Collection: grid. Coordinates Grid viewport requests and accepts only the latest server response.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-windowselection).


**Data contract.** Bind ready and inbox to the PageStore. Bind result.rows to the Grid store and result.window to windowInfo. The full row count drives the scrollbar.


**Interaction and events.** Share viewport and sortedBy with Grid viewport and sortRequest. A change to seed starts a 200 ms debounce. Each request carries an identifier so an older reply cannot overwrite the current window.


**Composition.** Use one coordinator with its Grid in the same Data context. The PageStore owns the selection and the provider owns its cache.


**Limits and lifecycle.** The browser receives a window or a small resident selection. Changing the limit or reload reopens it. Removal cancels pending timers. A failed request retains the previous rows.


| Parameters | Contract |
| --- | --- |
| `ready` | `{"binding":"read","default":false,"dtype":"B"}` |
| `inbox, viewport` | `{"binding":"read","default":null,"dtype":"X","nullable":true}` |
| `limit` | `{"binding":"read","dtype":"T"}` |
| `seed, sortedBy` | `{"binding":"read","default":"","dtype":"T"}` |
| `reload` | `{"binding":"read","default":0,"dtype":"L"}` |
| `result, metrics` | `{"binding":"write","default":null,"dtype":"X","nullable":true}` |
| `status` | `{"binding":"write","default":"","dtype":"T"}` |

Child grammar: `''`; parent grammar: `None`.

<a id="gc-445-390"></a>
## Grid structure declarations

These are Source declarations, not additional browser components. Parameters below are the complete Python authoring signature; annotations retain regex restrictions. A missing default denotes a required argument.

### `struct`

Children: `column,colgroup,subBagCell`. Parents: `grid`.


**Data contract.** An inline declaration projects to a structure Bag before rendering. Use structpath to read a separately maintained structure instead.


**Interaction and events.** Grid header interactions can update the projected structure. Other grids sharing that Bag observe its changes. The declaration has no callback.


**Composition.** Grid declaration containing columns and column groups. It has no separate browser element.


**Limits and lifecycle.** Use one inline struct or an external structpath. Duplicate fields, unknown attributes and nested groups are rejected. External sets use check=multiple, checked=^DataPath and checkedField=identityField. Initialize the Data value to an empty string; nonempty text IDs without commas are stored as comma-separated strings. Literal comma-wrapped includes checks membership. Each toggle writes Data and refreshes all views without editing records. Dynamic columns observe the structure Bag; removing a column keeps its set. Offscreen IDs survive. External set columns cannot have editors and are excluded from ordinary field sorting/search; check=single uses a radio and writes one scalar ID to checked without editing supplier rows. It supports partial stores, retains filtered/offscreen choices and never toggles off the selected radio. Text and numeric identities retain their type. The header checkbox of a check=multiple column checks or unchecks every row of the current view and is indeterminate for a partial view; a windowed grid hides it. A read-bound setFilter string names external check columns: john,fred means intersection, empty removes only the set contribution. Base filter, search and setFilter combine with AND. Set Data changes immediately update the view. Nonempty setFilter requires a complete resident store; windowInfo and unknown check columns are rejected. Column title retains the full tooltip/accessibility name when name is abbreviated. columnFilters=True enables distinct-value header popups on complete resident stores: OR within each column, AND across columns/base/search/sets. Counts exclude only their own column selection. Empty groups null and empty text; zero-count selections persist. None differs from Reset. The popup reuses the shared grid and menu toolbar; its literal search filters only the choices and preserves hidden selections. All/None apply to the entire choice list. Accepted criteria live in the Source-owned collection view; row edits update counts. Date columns add inclusive From/To and period entry; range AND values is one column criterion. Changing range selects all matching dates; clearing From clears To but preserves selected dates. Reset clears both. Invalid drafts retain the accepted filter.

```json
{"parameters":[],"accepts_var_keyword":false,"accepts_var_positional":false}
```

### `column`

Children: `cellTemplate[:1]`. Parents: `struct,colgroup`.


**Data contract.** The required field identifies a row field under the chosen rowMode. For a relation, field retains the key and field_getter names the separate row field to display. A null caption renders blank. Project both fields on the server. Metadata configures caption, type and presentation. Enable local editing with edit=True or an editor options dictionary.


**Interaction and events.** The grid handles header and cell interactions. The column supplies configuration for the projected header, cells and optional editor.


**Composition.** Declare inside struct or colgroup. It has no separate browser element. It accepts one optional cellTemplate.


**Limits and lifecycle.** Field identity must be unique. Attribute names and values are validated. formula, formula_<name>, calculated and hidden compute row fields (# and += per grid on its visible rows, never written; sorting, filtering or searching them is an error); totalize, footer_value and footer_format configure totals. Named `range_*` attributes define conditional cell styles. Other unknown keywords are rejected. Formulas and totals are an intermediate implementation whose final placement (data level or grid) is under review.

```json
{"parameters":[{"name":"field","kind":"positional_or_keyword","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[A-Za-z_][A-Za-z0-9_]*$","flags":0}]},"has_default":false},{"name":"field_getter","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[A-Za-z_][A-Za-z0-9_]*$","flags":0}]},"has_default":true,"default":null},{"name":"name","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"value","value":"intl_str"}]},"has_default":true,"default":null},{"name":"dtype","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^(T|B|L|R|N|D|H|DHZ)$","flags":0}]},"has_default":true,"default":null},{"name":"width","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[0-9]+([.][0-9]+)?(px|em|rem|ch|%)$","flags":0}]},"has_default":true,"default":null},{"name":"max_height","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[0-9]+([.][0-9]+)?(px|em|rem)$","flags":0}]},"has_default":true,"default":null},{"name":"align","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^(start|center|end)$","flags":0}]},"has_default":true,"default":null},{"name":"format","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"white_space","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^(normal|nowrap|pre-wrap)$","flags":0}]},"has_default":true,"default":null},{"name":"edit","kind":"keyword_only","role":"attribute","annotation":{"kind":"union","items":[{"kind":"dtype","dtype":"B"},{"kind":"type","module":"builtins","name":"dict"}]},"has_default":true,"default":false},{"name":"editDisabled","kind":"keyword_only","role":"attribute","annotation":{"kind":"union","items":[{"kind":"dtype","dtype":"B"},{"kind":"dtype","dtype":"T"}]},"has_default":true,"default":false},{"name":"check","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"checked","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"hierarchical","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"checkedField","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"checkStateField","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"title","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"value","value":"intl_str"}]},"has_default":true,"default":null},{"name":"formula","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"calculated","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"B"},"has_default":true,"default":null},{"name":"hidden","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"B"},"has_default":true,"default":null},{"name":"subtotal","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"B"},"has_default":true,"default":null},{"name":"totalize","kind":"keyword_only","role":"attribute","annotation":{"kind":"union","items":[{"kind":"dtype","dtype":"B"},{"kind":"dtype","dtype":"T"}]},"has_default":true,"default":null},{"name":"footer_value","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"footer_format","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_size","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_weight","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_style","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_family","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_variant","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"color","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"background","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"attr","kind":"var_keyword","role":"attribute","annotation":{"kind":"any"},"has_default":false}],"accepts_var_keyword":true,"accepts_var_positional":false}
```

### `colgroup`

Children: `column,subBagCell`. Parents: `struct`.


**Data contract.** Supplies identity, caption and optional colors for a header band. Column membership belongs to the structure Bag.


**Interaction and events.** Moving columns can split or join contiguous header bands while preserving group membership. The group declares no callback.


**Composition.** Place directly under struct and put column declarations inside. The grid renders the group.


**Limits and lifecycle.** Groups cannot nest. Each member column still identifies its own row field.

```json
{"parameters":[{"name":"code","kind":"positional_or_keyword","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[A-Za-z_][A-Za-z0-9_]*$","flags":0}]},"has_default":false},{"name":"name","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"value","value":"intl_str"}]},"has_default":true,"default":null},{"name":"background","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"color","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_size","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_weight","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_style","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_family","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"font_variant","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"border","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_font_size","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_font_weight","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_font_style","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_font_family","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_font_variant","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_color","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_background","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null},{"name":"cells_width","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null}],"accepts_var_keyword":false,"accepts_var_positional":false}
```

### `subBagCell`

Children: `None`. Parents: `struct,colgroup`.


**Data contract.** The field names a nested Bag in a resident values row. The cell summarizes nonempty values using control labels.


**Interaction and events.** Activate the summary to edit the clicked row. Escape closes the popup. Committed values remain in Data.


**Composition.** Declare inside struct or colgroup. Bind child controls with relative paths such as ^.city.


**Limits and lifecycle.** Requires rowMode values. The controls mount on demand. Saving to a server belongs to the enclosing application.

```json
{"parameters":[{"name":"field","kind":"positional_or_keyword","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[A-Za-z_][A-Za-z0-9_]*$","flags":0}]},"has_default":false},{"name":"name","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"value","value":"intl_str"}]},"has_default":true,"default":null},{"name":"width","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"regex","pattern":"^[0-9]+([.][0-9]+)?(px|em|rem|ch|%)$","flags":0}]},"has_default":true,"default":null},{"name":"title","kind":"keyword_only","role":"attribute","annotation":{"kind":"annotated","base":{"kind":"dtype","dtype":"T"},"metadata":[{"kind":"value","value":"intl_str"}]},"has_default":true,"default":null},{"name":"hidden","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"B"},"has_default":true,"default":null}],"accepts_var_keyword":false,"accepts_var_positional":false}
```

### `cellTemplate`

Children: `None`. Parents: `column`.


**Data contract.** Relative pointers start at the row. Use ^.field with values rows and ^.?field with attributes rows. fields lists each row field the template reads besides the field and field_getter of its column. Typed values stay in Data.


**Interaction and events.** A click on template text selects the row. A link, button or input inside the template owns its clicks and keys: it does not select the row or open the cell editor.


**Composition.** Declare one inside a column, with ordinary Source children. The Grid mounts them for each rendered row and releases them when the row leaves the window.


**Limits and lifecycle.** Sort, filter, search, export, print and editing use the column field. The template must have content and an inline struct. Data elements, id, nodeId, default values and undeclared relative fields are rejected. A hierarchical or check column does not accept it.

```json
{"parameters":[{"name":"fields","kind":"keyword_only","role":"attribute","annotation":{"kind":"dtype","dtype":"T"},"has_default":true,"default":null}],"accepts_var_keyword":false,"accepts_var_positional":false}
```
