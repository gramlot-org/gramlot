# 225 · Naming and proxy conventions
<a id="gc-225-invoice-configurator"></a>
**Invoice configurator · 2026-12-30.** Owner confirmations in session
01a2c852-95f6-72a2-a99e-8aaccd5c090d:

- “Confermo viewStore e questa separazione”. Optional FrameGrid `viewStore`
  selects authenticated server views by user, page and grid. Favorites and
  defaults belong to that scope. Only grids without this service use local views.
  “Confermo il metodo dati e le sei operazioni”. The value names a page
  data method for `list`, `load`, `save`, `delete`, `favorite` and `default`.
  The host supplies identity and page. Trial adapters persist in PostgreSQL.
  “Confermo le identità di prova dell’host”. Use two host-assigned test
  identities across all three adapters. Rust HTTP login is outside this trial.
- “Confermo subtotal per gruppo completo”. The nonnumeric column flag
  `subtotal` closes a group at each value change in visible order. Sum all
  `totalize` columns across the whole run, including across provider windows.
  “Confermo l’estensione di selection_totals”. `selection_totals` adds
  `subtotal`, `start` and `count`. The response `subtotals` keys closing
  rows by position within the full selection. Reject obsolete revisions.
- “Confermo shiftKey e onDroppedColumn”. Drop context carries `shiftKey`.
  Optional `onDroppedColumn` names trusted application logic. The server
  validates fields, builds the projection and computes aggregates.
  “Confermo fieldcellattr e treeNode”. The DB tree supplies presentation
  metadata in `fieldcellattr` for single fields. Shift exposes it to the
  named handler along with the source `treeNode`. Multiple relations still
  require a server-validated aggregate.

<a id="gc-225-selection-source"></a>
**Rust virtual selection.** The owner confirmed “Sì, usa source e table”
(decision 14b57bb4) for `VirtualSelectionStore`. The `source` callback returns
the model Bag used by the relation tree. The qualified `table` name selects
the root for both field validation and query compilation.

<a id="gc-225-sub-bag-cell"></a>
**Grid sub-Bag editor.** The owner confirmed the public declaration
`pane = struct.subBagCell('address', name='Address')` with child widgets
bound to the field Bag, e.g. `pane.textbox(value='^.city', lbl='City')`
(decision 2fc36238). The spelling follows the legacy helper.

<a id="gc-225-grid-list-templates"></a>
**Grid list and cell template.** Approved names for #394 (owner confirmation in GC-070): `grid(variant='list')`, `column(...).cellTemplate(fields='handle')`
and the theme variables `--gramlot-grid-list-*`. `variant` is the existing
component parameter. `cellTemplate` follows the spelling of `subBagCell`.


<a id="gc-225-linked-form-palette"></a>
**Linked Form palette.** Owner confirmed “ok” in response to
`linkedForm(handlerType='palette')` after requesting a non-modal editor.
Use the legacy `handlerType` discriminator and `palette_*` window options
from Genropy formhandler.py. The default stays `dialog` with `dialog_*`.
The form store owns the data path, open state and close guard.

<a id="gc-225-context-menu"></a>
**Context menus.** Owner requested “menu contestuali come nel legacy, modifiers e auth, e su touch i menu alternativi come sottomenu” and the Apple press-to-drag interaction. Keep menu, menuline, modifiers, title, action, values, storepath, selected, selected_*, onOpeningMenu and ctxTargetSourceNode (GC-180). The regular action hook receives the original context and the chosen line. A registered command keeps its frame recipient. Only authorized Source branches participate in presentation.

<a id="gc-225-groupable"></a>
**Grouped Grid (2026-12-24).** Owner confirmation “Sì, mantieni groupable=True come nel legacy” (60bd74b9). In the Asqueel environment, `frameGrid(table=…, configurable=True, groupable=True)` opens the grouped view on the left and the independent field configurator on the right. Both use the same virtual selection. The option follows the legacy frameGrid spelling.

<a id="gc-225-fields-tree"></a>
**Table configurator.** Owner confirmed “Sì, come nel legacy” for `frameGrid(table=…, configurable=True)` with a separate Asqueel `fieldsTree` (decision 7d0390fb). The catalog belongs to the authorized store, outside the saved view. Keep the existing local chooser for grids without a table.

<a id="gc-225-fieldcell"></a>
**Relation columns (2026-12-23).** Owner: “sì procedi con fieldcell negli adapter Asqueel dei tre server e collaudiamolo sulla grid primaria trascinando le relazioni dall’albero”. Preserve legacy fieldcell metadata spelling. The server resolves the declared field and caption_field. Grid uses field_getter for display and field for the stored key. Only the server builds the projection.

<a id="gc-225-virtual-selection"></a>
**Virtual selection (2026-12-23).** Owner: “non asqueeo ma virtualSelectionstore
oppure guarda il legacy che nomi aveva”. Legacy virtualSelectionStore delegates
to selectionStore. The server type is `VirtualSelectionStore` in Python,
JavaScript and Rust. The browser component keeps the confirmed `windowSelection`
name and moves to Grid. Existing selection_request, request_id, windowInfo,
sortRequest and viewport names stay unchanged. No provider-specific alias.

<a id="gc-225-grid-configurator"></a>
**Grid configuration (2026-12-23).** Owner: “Sì, mantieni configuratorPalette e configurable”.
The legacy toolbar slot `configuratorPalette` publishes `grid:configuratorPalette`
to its own Grid. Each Grid has its own draft. `configurable` keeps the quick
visibility selector. Database grouping options belong to the adapter.

<a id="gc-225-grid-save"></a>
**Resident Grid (2026-12-23).** Owner: “Sì, usa questo contratto” for
`saveMethod`, `saveChangedRows` and `getChangeset()`. A standalone Grid
submits one changeset Bag with inserted, updated and deleted rows to the
page method. The `grid:saveChangedRows` command publishes to its Grid.
A Form saves the rows with its record. Persistence belongs to the host.
Owner confirmed “Sì, conferma le righe riuscite”. The result has
`insertedRecords` keyed by row label and `wrongUpdates` keyed by original
primary key. Only successful rows advance their baseline.

<a id="gc-225-grid-flat-edit"></a>

**Grid editor options.** The owner confirmed “Unisci e dai precedenza alla forma flat”
in the invoice configurator trial (session 01a2c852-95f6-72a2-a99e-8aaccd5c090d).
Grid column keywords prefixed with `edit_` override matching options in
`edit`. Keep pointers intact until the editor resolves them for the row.

<a id="gc-225-grid-edit-disabled"></a>

**Grid editing (2026-12-23).** Owner: “Sì, usa editDisabled come nel legacy”.
Use `editDisabled` on a column for a Boolean or a row Boolean pointer
such as `^#ROW.locked`. The control definition remains in `edit`.

<a id="gc-225-grid-branch"></a>

**Grid branches (2026-12-23).** Giovanni confirmed “si: per ogni ramo mi devon salvare come rileggere”
in the grouped view review. A true `hasChildren` in row path metadata enables
the expander before children arrive. The Grid publishes `onToggleBranch` with
`path` and boolean `opened`. The host retains the grouped expressions and values.

<a id="gc-225-stack-wizard"></a>

**Wizard (#352, 2026-12-22).** Giovanni confirmed “Sì, variante dello Stack con questa sintassi”.
Use `stackContainer(variant='wizard', form=True, datapath='record', onFinish='createApp', onCancel='cancel')`.
Each `contentPane` has a stable `pageName`, localized `title` and relative `datapath`.
The two callbacks name page logic methods. Use the existing label suffix for
`cancelLabel`, `backLabel`, `nextLabel` and `finishLabel` (international text).
Keep `selectedPage` and `selected` as the selection bindings.

<a id="gc-225-markdown-split"></a>

**Markdown split view (#353, 2026-12-22).** Giovanni decided “no lo vedrei come
una opxzione del markdown editor”. The release coordinator gave the form: a
boolean option `split` of the existing `markdownEditor` builder, as `toolbar`
and `spinner`. It adds no public component and no alias.

- `split` is a boolean keyword of `markdownEditor` in Python and JavaScript.
  The default is `False`. `split=True` puts the Markdown source at the left and
  the live preview at the right of the frame center.
- The frame center holds a `borderContainer`. Its left region has a splitter.
- The source is a `codeMirror` with `language="markdown"`. It is the editing
  area of the frame: node label `canvas` and `frameTarget`. The `canvas_`
  prefix and the editor parameters go to it.
- The preview is a `markdownPreview` with node label `preview`. It reads the
  same `value` as the source.
- `preview_` routes an attribute to the preview, as `chart_` does for
  `frameGrid`. `preview_*` options require `split`.
- The markdownEditor commands go to `markdownEditorCanvas`, so a split frame
  has no toolbar. A toolbar list with `split=True` is an error.
- IdePage adds the view `split` (tab title `Split`) for Markdown documents.
  Its source editor has the node ID `<prefix>_split_editor_<key>` and
  `editorView` `split`. The views Code, Preview and Rich text remain.

**Tab actions and Form feedback · 2026-12-22.** The opt-in tab child
boolean `reloadable` follows `closable`. Giovanni confirmed “Per ora solo
nelle Tab”. The page method `gramlot.toast(message)` displays a transient
success message (Giovanni, “ok”). Form controller Source fields are
`insertedMessage`, `savedMessage` and `deletedMessage`.

<a id="gc-225-record-cluster-options"></a>
**Python adapter · 2026-12-23.** Giovanni confirmed “sì procedi con AsqueelPage.recordClusterOptions
e completa il collaudo con Asqueel”. Under GC-000 §11.169 the server-only
`AsqueelPage.writeRecordCluster` reads `recordClusterOptions` by package and
qualified table name. Table entries override package defaults for the same key.
Resolve the options again for each related table. Keep the legacy spellings
`invalidFields`, `noChangeMerge` and `noTestForMerge` out of the database grammar.

<a id="gc-225-form-stores"></a>
**RPC collection · 2026-12-22.** Giovanni confirmed “sì procedi con questa sintassi”.
The grid uses `dataRpc` for its rows. Its `linkedForm(store="rpc")` passes the page endpoint names
`loadMethod`, `saveMethod`, `deleteMethod` through the Collection formStore. The page owns access
and context. The handler uses the existing record operations without a table or flat-row constraint.


**Form stores · 2026-12-22.** Giovanni confirmed “manterrei i nomi del legacy”
for PORT-0031. Giovanni confirmed “ok per le cose da 0.6.4” for
standalone memory `frameForm` (`store_locationpath`), nested Forms on
sub-Bags with aggregate errors, changes and validation, panel `formRoot`
with `loadEvent="onSelected"`, `validate_gridnodup` and the `locker` slot
with `setLocked` and `isDisabled`. The builders expose `formStore`, `fsStore` and `linkedForm`.
Giovanni requested “una save record minimale per db standard” and reserved
“record cluster e optimistic lock ad asqueel”. The legacy `record` handler
uses `table`, `store_startKey`, `getRecord` and `saveRecord` for one row.
GC-000 §11.168 adds `deleteRecord` and `deleteSelection`. The latter
takes `pkeys`, a nonempty list of distinct record identities. Database
service methods use snake_case in Python and camelCase in JavaScript.
Application endpoints keep the legacy names. Their internal DbPage helpers
use the leading underscore (`_getRecord`, `_saveRecord`, `_deleteRecord`,
`_deleteSelection`) to keep the public names available to marked page methods.
The store types are `Item` and `Collection`. Collection handlers are `memory`, `document`, `record` and `rpc`. The linked form uses `parentStore` to address the grid. The
`gramlot_form` core logic group owns the named commands. The record pane
is `form.record` and edits `.record` within the form context.

<a id="gc-225-number-spinner"></a>

**Number editor (#345, 2026-12-20).** Giovanni confirmed “va bene numberTextBox con spinner=True”
through Master 0.6.3. The boolean `spinner` enables arrows on `numberTextBox`.
The existing numeric `step` convention supplies the increment, default 1.

<a id="gc-225-embedded"></a>

**Embedded HTML · 2026-12-20.** Owner “per la 0.6.3 vorrei entrambe le modalità. procedi coordinandoti con master 0.6.3 e gramlot studio” and “sì collections”.
Use the registered component tags (first horizontalSlider, verticalSlider and textbox)
and the document tag `gramlot-grmlt` with `src` and `datapath`.
The browser entry `gramlot-embed.js` reads `collections` on its module script.
Use the existing `openInspector` name and standard load/error events.
The embedded page option preserves host viewport ownership. No new proxy or template syntax.

<a id="gc-225-svg-movable"></a>

**Movable SVG (#341).** Native SVG keeps its element names. The boolean
`movable` applies to the viewport on `svg` and to dragging on `g`. The
lower-camel Source attributes `moveId`, `moveParent`, `moveFrom`, `moveTo`,
`moveOffsets` and `zoom` belong to Gramlot. The internal view class
`SvgMovement` in `svg-movement.js` follows the view naming convention.
No new proxy or public tag for standard SVG movement.

The subsequent owner request for `canvasSvg` follows the drawing collection
convention (`CanvasSvg`, `gramlot-canvas-svg`, `canvas-svg.js`). Its toolbar
uses the existing menu and the component workspace, without a new proxy.
Owner #341 confirmed “Sì, campo numerico e gridStep” and “Sì, aggiungi grid”
in session 01a29382-0d37-7b81-b9d4-a58d0f40c774.
The later request “Sul passo della griglia, al posto del 10” replaces the field
with a thin `horizontalSlider` and a visible value, retaining the parameter.
`gridStep` is the canvas grid spacing in SVG units. The base name `grid`
maps to Phosphor `grid-nine` in the data group, distinct from `table`.

<a id="gc-225-settings-pane"></a>

Within `appearance.theme`, the shared frame preferences `.brightness` (integer
−4 through 4, initially 0) and `.tint` (six-digit hex color, initially
`#808080`) follow `.theme`. The control IDs use the frame prefix followed
by `-brightness` and `-tint`. Use the thin horizontal slider for brightness. Both values belong to the general preferences
shared with owned frames, outside the named style adjustments.

Giovanni's Gallery request for #333 replaces the Appearance tabs with
`appearance.theme`, `appearance.style` and `appearance.widgets`. The internal
`_group` helper marks a grouping branch with the Tree's `navigation` flag
on that Bag node. Its children keep the usual section paths. BorderContainer
exposes the `layout` and `splitter` parts for scoped responsive styling.


**SettingsPane (2026-12-20).** The application settings composition derives
from OptionsPane. The frame supplies `settings(options)` in both languages.
Only the framework calls the frame hooks `_common_settings` / `_commonSettings`
and `_appearance_settings` / `_appearanceSettings`. The branch names `tabs`
(on MultiFramePage) and `appearance` are stable keys in the section Bag.
Built-in frame captions use English. Existing preference paths, widget IDs and storage keys
remain unchanged. No browser proxy is added.

<a id="gc-225-choice-filter"></a>

**ChoiceEditor (#340).** Owner request “oltre a condition anche filter che agisce 'dopo'”.
Use the existing named Logic convention for `filter` and the prefix convention
of `condition_*` for local `filter_*` arguments. The integration signature is
`matchesWeather(node, {record, weather})`. No new proxy or tag.

Use `maxResults` (#344) for the reactive local result cap in both languages,
following the `searchDelay` naming convention. Keep `limit` for the provider.
The local cap is a choice parameter, not a `filter_*` argument.

<a id="gc-225-options-pane"></a>

**OptionsPane (#333, 2026-12-17).** Like ChatPane, a Python and JavaScript
Source composition class. `section(path, title)` returns a native contentPane.
Giovanni's request through Gallery adds the boolean `toolbar` and the section
callback `tools` for direct native menu composition. The optional search
labels follow `search_label` / `searchLabel` and `clear_label` / `clearLabel`.
The shared search field binds to `.sectionSearch` in the pane context.
`.sections` stores the navigation Bag. `.selectedPath` follows the Tree name
and supplies the stack pageName. No new browser proxy or widget tag.

<a id="gc-225-remote-select"></a>

**RPC choices (#339).** Python and JavaScript use `remoteSelect`, class
`RemoteSelect`, tag `gramlot-remote-select`, following `dbSelect`. The required
`select_method` names the page endpoint. Keep `select_qs` and `select_id`
for RPC lookups and the separate browser Logic contract for `callbackSelect`.

The optional `enrich_method` names the second endpoint for progressive search.
Use `select_progressive` on search requests and `detailKey` and `detailPending` on result records.

<a id="gc-225-query-columns"></a>

**Query result names, 2026-12-15 (#267).** GC-000 §11.165 reserves
`query.columns` for ordered result descriptors and `query.fetch()` for rows.
Use dictionary access such as `column['name']`. The flat keys `name`, `dtype`,
`source`, `name_long` and `name_short` have identical spelling in Python and
JavaScript. Presentation keys live directly on the descriptor. The selector
response's `columns` remains an ordered list of visible result names.

**Database pages, 2026-12-14 (#267).** GC-000 §11.157 names `DbPage` and
the `dbSelect` endpoint. The service helpers follow §010, e.g.
`db_capabilities` / `dbCapabilities` and `supports_page` / `supportsPage`.
Capability paths and the request keys `table`, `select_method`, `select_qs`,
`select_id` and `caption_field` are data and retain their spelling in both languages.

**Widget choices, 2026-12-14 (#326).** Owner proposed
`=_gramlot.widgets.enum?widget=barCode&property=format` and confirmed “ok procediamo”
for `enum` only. This supersedes the issue's earlier `_widgets` proposal.
The existing system root owns one read-only resolver. The query keys name
the widget and property in the page grammar. Menu `value` and `values`
follow the local choice editors. No `internal` resolver is part of this change.

**Phosphor only — 2026-12-12, gramlot-org/gramlot#298.** Owner rule: icons are always and only Phosphor; Material icons are never added or downloaded. The build writes `index_icons.json` from the Phosphor drawings of the 125 base names and `js/src/phosphor-icon-weights.json` from their thin, light and bold drawings. `phosphor-icon-weights.json` replaces `material-icon-weights.json` and keeps its role. `assets/icons/` and `material-icon-asset.js` are removed. This supersedes `assets/icons/chart.svg` of the 2026-11-04 FrameGrid toolbar note: the base name `chart` replaces it.

**Hosted icon assets — 2026-12-12.** The owner approved option A for the offline gallery (“si”): a core hook that maps a hosted icon name and its weight to an asset of the host, and an export that writes every icon. `setHostedIconAssets` takes `hosted` from the existing `hostedIcons` (the import of `gramlot-index/phosphor/names.json`) and the docs word “hosted pages”. The weight keys `regular`, `thin`, `light` and `bold` are the weight words of GC-096 and of the drawing files. `HOSTED_ICON_WEIGHTS` follows the upper-case constant convention. `hostedIconUrl` is internal.


**Grid export and print dialog, 2026-12-09.** The owner approved the export and print dialog of issue #225 ("Ok, procedi"). Names come from legacy GenroPy where it has one: `downloadAs` and `csv_colseparator` (export slot `opt_downloadAs`, `opt_csv_colseparator`), `print_title` and `orientation` with the values `H` and `V` (`print_gridres` printParams), `ask` (the legacy `ask` attribute), the ask field option `values` (legacy `code:caption` text). Legacy has no name for the three row scopes or for closed branches. The command parameter `scope` (`all`, `visible`, `selected`) takes the word of the issue. `closedBranches` follows the camelCase parameter convention. `formats` is the plural of the existing parameter `format`. `ROW_SCOPES` follows the upper-case constant convention of `EXPORT_FORMATS`. `exportFileName` follows the camelCase function convention.

**Grid column option, 2026-12-09.** The owner confirmed `hierarchical` on the first Grid column. Its value is the path separator, following the GenroPy column declaration. See [GC-445](../public/445-grid.md#gc-445-390).

**Grid store metadata, 2026-12-09.** The owner confirmed `store_meta_path` on
the widget (“concordo”) and a text key using the hierarchy separator (“in funzione
del separatore”). The default metadata sibling appends `_meta` to the store label.
The owner requested a separate “colonna path order” for numeric positioning with the
hierarchy field as the default. The optional row field is `path_order`.
Captions and icons are independent of node identifiers. The owner clarified “[[01]] non fa parte della chiavbe”: leading `[[01]]` is an ordering prefix in supplied Grid paths. The node identifier omits it.

**Grid column option, 2026-12-09.** The owner confirmed `hierarchical` on the first Grid column. Its value is the path separator, following the GenroPy column declaration. See [GC-445](../public/445-grid.md#gc-445-hierarchical).

Document ID: **GC-225**. Started: **2026-10-06**. Each rule names the owner
decision it comes from. Sections marked **Open** record a question, not a rule.

uPlot charts — 2026-12-07, follow-up to #208. Owner: “procedi a realizzare il tutto”
and “deve essere cinfigurabile tramite bag e ricevere dati da bag come le altre”.
Use the existing chartType and render_ inventory for bar, line, area and scatter.
The engineOptions Bag follows seriesOptions. Its uPlot settings use xScale,
leftScale, rightScale, timeZone, syncKey, focusProximity, bands and xFields.
Each band names the two measures in series order and a fill. xFields maps a
measure to its X column. Per-measure path, width, dash, fill, points, size and
spanGaps follow uPlot series vocabulary. Source data stays in the chart store.

Chart type syntax — 2026-11-07, owner decisions of 2026-11-07: each chart type declares its `syntax` (the
word of the owner: "ogni chart type dovrebbe dichiarare la propria sintassi") and its `doc` in its descriptor in
`chart-types/`. A role of the syntax has `name`, `parameter` (the chartView parameter it fills), `count` (1 or
`'many'`), `required`, `dtype`, `caption` and `doc`. `measureLimit` is removed: measures in excess are an error,
never truncated. The error carrying the structured diagnosis is `ChartSyntaxError` (owner choice); its
`diagnosis` has `type`, `role`, `message`, `expected`, `received`, `fix`. A chart that is not drawn shows a notice
(the owner's "avviso"): an icon, one line and More info, which opens an HTML `dialog`; `ChartNotice` builds it for
chartView and gauge. One element per chart type is `chart` followed by the type id with its first letter in
capitals (`chartCandlestick`, `chartBar3D`, `chartMapBar3D`); the prefix avoids `area`, `map` (HTML) and `line`
(SVG). The element name comes from the grammar, so it is the same in Python and JavaScript; the snake/camel
translation applies to API methods, not to element names. A fixed measure role is its own attribute (`open`,
`high`, `low`, `close`; `min`, `q1`, `median`, `q3`, `max`); the role of the one-measure types is `measure`,
because `value` is the node value of Gramlot components (owner, 2026-11-07); a list of measures is `measures`.
chartPane stores the fixed measures in `configpath.measureRoles.<role>`. A component parameter spec may carry
`required: true`: the grammar writes it with `has_default: false`, so the Builders reject the element without it.
`gauge` stays a widget, not a chart type (owner, 2026-11-07).

Chart types funnel, radar, parallel, heatmap and sankey — 2026-11-06: owner approved five new
`chartType` values of `chartView`, ECharts engine only (other engines keep the unsupported-type
message). Descriptors in `chart-types/`, pure option builders in `chart-funnel-options.js`,
`chart-radar-options.js`, `chart-parallel-options.js`, `chart-heatmap-options.js` and
`chart-sankey-options.js`, shared cell reading in `chart-type-data.js`. Funnel, heatmap and sankey
take one measure; radar and parallel take N. Heatmap and sankey use `secondCaptionField`
(heatmap: Y category; sankey: target). Empty measure cells are skipped, never drawn as zero; a radar
row with an empty measure is left out, because ECharts plots an empty vertex at the center. A sankey
cycle is an error message in the chart. Descriptors carry `domains:false`: temporal playback
computes no fixed domains for these types.

Chart types candlestick and boxplot — 2026-11-07: two further `chartType` values of `chartView`, ECharts
engine only. Descriptors in `chart-types/`, pure option builders in `chart-candlestick-options.js` and
`chart-boxplot-options.js`. Candlestick reads exactly four measures as open, high, low, close;
the builder reorders them for ECharts. Colors come from `upColor` and `downColor` in the
series options of the first measure (open); ECharts defaults apply when absent. Boxplot reads exactly five
measures as min, q1, median, q3, max; raw data is not accepted, the host supplies the
statistics. Any other measure count is an error naming the order. A row with an empty value among its
measures is skipped, never drawn as zero. A boxplot row whose values decrease is an error naming its caption.

Chart types treemap and sunburst — 2026-11-07: two further `chartType` values of `chartView`, ECharts engine
only. Descriptors in `chart-types/`, pure option builders in `chart-treemap-options.js` and
`chart-sunburst-options.js`, the shared nested read in `chartHierarchy` (`chart-type-data.js`). The data is a
nested Bag read with `rowMode='attributes'`: each node carries `captionField` and the single measure
as attributes. A node whose value is a Bag is a parent and its nested nodes are its
children at any depth; any other node is a leaf. The value of a parent is the sum of its children, so a parent
that carries the measure is an error naming that node. A null leaf is skipped, a negative leaf is an error,
a parent whose leaves are all skipped is skipped. `rowMode='values'` is an error naming `rowMode='attributes'`
(`ChartTimeView` exposes the `rowMode` of its collection view for this check). The top level is read through the
view, so grid filters and sorting apply to it only. Each top-level node takes one palette color. Each child
takes its own shade of the colour of its parent (#130); a `#rgb` or `#rrggbb` `color` attribute sets the colour of a node
and is the base of the shades of its descendants. Change reaching: the store notice of the page's Data subscription names the top-level
row for an event at any depth and the chart re-renders on every notice, so no change to the `chartView`
subscription was needed. Treemap: breadcrumb on, drill-down on click (`nodeClick:'zoomToNode'`).
Sunburst: root at the center, store order kept (`sort:null`), click zooms to the node. Descriptors carry
`domains:false`.

Gauge element — 2026-11-06: owner approved the element `gauge` in the `charts`
collection (class `Gauge`, tag `gramlot-gauge`, descriptor file `chart-gauge.js`).
The node value is the single value. Parameters: `min`, `max`, `mask`, `thresholds`
(`value:color` pairs separated by commas), `presentation` (`needle`, `ring`, `arc`)
and `caption`. Pure option builders live in `chart-gauge-options.js`. This records
the owner's API; the public guide in GC-480 follows the owner's review of the example.

Drawing pane — 2026-11-05: owner chose `drawingPane` and confirmed parameters
`image` and `annotations`, an image toolbar, and one Data Bag node per annotation
with type, coordinates and style. Text additionally carries its text; freehand
strokes carry their points. Component spelling follows `chartPane`; the class
`DrawingPane` and tag `gramlot-drawing-pane` follow the existing component
conventions. Image coordinates use original image pixels; without an image the
logical area is 1000 × 1000. The initial tools are text, arrow, circle and
freehand, with selection, movement and deletion. This records the owner's design
confirmation, not an implementation or clinical acceptance claim.

Drawing toolbar — owner 2026-11-05 requested an icon toolbar, in-place text
editing, and color and pen size. The existing annotation `color` and `width`
fields carry the chosen style; text font size derives from width. Editing uses
the Text tool on the image or an existing text annotation; Enter commits and
Escape cancels. These are changes to the existing drawingPane, not new API names.

Drawing shared toolbar — owner 2026-11-05 requested the standard slotbar,
SVG icons, smaller text and the selection cursor after text entry. The toolbar
uses the existing permanent `menu`/`menuline` presentation and shared input
components; no slotBar alias is introduced. `drawingController` follows the
existing `gridColumnFilters` Source-owned controller pattern; `drawingState`
and `drawingStatePath` identify its private state Bag under `gramlot.drawing`.
Superseded on 2026-11-08 (plan symbolic-references p7): `drawingState` and `drawingStatePath`
are removed; tool, color and pen size are Data values at the drawingPane node's
`workspaceDatapath` (`_gramlot.workspace.<name>`), read and observed by path.
Text uses 12 + 2 × pen width, at least 14 image units. Committing text selects
the cursor tool. These are implementation details of the existing component.

Image annotation companion — 2026-11-05: owner chose `radiografia_png.ant.tytx`
as the companion name for `radiografia.png`, superseding the proposed
`radiografia.png.annotations.tytx`. The companion contains the TYTX annotation
Bag beside the unchanged image. Owner subsequently confirms the IDE and
gramlot-py-server integration. `document_read` reuses `language`, `content`,
`revision` and `writable`, with `image` and `annotationPath` identifying the
display URL and companion path for image documents. A null revision denotes a
missing companion; the existing document_create/document_save operations create
or update its typed Bag, with the existing write gate and revision checks.

IDE image upload — 2026-11-05: owner confirms uploading image files to the
currently open workspace. `workspace_upload` follows the existing
`workspace_open` host-operation family; `WorkspaceImageTarget` follows the
existing upload-target class convention. `ideUploadCompleted` follows existing
IDE Logic naming, and the private `upload` Data branch holds the shared uploader
queue, context and dialog state. The existing uploader and upload protocol carry
the original file; Remote Edit remains the host write gate.

<a id="gc-225-005"></a>

## 005 · Names come from written conventions

Block ID: **GC-225-005**.

Owner, 2026-10-22: "Direi di chiamarlo gramlot.commands.registerGroup, visto che
vale sia per menu che per toolbar." The shared command registry entry point is
gramlot.commands.registerGroup(namespace, metadata); group.register(name,
definition) retains the reviewed shape. This supersedes the provisional
gramlot.widgets.slotbutton.registerGroup spelling. Naming approval does not
claim an implemented registry. Owner, 2026-10-22: "Sì, confermo il contratto
a cinque campi." GC-335 §080 now fixes sender, target, command, parameters and
modifiers; modifier members are shift, ctrl, alt and meta. command is the full
registered key; publish remains the delivery topic. These names supersede the
earlier frame-bearing payload proposal and do not add aliases.

Collection hook confirmed — 2026-10-22: registerCommands(gramlot) on a
defineCollection descriptor follows the existing camelCase method convention and
describes the confirmed commands responsibility. Owner: "ok", answering the
explicit proposal to use the same hook for preparation/catalogue export and
bootstrap/page activation. See GC-325 §040. No Python descriptor class or CLI
command spelling is chosen by this approval; implementation remains pending.

Collection identity confirmed — owner, 2026-10-22: "ok" to name as collection
identity, single activation for repeated inclusion of the same collection, and
an explicit collision error for different collections sharing that name.
Reuse the existing defineCollection name field; no new identity alias is added.

Command-key collision rule — owner, 2026-10-22: "ok" confirms that uniqueness
uses the full registered key. documenti:save and fatture:save are distinct;
repeating documenti:save is an error without overwrite. Same-collection
deduplication prevents repeated activation; group ownership is still open.

Command namespace ownership confirmed — owner, 2026-10-22: "confermo" to one
collection owning a namespace. Other collections may reference its commands,
but their new commands use another namespace. Collection name and command
namespace retain distinct roles; no equality convention is introduced.

Collection dependency field confirmed — owner, 2026-10-22: "ok" to
dependencies: [common] on defineCollection, where common is an imported
collection object. Use dependencies as the single declaration field; generated
Python/package metadata derives from it rather than a second authored list.

Package descriptor name confirmed — 2026-10-22: GramlotCollection follows
the existing Gramlot-prefixed Python public class convention; it describes a
packaged extension, not the private grammar-only Collection helper. Confirmed
fields name, package, grammar, commands, module, css and dependencies follow
existing concept names and Python lowercase attributes. GC-325 §045 is the
reviewable proposal. Owner replies "ok" to the lightweight descriptor and name
presented in commentary, then "ok" to the complete fields/layout example:
name, package, grammar, commands, module, css and dependencies. GC-325 §045
records the accepted generated package structure; runtime remains pending.

Command-catalogue schema confirmed — 2026-10-22: owner replies "ok" to GC-325 §050:
document_format {name: "gramlot_commands", version: "1.0"}, reusing the portable
document marker convention for a distinct data schema. groups and commands name
the confirmed registry concepts; author/description/label/icon/tooltip/publish
reuse reviewed registration metadata. Schema version is not release version.
Full namespaced keys derive from group and local keys. Owner subsequently replies
"ok" to group "" reserved to the base collection: local name save maps to save,
while nonempty documenti maps it to documenti:save. The catalogue groups key is
also "". No alias or fallback lookup. These are design names, not runtime claims.

Build destination map confirmed — owner, 2026-10-22: "ok" to GC-325 §055:
gramlot.build.json with output and collections entries containing entry and
pythonPackage. pythonPackage follows the JS camelCase field convention; these
fields describe build destinations, not dependency declarations. dependencies
remains the already confirmed JS collection field. Configuration filename and
field names are approved; no CLI spelling is selected.

External collection map confirmed — owner, 2026-10-22: "ok" to GC-325 §060 externals
entries with entry and pythonImport. entry reuses the build module identifier;
pythonImport follows JS camelCase and holds an exact module:attribute reference
to an installed GramlotCollection descriptor. No distribution name is inferred.
Field names and exact descriptor reference form are approved; runtime is pending.

Browser collection specifier confirmed — owner, 2026-10-22: "ok" to GC-325 §065's
generated module key @gramlot/collections/<name>, derived from collection identity
with injective escaping if needed. This is a bootstrap import-map convention,
not a command namespace, npm dependency or alias fallback. It preserves existing
core root/page specifiers and uses a shared hosted entry for the existing
@gramlot/gramlot/components source export. The linking contract is approved;
runtime implementation and host asset-delivery details remain pending.

Build-fingerprint representation confirmed — owner, 2026-10-22: "ok" to GC-325 §075:
Python build_id and JS/module/bootstrap buildId using the existing snake_case/
camelCase convention, plus descriptor files for the generated artifact inventory.
assets/index.js stays the entry; assets/collection.js is the generated payload.
gramlot-build-v1 identifies the hash-input format, not a release.
The SHA-256/wrapper/verification scheme is approved design; implementation is pending.

Confirmed independent preparation CLI — owner, 2026-10-23: "ok" confirms
gramlot-builder build|check with --config (GC-325 §080). The tool name derives from the
existing GramlotBuilder/preparation responsibility; lowercase hyphen spelling
matches existing tool executables. This is a new bounded tool convention,
not an inferred use of the environment-first gramlot CLI. Read-only evidence:
gramlot belongs to gramlot-py-server. Do not create competing entry points or
adapter dependencies. This approves the name/verbs/option as design; implementation
and toolchain distribution remain pending.

Confirmed generator package — owner, 2026-10-23: explicit confirmation of the
preceding toolchain proposal establishes @gramlot/builder as the separate npm
development package in the core repository. The @gramlot scope follows the
existing package convention; builder denotes the already named preparation
responsibility. The Python gramlot package owns gramlot-builder; the npm package
does not introduce a competing executable. GC-325 §085 records the distribution
split, superseding the pending distribution note above. Internal export names,
package discovery and launcher/generator protocol were left open at that point.
Owner confirmation on 2026-10-23 settles discovery and process responsibilities
in GC-325 §090. Exact protocol field names, version values and internal exports
remain to specify; this confirmation introduces no new public API names.

Confirmed bootstrap record shape — owner, 2026-10-23: "ok" confirms retaining
resources.collections with entries {name, url, buildId}. name reuses collection
identity, url the existing resource URL field, and buildId the approved JS
fingerprint spelling (§075), following existing camelCase conventions.
GC-325 §100 records the approved shape; no aliases, new adapter method names
or universal route spelling are approved. Implementation remains pending.

Confirmed Python collection resource APIs — owner, 2026-10-23: "Sì, confermo"
approves GC-325 §105 and
GramlotCollectionResources for the integration-owned resource service. This
extends Gramlot-prefixed public type naming to a collection-resource service;
the bounded class name is now approved. register/url/asset describe
its three operations; base_url, build_id and collection_url follow Python
snake_case (JS counterparts baseUrl, buildId and collectionUrl where applicable).
GramlotServer.collection_url derives from the existing resource-resolution/
theme-URL responsibility and denotes URL mapping only. No adapter route spelling,
internal module path or additional registry lifecycle is approved yet.

Confirmed page catalogue hook — owner, 2026-10-23: explicit confirmation of
startup enumeration and a process-lifetime fixed registry approves GC-325 §110:
GramlotServer.iter_page_classes / iterPageClasses. iter_ denotes an iterable
result and page_classes names the returned classes, separate from resolve_page
which selects one class for a path. Python snake_case and mechanical JS camelCase
follow the existing convention. The enumeration responsibility and name are
approved; no runtime method exists yet.

Confirmed authored collection resources — owner, 2026-10-23: explicitly confirms
defineCollection fields css and assets. css reuses the approved stylesheet
concept in the descriptor/bootstrap; assets names the already agreed packaged
browser resource responsibility. Asset map keys are local to their collection,
not command namespaces. URL is the standard JS URL type, with href for string
access; no new path alias or helper API is introduced. GC-325 §125 records
approval of the declaration contract; implementation remains pending.

Approved generator wire fields — owner, 2026-10-23: GC-325 §130 fixes protocolVersion,
operation, configPath, projectRoot, stagingDirectory, config and externals in
requests; status, collections and diagnostics in results. Multiword fields use
the existing JS camelCase convention; config/externals/collections reuse the
already named responsibilities. Collection records reuse name, pythonPackage,
buildId, grammar, commands, module, css, dependencies and files; diagnostic
level/code/message/collection/path describe outcome/context. Owner confirmation
"Sì, confermo il protocollo e i codici di uscita" approves these fields, version 1,
statuses ok/error and the uppercase underscore-separated diagnostic code
convention (ASSET_NOT_FOUND). This is design approval, not implementation.
GC-325 §135 separately records owner approval of recovery behavior, 2026-10-23
("Sì, confermo questa politica di recupero"). It introduces no new public command
or wire field; transaction storage layout remains an internal implementation detail.

Approved generator entry — owner, 2026-10-23: "confermo punto d’ingresso,
versioni Node ed esbuild" confirms @gramlot/builder/cli (GC-325 §140). The existing
scoped npm package gains an explicit ./cli export for its process-protocol entry;
cli follows the existing command-line module convention. Initial ./src/cli.js is
internal mapping, not a Python hard-coded path or a second public user command.

Approved Uvicorn resource route — owner, 2026-10-23: "ok" to the concrete scope
and behavior proposal confirms /gramlot/collections (GC-325 §145), under the
adapter namespace already used by /gramlot/rpc and /gramlot/close, followed by
collection identity, SHA-256 hex and inventory-relative resource path. This
spelling remains host-owned, not a new universal core route.

- Every name (class, proxy, method, attribute, file, grammar entry, command) applies
  a convention written in this document or in the document it points to.
- A name is never chosen because it is nice, descriptive or easy.
- When no convention covers a case, the convention is decided with the owner,
  written here, and then applied, in this order.
- A naming proposal cites the convention it applies, or states that none covers
  the case.

Owner, 2026-10-06: "le convenzioni sono il fondamento delle decisioni di naming.
Nessun nome deve essere bello, brutto o descrittivo e facile: deve rispettare delle
convenzioni e se per un naming mancano delle convenzioni si decidono, si scrivono e
si applicano."

Gallery source files — owner, 2026-11-09: the owner confirmed “Sì, usa sourceFiles” to declare additional example source paths in gallery catalogue metadata; the Code panel presents the Page and support files in separate read-only tabs (the existing Page editing contract is unchanged). This approves `sourceFiles` as the shared catalogue field, not a general filesystem or editor API.

<a id="gc-225-010"></a>

## 010 · Conventions in force

Block ID: **GC-225-010**.

| Scope | Convention | Source |
|---|---|---|
| Two-axis slider | Use the original Designer name `slider2d` and tag `gramlot-slider2d` in inputs. Its two-way `point` is one Bag with `x` and `y`. Use the shared `min`, `max`, `step` conventions. Use `curve` for the position mapping. The `joystick` variant adds `returnSpeed` and `returnEasing`. | Owner, 2026-12-14 |
| Python and JS | A name exists in both languages; an asymmetry is an error | constitution, owner rule 2026-09-26 (`00-constitution.md:1054`) |
| Python and JS spelling | Python uses snake_case, JS uses camelCase; the JS name is the mechanical camelCase translation of the Python name (`load_collection` ↔ `loadCollection`, `add_branches` ↔ `addBranches`). Owner, 2026-10-06: "sì, traduzione meccanica a camel" | owner decision 2026-10-06 |
| JS markers of Python decorators | A Python decorator `@x` corresponds in JS to the static method `registerX` of the base class of the declared type, called after the class: `InOut.registerRoute('sendMail', {...})`, `Page.registerSource('details')`, `Page.registerEndpoint('m')`. The method annotates the class method. The parameter check (`Signature`) left the core with the routes package in 0.2.9 and is not part of 0.2.14 (GC-230 §015); the marker annotates only. JS has no decorator syntax that Node and browsers run; a method named like the decorator would read as performing the action, while in Python the `@` makes the declaration recognisable. Supersedes the free function `source(Page.prototype.m)`; `Page.registerSource` is in force since 0.2.12 (`js/src/server/page.js`). Owner, 2026-10-06: "non mi piace la funzione volante route, preferirei avere una classe che ha vari metodi tra cui route"; "un metodo route mi pare che esegua il routing, non che lo annoti" | owner decisions 2026-10-06 |
| Server object | The server counterpart of the browser `Gramlot` is `GramlotServer`, whatever the transport (HTTP or Worker messages); the `Gramlot` prefix separates it from the other servers (Kajenn, Node, uvicorn), as `GramlotBuilder` separates from genro-builders. Derived names keep the prefix and the word `Server`: `GramlotFileServer`, `GramlotWorkerServer`, `GramlotServerOptions`; the capacity error is `ServerCapacity`. Rejected: `Host` (owner: "host mi fa schifo e mi confonde"), `ServerAdapter` (an adapter is the code connecting a framework), `EndpointHandler` (`endpoint` is reserved to `@endpoint`, `Handler` to proxies), `GramlotMain` (`main` is already the name of the whole-page fragment; up to 0.2.12 also a URL), `Servant` | owner decision 2026-10-08 |
| Python and JS servers | `GramlotServer` in Python and JS assure the same functionality; they are not identical member by member. Accepted idioms: `params` as keywords or as an object, `ValueError`/`TypeError` on configuration, page logic in `foo.js` or as the `Logic` export. Owner, 2026-10-08: "più che uguale deve assicurare le stesse funzionalità" | owner decision 2026-10-08 |
| Attribute holding the server | An attribute, property or variable holding a `GramlotServer` is named `server`. Where `server` is already taken by the server of the framework or platform (Kajenn `BaseApplication.server`, the `http.Server`/`Bun.Server` returned by `startServer`, the HTTP server of a script), it is named after the class: `gramlot_server` in Python, `gramlotServer` in JS. Owner, 2026-10-08: "ok" | owner decision 2026-10-08 |
| Files | A file is named after the class it holds: `gramlot-server.js`/`gramlot_server.py`, `gramlot-file-server.js`/`gramlot_file_server.py`, as `gramlot-builder.js` | owner decision 2026-10-08 |
| Helper modules | A module of functions without a class is named after what it holds, in both languages: `assets`, `resources`, `conformance` and, provisionally, `files` (`files.js`/`files.py`: `file_below`/`fileBelow`, `THEMES`; see the Source column). Not covered by the row "Files" | existing modules `assets`, `resources`, `conformance`; `files`, `file_below`/`fileBelow` and `THEMES` are a provisional implementation of review p4d, not an accepted name or design: the owner (2026-10-20) places them in the topic of pages and resources, which a dedicated study of the next cycle reorganizes, and the module will be replaced by that organization |
| Example pages | A generic `div` is held in `pane`; `html_main` is held in `main_content`; an element is never named `page` | GC-210 row S14bis (`210-binding-contract.md:755`) |
| Commands | Environment, then verb: `gramlot <environment> new\|gallery`, `gramlot node\|bun gallery`, `gramlot-serverless build\|gallery`, `npm create @gramlot page\|site` | owner decisions 2026-10-02 and 2026-10-05; GC-055 |
| Base of the JS markers | `Exposed` (`js/src/server/page-base.js`) is the base of every JS class whose methods a request names: `Page` and the classes of the objects reached from the page by a method path (`orders.list`, constitution 11.88). It holds only `registerSource` and `registerEndpoint`; `Page` extends it, so `Page.registerSource` is the inherited marker. No convention covered the name: it reuses the word "exposed" that already names `@source`/`@endpoint` methods (`page/base.py` docstring, GC-090 table "Exposed Source method"). Python has no counterpart: `@source` and `@endpoint` are functions and the objects on a path are ordinary objects (accepted asymmetry) | owner decision 2026-10-19 (review plan d-pointer-js: common base with the markers only, `Page` extends it); name chosen in p1, confirmed by the owner on 2026-10-19 |
| Proxies of the Source node | A proxy of the Source node, reached from `this` in inline code, has a free name, clear and not ambiguous; its class states its theme in its docline. `node.requests` (class `NodeRequests`, `js/src/builder/source.js`) holds the request in flight (`inflight`: `method`, `params`, `sentAt`, `cancel()`) and the flag of a call made during the flight (`pending`: a boolean) of `remote`, `dataRpc`, `dataRemote` and `remoteSource`. Browser-only, as `PUT` and `FIRE`: no Python counterpart | owner decision 2026-10-19 (review plan d-oncalling: "i proxy del Source node hanno nomi liberi purché chiari e non ambigui"); name chosen in p1 (d-oncalling-open), confirmed by the owner on 2026-10-19 |
| Server adapter of the page | `gramlot.serverAdapter` is the object of the browser page that holds the server-dependent behaviour; the core consults it, it is not a proxy (owner decision 2026-10-19, review plan d-pointer-separator). Its class is `ServerAdapter`; a subclass names its kind of server before the word, as the transports do (`HttpTransport`, `WorkerTransport`): planned `WorkerServerAdapter`, `KajennServerAdapter`. The row "Server object" rejects `ServerAdapter` as the name of the server object (`GramlotServer`); this class is a different object, on the browser side. Its factory method is `createTransport`, after the `create<Thing>` functions of the code (`createNonce`, `createDispatch`). The module the server names in the bootstrap is `resources.serverAdapter`, read by `PageBootstrap.loadServerAdapter`; the server property is `server_adapter`/`serverAdapter` | `serverAdapter` decided by the owner on 2026-10-19; the class name, `createTransport`, `loadServerAdapter`, `resources.serverAdapter` and the server property chosen in review p4, confirmed by the owner on 2026-10-19 |
| Name syntax | `NameSyntax` holds the syntax of a method name a server declares; `NAME_SYNTAX` is the core default; the server property, the builder property and the bootstrap field are `name_syntax`/`nameSyntax`; `matches(name)` tests a name. No convention covered the name: it uses the words of the decision ("la sintassi del nome"). Its serialisation follows genro-builders `CustomTypes`: `to_dict`/`from_dict` in Python, `toJSON`/`fromJSON` in JavaScript, an exception to the mechanical camelCase translation, as in the library it extends. `NameSyntax` extends the genro-builders `Regex` in Python | chosen in review p4, confirmed by the owner on 2026-10-19 |
| Synchronous call | The synchronous variant of a call takes the suffix `Sync`, as in the JavaScript platform (`readFileSync`, `execFileSync`): `gramlot.rpc.callSync`, the transport `callSync`, `NodeBinding.callSync`, `NodeRequests.submitSync`. The capability of a transport is `supportsCallSync`. Browser only: no Python counterpart. The `dataRemote` attribute is `sync`, the legacy name | owner decision 2026-10-19 (synchronous call and `dataRemote` `sync`); `callSync`, `supportsCallSync` and `submitSync` chosen in review p4, confirmed by the owner on 2026-10-19 |
| Operations shared by the adapters | `GramlotServer.decode_body`/`decodeBody` (request body to text), `close(text)` (the close message, beside `call(text)` for the request envelope, both named after the action of their URL), `theme_css`/`themeCss` (the theme URL of a page class) and `theme_file`/`themeFile` (the file of a `/themes/` URL: it does not read the pages folder, so it is on `GramlotServer`, review p4d); `GramlotFileServer.companion_file`/`companionFile` (the file of a `.css` or `.js` URL below the pages folder; the files of GC-230 §145, the words of §145). `call` takes `identity` beside `owner`, and `evaluate_auth`/`evaluateAuth` receives it | chosen in review p4 (decision d-adapter-api), confirmed by the owner on 2026-10-19 |
| Surface roles | Use Base utility classes `surface--default`, `surface--transparent`, `surface--contrasted`, `surface--muted`, `surface--elevated`, `surface--emphasized`. For the Style field `labelPosition` use the toolbar values `beside`, `below`, `tooltip`, plus `auto` for responsive presentation. | Owner, 2026-12-14 |
| Application Style | Use the existing frame Data scope. `style` holds the editable selection. `fontSize`, `roundness`, `density`, `palette` and `motion` name the adjustments. Use relative reset event `.reset`. FramePage.style_themes / styleThemes supplies the application catalogue as a Bag. DomHandler.loginStyle resolves and optionally saves style preferences. | GC-000 application Style, 2026-12-14 |
| Theme of a page | The page attribute keeps the legacy name in both languages, as `css_requires` and `js_requires`: `css_theme` (`static css_theme` in JavaScript); `False`/`false` loads no theme. The `GramlotServer` option follows the camelCase translation: `css_theme` in Python, `cssTheme` in JavaScript | owner decision 2026-10-19 (d-theme: base theme as a server option, `css_theme` on the page); `css_theme`/`cssTheme` confirmed by the owner on 2026-10-19; the "no theme" value chosen in review p4, to be confirmed by the owner |
| Keyboard focus preference | Page Data uses `focusRing` and the relative `outline` Bag with `width`, `style`, `color` and `offset`. The document state class `gramlot-focus-ring` enables inherited outline declarations. The color token remains `--gramlot-focus-ring`. | GC-000 §11.143, 2026-12-08 |
| Utility classes of the base theme | A utility class of `gramlot-base` is one lowercase word that names what the element is or does (`stack`, `grid`, `card`, `muted`, `actions`, `eyebrow`); a variant adds `--` (`button--quiet`, `status--success`); an icon class has the prefix `gramlot-icon`. `actions` is a row of actions or buttons; `eyebrow` is the small label above a heading. Both words were already the class names of the lesson stylesheets of `gramlot-examples`, which each copied the rules | the names of the lessons; written and added to the base theme in review p4e, confirmed by the owner on 2026-10-20 (they are public theme CSS) |
| Typed literals of the page entry | `Bag`, `BagNode` and `createDecimal` are exported by `@gramlot/gramlot/page` and by the runtime under the names of their libraries (Bag, TYTX), without alias; a date or a time is a `Date`. Python has no counterpart: its pages import `Decimal`, `datetime` and `Bag` from their packages | review p4e (typed literals in JS page modules), confirmed by the owner on 2026-10-20 |
| Lifecycle hooks of server objects | A server-side lifecycle hook or execution helper takes Kajenn's name (Kajenn terminology is the server reference, §015): `PageStore.on_startup` after `BaseApplication.on_startup`, `PageStore.run_sync` after `Server.run_sync`; a JS counterpart is the camelCase translation (`onStartup`, `runSync`). JS `PageStore.runSync` exists since owner 2026-12-11 (gramlot#250, “ok” to the chat reply proposal): it runs the function at once, because store code cannot run beside a controller in one thread, and it keeps chat code the same in both languages. The adapter seam that `run_sync` uses is the private `GramlotServer._invoke_store`, the name the Uvicorn adapter already used for that path; Python only | owner decision 2026-11-06, relayed by the coordinating session; `_invoke_store` and `_run_on_startup` chosen in the implementation, open for owner review |

Widget-name exception (owner, 2026-10-16; constitution 11.84): widget authoring
names are identical in Python and JavaScript. Do not translate a compound widget
name into snake_case in Python. Use one canonical spelling in metadata and docs;
prefer case-insensitive lookup, already supported by both installed Builders.
For example, the proposed `radioButtonText` spelling is shared by both languages;
`radiobuttontext` is a case variant, while `radio_button_text` is not. This exception
concerns widget names, not parameter names or ordinary Python/JS methods and classes.

PageStore PoC names (owner, 2026-10-27): the separate class in the Page module is
PageStore and its recipe entry is main(root), as explicitly requested. The
owner's dataBinder declaration retains the canonical Source grammar spelling
in Python and JavaScript, following the existing dataController/dataRpc family;
the earlier data_binder suggestion is withdrawn. This concerns grammar elements,
not ordinary method spelling. destination_path follows dataSetter; server_path
names the other end of that relation. The internal DataBinder and
PageStoreConnection classes name those responsibilities and introduce no
application proxy. The prototype contract is recorded in GC-250.

Shared-channel extension (owner, 2026-10-27: “ok procediamo con iframe e
finestre figlie, mantenendo una sola websocket nella pagina primaria”): retain
PageStoreConnection for each page's logical channel. Historical record, superseded
by the unified family protocol below: its private window protocol
uses gramlot:page-store, following gramlot:publish; session/recipient and
hello/ready/close follow FrameMessages. up/down describe server-bound/return
delivery, not publication. attach/detach register pageId routes on the existing
store protocol. These internal names introduce no application API or proxy.

Python PageStore reactivity (owner confirmation, 2026-10-27): BindingRuntime,
DataChange and DataRegistration mirror the existing browser responsibilities;
Python modules and fields follow snake_case. GramlotBuilder's private
_start_reactivity/_stop_reactivity own runtime activation for PageStore only.
The existing positional node remains the recipe Source node; optional named
_node, _reason and _triggerpars mirror the browser provider trigger fields
(_node is the changed Data node). Only these reserved context fields are
selected by Python callable signature; authored arguments remain strict.
No automatic browser-Source execution or new application proxy is added.

Shared WebSocket RPC (owner request, 2026-10-27): WebSocketTransport follows
HttpTransport/WorkerTransport and implements their existing call/close/dispose
contract. ServerAdapter.createTransport receives an optional channel, the
existing PageStoreConnection; no new authoring proxy is introduced. RPC uses
the unchanged id/pageId/contentType/name/params envelope, distinguished from
binder operations by absence of op. Responses retain id/contentType/value or
error and add pageId for window routing. The internal cancel operation carries
pageId/id; it follows AbortSignal cancellation and does not promise rollback.

Unified family protocol (owner, 2026-10-27): retain FrameMessages and place its
single instance privately at gramlot._frames, alongside _subscriptions and
_pageStore. children exposes that internal registry's direct-child records;
parent describes the immediate frame parent or opener. No new public proxy.
The private message marker becomes gramlot:message (gramlot:<noun> convention);
hello/ready/close retain session/recipient and carry page readiness plus channel
state. All data messages have kind=message, channel and a TYTX wire. publish and
server name their existing responsibilities; registerChannel/setChannelState/
unregisterChannel/send describe internal operations. PageStoreConnection uses
the server channel, with no second handshake. The existing pageId identity may
select a directly registered child in a publish descriptor; parent also covers
the opener, and iframe keeps its existing Source/id syntax. Recursive broadcast
and arbitrary-window targeting remain excluded.

PageStore topic publication (owner 2026-10-27): keep publish(topic, payload) for
local PageStore publication, mirroring Gramlot.publish. Existing subscribe_<topic>
grammar attributes declare Python controller/formula subscriptions; no new tag.
The browser descriptor adds server (the destination) beside existing pageId.
On the server channel, op=publish carries topic/payload and optional targetPageId;
pageId remains the sending page identity. GramlotServer.publish(text, owner=...)
mirrors call(text, owner=...) as the transport-neutral dispatcher. BindingRuntime
owns the recipe's private topics index and publication execution; the reserved
_subscription_kwargs follows the existing browser provider context. No second
window protocol or socket is added; binder registration remains separate.
The internal PageStoreConnection.preparePublish follows FrameMessages.prepare:
it validates readiness and captures the typed payload before local subscribers
run, returning the forwarding operation.

Publication acknowledgement (owner 2026-10-27): reuse RPC id, contentType=data,
value and error envelopes and the PageStoreConnection calls correlation map.
The publish request retains op=publish, topic, payload and optional targetPageId,
adding id. The response has no op and returns value="ok" or the existing
code/name/message error structure. Server-targeted Gramlot.publish returns a
Promise resolving to "ok" or rejecting with the existing RpcError. Local and
window publications retain their synchronous return. No acknowledgement proxy,
second pending index or additional transport is introduced.

Acceptance-only acknowledgement (owner 2026-10-27): rename the neutral
dispatcher to prepare_publish, following PageStoreConnection.preparePublish.
It validates and returns (response wire, dispatch callable); a refused
publication has no dispatch. The adapter sends the response before invoking
the prepared callable. Local PageStore.publish continues to run subscribers.
No wait flag, new public proxy, queue or response format is introduced.

<a id="gc-225-015"></a>

## 015 · Primary objects and proxies

Block ID: **GC-225-015**.

Decided proxies of `Gramlot`, each with the theme of its class docline:

- `gramlot.src` (`SourceHandler`): the Source and every change of it. Holds
  `builder`, `source`, `renderer`, `binding`, `logicRegistry` and the functions
  `startSource`, `mountMainSource`, `prepareSource`, `remoteSource`.
- `gramlot.rpc` (`RpcHandler`): the exchange with the server. Holds `transport` and
  `remoteRequests`.
- `gramlot.dom` (`DomHandler`): the DOM and its correspondence with the Source.
  Holds `getDomNode`, `getBaseSourceNode`, `reference`.
- `gramlot.utl` (`UtilitiesHandler`): page utilities grouped by theme. Holds the
  group `inout` (`gramlot.utl.inout.sendMail`). Owner, 2026-10-06:
  "gramlot.utl.inout.sendMail".

Decided for the first pass of 0.2.10 (owner, 2026-10-07: "va bene: è un primo
passo"):

- Every handler extends one base class `Handler`, whose constructor stores the
  `gramlot` reference and does nothing else.
- A handler has no implicit delegation to `Gramlot`: no alias, getter or
  forwarding for a moved name.
- The handlers are created at startup, in `Gramlot`'s constructor: `src`,
  `rpc`, `dom`, `utl`. The binding order is the one of source plan §4.3 — the
  builder, then the binding subscribed to its Data, then the renderer — and
  `SourceHandler` sets `gramlot.src` before creating its classes, because the
  binding reaches the builder through it. `InOut` and `gramlot.data` come after
  the renderer: nothing reads them during construction. Owner, 2026-10-07: "ok".

Decided by the owner on 2026-10-06, after the legacy `genro` object
(`genro.rpc` → `GnrRpcHandler`, `genro.src` → `GnrSrcHandler`):

- A primary object has three kinds of members only: its own lifecycle functions,
  its data, and proxies.
- A proxy is a defined element with rules. It holds one theme; every function of
  that theme lives in the proxy, never on the primary object.
- The class of a proxy states its theme in one sentence in its docline.
- A function of the browser is reached by a logical path
  `gramlot.<proxy>.<group>.<function>`: the proxy names the theme, an optional
  group names a part of it (`gramlot.utl.inout.sendMail`). Owner, 2026-10-06: "il
  punto è di avere una sorta di route logica gramlot.xxx.yy.zzz".
- The class of a proxy is the full word of its theme followed by `Handler`, with
  no product prefix: `gramlot.utl` → `UtilitiesHandler`, `gramlot.src` →
  `SourceHandler`, `gramlot.rpc` → `RpcHandler`, `gramlot.dom` → `DomHandler`
  (RPC and DOM are already full names). Owner, 2026-10-06: "preferirei che la
  classe primaria di proxy gramlot.foo si chiamasse FooHandler"; then "allora farei
  utl UtilitiesHandler", and for the general rule "sì, più o meno".
- The name of a proxy is three lowercase letters, so that a proxy is recognised
  by its name, as in the legacy (`genro.rpc`, `genro.src`, `genro.dom`). Owner,
  2026-10-06: "qualsiasi sia deve essere riconoscibile; per ora con le tre lettere
  ce la siamo cavata bene".
- A handler is a namespace branch of `gramlot`: it groups the functions of its
  theme and manages the existing classes of that theme (for example the renderer,
  the transport). It does not replace them, and their names do not change.
  Owner, 2026-10-06: "le classi vanno bene [...] le classi handler sono solo dei
  diramatori in namespace da gramlot".
- A handler is not a `RoutingClass`: in the browser the functions of a handler
  are called directly, there is no routing. The decision of 2026-10-06 is
  superseded; the routes package written for it left the core in 0.2.9 and lives,
  unpublished, in `genro-org/genro-routes-js`. Owner, 2026-10-07: "nel browser non
  c'è un vero routing ma chiamate dirette".
- The browser primary object is `Gramlot`. On the server the same rules apply to
  `Page`. Kajenn terminology (server, application, `code`, `mount`, avatar) is the
  reference on the server side.

Owner, 2026-10-06: "i proxy server e client sono elemento definito con regole.
Quindi la scrittura del codice non è totalmente libera e di fantasia ma deve
adattarsi a regole e cercare una standardizzazione."

<a id="gc-225-020"></a>

## 020 · Open

Block ID: **GC-225-020**.

- No open question. The question on `Host` (primary object with proxies or
  boundary object) is closed by the name `GramlotServer` (§010, owner 2026-10-08)
  and by the protocol rules of GC-230: the server object exposes the protocol,
  its adapters connect it to a framework.

<a id="gc-225-025"></a>

## 025 · Current code against these rules

Block ID: **GC-225-025**. State after 0.2.14 (browser in 0.2.10, server in 0.2.12,
client/server contract in 0.2.14).

- `Gramlot` (`js/src/gramlot.js`) holds only lifecycle (`start`, `loadMain`,
  `dispose`, `abort`, `pagehide`, `loading`), data (`pageId`, `state`, `data`,
  `logic`, `window`) and the proxies `src`, `rpc`, `dom`, `utl`. No themed
  function is left on `Gramlot`.
- The handlers live in `js/src/handlers/`; the existing classes they hold keep
  their names.
- `gramlot.rpc` (`RpcHandler`) has one function, `call(contentType, name, params,
  {signal})`, which sends the GC-230 envelope and resolves with the value or rejects
  with `RpcError`. It holds the transport: `HttpTransport` (`js/src/http-transport.js`,
  formerly `MainTransport` in `transport.js`), the shared-channel PoC's
  `WebSocketTransport`, or one injected with the same `call`.
  `call` is the one cancellation of a request: `signal` and `gramlot.abort` abort it
  and it rejects at once; `remoteRequests` holds the AbortController of each call in
  flight by envelope id and is written only by `call`.
- Names of the review of 0.3.5, phase p3 (internal, browser only):
  `NodeBinding.call(contentType, request)` sends the request of a node through
  `gramlot.rpc.call`, the close of the node aborting it: same verb and argument order
  as `RpcHandler.call`. `SubscriptionsHandler.subscribeNode(node, callbackFor)`
  subscribes the `subscribe_*`/`selfsubscribe_*` declarations of a node: built as
  `publishNode` of the same class. `BindingRuntime.askDialog` holds the page's
  `AskDialog`, as `inlineCompiler` holds `InlineCompiler`;
  `BindingRuntime.subscriptions` is the private `_subscriptions` of the instance,
  given at construction (§040). No convention covers a shared module function: the
  random id helper `randomId()` and its file `js/src/random-id.js` (file named after
  what it holds, §010) are names chosen by the implementation. The owner confirmed
  all the names of this item on 2026-10-19.
- `GramlotServer` (`src/gramlot/server/gramlot_server.py`,
  `js/src/server/gramlot-server.js`) and `GramlotFileServer` assure the same
  functionality in both languages: `close_all`/`closeAll` empties the registry,
  the base `Page` is rejected as a page, an unknown Source method raises
  `SourceNotFound`, the Source builder carries the method name, JS errors carry
  their class `name`, `GramlotFileServer` reloads pages per `reload`/`GRAMLOT_DEV`.
  Both answer every envelope with `call` and announce `capabilities`; the
  `auth` evaluator is `evaluate_auth`/`evaluateAuth`.
  The page registry is private in Python (`_pages`, `_prune`) and public in JS
  (`pages`, `prune`); adapters call `close_all`/`closeAll` instead of reaching the
  registry. `registerPage` exists only in JS: only the
  serverless Worker uses it.
  The run of a request and its parsing are private in both languages: `_run`/`#run`,
  `_run_call`/`#runCall`, `_parse_request`/`parseRequest` (a module function not
  exported). `_run`/`#run` counts the calls in progress of the page
  (`_page_calls`/`pageCalls`) and `_run_call`/`#runCall` runs the method. The expiry of a
  page used now (opening and the end of each accepted call, GC-230 §010) is
  `_expiry`/`#expiry`, private as the run, so there is one place that adds
  `page_ttl`/`pageTtl` to the clock. `_page_expired`/`#pageExpired` is the one test of
  an expired page: past expiry and no call in progress.
- `Page.registerSource` replaces the free function `source` in JS; Python keeps
  `@source`. Endpoints are declared with `@endpoint` (Python) and
  `Page.registerEndpoint` (JS), both with an optional `auth` rule.
- `Exposed` is the JS base of `Page` and of the classes reached by a method path; it
  holds `registerSource` and `registerEndpoint`. `resolve_declared`/`resolveDeclared`
  (`page/base.py`, `page-base.js`) resolve a request name, `method` or
  `a.b.c.method`, from the page (constitution 11.88).
- `node.requests` (`NodeRequests`) is the one proxy of the Source node: the request
  rule of `remote`, `dataRpc`, `dataRemote` and `remoteSource` (constitution 11.88).
- The protocol of every adapter is GC-230 (contract and realisations), with the
  conformance check `check_protocol`/`checkProtocol`.

<a id="gc-225-030"></a>

## 030 · Dedicated inspector tool

Block ID: **GC-225-030**.

Owner, 2026-10-14: "esatto : ora noi dovremo fae poi molti webcomponent ma ueto è a
parte e dovrebbe evere un suo nome sesempio gramlot-tools-inspector", followed by
the explicit implementation instruction recorded in constitution 11.61.

The dedicated tool and custom-element name are `gramlot-tools-inspector`.
`GramlotToolsInspector` is the mechanical class spelling of that name; its file is
`gramlot-tools-inspector.js`, applying §010's class/file convention. Its folder is
`tools/gramlot-tools-inspector/`. The explicit target property is `gramlot`, using
the existing name for a browser `Gramlot` instance. Browser lifecycle methods use
the platform's `connectedCallback` and `disconnectedCallback` names.

This names this browser-only component; it establishes no general Web Component
naming hierarchy, Python widget grammar, registry, or server counterpart. Local
state and implementation methods follow the existing JS camelCase spelling.

The optional package entry is `@gramlot/gramlot/tools/inspector`, separate from
the core runtime entry. The component's native `close` event reports user closure.
The gallery uses `gallery:inspector-set` and `gallery:inspector-state`, following
its existing `gallery:theme-set`/`gallery:theme-ready` message convention. The
footer button is `gallery-inspector`; these are gallery-local HTML IDs/messages,
not framework proxies or a new component registry.


The owner's editing/breakpoint correction (11.61, 2026-10-14) retains the same
component name and target property. Internal editor state uses `editor` and
`breakpoints` Data paths; named Logic methods use camelCase (`applyEdit`,
`addAttribute`, `removeAttribute`, `setBreakpoint`, `removeBreakpoint`). Breakpoint
roots are `data` and `source`, modes are `debugger` and `console`, following the
DevTools tool's existing vocabulary. No new core proxy or public event is added.


The owner-approved 2026-10-18 structural inspector increment retains these conventions:
`InspectorHistory` / `inspector-history.js` follows the existing InspectorStyles class/file
pattern. Local `history` and `insert` Data paths and camelCase Logic methods describe
tool-owned state. Commands `catalog`, `insert`, `remove`, `move`, `undo`, `redo` extend
the explicit bridge protocol; `history` reports available operation labels. The tree
adds `dragEnabled`, `fixedPaths`, `revealPath` and `rowActions.position` (`start`/`end`)
and `hiddenPaths`, following its existing property vocabulary. `tree-drop` extends
`tree-action` with `{path, destination, placement}` (`before`/`inside`/`after`).
`application/x-gramlot-source` identifies an internal native drag, not a serialized
Source or a public transfer format. These are tool contracts, not core proxies.


<a id="gc-225-035"></a>

## 035 · Provisional inspector components

Block ID: **GC-225-035**. Owner decision: constitution 11.62.

The generic Source element is `webcomponent` in both languages, with the literal
`code` parameter. Temporary custom elements use `gramlot-poc-<name>`, separate from
`gramlot-tools-inspector`. Their implementation lives under `tools/poc/`; classes
and files mechanically follow the tag (`gramlot-poc-tree` → `GramlotPocTree` and
`gramlot-poc-tree.js`). Helpers follow the Python/JS spelling rule:
`webcomponent_code` ↔ `webcomponentCode`.

The tree preserves PoC property names `storeBag`, `selectedPath`, `rowActions` and
its `tree-action` event. Selection uses the browser `change` event, handled through
`connect_onchange`. No `gnr-set` compatibility route is introduced. These are
provisional component contracts, not a general property-binding convention.

The composition applies the same mechanical naming to `gramlot-poc-palette`,
`gramlot-poc-tabs` and `gramlot-poc-splitter`. Palette `title`/`close` and tab
`role`/`aria-selected` use platform vocabulary. The splitter slots are `top` and
`bottom` for its bounded vertical layout. Tree row actions retain their descriptor
and add `activePaths` (relative paths) for the DevTools breakpoint indicators.
These names describe provisional component internals, not additional core proxies.

The approved frame bridge uses `InspectorConnection` (panel-side connection),
`attachInspectorAgent` (explicit page-side binding) and `targets`/`selectedTarget`
on the tool. Target records use `id`, `title`, `connection`; these are tool-local
metadata, not application Source proxies. Files use `inspector-bridge.js`. Gallery
handshake names `gallery:inspector-ready` and `gallery:inspector-connect` extend
the existing gallery message prefix; actual inspection uses a transferred port.

The owner's 2026-10-14 indicator correction extends the existing `activePaths`
row-action descriptor with `conditionalPaths`, using the same relative-path
convention. It marks which active breakpoint indicators are conditional; the
CSS state class is `conditional`. No new core API or application state is added.

The owner's 2026-10-14 palette correction adds `collapsed` as a boolean property
and reflected attribute on `gramlot-poc-palette`, following native boolean
attribute conventions. Its toggle uses standard `aria-expanded`/`aria-controls`.


Root installation and index-page names (11.63): `installable`, `app_icon` ↔
`appIcon`, and `manifest(base_url=...)` ↔ `manifest({baseUrl})` follow the Page
property/method and mechanical snake/camel conventions. `page_manifest` ↔
`pageManifest` belongs to GramlotServer. The reusable Page is `IndexPage`, in
`index_page.py`/`index-page.js`; its authoring hooks use the same snake/camel rule.
The application-root manifest resource is `app.webmanifest`, with standard web
manifest keys (not translated to Python spelling). These names implement the
owner-confirmed root-installation and reusable-index scope of 11.63.

The index's properties are `logo_url` ↔ `logoUrl`, `shell_id` ↔ `shellId`, and
`navigation`; navigation records use `key`, `title`, `children` and `url`.
The Page hooks are `introduction`, `group_panel` ↔ `groupPanel`, `panel`, `header`, `footer`
and `behavior`. `IndexLogic.indexMount` and `mountIndexPage` name the browser
implementation, exported through the Page entry; the runtime subpath is
`index-page-runtime`. Shell DOM classes use `index-`; the owned-frame theme
messages use `index:theme-ready` and `index:theme-set`. These are index internals,
not new builder attributes or markers. Gallery-specific content keeps its names.

Phase 4 uses `require_style_class_attributes` ↔ `requireStyleClassAttributes`
for the shared renderer guard, following existing `require_no_script_attributes`
↔ `requireNoScriptAttributes`. This is an internal validation function for the
already approved string/null contract, not a new authoring API.


<a id="gc-225-040"></a>

## 040 · Public messaging methods and private subscriptions

Block ID: **GC-225-040**. Owner decisions: constitution 11.68, superseded in
access-point placement by 11.70 (2026-10-15).

The primary command is `gramlot.publish(topic, payload)`, with one object of named
data. It delegates to an instance-owned subscription service. Applications do not
publish through `gramlot.subscriptions.publish`; there is no second public alias.
The owner corrected the earlier access-point decision: "poi ho detto che preferisco che il comando sia gramlot publish e poi lui usi subscriptions o addirittura _sunscriptrios per ditre che è privato".

Owner follow-up (constitution 11.70): "anche subscribe e unsubscribe li metterei direttamente su gramlot, con _subscriptions privato. poi vediamo come fare il publish verso un nodo specifico".
The public methods are `gramlot.publish`, `gramlot.subscribe` and
`gramlot.unsubscribe`. Their instance-owned service is named `_subscriptions`,
a private property, not a public proxy. The earlier long public proxy exception
is superseded. Internal class/file names still require a naming record before
implementation.

Subscription signatures, further publication options, Source declarations and
delivery/lifecycle/routing semantics remain proposals. The syntax for publishing
to a specific node is explicitly left for a subsequent design discussion.
The object payload was selected under the owner's explicit delegation in 11.68;
reference restoration remains in scope under 11.69. No new runtime API is claimed.


Implementation follow-up (11.72): preserve the legacy topic string or object
containing `topic`, `nodeId`, `parent`, `iframe` as appropriate; no third routing
argument. `nodeId` is the legacy descriptor key and refers to Gramlot's existing
`node_id` Source identity. `SubscriptionsHandler` / `subscriptions-handler.js`
follow the established Handler/class-file convention and are private behind
`_subscriptions`; public `subscribe(topic, callback)` returns a registration for
`unsubscribe(registration)`, as the legacy topic subscription API. Source-node
`publish(topic, payload)` retains the legacy self-topic operation. Source-node
`subscribe`/`unsubscribe` already belong to Bag change observation and must not be
overridden. Declaration prefixes retain the legacy spelling. No public alias or
second registry is introduced for authored references.


Interframe implementation naming (11.72 postMessage follow-up): internal
`FrameMessages` in `frame-messages.js` describes the transport responsibility,
following existing PascalCase class / kebab-case file convention. The protocol
marker was `gramlot:publish`. Historical record: the owner-requested unified
family protocol on 2026-10-27 supersedes it with `gramlot:message`, shared by
publications and server traffic. FrameMessages now belongs privately to Gramlot
at _frames; SubscriptionsHandler consults that instance.


Native ask implementation: internal `AskDialog` / `ask-dialog.js` follows the
class/file convention. One generated `ask_<id>` named Logic group per page owns
its request lifecycle. Each dialog has a temporary `ask_<id>` Source branch and
Data context, removed on completion/disposal; these are private generated names,
not the deferred reserved `_gramlot` system Data contract. Existing `ask`/`_ask`,
`_ask_if`, `_ask_title`, `_ask_onCancel`, `askIf`, `_if` and `_askResult` retain
legacy spelling. Fluent `.ask()` remains unimplemented rather than an alias.


Transport boundary: internal `assertTransportData` in `references.js` rejects live
Source nodes and DOM objects before TYTX serialization for RPC or frame messages.
It validates named payload content, including Bag values/attributes; it does not
convert live objects to alternate addresses or resolve descriptors remotely.


Inspector CSS trial (11.73): `InspectorStyles` / `inspector-styles.js` follows
§010's class/file spelling and §030's browser-only tool boundary. The tab and its
private Data branch are `styles`; named Logic and explicit port commands use
camelCase (`setStyle`, `resetStyle`, `resetStyles`). Existing CSS variables keep
their `--gramlot-` names. No core proxy, JS marker or Python authoring API is added.

Inspector CSS download (11.73 follow-up): private `styleDownloadUrl` and
`styles.downloadUrl` / `styles.noDownload` follow the tool's camelCase field
and Data conventions. The downloaded artifact is `theme-overrides.css`, as
approved in the owner's download proposal. No new public API or port command.

Shared DevTools inspector (11.74): `inspector-agent.js` holds the existing
`attachInspectorAgent` responsibility without importing a page runtime. The
optional package entry is `@gramlot/gramlot/tools/inspector-agent`, alongside
`tools/inspector`. The `embedded` attribute selects panel presentation. The
extension retains its existing namespaced envelope and uses `connectionId` to
isolate each explicit inspection connection. No core proxy or discovery marker.

The existing `inspector-bridge-` subscription prefix has a random per-connection
suffix, avoiding collisions between separately loaded copies of the shared agent.


Plain button (11.75): `html_button` uses the existing `html_` authoring convention
but is a distinct Source tag in both languages; grammar `render_tag: button`
maps it to native HTML. `button` keeps its Gramlot identity. `_delay`, `_counter`
and `button_counter` retain their existing/legacy spelling. No new proxy or marker.


<a id="gc-225-045"></a>
## 045 · Localization type and shared page metadata

On 2026-12-22 Giovanni confirmed Grid headers in thread
01a2998d-0365-7d42-b21a-8cb9410235a2. In the structural grammar, use
Builder's existing annotated text type with the metadata value `intl_str`
for `column.name`, `column.title` and `colgroup.name`. Keep `field` and
`code` as identifiers even when displayed in place of a missing caption.

On 2026-12-22 Giovanni also approved `aria-label` for component localization
(thread 01a2998d-0365-7d42-b21a-8cb9410235a2). Use the existing DOM spelling
`gramlot_component['aria-label']` for the text qualification. The existing
DOM name projection maps `aria_label` to this same name. Keep the attribute
on the DOM path, outside component parameters. ID references such as
`aria-labelledby` and `aria-describedby` are never text to translate.

On 2026-12-22 Giovanni approved qualifying translatable positional text on
all components (Gramlot core planning thread 01a2998d-0365-7d42-b21a-8cb9410235a2).
The component grammar uses `gramlot_component._text` with `dtype: 'T'` and
`qualification: 'intl_str'` for that content. It describes the scalar node
value and the same text preserved in `_text` when children are added.
Keep it separate from keyword parameters. This covers button, toggleButton
and dropDownButton captions. Command identifiers, separators, numeric values,
bindings and child structures are not translatable captions.

Owner, 2026-10-16: proposes `intl_str` for localizable parameters in Builder/Routes
signatures, distinguishes SQL `name: str` from `name_long`/`name_plural: intl_str`,
and confirms that display `label` must be typed accordingly. The name denotes a
semantic string type. Owner follow-up accepts the design alias
`intl_str = Annotated[str, "intl_str"]`: the same spelling identifies the annotation
marker. Concrete text stays in arguments/defaults; values stay strings. The shared
Genro owning package/import path and Routes/JS descriptor details remain undecided.
Do not invent additional public aliases, a string subclass or a TYTX value tag.

Owner names `pages/_metadata` and confirms it holds common page properties, including
source language. Preserve `_metadata` as the chosen location/name direction; no
extension, file format or specific source-language metadata key has been chosen.
See [GC-240](../future/240-localization-decisions.md) and constitution 11.78.
These names are recorded for design; no API implementation is claimed.

2026-12-22 · The owner chose `sourceLanguage` for the authoring package
metadata and Builder option in both languages (constitution 11.78).
The suffix `::[language]` on a qualified literal is text, including when a
context is explicitly supplied as `::[language/context]`. It is not a TYTX type.
The package metadata file format remains open.

2026-12-22 · The owner confirmed “ma a questo punto non sarebbe più semplice
mettere _intl_strings direttamente sul builder ?” followed by “ok”.
The per-Builder set is `_intl_strings` in Python and `_intlStrings` in JS.
Collect marked Source literals during authoring, before authorization filtering.
This set is internal and never a Source or Data attribute.

Source serialization (2026-12-22). The owner proposed “prepare_nodes” to
combine filtering, references and localization. Internal iterators use
`_prepare_nodes` and `_prepareNodes`. The per-call `localizer` receives
the full marked string. None/null means missing. An empty string is valid.
The Builder collects distinct literals before authorization, as requested.

<a id="gc-225-050"></a>
## 050 · Shared labelbox presentation

Owner-approved contract, 2026-10-16 (GC-205 §090; constitution 11.79): `labelbox`
names shared label/control presentation, not yet a standalone Builder method or
custom-element tag. `lbl` is its localizable label text. `lbl_` addresses label
attributes; `box_` addresses the outer container; `box_l_` and `box_c_` address
the label and control containers. Specific groups take precedence over `box_`.
The explicit parameter `lbl_position` takes precedence over generic `lbl_` routing.
Its resolved values are `TL`, `TC`, `TR`, `L`, `R`, `BL`, `BC`, `BR`; omission defaults
to `TL`. It accepts a literal or reactive pointer, including `^position`.

Use `lbl_position` instead of legacy `lbl_side`; no alias, `lbl:position` syntax or
`lbl_c_` group is introduced. This settles these contract names only; JS descriptor
keys, classes, DOM tags and the input's authoring name remain proposals.

<a id="gc-225-055"></a>
## 055 · Pointer templates, expressions and placeholders

Owner confirmation, 2026-10-16: "ok teniamo : per i template e := per le espressioni,
con {} per il valore e {nome} per gli altri attributi. aggiorna il contratto".
Use `pointer:template` for text interpolation and `pointer:=expression` for a typed
JavaScript expression result. Recognize the explicit delimiter; do not infer mode
from content. In both modes `{}` denotes the resolved pointer value and `{name}`
another resolved attribute of the same Source node. `#` is not a placeholder.

Examples: `width="^width:{}px"`, `width="^width:{}{unit}"` with `unit="^settings.unit"`,
and `readonly="^draft:=!{}"`. This is shared attribute-pointer syntax, not CSS-only.
Owner clarification excludes widget `value`: neither suffix mode is permitted there;
ordinary `value="^name"` remains unchanged. See GC-210 §095 for the exact boundary.
`mask` uses `{}` instead of `%s` in the new design; no `msk` or legacy placeholder
alias is approved. The intervening `#`, automatic mode-detection and always-evaluate
proposals are superseded. Historical scope: that decision did not remove `${...}` templates. The owner-authorized Builder alignment of 2026-10-17 now makes ordinary `${...}` text literal; use explicit pointer suffixes.

Owner follow-up accepts required-by-default template slots: `{}` / `{name}` block
composition and return null on an empty string, while `{?}` / `{?name}` explicitly
allow empty-string interpolation. The `?`
marker does not allow null or nonexistent attributes. This scope is text templates;
expression-mode optional slots and standalone mask behavior are not inferred.

See GC-210 §095 and constitution 11.81 follow-up for scope, typed-value handling and
remaining grammar/consumer details. These names now have a development implementation, not a published release; expression evaluation must not paste data contents into executable code.

Owner path-name correction (2026-10-16, constitution 11.81): every path segment
name matches `[A-Za-z0-9_]+`; dots separate segments. Existing addressing operators
remain syntax rather than part of a segment name. Thus `:` cannot be a name
character: the first `:` opens the suffix and a following `=` selects expression
mode. Further colons are part of the template/expression. No escape for colons in
path names is needed. This is the intended Gramlot contract; the currently permissive
Bag implementation is not changed by this record. Owner follow-up does not require
runtime validation: callers using other characters are outside the supported contract
and may encounter side effects. Documentation alignment for both Python and JavaScript
is requested in [genro-bag #73](https://github.com/genro-org/genro-bag/issues/73).

Implementation naming (2026-10-16): internal `binding/pointer.js` owns
`pointerTransform`, `pointerDependencies`, `preparePointerItems` and
`resolvePointerAttribute`; these are
module functions, not new application proxies. Python static authoring uses
`page/pointer.py` with snake_case equivalents. Source uses Builder's existing
runtime-value resolver hook to supply transformed, typed attribute values. A
per-resolution `current` map holds all Source attribute inputs, shared by named
references and projection; it is neither DOM-derived nor persistent page state.
`InlineCompiler.compilePointerExpression` uses the existing activated-code compiler.
Typed expression inputs use the compiler-local parameter `_pointerValues`; it is
not a Source attribute or a public variable. Existing datapath/timer registration
fields become private registration sets to include named reactive dependencies.
Owner confirms "Sì, _F locale alle espressioni": `_F` is an expression-local helper
calling the owning page's `gramlot.format`; it is not installed on window/globalThis.

<a id="gc-225-060"></a>
## 060 · Formatting entry point

Owner-confirmed direction, 2026-10-16 (constitution 11.82): use `gramlot.format`
for formatting a value. Do not introduce the competing `gramlot.formatter.format`
proxy or a formatter-factory meaning for this entry point. Recover the useful
legacy `_F` calling model with a modern implementation; the exact overloads,
supported patterns and helper exposure are still to be documented and confirmed.
Natural-language date parsing remains a separate responsibility. This is an
accepted API name and implementation assignment, not a claim of shipped support.

Format names (#245, 2026-12-09): a named format is lowercase, with words
separated by `-`: `color`, `color-text`, `color-text-name`. A boolean metaformat
is a name after `#`, with the same rule as icon names.

<a id="gc-225-065"></a>
## 065 · Date-expression parser port

Owner, 2026-10-16: "allora portiamola subito in gramlot" after the demonstrated
PoC `parseDateExpression(text, options)` API. Preserve this function name and its
`workdate`, `locale`, `twoDigitYearAhead` options and result keys. It is a named
JavaScript package export, usable by page Logic, Node and Workers. It is not a
new Gramlot proxy, instance alias or Python Builder method.
Public type names follow the function: `DateExpressionOptions`,
`DateExpressionResult`, `DateExpressionErrorCode`. No alternate parser API is
introduced. See constitution 11.83 and PORT-0009-date-expression-parser.

Owner, 2026-10-25: the parser comes from `@genrojs/toolbox`; Gramlot re-exports
it with the same name, options and type names. Gramlot no longer has its own
`date-parser/` module. See the constitution entry "Date-expression parser from
Toolbox" (gc-000-toolbox-date-parser).


Toolbox alignment, owner "o procedi", 2026-10-16: retain this JS API, but
`twoDigitYearAhead` has the same numerical meaning as Python `pivot_year`.
The window is now [work year + value - 100, work year + value - 1].
Empty input returns an open period; `EMPTY_EXPRESSION` and `REVERSED_RANGE`
are no longer parser error codes. No alternate spelling or compatibility option.

Formatter option follow-up — 2026-10-16: owner "ok" confirms the second argument
as a pattern string or options object using `pattern`. The short string form means
`{pattern: string}`. `format` remains the operation name; no `format` option alias
is approved. See GC-235 §085 and constitution 11.82 follow-up.

Incremental formatter implementation, 2026-10-16 (owner "per ora impostalo anche
se incompletom"): retain the sole public method `gramlot.format(value, options)`.
`FormatOptions` names its TypeScript options, following the method's name.
Internal `format.js`/`formatValue` implement that method without another package
export or public proxy. Initial options are the agreed `pattern`, `locale` and
`mask`; no page-locale configuration name or `_F` alias is introduced yet.

Formatter dtype follow-up — 2026-10-16: owner "ok" approves `dtype` as the
explicit override of inferred type, retaining the legacy spelling. Temporal
codes follow TYTX: D, H, DHZ; numeric codes L, R, N are accepted for matching
finite JavaScript numbers, without conversion of strings or Decimal objects.
The explicit instant timezone option uses the standard Intl spelling `timeZone`;
no synonym or page-context storage API is introduced. These extend FormatOptions
for the bounded formatter implementation authorized under constitution 11.82.

Page formatting context — 2026-10-16: owner authorizes "procedi con locale e
timezone della pagina e poi collega format e mask al motore", for an intermediate
release before 0.3 web components. Page metadata uses `locale` and Python
`time_zone` / JavaScript `timeZone`, following existing Page snake/camel naming.
Bootstrap and browser instance use `locale` / `timeZone`; individual call and
Source display attributes override page context. Source's existing `format`
attribute supplies the formatter's `pattern`, while `mask` composes the result
using `{}`. No new `_gramlot` Data initialization protocol or pointer suffix
implementation is implied. Missing-page-context policy is under owner discussion.


Component increment (owner approval, 2026-10-16; constitution 11.84):
`defineComponent`, `defineCollection`, `NativeControl`, `ChoiceGroup`, `Labelbox`,
`FieldState`; descriptor keys `name`, `tag`, `base`, `mixins`, `parameters`,
`implementation`; hooks `createControl`, `readControlValue`, `writeControlValue`.
Widget names: `textbox`, `checkbox`, `radioButtonText`; DOM tags:
`gramlot-textbox`, `gramlot-checkbox`, `gramlot-radio-button-text`.
Internal collection wrapper `ComponentCollection`, DOM projection `projectAttributes`
and control adapter `ComponentControl` describe their existing responsibilities.
Portable `_meta.gramlot_component` carries effective parameter descriptors and
`_meta.render_tag` carries the DOM name; it does not use Builder's recipe marker
`component`. Module files follow kebab-case. These internal names add no proxy.


Component gallery loading — 2026-10-16: the approved application option is
`collections` in both Python and JS, with entries `grammar` (portable JSON object)
and `module` (browser ES module URL). Bootstrap `resources.collections` carries
these module URLs. This uses the existing collection vocabulary; component names
remain textbox, checkbox and radioButtonText in both languages.

Gallery toolbar follow-up (owner, 2026-10-16): `header(shell)` follows the existing
`footer` hook spelling in both languages; `code_panel` ↔ `codePanel` follows the
ordinary snake/camel method rule. Optional shell controls and sidebars retain the
`index-` internal DOM prefix; gallery markup and styling retain `gallery-`.

Simple input family (2026-10-16 owner scope, GC-245 inventory): canonical widget
names are `textBoxArea`, `passwordbox`, `radioButton`, `colorpicker`,
`horizontalSlider`, `verticalSlider`, identical in Python/JS with existing
case-insensitive Builder lookup. `textBoxArea` preserves the inventoried PoC/legacy
name and leaves native `textarea` unchanged. DOM tags are respectively
`gramlot-text-box-area`, `gramlot-passwordbox`, `gramlot-radio-button`,
`gramlot-colorpicker`, `gramlot-horizontal-slider`, `gramlot-vertical-slider`.
Descriptor exports use the existing PascalCase convention. Native parameters
keep `rows`, `cols`, `min`, `max`, `step`; radio keeps the existing `group` and
boolean `value` contract. `number` in component metadata exports Python `float`.


Component dtype correction — owner confirmed, 2026-10-16: portable parameter
metadata uses `dtype` with the shared Gramlot/TYTX codes. `nullable` and `binding`
retain their existing meanings. Do not represent portable domain types with Python
module/class names. This supersedes the component-specific primitive type mapping
as the implemented component contract. Existing
`intl_str` qualification must remain distinguishable from underlying text type.


Typed editor implementation, 2026-10-16: canonical names numberTextBox, dateTextBox, timeTextBox follow GC-245's PoC inventory; tags gramlot-number-text-box, gramlot-date-text-box, gramlot-time-text-box. Portable annotation shape is {kind: 'dtype', dtype: code}. Component dtype metadata exports that shape, with nullable/binding union branches. Internal typed-editor.js owns draft/commit presentation; TypedEditor composes NativeControl. acceptControlValue, setPageContext and sameControlValue extend the shared control protocol without an application proxy.

The runtime page context passes the existing TYTX names createDecimal, isDecimal and getDecimalLibrary unchanged; it is not a second registry or public proxy. A dtype array declares a union.


Choice inputs — owner-confirmed API, 2026-10-16: filteringSelect and callbackSelect retain identical canonical Python/JS names; descriptor exports FilteringSelect and CallbackSelect; tags gramlot-filtering-select and gramlot-callback-select. Parameters value, values, callback and placeholder retain PoC roles; callback names existing Logic, whose (node, keywords) signature is unchanged. Keywords _querystring/_id and result rows/identifier/caption retain the PoC spelling. Internal ChoiceEditor composes NativeControl and owns popup/draft/identity presentation in choice-editor.js; page context callLogic invokes the existing registry, isActive checks binding lifetime. Internal commitOnChange prevents query text from live-writing Data; releaseControl invalidates async work when the binding detaches. These are component/runtime protocol members, not public application proxies.


Remaining local choices — 2026-10-16 owner scope: canonical names comboBox and
checkBoxText retain the GC-245 inventory and same Python/JS spelling, with
ComboBox/CheckBoxText descriptor exports and gramlot-combo-box/gramlot-check-box-text
DOM tags. comboBox composes the existing ChoiceEditor and localChoices, using its
internal constrained policy (the PoC term) to distinguish free text from code
selection. checkBoxText extends the existing ChoiceGroup multiple policy. Reuse
value, values, cols, lbl and box_* rather than adding public aliases.


checkBoxText value — 2026-10-16 owner confirmation: value has dtype T, nullable,
and twoWay binding; it contains comma-separated codes or null. Reuse ChoiceGroup's
multiple/choiceType policies and values/cols declarations. No new value wrapper,
list representation or application proxy is added.


Calendar increment — owner, 2026-10-16: canonical widget `dateCalendar`, export `DateCalendar`, DOM tag `gramlot-date-calendar`; dateTextBox parameter `calendar` defaults true. Internal `CalendarView` composes the shared day/month UI, while `CalendarControl` implements the existing control protocol. These names follow the component descriptor and collaborator conventions above; there is no new public proxy or event protocol.

Calendar typed-editor collaboration uses `readDraftValue` and `selectControlValue`, following the existing read/write/accept control hooks. They are internal component methods, not a new Source or page API.


Basic validation — owner, 2026-10-17: approved legacy parameter names are `validate_notnull`, `validate_len`, `validate_notnull_error`, `validate_len_error`, identical in Python/JS; message parameters carry intl_str qualification. Internal `validateInput` evaluates these rules, `validateControlValue` gates a candidate before acceptance, and `shouldProjectControlValue` preserves a rejected draft on equal Data echoes. FieldState owns the shared message and ARIA/native validity presentation. No new application proxy or form service is introduced.

Validation presentation correction (2026-10-17): FieldState keeps the existing
field-message identity. Private #showMessage / #hideMessage own the transient
popover and its lifecycle; no public parameter, proxy or service is added.

Theme families (owner 2026-10-17): genropy-mimi and genropy-gioanna are appearance
IDs and themes/<id>/theme.css paths; the latter references legacy joanna. Generated
appearanceStyles maps IDs to canonical CSS for index/frame use. Shared CSS tokens
follow --gramlot-<role>: field-height, field-padding, field-font-size,
field-background, field-readonly-background and label-size. Existing semantic
palette/focus/error tokens also apply inside component shadow roots. No new builder
parameters or component aliases are introduced.


Gallery settings (owner 2026-10-17) follow the existing gallery-local conventions: gallery-settings and gallery-label-position DOM IDs; gallery:settings-set postMessage, with labelPosition payload. The example sentinel restores authored lbl_position; no new component parameter or core protocol. mountGallerySettings / mountFrameSettings name the gallery-owned lifecycle helpers.

Live invoice theme refinement (owner 2026-10-17): existing semantic token naming also covers field-line-height, label-gap and label-color. They control the same input/labelbox presentation in native HTML and component shadow roots; no new Source API.

Theme naming correction — owner 2026-10-17: “per i temi chiamali mimi e joanna ma non mettere genropy davanti”. Canonical IDs, selector captions and themes/<id>/theme.css paths are now mimi and joanna. This supersedes the earlier genropy-mimi/genropy-gioanna naming; no compatibility aliases.

Validation presentation refinement, owner 2026-10-17: FieldState reuses the error-background token and its existing message timer. Internal data-fading marks only the tooltip opacity transition; no public parameters are added. NativeControl sets standard assistance attributes on its internal text editor.


Touch preview (2026-10-17): Page.devices uses desktop/tablet/phone identifiers in both languages (empty means undeclared), passed as bootstrap devices and frozen gramlot.devices. The existing DOM proxy exposes setTouchMode('auto'|'on'|'off'); data-gramlot-touch and --gramlot-touch-target follow the DOM marker and semantic token conventions. Gallery-owned preview controls use gallery-preview-* identities and the existing settings-set message, with touchMode. This implements the owner's touch/page/preview request without another proxy or component alias. Page.devices and gramlot.devices were removed on 2026-12-09 (amendment 11.156, issue #228).


Layout increment — owner-approved scope, 2026-10-17: `formlet`, `groupBox` and `checkbox(variant="switch")` keep identical Python/JS authoring names. Descriptor exports Formlet/GroupBox use gramlot-formlet/gramlot-group-box tags in the layout collection. Existing columns, col_min_width, lbl_*, box_*, lbl_variant and copy retain the reviewed PoC roles. `subTags` on a component definition maps to the existing portable `sub_tags` field (default empty, containers `*`). Internal Container owns the slotted content; readDataScope is the renderer-installed Data-reading capability used by groupBox, not an application proxy. Formlet defaults resolve on their declaring Source node and never mutate descendant Source. Shared labelbox remains the field presentation owner. Switch tokens follow --gramlot-switch-<role>.


Review cleanup (owner-authorized R1–R10, 2026-10-17): descriptor `presentationDefaults` lists Source presentation prefixes supplied by a container; `dataScope` requests renderer-installed `readDataScope`. These fields travel in gramlot_component metadata. A `value` parameter with binding="twoWay" identifies a control independently of subTags. Internal `projectParameters`, `parseChoices` and `positionPopup` name the shared parameter, local-choice and geometry operations; they introduce no application proxies. ControlAdapter `preservesUnchangedValue` gates unchanged-value projection for component drafts. Theme roles follow --gramlot-<component>-<role>: formlet-gap; switch-width/height/inset; group-padding/header-padding/action-padding/action-size; choice-max-height; slider-width/height. Popup viewport margin/gap and feedback timings are named internal constants, not new page parameters.

Shared popup geometry writes internal --gramlot-popup-available-width/height properties; these are calculated viewport constraints, not author configuration. --gramlot-popup-padding is a theme token. Local options use one strict parseChoices contract: empty whole list is allowed, empty/duplicate codes or comma entries are rejected, and caption colons are retained. This resolves the R10 divergence under the owner's complete-review correction instruction.


Button naming direction (owner, 2026-10-17): retain authoring name `button` in
Python and JS and use custom-element tag `gramlot-button`; `html_button` retains
the native HTML button. The owner confirms this direction before requesting
GC-310's legacy-family analysis. Other family/bar names in GC-310 are legacy
evidence or proposals, not additional approved runtime APIs.


Button family implementation (owner authorization, 2026-10-17; GC-310 §045): canonical names button, toggleButton, dropDownButton, menu, menuline are shared by Python/JS; tags gramlot-button, gramlot-toggle-button, gramlot-drop-down-button, gramlot-menu, gramlot-menu-line follow the existing component convention. The built-in buttons collection uses generated portable metadata. Descriptor command explicitly requests the shared ButtonBinding. Internal commandTarget/prepareCommand/attachCommand/releaseCommand and binding-installed activateCommand follow the existing capability/lifecycle convention; they are not page proxies. persist stores a code under the page URL and authored id, not executable content. Button presentation tokens use --gramlot-button-<role>.


Component enumerations (owner, 2026-10-17: “se ci sono valori predefiniti l'inspector dovrebbe avere una tendina”): parameter metadata `enum` lists the admitted literal strings, following the conventional schema name. It travels in the existing generated `gramlot_component.parameters` metadata. Inspector `parameterEnums` carries only these lists across its existing bridge; `readParameterEnums` reads them from Source metadata, never from rendered controls. The inspector uses native selects for literal enum attributes and preserves authored pointers as text.

Checkbox naming refinement (owner, 2026-10-17: “piu che variant forse mi piacerebbe 'mode'”): `mode` replaces `variant` for checkbox presentation, identically in Python/JS; literals remain checkbox/switch. Existing `lbl_variant` for groupBox is a separate parameter.

Checkbox color (owner, 2026-10-17: `switch_color?`, confirmed “ok perfetto”): `switch_color` is the shared Python/JS parameter for the active switch track. It supports read binding and overrides the existing --gramlot-switch-on token on the internal control only; null restores theme inheritance. `color` keeps its text/CSS meaning.


Automatic formlet alignment (owner, 2026-10-17): internal FormletLabels owns slotted-field measurement and observer cleanup. Labelbox emits gramlot-label-layout after projection; data-formlet-aligned and --gramlot-formlet-label-width are internal calculated layout state. The existing --gramlot-label-width represents only explicit lbl_width. No new authoring parameters or application proxy.

FormletLabels identifies the existing Labelbox composition by its owned fieldLabel property, independent of constructor identity across separately bundled collections. It operates on that composition directly; ordinary slotted content is not a labelled field.


### Input validation engine (owner scope, 2026-10-17)

Retain legacy `validate_<rule>`, `validate_<rule>_if`, `_error`, `_warning`, `_iswarning`, `validate_onAccept` and `validate_onReject`. Rules: `select`, `notnull`, `empty`, `case`, `len`, `min`, `max`, `email`, `regex`, `call`, `remote`; DB/grid names are reserved and explicitly unsupported. `validate_timeout` is an optional millisecond bound for asynchronous validation. Named Logic callbacks use the existing method-name convention; inline bodies/conditions use activated Source and InlineCompiler. Internal `validateInput` returns a validation result; FieldState owns `validateCandidate`, `cancelValidation`, `finishValidation` and `validationResult`. Component acceptance stays `acceptControlValue`; adapters remain the sole Data writers. No new page-level form/save API is introduced.

The legacy remote observation callback retains `validate__onResult` (double underscore); it follows the same activated/named callback policy. Internal `validationRules` and `validationParameters` share rule ordering and generated grammar. `componentContext` connects controls to existing services; `commitComponent` handles synchronous/asynchronous acceptance without adding a Data writer.

`validateSelection` is the component-owned selection-integrity check; constrained choice editors implement it, and other controls reject an explicit validate_select rather than silently ignoring it.


Border layout (owner-authorized, 2026-10-18): BorderContainer/contentPane declarations use borderContainer/contentPane and gramlot-border-container/gramlot-content-pane in layout. Container is the existing shared slotted base, extracted to container.js. border-container.js owns region geometry and separators. projectBorderChild is the renderer projection boundary for parent-owned region metadata; borderRegions is an internal WeakMap, not a public DOM/Data proxy. projectRegion refreshes a region from resolved Source attributes. splitter_* and drawer_* use the existing style adaptation; drawer_class is the verified legacy spelling. Theme roles use --gramlot-splitter-size/background/hover and --gramlot-drawer-background/color; existing touch target and radius/focus tokens apply. Internal region and separator elements use ordinary shadow classes/data attributes, with no new application events or stores.

Border projection crosses independently bundled runtime/collection modules through `BorderContainer`'s registered DOM class static `projectChild` method. Its internal `borderRegions` WeakMap remains collection-owned; the renderer never imports a second copy of that state. `projectBorderChild` is an internal collection helper, not a public export.

Border visual refinement (owner, 2026-10-18): existing `rounded` style macro remains the single authoring API, with ordinary Data bindings. Drawer theme roles add `--gramlot-drawer-font-size` and `--gramlot-drawer-padding`; labeled handles use internal `data-labelled`. Shared popup geometry accepts internal `inset` (pixels, default zero); choice menus use the theme token `--gramlot-choice-popup-inset` (2px default). These are presentation settings, not new Data stores or widget modes.

Owner refinement, 2026-10-18: drawer_title uses the existing native title attribute through drawer_* projection. Unlabelled defaults use a thin grip and a tooltip; theme touch targets enlarge hit areas rather than visible geometry. No new public parameters.

Drawer drag refinement: internal captureTarget is the pointer capture owner (separator or drawer); suppressDrawerClick distinguishes the release click from ordinary activation. Both belong to the existing per-region pointer lifecycle, with no new authoring parameters or Data state.

Drawer reopening/hover refinement (owner, 2026-10-18): internal data-resizable on the existing drawer reflects splitter capability independently of open/closed geometry. Hover growth uses CSS transforms anchored at the joined edge, with reduced-motion support; no public parameter or Data proxy is added.

Owner-authorized drawer presentations (2026-10-18): drawer_class accepts shared presentation classes drawer-rotated and drawer-reveal. Existing drawer_label supplies text/markup, including an emoji; internal drawer-label span separates label clipping/fade from the pointer target. Theme roles under --gramlot-drawer- add thickness, length, opacity, active-opacity, hover-cross-scale, hover-length-scale, label-hover-scale, duration, easing, hit-target, label-offset, reveal-width, reveal-height and reveal. The numeric reveal token is 1 for always-visible touch labels and 0 for hover-only labels; existing page touch mode supplies it. Internal --drawer-open and --drawer-closed-width/height compute presentation only. No extra widget parameter or application state.

Drawer contrast refinement (owner, 2026-10-18): internal --drawer-background resolves the existing public background token once; CSS relative HSL derives white captions on dark fills and dark gray on light fills. The existing color token remains an explicit override. Reveal grips have no border, inset stroke or focus outline; keyboard focus reveals/enlarges the caption.

Owner-approved icon separation (2026-10-18): drawer_icon is independent from drawer_label, follows drawer_* Source projection, and uses a stable internal drawer-icon span with data-icon presence marker. --gramlot-drawer-icon-size sets its visible square and resting handle size. drawer-reveal hides only the label. Existing --gramlot-drawer-label-hover-scale also controls reveal zoom; 1 disables scaling without disabling expansion.

Owner-confirmed drawer defaults (2026-10-18): drawer_minimize is a boolean parent-owned Source parameter, default true (owner revision 2026-10-18), consumed alongside drawer_label/icon. Internal drawer-reveal and drawer-rotated classes are now derived from minimize and region axis; applications need neither class for normal authoring. Internal --drawer-reveal-width/height resolve orientation-specific defaults before existing public theme overrides.


Drawer mobile correction (owner, 2026-10-18): the existing reveal token controls caption availability, not forced expanded dimensions at rest. Intrinsic caption geometry is bounded by the existing reveal dimensions; hover/focus/press retain expanded geometry and zoom. Internal data-active on the drawer is transient pointer-pressed presentation, cleared on release/cancel/lost capture or uncaptured leave; it compensates for touch browsers clearing :active during capture. No new authoring parameter, Data state or layout policy.


Border notifications (owner-confirmed 2026-10-18): closable_change retains the legacy topic spelling and extends it to drawers; splitter_resize is the explicitly approved completion topic. Source node_id prefixes topics through existing publishNode routing. Payload names open/region and region/size/previousSize are the reviewed contract. Internal projectBorderChild notification callbacks closableChange/splitterResize follow the existing camelCase callback boundary; the component has no subscription service dependency. #commitResize shares keyboard/pointer completion, and per-region visibility records the last projected open/drawer state to suppress initial/no-op notifications. No new global event bus or proxy.


Tab/stack (owner-approved 2026-10-18): authoring names tabContainer/stackContainer and tags gramlot-tab-container/gramlot-stack-container follow the established component naming. SelectedContainer is the shared slotted container factory; StackContainer and TabContainer are declarations. Parent-owned pageName/title/closable/onClose describe child panels. selectedPage and selected retain legacy selection spelling; hiding/showing/selected retain legacy topics, closing/closed are reviewed additions. Internal selectionPanels WeakMap and static projectChild follow border projection across bundles. setSelectionContext supplies Source-only publish/writeSelection/remove/allowClose callbacks; the component owns visibility, selection and tab interaction. Named shadow slots and panel viewport records preserve light DOM identity. No alternate event bus, application state cache or new public proxy. --gramlot-tab-* CSS tokens cover strip gap, padding, background, selected background/color and border.

Tab presentation refinement (owner request, 2026-10-18): extend the existing --gramlot-tab-* family with height, radius, strip-padding, color and hover-background. Themes own density and palette; the selected entry is styled through its existing aria-selected tab, including its close control. No selection protocol or public component parameter changes.

Tab presentation (owner-confirmed 2026-10-18): tabMode/tabPosition are read-bound enum parameters of tabContainer. Panel icon/badge/badge_color are resolved parent-owned metadata; badge accepts a number or text, null/empty hides it and zero remains visible. Internal data-mode/data-position on the selection wrapper drive CSS geometry; icon/caption/badge spans update in place. aria-orientation follows the strip axis. Extend --gramlot-tab-* theme tokens with content-gap, side-width, indicator-color, indicator-size, badge-background, badge-color, badge-size and badge-padding. No selection-state cache or new publication.


Gallery container composition (owner request, 2026-10-18): mountIndexPage accepts the explicit internal option containerLayout for indexes whose Navigation and Code panes belong to a borderContainer. data-index-regions identifies that container; pane node_id values scope the existing closable_change subscriptions. No new component parameter or event is introduced. The Python gallery uses the existing gallery-/index- DOM prefixes; Example and Explanation are tabContainer panel titles.


Guided gallery preview (owner-authorized 2026-10-18): gallery-guide.js and GuidedDemo are gallery-owned teaching support, not a core service. galleryGuide is the gallery Data scope; steps carry title, text, changes and seconds. Changes map explicit example Data paths to values. galleryGuidePlay/Pause/Stop/Previous/Next node_id values publish the existing Source-local command topic. galleryGuidePanel_closable_change pauses when the teaching drawer closes; galleryGuidePreview_selected observes the existing selected event to pause on Explanation. Source IDs and CSS use gallery-guide-; no new application proxy, synthetic DOM event or arbitrary-code step.

Drawer content grouping (owner 2026-10-18): internal drawer-content wraps drawer-icon and drawer-label as one clipped/revealed presentation. Both follow drawer_minimize. The existing --gramlot-drawer-icon-size controls glyph size (default 1em), not a reserved square/hit area. Thickness and hit-target tokens retain their separate responsibilities.


Review consolidation (owner instruction, 2026-10-18): internal component declaration metadata childParameters describes parent-owned child constraints (required, enum, unique) and inline callback arguments. sourceContext marks components using the existing Source callback boundary, renamed setSourceContext; projectChild receives one context object (adapt, invoke, publish, publishParent, remove). This consolidates the approved container-specific callbacks, without adding an authoring API. Internal drawer-viewport clips the intrinsic drawer-content while preserving the outer hit target; ResizeObserver supplies --drawer-content-width/height, and explicit reveal limits remain overrides. galleryGuide.executed tracks the last applied step separately from position (the explanation being reviewed). Inspector insertion fields are generated from required childParameters, with no implicit region choice.


Gallery selection consolidation (owner-approved review repair, 2026-10-18): galleryIndex is the single Data scope for active page, opened pages, mobile view/menu and appearance/label preferences. mountIndexPage receives it through the explicit state option. Open-page and source-file tabs use tabContainer/contentPane. --gallery-narrow is the gallery-owned CSS breakpoint flag read by responsive presentation; --gramlot-tab-strip-display controls the outer strip without hiding nested preview strips. The existing HTML IndexPage remains supported by its own declared composition.


Tab alignment (owner-confirmed 2026-10-18): tabAlign follows tabMode/tabPosition camelCase authoring conventions; enum start/center/end, default start, read-bound. The internal selection wrapper uses data-align to drive strip justification. Overflow uses safe alignment, preserving access to the first entry when the strip is too small. No new proxy or selection state.


Numeric border binding (owner, 2026-10-18): reuse width/height as parent-owned
childParameters so projection receives their typed resolved values. Reuse the
existing writeParameter callback spelling at the projectChild Source boundary;
HtmlElement.writeParameter applies the existing plain reactive pointer write with
no inverse transformation. No new public attribute, proxy or regions Data structure.


Slider external quantization (owner, 2026-10-18): horizontalSlider/verticalSlider
reuse descriptor sourceContext and setSourceContext/writeParameter. The existing
rangeEditor owns projection; private #sourceContext and #correcting hold only the
callback boundary and a synchronous reentrancy guard, not a parallel value. Native
range min/max/step remain the canonical parameter names and numeric semantics.


<a id="gc-225-080"></a>

## 080 · Shared Source identity

Block ID: **GC-225-080**. Owner: “Sì, nodeId in entrambi”, 2026-10-20;
constitution 11.88. Use `nodeId` in Python and JavaScript declarations and
transported Source. Migrate both Builders and Gramlot consumers together.
`node_by_id` / `nodeById`, symbolic `#editor` paths and independent DOM `id`
retain their meaning. No `node_id` alias. Regenerate previously serialized
Source. Earlier dated references below/above retain historical spellings.

<a id="gc-225-085"></a>

## 085 · Language words and system parameters

Block ID: **GC-225-085**. Constitution 11.89. CamelCase is shared by language
words in both authoring languages. Ordinary host-language methods/local variables
retain their conventions. Owner confirmed “si” to retaining `_onCalling`,
`_onResult`, `_onError`: the leading underscore marks system parameters. Their
existing behavior and per-construct availability are unchanged.

<a id="gc-225-090"></a>

## 090 · Namespace separators

Block ID: **GC-225-090**. Owner confirmed `node_label`, `node_position`,
`target_id` stay unchanged: the underscore separates namespace and member.
Do not flatten a namespace separator to camelCase. `nodeId` has its own explicit
decision. Other proposed names (`destination_path`, `result_path`,
`col_min_width`, `order_by`, `validate__onResult`, `closable_change`,
`splitter_resize`) remain unchanged: owner deferred further review and
authorized releases with the settled names on 2026-10-20.


<a id="gc-225-070"></a>

## 070 · Tree authoring names

Block ID: **GC-225-070**.

Gallery integration names, 2026-10-20: the index runtime's optional `navigation` Bag uses the existing IndexPage navigation name and existing key/title/url metadata; category/path describe its entry and store-relative path. `galleryIndex.navigationSelection` follows existing galleryIndex state ownership and binds the tree's approved selectedPath. `navigation_section` and `catalog_children` follow Python endpoint snake_case and JS registerEndpoint conventions. No aliases for storepath or tree-specific request APIs are added.


2026-10-20 — owner requests appropriate tree classes and gallery navigation through the tree, with sections as resolvers. Structural names derive from existing component conventions (`row`, `caption`, `icon`, `group`, `node`, `expander`) and explicit state tokens (`branch`, `leaf`, `opened`, `closed`, `loading`, `error`). Matching CSS parts expose these across the shadow boundary; `branch-row`, `leaf-row`, `selected-row`, `branch-icon`, `leaf-icon`, `opened-icon`, `closed-icon` compose those same names. Tree CSS tokens retain the established --gramlot-tree- prefix. Gallery navigation stays a Bag; section values use existing dataRemote resolvers, not a second lazy-loader API.



Implementation conventions for the minimum tree (2026-10-20, GC-197 §060):
`bagStore` follows existing camel-case boolean component-capability metadata;
`setStoreBag` follows component setter names. Internal router `subtree` names
its descendant-event registration scope, not a new application pointer syntax.
`--gramlot-tree-selected-background` and `--gramlot-tree-selected-color` derive
from the existing `--gramlot-<component>-<presentation>` CSS-token convention.
These are implementation names for the owner-requested first working increment,
not additional approved legacy options.

Owner confirmation, 2026-10-20: “si” to retaining the legacy `storepath` parameter
with absolute or `datapath`-relative paths, without `store` as a synonym.
For the first tree port, retain this existing legacy spelling as the sole store
path parameter. The store itself is always a Bag, including resolver-backed nodes.
See [GC-197 §055](197-legacy-tree.md#gc-197-055) for the exact proposal and scope.
No other tree names or implementation are approved by this naming decision.

Owner confirmation, 2026-10-20: “si” to the `labelAttribute` option and the label /
chosen-attribute / absent-attribute behavior recorded in GC-197 §055. Retain the
legacy camel-case spelling `labelAttribute` for this first-port parameter.
No callback name, HTML-label contract or additional tree option is implied.

Owner, 2026-10-20: “la hide values va prevista”. Retain the legacy spelling `hideValues` for the option included in the first tree port (GC-197 §055). This confirms the name/inclusion, not an additional `showValues` alias or label-callback API.

Owner confirmation, 2026-10-20: “ok” to including `labelCb` in the first tree port. Retain the legacy spelling for the computed-caption callback; see GC-197 §055. This naming/inclusion decision does not approve `getLabel`, a callback signature or a new callback execution mechanism.


Owner confirmation, 2026-10-20: “ok” to including `getLabel` after the Sourcerer usage review. Retain this legacy spelling for the caption override in the first tree port (GC-197 §055). This subsequent decision resolves the earlier pending inclusion; callback execution and HTML-label contracts remain open.


Owner confirmation, 2026-10-20: “si” to including `getLabelClass`, the caption CSS-class callback based on node and open/closed state. Retain the legacy spelling for the first tree port (GC-197 §055). Other class options and callback execution details are not implied.


Owner confirmation, 2026-10-20: “si” to including `getIconClass`, the icon CSS-class callback based on node and open/closed state. Retain the legacy spelling for the first tree port (GC-197 §055). Callback execution details and checkbox interaction remain open.


Owner confirmation, 2026-10-20: “si” to including the Bag node attribute `labelClass` for caption CSS classes. Retain the legacy spelling for the first tree port (GC-197 §055); it is read by the default label-class calculation, which a custom `getLabelClass` replaces.


Owner confirmation, 2026-10-20: “ok” to including the Bag node attribute `labelClassOpened`. Retain the legacy spelling for open-branch caption CSS classes, used by the default calculation in place of `labelClass` when populated (GC-197 §055).


Owner confirmation, 2026-10-20: “ok” to including the Bag node attribute `labelClassClosed`. Retain the legacy spelling for closed-branch caption CSS classes, used by the default calculation in place of `labelClass` when populated (GC-197 §055).


Owner confirmation, 2026-10-20: “ok” to including the tree parameter `selectedLabelClass`. Retain the legacy spelling for CSS classes added to the selected caption, including when its base classes come from `getLabelClass` (GC-197 §055).


Owner confirmation, 2026-10-20: “ok” to including the Bag node attribute `node_class`. Retain this legacy spelling for CSS classes applied to the node container (GC-197 §055).


Owner confirmation, 2026-10-20: “si” to including `openOnClick`, allowing branch expansion/collapse by clicking the label. Retain the legacy spelling for this first-port tree parameter (GC-197 §055). Default and selection interaction remain open.


Owner confirmation, 2026-10-20: “ok” to including `autoCollapse`, automatically closing sibling branches on expansion. Retain the legacy spelling for this first-port tree parameter (GC-197 §055).


Owner confirmation, 2026-10-20: “si” to including `selectedPath` for two-way selection binding using paths relative to the store Bag. Retain the legacy spelling for this first-port tree parameter (GC-197 §055).


Owner confirmation, 2026-10-20: “si” to including `selectedLabel`, the output binding for the selected Bag node label. Retain the legacy spelling for this first-port tree parameter (GC-197 §055); it is not the computed display caption or an inbound selection command.


Owner confirmation, 2026-10-20: “ok” to including `saveExpanded`, temporarily saving expanded-branch state in memory. Retain the legacy command spelling for the first tree port (GC-197 §055); node identity details remain open.


Owner confirmation, 2026-10-20: “ok” to including `restoreExpanded`, reopening branches remembered by `saveExpanded`. Retain the legacy command spelling for the first tree port (GC-197 §055). Resolver reload behavior and identity details remain open.


Owner confirmation, 2026-10-20: “si” to including `identifier`, with its supported identity modes to be examined individually. Retain the legacy parameter spelling for the first tree port (GC-197 §055); mode names and default remain pending.


Owner confirmation, 2026-10-20: “ok” to `identifier="#id"` and to `#id` as the default when `identifier` is omitted. Retain the legacy mode spelling for BagNode internal identity (GC-197 §055).


Owner confirmation, 2026-10-20: “si” to attribute-based identity, then “mettile tutte” for all remaining `identifier` modes. Retain the complete legacy mode syntax: `#id` (default), `#k`, `#i`, `#p`, `##`, `.child` and a named attribute such as `pkey`. See GC-197 §055 for meanings and unresolved edge cases. No additional identifier aliases or substitute identities are approved.


**Pending tree row-action naming proposal — 2026-10-20, not approved.** The owner included hover actions and requested syntax. Proposed `rowActions` Source child derives from the provisional inspector rowActions name and the existing identical Python/JS camel-case component convention. Proposed position values start/end reuse the inspected descriptor spelling. Existing button/dropDownButton/menu/menuline, action/dataController and publish names remain unchanged. Proposed row context item/path/event requires explicit contract approval. This entry records a proposal only; it authorizes no new component or marker. See GC-197 §055.


Owner trial acceptance, 2026-10-20: “proviamola” to the Source-composed rowActions example. The proposed authoring spelling `rowActions` and position='start'/'end' may be used for this bounded trial alongside existing command components. This supersedes the previous unapproved status of the syntax for trial purposes only. The public API is not implemented or finalized; row-context lifetime/placement details remain open (GC-197 §055).


Minimum tree implementation, owner direction 2026-10-20: “per ora facciamo funzionare u tree mi imale e poi aggiungiamo pian paino tutto”. Apply existing component conventions: authoring tree, class Tree, tag gramlot-tree, module components/tree.js, collection tree. Existing storepath/labelAttribute/selectedPath spellings retain their confirmed contracts. Internal bagStore is a boolean component capability, following dataScope/sourceContext metadata conventions: NodeBinding routes the store path and the renderer supplies the Bag through setStoreBag. It is not a public store alias. Internal node identity uses the BagNode object itself, with no fabricated IDs or dependency changes. RowActions runtime work is deferred.





Initial reusable-page naming direction — 2026-10-20: owner confirmed “si inizialmente si poi verifichiamo” to FramePage → IndexPage → gallery inheritance (GC-070 §1535). `FramePage` follows the existing Page/IndexPage PascalCase class convention in Python and JS; `IndexPage` retains its name. These are initial design names, pending contract verification. No new region-hook names, module/export paths, Data paths or browser runtime names are established here; decide those before implementation. Existing shipped IndexPage names remain descriptive of the current implementation, not automatic contracts for the proposed frame.


Confirmed frame region hooks — 2026-10-20: owner “si” to `top(pane)`, `bottom(pane)`, `left(pane)`, `right(pane)`, `center(pane)` in both Python and JS (GC-070 §1535). Names reuse the existing borderContainer region values and the Page hook convention; `pane` denotes the region contentPane authoring object. Hooks configure and populate that pane. A defined outer-region hook, including an inherited one, causes that region to exist. These names supersede the region-hook naming gap in the initial FramePage direction above; no aliases, alternate spellings or module/export names are added.


Historical record, superseded by 11.134 on 2026-12-07. Confirmed IndexPage panel hook — 2026-10-20: owner “ok” to `panel(pane, node)` (GC-070 §1535). Retain the existing Page `panel` hook spelling in Python and JS; the agreed arguments denote the target tab contentPane and selected navigation BagNode. This is the proposed FramePage/IndexPage design's confirmed authoring contract, not a claim that the current shipped panel implementation already accepts those arguments. The invocation/transport mechanism remains unresolved; no new endpoint, wire format or alias is approved here.


Confirmed directory index-page filenames — 2026-10-20: owner “si” to `index.py` / `index.js`, according to the Python/JS environment, as the own page of a directory in filesystem-derived IndexPage navigation (GC-070 §1535). This includes intermediate directories whose child Bag is resolver-backed. These are application page filenames, distinct from the reusable `IndexPage` class and its implementation module. No info/meta filename aliases or precedence between Python and JS files is established.


Historical record for the panel hook and Source RPC, superseded by 11.134. Frame/index implementation names — owner implementation instruction, 2026-10-20: “bene procediamo con questa struttura e usiamo la gallery per verificarla”. Apply the existing Page module convention to FramePage: frame_page.py / frame-page.js; export it through the existing Page entries. Source labels frame, top, bottom, left, right, center and tabs identify the declared composition. The class property datapath reuses the existing Source datapath spelling to scope index Data. The existing indexMount / mountIndexPage names remain for the navigation-to-tab coordinator; gallery-specific controls and presentation stay in gramlot-examples. The Source wire method index_panel keeps the same endpoint spelling in Python and JS and invokes panel(pane, node) on a transported one-node selection Bag; this is a request snapshot, not an alternate store.


Frame navigation implementation, 2026-10-20, under the owner instruction quoted above: `NavigationResolver` follows the existing `RpcResolver` class convention; `navigation-resolver.js` follows component-independent module naming. Its `directory` argument and node attribute carry the relative directory path, while `url` retains page identity and `title` supplies the label. They do not expose filesystem access in core. Gallery endpoint `navigation_section` retains its existing wire name. Gallery Logic methods `galleryInitialize` / `galleryMount` follow existing camelCase named-controller conventions. Source lifecycle `_onBuilt` installs directory resolvers before the first tree render; `_onStart` mounts the gallery presentation.


Tree presentation increment — owner confirmations, 2026-10-20. Owner requests implementing labels, icons, classes and hideValues with gallery examples, and investigating legacy drag/drop eligibility and callbacks. On hideValues the owner chooses “Default False, come nel legacy”: false exposes a scalar value as a visual child; true hides scalar children. Gallery navigation explicitly uses true. Existing component Logic invocation supplies named synchronous callbacks as method(sourceNode, {item, path, opened, selected}); getLabel overrides normal label calculation, otherwise labelAttribute precedes labelCb. Owner adds “Voglio includere anche label HTML ora” and chooses “Preferisco un risultato strutturato testo/HTML” over the legacy string sentinel. Label callbacks return either {text: string} or {html: string}; raw labelAttribute remains text. HTML is sanitized with no scripts/event handlers; it does not execute application actions. Class callbacks return CSS class strings; default node labelClass/Opened/Closed and selectedLabelClass follow the already approved precedence. Custom classes are also exposed as CSS part tokens so application styles can reach the shadow-tree presentation. Scalar child rows are visual content only and select their owning BagNode/path, preserving the Bag as the sole store. Source-scoped callLogic reuses the existing LogicRegistry, without an alternate evaluator. No drag/drop API or implementation is approved by its investigation request.


Internal drag/drop eligibility implementation — 2026-10-20. Owner: “cominciamo a implementare il drag interno e non quello esterno”. `DragDropPolicy` / `drag-drop-policy.js` apply the existing PascalCase class and class-derived kebab-case file conventions (§010). The class is an internal renderer collaborator, not a Gramlot proxy or an application API. Its `isTarget`, `acceptedTypes`, `acceptsTags`, `acceptsEffect` and `evaluate` methods apply the existing camelCase method convention to the approved eligibility rules in GC-197 options 5–11 and 19–20. Existing authoring names (`dropTarget`, `dropTargetCb`, `dropTypes`, `dropTags`, `effectAllowed`, `dropEffect`, `onDrop_`) retain the approved spelling. This records a convention application, not approval of the still-open callback argument schema, typed-handler encoding/order or cross-window root protocol.


Drag preparation implementation — 2026-10-20. The owner confirms the named Logic onDrag signature method(sourceNode, {dragValues, item, path}). Internal DragPreparation / drag-preparation.js apply the existing PascalCase class and class-derived kebab-case file conventions. Renderer prepareDrag and component getDragContext follow camelCase internal collaborator methods. The explicit dragSource descriptor capability follows sourceContext/bagStore/command; a declaring component must implement getDragContext(event), with no method-existence fallback. Tree contributes its existing row/item/path correspondence and plain caption, without resolving nodes. These names do not add application proxies, a wire envelope or a cross-window protocol.


General drop action implementation — 2026-10-20. Owner confirms the onDrop keyword envelope {dropValues, item, path, source, selfdrop, dropEffect, dataAvailable}. Internal renderer invokeDrop applies the existing camelCase invocation-method convention (invokeScript/callLogic); it invokes the named Logic action on an already accepted, filtered payload and adds no proxy or automatic Data operation. onDrop is shared Python/JS runtime metadata, following onDrag's consumed-attribute treatment. The source descriptor is passed through unchanged; no new wire/member spelling is introduced by this increment.


General drop eligibility callback — 2026-10-20. The owner confirms sharing the onDrop context with dropTargetCb after an explanation of predicate versus action. Internal renderer checkDropTarget follows the camelCase collaborator method convention; it performs the dynamic check on a destination whose declarative policy is handled separately. dropTargetCb is consumed runtime metadata in both languages. No alternate callback representation, automatic Data action or new wire format is introduced.


Native internal drag integration — 2026-10-20. Internal DragDrop / drag-drop.js applies the established class/file convention and is owned by one renderer, alongside DragPreparation and DragDropPolicy. Transient session state, preview and feedback are renderer lifecycle state, not a second Data model. Existing standard browser event/type/effect names are reused without a private wire marker. Tree getDragContext supplies an internal element reference for row feedback/preview; only the approved callback fields are exposed to Logic. Source context uses the proposed camelCase identity spellings pageId/sourcePath/itemPath as internal descriptor construction for the first local-only integration; cross-window identity/membership is still unimplemented and these members are not a cross-window authorization protocol. Existing approved draggedItem/canBeDropped/cannotBeDropped classes and parts retain their names. No Handler proxy, fallback serializer, new library or automatic Bag operation is introduced.


Drag completion implementation — 2026-10-21. Internal endTopic captures the existing canonical Source-local endDrag topic via SubscriptionsHandler.topicFor; it is not a new subscription registry or naming scheme. The renderer endDrag method consumes the approved {source, dropEffect} context and guarantees callback-before-publication ordering even after callback failure.


Numbered gallery filesystem convention — 2026-10-21. Owner rejects a separate Page.order field and directs ordering through module/folder names, with the concrete example “01-Html Elements”. Owner adds “index è sempre 00”, confirms that filesystem browsing must expose the order, and allows a Markdown-only directory description. The agreed index basename is 00-index: executable Python/JavaScript pages or a descriptive Markdown index. Directory selection opens that index; it is not listed among the directory's children. Executable page labels come from Page.title; for 00-index.md the first level-one Markdown heading supplies the title (owner “si” in reply to that exact proposal). Numeric sibling prefixes determine hierarchy order; no Page.order metadata or renamed hyphen-only substitute for spaces is approved. These decisions concern authoring/navigation; they do not by themselves confirm a new FileServer path-validation contract or a general Markdown-page renderer.


Numbered navigation clarification — 2026-10-21. Owner clarifies “intendevo html elements -> html_elements”, requires the nested path to remain nested, and authorizes implementation with “proviamo”. Normalize authored module/folder names to lowercase with underscores instead of spaces, retaining sibling numeric prefixes and 00-index. Do not flatten paths or introduce route aliases as a substitute for nested paths. This supersedes the proposed space-preserving FileServer extension in GC-070 §1565; no core loader change is required. Page.title and the first Markdown H1 remain the agreed title sources. Gallery catalogue family folder uses the same existing folder member convention as lesson folder; key remains catalogue identity, distinct from physical path.

Drawer transition trigger refinement (owner, 2026-10-21): “al caricamento della pagina il drawer di code dovrebbe aprirsisenza effettomsolo se lo fa loperatore deve esserci la transizione.” Automatic Source/Data visibility changes are immediate; drawer-button activation retains the existing transition, including keyboard activation. The private border #render argument animate defaults to false and is true only from the drawer click handler. Reuse data-drawer-motion; clear it after the grid transition. No authoring parameter, proxy or gallery-local animation state is added.


Intermediate release resolver repair — owner, 2026-10-21: “Sì, adegua il contratto prima della release”, confirming preservation of lazy directories, cache and cancellation. Separate the shared asynchronous endpoint/cache lifecycle from the Source-specific dataRemote request policy. Internal RemoteResolver / binding/remote-resolver.js follows the existing class/file convention and owns asynchronous resolve/refresh, cache fingerprint and guarded Data writes. RpcResolver retains its real NodeBinding, sync behavior and NodeRequests policy; NavigationResolver retains its existing public gramlot/method/directory/onError constructor and independent per-directory requests. No fabricated Source/NodeBinding, previous RPC implementation, alternate wire format or dependency modification is introduced. Internal startLoad/loadAsync/prepareValue follow existing camelCase method conventions; the public navigation contract is unchanged.

CodeMirror implementation naming — 2026-10-21. Owner requests “ok procedi con CodeMirror base e quello con opzioni e metti gli esempi nella gallery così li proviamo”, following delegation of routine defaults in GC-198 §070. Apply the established identical camelCase component authoring convention to `codeMirror`, PascalCase descriptor `CodeMirror`, custom tag `gramlot-code-mirror`, module `components/code-mirror.js`, collection `editors`. Retain engine option vocabulary `language`, `lineNumbers`, `lineWrapping`, `indentUnit`, `fontSize`, `fontFamily`, `folding`, `autoCloseBrackets`, `autoIndent`, `autocompletion`, `highlightActiveLine`, `highlightSelectionMatches`; shared `value`, `readonly`, `disabled`, `live` and labelbox parameters keep their existing spelling.

The separate options component is a reusable Source composition, authored by Python `code_mirror_with_options` and JavaScript `codeMirrorWithOptions` following the mechanical function-name convention. It reuses `borderContainer`, `contentPane`, input controls and `codeMirror`; it does not introduce a duplicate editing engine or a generic template framework. Its required `datapath` scopes configuration Data, and its return value is the composed Source pane. Internal `EditorControl` follows the existing control base convention; `liveWrites` declares input-event support instead of assigning a fake native type. `setDiagnostics` and `revealPosition` name bounded component commands using document offsets; `save` is a Source publication requested by Ctrl/Cmd+S, with file persistence left to the consumer. These are implementation applications of existing conventions under the owner-authorized component scope, not a new global naming policy.

CodeMirror composition export clarification — 2026-10-21: Python imports `code_mirror_with_options` from `gramlot.page`; JavaScript imports `codeMirrorWithOptions` from `@gramlot/gramlot/page`, also re-exported by the browser runtime used for that import map. The optional `editors` collection exports only the widget descriptor/collection. This keeps Source composition available in both page authoring environments without a second browser engine import.

The delegated bracket-matching toggle is named `bracketMatching`, following the engine feature and camelCase parameter convention, with default true. It belongs to the same bounded CodeMirror configuration as active-line and selection matching.


Filesystem component and IDE implementation naming — 2026-10-21. Owner: “si procediamo con il componente filesystem e usiamolo nella ide con il combo delle ultime 6 directory”. Apply the existing Source-composition convention: Python `file_system_tree`, JavaScript `fileSystemTree`; `FileSystemLogic` and `FileSystemController` own resolver lifecycle without disk access. `DirectoryResolver` requests one directory through the declared host endpoint `directory_tree`. `IdePage` composes FramePage, the filesystem tree, a recent-workspace combo and CodeMirror tabs; `IdeLogic` and `IdeDocuments` own browser coordination and document Data. Integration `FileSystemPageMixin` exposes `workspace_open`, `directory_tree`, `document_read`, `document_save` within explicitly configured `filesystem_roots`; `remote_edit` is the host write gate. Existing endpoint, controller, parameter and module naming conventions apply; no new CLI grammar is introduced. Owner additionally requests a configurable separator including newline: `separator` defaults to comma for local choices. The combo's structured `store` is a Bag whose nodes have string values and `caption` attributes, mutually exclusive with nonempty `values`; the IDE uses it for the six recent paths. sessionStorage stores only successful recent roots, not drafts.


Shared hook dispatch — 2026-10-21. Owner asks “e non puoi mettere un. metodo di logic ?”, then clarifies “ma credo che sia cmune a tutti gli hook di quest tipo”. Named Logic dispatch is shared across callable hooks, including onClose, drawer_onclick, button action, native event handlers, rendered-node subscriptions and validation callbacks. A simple or qualified method name resolves through LogicRegistry; a missing method is an error, never inline fallback. Existing event/payload/context signatures remain unchanged, as do synchronous return requirements. Inline bodies still require activation with received Source; expressions/formulas are not reclassified as callbacks. Internal helpers isLogicMethod, callLogic and invokeHook in binding/hooks.js follow existing function/module naming. This supersedes the dotted-only handler-name restriction for native events and rendered-node subscriptions and adds named dispatch to previously inline-only hooks.


IDE document commands — 2026-10-21. Owner requests per-tab save/revert icons disabled without changes, opening the directory on focus-out without an Open button, and undo/redo where feasible. Apply existing camelCase Logic/component command conventions: `ideRevert`, `ideUndo`, `ideRedo`, `ideHistoryChanged`; CodeMirror `undo`/`redo` delegate to its existing per-editor history and publish `historyChanged` with `canUndo`/`canRedo`. Document Data holds derived `saveDisabled`, `revertDisabled`, `undoDisabled`, `redoDisabled` for declarative buttons. Revert restores the last loaded/successfully saved baseline without closing or writing the file; like other external document replacements it clears editor history. Save/revert are unavailable during a pending save; save also respects the host write gate. Each document has its own toolbar. Workspace `connect_onfocusout` invokes the existing Logic method after input commit; empty/unchanged roots do not reload the tree. This is local IDE work, not a release or deployment.


IDE theme/gallery follow-up — 2026-10-21. Owner requests standard theme styling for the IDE buttons and inclusion in the gallery. Reuse the existing `button--quiet` class inside the button shadow root with canonical action/selected/focus-ring tokens; apply it to the IDE commands. Source-authored stroked SVG replaces Unicode command glyphs. The Python integration owns an opt-in `ide` environment catalogue and the `stage(..., ide_roots=..., remote_edit=...)` host configuration. Host keyword names follow the existing Python convention and reuse the remote_edit gate; no filesystem endpoint enters examples or core, and ordinary gallery staging remains unchanged unless IDE roots are supplied.


HTML editor port — 2026-10-21. Owner: “si procedi con html, anteprima e jodit e mettili nella gallery così li proviamo”, confirming the preceding Code/Preview/Jodit proposal and protected nonvisual content. Apply existing component vocabulary to `htmlEditor` / `HtmlEditor` / `gramlot-html-editor`, `htmlPreview` / `HtmlPreview` / `gramlot-html-preview` in the optional editors collection. Shared `value` holds the HTML string; htmlEditor uses the existing live/readonly/disabled field contract. Both editors expose undo/redo and historyChanged; IDE Source attribute `editorView` distinguishes code/rich event origins and document `view` selects code/preview/rich. CodeMirror, Jodit and sandboxed preview share document Data; protected nodes/attributes must survive visual editing or the edit is rejected. Jodit Community 4.13.9 matches the PoC evidence and ships locally, with lazy initialization and no CDN. HTML is normalized by DOM serialization only after an accepted rich edit; this is not byte-preserving HTML source editing. No Markdown/Typst port or server-side page execution is included.


Markdown editor port — owner 2026-10-21: “bene procediamo anche con markdown editor e anteprima nella ide e mettiamo l'esempio nella gallery”. The next bounded PoC port uses the established editor convention: `markdownEditor` / `MarkdownEditor` / `gramlot-markdown-editor` and `markdownPreview` / `MarkdownPreview` / `gramlot-markdown-preview`, in the optional editors collection. `value` is a Markdown string, with standard readonly/disabled/live controls, undo/redo and scoped save/historyChanged publications. IDE documents use the existing code/preview/rich view state and history routing. ProseMirror and markdown-it implement the PoC path locally: Bold/Italic/Code/Undo/Redo toolbar, supported Markdown blocks edited visually, complex blocks retained as source blocks, frontmatter/reference documents retained whole. Raw HTML is not executed in either Markdown view. Rich edits normalize supported Markdown; initial undo restores exact original source. Engine-only document state remains a projection of Data. No new storage, language server, Markdown dialect plug-ins or release is included.


Typst port — owner 2026-10-21: “bene ora procediamo con typst: editor e anteprima nella ide e un esempio nella gallery, con generazione pdf anche lato client per la versione serverless”. Apply established component conventions to `typstPreview` / `TypstPreview` / `gramlot-typst-preview` in the optional `typst` collection. The source editor remains CodeMirror with `language="typst"`. The preview reads a bound string `value`; `filename` names its PDF download. SVG and PDF compile from the same draft in a shared, serialized browser Worker; changed input invalidates the preceding download immediately. Initialization is lazy, stale results are ignored and closing the last preview terminates the Worker. The initial portable source contract is a self-contained document with bundled fonts; project includes, custom assets and remote packages are not implicitly fetched. This increment adds no server compilation or storage route. Existing IDE save/revert and editor history remain authoritative.


IDE new documents — owner 2026-10-21 confirms “si” to choosing a document type, opening an empty tab and choosing directory/name on first save, with preview before saving. Apply existing names: IdeDocuments.newDocument/create, Logic ideNew/ideCreate/ideCancelCreate/ideShowDocument, host document_create. Draft Data uses isNew, createHidden, saveRoot and savePath; temporary tab identity remains stable after creation. document_create writes only a new UTF-8 file in an allowed existing directory, honors remote_edit and Python syntax checks, and rejects occupied paths. This extends the existing core/host IDE responsibility split; no overwrite, directory creation or browser filesystem API is added.


Typst Python recipe extension — owner 2026-10-21: “si” confirms the explicit proposal `.typ.py` (for example `report.typ.py`) for a Python recipe generating Typst, distinct from direct `.typ` source. The intended IDE presentation uses Python editing and Typst preview. This confirms the filename convention; recipe entry-point discovery and host execution are not implemented by this record. Read-only genro-typst evidence: examples define a TypstBuilder subclass with main(root), optionally setup(data), then call create() followed by render() to obtain a Typst string. Example class names vary; no universal exported recipe name was found in those examples.


Typst recipe entry point — owner 2026-10-21: “ok” confirms `class Recipe(TypstBuilder)` exported by each `.typ.py` module. The IDE uses Python language editing; generated Typst is derived, read-only Data. Apply existing camelCase Logic naming to ideRenderRecipe and IdeDocuments.renderRecipe; the host endpoint document_render_typst accepts the current Python content and returns a Typst source string. Recipe generation remains a host operation under remote_edit, invoked explicitly by Generate preview; ordinary Python files are never executed by opening or saving them. A short-lived Python process calls Recipe().create() then render(), with bounded execution time; it is not a security sandbox. SVG/PDF remain browser outputs. No Python execution is introduced in serverless.

Recipe integration names apply the existing conventions: new-document choice typstRecipe selects Python with .typ.py, not a new CodeMirror language. Document Data typstSource, previewHidden, rendering, renderStatus and renderDisabled belong to the derived-output lifecycle; no second source model is introduced. The Python host collaborator typst_recipe.py implements the existing snake_case module convention. The optional dependency extra typst uses the existing library name.


Embedded HTML in Markdown — owner 2026-10-21: “ok” confirms optional allowHtml=False, sanitized preview when enabled and preserved HTML source in the rich-editing flow. Apply the existing camelCase Boolean component parameter convention to markdownPreview.allowHtml, with live read binding and default false. IDE document Data allowHtml controls its preview independently of source/history; the Markdown preview panel exposes a checkbox. Existing HTML source blocks remain opaque to rich formatting and editable in Code. Markdown-it HTML mode is instance-specific; HTML-enabled output is sanitized with the existing DOMPurify dependency before entering the sandboxed preview. No scripts/event handlers, global parser toggle or change to htmlPreview is introduced.


Editable Python gallery — owner 2026-10-21: “si procediamo con la gallery editabile e la ricarica dell’anteprima python dopo il salvataggio”. Implements the previously confirmed original-source, revision-check, explicit-save and affected-iframe-only contracts (GC-198 §070). Apply existing gallery Logic naming to galleryCodeMount/Save/Revert, galleryIndex.sourceDocuments Data, and gallery-code-* presentation identities. Python source_document provides the original source snapshot; the integration endpoint gallery_source_save maps the catalogue key to its original Python file and reuses FileSystemPageMixin validation/atomic persistence. No client-supplied filesystem target is accepted. remote_edit remains the host gate; --remote-edit follows the CLI long-option spelling convention and applies to the existing gallery verb without redesigning the CLI. Host adapters forward the existing GramlotFileServer reload option; editable startup enables it. The iframe Source src gets a gallery_revision query value from the successful saved revision. Companions remain read-only; no general module hot reload or serverless write service is introduced.


Shared collection artifact verification — owner, 2026-10-23: "Confermo API condivisa nel core". The public JavaScript functions `collectionBuildId(metadata, files)` and `verifyCollectionArtifact(metadata, files)` belong to core and are shared by the generator and hosts. They use asynchronous Web Crypto, accept a Map of relative paths to Uint8Array bytes and have no filesystem or server dependency. The first returns the framed SHA-256 buildId; the second resolves only after checking the exact inventory, wrapper and fingerprint. This replaces duplicated JavaScript fingerprint implementations, without changing the artifact format or the Python verification contract.


Database selectors (historical, 2026-10-18, superseded by amendment 11.157):
canonical widget names dbSelect/dbComboBox and tags gramlot-db-select/
gramlot-db-combo-box follow the inputs collection conventions. The shared
DatabaseSelectors Python mixin exposes endpoint dbSelect and delegates to its
configured database object. SQLAlchemySelect is the provider in the Python
server database area; no new browser proxy is introduced. Legacy method,
dbtable, condition_*, selected_*, selectedCaption/Record/Cb, searchDelay,
ignoreCase, hasDownArrow, emptyLabel and autoSelect retain their spelling.


Provisional menu authoring syntax — owner, 2026-10-23: "ok" to GC-335 §130.
Reuse menu/menuline and their existing component names. menuline's positional
argument is the registered command key, with the explicit "-" separator exception.
caption follows the approved result-Bag caption name and is the sole spelling
for command-label overrides/submenu labels in this path. node_label reuses the
existing Source occurrence-identity convention; no mandatory duplicated code or
identity derived from the command key is introduced. Existing positional-caption
uses require explicit migration; no caption/key inference or label alias is
approved. These choices remain provisional for hands-on evaluation per GC-335 §125.


Provisional permanent-bar composition — owner, 2026-10-23: "Ok, adottiamo questa
composizione come base provvisoria" (GC-335 §135). menu retains the selected
presentation="bar" and orientation="horizontal"/"vertical" parameters.
spacer uses the ordinary lower-case component naming convention; its descriptor
name is Spacer and browser tag gramlot-spacer. size denotes fixed pixel space
and flex denotes flexible remaining space. contentPane and node_label retain
their existing meanings for free-content groups. Explicit nested menu declarations
select bar presentation; menuline-owned menu remains a popup. No slotBar,
slotButton or slot alias is introduced. Names remain provisional per GC-335 §125.


Provisional minimum frame — owner "ok", 2026-10-23 (GC-335 §140): framePane /
FramePane / gramlot-frame-pane follow component conventions. top, bottom, left,
right, center reuse border region names as framePane-only authoring accessors;
regions are actual contentPane Source nodes. frameTarget marks the designated
central content recipient. Reuse the existing border layout and Source identity,
without a new topic bus or global fallback. The first trial is authorized.


Popup presentation revision — owner, 2026-10-23: compact aligned rows and lateral
submenus follow the supplied menu reference. Internal CSS names menu-row,
menu-check, menu-caption and menu-arrow follow the existing descriptive CSS class
convention; they are not Source attributes. The geometry helper positionPopup
retains its name and gains the internal placement option (bottom/side), describing
the approved anchor relationship, alongside existing align/matchWidth options.
No public menu grammar or command field is added.


Menu attachment — owner, 2026-10-23: "Sì, manteniamo questa sintassi" confirms
area.menu() for contextual opening, modifiers="*" for ordinary click without
modifiers and modifiers="Shift" for exact Shift+click. Existing submenu opening
is retained. The public name modifiers follows the legacy menu convention and
existing event terminology; it filters opening, separate from command-message
modifiers. No context boolean is introduced. The internal popup geometry option
point is a viewport {x,y} position; it is not a new Source attribute. Shift, Ctrl,
Alt and Meta combinations match exactly (comma/space separated, case insensitive).
Context-key/Shift+F10 access accompanies contextual opening. validclass, alternate
attachment targets and automatic row/item context projection are not introduced
by this bounded increment.


Toolbar trial naming — 2026-10-23. Owner: "Esatto, procedi con la prima versione
nella gallery: sempre menu e menuline, con gruppi, spacer, priorità, overflow e
scorrimento. Poi la proviamo." Within this provisional implementation, reuse menu,
menuline and spacer; do not introduce slot/toolbar aliases. Derive menuline
parameters from the existing lowercase semantic parameter convention: group
(boolean, default false) marks an indivisible content group; priority (finite
number, default 0) orders overflow eligibility; overflowable (boolean, default
true) states whether that occurrence/group may leave the bar. These parameters
are presentation metadata and do not alter registered command identity. A group
contains ordinary Source children, including menuline and inputs, and does not
execute a command itself. Existing spacer(size/flex) remains unchanged.
ToolbarOverflow is a private presentation collaborator of MenuContainer; it owns
measurement, named-slot projection and popup/scroll cleanup, not Source, Data or
command execution. data-menu-overflow is an internal rendering marker. The browser
keeps the original light-DOM nodes and Source parents during projection. An input
moved while focused remains focused and opens its overflow panel if necessary;
this is trial behavior to verify with the owner, not stable-API acceptance.

The internal named slots overflow/suppressed are projection slots, not new Source
node types. Suppressed separators have no rendered target when they would be
leading, trailing or duplicated; content nodes are never discarded.


Toolbar labels and icon sizing — 2026-10-23. Owner: "Sì, procedi con queste tre
modalità e aggiungi gli esempi nella gallery. Nel menu di overflow manteniamo
sempre icona ed etichetta affiancate", followed by the request for larger toolbar
icons and a subtle hover background. Derive labelPosition and iconSize from the
existing camelCase component-parameter convention. menu defaults are
labelPosition="beside" and iconSize=24 (positive CSS pixels); menuline may override
either, with null meaning inherit from its enclosing group/menu. labelPosition
has exactly beside, below and tooltip. Popup and overflow rows always show the
caption beside the icon at normal menu scale; the toolbar setting never deletes
the caption. Tooltip text uses authored/registered tooltip, otherwise the caption.
Accessible button names retain the caption even in tooltip mode. Internal CSS
classes toolbar-button, toolbar-below and toolbar-tooltip and the CSS variable
--gramlot-toolbar-icon-size describe presentation only, not new Source elements.


Vertical toolbar reference — 2026-10-23. Owner requests the gallery rail with
large icons, tooltip, selected state, separators and overflow, with horizontal
chevrons for a vertical bar and vertical chevrons for a horizontal bar. Reuse
orientation and existing menu/menuline/checked parameters: no slotbar or selection
API is introduced. Overflow and submenu triggers use › on vertical bars and ▾
on horizontal bars; popup descendants retain lateral ›. This supersedes the
trial's orientation-independent » overflow glyph. The example's selected section
belongs to page Data and named Logic, not a new core radio-group contract.


Owner confirmation, 2026-10-23: “Sì, iconSrc per SVG” and “Per la voce, con icona configurabile a parte”. iconSrc follows existing camelCase component parameters and is an image URL on command surfaces and registered definitions. icon remains text/emoji; iconSrc renders an image, never injected SVG markup. iconSize remains the toolbar icon size; caption, class_, color, width and height keep existing occurrence presentation names. Internal renderIcon and entryIcon/entryIconSrc centralize image/text rendering and occurrence-over-registry resolution. A supplied occurrence icon choice replaces the registered choice; within a choice iconSrc takes precedence over icon. Owner also requests reduced horizontal padding and background-only toolbar selection; popup checks remain visible.


Window trial names — owner 2026-10-23 confirms dialog/html_dialog/floatingPane and instructs first implementation. Dialog/FloatingPane descriptors use gramlot-dialog/gramlot-floating-pane in layout. WindowShell shares chrome and native modal/nonmodal ownership; window.frame exposes one real Source framePane. Provisional GC-320 parameters title/open/closable/movable/resizable/collapsible/collapsed/beforeClose retain their proposed spelling. width/height/left/top and minWidth/minHeight are CSS lengths; open/collapsed and completed geometry changes use existing writeParameter. requestClose(reason) on window Source delegates to the mounted component; beforeClose calls named Logic with window node and {reason}, boolean/Promise<boolean>. Explicit open=False bypasses the guard. Internal setSourceContext follows selected containers. Window CSS tokens follow --gramlot-window-<role>.


Window maximize names — 2026-10-23. Owner confirms the proposed contract with
“ok”. maximizable (read boolean, default false) and maximized (twoWay boolean,
default false) follow collapsible/collapsed and the component parameter convention.
They apply identically to dialog and floatingPane. Internal data-maximized marks
presentation only. The normal expanded rectangle remains separate from viewport
presentation; neither maximize nor collapse rewrites bound geometry. Restore size
and Expand window are distinct accessible button actions.


Aesthetic revision (2026-10-23, owner asks for compact professional themes): retain
existing IDs gramlot-compact, mimi and joanna and the established --gramlot-<role>
tokens. Menu/window dimensions consume field-height, button-padding/button-gap,
space and radius tokens rather than introducing parallel density names. Appearance
choices remain provisional. PreviewPage is an examples-owned shared Page subclass.


Independent gallery colors (2026-10-23). Owner: “fai in modo che sia possibile anche scelgiere temi di colori o abbinamenti diversi”. The gallery preference palette and control index-palette follow appearance/index-appearance; generated paletteStyles follows appearanceStyles. Values reuse compact, mimi and joanna for their color combinations; default means no color override. Color-only CSS lives at themes/palettes/<profile>.css and uses established semantic tokens. The gallery-owned parent/frame message carries palette alongside appearance and theme, validated against the generated paletteStyles keys. No new component parameter or core runtime API. The initial color combinations are provisional visual choices.


Overflow indicator revision (2026-10-23). Owner prefers “>> o un icona simile rivolta a destra” at the end of the toolbar. Replace the overflow-only single orientation-dependent glyph with a right-facing double-chevron SVG and the existing More commands accessible name/tooltip. Submenu indicators retain their small orientation-dependent chevron. This supersedes the overflow glyph portion of the earlier vertical toolbar reference; no parameter or Source name changes. Local icon/path variables follow existing component SVG construction.


Tree disclosure refinement (2026-10-23). Owner requests an unfilled chevron and tighter spacing before the label. Reuse the existing expander/spacer/icon/caption parts and aria-expanded state; internal chevron/chevronPath locals follow component SVG naming. The SVG rotates on expanded branches without a parallel state attribute. No public API or icon-selection change.


Automatic Data companion — 2026-10-24. Owner confirms the additive foo_data.tytx convention. Reuse data for the optional initial-main response field alongside the unchanged value (Source). resolveData / resolve_data follows the server's existing resolveResources / resolve_resources hook convention; null means no companion. RpcHandler.callEnvelope names the existing envelope operation, shared with value-only call. mountMainSource's initialData argument names startup Data and does not replace the Builder-owned root. Gallery route data names the companion file; staged wrappers retain its _data.tytx suffix. Worker initialData holds serialized TYTX, decoded freshly for each main. These implementation names add no author-facing loader or dataSetter alias. Superseded on 2026-12-07 (amendments 11.113 and 11.133): `resolveData` / `resolve_data` and the Worker `initialData` are removed. The `data` field and the `initialData` argument of `mountMainSource` stay in the browser for a host that sends the field.


Mela appearance — owner-confirmed name, 2026-10-24: “tema Mela per desktop e mobile, chiaro e scuro”. Display name Mela maps to lowercase appearance key `mela` and `themes/mela/theme.css`, following mimi/joanna. Reuse existing semantic tokens; no new component parameter, theme protocol field or DOM marker.


Page-loading performance — 2026-10-24. Reuse Page.gramlots and existing collection identities. Internal Python _collection_documents, _prepared_builders and _prepared_builder follow underscore-prefixed server state/method conventions; since 2026-12-11 (#277) the prepared schema is the class schema of a prepared builder class, read by each request without a copy. Resource _content names process-fixed verified bytes. No new author-facing API.


JavaScript loading performance — 2026-10-24. Page.gramlots retains the Python declaration name; pageCollections, iterPageClasses and preparedBuilder are the camelCase server counterparts of the Python hooks. preparedBuilders names the server-local cache of prepared builder classes. Gallery-generated descriptor.js contains the existing prepared metadata shape without importing widget implementations. These files sit outside the verified artifact inventory; runtime artifact bytes remain unchanged.

`clonePreparedSchema` copies resolved grammar metadata for the server cache, retaining compiled validators and cloning cardinality Maps and parent Sets.


Gallery toolbar placement — 2026-10-24. Owner: “consideriamo anche il rapporto larghezza altezza e fammi provare la toolbar sotto o di lato nella gallery.” Reuse the gallery Data preference convention: toolbarPosition (auto/left/bottom), control gallery-toolbar-position and subscription gallery-toolbar-position. The existing Source attribute spelling data_toolbar_position emits data-toolbar-position on gallery-frame for placement styling. This is a gallery trial, not a core device-classification API. Automatic placement uses the existing narrow-layout threshold plus portrait/square proportions; explicit choices override placement alone.


<a id="gc-225-100"></a>
## 100 · Device integration namespace and Data map

Block ID: **GC-225-100**.

Owner, 2026-10-24 (translated): “This philosophy is important. I would only change it to gramlot.dvc (device) and DeviceHandler; the reserved Data path gramlot.device is where I will map everything.” Follow-up: “If we are agnostic, in the future we could use something other than Capacitor.”

Confirmed names and scope:

- `gramlot.dvc`: the device-themed runtime proxy; `DeviceHandler`: its class. The names follow the existing three-lowercase-letter proxy and theme-plus-Handler class conventions. The derived JavaScript class filename is `device-handler.js` when implemented.
- `gramlot.device`: the reserved subtree inside the page's Data Bag for the device map. This is a Data path, not a new `gramlot.device` property on the runtime object. This decision reserves this subtree only; it does not settle the broader deferred system Data namespace.
- Application-facing contracts are provider-independent. Capacitor is the first PoC provider, owned by gramlot-capacitor; the core must not acquire a Capacitor dependency. No alternative provider or implicit capability emulation is selected.
- Reads use resolvers and their agreed cache behavior. Native state/events enter Data and triggers. A publish activates an ordinary dataController; that controller creates/enqueues work in Data. Controllers own the application orchestration, including reactive dataRpc calls. No parallel application state or queue framework is implied.

These names supersede the discussion proposals `gramlot.capacitor` and `gramlot.cap`, and the device-map roots `grmlt.capacitor` and `native.app`. The earlier App.getInfo fixture names are historical preparation evidence; the initial appinfo/location destinations are subsequently approved below. No compatibility aliases are approved.

This is an approved naming/architecture direction, not an implemented proxy, resolver or provider interface. The current runtime still constructs its existing handlers. Exact leaf schema, provider attachment/lifecycle, commands, subscription topics, queue semantics and interpage ownership remain design work. The index page was discussed as a possible owner, not established as a globally shared Data Bag. See GCP-020 in gramlot-capacitor for the bounded design record.


Owner confirmation, 2026-10-24: “ok” to the proposed initial result map. Data paths are gramlot.device.appinfo and gramlot.device.location. appinfo has string fields id, name, version and build; location has numeric latitude and longitude in degrees, accuracy in metres and timestamp in Unix-epoch milliseconds for the position measurement. GCP-020 §045 records this bounded result contract. Operational metadata belongs in node attributes (owner “puoi uaare degli atibuti”); their exact names remain undecided. These names establish no runtime implementation or aliases.


Owner confirmation, 2026-10-24: “ok” to the common device node attribute status and values idle, pending, success, error, unavailable, denied and cancelled. GCP-020 §050 defines their meanings for appinfo/location. This selects status only; the remaining operational attributes and handler methods are still design work.


Owner confirmation, 2026-10-24: “ok” to the device node attribute error, its object fields code/message and common codes UNAVAILABLE, PERMISSION_DENIED, TIMEOUT and FAILED. GCP-020 §055 defines their status mapping and null/clearing behavior. These names are provider-independent and add no runtime implementation.


Owner confirmation, 2026-10-24: “ok” to DeviceHandler.invalidate(name) and DeviceHandler.refresh(name), exposed through gramlot.dvc for appinfo and location. These method names follow the existing camelCase JavaScript method convention. GCP-020 §060 defines invalidation/refresh behavior; return values and detailed lifecycle interactions are not selected by the naming decision. No implementation or aliases are introduced.


**Historical record — public methods superseded by GCP-020 §070 below.** Owner confirmation, 2026-10-24: “ok” to DeviceHandler.watch('location') and DeviceHandler.unwatch('location'), exposed through gramlot.dvc, and the location node attribute watching. Method names follow the existing camelCase JavaScript convention. GCP-020 §065 defines the bounded monitoring contract. No appinfo monitoring, aliases or runtime implementation are introduced.


Owner, 2026-10-24 (verbatim): “ok allora usiamo enabled per il desiderio e watching per lo stato effettivo, senza watch e unwatch pubblici”. GCP-020 §070 supersedes the public watch/unwatch proposal: the location node attribute enabled expresses application intent, and watching reports the effective listening state. No public watch/unwatch methods or compatibility aliases remain in the selected contract. invalidate/refresh retain their separately approved responsibilities. No runtime implementation is claimed.


Implementation delegation, 2026-10-24: owner “mi are cge tu abbia capito,. non farmi trppo domande e vediamo cime viene” authorizes proceeding with the bounded appinfo/location PoC using the established design, resolving remaining implementation details without repeated questions. This is scoped to this device increment, not a general relaxation of constitutional confirmation requirements. Apply existing Handler/Resolver class naming and camelCase methods: DeviceResolver (device-resolver.js), DeviceHandler.attach(provider), and the provider methods readAppInfo, readLocation and startLocationUpdates. CapacitorDeviceProvider belongs to gramlot-capacitor. attach installs one explicit provider per page; no runtime discovery, monkeypatches or alternate providers. invalidate/refresh are commands returning no result; Data owns outcomes. Provider async internals may use Promises. No public watch/unwatch. Core retains no Capacitor dependency.


Implementation checkpoint, 2026-10-24: the bounded device increment now implements the delegated names above. cacheTime reuses the established Bag resolver spelling and seconds convention. DeviceProvider, DeviceName, AppInfo and DeviceLocation are TypeScript contract types following the existing PascalCase type convention; the page's deviceAttach/deviceRefresh/deviceInvalidate/deviceError Logic methods follow the existing camelCase named-logic convention. Provider installation is opt-in through dvc.attach, with no alternate discovery path. Status and test evidence are recorded in GC-070 and GCP-025; physical-device validation remains pending.


Camera increment naming, 2026-10-24: owner “proviamo ora con la fotocamera, sempre con la stessa filosofia dei dati”, followed by “continua”, extends the device PoC to camera capture. Together with the earlier request to proceed without repeated implementation questions, this authorizes the bounded implementation details below; these are scoped choices, not individually confirmed API proposals. Apply existing Data attribute and camelCase conventions: gramlot.device.camera stores a result Bag with url and format; capture is a transient attribute event issued with Source.FIRE('gramlot.device.camera?capture'). Reads never acquire a photo. Existing status/error attributes carry progress and outcomes. One pending capture per page; repeated pending commands are ignored. Cancellation and failure retain the last photo. DevicePhoto is the PascalCase result type; the explicit provider method takePhoto(signal) owns acquisition. The Python fixture uses named Logic deviceCapture/devicePending and an ordinary image src binding. No new public handler command, resolver for camera, gallery selection, upload or queue is introduced. Local photo preview lifetime is the current page/native temporary file. GCP-030 records implementation and verification.


Biometrics increment naming, 2026-10-24: owner “Funziona, vedo la foto. Proviamo ora Face ID, sempre con la stessa filosofia dei dati.” accepts native camera capture/preview and requests the next bounded device slice. The earlier instruction to proceed without repeated implementation questions covers coherent details within this request, not unrelated APIs. Reuse the Camera Data-event convention: gramlot.device.biometrics, transient verify attribute issued through Source.FIRE, and shared status/error attributes. Result is null until successful completion, then a Bag containing verified=true; every new attempt clears the prior result, and unsuccessful outcomes leave it null. This represents one local biometric check, not a durable authorization grant or server login. Existing PascalCase/camelCase conventions give DeviceBiometrics, provider verifyBiometrics(signal) and fixture Logic deviceVerifyBiometrics. Reads never prompt; there is no biometric resolver, cache or public handler verification method. No passcode fallback or web simulation. GCP-035 records the chosen implementation, checks and limits.


Local notifications increment naming, 2026-10-24: owner “Proviamo ora le notifiche, sempre con la stessa filosofia dei dati.” The announced first slice is local notifications; remote APNs push remains a separate planned gate. Scoped details follow the earlier instruction to proceed without repeated implementation questions. Under gramlot.device.notifications, request is a Bag with id (positive signed-32-bit integer), title/body (nonempty strings), delay (positive finite seconds); scheduled holds id/at (Unix milliseconds) after OS scheduling acknowledgement, received holds id/title/body, and action additionally holds actionId. Source.FIRE('gramlot.device.notifications?schedule') snapshots request and starts scheduling. Root attributes status/error describe this command; listening/listenerError separately describe event-listener readiness. Attach installs native event listeners without permission prompts; scheduling requests permission when needed. Plain reads/writes do not schedule. DeviceNotificationRequest, DeviceNotificationSchedule and DeviceNotificationEvent follow PascalCase types; provider scheduleNotification/startNotificationEvents and fixture deviceScheduleNotification follow camelCase. Events update ordinary Bag bindings with no automatic navigation, upload or executable payload. No public watch/unwatch, automatic notification queue or remote-push claim. GCP-040 records behavior and verification.


Server push increment naming, 2026-10-24: owner “Funziona, vedo la notifica e il tocco aggiorna i dati. Proviamo ora le push dal server, sempre con la stessa filosofia.” accepts local display/action and requests real APNs push. The owner says an APNs key must be created; key creation remains their action while implementation proceeds. Scoped names follow existing event/Data conventions and the earlier instruction to avoid repeated detail questions: gramlot.device.push contains registration (token), received and action; ?register triggers native registration, status/error describe its result, listening/listenerError describe page event listeners. Registration completion is the native token event, not the SDK register() acknowledgement; a 30-second wait can time out, with later genuine token updates still accepted. Provider methods registerPush/startPushEvents and types DevicePushRegistration/DevicePushEvent are generic; Core has no APNs dependency. Events carry id/title/body/messageId/destination and actionId for actions. The fixture uses deviceRegisterPush, pushRegister (Python endpoint) and view.push.serverRegistration/serverStatus/serverError. A ^token dataRpc registers the dedicated anonymous PoC device slot on the server; no send endpoint is public. Operator-only server CLI sends an alert to that slot with destination=device. Tokens/key material are not rendered or logged. No arbitrary URL execution, account login, background silent push, production environment or general routing protocol is introduced. GCP-045 records the bounded implementation and verification.


Shortcut increment, 2026-10-24: owner “ok proviamo a registrare uno shortcut che apra la gallery, sempre passando dai dati gramlot”, then explicitly “Sì, procedi con questo percorso” to gramlot.device.shortcuts.request (id/destination), a controller accepting only gallery, and the new gramlot.dom.navigate(url) with the fixed official gallery URL. This explicitly authorizes the missing core navigation capability under §13. DeviceShortcutRequest is the generic event type; startShortcutEvents(callback, signal) follows the existing provider event lifecycle and returns asynchronous cleanup. shortcuts has request=null and listening/listenerError attributes. The provider callback receives a request or null plus an error, following the location event convention. Core projects nonempty string id/destination into a Bag and suppresses duplicate current ids; it never chooses a destination. navigate accepts an absolute HTTP(S) string without embedded credentials and navigates the current document; app policy selects the URL. No arbitrary native dispatcher or automatic core routing is introduced.

Fixture names deviceOpenShortcut and view.shortcuts.error follow existing camelCase Logic/Data conventions. Native names GramlotShortcuts, ShortcutStore, OpenGalleryIntent, GramlotAppShortcuts and DeviceBridgeViewController are confined to gramlot-capacitor. One persistent native pending request (latest wins, five-minute lifetime) bridges app startup; takePending consumes it once before delivery to JavaScript, so this is not a transaction across process crashes. The App Intent has no user-supplied URL and only queues destination=gallery. A running app on another page returns to its configured Device entry point to attach the consumer; only the Data controller opens the fixed official gallery. Existing owner-specified official gallery is the single additional native navigation hostname. New native integration targets iOS 26+ App Intents supportedModes, with no legacy intent path. GCP-050 records implementation and hardware verification separately.


Barcode increment, 2026-10-24: following the feature proposal including QR/barcodes, owner “si tutte utili” and later “passiamo alle altre funzioni” authorizes continuing the device PoC. The announced next slice is QR/barcode scanning. Coherent implementation details follow the earlier scoped instruction to proceed without repeated detail questions; no new dispatcher or architecture exception is introduced. Names follow existing camera/biometrics conventions: gramlot.device.barcode holds null or a Bag with text/format; scan is a transient FIRE attribute and status/error use the shared contract. Source.FIRE('gramlot.device.barcode?scan') starts a single scan; plain writes/reads never do. A new attempt clears the previous result. DeviceBarcode and provider scanBarcode(signal) are generic; fixture Logic deviceScanBarcode and view.barcode.pending are camelCase. Native numeric symbologies are projected to their standard string names (QR_CODE, EAN_13, CODE_128, etc.) by the Capacitor provider, not exposed as SDK enum numbers. The page renders the result as text without executing URLs or sending it to a server. Cancellation is cancelled with no error; denial is denied/PERMISSION_DENIED; unavailable native plugin is unavailable/UNAVAILABLE. Disposal ignores late results; the selected native scanner has no public abort operation, so user dismissal remains the way to close an already-presented scanner. GCP-055 records tests and hardware acceptance separately.


Network/lifecycle/haptics increment, 2026-10-24: owner “Sì, Code 128 e annullamento funzionano. Passiamo a rete, ciclo di vita dell’app e feedback aptico, sempre con la stessa filosofia dei dati.” accepts those barcode checks and explicitly requests this bounded continuation. Names follow the existing event/Data conventions and scoped delegation of implementation details, without a new dispatcher or architectural exception. gramlot.device.network is null or a Bag with connected:boolean and type:none/unknown/wifi/cellular. gramlot.device.lifecycle is a Bag with active:null/boolean, event:null/pause/resume and sequence:0/increasing integer; active is independent of background entry. Both have status/error/listening attributes and page-owned automatic subscription plus an initial snapshot, never a timer or permission prompt. Provider startNetworkEvents(callback, signal) and startLifecycleEvents(callback, signal) return asynchronous cleanup. DeviceNetwork and DeviceLifecycleEvent are provider-independent types; lifecycle events are kind=state with active, or kind=pause/resume. A snapshot cannot overwrite a newer native state event. On disposal callbacks are ignored and every acquired handle is removed, including handles acquired after disposal. Listener setup errors use the shared status/error contract. Core state validation errors leave the previous valid value and report error; subsequent valid events recover. gramlot.device.haptics is null or a Bag with style and acknowledged=true; attributes style=medium (light/medium/heavy allowed), impact=null, status=idle and error=null. Only FIRE(?impact) starts provider impact(style, signal); plain writes and reads never execute it. Pending commands deduplicate, snapshot style, clear old result, and ignore late completion after disposal. Success means the SDK acknowledged the call, not proof of physical feedback on unsupported hardware. Fixture names deviceImpact, deviceLifecycleEvent and view.lifecycle.pauses/resumes follow existing Logic/Data conventions. No background JavaScript execution guarantee, Internet reachability assertion, persistent event history or browser fallback is introduced. GCP-060 records verification separately.


Vibration increment, 2026-10-24: owner “ok proviamo anche una vibrazione più lunga, sempre passando dai dati gramlot” explicitly requests a separate sustained vibration test. Existing haptics Data gains duration=600 (integer milliseconds, 1–5000 for this bounded PoC) and a transient vibrate attribute. FIRE('gramlot.device.haptics?vibrate') calls provider vibrate(duration, signal); reading or ordinary writes never execute it. The result is a Bag {duration, acknowledged:true}; impact retains {style, acknowledged:true}. Each new command clears the prior result. Both commands share one pending-request gate and the existing status/error/disposal semantics. Success is SDK acknowledgement, not elapsed vibration or proof of perception; the SDK has no cancel API and pending ends when its call resolves. No timer-based repetition or replacement of impact is introduced. Fixture Logic deviceVibrate emits FIRE; the Python page adds “Vibrazione 600 ms”. The already installed official plugin supplies vibrate, so no new native package or API bridge is needed.


Audio increment, 2026-10-24: owner “bene, proviamo ora a registrare audio, sempre passando dai dati gramlot” requests recording; “Preferisco una dipendenza con licenza MIT” selects MIT over the proposed MPL-2.0 plugin. Scoped implementation uses @independo/capacitor-voice-recorder and official Filesystem (MIT), retaining Capacitor 8/SPM. gramlot.device.audio starts null with start/stop/cancel FIRE attributes, status=idle, error=null, recording=false. Explicit start clears the previous result and releases its recording; pending covers native startup and stopping; recording indicates a confirmed open capture. Stop returns a Bag {url,mimeType,duration} and success; duration is milliseconds. Cancel, native interruption and app background discard the capture; normal reads/writes never request the microphone. Generic DeviceAudio/DeviceAudioSession and provider startAudioRecording(onInterruption, signal) provide stop() and dispose() ownership: dispose releases microphone, owned listeners and the captured file. No auto-resume, background capture, upload, transcription or arbitrary dispatcher. Commands deduplicate while pending; cancel is allowed during startup. Disposal ignores late results and awaits cleanup. Cleanup failure is reported, not swallowed. Fixture deviceAudioStart/deviceAudioStop/deviceAudioCancel only FIRE; deviceAudioBusy/deviceAudioCanStop/deviceAudioCanCancel derive button state. Python audio(src=^gramlot.device.audio.url, controls=True) provides playback without app DOM wiring. Recording output is an app-cache file; only the provider knows its file path. The result exposes a playable native URL. A later start or page disposal deletes the owned result. Abnormal process termination may leave cache files; this PoC does not claim durable file management or crash cleanup. GCP-065 records verification separately.


Audio sharing increment, 2026-10-24: owner “bene, proviamo ora a condividere la registrazione audio, sempre passando dai dati gramlot” explicitly requests sharing the current recording. The official @capacitor/share 8.0.3 is MIT and supports Capacitor 8/SPM. Scoped names follow existing audio commands: FIRE(gramlot.device.audio?share), shareStatus (idle/pending/success/cancelled/unavailable/error), shareError and shareActivity (null or string, including empty). Existing audio result and recording status are preserved by share outcomes. DeviceAudioSession gains share(signal):Promise<{activity:string}>; the provider alone knows the retained native file path. Sharing requires a completed recording and deduplicates pending commands; start/cancel do not invalidate a file while its panel is open. Missing recording is an error, not an empty panel. No arbitrary URL/file input, app-selected recipient, automatic sending, server upload or public sharing dispatcher is introduced. iOS completed means the activity completed, not recipient delivery. Exact SDK cancellation message “Share canceled” maps to CANCELLED only within the Share adapter. Disposal ignores late results and delays deletion of the audio file until the native panel settles; Share has no public dismiss API. Fixture deviceAudioShare emits FIRE; deviceAudioShareDisabled derives availability. Existing busy/cancel formulas also depend on shareStatus. A new recording or audio cancellation clears sharing metadata. GCP-070 records checks and owner acceptance separately.


Slider fixture, 2026-10-24: owner “ok proviamo uno slider collegato ai dati gramlot, con una publish al rilascio” authorizes a bounded page example using the existing horizontalSlider, live binding, connect_onchange and publish/controller subscription. Fixture names follow existing camelCase Logic and topic conventions: sliderReleased publishes sliderReleased with {value} read from view.slider.value; sliderReceived writes view.slider.lastReleased and increments view.slider.releases. view.slider.value starts at 25, releases at 0 and lastReleased at null. Native range change denotes a committed user edit (pointer/touch release or keyboard change), not every pointerup; unchanged release and programmatic Data writes do not publish. No new core API, gesture recognizer, DeviceHandler capability or native dependency.


Pinch component, 2026-10-24: owner explicitly confirms “Sì, aggiungi pinchPane nel core e prepara la prova” in response to the concrete value/min/max/step/onEnd container proposal. PinchPane / pinch-pane.js / pinchPane / gramlot-pinch-pane follow the existing descriptor, filename, authoring and DOM-tag conventions. The layout collection owns this generic slotted container. value is a reactive read projection with explicit Source-context writeParameter writes, like container parameters; it is not a native input using ControlAdapter. onEnd is a named Logic callback receiving {value}; it does not itself prescribe a global topic. Existing fixture sliderReleased publishes the same topic for slider and pinch; subscribers stay unchanged.

Two touch pointers establish an initial distance and Data value; their distance ratio produces a scale quantized by native range min/max/step semantics. Limits require finite positive min/step, max >= min and finite value. An internal detached native range provides the same quantization as horizontalSlider, not another application value store. Pointerup ends the gesture once; callback runs only for a changed value. Pointercancel, capture loss, third touch, document hiding, window blur, disconnect or an external parameter change cancels without callback or rollback. Already written Data remains authoritative. All captures/listeners are released; a new gesture needs two fresh touches. Gesture-local coordinates/baseline exist only while interacting. touch-action:none applies only to the pane, not the whole page. No global gestures, image transform logic, native dependency, application DOM wiring or compatibility fallback. Fixture photo and rectangle bind their transform to view.slider.value alongside a horizontalSlider; range 0.5–3, step 0.01, initial 1.

The approved onEnd name is a binding-owned callback, stripped from native DOM attributes and accepted only on pinchPane with its declared component metadata. Other onEnd declarations remain rejected by requireNoScriptAttributes; no generic on* bypass is introduced.


Transform extension, 2026-10-24: owner proposes “potremmo anche traslare . in pratica x y rotate zoom” and confirms “ok” to the concrete four-Data transformPane proposal. TransformPane / transform-pane.js / transformPane / gramlot-transform-pane replace the unreleased pinch-only component without aliases. Parameters x/y (CSS pixels), rotate (degrees, continuous), zoom (factor) are finite reactive read projections explicitly written through Source context. min/max/step retain their existing meaning for zoom only. onEnd receives {x,y,rotate,zoom}; the fixture uses transformReleased/transformReceived and topic transformReleased, view.transform.{x,y,rotate,zoom,last,releases,css}. Children follow a Data-derived translate(x,y) rotate(angle) scale(zoom) CSS transform; the surface itself is not transformed.

One primary pointer translates. Two touch pointers additionally rotate and zoom from their midpoint/angle/distance; movement of the midpoint translates. Pointer membership changes rebase against current Data, preserving continuity. Rotation unwraps each angular delta across ±180 degrees. A gesture ends only when all its pointers lift, publishing once when the final tuple differs from its initial tuple. Third pointer, cancellation/capture loss, blur/hiding, removal or external parameter change cancel without rollback or completion. Internal state is limited to gesture geometry/baselines, never a parallel application state store. Existing bounds/step sanitization and cleanup remain. No native plugin, release or compatibility alias.


Clipboard increment, 2026-10-24: owner “bene, proviamo ora copia e incolla con la clipboard, sempre passando dai dati gramlot” activates the previously proposed official Clipboard integration. The bounded slice exchanges text only, using official @capacitor/clipboard 8.0.1 (MIT, Capacitor 8/SPM). Names follow existing device command conventions: gramlot.device.clipboard has result null or Bag {text}, attributes text (copy input, initially empty), copy/paste (FIRE only), operation (null/copy/paste), status and error. Copy snapshots input and returns that text after the native write acknowledgement; it does not read back the clipboard. Paste returns native text. Each start clears the previous result/error. Commands share one pending gate; normal Data reads/writes never access the clipboard. Existing success/unavailable/error/denied/cancelled conventions apply when the provider supplies the corresponding code; no permission diagnosis is inferred from an empty native result.

Provider methods copyText(text,signal):Promise<void> and pasteText(signal):Promise<DeviceClipboard>, DeviceClipboard={text:string}. Empty strings are valid; no coercion or rich-format fallback. Native text/plain only is accepted from read; image/rich-only payloads fail without entering Data. The SDK rejects absent/unreadable content with a generic error; its message is preserved without fabricated empty success. Dispose aborts delivery and prevents subsequent Data writes, but cannot undo a native copy or dismiss an iOS prompt already started. No polling, resolver-triggered paste, automatic retry, server upload or clipboard logging. Fixture deviceCopyText/devicePasteText only FIRE; Python declares input, output and status. Browser remains unavailable, without Web Clipboard fallback.


Photo library increment, 2026-10-24: owner “bene, proviamo ora a scegliere foto dalla libreria, sempre passando dai dati gramlot” requests single-photo selection through the established device Data contract. Scoped implementation names follow camera conventions: transient choose attribute on gramlot.device.camera, Source.FIRE('gramlot.device.camera?choose'), provider choosePhoto(signal):Promise<DevicePhoto>, fixture Logic deviceChoosePhoto. Capture and choose share the existing pending gate and result Bag {url,format}; ordinary writes/reads never open either native panel. Both commands retain the last successful image on cancellation/failure, use existing status/error outcomes and ignore completion after disposal. The installed Camera provider supplies explicit photo-only, single-selection acquisition; actual returned format is retained. Only preview URL and format enter Data, without EXIF, private path, thumbnail or upload. No resolver, multi-photo/video flow, image editing, automatic capture or fallback is introduced. These are bounded implementation details under the requested increment, not separately confirmed API proposals. GCP-095 records implementation and verification separately.


Universal Link increment, 2026-10-25: owner “Per la prima prova usiamo https://gallery-py.gramlot.dev: un link a un esempio della gallery deve aprire quell’esempio nell’app.” The bounded destination is the verified current color example /pages/01-inputs/04-colorpicker. DeviceHandler gains links capability, gramlot.device.links.request Bag {id,url}, listening/listenerError attributes, provider startLinkEvents(callback,signal), and DeviceLinkRequest. These follow the established shortcut event naming and lifecycle. Native delivery validates the exact HTTPS URL, queues one pending public link for up to five minutes, and returns to the bundled entry Source; Data controllers perform the target navigation. The provider and entry Logic validate the same destination. The entry is Python-authored embedded Source, mounted by existing startSource without Page execution or a server transport. No login, account transfer, preferences persistence or arbitrary domain navigation is included in this first link probe. The owner also requests a gallery branch named “Mobile application”, visible “Solo nell’app Capacitor”; platform detection belongs to the gallery integration, not core. Android qualification remains pending; platform-neutral Data contracts are shared, native iOS plumbing is not claimed portable.


Mobile environment/frame increment, 2026-10-25: the owner confirms automatic framework adaptation and iframe plugin delegation (constitution mobile-device-frames). Shared exports MobileEnvironment, DeviceFrameHost and FrameDeviceProvider use PascalCase classes in mobile-environment.js and device-frames.js. The transport marker gramlot:device is separate from gramlot:publish; a transferred MessagePort carries only the established DeviceProvider method allowlist, correlated results/events, explicit resource close and cancellation. No application-level device API aliases are added. The host validates Source ownership and exact allowed origins on connection and subsequent operations; opaque/unowned frames are rejected. Links/shortcuts remain top-level entry responsibilities. DeviceHandler accepts an optional attachment lifetime callback through attach(provider, {dispose}); frame transport disposal binds to page disposal. Shared mobile document/viewport setup and touch sizing belong to core; Capacitor-specific bar style and native calls belong to gramlot-capacitor. These are bounded implementation names under the expressly approved architecture, not approval of unrelated messaging semantics.


Mobile module separation, 2026-10-25 (owner instruction, constitution mobile-examples-module): examples/mobile_application is the Python module in gramlot-capacitor, with pages/, assets/, page.py and catalog.json. The catalogue uses id/title/path/capabilities/requires entries and relative page paths; it contains no domain, credentials or deployment paths. Host mount and backend registration are integration responsibilities. DevicePage keeps its existing name and Data commands; its push_register callback is host-supplied and absent configuration produces an explicit error. This is the mobile module's handoff format, not an implemented generic gallery extension API. Theme work extends the existing mela name, existing CSS layers and tokens; no new theme alias is introduced.


Mela theme refinement, 2026-10-25: --gramlot-button-color follows the existing --gramlot-button-background/--gramlot-button-hover convention and lets a theme give filled command controls readable foregrounds. The existing button--secondary class must have the same meaning inside shared command Shadow DOM as for HTML buttons; button--quiet remains unchanged. Press, contrast and forced-color states belong to the shared command component, not application wiring. This is bounded theme/component adaptation under the owner's explicit request for the Apple-inspired Gramlot theme.


<a id="gc-225-mobile-gallery"></a>
## Mobile gallery receiver names — 2026-10-25

Owner requests integration under GCP-110 and preparation under GCP-120, explicitly
excluding deployment/TestFlight upload. Python `gallery_modules`, `modules`,
`catalog_file`, `prerequisites` and `stage_module` follow the existing snake_case
page-option/host-function convention. Browser `mountGalleryModules` follows the
existing gallery mount functions. Registration retains catalogue `id`, `title`,
`visibility`, `entries`, `path`, `capabilities`, `requires`; host-only `mount` and
`integration` select the trusted local resource. No new core proxy, provider
representation or native command alias is introduced.

MobileEnvironment uses its existing class name in the public runtime exports,
following DeviceHandler/Gramlot class exports. The provider imports that same
runtime instance instead of bundling another viewport owner. The core owns its
disposal; integration code releases only its appearance subscription. This keeps
GCP-110's single-owner viewport contract across the actual browser bundles.


<a id="gc-225-detachable-tabs"></a>
### Detachable tab presentation — 2026-10-25

Owner confirms `detachable=True`: “si e diovrebbe far comparire un icona da draggare. e quando chiudo il floating ritorna.” The parameter belongs to tab child contentPane configuration; it defaults to false. Source and content DOM ownership stay fixed. A draggable, keyboard-operable icon opens the same content in a shared nonmodal window; closing returns it to its original tab. Naming follows existing boolean child parameters and window vocabulary: internal `WindowSurface` (`components/window-surface.js`) owns shared chrome/geometry; `WindowShell` remains the custom-element adapter. No new public custom element or alternate Source representation is introduced.


<a id="gc-225-native-mobile-data"></a>
## Native mobile Data and database names — 2026-10-25

Owner requests integration of GCP-110 §050/060 and GCP-130. Retain the established owning-library names: DeviceHandler `openDatabase(name)` and its page-owned `query`, `execute`, `close` connection; `gramlot.device.database` for state/errors. Motion uses the existing `orientation`, `gyroscope`, `accelerometer` capability names and their matching `gramlot.device` Data branches. Gallery imports the compiled provider and catalogue, without renaming these APIs, declaring SQL models in core or adding plugin dispatch aliases. Database models remain in the mobile example and use Asqueel.


<a id="gc-225-tree-search"></a>
## Tree searchText — 2026-10-25

Owner confirms: “Sì, confermo searchText. Procedi con la toolbar di ricerca nella navigazione, includendo i rami non ancora caricati e il ripristino dell’albero quando svuoto il campo.” `searchText` is a read-bound text parameter, default empty. It filters caption text literally and case-insensitively after a short debounce. Ancestors remain visible; resolver branches are read on explicit search. Clearing restores the unfiltered expansion state. Search presentation does not replace the store or alter Source.


<a id="gc-225-error-notifications"></a>
### Internal error notifications — 2026-10-25

Owner selected “Notifica non modale, con dettagli espandibili” for remote and drag/drop errors, then instructed “vai”. `ErrorNotifications` names the internal presentation owner, following `AskDialog` and other responsibility-named internal classes. `BindingRuntime.reportError(error, title)` follows camelCase action naming; it is not a new Gramlot proxy or application API. Source-authored notices use the `gramlot-error-notifications` class, native manual popover presentation, and the existing named Logic close-event convention. The internal component context delegates error reporting to its binding runtime.


The follow-up review extends the same internal `reportError(error, title)` delegation to Source-context components for transformPane `onEnd`. No new public handler or proxy is introduced. The five-notice limit and dismissed-identity policy are recorded in the constitution (2026-10-25).


IDE ownership correction (2026-10-25): reuse existing `ide*` camelCase method names, passing the originating Source node explicitly wherever instance context is required. Internal non-enumerable Source object attachments `ideContext` and `fileSystemController` follow the JavaScript camelCase convention and existing class vocabulary. They own per-widget lifecycle/resources, are not authoring parameters, schema metadata or serialized Data, and introduce no new Source proxy API. `IdeDocuments` and `FileSystemController` receive their owning Source node and resolve Data relatively. Generated editor node IDs use a per-IDE prefix retained by Source to prevent collisions between identical documents in two IDEs. This implements the owner's Source/Data ownership correction, without introducing a public proxy or compatibility overload.

IndexPage ownership correction — owner implementation instruction, 2026-10-25 (GC-000 Logic/index runtime ownership): `indexContext` follows the existing `ideContext` camelCase convention for a non-enumerable, configurable object attached to the owning Source node. It owns the existing coordinator and its lifecycle; it is not a Source attribute, proxy API, serialized state or Logic field. Existing `indexMount` and `mountIndexPage` names remain. `indexMount(node)` takes the controller Source context; no DOM shell-ID lookup is needed.

IndexPage load outcomes — owner confirmation “si”, 2026-10-25 (GC-000 IndexPage
load outcomes): retain `onLoad(url, status, error)` and the existing `loading`,
`ready`, `error` values; add the approved `cancelled` terminal value. Cancellation
is distinct from failure. No new proxy, event family or request-ID API is added.

HTTP close simplification — owner approval, 2026-10-25 (GC-000 One HTTP close path):
reuse `close(pageId)` and `dispose()` without the obsolete `beacon` selector. No
new transport, fallback, public method or compatibility alias is introduced.


Editor Data projection, 2026-10-25: the existing internal engine method `replace(value)`
is reused by HTML and Markdown, matching CodeMirror. No public authoring parameter
or alternate Data representation is added. Jodit's public `value`, `history` and
selection APIs are used; CodeMirror and ProseMirror use document transactions.
The HTML protection codec's per-document context is retained with engine history:
an inert `gramlot-document-` comment uses the existing random-ID convention and
never becomes application HTML. It identifies the codec for the head/protected
content when Jodit restores a body snapshot, including head-only replacements.
These resources belong to the editor instance and are released on disposal.
The owner's editor-projection amendment supersedes the earlier Revert reset text.


Jodit security integration (2026-10-26, owner update instruction): reuse upstream
`cleanHTML.sanitizer`, DOMPurify's documented hook/configuration, and the existing
`gramlot-document-` history marker. Only a comment matching an existing instance
record is retained by the sanitizer. No new authoring parameter, marker format,
proxy or application state is introduced. Sanitizer hooks are instance-owned and
released with the editor.


Input type setter (2026-10-26): reuse the existing `type` attribute, native
`HTMLInputElement.type` setter, `ControlAdapter.classFor`, attach/detach and the
Source-owned renderer record. No public API or new state store is introduced.
Documentation distinguishes the HTML tag (`input`, `textarea`) from the input type
(`text`, `password`, `checkbox`). `multiple` and `group` remain separate follow-ups.


### HTML labelbox experiment — 2026-10-26

Reuse the §050 lbl/lbl_position/lbl_*/box_*/box_l_*/box_c_* vocabulary.
Internal createLabelbox/projectLabelbox and labelboxStyle name the shared
creation/projection/style operations; gramlot-labelbox scopes shared CSS.
Renderer record.presentation denotes the outer DOM presentation, while element
remains the actual HTML target. These are internal experimental implementation
names derived from existing Labelbox/renderer conventions, not public APIs.

Unified Labelbox experiment (2026-10-26): preserve the existing Labelbox mixin
as the component semantic integration contract, without DOM composition.
`setLabelbox(layout)` attaches the renderer-owned presentation to that integration.
The portable `labelbox` capability flag identifies that contract; plain HTML and
other components can receive the same presentation without this hook. The outer
DOM element's `labelbox` reference contains projection resources, not application
state. No public authoring alias or new movement parameter is introduced.

TrayPane naming (2026-10-26): owner selected “traypane” in response to the
trayPane proposal. Use `trayPane` (component/authoring) and `TrayPane` (definition),
following framePane/FramePane. canvasPane and workspacePane are superseded
proposals, not aliases. Geometry, rotation, scale and selection parameter names
remain undecided; this record does not introduce their public API.

TrayPane geometry (2026-10-26): owner confirmed the concrete proposal with “ok”.
Reuse left/top/width/height and z_index; add rotation (degrees) and scale (factor,
1 = normal). Geometry is numeric in tray-plane pixels, not CSS strings; this is
a tray block contract and does not redefine ordinary HTML style attributes.
All are bindable to Data; center is the rotation/scale origin, and the rectangle
is defined before transforms. Selection and additional authoring names are open.

Labelbox composition helpers (2026-10-26): `labelboxContent(presentation)` and
`labelboxPresentation(content)` are private DOM projection helpers, paired with
createLabelbox/projectLabelbox. They identify the content and layout surface of
the one renderer-created wrapper, so parent component contracts do not mistake
presentation for authored content. No alternate Source representation is added.


Labelbox movement trial (2026-10-26): reuse `trayPane`/`TrayPane` and
`gramlot-tray-pane`, in the layout collection. The owner confirms `storepath`
and `node_label` as the block's exact key in that Data Bag. Each row is a Bag
with numeric `left`/`top` in tray pixels. Missing rows initialize to zero in Data.
The direct Labelbox children reuse `movable` (default false). `lbl_variant="card"`
is the confirmed shared presentation, default for movable blocks; box_* dimensions
remain presentation attributes. TrayPane projectChild owns its direct children's
positioning. Its internal context `label` is the Source label, not a new public
identifier. Existing bagStore/setStoreBag and subtree bindings drive updates.
Gesture/capture resources belong to the mounted TrayPane, never Logic.
The owner's storepath decision supersedes the earlier literal Source geometry
proposal for tray blocks; no writeLayoutParameter implementation remains.
Shared card CSS reuses surface, border and window-radius tokens and adds
--gramlot-card-header-background/color for the approved contrasting title bar.
No new persistence format, implicit local storage or public proxy.


TrayPane resize increment (2026-10-26): reuse `resizable`, `minWidth` and
`minHeight` from window controls for direct tray children; defaults false,
100 and 64 respectively. The existing geometry row adds positive numeric
`width`/`height` (outer CSS pixels), required when resizable is enabled.
The renderer-owned Labelbox keeps a `resizeHandle` DOM reference; this is a
projection resource, not geometry state. The small corner button shares the
window resize icon and supports pointer dragging and arrow keys. Minima govern
interactive resize; the tray edge is the outer limit. `data-resizable` and
`data-resizing` are private CSS markers alongside `data-moving`.


TrayPane layer increment (2026-10-26): confirmed `layer` replaces the earlier
proposed tray `z_index` field (no alias). Existing geometry rows require an
integer layer; newly created zero-position rows start at layer 0. CSS z-index
is only the projection, isolated by the tray's stacking context. Private
`tray-geometry.js` rectangle helpers `overlaps` and `contactFraction` compute
first contact for movement and resize without state. Bag update events supply
the previous layer for rejected changes, so no parallel accepted-state cache
is introduced. Layer subscription identity is a disposable runtime resource.


TrayPane selection increment (2026-10-26): use boolean `selected` in each
node_label-keyed Data row, alongside geometry and layer. Its default false is
initialized in the Bag when absent. The private `data-selected` DOM marker is
a projection for the thin theme-colored outline, never a second state store.
Reuse the existing focus-ring/brand color tokens. Selection changes do not
alter layer, background, content, or Source topology.


Tray layer menu (2026-10-26): `createTrayLayerControl` in
`tray-layer-control.js` creates renderer chrome stored as `labelbox.layerControl`
(button, popup, slider, output DOM references). Private CSS uses `tray-layer-*`
and `data-tray-block`. Reuse positionPopup, native Popover and the vertical
range styling already used by verticalSlider. No additional public parameter,
selection state, layer cache or application event wiring is introduced.


Tray transforms (2026-10-26): use the already agreed `rotation` and `scale`
geometry fields (defaults 0 and 1). Private `tray-geometry.js` helpers operate
on transformed rectangles, without state. `createTraySettings` replaces
createTrayLayerControl; `labelbox.traySettings` holds DOM resources, with
`tray-settings-*` CSS markers. The settings floating uses the existing
floatingPane/framePane components. Its UI parameters live in the owning
geometry row's `settings` Bag; neither Logic nor a parallel state store is used.


Tray rotation grip (2026-10-26): `labelbox.rotationHandle` is a DOM resource
alongside resizeHandle; private `tray-rotate`/`data-rotating` markers mirror
tray-resize/data-resizing. It edits the existing rotation field. The settings
resource adds zoomSlider, editing scale as a percentage; no new state store.


Tray layout lock (2026-10-26): `locked` is the boolean, bindable trayPane
parameter for disabling user layout editing, following existing state adjectives
(disabled/selected). It does not disable card contents or external Data projection.
Reuse existing data-movable/data-selected and hidden handles; no new CSS marker.
Save/restore in the trial uses Bag.deepcopy() and ordinary Data paths.


Tray compact controls (2026-10-26): retain createTraySettings as the owner of
header controls, now `controls.layer` and `controls.scale`, each with button,
popup, input and output DOM references. Private tray-settings-button/popup
styles; data-kind distinguishes the two controls. UI open state uses
settings.layerOpen/settings.scaleOpen in the existing row. No geometry aliases.


Tray snapping (2026-10-26): gridStep (pixels), gridVisible (boolean) and
rotationStep (degrees) follow camelCase component parameters, bound read-only to
Data like locked. They are tray settings, not reserved geometry row labels.
The trial binds them to tray_ui and snapshots this Bag alongside composed_layout.
Private --tray-grid-size/display properties project the grid decoration only.


Tray group movement (2026-10-26): reuse selected, left/top and data-moving.
The existing private drag resource holds members (DOM/Bag references and original
poses for cancellation); no persistent group identity or duplicate selection.


Tray rectangle selection (2026-10-26): reuse per-block selected in Data.
Private tray-marquee names the transient selection rectangle DOM resource;
its original selection snapshot belongs only to the active pointer gesture.


Tray implicit controls (2026-10-26): remove movable/resizable child parameters.
Private data-movable/data-resizable markers remain renderer projections only;
no author flags or aliases. Use existing framePane/top/center/menu composition.


Surface/header color pairs (owner, 2026-10-27): "ogni tema definisce sfondo e
testo per superficie e testata, senza inversione automatica". Keep the existing
surface pair --gramlot-surface/--gramlot-ink. Name the shared title-surface pair
--gramlot-header-background/--gramlot-header-color, following the existing
--gramlot-<role>-background/color convention. Card headers and window titlebars
consume it. Existing --gramlot-card-header-background/color remain explicit
card-local overrides, not theme aliases. Light/dark values are chosen separately;
no inverse-color derivation or automatic swapping is introduced.

Publication sender metadata (owner, 2026-10-27): "sì aggiungilo come metadato della
publish e aggiorna l'esempio così il controller può sapere il pageId della
finestra mittente". Extend the reserved _subscription_ context convention with
_subscription_metadata, beside _subscription_kwargs. Its pageId key preserves
the existing envelope spelling and identifies the validated sender, never the
destination. PageStore.publish and BindingRuntime.publish carry a keyword-only
metadata argument separately from payload. Local publications without metadata
provide an empty mapping. Each subscriber receives its own metadata mapping;
payload fields cannot replace this reserved context. No new wire field is needed.


Server-to-browser publication (owner 2026-10-27, approved proposal): page_id is
the Python spelling of existing pageId, a keyword-only destination on
PageStore.publish. _publish_to_page is its injected neutral-server callback;
GramlotServer.publish_to_page names that routing operation, while
connect_page_channel registers the adapter send callback by page identity.
_page_channels parallels the existing _page_stores registry and is cleared by
the same page lifecycle. No transport implementation enters core. Server outbound
messages reuse op=publish, pageId (recipient), topic and payload, without an id;
the browser delivers locally through the existing subscriptions service.


Reverse publication metadata (owner 2026-10-27): reuse metadata, pageId and the
reserved _subscription_metadata names already established for PageStore delivery.
SubscriptionsHandler.publish receives metadata as an internal third argument,
while ordinary Gramlot.publish retains its current two-argument API. Subscriber
callbacks receive metadata separately as a second argument; providers place it
in the reserved context. Each subscriber gets a fresh mapping. Local publication
without origin metadata supplies an empty mapping and does not inherit an outer
publication's metadata. No second publication service or window protocol.


Kajenn database names, 2026-10-28: owner confirms db(name)/async_db(name) on
Page and PageStore. These mirror Kajenn's public snake_case accessors and pass
name unchanged. The private _database_access reference binds the host service;
GramlotServer._invoke is the protected execution seam used by host adapters for
sync/async page code and store reactions. _StoreChannel owns the existing
Gramlot wire rules; native transport classes retain their host's names. No
backend-specific type or import enters the core.


Gallery selector naming, 2026-10-29 (constitution 11.101): DjangoSelect follows the established SQLAlchemySelect/AsqueelSelect provider class and register/select protocol. Native model classes State, Customer, Invoice, Product and InvoiceRow apply the existing Python class convention; their field names are the source's physical identifiers. _DjangoFileServer follows the existing server-subclass convention and supplies only Django's invocation policy. No browser proxy, JS marker, compatibility alias or universal model type is added.


State-name selector naming, 2026-10-29 (constitution 11.102): `state_name` reuses the complete Invoice customer's existing relation alias; `selected_state_name` follows the approved `selected_<field>` projection convention. Django registration's `annotations` uses Django's native annotation terminology and trusted expression mapping; relation paths remain server-side. No browser API or proxy is added.


Direct auxiliary selector naming, 2026-10-29 (constitution 11.103): `auxColumns`, response `columns` and `headers` retain legacy names. Compiled Asqueel result column names are authoritative (`@state.name` yields `_state_name`); `selected__state_name` follows `selected_<returned field>`. As corrected by constitution 11.104, Asqueel auxiliary paths are model-resolved per request; `columns` registration is not a prerequisite for them. Returned names remain compiler-owned. No relation-name conversion is implemented in Gramlot. Base page `selector_parameters` is ordinary Python example configuration supplied by its runner, not a framework API.


Selector presentation, 2026-10-29: `templateNull` follows the existing camelCase
component parameter names `template`, `emptyLabel` and `selectedCaption`. It is
literal replacement text for null record values, not a new pointer syntax.
`--gramlot-choice-popup-min-width`, `--gramlot-choice-item-padding` and
`--gramlot-choice-alternate-background` follow the existing theme token prefix
and choice scope. Owner requested generic, theme-based compact choices and a
clear null value in chat 01a1874b-9446-7910-98f3-2a793361c1d5, then authorized
review and incorporation here. Wider default presentation applies to database
HTML templates; ordinary choices retain field-width presentation.

Tray card removal — 2026-10-29: owner requests a removal cross in Gallery tray
and rotation, zoom, layer controls grouped on the left. Reuse the established
child parameter `closable` (default false), as for selected-container panels;
no alias or separate close state. The renderer remove action deletes the card
Source, and trayPane removes its keyed layout row. Layout lock hides the action.


Selector conditions — 2026-10-29: owner confirms condition, weakCondition and
required dbSelect single-candidate replacement, then clarifies “certe capabilities
sono asqueel only”. Retain these legacy spellings and condition_* binding names.
Reuse the legacy errors response text in the current selector envelope for an
ineligible identity; do not introduce a parallel result or global capability registry.
Owner requires the legacy behavior; the proposed second conditions registration
is withdrawn. Preserve direct widget declarations without introducing that API.


Form tranche — 2026-10-29: `node.formState` is a Source proxy under the existing
free, descriptive Source-proxy naming convention. It resolves the nearest existing
`formId` / `form=True` scope. `FormState` owns `registers` (a Bag), `status`,
`accept()` (local baseline acceptance, not persistence) and `restore()`.
The existing self-topic mechanism carries `formStatus`; applications may project
its summary to Data outside the record. `formDraft` is a field Source attachment.
No new form tag, storage adapter, Logic state or path syntax is introduced.


Frame grid composition — owner, 2026-10-28: confirms the proposed central grid,
composable top/bottom bars and access to the contained grid with “si : usando il
sistema slot bar nuovo”. Use frameGrid as the bounded Source-generating Builder
container (Python @container / JS containers), composing the existing framePane
and grid. This does not introduce a generic recipe engine or a second frame/menu
component. Frame.grid resolves the real center.grid Source node; top/bottom retain
the existing frame region accessors. Ordinary parent.grid(...) remains the grid
factory. storepath, structpath and rowMode retain the reviewed grid spelling.
Bars use menu(presentation="bar"), menuline and spacer with existing groups,
priority, overflow and frameTarget command routing. No slotBar alias is added.

Resident grid transport to the current baseline retains GridRows, GridStructure,
Grid and gridStyles, the optional grid collection, bagStruct capability and
structpath subtree binding. The gridStruct marker identifies one DataInstaller
payload, removed after installation just like current dataSetter nodes. Column and
colgroup declarations retain their reviewed schema; rowMode is values/attributes.
Grid theme tokens use --gramlot-grid-<role>; header pairs reference the current
--gramlot-header-background/color palette. Private --grid-columns-width and
--grid-scrollbar-width hold layout geometry only. No store or editing API is added.


Grid header interaction — owner, 2026-10-28: “le colonne devono essere draggabili
e resizabili andando a modificare il dato nella struct” authorizes header gestures
whose committed state is the Data struct. GridHeaderInteraction is an internal
responsibility-named collaborator, alongside GridRows/GridStructure; its module
is grid-header-interaction.js. GridStructure.columnNode and setColumnWidth use
the existing camelCase method convention and existing column/width vocabulary.
DOM data-field identifies the existing field, and column-resize is an internal
CSS class, not serialized Data or a new authoring parameter. Gesture snapshots
are temporary; committed width is the existing column width attribute.

GridStructure.moveColumn follows the same method convention; internal data-drop
and column-dragging markers project a transient drop hint, never persisted order.

Owner correction, 2026-10-28: groups split into visual runs when columns move;
“cerca di copiare il meccanismo legacy senza inventare” selects the legacy
mechanism. Preserve its Data vocabulary: view_0.rows_0 contains ordered cell
nodes; info.columnsets contains group definitions; cell.columnset references a
group and cell.width stores width. These are the single resident struct schema,
not aliases or multiple supported representations. Existing Source struct/column/
colgroup authoring is compiled into that Data shape; no Dojo view authoring API
is introduced. GridStructure groups are projected contiguous runs, not Data.

Grid presentation follows the owner's PoC reference and request for SVG/visual
quality using legacy CSS attribute names: columnset background/color and cell
white_space. Source colgroup passes background/color to the columnset definition;
column white_space is carried to its cell. No wrap alias is introduced.

Grid header visual roles (owner 2026-10-28: distinguish column headers from the
frame background with a neutral gray header appearance): header-border-color and
header-highlight follow --gramlot-grid-<role>. They separate header edge/relief
from row borders. Existing header-background/header-color own the neutral pair;
light-dark follows the established theme color-scheme mechanism. No Source or
Data parameter is introduced.

Row heading/resize increment — owner, 2026-10-28: requests header styling for
row numbers and dragging to increase row height. Reuse the PoC boolean rowHeaders and internal row-heading class. rowResize
and row-height-handle remain proposed names for the pending resize increment.
The row heading is generated presentation with ordinal numbering, not a column
field. --gramlot-grid-row-header-width follows the existing grid role convention.
Committed row-height ownership is being clarified with the owner; this record
does not approve a parallel widget-state map or a store attribute.


Row-height ownership clarification — owner, 2026-10-28: “la riga non puo essere
la stessa. se,mai mostra gli stessi dati”. Rows belong to their individual grid;
sharing the displayed Data does not share row presentation. This resolves the
pending ownership question above. Reuse PoC rowResize and row-height-handle,
including pointer drag, Escape/cancel, double-click reset and ArrowUp/Down/Home.
GridRowLayout and GridRowInteraction follow GridStructure/GridHeaderInteraction
class/file conventions. Source-owned gridRowLayout holds committed manual heights
by BagNode identity, cleared on store replacement and pruned on row removal.
The existing internal sourceContext supplies sourceNode to allow this explicit
Source attachment; no Logic state, business-row attribute or alternate Data
schema is introduced. DOM-only moves preserve the attachment; gestures own only
a temporary preview. The current table's intrinsic content height is the minimum.


Self row drag — owner, 2026-10-28: “prima vorrei il dra delle righe se si abilita
il self dra rows”. Reuse the legacy/PoC boolean selfDragRows, default false.
GridRows.moveRow follows GridStructure.moveColumn and calls the existing Bag.move;
no separate row-order array or cell-value write. GridRowInteraction owns transient
native drag state for the same grid only. Internal row-dragging/data-row-drop use
the existing column drag marker conventions. One row moves at a time: selection,
legacy function callbacks and counter fields are not introduced by this increment.


Bag collection ordering — owner, 2026-10-28: “ok procedi con il collection
store sulla Bag e collega sort multicolonna e selfDragRows della grid, usando
l'indice sui nodi come abbiamo detto”. This supersedes the physical move draft
above. BagCollectionStore follows existing class/file conventions; it lives in
stores/bag-collection-store.js. Legacy rowidx names the zero-based ordinal on
each row node; sortedBy on the containing Data node uses legacy field:a,field:d
criteria. These are store metadata, not record identity or formatted cell values.
BindingRuntime.collectionStore caches one resource per Bag identity and explicit
rowMode; the internal sourceContext.collectionStore supplies it to components.
The cache owns resource identity only: committed order and criteria stay in Data.
GridRows only projects store values; GridRowInteraction calls store.moveRow.
Store getRows/sort/moveRow/value/subscribe follow existing verb conventions.
GridHeaderInteraction delegates click (single criterion), Shift-click (multiple),
and Enter/Space to the store; data-sort-direction/data-sort-priority are derived
DOM markers, following the existing data-field/data-drop convention. Native drag
and resize remain separate gestures. No public Source store factory, remote
provider, selection or alternate ordering representation is introduced here.

BagCollectionStore.synchronize reconciles membership/value changes; receiveData
uses the existing BindingRuntime Data event path, without an additional Bag
subscription. getRows reads rowidx only. This preserves the owner's separation:
Data updates or an explicit request compute order; redraw only consumes it.


Grid hardening (2026-10-29, owner-approved review without new features):
BindingRuntime.isCollectionStoreUpdating follows existing predicate/method naming
and reports the cached store's active commit only. NodeBinding's private
storeRegistration identifies the grid subtree route deferred until completion;
it is not a new component capability or authoring parameter. HtmlElement.update
receives the existing DataChange to avoid rebuilding an unrelated Data struct.
No new public schema, transaction API, ordering representation or fallback.


Deferred grid invalidation — owner, 2026-10-29: “ogni grid funziona pull”,
“ogni grid viene avvisata di cambiamenti”, followed by the proposal to subscribe /
publish affected rows or a full redraw and “procedi alla revisione tenendo conto
di questi aspetti”. BagCollectionStore.subscribe/publish uses an internal
invalidation payload {full, rows}, with stable BagNode identities in rows and no
copied cell values. Grid coalesces notifications in one cancellable setTimeout,
reads current store data on delivery and reports its own render errors. Full
invalidation subsumes row invalidations; structure and store replacement invalidate
fully. Private pendingRows/pendingFull/refreshTimer are transient render work, not
application state. Existing GridRows.read accepts the affected node list for partial
projection. No generic SET/FIRE router-policy change, polling or new provider API.


Collection filtering and FrameGrid search — owner, 2026-10-29: “si procedi con
filtered nel collection store e collega il searchOn della framegrid, mantenendo
separati filtro e ordinamento e seguendo il legacy”, including the all/column
menu and type-dependent input syntax. Preserve legacy searchOn, searchBox,
filterColumn, currentFilterValue and filtered terminology. FrameGrid searchOn
accepts true (automatic menu), false (no search), or the legacy comma-separated
caption:field list / *dtype selection. SearchBox is the optional grid collection
component, mounted in a real top menu bar group. GridSearch is an internal
Source-owned connection between the grid's current store/column model and its
search control; it owns no record copies. The containing Data node's filter
attribute holds the committed {value, columns, dtype, locale, timeZone} search definition.
BagCollectionStore.applyFilter/isFiltered/filtered retain legacy verbs; filtered
is a derived list of logical rowidx values (null means no filter). getRows(false)
reads the full indexed order; its default reads the filtered order. Clearing a
filter never clears sortedBy. These names introduce no remote query/provider,
filterset manager, aliases or changes to tree searchText.

The internal sourceContext.frameRecipient callback reuses the core menu-command
frameRecipient/commandFrame helpers. Optional collection bundles request this
Source relationship from core instead of bundling a second Builder class identity.
sourceContext.locale/timeZone carry the existing page formatting context; no new
public locale override or component reference syntax is introduced.


Independent collection views — owner, 2026-10-29: “ogni grid deve avere
ordinamento e filtered propri condividendo gli stessi dati. procedi e metti in
gallery un esempio con due grid ordinate e filtrate diversamente”. This explicitly
supersedes the shared rowidx/sortedBy/filter ownership above. BagCollectionStore
owns resident Bag access and change publication only. BagCollectionView follows
the existing class/file convention; gridCollectionView attaches one view to its
grid Source node. Its private node-to-index map, sortedBy and filter are Source
instance state, not attributes on business nodes or copied records. filtered is
derived from this view's indices. BindingRuntime.collectionView and the matching
sourceContext callback supply this resource from the shared collectionStore.
View connect/disconnect owns the parent subscription; binding a replacement Bag
retains the widget's accepted criteria while rebuilding its identity index.
Grid sortedBy (text) and filter (mapping or null) are read-bound declarative
requests, applied when their input changes; interactive current criteria belong
to the view. Filter locale/timeZone default to the existing page context. No
write-back, alternate state path, remote provider or alias is introduced.
Reusable chat implementation — owner 2026-10-29: “ok procedi con la chat base
con echo e un esempio di risposta con Source interattivo”. The confirmed layout,
process_message(self, text), string/SourceBag result and per-message datapath
are recorded in GE-040 §§025–045. ChatPane is a Python Source composition class
(named like FramePage), with frame and composer references to real framePane
nodes. ChatPageStore follows existing PageStore naming and supplies the echo
hook. The optional chat collection exports ChatMessages/chatMessages/
gramlot-chat-messages under existing component conventions; it replaces no
example-owned chat-trial API. Shared browser functions chatRender, chatSend,
chatCompleted and chatReset follow named Logic conventions and are delegated
by Page Logic methods with those same names. chat_id/request_id are Python
publication parameters; chat_send/chat_reset/chat_completed use the existing
publication channel. Per-chat conversation Data is bound to chats.<chat_id>;
messageData.<message label> is ordinary client Data for interactive fragments.
No provider, transport, generic Source mounting API or dependency workaround
is introduced. Collection availability and Page controllers stay application-owned.


Chat message appearance — owner 2026-10-29 requested removing visible Assistant/You
headings and distinguishing speakers with subtle gray-blue and gray backgrounds.
The existing --gramlot-chat-bubble token remains the user background;
--gramlot-chat-assistant-background follows the existing --gramlot-chat-* theme
namespace for assistant replies. Author metadata remains available through the
message article accessible name. No message schema or provider behavior changes.


Chat binder correction — owner 2026-10-29: “la chiamata dovrebbe essere che io
metto la domanda in un punto e la sync la manda al server”, then “ok procedi”.
This supersedes the unreleased chat publication protocol above. Conversation Data
contains request (Bag: id, action=send/reset, text), response (Bag: id, submitted,
accepted, error), feedback (string), messages and ready. chat_request is the Python
dataController reacting to request; chatCompleted observes response. Existing
chatSend/chatReset write one request Bag; no chat topic is published. feedback(text)
is the server hook helper writing the current request's feedback field, scoped by
a ContextVar during process_message. chatFeedback is a Source node label for the
bound status row outside the scrolling messages. Transport worker scheduling and
outgoing delivery belong to gramlot-py-server; no new wire operation is introduced.


AI chat application composition — owner 2026-10-29 requested migrating the prior
AI/image chat to the shared component, then “ok procedi”. Existing ChatPane,
ChatPageStore and chatRender/chatSend/chatCompleted/chatReset names are reused.
Application settings/configuration/notice/turns Data retain their prior purpose;
providerContext follows camelCase Data labels and names server-only completed
text turns sent to the provider. Source image replies are presentation; neither
providerContext nor provider selectors introduce a core proxy or marker. All
provider behavior stays in gramlot-examples PageStore/application modules.


Chat composer refinement — owner 2026-10-29 requests visible processing status,
compact top/bottom regions, a rounder input and an icon send in the bottom toolbar.
This supersedes placing send in composer center. ChatPane.toolbar exposes the
ordinary Source container for application controls before the built-in send;
ChatPane.editor and sendButton expose the existing controls using established
camelCase reference naming. gramlot-chat-status/editor/toolbar/send are scoped
presentation classes. Pending status projects existing pending and feedback Data,
with an immediate waiting label; no timer-driven simulated processing is added.

The composer .status field is derived presentation Data from pending/feedback
using dataFormula; message text uses the ordinary pointer to .status.


Chat attachments and content sizing — owner 2026-10-29 requests a growing input,
compact toolbar and + for files/images, and confirms “Anche PDF” to draft Data
attachments, preview/removal and server reading. ChatPane keeps its Source frames;
chatResize sizes the editor/composer in shared core behavior. chatPickAttachments,
chatRenderAttachments and chatRemoveAttachment follow existing Logic delegation.
Draft attachments is a Bag keyed a_<randomId>. Each value holds ref, name, mediaType and size, plus url for images. The request snapshots those references. The registered operation is chat_files.receive. The page and owner authorize reads at /gramlot/attachment/{pageId}/{ref}. Adapters open the file with GramlotServer.openChatAttachment (Python open_chat_attachment). The underlying binary channel and X-Gramlot-Upload-Offset are defined in GC-230. The 2026-11-29 confirmed protocol supersedes inline base64 and the original byte ceilings. The chat accepts up to five files.
composerHeight and picking are ordinary presentation Data. data-chat-composer,
data-chat-top and data-chat-toolbar are internal geometry markers for the shared
ResizeObserver, not application DOM behavior or business state.


Chat composer Enter key — owner decision 2026-11-06: Enter sends, Shift+Enter inserts
a new line. chatDraftKey is the composer's keydown Logic method, delegated to core
like the other chat* methods. Its name follows the existing keydown handler
attributeDraftKey (VisualEditorLogic): the Data name of the edited value (`draft`)
followed by `Key`, prefixed with the chat family name.


Chat model selector — owner decision 2026-12-01 (#167): “ok procedi”. `models` is
the ChatPane argument that maps model values to captions. `.model` is the
browser-local Data name of the choice, as `.draft` is for the text. The request
Bag field is `model`. Python reads it with the `request_model` property, after the
existing `request_attachments`; the JavaScript hook context gets `model` beside
`attachments`. `modelSelector` names the select Source reference, after the
existing camelCase `attachmentButton` and `sendButton`.


Grouplet collection — owner implementation instruction, 2026-10-28: use the
existing family convention (`inputs`, `layout`, `tree`) for `grouplets`, exported
from components/grouplets.js and prepared as gramlot.collections.grouplets.
`Grouplet`, authoring `grouplet` and DOM `gramlot-grouplet` follow the existing
PascalCase definition / shared widget spelling / prefixed custom-element rules.
`remote`, `remote_*` and `datapath` retain the existing Source names and contracts;
no resource-name alias, loader proxy or alternate RPC marker is introduced.


Grouplet card increment — owner confirmation, 2026-10-28: GroupletCard,
`groupletCard` (both authoring languages) and `gramlot-grouplet-card` follow the
Grouplet and compound-widget conventions. Reuse title, collapsible and collapsed
from existing window parameters; chromeSide and checkbox retain the legacy card
names. chromeSide admits top/left/right; checkbox is an optional boolean state,
with null meaning no checkbox, and collapsed is boolean. Interactive states use
ordinary writable ^ pointers. No titleField/titleTemplate alias, legacy 'closed'
coercion or implicit workspace is added. Header/control/body DOM references are
projection resources; state stays in Data through the existing sourceContext
writeParameter. Private card-header/card-title/card-collapse/card-check styles
follow the current component role-class convention. Shared header/surface theme
tokens style the card. No separate menu/form/resource engine is introduced.


GroupletCard checkbox label — owner, 2026-10-28: the explicitly requested
`checkboxLabel` follows the camelCase component-parameter convention and extends
existing checkbox with its visible text. Both authoring languages use this exact
metadata spelling. It is a read-bound, translatable text parameter, default empty.
Private checkLabel/checkCaption DOM references and card-check-label/caption CSS
classes follow the existing card-check role convention. A native label owns the
input and caption; no new event, state or proxy is added.


Grouplet card actions — owner confirmation, 2026-10-28: “Confermo questo
contratto”. Reuse menu/menuline Source authoring and legacy delitem as a nullable
boolean read-bound parameter: omitted/null hides the built-in Clear entry, false
disables it, true enables it. The direct popup menu belongs to the card header;
body menus retain their ordinary ownership. No editmenu alias is introduced.
Internal GroupletCardActions in view/grouplet-card.js owns confirmed scoped
clearing through the actual NodeBinding. attach/detach/clear follow existing view
binding method names. cardActions connects this binding to presentation.
The component uses actionsButton, clearItem, actionsMenu, refreshMenu and
openMenu for its header controls, and card-actions/card-menu as internal CSS/slot
names. Built-in Clear is a framework-owned MenuLine presentation alongside the
authored menu entries; it does not introduce application state or a second menu
engine. The existing AskDialog and writeParameter own confirmation and writes.


Grouplet card inline guide — owner, 2026-10-28: “Primo incremento: guida nella
card”. Reuse legacy doc as the text parameter for this confirmed Markdown-only
contract, with ordinary read binding and default empty text. It is not a document
address or a file: loader. No doc_kw or card-specific template engine is added;
contextual text is computed through ordinary Data/formulas. Internal docButton,
docPopup, docTitle, docBody, docClose, openDoc, closeDoc and refreshDoc follow
the existing component property/method conventions; card-doc* names are internal
CSS roles. Reuse markdownRenderer and positionPopup. Presentation/focus/event
resources belong to the component; document content belongs to authored Source
or Data, without a private document store.


Resident Grid viewport — owner 2026-10-29, GC-000 resident-grid-window-20261029:
extend the existing GridRowLayout (grid-row-layout.js) responsibility with
per-node measured heights, ordered pixel offsets, indexAt and window methods.
These are internal geometry methods, not a store/provider or public authoring
API. Grid's private visibleNodes retains only identities for the current view;
windowStart/windowEnd and topSpace/bottomSpace describe its DOM window. Existing
GridRows.read(columns, nodes) formats the requested slice. No alternate data
representation, business-node metadata or new component parameter is introduced.


Grid row-number gutter correction — 2026-10-29: reuse GridRowLayout for local
headerWidth/setHeaderWidth geometry, alongside local manual row heights. The
existing GridHeaderInteraction owns the same pointer/keyboard preview lifecycle
for data columns and the generated gutter. Private row-number-measure and
--grid-row-header-{width,min-width} are DOM geometry, not struct fields or store
metadata. The existing public theme token remains the preferred default width;
the measured ordinal establishes the minimum needed to avoid truncation.


Selection-transfer experiment (2026-10-29 owner request for separate JSON/JSONL
pages and timings): selectionTrial is the experimental component authoring name,
gramlot-selection-trial its custom-element code, selection_trial its collection
and Python module spelling. SelectionTrialRows is the experimental Python result
carrier; server preparation/framing functions use snake_case. Existing searchBox
adds optional numeric output searchTime, following camelCase binding parameters.
These names are scoped to the local experiment; no public streaming RPC API is
accepted. Measurement keys use *_ms consistently in Python, browser transport and Data Bags.

The experiment imports toTytx/fromTytx/fromTytxIter from the shared runtime,
re-exporting their exact upstream names beside createDecimal. This retains the
single TYTX type registry that owns Bag hydration; no copied codec or private
registry registration is introduced in the experimental collection.


Historical record — WebSocket block experiment, 2026-10-29: the owner withdrew
this experiment ("scarterei quest asoluzione", "lasciamo star enon da vantaggi").
selectionBlocks and its private framing/acknowledgement implementation were removed.
The follow-up compares ordinary complete WebSocket RPC with HTTP, using existing
dataRpc and its callbacks; no new component, transport or public naming is needed.


Cached-selection experiment — 2026-10-29: owner requests Asqueel-only cachedFetch,
small browser windows, server sort/search and timings, with configurable threshold
1,000 and maximum 500,000. Grid windowInfo is the explicit server-window descriptor Bag
(start, total, revision, sortedBy); viewport and sortRequest are write bindings,
following existing camelCase component parameters. GridRowLayout.setWindow owns
bounded window geometry. The experimental windowSelection component coordinates
selection_request publications and DataBinder replies, without SQL knowledge.
These names extend existing geometry/binding conventions; the experiment does not
add silent Bag metadata, a second renderer or a public database-aware Grid API.

JSONL adoption — owner, 2026-10-30: selectionTrial/loadSelectionTrial remain the
existing local selection-loading names; the wire parameter is removed with the
JSON branch rather than retained as a one-choice selector or compatibility alias.
load_trial_rows is shared by the JSONL lesson and floating invoice grid.
encode_ms exposes the existing server receipt field, replacing server_bag_ms;
no complete server Bag is built in this path. General RPC names are unchanged.

Release packaging — 2026-10-30: the approved complete release packages the existing
selection_trial collection at gramlot.collections.selection_trial and
@gramlot/gramlot/components/selection_trial. No new authoring alias is added;
selectionTrial and windowSelection retain their experimental names and scope.


<a id="gc-225-shared-dompurify"></a>

## Shared DOMPurify factory — 2026-10-30

Owner: “Sì, procedi prima con DOMPurify condiviso nel runtime, mantenendo separate
le configurazioni dei componenti. Aggiungi i test e verifica anche il serverless
aperto da file, poi passiamo a Markdown.”

Following §040's library re-export convention, the runtime exports DOMPurify's
factory as `createDOMPurify`, the existing name at every component call site.
Consumers import it from `@gramlot/gramlot`; this is the same factory, without
a wrapper or shared mutable sanitizer instance. Each consumer still creates its
own window-bound sanitizer and owns its configuration, hooks and cleanup. The
serverless shared-runtime bridge exposes the same export. Markdown is unchanged.


<a id="gc-225-shared-markdown"></a>
## Shared Markdown loader — 2026-10-30

Owner approval: “ok allora puoi procedere ?”, confirming one lazy markdown-it
module for editors, grouplets and gallery prose, including the file-origin
export. `loadMarkdown` follows the existing `load` verb for optional engines;
it returns the module of the package subpath `@gramlot/gramlot/markdown`.
That subpath re-exports the upstream constructor without a parser wrapper.
`gramlot-markdown.js` is the packaged runtime asset; hosts map the subpath to
`markdownUrl`, a sibling of `runtimeUrl`. Parser configuration, sanitization and
rendering policy stay with consumers. The exporter substitutes the loader with
an embedded blob module, retaining a single module instance per window.


<a id="gc-225-grid-consultation-polish-20261101"></a>
### Grid consultation polish internals — 2026-11-01

Owner's bounded polish authorization is recorded in GC-375 §140. Existing
camelCase/private-field conventions give intlFormatter, intlFormatters and
#loadingStatus; existing component CSS kebab-case gives body-frame and
loading-status. These are implementation details, not new Source parameters,
commands, metadata, proxies or exported APIs. aria-busy and role=status use
standard accessibility names; existing windowInfo/viewport remain unchanged.


<a id="gc-225-grid-jsonl-loading-20261101"></a>
### JSONL loading binding — 2026-11-01

Owner authorization: GC-000 initial JSONL Grid loading feedback, GC-375 §150.
loading follows the existing lower-camel-case component parameter convention.
It is a boolean, default false: write binding on selectionTrial, read binding on
grid. It denotes pending work, independently of status presentation text.
No pending alias, timing parameter or imperative component lookup is added.


<a id="gc-225-shared-editing-20261101"></a>
### Shared local editing — 2026-11-01

The confirmed common session uses internal EditingSession (PascalCase class),
retaining the existing Source formState accessor and accept/restore local API.
load(Bag) names the common explicit local snapshot-loading operation; it performs
no I/O. editCollection is the Source hook selecting the owning local session.
GridCellEditor is the grid UI collaborator, not a second editing-state owner.
The existing legacy column edit boolean/dictionary is the authoring declaration;
tag selects an existing input component and validation options use validate_* .
Grid runtime editor Source children use the existing slot mechanism. Field keys
derive from absolute Data pointers, including attribute selectors, never visible
row positions. Internal retainField/releaseField distinguish a grid field from
the temporary control editing it. No persistence API or alias is introduced.


<a id="gc-225-session-validation-20261101"></a>
### Session-owned validation — 2026-11-01

Under the owner's explicit correction in GC-000 session-validation-20261101,
internal ValidationRun names the shared execution resource (epoch, abort and
timeout) used by EditingSession and standalone fields. Session validation records
are keyed by real Source nodes, independently of mounted adapters. The existing
NodeBinding carries editingSession for semantic dependency invalidation; no new
public parameter or proxy is added. GridCellEditor retains its actual field Source
declaration while pending/error/draft state exists, unmounts through renderer.unmountView
and remounts through renderer.mountView. No hidden DOM controls or synthetic Source
context is retained. Internal validateField/refreshField/cancelValidation follow
the existing camelCase lifecycle names.

Internal renderer mountView/unmountView distinguish view lifetime from semantic removal;
Source updates to an unmounted branch keep its view unmounted. The existing
remove/insert remain the Source-event lifecycle. validationValueCheck returns a
pure typed-value policy, so accepted normalization has the same checks with and
without a mounted input. Validation services reside in binding/validation-context,
independently of the control adapter.

validationExecutor exposes the existing pure rule evaluator from FieldState to
the session; core does not import the input collection. validationSelection
captures selection evidence independently of the mounted choice view.

The existing upstream sourceTarget function is re-exported unchanged by the core
entry point. Prepared grid collections import it from @gramlot/gramlot, preserving
the runtime's fluent-handle identity instead of bundling a second WeakMap owner.
This is an identity boundary, not a compatibility fallback or a dependency edit.


<a id="gc-225-cell-editor-density-20261101"></a>
### Cell editor density — 2026-11-01

Owner: “non mi piace :troppo invasivo, troppo grosso”, with the oversized grid
input screenshot. Scope: fit the existing input to its cell and use a thin inset
focus indicator. Shared field CSS tokens follow existing --gramlot-field-* names:
block-size, radius, focus-outline, focus-offset and resize. Defaults preserve
standalone fields; Grid consumes them only inside its editor slot, reusing grid
padding, typography and theme palette. --grid-editor-height is private measured
geometry, not application state. No editing or validation contract changes.


<a id="gc-225-editing-reports-20261101"></a>
### Shared editing reports — 2026-11-01

Under GC-000 editing-reports-20261101, editingStatus (gramlot-editing-status,
EditingStatus) is a presentation in the inputs collection, following existing
component authoring/tag/class conventions. It reads the nearest Source formState.
EditingSession.errorEntries and changeEntries are read-only projections of the
existing Bags. registerNavigator/focusField connect field paths to mounted
presentations without owning values, drafts or validation. A navigator's disposer
belongs to the presentation lifecycle. No history alias or duplicate change Bag
is introduced; “Changes” names the PoC's outstanding-change summary accurately.
Tree checkbox naming — owner, 2026-10-30: legacy-first checkbox work retains legacy `checked`, `onChecked`, `checkChildren`, `eagerCheck`, `checkedPaths`, `checkedPaths_joiner` and node attribute `checked`. Owner explicitly confirms `checkedPaths` uses the existing two-way Gramlot binding, e.g. `^.checked` (GC-197 §105). Names carry no additional approved compatibility aliases.

Tree checkbox rendering uses `checkbox` for the native input and its CSS part, following the existing HTML control and tree CSS-part vocabulary; `aria-checked` uses the standard treeitem state. The private check helpers follow the legacy checked-state terms above.

**Tree store naming — 2026-11-01.** Owner: “ok, procedi con lo store generico e l’albero delle relazioni Asqueel/Kajenn”. `TreeStore` names the generic hierarchy owner, following the existing tree and store vocabulary; `TreeStoreResolver` names its lazy Bag resolver, following `DirectoryResolver`. Python module spelling is `tree_store`, with JavaScript module `tree-store`. These names carry no Asqueel or host dependency.

The Python Source composition `tree_store` and its `TreeStoreLogic` follow the existing `file_system_tree`/`FileSystemLogic` pattern.

The Kajenn/Asqueel integration uses the existing `relation_tree` endpoint and Python composition name, and `AsqueelRelations` for the opt-in page mixin.

**Tree loop confirmation — 2026-11-01.** Owner proposes “asqueel potrtebbe solo mettere il resolver che genera anello con un attibuto 'loop'” and confirms “ok” to Asqueel marking the node and the tree asking before expansion. `loop` is the boolean Bag-node attribute; it is not an Asqueel-specific tree API. The internal Source-context `ask` collaborator follows the existing `ask` dialog vocabulary and has the rendered Source node's lifetime. No new proxy is introduced.

**Relation-tree adapter enrichment — 2026-11-01.** Owner asks to add groups, virtual fields and explorer metadata in the adapter (“no. er ora fallo nel nostro adapter”). Apply the PoC relation-tree Bag-node names `caption`, `fullcaption`, `fieldpath`, `node_kind`, `column_kind`, `relation_direction`, `root_table_caption` and `dtype`; these describe the existing Asqueel model, not new resolver inputs or alternate paths. Domain-specific direction and type mapping remain in the adapter; no new generic tree proxy is implied. See constitution amendment 11.105.

**Tree badges — 2026-11-01.** Owner confirms “Sì, usa badge e badge_color e procedi anche con preferiti e ispettore degli attributi”. Generic tree Bag nodes use `badge` and `badge_color`, matching tab metadata. Badge content is text or number, before the caption as in the PoC; null/empty hides it and zero is visible. Asqueel maps its own type/direction metadata to these generic attributes.

**Tree row-action trial — 2026-11-01.** The owner's earlier “proviamola” and “si per ora si” accept the GC-197 §055 Source `rowActions(position='start'|'end')` trial with one shared action bar and row `item`, `path`, `event` context; the owner now asks to proceed with favorites and attribute inspection. The existing authoring name `rowActions` maps to `RowActions` / `gramlot-row-actions` using standard component conventions. Internal `setRowContext` and `getRowContext` follow the existing component-context convention; the context is not a new Data/Source proxy. This is a trial, not finalized public API.

The generic tree-store Logic methods `treeInspect` and `treeInspectClose` follow the existing `treeStoreMount` action naming and use the existing Source dialog and NodeBinding lifetime. Each inspector Source node owns its `treeInspectClose` lifecycle callback; Logic holds no inspector state and `tree_inspect_` identifies temporary Source dialogs, following the existing `ask_` convention; neither is a Data or DOM proxy.

**Relation-tree favorites — 2026-11-01.** Owner chooses “Nel browser, come nel PoC”. The existing PoC browser-storage key `gramlot.relationTree.favorites.v1:<table>` is reused, with the saved `fieldpath`, `path`, `caption`, `attrs` record. The Logic names `treeFavoritesMount`, `treeFavoriteToggle`, `treeFavoriteSelect` follow `treeStoreMount` / `treeInspect`; `setTreeFavorites` sets the corresponding Data Bag and `favoriteKey` is an opaque storage key. Data names `favorites`, `favoritesEmpty`, `favoriteSelection`, and node metadata `favoriteEntry` / `originalPath` describe the existing PoC functions; favorites use a Bag and ordinary Source/Data bindings, not a second application state system.

**Per-row action presentation — 2026-11-01.** Owner confirms “Sì, estendi le azioni di riga” so the favorite heart appears only on fields and indicates saved state. The existing `rowActions` trial gains an `actionState` named Logic callback and a reactive `state` argument; a button's `rowAction` identifies its action. The callback receives `item`, `path`, `action` and `state` and returns `hidden`, `icon` and `title` presentation. `treeFavoriteActionState` follows `treeFavoriteToggle`; `setActionPresentation` follows component projection naming. No row Data proxy or Asqueel-specific rule is added to the tree.

**Lazy selection — 2026-11-01.** Owner: “Sì, procedi con il caricamento automatico dei rami quando seleziono un preferito, mantenendo la conferma in caso di anello.” The existing `selectedPath` opens and resolves missing ancestors for the requested path; the private `#loadSelection` follows the existing `#revealSelection` naming. It reuses the existing `loop` confirmation, resolver and selection lifetime; no new authoring attribute or Data proxy is introduced.

The component method `retrySelection` follows the existing selection terminology and repeats its current `selectedPath`; the favorite action clears its transient `favoriteSelection` after invocation so selecting the same favorite again can retry after cancellation. No new Source or Data proxy is introduced.

**Tree search and loops — 2026-11-01.** Owner: “Fermarsi sull’anello (consigliato)”. Search does not traverse or resolve nodes marked `loop`; explicit branch opening and selected-path traversal retain loop confirmation.

The private `#requestCheck` follows `#check` and mediates the existing loop confirmation before a checkbox action resolves a marked node. A canceled bound `checkedPaths` update restores its previous value.

**Lazy checkbox propagation — 2026-11-01.** Owner: “procedi anche con la propagazione delle checkbox ai discendenti non ancora caricati, mantenendo la conferma sugli anelli”. The existing Bag-node `checked` remains the checkbox state, including on an unresolved branch. Private `#checkedBags` tracks only which resolved Bag identity has already been processed; `#applyChecked`, `#syncChecked` and `#publishChecked` follow the existing check helpers. This is lifecycle bookkeeping, not an alternate checkbox state or a new Bag-node attribute.

Owner confirms “Sì, usa il percorso del ramo (consigliato)”: `checkedPaths` represents a checked unresolved branch by its own path until it is loaded, then replaces that path with the checked descendants' paths.
Private `#pendingCheckedPath` identifies an existing bound path whose ancestors remain unresolved or await confirmation, so unrelated loads do not discard it.
Private `#sameCheckedPaths` compares the existing checked paths as a set when asynchronous confirmation completes, so harmless ordering changes are not mistaken for a new selection.
Private `#checkedNodes` tracks processed node identities, allowing later inserted descendants to inherit without reapplying a state to existing nodes.

**Loop prompts and provisional captions — 2026-11-01.** Owner: “togli ask perche mi pare che lo faccia troppo spesso e togli !! come filtro provvisorio fino a quando non esaminiamo localizzazione”. Supersede the previous loop-confirmation decisions for expansion, selection and checkbox actions: these open or resolve without an ask. Preserve the `loop` metadata and the owner's separate decision that search stops at loops. The Asqueel adapter's private `_display_caption` removes only an initial `!!` from displayed captions pending localization design; underlying model attributes remain unchanged.

**Favorites inside the tree — 2026-11-01.** Owner: “hai messo i favoriti separato e non insiem all albero ... fai come quello del poc”. The tree's `favorites` Bag parameter and `favoritesLabel` follow the existing `favorites` Data name and label parameters; they render one expandable favorites group in the same tree, before the model rows. Private `#favoritesOpen`, `#favoriteRows`, `#buildFavorites` and `#selectFavorite` follow existing tree selection naming. Favorite entries retain `favoriteEntry` and `originalPath`; no second tree or duplicated selection Data is introduced.

**Owner direction 2026-11-01:** “togli tutto il pattern di localizzazione” and requests the PoC choice between label and `name_long`. The PoC calls this option `Internal names`: it shows the node label for model fields and the `fieldpath` for favorites; normal mode shows captions. Expose the reactive tree parameter `internalNames`, use a Source checkbox bound to `.internalNames`, and remove the leading `!!` plus optional `[language]` marker only from displayed captions, including restored favorites. Preserve raw model metadata. This supersedes the earlier temporary `!!`-only display filter.
Uploader client declaration — owner, 2026-10-30: `uploader` with `operation`, `storepath`, `accept`, `multiple`, `autoUpload` and `onComplete` was confirmed in Codex chat Inventaria gli uploader legacy di Genropy. `Uploader` and `gramlot-uploader` follow component naming conventions. The subsequent server and protocol decisions are recorded below.

Uploader server declaration — owner, 2026-10-31: `@upload(auth=...)`, `UploadTarget` with `max_bytes`, `write`, `finish`, `abort` and `status`, and the dedicated binary-channel addition to GC-230 are confirmed. First adapter ASGI/Uvicorn; other transports follow.


Uploader implementation names — owner requests first complete version,
2026-10-31: collection `uploads`, component `uploader` / `Uploader` /
`gramlot-uploader`, bootstrap `uploadUrl`, capability `upload`, GC-230 control
contentType `upload` and control operations `prepare`, `status`, `cancel`.
The HTTP binary resource and headers are recorded in GC-230. `_Transfer` and
`_UploadRegistry` are internal implementation classes, not application proxies.


Uploader selection — 2026-11-01: the per-file selection parameter is `selectedPath`, matching the existing Tree two-way selection convention; its value is the selected queue row label relative to `storepath`, or null. The application declares the form fields and binds them to the selected row metadata through the existing reactive datapath mechanism. Owner confirmed the form direction (“Sì, va bene. Procedi così e poi continua con le altre funzionalità mancanti.”).


Per-request application identity — owner 2026-11-01: the host-supplied identity is exposed to a fresh Page as `request_identity` in Python and `requestIdentity` in JavaScript, following the established mechanical snake_case/camelCase rule and the GC-230 term identity. A Uvicorn `identity_provider` is the host-configured provider of that identity. No client metadata is trusted as identity. A PageStore gives the identity of its WebSocket with the same names, `request_identity`/`requestIdentity`, and the application with the same name as the Page, `application` (gramlot#249).


Deferred attachment queue — 2026-11-01: `manualUpload` is the Boolean counterpart of the existing `autoUpload`, using the established camelCase parameter convention. `manualUpload=False` hides and disables manual start while retaining file selection, allowing the owner-confirmed queue-before-record-save behavior. Once the application sets `autoUpload=True`, queued items start.


Editable image component — 2026-11-01: `imageUploader` / `ImageUploader` / `gramlot-image-uploader` follows the established component naming and the `uploader` vocabulary. `value`, `operation`, `storepath`, `disabled`, `onComplete`, `cropWidth`, `cropHeight`, `outputWidth` and `outputHeight` follow existing parameter conventions.


Uploader shared context — 2026-11-01: `contextPath` follows existing `storepath`/`selectedPath` datapath vocabulary for the optional application-provided context Bag; `context` names its mapping in upload preparation metadata. `fields` remains the per-file metadata mapping.

Uploader drop zone — 2026-11-30, issue #117: `caption` replaces the lead line and `maxBytes` declares the per-file client size hint and limit in bytes, using the existing upload target name. Both accept read bindings. Server limits remain authoritative.


Image camera acquisition — 2026-11-01: the image uploader reuses `gramlot.device.camera?capture`, the existing camera capability, photo `url` and status/error names; no second provider API or camera parameter is introduced. The visible action is “Take photo”.


Reusable attachment manager — 2026-11-01: `attachmentManager` / `AttachmentManager` / `gramlot-attachment-manager` follows the existing component conventions and attachment vocabulary. `operation`, `storepath`, `contextPath`, `ready`, `listMethod`, `readMethod`, `removeMethod`, `accept` and `disabled` use the established operation/datapath and method naming vocabulary.

`selectedPath` on `attachmentManager` forwards the existing queue selection binding, allowing the application to compose its file metadata form without a second metadata store.


Browser camera provider — 2026-11-01: `BrowserCameraProvider` follows the existing `DeviceProvider` / `CapacitorDeviceProvider` naming and implements the existing camera capability methods `takePhoto` and `choosePhoto` with the `DevicePhoto` result. Its explicit attachment uses the existing `gramlot.dvc.attach` API; no second camera command is introduced.


Browser screen image — 2026-11-01: the image uploader’s visible action is “Capture screen”. Internal `captureScreen` and `captureVideoFrame` follow the existing camelCase capture vocabulary; no new public device capability, proxy or authoring parameter is introduced.


**Uploader consolidation — 2026-11-01.** Internal Source-owned `attachmentState` and `imageCropState` follow `formState` and `ideContext`: component state belongs to its Source node, never Logic. The attachment Bag holds `items`, `selected`, `preview`, `message` and the current `contextKey`. The image Bag holds `initial` and `transform` framing values. These are internal ownership names, not new public bindings or alternate upload stores. Native files, decoded images, requests and object URLs remain browser resources.
Superseded on 2026-11-08 (plan symbolic-references p7): `attachmentState` and `imageCropState` are removed. The same values live in Data at the node's `workspaceDatapath` (`_gramlot.workspace.<name>`): `contextKey`, `selected`, `items`, `preview`, `message` for attachmentManager; `initial`, `transform` for imageUploader. `ImageCropSession` and `ImageCropDialog` take `data` (the Data root) and `path` instead of a state Bag, as `UploadEngine`.

<a id="gc-225-visual-editor-consolidation"></a>
## Visual Editor names — consolidated 2026-11-01

Authority: GC-000 visual-editor-consolidation and the original Visual Editor chat
01a18910-bc12-7bd0-a921-3e26ce63c53c. These are existing approved names imported
with the component, not alternate spellings.

- `VisualEditor` is a Source composition; `VisualEditorLogic` is delegated Logic.
  `SourceImport` is an UploadTarget; `SourcePicker` selects rendered descendants.
- `editor_id` / `editorId`, `data_root` / `dataRoot` and `code_document` /
  `codeDocument` follow the existing Python/JS argument convention.
  `visualEditorId` identifies the owning Source ancestor; pane, frame, toolbar,
  rail and design expose composition nodes.
- `__editor` is reserved Data for the root-page editor. `tree.excludeRoot` excludes
  one root label from inspection/search; it is not authorization. `*S` and `*D`
  trees observe Source/Data, without duplicating their model.
- `PageCodeDocument` carries key, path, language, content, revision and writable.
  Python uses `editor_document`, `editor_document_save`, `editor_document_preview`;
  Node/Bun use `VisualEditorDocuments` with document/save/preview and the same
  save/preview endpoint names. `editorPython` is not introduced: the Python
  staging argument is `editor_python`, Node's option is `editorJavaScript`.
- `openCode`, `codeSave`, `codePreview` and `codeLoadPreview` operate on the draft;
  they do not write implicitly. `detachRegion` / `reattachRegion` extend the
  existing detachPanel/reattachPanel presentation convention.
- `gramlot.utl.inout.copyText(text)` returns the native Clipboard Promise.
  `gramlot-source-selected` marks a SourcePicker presentation. `visual-editor-*`
  classes scope editor styling; canonical appearance/palette definitions are reused.

- More attributes (owner request in the same Visual Editor chat, 2026-11-01)
  reuses inspector `editor-values.js` names in core. Private Logic methods
  `attributeFields`, `addAttribute`, `changeAttribute`, `removeAttribute`,
  `editAttribute` and `writeAttribute` follow existing camelCase editor actions.
  `MoreAttributes` follows the instance-prefixed `EditorFields` marker convention;
  `attributeRows` and `attributeDraft` are Data Bag state under `properties`.
  `visual-editor-attribute-*` follows the editor CSS scope. No public constructor
  argument, proxy or alternate serialization is introduced.
  Owner follow-up (2026-11-02): “facciamo cosi sia gli attributo di stile
  che i more attributes” authorizes the same two-column inspector-style table
  with a plus command and free names in both tabs. Private `attributeRows`,
  `beginAttribute`, `cancelAttribute` and `attributeDraftKey` follow the existing
  camelCase Logic convention; `attributeDraftHidden` is state below `properties`.
  Instance-prefixed `StyleAttributes` follows `MoreAttributes`. Style membership
  reuses the renderer's existing style contribution classification and widget
  parameter themes; no parallel CSS property registry is introduced.

Application-local DocumentationIndex/read_gramlot_doc and assess_request remain
in the optional provider harness, not new core services.


<a id="gc-225-selector-caption-field"></a>
### Selector caption field — 2026-11-01

Use `caption_field` for the optional field-name input on dbSelect/dbComboBox and
its RPC request, matching the owner's final naming decision and Asqueel metadata.
No `captionField` alias. `caption` remains the response's field-name key and the
existing trusted provider registration option; `selectedCaption` remains the
selected text output. See GC-000 selector-caption-field.


<a id="gc-225-grid-cell-max-height-20261102"></a>
### Cell content height limit — 2026-11-02

Under GC-000 grid-cell-max-height-20261102, column max_height follows existing
CSS-style struct names such as white_space. It accepts nonnegative px/em/rem
lengths, with no percentage-height dependency on the table row. Private
--grid-cell-max-height projects this struct value onto the display viewport and
editor layer. cell-content names their display wrapper/part; cell-scroll marks
the optional internally scrolling presentation. Theme padding and typography
remain shared; no new application state or editor-only alias is introduced.


<a id="gc-225-complete-validation-20261102"></a>
### Complete session validation — 2026-11-02

Under GC-000 complete-validation-20261102, EditingSession.validate() is the async
full-scope validation operation, returning a boolean; accept() retains its
synchronous snapshot contract and refuses incomplete collection coverage.
Internal registerValidationSource supplies lazy real Source field declarations;
registerField separates semantic validation from register(adapter) presentation.
Component class validationExecutor, validationValueCheck and validationSelection
provide the same DOM-free policies used by mounted inputs. GridCellEditor declares
unmounted Source fields in bounded batches and releases clean declarations;
errors/drafts retain their existing Source ownership. No synthetic Source context,
second rule engine, parallel error register or hidden editor is introduced.

Internal trackValidationDependency/clearValidationDependencies retain only unique
rule/struct dependency subscriptions for the current coverage, without retaining
clean per-cell Sources. parameterValues shares descriptor default resolution with
normal control projection; it does not introduce input coercion or fallback types.


### Visual Editor catalogue scope — 2026-11-01

Owner confirmed “Sì, confermo” to `catalogue="html"` or an explicit tag list,
with the complete catalogue when omitted and the same constraint on insertion,
paste, import and AI. `catalogue` has identical Python/JavaScript spelling on
VisualEditor and SourceImport. Internal `.catalogueScope` is editor configuration in the Data Bag,
separate from the existing `.catalogue` display Bag. `validateCatalogue`,
`catalogueAllows`, `validateCatalogueSource` follow the existing validation and
camelCase helper conventions; Python equivalents use snake_case. The pure helper
module `visual-editor-catalogue.js` / `visual_editor_catalogue.py` follows the
Visual Editor module convention. This is a tag constraint, not a script sandbox.


### Visual Editor host documents — 2026-11-02

Owner confirmed “Sì, confermo” to Logic `loadSource(node, {source, filename})`,
`currentSource(node)` and `markSaved(node)`, with `.modified` set on Source changes
and cleared on loading/saving. Source is TYTX; no alternate document representation
is introduced. `file_commands` / `fileCommands` follows the existing Python/JS
constructor convention and controls visibility of the standard file commands.
The existing exposed `toolbar` hosts application commands. Private
`initializeDocument` follows existing initializeEditor/initializeCanvasSelection;
its subscription belongs to the editor Source lifecycle.


### Visual Editor isolated canvas — 2026-11-02

Owner: “Sì, canvas isolato in iframe”, confirming `canvas_css` and
`setCanvasCss(node, texts)` with shared Source/bindings and an isolated document.
`canvas_css` / `canvasCss` follows the existing Python/JS constructor convention;
`.canvasCss` stores CSS texts in editor Data. `VisualEditorCanvas` owns the iframe
and stylesheet DOM resources, following SourcePicker's internal resource pattern.
Renderer `mountDestination` builds an existing Source branch in the destination
document realm while retaining Source and NodeBindings. Gramlot `registerDocument` registers
its existing collections in the additional document realm. These are core
implementation collaborators, not a second application, Data store or renderer.


<a id="gc-225-visual-editor-tool-density"></a>
### Visual Editor tool density — 2026-11-02

Owner: “il nostro riferimento è piu simile ai dev tools di chrome … la compattezza
è importante”. This authorizes compact workbench geometry and tool styling.
Private CSS classes `visual-editor-popup` and `visual-editor-code` follow the
existing `visual-editor-*` convention, scoping density to auxiliary windows and
the code drawer. Existing component tokens and tree parts supply tool density;
no public density parameter or change to authored canvas widget sizing is added.


<a id="gc-225-chat-send-icon"></a>
### Chat send icon — 2026-11-02

Owner reported the clipped chat composer and distorted send arrow in the complete
Visual Editor. The bounded presentation fix uses `gramlot-chat-send-icon`, following
the existing `gramlot-chat-send`/`gramlot-chat-editor` private CSS scope. A masked SVG
inherits theme foreground color; existing button sizing tokens reserve a circular
36 px target. No new public chat parameter, action or transport is introduced.

Superseded on 2026-12-12 by gramlot-org/gramlot#218: the Send button takes
`icon='send'` from the shared icon registry, as the other buttons do. The private
class `gramlot-chat-send-icon` and its CSS mask are removed.

<a id="gc-225-chat-icons"></a>
### Chat icons — 2026-12-12

gramlot-org/gramlot#218. The owner chose to add the chat icons in 0.6.0 (option B,
through the release coordinator) and approved the proposal in this task (“Approve
the picks”). The base group `communication` gets four names. Each name maps to a
drawing of the official Phosphor 2.1.1 set:

- `model` → `brain`: choose or configure a model.
- `agent` → `robot`: identify an agent.
- `prompt` → `scroll`: edit the system instructions.
- `chat-new` → `note-pencil`: start a new conversation.

The issue proposed `new-chat`. The name `chat-new` follows the order of the
existing names: object first, then the modifier (`folder-new`, `user-add`,
`filter-clear`, `notification-off`). The names are base names, not sector names,
because ChatPane is a core component and a page without a theme root also needs
them. The base inventory had 130 names before the addition of `grid` (#341).


<a id="gc-225-device-database"></a>
## Device database connection — 2026-10-25

Owner confirms “ok” to gramlot.dvc.openDatabase('notes'), returning an Asqueel-compatible query/execute/close connection, also through trusted iframes; state/errors live in gramlot.device.database and page controllers own example Data. One connection per page, closed on disposal; persistent files survive page/app closure. DeviceProvider.openDatabase follows the same explicit capability/resource convention. Core owns connection lifecycle, not SQL compilation, models or SQLite. Native system SQLite without SQLCipher and Asqueel JS are explicitly approved. This is a bounded iOS PoC; scalar parameters only (null, strings, finite safe numeric values), no BLOB/BigInt codec or browser fallback.


<a id="gc-225-device-motion"></a>
### Device orientation and motion — 2026-10-25

Owner confirms “ok” to the concrete contract proposed in this chat: gramlot.device.orientation holds screen type (portrait/landscape), direction (primary/secondary) and timestamp; gramlot.device.gyroscope and gramlot.device.accelerometer hold x/y/z/timestamp samples, in rad/s and g including gravity respectively. Sensor node attributes enabled (default false) and watching distinguish intent from effective native updates; status/error retain existing device conventions. Updates target 100 ms, suspend in background and release on page/frame disposal. Orientation starts with the provider. Native iOS integration uses Apple APIs without another external dependency; Android is unqualified.

Under the established Provider/camelCase conventions, bounded methods are startOrientationEvents, startGyroscopeUpdates and startAccelerometerUpdates, each taking a callback and AbortSignal and returning an async stop function. Orientation emits {type,direction,timestamp}. Motion emits {kind:'state',watching}, {kind:'sample',x,y,z,timestamp}, or {kind:'error',error}; timestamps are Unix milliseconds, axes are device-fixed. DeviceHandler owns Data writes; the existing frame allowlist carries these streams and cleanup. No public watch/unwatch, configurable frequency or browser fallback is added. Native plugin GramlotMotionPlugin / JS name GramlotMotion follows the existing GramlotLinksPlugin convention.


<a id="gc-225-cli-design-recovery-20261103"></a>
## Historical record — CLI design recovered on 2026-11-03

The following owner-confirmed design was preserved in the old primary checkout.
It is recovered verbatim to prevent loss during checkout consolidation. The
implementation and entry-point transition are not qualified by this recovery;
existing commands remain as implemented. This is not a new implementation or
publication authorization. Original source: GC-225, 2026-10-21/22.

CLI naming confirmation — 2026-10-21. Owner proposed “pygramlot e jsgramlot ?” and confirmed the subsequent action-first examples with “mi pare vada : la cosa importnte è che sia facile”. This approves the two executable names, shared action-first grammar, named-site registration, technology selection through `--engine` when launching, and global/per-command help. Ease of use is the explicit design priority. For the new design this supersedes the environment-first command convention recorded on 2026-10-02 and 2026-10-05. Historical record: the inspected implementations still expose `gramlot <environment> new|gallery`, `gramlot node|bun gallery`, `gramlot-serverless build|gallery` and `npm create @gramlot page|site`; none has been changed here. At this naming confirmation, registry location/scope, persisted defaults, complete command inventory and migration/removal of existing entry points were still undecided; aliases or compatibility wrappers are not approved. CLI implementation belongs to the integration repositories, not core.

CLI saved-engine decision — 2026-10-21. Owner replied “ok” to “tecnologia salvata nel sito e modificabile per il singolo avvio”. Each registered site retains its selected default engine. `pygramlot run <name>` and `jsgramlot run <name>` use that engine; an explicit `--engine <technology>` selects the engine for that invocation without changing the saved default. At that decision, registry scope/location, the command for setting or changing the saved engine, complete command inventory and entry-point transition were still open. This records approved behavior, not an implemented CLI.

CLI personal-registry decision — 2026-10-21. Owner: “ok, va bene il registro personale e l'avvio da qualsiasi cartella”. Registered sites belong to the current OS user's personal registry and are launchable by name from any working directory. This resolves registry scope, not its physical path/format, sharing or separation between Python and JavaScript entries, or interpreter/dependency-environment selection. A registration must retain enough location information for startup to be independent of the caller's directory; exact storage and launch mechanics remain to be designed. Saved-engine and one-invocation --engine behavior remain as confirmed above. No runtime implementation is claimed.

CLI guided-registration decision — 2026-10-21. Owner: “ok, va bene la registrazione guidata se manca la tecnologia”. During site registration, omitting --engine invokes a guided technology choice and saves the selected engine as the site's default. The explicit --engine form supplies that choice directly. This confirms the technology-selection flow; exact prompts, available-engine presentation, missing-dependency handling and behavior without an interactive terminal remain to be specified. Saved-engine startup and one-invocation overrides retain their approved behavior. No CLI implementation is claimed.

CLI Python-environment decision — 2026-10-21. Owner: “ok, va bene che il sito ricordi anche il suo ambiente Python”. Each registered Python site remembers its execution environment, so run by name uses that environment's interpreter and dependencies without requiring manual virtual-environment activation. This approves association and reuse of the site's environment; it does not approve automatic environment creation, package installation, a fallback to another interpreter, or binding JavaScript runtime executables. Environment selection at registration, storage representation and behavior when the environment is missing or moved remain to be designed. The saved engine identifies the hosting technology and remains distinct from the Python execution environment. No runtime implementation is claimed.

CLI foreground-lifecycle decision — 2026-10-21. Owner: “ok, va bene l’avvio in primo piano con Ctrl+C, il background lo vediamo dopo”. For both pygramlot and jsgramlot, run starts the selected server in the foreground, displays its address and logs, and stops it on Ctrl+C. Background execution and background process management are explicitly deferred. This establishes the user-facing lifecycle; adapter-specific signal forwarding, shutdown cleanup and exit behavior must be implemented and verified within that contract. No runtime implementation is claimed.

CLI site-management commands confirmed — 2026-10-21. Owner replied “ok” to the proposed shared command set alongside register and run: list enumerates registered sites; show <name> displays the path, engine and configuration; configure <name> modifies saved settings; unregister <name> removes only the registry entry and retains project files. The names and these responsibilities are approved for both pygramlot and jsgramlot. Exact options, editable fields, prompts and error behavior remain to be specified. No runtime implementation is claimed.

CLI new-project flow confirmed — 2026-10-21. Owner replied “si” to “Va bene che new crei e registri direttamente il sito?”. Both pygramlot new <name> and jsgramlot new <name> create a project and register it in one guided flow, including technology selection, so a successfully completed flow is followed by run <name>. Register remains the operation for an existing project. This approves the command name and combined responsibility; destination rules, templates, environment/dependency setup and partial-failure handling remain to be specified. It does not independently approve automatic package installation or environment creation. No runtime implementation is claimed.

CLI gallery flow confirmed — 2026-10-22. Owner replied “ok” to the proposed gallery behavior. Both pygramlot gallery and jsgramlot gallery start the examples gallery in the foreground without adding a personal site registration. An explicit --engine selects the hosting technology; when omitted, the CLI guides the user through technology selection. Foreground output and Ctrl+C shutdown follow the approved lifecycle. This does not approve a persistent gallery engine preference, automatic dependency installation or a serverless gallery export syntax. Exact options, noninteractive behavior and existing-entry-point transition remain to be specified. No runtime implementation is claimed.

CLI named-site serverless export confirmed — 2026-10-22. Owner replied “si” to “Va bene jsgramlot build nome per questa operazione?”. jsgramlot build <name> exports a registered JavaScript site for serverless use; run starts the server and build produces the serverless output. This approves the command name, registered-site input and export responsibility. Output location/format options, overwrite policy, single-page input and gallery export syntax remain to be designed. It does not approve Python serverless execution, publication or deployment. No runtime implementation is claimed.

CLI entry-point replacement confirmed — 2026-10-22. Owner replied “si” to replacing the old commands with pygramlot and jsgramlot, updating help, maintained documentation and scripts together, without retaining compatibility aliases. The replacement covers the existing CLI entry points identified in this design: Python gramlot, JavaScript gramlot, gramlot-serverless and npm create @gramlot. Their maintained capabilities must be accounted for in the new command design before removal; this does not authorize silently dropping single-page or gallery export features. External scripts using old invocations require migration. Exact package/entry-point changes and the replacement command mapping remain implementation work. No runtime implementation, package publication or deployment is claimed.

CLI site-name namespaces confirmed — 2026-10-22. Owner replied “ok” to independent Python and JavaScript site names in the personal registry. pygramlot lists and manages Python sites; jsgramlot lists and manages JavaScript sites. The same site name may exist independently in both namespaces without conflict. This confirms logical ownership and name separation, not a shared file format, separate physical registry files, their location, or cross-language dispatch. No runtime implementation is claimed.

CLI automatic new-project setup confirmed — 2026-10-22. Owner replied “ok” to automatic preparation of new projects: a dedicated Python virtual environment or project-local JavaScript dependency installation, followed by run <name>. New creates the project, prepares its required dependencies for the selected engine and registers the prepared site. This approval applies to new projects; it does not authorize automatic installation during register, run or gallery, global dependency installation, dependency pinning, or fallback environments. Python environment association and first-party dependency policy remain in force. Exact setup commands, directory layout and partial-failure handling remain to be specified. No runtime implementation is claimed.

Shared collection lookup — 2026-11-03: `Gramlot.getCollection(name)` follows the existing `get` + noun camel-case convention and returns the page's activated collection object. It exposes the existing Gramlot-owned collection registry; it is not a new proxy or a second registry. Owner requested sharing the same base collections with Inspector and confirmed that the base collections are always provided.

External tree store — 2026-11-04: **Superseded 2026-11-08** (owner decision d-scope: no Source-node reference to an external Bag): see the note "External tree store, superseded — 2026-11-08" under "Named dataBinder connections — 2026-11-08". Historical text: `treeStore` and `setTreeStore` reuse the existing tree/store vocabulary and camel-case getter/setter convention. The reference belongs to the tree's Source node and is not an attribute, Data value or serialised copy. The owner requested that Inspector's shared tree observe the original Bag without moving or copying it.

Inspector tree migration — 2026-11-04: `resolveLazy` names the existing resolver-expansion behavior; false also prevents resolving during search or selection. `placement` with `before`, `inside`, `after` reuses the existing Inspector drag contract for shared tree drop context. `storeBag` is the getter paired with the existing `setStoreBag` component setter. Owner requested shared tree parity including original Bag ownership, breakpoints, selection and drag.

The reactive `labelState` input follows the existing `rowActions.state` pattern and is passed as `state` to tree label presentation callbacks. It lets the shared tree refresh breakpoint indicators without modifying the inspected Bag.

Floating window docking — 2026-11-04: `floatingPane.docked` reuses the existing Inspector `docked` vocabulary. It presents the same Source inline and retains the floating geometry; false restores the window. Owner requested replacing the provisional palette while preserving docking and its state.

Chart trial, 2026-11-04: private experimental classes `ChartDataView` and `ChartRenderer` derive from the existing chart, collection-view and renderer nouns and the PascalCase class convention. They are not public authoring names or a finalized API. Owner confirms that the chart retains the last filter when the grid closes; no further chart naming or selection policy is implied.

Chart visible trial 2026-11-04: `chartTrial` / `gramlot-chart-trial` and the private `gridId` reference follow existing component and node-identity naming. `chartType`, `captionField` and `valueField` reuse PoC chart vocabulary. These names are confined to an experimental fixture, not approved public API. Owner confirms bars and lines for the first visible trial.


Shared icon-only commands — 2026-11-04: internal `icon-only` control class and `refreshIconOnly` method derive from the existing command presentation conventions. `--gramlot-button-icon-size` and `--gramlot-button-icon-padding` follow existing button CSS tokens. The existing toolbar icon-size parameter remains authoritative for authored toolbar overrides. These names implement the owner-confirmed shared defaults, without a new authoring flag.


### checkBoxText completion — 2026-11-04

Owner: "ok allora completiamolo" after the legacy/PoC comparison; complete remote
lists confirmed with "Sì, elenco completo come nel legacy". Reuse `popup`,
`identifier`, `labelAttribute` and `_displayedValue` (renamed `_dv_displayedValue` on
2026-11-10, see "Derived values `_dv_`") from the inspected legacy,
and `table`, `select_method`, `caption_field`, `order_by`, `condition_*` from
selectors (names updated by amendment 11.157). `limit=None` denotes the complete option list. Internal camelCase
helpers `choiceOptions` and `selectionDisplay` follow existing component/context
conventions. No hierarchy or search contract is added.


Shared FrameGrid toolbar — 2026-11-04: `toolbar` follows the existing toolbar noun and the `grid` frame accessor convention: it returns the existing menu at `top.bar`, without creating another toolbar. `bar` reuses the legacy toolbar label, while `search` names its retained search group. `gramlot-grid-toolbar` / `gramlot-grid-search` follow component class prefixes. `--gramlot-search-height`, `--gramlot-search-width` and `--gramlot-search-font-size` follow existing CSS token conventions. `assets/icons/chart.svg` is a reusable chart command image, consumed through existing iconSrc. These apply the owner-confirmed shared composition; no new layout engine or slotbar grammar.

### Hierarchical checkBoxText — 2026-11-04

Owner: “completiamo anche la variante gerarchica riusando il tree con checkbox che abbiamo già, senza duplicare codice”; identity confirmation: “Sì, percorsi o identifier esplicito”. `hierarchical=True` uses the original `values` Bag and shared tree. `checkChildren` retains the tree parameter name and default True. Values are comma-separated paths, or explicit node-attribute `identifier` codes. Every loaded node, including branches, needs a unique comma-free text identifier when configured. Lazy identifiers become resolvable only after their branch loads. `CheckBoxTree` is the internal identity/caption adapter, not a second checking engine. Remote hierarchical Bags use existing dataRemote; flat dbSelect option rows are not converted into a hierarchy.

### Editable checkBoxText descriptions — 2026-11-04

Owner: “completa checkBoxText anche con testo editabile e selezione per descrizione, mantenendo i codici nei Data”. `CheckBoxTextEditor` follows the component editor naming; `sourceNode.checkBoxTextState.draft` owns incomplete text and its code baseline, following existing Source-owned component state. Popup text accepts a comma-separated description list with case-insensitive exact resolution; native datalist suggestions complete the last description. Enter/change commits through existing field validation; unknown/ambiguous text is not committed and blocks form acceptance. Escape and form restore discard the draft. Checkbox selection remains authoritative, and remote/hierarchical choices reuse the existing option index without extra queries. Legacy evidence: `Genropy/genropy/gnrjs/gnr_d11/js/genro_components.js`, CheckBoxText lines 5699–6114, uses caption/value dictionaries but declares the popup textbox `readOnly:true`; no typed-description resolver was found there. The edited-description behavior is explicitly owner-requested, not claimed as verified legacy parity. No new authoring parameter.

Superseded on 2026-11-09 (owner, `_internal`): the draft lives in `sourceNode._internal.draft`, same shape; `checkBoxTextState` no longer exists.


Search capsule refinement — 2026-11-04: owner requests a fully rounded, lower and more compact shared searchBox, darker column-selector background and no information icon unless explicitly requested. The shared defaults become 26 px input height, 240 px width and 12 px type (touch minimum retained). `searchHelp=False` is the Boolean opt-in on frameGrid/searchBox; it forwards unchanged to the search control and is reactive there. This supersedes the preceding rectangular 32 px default and always-visible help button. No example-local styling.

### Integrated dropdown chevrons — 2026-11-04

Owner: “mai e poi mai la freccia separata e bordata: deve essere uno chevron al termine del campo ... come modalità per tutto”. Dropdown affordances use a transparent, borderless chevron inside the trailing edge, with one outer field border. `choiceFieldStyles`, `choice-field` and `choice-toggle` follow the existing choice component/style vocabulary and reuse `--gramlot-choice-toggle-width`. Shared by ChoiceEditor selectors, checkBoxText and dropDownButton; keep the separate accessible action and existing keyboard behavior, without a separate visual box. The native datalist indicator is visually suppressed to avoid a second arrow.


Toolbar overflow intrinsic measurement — 2026-11-04: owner reports a flashing overflow chevron with ample space and requests Chart after Search. Reproduced at a fractional toolbar width: the auto margin is measured as required content and alternates command overflow every animation frame. Measure toolbar items in a synchronous intrinsic-size viewport before restoring layout; retain fixed margins, normal overflow and existing priority rules. The private `data-measuring` marker follows existing transient layout markers. FrameGrid search retains its auto margin but no forced CSS order, so subsequent commands appear after it in Source order.


Chart multiple measures — 2026-11-04: owner clarifies “intendo piu curve o piu barre” and says “procedi”. The experimental chart uses checkBoxText to bind multiple measure codes to one structure Bag; each measure renders a separate named line or adjacent bar series with its own palette color and legend. Private `valueFields` is the plural of the former `valueField`, replacing it without an alias. Its value is the checkBoxText comma-separated string or null; no selection renders no series. This is not row selection or a public chart API.


Chart series presentation — 2026-11-04: owner says “procedi” to per-measure axis/color configuration and a separate right Y axis for Units. Private `seriesOptions` follows ECharts series vocabulary; it is a Data Bag keyed by field with `axis` (left/right) and `color` (six-digit hex). Units defaults right, revenue/margin left. The chart subscribes to that Bag and releases subscriptions with its lifecycle. Settings survive measure deselection and bar/line switching. This remains an experimental chart contract.
Superseded for the chart on 2026-11-08 (plan symbolic-references p5): the chart neither keeps nor
subscribes to the `seriesOptions` Bag. `seriesOptions='^<path>'` is a subtree registration that projects
the chart again; `ChartRenderer.update(structure, {data, path})` receives the address and reads the options
at it, without resolvers, where the context goes to the engine adapter. Store keys: `collectionKey(path,
rowMode)` is the key of a collection store, `BagCollectionStore.key` and `BagCollectionView.storeKey` expose
it; `ChartDataView.follow` compares store keys. `chartRows(store)` gives the rows or null when the address
holds no readable collection, so chart fields and the timeline leave that error to the chart notice.

### Eager tree search — 2026-11-04

Owner confirmed “ok” to separate `searchEager` from `resolveLazy`. `searchEager` is a Boolean read-binding parameter following `searchText`; true resolves unloaded branches during search, false searches only loaded nodes. Default true retains existing behavior; gallery Python/JS explicitly set true. `resolveLazy=False` remains the general resolver prohibition. No alias or searchOn option is introduced.


Chart configuration grid — 2026-11-04: owner requests a compact editable measure/color/axis grid populated by a toggle menu. The existing per-measure options Bag gains `selected` and `caption`; selected is the single selection authority. A standard filtered grid shows selected rows, and a Data formula derives the renderer's valueFields. Menu entries toggle selected; hidden options retain edits and axis defaults. Existing grid colorpicker/filteringSelect editors perform changes; no application DOM/event wiring or new grid renderer is introduced.

### Searchable navigation metadata — 2026-11-04

Owner: “completa la pagina dedicata a checkBoxText e la ricerca anche nei metadati”. `searchAttributes` extends the tree's `searchText`/`searchEager` vocabulary: comma-separated BagNode attribute names, default empty, read-bound. Explicitly selected string attributes and arrays of strings supplement the displayed caption; unrelated attributes are not searched. Gallery opts into `description,tags,component`, supplied by adjacent lesson JSON in both navigation implementations. `component` identifies the documented component; titles stay short. No parallel search state, caption injection or implicit traversal of arbitrary objects.


Grid color display — 2026-11-04: owner requests the color itself instead of its textual value in the chart configuration grid. Shared grid columns whose editor tag is colorpicker display a swatch outside editing, preserving the stored text and existing editor. Internal cell-color-swatch follows cell-content naming. The color code remains available as tooltip/accessibility text. This bounded presentation does not introduce a generic cell renderer API.


Chart exploration — 2026-11-04: owner confirms “Sì procedi: tutte le colonne dello store, compresi Product e Region, scelta dell’aggregazione e più tipi di grafico. Voglio poter provare davvero le possibilità senza limiti messi nell’esempio.” The trial derives dimension choices from all store attribute names and measure choices from numeric columns, rather than a hand-picked allowlist. Private aggregation uses none/sum/avg/min/max/count (count means rows per category); chartData prepares the filtered view without mutating source rows. Chart types: bar, line, area, stackedBar, stackedArea, horizontalBar, pie, donut, scatter. These names follow existing chartType and ECharts series vocabulary. Configuration remains in Data Bags. Pie/donut require one nonnegative measure, stacked series a common axis, scatter a numeric/date dimension; visible messages explain incompatible selections and recover when configuration changes. This extends the experiment, not the public API. Category discovery runs when the Python fixture is built; it is not a runtime schema observer.


Shared ChartPane — 2026-11-04: owner: “allora rendiamo riusabile anche il configuratore: voglio un componente condiviso a cui passare store e bag di configurazione, con toolbar e drawer standard. procedi”. Following ChatPane, Python ChartPane composes Source framePane, toolbar, detachable configuration drawer and shared chartView; the charts collection owns browser rendering. Inputs store/configuration are Bags; storepath and datapath identify their Data destinations; rowMode follows grid, optional gridId follows a source grid filter. No grid is required for standalone use. The composition discovers fields from the supplied store at authoring time, defaults missing configuration entries, preserves explicit options and derives valueFields from seriesOptions.selected. Each instance owns its drawer state under its datapath. ChartPane/chartView follow existing Pane/View naming; charts follows collection naming; the former private chartTrial entry is replaced without aliases. This authorizes shared composition and packaging, not release/publication or 3D integration.


Reactive chart fields — 2026-11-04: owner requests “rendiamo reattiva anche la lista delle colonne”, including store structure changes without component recreation. Replace ChartPane authoring-time field discovery with shared chartFields, a Source-owned store observer. It updates category options and measure menu through Source nodes, and reconciles seriesOptions in Data. Existing numeric series retain configuration; new numeric fields receive defaults, removed/non-numeric fields leave the selected series. If the dimension disappears, choose the first available field; empty stores have no dimension/series until rows arrive. chartFields follows chartView naming; categoryId/measureMenuId reference existing nodeIds, configpath denotes the configuration Data path. This supersedes the documented rebuild-on-schema-change limitation, without a parallel DOM/state system.


Reactive chart fields — 2026-11-04: chartFields observes BagCollectionStore and reconciles category options and measure menus as real Source children. Named chart Logic toggleMeasure uses selectionPath on menu Source nodes; runtime-generated inline actions are not used. The Logic group is shared per binding runtime with no instance/store closure. This follows existing ask/error Logic registration conventions. Store subscriptions are released on disconnect. Existing controls remain in place and existing options are retained, preserving the selected dimension during additions.


3D bars — 2026-11-04: owner requests “ora proviamo anche le barre 3D: Product e Region come dimensioni e Revenue come misura, con scelta dei campi nel configuratore condiviso”. Add bar3D using ECharts GL 2.1.0 (declared peer ECharts 5/6, packaged BSD-3-Clause). captionField is the first dimension; secondCaptionField is the second; measureField explicitly chooses the single 3D measure. Field lists remain reactive. These extend existing captionField/valueFields vocabulary without aliases. ChartFields receives secondCategoryId and measureId Source references. The fixture defaults these fields to Product/Region/Revenue with sum. 3D aggregation groups both dimensions; sparse combinations stay absent. Rendering loads GL on first 3D use and changes to Canvas/WebGL, preserving SVG for 2D. No release or additional 3D chart types are authorized.


Grouped 3D measures — 2026-11-04: owner confirms “Sì procedi: anche nel 3D più misure affiancate su ogni piano, con un colore per misura e la stessa griglia di configurazione. Togli il selettore «3D measure».” bar3D uses valueFields and seriesOptions.selected/color just like 2D. Remove measureField, measureId and the dedicated selector without aliases. Each second-dimension plane contains groups along the first dimension, with adjacent non-overlapping bars for selected measures and a common Z scale. chartBar3DOptions follows existing chartData3D naming and remains a private renderer helper. Numeric X positions represent category centers plus bounded within-group measure offsets; labels and tooltips expose category names, never internal offsets. Legend names/colors correspond to measures. Supersedes the earlier single-measure bar3D contract.


Additional 3D charts — 2026-11-04: owner says “metti tutto dai” after the list of lines, scatter, surfaces, maps, paths and polygons. Implement the Cartesian line3D/scatter3D/surface types with existing dimension/measure controls first. chartSpatialOptions and spatialChartTypes follow chartBar3DOptions/chartType conventions; no alternative data authority. Lines group by second-dimension plane and measure; scatter uses numeric/date dimensions; surfaces use numeric/date coordinates, explicit pair aggregation and gaps for missing combinations, without interpolation. Geographic input format is awaiting the owner's response to the explicit GeoJSON/coordinate-list question.


Geographic chart input — 2026-11-04: owner confirms “Sì, GeoJSON e coordinate nello store”. configuration.geoJSON holds a GeoJSON FeatureCollection as a JSON value, with Polygon/MultiPolygon features and properties.name matching captionField. geometryField selects row coordinate lists: paths use longitude/latitude/altitude points; polygons use closed rings with optional holes. These names follow GeoJSON and existing field/Id conventions; geometryId references the Source selector. Map3D aggregates by name; geographic paths/polygons render each geometry row. Multiple measures receive distinct panels and colors to avoid overlapping geographic geometry. Standard ECharts map registration uses a per-renderer name and clears retained geometry on disposal. Tests use explicitly synthetic territories, not claimed real geography.


Polygon rendering — 2026-11-04: owner confirms “Sì, usa map3D per i poligoni”, approving conversion of store coordinate rings to GeoJSON and rendering through map3D instead of native polygons3D with geo3D. chartPolygonGeoJSON follows chartGeographicOptions naming. Each row becomes a named Polygon feature; captions must be unique, rings closed, measure heights nonnegative. This replaces the native polygon rendering path, not a fallback.


GeoJSON file configuration — 2026-11-04: owner requests loading GeoJSON and choosing the store field linked to territories in the shared configurator. chartGeoJSON follows chartView/chartFields naming and uses a two-way value binding to configuration.geoJSON. Local file reading and validation belong to this shared charts component; no server upload is required. captionField remains the reactive store-field selector and matches properties.name, without introducing an alias. Invalid files leave the previous configuration intact.


2D choropleth maps — 2026-11-04: owner confirms “Sì procedi nel configuratore condiviso: mappa 2D con colori graduati e legenda, scelta della misura anche per cliente e variazione annuale. Teniamo il 3D come opzione.” chartType=map uses one numeric mapValueField, a continuous color scale with numeric legend and contrasting territory borders. mapLabelField optionally selects store captions independently of territory matching. mapMeasureId/mapLabelId follow chartFields Source-reference conventions; chartMapOptions follows chartGeographicOptions naming. All controls live in ChartPane/charts. Business-derived ratios and year changes belong to the supplied store, not a chart-specific business model: the Australian host provides 2025 revenue divided by 2025 distinct customers and (2025/2024 - 1)*100. Signed measures use a zero-centered diverging scale; unmatched territories remain uncolored and are never treated as zero. 3D types and measure configuration remain available.


Chart reuse qualification — 2026-11-04: owner requests “prova a lavorarci per avere qualcosa di riusabile e da testare in vari casi” after distinguishing shared charts from the snapshot integration. Qualify existing ChartPane with standard dataRpc loading: replacement Bags at storepath, multiple independent chart configurations over one collection, grid filters, empty/error/recovery cases and both row modes. ChartDataView.bindStore follows BagCollectionView.bindStore and retains its last filter while changing resident data. Empty results convey no schema change: preserve configuration and present an empty status; reconcile actual field removals when nonempty data returns. This supersedes the chartView store-replacement rejection and destructive empty-store reconciliation. Database queries belong to the Python adapter/application, test/example pages to gramlot-examples, and core uses its own fixtures. No alternate transport, database dependency or business model enters core.


Modular charts collection — 2026-11-04. Owner: “Sì procedi: riorganizza la
collection charts in piccoli moduli per tipo, con parti comuni condivise e
configuratore in Gramlot JS. Manteniamo tutte le funzionalità già fatte e
verifichiamo gli esempi.” This supersedes Python ownership of the ChartPane UI:
Python ChartPane seeds the two Data Bags and authors chartPane; the charts
collection composes standard Source toolbar, drawer and configuration controls.
chartPane follows framePane naming; configpath follows chartFields and avoids
using the component's inherited datapath as a second configuration authority.
Internal chart-types modules declare id, label, controls, threeD, measureLimit
(replaced by syntax on 2026-11-07, see Chart type syntax above), buildOptions and optional mapData. chartTypes/chartType follow chartType vocabulary.
Common controls own Source composition; each chart type selects applicable groups.
The same descriptor dispatches rendering, without another central type switch.
Generated child IDs derive from the chartPane ID (view/layout/measures suffixes).
These are qualification selectors, not a second child-authoring API. Existing
ChartPane helper remains the Python authoring entry, not a duplicate GUI path.
No new chart families, server protocols, dependency modifications or publication.


Chart data responsibility — 2026-11-04. Owner: “non metterei qui il fato di
fare aggregaziini, qui dobbiamo mettere quello che trpviamo nella bag dei dati.
le operaziini maemartiche devono strare fuori”. Remove aggregation from the
charts parameters, controls and render preparation. Charts project the supplied
store rows; no sum, average, count, minimum/maximum or business-derived measure
is calculated here. Upstream stores/providers supply prepared measures. Map
territories and surface coordinates requiring uniqueness reject duplicate keys
with an explicit upstream-preparation message. Scale extents, layout geometry
and date coordinate encoding remain rendering responsibilities. This supersedes
the earlier chart aggregation selector/algorithms; other chart features remain.


Targeted chart deduplication — 2026-11-05. Owner: “sì procedi con una pulizia
mirata delle duplicazioni vere, senza aggiungere componenti inutili e mantenendo
tutto funzionante”. Extract only repeated coordinate and polygon-ring predicates.
Internal isChartCoordinate/isChartPolygon follow Boolean is-prefixed predicates
and chart helper naming; chart-geometry groups these pure geometry checks.
Keep validation policies, error messages, component contracts and UI unchanged.
No additional component or chart-side calculation is introduced.


Chart engine adapters — 2026-11-05. Owner: “Sì procedi: separiamo l’adattatore
ECharts con i metodi render_ e proviamo Plotly su barre, linee e torta, usando lo
stesso configuratore e segnalando le opzioni incompatibili senza cambiarle
automaticamente.” Confirmed after discussing Vega: Plotly remains the second
engine. engine (echarts/plotly) is the shared configuration selector, default
echarts. EChartsAdapter/PlotlyAdapter own instance lifecycle and render_<type>
translation methods; the render_ inventory is their supported-type authority.
ChartRenderer coordinates engine selection and current updates; chart-types
retain only engine-independent labels, controls and measure selection semantics.
validate(context) checks engine restrictions before rendering without Data writes.
The type selector disables unsupported choices while preserving a current
unsupported value and reporting its cause. No fallback engine or silent option
rewrite is authorized. Existing pie first-selected-measure semantics remain for
both engines without changing selected measures. Plotly is loaded lazily from a
MIT basic bundle and initially implements bar/line/pie only. Unsupported types
and unrepresentable data/options are explicit. No aggregation or business math
enters charts. Names follow chartType/configuration and the owner's render_
prefix convention; this supersedes engine functions on chart-type descriptors.


Vega adapter — 2026-11-05. Owner: “puoi aggungere vega ?” following the three-type
Plotly comparison. Add VegaAdapter and engine=vega under the existing engine
contract, initially render_bar/render_line/render_pie. Use Vega directly, not
Vega-Lite. The common method inventory, Source configurator and Data Bags remain
the authorities. Vega parsing, SVG View lifecycle, responsive sizing and disposal
belong to this adapter. Vega transforms may compute graphical coordinates (pie
angles), never business aggregates or derived measures. No configuration rewrite,
engine fallback, new component, 3D support or publication. VegaAdapter follows
EChartsAdapter/PlotlyAdapter naming; no new configuration names are introduced.


Grid external check sets — 2026-11-05: owner confirms “Sì, partiamo da creazione degli insiemi e spunte, con stringa nei Data e includes come deciso”. Implement only ordinary column attributes check="multiple", checked="^path", checkedField="id", as proposed in GC-475. checked is a reactive external Data path, resolved relative to the grid Source; checkedField names the row identity field. Strings use comma delimiters, empty string for empty set, literal wrapped includes membership. IDs are nonempty text without commas. No Set cache, regex, row edits, filters, scalar radio or bulk actions in this increment. Columns are added through the existing reactive structure Bag.


uPlot streaming qualification — 2026-11-05. Owner: “proviamo a integrare anche
uPlot con lo stesso configuratore e un esempio di sinusoide in streaming, così
vediamo come si comporta”. Add UPlotAdapter, engine=uplot and render_line under
the existing adapter/method-inventory contract. Reuse shared Source controls,
measure colors/axes and raw store data. The example is Python-authored in
Gramlot examples with named browser Logic and the existing dataController timer;
it generates sine samples upstream of rendering in a bounded Data Bag window.
No WebSocket transport or bypass of CollectionStore is introduced in this trial.
UPlotAdapter follows the existing EngineAdapter naming, uplot the package/engine
identifier convention; the example's Logic methods use existing named-logic rules.
No new shared component, aggregation, fallback or publication is authorized.

Grid set filters — 2026-11-05: owner confirms “John, John e Fred e Tutti, in AND con gli altri filtri e solo su store completo. Metti le checkbox come prime colonne con titoli abbreviati”. `grid.setFilter` is a read-bound text parameter, default empty string; comma-separated external check column fields mean intersection, empty means no set contribution. `column.title` carries the full accessible name/tooltip while `name` may abbreviate it. The Source-owned collection view retains separate base, search and set contributions in AND. Resident Bags are the supported complete store; windowInfo rejects nonempty setFilter. No remote fallback, union, difference or bulk action is introduced.


Plotly coverage expansion — 2026-11-05. Owner requested “tutti gli adattamenti
per plotly per andare alla steessa copertutra di echarts”. Extend the existing
PlotlyAdapter render_ inventory and shared configurator to the existing chart
types without changing store values or selected configuration. Engine-owned
plotlySpatial/plotlyMap helpers follow the existing engine/helper naming rules;
chartMapData extracts renderer-neutral territory validation/projection shared
with ECharts. Use Plotly's full lazy bundle for native 2D, Cartesian 3D and
GeoJSON choropleths. No business aggregation or automatic option conversion.
The non-native mesh3d construction of bars/extruded territories is a separate
pending owner decision; do not advertise those capabilities until implemented.


Chart filter transfer repair — 2026-11-05. Owner: “sì procedi a sistemare il trasferimento dei filtri dalla grid al grafico, nel componente condiviso e per tutti i motori”. BagCollectionView.filterContributions derives from the existing filter contribution vocabulary and getter convention. It exposes an immutable snapshot of accepted named criteria and predicates for copyFiltersFrom, without exposing the private mutable Map. This internal view contract works across independently bundled class definitions; no engine-specific filter path is introduced.

Column facets — 2026-11-05: owner confirmed “ok” to distinct scalar values/counts, OR within one column, AND across base/search/sets/columns, self-excluding counts, explicit empty selection, blank bucket, retained zero-count selections and active headers, complete stores only. `grid.columnFilters` is a read-bound Boolean opt-in (default false). Source-owned collection-view methods `columnFilter(field)`, `applyColumnFilter(field, values)` and `columnFacets(field)` expose the accepted criteria and computed counts; null means no restriction, [] means no rows. Nonempty facet criteria require a resident grid. Captions do not replace typed values; null/undefined/empty text share the Empty bucket. No remote or aggregated-cell filtering is added.


Vizabi bubble trial — 2026-11-05. Owner: “Procedi con una prima prova del bubble chart animato in una collection separata, con store e Bag di configurazione Gramlot e Vizabi caricato come libreria opzionale.” Collection vizabi and component vizabiBubble (gramlot-vizabi-bubble) follow library collection and camelCase component conventions. Storepath, rowMode, configuration and libraryUrl use existing parameter nouns. VizabiSession is the internal library lifecycle adapter. The optional host ESM module exports Vizabi, BubbleChart, mobx, style (CSS text) and locale (English locale object); Gramlot ships none of those third-party libraries. Configuration fields entityField,timeField,xField,yField,sizeField,colorField,year,playing,speed describe the bounded bubble trial. Model state remains a projection of the Gramlot Bag; playback writes year/playing back to it. Prepared entity/year rows require no application aggregation. This authorizes a bounded optional collection and Python-authored qualification; no release or publication.

Column filter composition — 2026-11-05: owner confirms “si” to replacing the custom list with shared Source search/grid/toolbar. GridColumnFilters remains the internal controller; gridColumnFilters on its toolbar Source delegates commands, not application state. Its derived facet rows, selection and search draft live under gramlot.grid.<instance>.columnFilter in Data, following the existing private grid namespace. The outer Source-owned collection view remains authoritative for accepted column filters. The popup grid has its own view/search, uses existing external check columns and cannot open nested column filters. No new public syntax.

Date column ranges — 2026-11-05: owner confirmed “ok” to inclusive Da/A and periods in the existing facet popup. `dateTextBox.period_to` is an optional relative Data output path, following the legacy parameter spelling; periods use the existing parser and write their end only on accepted edits. `columnRange(field)` and the optional range argument of `applyColumnFilter(field, values, range)` extend the existing view criterion, with civil from/to days and the column dtype/timeZone. Range and values compose with AND; counts exclude the entire own criterion. Changing a range selects all dates in it; clearing Da clears A and preserves checked dates; Reset removes both. Invalid drafts retain the last accepted filter. Complete stores only.


Chart temporal snapshots — 2026-11-05. Owner abandoned the Vizabi trial (“lasciamo perdere”) and authorized “una prova nel configuratore condiviso: scegliamo il campo temporale e facciamo scorrere le fotografie dei dati con slider e Play/Pausa, usando i motori che abbiamo già”. Vizabi work is suspended, with its known upstream lifecycle defect unresolved; no upstream patch is authorized. ChartTimeline / chartTimeline / chart-timeline.js and ChartTimeView derive from existing ChartFields/ChartDataView naming. Configuration timeField (empty disables), timeStep (day/month/year), timeIndex, timeValue (Date), timeMax, timeLabel, timePlaying and timeSpeed (seconds) describe the bounded trial. UTC calendar periods span the complete store's minimum/maximum, including empty periods. Source dataController advances timeIndex, stops at the end; manual slider input pauses. Temporal filtering intersects the chart's existing grid-filtered view and performs no aggregation. Existing adapter capabilities remain unchanged; uPlot still requires a numeric/date X field. No cumulative/window mode, gesture or new engine is implemented in this trial.

Shared facet search — 2026-11-05: owner requires reuse of all existing components and CSS, explicitly approving replacement of the popup search and verification against legacy styling. The popup now composes frameGrid/searchBox, with no private input, CSS or search controller. `searchLiteral` follows the searchOn/searchHelp parameter family (read-bound Boolean, false by default); the popup enables it to preserve its already approved literal search. Accepted view criteria carry `literal: true`; the shared compiler owns matching. SearchBox.focus and clear reuse its existing focus/clear lifecycle. No change to ordinary regex searches. Legacy CSS evidence: 61e8a9d989, gnrjs/gnr_d11/css/gnrbase_css/15_gnr_grid_extended.css, gcf_searchbox/gcf_search; theme colours, 26px control and inset icon, but separate popup rules are not ported.


Temporal chart domains — 2026-11-05. Owner: “Sì procedi: assi e colori stabili su tutto l’intervallo temporale, nel componente condiviso e per tutti i motori. Ricalcolali solo quando cambiano dati, filtri o configurazione.” The shared temporal projection owns cached domains over all dated rows accepted by non-temporal filters. Numeric ranges, ordered category domains and color references remain constant while the selected period advances. Data/filter changes invalidate the cache; relevant chart configuration changes recompute it. Adapters translate these references to their supported chart types without aggregating source measures. This supersedes per-frame automatic domains during temporal playback; non-temporal charts retain existing behavior. Internal chart-domains.js/chartDomains follows chart-data.js/chartData conventions; context.domains carries this derived rendering state, not another application Bag.

### Selectable labels (owner confirmation, 2026-11-05)

Owner: “procedi con lbl_value e lbl_values riusando il menu esistente”; scope includes groupBox and searchBox external labels, with a small proportional chevron. `lbl_value` is the selected choice code (two-way binding); `lbl_values` uses the existing comma-separated code:caption choice syntax (read binding). The renderer-owned Labelbox projects the common menu; choices and selection remain in Source/Data. No separate search selector or menu CSS.


Expandable temporal controls — 2026-11-05. Owner: “Sì, settimane da lunedì a domenica in UTC. Procedi con la sezione espandibile e i passi temporali in funzione del tipo di dato, lasciandoli modificabili.” Shared chartControls composes ordinary Source details/summary. Calendar steps add week (Monday–Sunday UTC); timestamp fields additionally offer hour/minute. The existing TYTX getDateType classification identifies time-bearing Date values; this resident store has no independent declared column schema. Automatic step selects the finest applicable unit spanning at most 36 transitions, or year for longer intervals. Explicit timeStep remains untouched; derived timeUnit is the concrete unit and timeHasClock drives intraday choices. timeStep defaults to auto only when absent. Existing explicit periods remain valid. Internal timeProfile/timeLabel extend chart-time.js naming. Playback, fixed domains and non-temporal filters retain their contracts.


Sparse temporal playback — 2026-11-05. Owner answered “si. nuovi oppure dobbiamo ttrovare un modi diverso” to the explicit proposal to retain the last available snapshot in empty periods by default, with a configurable empty-period mode and displayed snapshot date. timeEmpty (previous/empty, default previous) follows the time configuration prefix. ChartTimeView selects the latest occupied period not later than the cursor from the currently filtered rows; selection is independent of playback direction and does not fill individual missing entities or interpolate measures. No future rows are used before the first eligible period. Optional chartView configpath uses the existing shared configuration path convention to publish derived timeSnapshotLabel for ChartPane's timeline. This supersedes blank-by-default temporal gaps; explicit empty mode preserves the earlier behavior.

### Single external grid choice — 2026-11-05

Owner confirmed the proposed `check="single"`, `checked="^product.primary_supplier_id"`, `checkedField="supplier_id"` contract (“ok”, then “perfetto continua”). Reuse the external check-column implementation: radio presentation, scalar ID in the parent Data record, no Boolean added to supplier rows, no clearing on filtering or partial-store paging, no toggle-off on the selected radio. No automatic remote save.


Chart playback presentation — 2026-11-05. Owner: “mettiamo magari icone tipo play e stop classici e migliora l’aspetto grafico”. The shared ChartPane timeline uses existing icon-only buttons: a stateful Play/Pause toggle and Stop (pause and return to the first period), accessible names/tooltips and the standard theme tokens. Existing timePlaying/timeIndex fields and action bindings remain authoritative. No example-local button styling, icon framework or additional state is introduced. Stable IDs retain the time-play suffix; time-stop follows that convention.


Temporal step controls — 2026-11-05. Owner: “metterei anche due frecce per avanzare o tornare indietro di un periodo, senza dover usare lo slider”. Shared ChartPane adds Previous period / Next period icon buttons, one configured period per click, pausing playback like manual slider input. Controls disable at the corresponding boundary; no wrap or skip of empty periods. IDs time-previous/time-next follow existing time-play/time-stop. Derived timeAtEnd uses the existing time prefix and Source dataFormula so changes to either index or range update the end control.


Australian geographic drill-down — 2026-11-05. Owner: “ok procedi” after the proposal for an Australia → State → suburb gallery demo, reusable map selection/loading, retained measure/filters/period and explicit unmatched-locality reporting. Bounded connected work includes the examples page and read-only host provider; SAL 2021 geometries load per selected State. Shared chartView exposes selectedTerritory, a two-way territory key written on a 2D map click, carried through ChartPane configuration. ECharts and Plotly translate their map click events; non-map engines acquire no new capability. selectedTerritory follows selected/key and existing map configuration naming; internal onTerritorySelect is the adapter callback. Geographic data matching uses exact suburb + State names only; unmatched/ambiguous names remain visible, never silently assigned. SQL aggregation and geographic preparation remain upstream, with no business math in core, dependency edits or publication.


Geographic values and overlaid bars — 2026-11-05. Owner confirms “si” to repairing/verifying map colors, showing values as zoom permits and adding overlaid 3D bars. Shared mapLabelMode (none/name/value/nameValue, default value) follows mapLabelField; label collision handling is rendering-only. mapBar3D/render_mapBar3D follows map3D/render_map3D and bar3D; ECharts GL implements geographic bars, while the native-only Plotly boundary remains unchanged. chartMapAnchors derives display anchors inside polygon geometry, shared with map labels. Multiple selected measures use adjacent bars, their configured colors and one common height scale. No source measure aggregation or coordinate changes in Data.

Owner answers “opzione in config” to the explicit proposal for an invisible graphic range reference because ECharts GL's native geo3D altitude range starts at data minimum. mapBarScale (zero/extent, default zero) exposes that decision. A silent, invisible renderer-owned scatter3D reference fixes zero/full range or data extent, including stable temporal domains; it is excluded from tooltip and legend and never enters the Data Bag. This is a bounded exception to §13 for this documented engine limitation, not permission for other workarounds.


FrameGrid chart composition — 2026-11-05: chart follows searchOn's declarative option role; chart_* uses the established component-prefixed authoring convention. The reserved ._chart Data path belongs to the frame datapath. chartPane configDefaults names an initial configuration Bag; fields follow the existing chart configuration vocabulary. This is initialization, not a second live state store. Owner confirmation: “chart=True o il tipo e le opzioni chart_*, tutto nella Bag della frameGrid”.


Drawing toolbar presentation — 2026-11-05. Owner requests “la barra dei toll puo stare in verticale a sinistra” and “l'ide per i tipi non conoscut bon dovrebbe dare nulla”, together with improved color selection. Reuse menu orientation=vertical and Source button/SVG color swatches bound to the existing drawingState color. No new component, state or public API name. Unsupported extensions do not open an IDE document; .ant.tytx remains a companion accessed through its image.


Compact drawing toolbar — 2026-11-05. Owner “eh si” confirms a narrow uniform icon toolbar, single color indicator opening a palette, stroke preview opening a size menu, and delete at the bottom. Existing menu/menuline submenus and existing color/size bindings implement this presentation; no new API or state. This supersedes the permanently exposed swatches and inputs.


Audio sample chart input — 2026-11-05. Owner confirms “ok” to the shared chart input for numeric arrays and sample interval metadata. ChartView reuses storepath with explicit rowMode="samples"; sampleStep (positive, default 1) and sampleStart (finite, default 0) define X = start + index * step. The array remains the value of one Data node. captionField and the single valueFields name identify the virtual X/Y columns. ChartSampleView follows ChartDataView naming and exposes the existing renderer view protocol without Bag nodes. No grid filters, temporal playback or ChartPane configurator is claimed for this bounded input. Existing row modes and engine adapters remain unchanged.


Stable audio chart axes — 2026-11-05. Owner: “gli assi non dovrebbero cambiare : se non no si legge nulla”. Sample input adds optional paired sampleMin/sampleMax real read bindings, following sampleStep/sampleStart naming. When configured, the existing shared domain contract fixes the measure extent and derives X only from sample count, step and start. No per-frame amplitude autoscaling. Audio gallery sets waveform -1/+1 and spectrum minimumDb/0; FFT or sample-rate changes may update X. Other chart modes and absent bounds retain their existing behavior.


### Reserved system Data namespace — owner, 2026-11-05

The owner approved proceeding with the general system-path migration after the
DeviceHandler audit ("possiamo procedere"). System-owned root Data now uses
`_gramlot`: device state is `_gramlot.device` and generated drawing state is
`_gramlot.drawing`; generated grid structure/filter state uses `_gramlot.grid`. This supersedes the earlier `gramlot.device` Data reservation.
Superseded for the grid on 2026-11-08 (plan symbolic-references p4): the grid structure and
column filter state live in the grid's private area `_gramlot.workspace.<name>` (`#WORKSPACE`
naming rule, name derived from the grid node), at `.struct` and `.columnFilter`.
Superseded for the drawing on 2026-11-08 (plan symbolic-references p7): the drawingPane tool state
lives in the drawingPane node's private area `_gramlot.workspace.<name>`; `_gramlot.drawing` is no longer written.
Update producers and consumer bindings together; do not introduce aliases.
The JavaScript runtime object, native bridge protocol/plugin names and persistent
storage keys are unchanged. The proposed Inspector root-node exclusion remains
a future possibility, explicitly not part of this implementation.


### Standard server collections — 2026-11-05

Owner: "è un compito da gramlot server", then "parti". GramlotServer owns
standard collection availability for every site; page/host collections add custom
packages. `standard_collections` (Python) and generated `standardCollections`
(JavaScript) follow the existing collection vocabulary. The packaged
`collections/standard.json` inventory drives both distributions. Experimental
selection_trial is outside the standard set; no Invoice integration is included.

`standardCollectionAssets()` (since 2026-11-08 `collectionAssets()`, below) exposes the packaged standard entry URL/file pairs
through the existing server assets API; adapters retain artifact hash validation.
The generated JavaScript inventory lives in `dist/standard-collections.js`.

Grid row formulas and totals — 2026-11-06 (intermediate PoC port approved by the
owner in GC-070). `GridFormulas` / `grid-formulas.js` and `GridFooter` /
`grid-footer.js` follow the GridStructure/GridHeaderInteraction collaborator
class/file conventions. Authoring names `formula`, `formula_<name>`,
`calculated`, `hidden`, `totalize`, `footer`, `footer_value` and
`footer_format` keep the legacy GenroPy spelling. The grid element's
`formulaErrors` getter and the collection notice fields `event`/`field` follow
the existing camelCase property convention. `struct.<field>.formula` is the
activation name of an inline struct formula on the grid Source node, following
the dotted `ask._if` code-attribute names. These names add no public proxy.

`GridFooter.errors` and the grid element's `totalErrors` getter follow
`formulaErrors`. The column grammar metadata `keywordPattern` (regular
expression of the extra keywords an element accepts, `formula_<identifier>`)
follows the existing camelCase `_meta` keys (`gridStruct`, `bagStruct`).

The grid cell/row-header class `filtered-numbering` and the theme variable
`--gramlot-grid-filtered-numbering-background` follow the kebab-case class and
`--gramlot-grid-<role>` token conventions.

Composite widgets — owner, 2026-11-06: "lasciamo stare: framegrid è troppo
comodo: direi che l'indirizzamento parametri è come nel legacy a buon senso
ovvero con liste (ad esempio footer è di grid) e posso forzare con prefissi
frame e grid se non mi va bene". Convention for a composite helper that builds
an outer and an inner widget (first case: frameGrid = framePane + grid): an
unprefixed keyword goes to the inner widget when it is one of the inner
widget's declared parameters (read from its grammar, never a hand-written
list) and the outer widget does not also accept it; everything else goes to
the outer widget. Forcing prefixes are named after the widgets: `grid_<name>`
and `frame_<name>` force any attribute onto that node, prefix removed. A name
given twice, or a prefixed name of an attribute the helper composes itself, is
an error. Python and JavaScript
helpers route identically.

Grid toolbar commands — owner, 2026-11-06: "Sì, conferma". The grid collection
owns the command namespace `grid` (one collection owns a namespace, GC-225-005).
Command names follow the legacy frameGrid slot names: `grid:export`,
`grid:printRows`, `grid:lineNumbers` (legacy context-menu "Toggle line number",
showLineNumber) and `grid:addrow`; each publish topic repeats the command name.
frameGrid switches keep the legacy slot names (`export`, `printRows`,
`advancedTools`, `addrow`, `addrow_defaults`, `gridsemaphore`).
`GridTools` / `grid-tools.js` and `registerGridCommands` follow the existing
collaborator class/file and registerCommands hook conventions. The print frame
class `gramlot-grid-print` follows the `gramlot-grid-toolbar` class convention.

`EditingSession.registerDerived(match)` declares derived values (grid formula
results, published totals) that are never changes; it follows the existing
`registerNavigator`/`registerValidationSource` method convention.

Grid row selection — owner, 2026-11-06: "va assolutamente aggiunta la selezione
multipla che è abilitata da una modalità di selezione no select single e multi",
then "Sì, conferma" to the specification. Authoring names keep the legacy
spelling: `selectionMode` (`none`/`single`/`multi`), `selectedId`,
`selectedIndex`, `selectedLabel`, `selectedPkeys`, `selectedRowidx`,
`selectedNodes`, `selectedRowData`, `selected_<field>`,
`.selectionLength` (written when the grid has a datapath context) and the topic `onSelectedRow`. Commands `grid:duprow` and
`grid:delrow` follow the legacy slot names. `GridSelection` /
`grid-selection.js` follows the collaborator class/file convention; the row part
`selected-row` follows the `<role>` part convention.
The selected-row theme variable `--gramlot-grid-selected-background` follows the
`--gramlot-grid-<role>` token convention.

Declared parameter families — 2026-11-06, applying the composite routing rule
("the list is what the grid declares"): a component may declare a parameter
family as `_meta.parameterPattern` (grid: `^selected_[A-Za-z_][A-Za-z0-9_]*$`).
Composite helpers route unprefixed keywords matching it like declared
parameters. Unlike the column's `_meta.keywordPattern`, it does not restrict the
component's other attributes, because the grid keeps generic HTML/style
attributes. The name follows the existing camelCase `_meta` keys.

Grid export formats — owner, 2026-11-06: "farei csv, json, xml e possibilmente
excel" and "Sì, con TYTX". `grid:export` takes the command parameter `format`
(`csv`, `json`, `tytx`, `xml`, `xlsx`, the file extensions); menu captions are
CSV, JSON, TYTX, XML and Excel. The frameGrid switch `export` keeps its name and
accepts True or a comma-separated format list, following the `searchOn` list
convention. `EXPORT_FORMATS` follows the existing upper-case constant
convention. The XML root `GenRoBag` is the legacy GenroPy root element. The
license assets `writeExcelFileLicense` and `fflateLicense` follow the charts
collection `<engine>License` asset names.

### Named dataBinder connections — 2026-11-08

Plan symbolic-references p6 (design `client-databinder-design`, phases 1-3). The
registry place, the reserved attribute and keeping `server_path` are implementation
choices open to owner review (plan p6 records them as such).

- `connection` (dataBinder attribute, both `binding.json` copies, same spelling in
  Python and JavaScript): the literal name of the store; it follows the existing
  vocabulary of `PageStoreConnection`. `server_path` keeps its name.
- `gramlot.rpc.connection(name)`, `registerConnection(name, port)`,
  `unregisterConnection(name)` and the member `connections`: the registry of named
  connections on the proxy that already holds the PageStore channel as transport.
  The verbs follow `FrameMessages.registerChannel`/`unregisterChannel` (§010,
  unified family protocol); `connections` follows `remoteRequests`.
- `MessagePortConnection` (`message-port-connection.js`) and `MessagePortStore`
  (`message-port-store.js`): the kind of channel before the word, as
  `HttpTransport`/`WorkerTransport` (§010, server adapter row); `Connection` and
  `Store` are the words of `PageStoreConnection` and `PageStore`. The file is
  named after the class (§010, Files). `messageText` names what it returns.
  States `waiting`, `open`, `closed` describe the port.
- Protocol messages keep the PageStore operations (`subscribe`, `unsubscribe`,
  `change`, `snapshot`) and add `closed` (already the PageStore close operation)
  and `error` (the existing RPC field name).
- `_inspector`: the reserved attribute of the inspector's projection nodes. Rule:
  a reserved name not authored by applications starts with an underscore followed
  by the name of its owner (`_meta` of genro-builders, `_gramlot` system Data
  root); the owner is the inspector tool, whose vocabulary is `inspector`
  (`InspectorConnection`, Logic group `inspector`, §030/§035).
- `target` (the inspector's connection name and Data path `target.data`,
  `target.source`): the tool's existing word for the inspected page (`targets`,
  `selectedTarget`, target records, §035).

External tree store, superseded — 2026-11-08: the 2026-11-04 entry for `treeStore`
and `setTreeStore` (a Source-node reference to an external Bag) is withdrawn. Owner
decision d-scope, 2026-11-07: "setTreeStore con un Bag oggetto sparisce". A tree
reads its store only at `storepath`; the inspector keeps copies in its own Data
through the named connection above. The runtime's `treeStore(node)` remains the
reader of `storepath` for the tree context.

### Node internal state `_internal` — owner, 2026-11-09

Owner: "mettere nei source node di gramlot un ._internal che è un object che tiene lo
stato interno al nodo e che non è reattivo e non deve essere visto dall'utente";
confirmed "ok". The name `_internal` is the owner's.

- Component state an author may read or bind goes to the node's private area
  `#WORKSPACE` in Data.
- Internal, non-reactive state of a Source node goes to `node._internal`, a plain
  object defined on `GramlotBuilderBagNode` (`js/src/builder/source.js`) and created
  on first read. Writing it fires no Source event and no rebind. It is not an
  attribute, not Data and not serialized with Source; authors do not use it.
- `_internal` holds plain values only: strings, numbers, booleans, null, and plain
  objects/arrays of those. Never a Bag, BagNode or DOM node: data and structure are
  reached by address.
- Python Source nodes have no `_internal`: it is browser runtime state.
- First user: the checkBoxText typed-description draft, `node._internal.draft`
  (`{text, value}`).
- Second user (owner, 2026-11-09: "Sì, spostalo"): the form field draft text,
  `node._internal.formDraft`, formerly the node property `formDraft`.
- Addition 2026-11-09 (owner: "Sì, ammettile"): `_internal` also admits component
  helper instances, on one condition: the instance holds no Bag, BagNode or Source
  node in its fields; it reaches Data and structure only by address (only the root
  Data is held, everything else by path). Legacy precedent: GenroPy
  `sourceNode.gnrwdg`. Moved from ad-hoc node properties under this condition:
  `node._internal.gridCollectionView` (BagCollectionView; its BagCollectionStore
  keeps the root Data and the path), `node._internal.gridSearch` (GridSearch) and
  `node._internal.gridRowLayout` (GridRowLayout). `drawingController` and
  `gridColumnFilters` stay node properties: DrawingPane keeps its source context,
  whose `sourceNode` is the drawingPane Source node, and GridColumnFilters keeps
  the Source nodes of its popup pane, frame grid, search box and date fields.
- Addition (owner, 2026-11-09, "Sì, è ammesso"): a component's own Source node,
  held in its source context (`context.sourceNode`), does not break the condition.
  `drawingController` moved to `node._internal.drawingController` on the toolbar
  Source node; its menu actions read `this.parentBag.parentNode._internal.drawingController`.
  `gridColumnFilters` stays a node property: it keeps child Source nodes.
- Addition (owner, 2026-11-09, "Sì, converti"): GridColumnFilters reaches the
  Source nodes of its popup by childname at the moment of use, through
  `getChild` on the grid Source node (`context.sourceNode`): the pane it builds
  is `columnFilter`, below it `frame` (the frame grid), `frame/search` (the search
  box inside the named frame) and `from`/`to` (the two date fields). It holds no
  child Source node in its fields. `gridColumnFilters` moved to
  `node._internal.gridColumnFilters` on the action bar Source node; its menu
  actions read `this.parentBag.parentNode._internal.gridColumnFilters`.
- Addition (owner, 2026-11-09, "ok"): the ad-hoc non-enumerable Source-node
  properties `indexContext`, `ideContext` and `fileSystemController` moved to
  `node._internal.indexContext`, `node._internal.ideContext` and
  `node._internal.fileSystemController`.
- Coherence review, 2026-11-10 (implementation choices open to owner review, under
  the helper condition above): the module-level WeakMaps of chat and the visual
  editor moved to `_internal`. Chat keeps its rendered rows as plain values in
  `node._internal.chatRows` on the message list Source node and compares a message
  by its text or Source TYTX, so a message Source changed in place renders again.
  The visual editor keeps its SourcePicker in `node._internal.canvasSelection` and
  its VisualEditorCanvas in `node._internal.canvasDocument` on the editor Source
  node. SourcePicker receives the Source root and the path of the preview root
  (`source`, `path`) and resolves the root at each use; VisualEditorCanvas uses the
  design node only while mounting.
- Held Bags (owner, 2026-11-10: "basta che non abbia parent. se ha parent significa
  che sto passando una sub bag"): a parentless Bag, such as a Source-literal value
  (chartPane `configDefaults`), may be held and copied. A dtype 'X' component
  parameter whose value is a Bag with a parent is projected as null in the
  renderer's resolved attributes, so `element.parameters`, the renderer record and
  the ControlAdapter never hold it; the component reads it at its address. Grid
  `edit` options follow the same rule with an explicit error. Python has no
  runtime projection of component parameters.

### Derived values `_dv_` — owner, 2026-11-10

Owner: "usare una regola sui nomi che sono derivati: _dv_displayedValue ad esempio e
tutti i _dv_ sono esclusi"; confirmed "si".

- Every Data attribute whose name starts with `_dv_` is a derived value. It never
  counts as a change of an EditingSession, without any registration: `isDerived`
  returns true for `<path>?<attribute>` when the attribute starts with `_dv_`.
  `registerDerived` stays for path-based derived values (grid formulas, totals).
- Reserved name rule: underscore followed by the owner word, as `_meta` and
  `_inspector`; the owner word is `dv` (derived value).
- Rename: the choice-field caption attribute `_displayedValue` becomes
  `_dv_displayedValue` (written by `selectionDisplay` in `js/src/view/controls.js`).
- Legacy: GenroPy excluded `_displayedValue` by name in `genro_frm.js:1952`
  (`kw.changedAttr!='_displayedValue'`); the prefix generalises that exclusion.

### Non-component runtimes by address — 2026-11-09

Plan symbolic-references, phase "Runtime che non sono componenti"; owner decision
d-scope, 2026-11-07: "Sì, senza eccezioni: index page, IDE, DeviceHandler inclusi".
The names below are implementation choices, open to owner review.

- `mountIndexPage` option `state`: the name stays; its value becomes the absolute
  Data path of the index state (default `root.absDatapath('.')`), as a `^` pointer
  keeps its name and travels as an address (decision d-pointer). It supersedes the
  2026-10-18 entry where the gallery passed the `galleryIndex` Bag through this option.
- Index entry `paneLabel`: the label of the entry's contentPane in the tabs, from the
  existing words *pane* (contentPane) and *label* (node label). `entry.pane` and
  `entry.node` keep their names and become getters that read the panel by
  `paneLabel` and the navigation node by `path` on each access.
- DeviceHandler: `#deviceNode(name)` reads `_gramlot.device.<name>` at each use;
  `#receive(change)` is the recipient of one Data router registration with
  `subtree:true` on `_gramlot.device`, replacing the root subscription
  `gramlot.device`. The public `resolvers` Map is removed; `resolver(name)` reads
  `node.resolver` at the device path.
- IdeDocuments: `#observeAnnotations(key)` registers the annotations path of an image
  document; `#registrations` holds the registrations by document key.
- `windowSelection` keeps no inbox Bag: a reply is the frame read at the `inbox`
  address whose `request_id` equals the pending request.

### Bag parameters read by address — 2026-11-09

Plan symbolic-references, final check; owner, 2026-11-09: "Sì, converti". A `^`
parameter of dtype `X` is read at the address of its original attribute
(`attrDatapath` + `getStaticData`) at the moment of use, as `seriesOptions` of the
charts; the projection `this.parameters` is no longer read for these values. The
subtree registration of the `X` parameter keeps projecting the component on a change
inside the Bag and on a replacement at the address. A literal Bag in place of the
pointer is rejected as "not a Data path".

- grid `windowInfo`: read in `#windowInfo()` at each window draw and for the cell
  editor's `store().window`.
- tree `favorites`: read in `#favorites()` when the tree draws and by `#rowItem`;
  `labelState`: read for each label callback call, passed as `state`.
- rowActions `state`: read for each `actionState` call, passed as `state`.
- comboBox `store`: comboBox gains `sourceContext`; its `loadChoices` reads the store
  at the address and hands it to the shared `localChoices` loader for that call.
  `#storeSource` (from *store* and the existing `choiceSource`) holds `{path}` and is
  renewed when a Data change reaches the path, so the editor reloads its choices.
- drawingPane `annotations`: already read by address since 2026-11-09 (`6ea03bde`);
  no projection read remained.

<a id="gc-225-shared-modules-20261107"></a>
### Shared modules of prepared collections — 2026-11-07

Issue gramlot-org/gramlot#82, phase 1 (GC-325 §155). The core export
`sharedModules` and its module `js/src/shared-modules.js` follow the "Helper
modules" row of §010: the module is named after what it holds. Keys are import
specifiers: the package name for a library, the `./` path relative to `js/src`
for a runtime module. The generator's internal esbuild namespace
`shared-module` follows the existing `collection-authoring` and
`collection-resources` namespaces. Chosen in implementation; the export is
public API and waits for owner confirmation.

<a id="gc-225-third-party-libraries-20261107"></a>
### Third-party libraries on first use — 2026-11-07

Issue gramlot-org/gramlot#82, phase 2 (GC-325 §160). The module
`js/src/libraries.js` and its export `libraries` follow the "Helper modules" row of
§010: the module is named after what it holds, as `shared-modules.js`. `loadLibrary`
follows the `load<Thing>` functions of the code (`loadServerAdapter`, `loadMarkdown`).
Entry names follow the charts collection `<engine>License` asset names without the
suffix: `echarts`, `echartsGl`, `uplot`, `plotly`, `vega`, `writeExcelFile`; `uplotStyle`
names the CSS of uPlot; `jodit`, `codemirror`, `prosemirror`, `typst` name the engine
libraries. The server option `library_source`/`librarySource` and its values `cdn` and
`local` follow the snake/camel option convention of `css_theme`/`cssTheme`. The DOM
marker `data-gramlot-library-source` follows the `data-gramlot-<name>` markers
(`data-gramlot-touch`). `content_security_policy`/`contentSecurityPolicy` takes the name
of the adapter option it serves; `library_origins`/`libraryOrigins` is a read-only
property. No proxy is added: components read the source from their document. Chosen
in implementation; the exports and the server option are public API and wait for
owner confirmation.

### Tray automatic arrangement — 2026-11-06

Owner decisions d-auto-arrange and d-auto-size (meeting-room proposal, 2026-11-06):
trayPane parameter `autoArrange` (B, twoWay, default false) and `autoSize`
(B, read, default false); child option `aspectRatio` (N, nullable, default null =
free) beside `minWidth`/`minHeight`. Parameter names follow the camelCase
component parameters gridStep/gridVisible/rotationStep. Arrangement writes the
existing `left`/`top` (and `width`/`height` with autoSize) row fields; no new row
field. A user move or resize writes `autoArrange=false` through the existing
writeParameter; trayPane becomes a sourceContext component for this. The private
pure helper `arrangeGrid` lives in `tray-geometry.js` beside `contactFraction`.
The cell gap reuses `gridStep` (implementation choice open for owner review); no
gap parameter is introduced.

### Window without title bar — 2026-11-06

Owner decision (RtcMeeting tiles, 2026-11-06): one bar per tile window; floatingPane
gets an option to omit its own title bar, the framePane top region then moves the
window, and `collapsed`/`maximized` also apply to a docked floatingPane.
floatingPane `titlebar` (B, read, default true) reuses the existing name of the part
it controls: `WindowSurface.titlebar`, the window element's `titlebar` getter and
the `.titlebar` CSS class. Boolean component parameters name the part they show
without a prefix, like grid `rowHeaders`; `false` omits it. The default
keeps today's behaviour. The internal `--collapsed-height` custom property follows
the unprefixed private variables of the border engine (`--region-splitter`); the
internal `content` option of WindowSurface names the window's framePane child.
The parameter name is an implementation choice open for owner review.

### Detachable window — 2026-11-06

floatingPane `detachable` (B, read, default false) reuses the existing boolean
of the same behaviour in tabContainer children and borderContainer regions
(“can be pulled out into a floating window”); `false` keeps today's behaviour.
Pulling a docked window out by its bar detaches it; double click on the bar
toggles docked. While docked the title bar is hidden, so the framePane top region
is the move handle (as with `titlebar=false`). `docked` becomes twoWay like
`collapsed` and `maximized`: the window writes the state the user gives it.
Undocking also writes `width`/`height`, and a geometry value the window wrote
itself is not treated as a new placement when it comes back through Data
(internal `#written`). The 6 px threshold is the internal constant
`DETACH_DISTANCE`. chatMessages gains the custom property `--gramlot-chat-padding`,
named like `--gramlot-chat-bubble`. Owner decisions of the meeting work,
2026-11-06; the names are implementation choices open for owner review.

### Child parameter offered to the parent — 2026-11-06

A component parameter spec may carry the key `childParameter`, derived from the
existing descriptor field `childParameters`. html.js offers the child's value (or
its default when the Source omits it) to a parent child parameter of the same
name; the child keeps the value for its own projection. A tile with a default
`aspectRatio` thus gives a trayPane parent its shape without the author writing
it. The flag is opt-in because floatingPane `closable`/`title` defaults would
otherwise change trayPane and tab behaviour. Implementation choice open for owner
review.

### Drawing surface without an image — 2026-11-06

drawingPane `aspectRatio` (R, nullable, default null) sets the ratio
(width/height) of the 1000 units high surface used when there is no image, so a
transparent drawing layer can match a video below it. `toolbar` (B, read, default
true) omits the tool menu when false; the drawing state still exists. Both follow
the camelCase parameter names of the components (`aspectRatio` as in trayPane
children). The custom property `--gramlot-drawing-background` follows
`--gramlot-chat-padding`. Implementation choices open for owner review.

### Exports for collections prepared outside the core — 2026-11-08

A collection prepared in another package can import only what `@gramlot/gramlot`
exports. `@gramlot/gramlot/components` now also exports `Container`, the base of
container components, and `@gramlot/gramlot` exports `randomId`. The exported
names are the existing module names. `components/container.js` joins
`sharedModules`, since the components entry now imports it and the generator
refuses a collection that bundles a runtime module missing from the table.
First consumer: the gramlot-webrtc collection. Public API awaiting owner
confirmation.

<a id="gc-225-runtime-size-20261108"></a>
### Runtime size, issue #84 — 2026-11-08

Owner decisions of 2026-11-08 on gramlot-org/gramlot#84 (decimal.js stays, no
xmldom in the browser runtime, typst out of the standard set). Names applied:

- The JS descriptor of the core collection `typst` is the default export of the
  package export `@gramlot/gramlot/collections/typst` (file
  `js/dist/collections/typst.js`). The path mirrors the Python module
  `gramlot.collections.typst`, by the Python/JS spelling row of §010; the default
  export takes the place of the Python attribute `mygramlot`, as the generated
  `descriptor.js` files of gramlot-examples do.
- The inventory `src/gramlot/collections/declared.json`, the Python function
  `declared_collections()` (`gramlot.collection`), the build list `declaredNames`
  (`js/scripts/build-runtime.mjs`) and the tuple `DECLARED`
  (`scripts/generate_widget_reference.py`) name the core collections that a page
  declares, after the Page attribute `gramlots`; they mirror `standard.json`,
  `standard_collections()` and `standardNames`.
- The bootstrap import map entry `@gramlot/gramlot/collections/<name>` repeats the
  package export path of the descriptor; in the browser it points at the collection
  module, as `@gramlot/gramlot/page` points at the runtime.
- `collectionAssets()` (`@gramlot/gramlot/server`) replaces `standardCollectionAssets()`
  without alias: it lists the entry files of every collection the core packages,
  standard and declared, so a JS host serves a declared `typst` as Python reads it
  from its package. The name drops the qualifier that no longer holds, following the
  "Helper modules" row of §010 (named after what it holds). The generated inventory
  `js/dist/declared-collections.js` with export `declaredCollections` follows
  `dist/standard-collections.js` and `standardCollections`; it is internal.
- The esbuild namespace `absent-package` and the table `absentPackages`
  (`js/scripts/runtime-options.mjs`) follow the `shared-module` namespace and the
  `sharedModules` table: named after what they hold.

Chosen in implementation; the package export, `collectionAssets()`,
`declared_collections()` and the import map entry are public API and wait for owner
confirmation. gramlot-js-server applies the same
`absentPackagePlugin` to the window runtime of its exports.

<a id="gc-225-runtime-bundle-20261114"></a>
### One runtime bundle with the standard collections — 2026-11-14

Issue gramlot-org/gramlot#82 (GC-325 §165). Names applied:

- `bundledCollections` and its module `js/src/bundled-collections.js` follow
  `standardCollections`/`declaredCollections`: named after what they hold.
- The import specifier `@gramlot/libraries/<name>` follows `@gramlot/collections/<name>`;
  `<name>` is the key of the `libraries` manifest. The artifact folder
  `assets/libraries/` follows `assets/modules/` and `assets/files/`.
- `library_modules` / `libraryModules` of `GramlotServer` and the descriptor field
  `libraries` follow the snake/camel convention and the `libraries` manifest.
- The manifest entry `markdownIt` follows `writeExcelFile`: the npm package name in
  camelCase. The esbuild plugin `library-module` follows `absent-package`.
- The generated module `js/dist/standard-grammar.js` and its export `standardGrammar`
  follow `dist/standard-collections.js` / `standardCollections`. The static
  `SourceHandler.pageBuilder` names what it returns, as `GramlotServer.environmentPage`.

Chosen in implementation; the export, the import map entry and the descriptor field
are public API and wait for owner confirmation.

<a id="gc-225-build-plugins-20261115"></a>
### Runtime build plugins as a package export — 2026-11-15

Owner "vai così" (2026-11-15), after gramlot-serverless 0.3.31 failed to bundle the core
0.3.38 sources: since 0.3.38 the package entry imports every standard collection, and a
host bundle without the library plugin reaches the CSS of xterm, jodit and uPlot. The two
esbuild plugins of the runtime build move from `js/scripts/runtime-options.mjs` to
`js/src/build-plugins.js`, package export `@gramlot/gramlot/build-plugins`, Node only.
The module is named after what it holds (row "Helper modules"); the exported names are
the existing `absentPackagePlugin` and `libraryPlugin`; the type `BuildPlugin` of the
declaration file follows the esbuild name `Plugin`. `runtime-options.mjs` imports them.
Public API awaiting owner confirmation of the names.


<a id="gc-225-tab-bar"></a>
### IndexPage tab bar — 2026-11-26

Owner confirmed “tab bar ok” and “ok” to the IndexPage trial using
`tabMode="tabBar"`. The presentation element follows the layout tag convention,
`<gramlot-tab-bar>`. Pages author the existing `tabContainer` and its
`contentPane` children. Selection and closure use their existing contract.

Tree section presentation uses the Bag node attribute `section`, following the existing per-node flags `loop` and `category`. A section branch displays its children under a caption, with the original tree selection and paths.

<a id="gc-225-expand-in-bar"></a>

### Toolbar submenu expansion — 2026-11-29

Owner confirmed the lower-camel-case menuline parameter `expandInBar`. Its finite numeric value orders the transition from inline children to the ordinary submenu opener. The private presentation markers `data-menu-expanded` (line) and `data-menu-inline` (submenu) follow the existing menu layout marker convention.

<a id="gc-225-toolbar-appearance"></a>

### Toolbar appearance and placement — 2026-11-29

The owner approved iconColor and iconOpacity on the frame, menu and occurrence, and badge and badge_color following tab metadata. showTooltip is a menu visibility flag. Existing tooltip, labelPosition, region, menuline and spacer describe hover text, labels, placement, dividers and spacing. A direct frame menu uses region as a read binding.

Range presentation, 2026-11-29. Owner: “rendi opzionali sia lo stile sottile sia il valore sulla manopola”. HorizontalSlider and VerticalSlider share the read-bound booleans `thin` and `showValue`, both initially false. The latter follows the existing showTooltip visibility convention. A menu line may bind its existing caption to the scale displayed by a zoom command.

Input range views, 2026-11-29. Owner confirmed the rotary knob trial and requested “uno slider che pero usi le stelline come da valutazione”. Use `knob` / `gramlot-knob` and `starRating` / `gramlot-star-rating`, in the inputs collection. Both use the existing numeric value and live binding contract.

Tab child presentation, 2026-12-01. Owner request in Gramlot #139: the tab panes get `caption_color` and `tab_align`. Both follow `badge_color` and `icon_color` (parent-owned tab metadata, read binding). Owner confirmed `tab_align` (enum start|end, default start) instead of `tabAlign`: a nested tabContainer keeps its own `tabAlign`. The internal marker `data-tab-align="end"` on the tab entry drives the CSS order and the flexible space.

<a id="gc-225-editor-frame"></a>

### Editor frame and htmlEditor toolbar — 2026-12-01

Issue gramlot-org/gramlot#145. The owner asked for one complete editor with one external name: “a me interessa avere un unico nome esterno per questo completo. poi posso nascondere la toolbar (potrei avere anche altre toolbar laterali o sotto se servono)”. The owner confirmed the frame design with “si esatto” and asked the same model for the other editors: “anche il markdown e il codemirror e il typst insomma cercherei di standardizzare”.

- `htmlEditor` is a builder container in Python and JavaScript, as `frameGrid`. It returns a `framePane`.
- `htmlEditorCanvas` / `gramlot-html-editor-canvas` is the editing area in the frame center, with node label `canvas`. It follows `VisualEditorCanvas`. It is internal: authors write `htmlEditor`.
- `toolbar` is the boolean container keyword that omits `top.bar`. The toolbar node label `bar` keeps the existing `framePane.toolbar` accessor. Since 2026-12-02 it also takes a list of entries (see the markdownEditor entry below).
- `canvas_` forces an attribute to the canvas, as `grid_` does for `frameGrid`. `frame_` keeps its meaning.
- The command namespace `htmlEditor` takes the container name, as `grid` does. Command names are the Jodit control names (`ul`, `hr`, `selectall`); `color` is the Jodit `brush` control.
- `EditorCommands` (`editor-commands.js`) names the shared canvas helper. It subscribes to the command topics and writes `checked` and `disabled` on the namespace menulines of its frame. `editorStateChanged` and `commandAnchor` are canvas methods; `execute` and `commandState` are engine methods.
- `editorFrame` (JS) and `_editor_frame` (Python) compose the frame for every editor. `frameRoute` / `_frame_route` is the routing rule of `frameGrid` and of the editor frames.
- New shared icons: `paragraph`, `bold`, `italic`, `underline`, `strikethrough`, `eraser`, `list-bulleted`, `list-numbered`, `indent`, `outdent`, `align-left`, `align-center`, `align-right`, `align-justify`, `image`, `horizontal-rule`, `select-all`. They follow the noun-qualifier form of `panel-left` and `sort-ascending`.

<a id="gc-225-markdown-editor-frame"></a>

### markdownEditor frame and commands — 2026-12-02

Issue gramlot-org/gramlot#184. The owner asked the editor frame model for the Markdown editor on 2026-12-01: “anche il markdown e il codemirror e il typst insomma cercherei di standardizzare”. The release coordinator gave the scope on 2026-12-02: the htmlEditor design, translated to ProseMirror. These names apply the rules of the htmlEditor entry above.

- `markdownEditor` is a builder container in Python and JavaScript. It returns a `framePane`, as `htmlEditor` does.
- `markdownEditorCanvas` / `gramlot-markdown-editor-canvas` is the internal editing area in the frame center, with node label `canvas`.
- The command namespace `markdownEditor` takes the container name. A command with the same effect as an htmlEditor command takes the htmlEditor name: `undo`, `redo`, `paragraph` (parameter `tag`), `bold`, `italic`, `ul`, `ol`, `outdent`, `indent`, `link`, `image`, `hr`. `code` is the ProseMirror mark name of inline code. The `tag` values are the HTML tags of the blocks: `p`, `h1`–`h6`, `blockquote`, `pre`.
- `MARKDOWN_EDITOR_COMMANDS`, `MARKDOWN_EDITOR_BLOCKS`, `MARKDOWN_EDITOR_TOOLBAR`, `registerMarkdownEditorCommands` and `markdownEditorToolbar` (`markdown-editor-commands.js`) translate the htmlEditor names. Python uses the same constants and `markdown_editor_toolbar`.
- The engine keeps its ProseMirror view internal. The commands are the public API.
- Toolbar configuration, owner 2026-12-02: “va bene la proposta, una sola barra con i gruppi”. The `toolbar` keyword of `htmlEditor` and `markdownEditor` is `True` (standard toolbar), `False` (no toolbar) or a list of entries: a group name, a command name or `-`. All entries go in the one bar `top.bar`, with one divider between a group and its neighbours. Group names: htmlEditor `history`, `format`, `lists`, `insert`, `tools`; markdownEditor `history`, `block`, `marks`, `lists`, `insert`. `editorToolbar` (`editor-toolbar.js`) and `editor_toolbar` (Python) compose the lines from an editor description (`HTML_EDITOR`, `MARKDOWN_EDITOR`) with `namespace`, `commands`, `groups`, `submenus` and `choices`. `*_EDITOR_GROUPS` hold the groups; `*_EDITOR_TOOLBAR` is the list of standard groups.

<a id="gc-225-first-trial"></a>

### Names of the first trial of the new galleries — 2026-12-06

Issue gramlot-org/gramlot-py-server#47. The names below are in the code of the trial branch. They entered the code before this entry: this entry records them after the fact. Amendments 11.110–11.123 of the constitution hold the decisions.

Names that the owner gave in words:

- `gramlot.addProxy(name, object)` and `gramlot.clearProxy(name)`. Owner, 2026-12-05: “gramlot.addProxy('foo', fooobjcet)”, “se mettimao clearProxy possiamo fare sia override totale che incrementale”. The path of a method is `gramlot.foo.calcola` (amendment 11.116).
- `gramlot.frameManager` is the proxy of `MultiFramePage`. Owner, 2026-12-06: “oppure opuo essere gramlot.frameManager.open”.
- `MultiFramePage`, `menubar(self, bar)` and `openframe`. Owner, 2026-12-05: “class Page(MultiFramePage)”, “menubar”, “preferisco openframe” (amendment 11.120).
- `wrapper` selects named middleware (owner, 2026-12-07, amendment 11.135, superseding 11.112). The prefix precedes the name in each language, as in `wrapper_gallery(self, root, next)` and `wrapperGallery(root, next)`. The continuation is `next(root)`. Gallery URLs use `data,gallery` in that order.
- `dataSubscriber`, `publish_paths` and `copy_paths`. Owner, 2026-12-06: “us adatasubscriber”, “publish e copy ?” (amendment 11.111).
- `ext` names a thing of another page: `ext_path`, `ext_data_change`. `remote` names a thing of the server.
- `GalleryApplication`, in gramlot-examples beside `GalleryPage` (amendment 11.121).

Names that the session chose. Each one follows a name above or an existing convention:

- `gramlot.proxyMethod(name, node)` gives `{group, method}` for an action path. It is a lower-camel-case method of `gramlot`, as `addProxy`.
- `opensettings(self, bar)` follows `openframe`. `settings(self, pane)` is the page method of `FramePage` that writes the fields of the settings. `settings_id` follows `shell_id`.
- `MultiFramePage` has the class attributes `shell_id`, `datapath`, `show_tabs` and `theme_group`. The defaults of the first two are `multiframe`.
- The methods of `gramlot.frameManager` are `mount`, `open`, `frameSelected`, `toggleSettings` and `framesClass`.
- The state of `MultiFramePage` is below the page `datapath`: `urls`, `opened`, `selected`, `active`, `settingsOpen`, `showTabs`, `themeGroup` and `framesClass` (amendment 11.122).
- `js_auto_requires` follows `js_requires` and `css_requires`. `{page}` in its value is the name of the page file without the extension (amendment 11.115). The JavaScript name is the same, `static js_auto_requires`, as `js_requires` and `css_requires`; its value in the JavaScript `Page` is `{page}_aux` (amendment 11.129).
- `module_url` is the static field of a JavaScript page class with the URL of its file. `GramlotFileServer.resolvePage` writes it on the page class that it loads (amendment 11.132). A class in another file that declares `css_requires` or `js_requires` has the line `static module_url = import.meta.url;` (amendment 11.130). The files of the requires are beside that file. Python has no such field: a Python class has `__module__`.
- `/gramlot/requires/<class>/<name>` is the JavaScript URL of a required file outside the pages folder: `<class>` is the name of the class that declares the name (amendment 11.131). The JavaScript constant is `REQUIRES_URL`; the methods are `requireFolder`, `requireUrl` and `requireFile`.
- `/gramlot/requires/<module>/<name>` is the URL of a required file. It follows the `/gramlot/` prefix of the other URLs of the server. The Python constant is `REQUIRES_URL`.
- `Page.application` and `Page.storage`. `storage` and `db` are reserved names of a page (amendment 11.117).
- `dataSubscriber` has the parameters `destination_path`, `ext_path`, `parent`, `iframe`, `pageId` and `attr`. `destination_path` and `attr` have the names of `dataSetter` and `dataBinder`. `parent`, `iframe` and `pageId` have the names of the `publish` descriptor.
- The record of `ext_data_change` is `{path, evt, value, attr, index}`, with the field names of the `DataBinder` change.
- `iframe: '*'` in a `publish` descriptor names all the child pages, as in GenroPy legacy. The message between the pages has the field `all` (amendments 11.118 and 11.123).
- `_gramlot.settings` holds the settings of the framework in the Data. `_gramlot.settings.lbl_position` follows the attribute `lbl_position` (amendment 11.114).
- The proxy of `GalleryPage` in gramlot-examples is `gramlot.gallery`, with the method `setTouchMode`.

Internal names, not for page authors:

- JavaScript: `DataSubscriptions` (`data-subscriptions.js`), `DataSubscriber` (`binding/data-subscriber.js`), `EXT_DATA_CHANGE` and `FRAME_DATA_ATTRIBUTES`.
- JavaScript, frames: `broadcast`, `publishTo` and `openWindow` in `frame-messages.js`; `openFrameWindow` in the context of a component (`view/html.js`); `openPanelWindow` and the parameter `separate` of `detachPanel` in `selected-container.js`.
- JavaScript, logic: `addMethods` and `clearMethods` of `LogicRegistry`; `importFiles` of `PageBootstrap`.
- Python: `FRAME_DATA_ATTRIBUTES` in `page/source.py`; `require_folder`, `require_url` and `require_file` of `GramlotFileServer`.

Names of the inspector command — 2026-12-06 (amendment 11.124):

- `gramlot.dev.openInspector()`. Owner, 2026-12-06: “l'nspector deve aprisi con un comando, ad esempio gramlot.openInspector”, “Sì, gramlot.dev”. It follows `genro.dev.openInspector` of GenroPy legacy.
- The session chose `DevHandler` (`js/src/handlers/dev-handler.js`). It follows the theme-plus-Handler convention of `DeviceHandler`.
- The session chose `inspector_url` of the Python `GramlotServer`. It follows `markdown_url`. The served file is `gramlot-tools-inspector.js`, the name of the built tool.

Names of the search field of the index page — 2026-12-06 (amendment 11.125). The session chose them:

- `navigationSearch` is the Data key of the search text. It follows `navigationSelection` and `navigationOpen`.
- `<shell_id>-navigation-search` is the id of the field. It follows `<shell_id>-navigation-button`.
- `gramlot-index-search` is the CSS class of the field, in `themes/gramlot-index/theme.css`. It follows `gramlot-index-header`.
- `search` is the key of the text in `TEXTS` of `FramePage`.

Names of `index_url` of the index page — 2026-12-06 (amendment 11.128):

- `index_url` (JavaScript `indexUrl`). Owner, 2026-12-06: “Nel core, index_url”. It follows `index_url` of `frameindex` of GenroPy legacy.
- The session chose `indexHidden` and `tabsHidden`, the Data keys of the two `hidden` values. The methods of `IndexLogic` are `indexHidden` and `indexTabsHidden`.
- The session chose `<shell_id>-index`, the id of the frame. It follows `<shell_id>-navigation-search`.

Legacy parity runtime names — owner, 2026-11-07 (legacy parity): the Source node
methods `watch(watchId, conditionCb, action, delay)`, `unwatch(watchId)` and
`fireNode(runKwargs)` keep the legacy names and signatures (`gnrdomsource.js:179,
1930-1955`); they are browser-only, as `PUT` and `FIRE`. The trigger kind of
`fireNode` is `fireNode`, after the method: the legacy reason `node` already names a
Data change level. `BindingRuntime.fireAfter(path, delay, binding, run)` holds the
page registry of pending `FIRE_AFTER` fires, after the legacy `pendingCallAfter`.
These names add no proxy. The legacy `genro.watch` has no global counterpart: no
handler theme of this document holds it.

The layout components `trayPane` (window cards) and `formTrayPane` (form fields) share the internal `TrayBase` class factory. Both use `autoSnap` and tray-local `placement.left` and `placement.top`. The public component name owns the card presentation.

Iframe query parameters — 2026-12-07. Owner, gramlot-examples #55 discussion,
“implementare il meccanismo src_* per gli iframe in gramlot”. The Source
prefix `src_` follows GenroPy's iframe `setSrc_do` in `genro_widgets.js`.
The suffix names a query parameter in both languages. `src_wrapper` is an
instance of this convention. No proxy or new page method is involved.

Iframe lifecycle — 2026-12-07. Owner, “si lazy=True di default. procediamo allora a distinguere html_iframe e iframe e a implementare lazy e onStarted sia in python che in js”.
`html_iframe` follows `html_button` and `html_dialog`. On `iframe`, `lazy` is
a Boolean and `onStarted` follows the legacy iframe hook name. Its `pageId`
is the direct child's identifier in the existing frame protocol.

Dialog sizing — 2026-12-07. Owner, “procediamo allora a implementare autoSize, windowRatio e parentRatio per i dialog sia in python che in js”.
The three camelCase names follow the Genropy dialog parameters in both
builders. They belong to the modal component. No new proxy is involved.

Floating pane geometry — 2026-12-07. Owner, “ok teniamo separati movable e constrainTo, eliminiamo _floatingArea e usiamo il nodeId o il riferimento source”.
Use `constrainTo` for a nodeId or an authored Source reference in both
builders. No inherited marker or reserved target names. The shared sizing
parameters are `autoSize`, `parentRatio` and `windowRatio`. Movement remains
a separate Boolean, `movable`.

Store access — 2026-12-08 (GC-000 §11.141). Server Page methods use Python
`page_store(page_id=None, path=None)` and JavaScript
`pageStore(callback, {pageId, path})` with optional options. The callback
or context receives a Bag rooted at the selected branch. The Kajenn SPA
scopes follow the same Python convention, `connection_store(path=None)`
and `user_store(path=None)`. The store operation is `access` and the
per-store lock is `lock`. These names refer to server APIs, not Source tags.

Gramlot catalog — 2026-12-08. The owner requested `gramlotCatalog` and a
separate tab for themes, styles and icons. The existing component convention
gives `GramlotCatalog` and `gramlot-catalog`. Each instance has a `datapath`.
Use the native tab `selectedPage` and tree `selectedPath`, with `components`
and `resources` as page names and relative Data branches. `draggable` enables
the existing Visual Editor widget transfer format. The catalog does not
insert widgets or change the page theme.

The owner requested separate HTML, SVG and Gramlot roots with toolbar icons
and confirmed “solo uno” on 2026-12-08. The single active root is
`components.root` (`gramlot`, `html` or `svg`). The editor supplies its tag
restriction at `components.scope` within the catalog's own datapath.

Component variants (2026-12-08, #215, GC-000 §11.142). Declare `variants`
on a component as a list of entries with `name`, optional `attributes` and
optional `css` (GC-000 §11.145). Here `css` is internal stylesheet text on
the JavaScript variant descriptor, outside the portable Builder grammar.
The one reactive Source parameter is `variant`. The update hook is
`setVariant(newVariant, oldVariant)`. Both arguments are names or null.
No tag aliases. The same names apply to Python and JavaScript.
For buttons, `--gramlot-button-border` pairs with `--gramlot-button-background`.
The `button--standard` toolbar menu line modifier retains its existing meaning.

Settings density (2026-12-17). The gramlot-settings-editor class scopes
--gramlot-slider-min-height for thin sliders to shared application settings.
The existing touch target remains the minimum on touch devices.

Service suspension (2026-12-17). ServiceNotice owns the gramlot-service-pause
dialog and confirmation for the primary PageStoreConnection. The server
family channel uses restoring while its children or snapshots are pending.
The Kajenn adapter owns soft_pause and soft_resume on the application.
The PageStore protocol uses prepare_suspend and ready_to_suspend for the
two directions of planned suspension. After a planned pause, resume and
resumed confirm that the primary channel has reached the application.
onBeforeSuspend and onResume are
local camelCase lifecycle topics published through Gramlot subscriptions.

Widget settings (2026-12-17). The internal filteringSelect marker
data_widget_sample projects to data-widget-sample with the existing
color, background or border key. Both the field and the options use
widget-sample for the visual representation of a role. data_widget_color
supplies the RGB value for Custom. The settings branch uses customColor,
customBackground and customBorder. indexWidgetStep and indexSetWidgetStep
map radiusStep and shadowStep to the existing role values. The shared
Style keys are bevel, iconSize, iconBoxPadding and iconBoxRadius. The
first icon step means Auto (9 for size and −1 for padding and radius).
gramlot-widget-color and gramlot-widget-scale group the corresponding controls.

Theme selectors (2026-12-14). The owner confirmed “Sì, esponi data-variant sul widget”.
Project the resolved variant name on the component host as `data-variant`.
Remove the attribute when the variant is null. A theme can target
`gramlot-button[data-variant="primary"]` without crossing the shadow boundary.
The Source parameter remains `variant`.

Component inheritance (2026-12-08, GC-000 §11.147). In `defineComponent`,
`extends` takes a component descriptor in place of the root `base` factory.
Use `css` for static internal technical CSS text at each level, as on variant
entries. Keep `variants`, their generated `variant` parameter and `setVariant`
local. The Builder sees the effective contract under the component's own name.

Menu composition (2026-12-08, GC-000 §11.149). Use `slots` on `menu` for the
comma-separated authoring sequence. Owner, “sì, slot_nome va bene. ma come
fa il menu a sapere su quale oggetto cercare il metodo?”. For a named slot
such as `customers`, the method name is `slot_customers`. Resolve it on the current
Page (GC-000 §11.151), using `slot_customers(bar)` for `customers` and
`slot_customers(bar, "active")` for `customers@active` in both languages.

<a id="gc-225-hosted-toolbar"></a>
Hosted toolbar (2026-12-28, #396). The owner confirmed these names (GC-070). The core logic group is `gramlot_hosted`, with the prefix of
`gramlot_form` and `gramlot_index`. Its methods are `offer`, `host` and `activate`.
The family channel is `hostedToolbar`. The class is `HostedToolbar` in
`hosted-toolbar.js`. `accepted_path` follows `destination_path` and `result_path`.

Page access (2026-12-08, GC-000 §11.150). Use `page` on the root GramlotBuilder.
Source Bags use the existing node spelling `root_builder` (Python) or
`rootBuilder` (JavaScript), including the root passed to main.

Frame settings (2026-12-08). The owner confirmed four independent choices
(“mettiamo nei settings le 4 scelte indipendenti”). The existing Data keys
`appearance`, `palette` and `theme` keep their meanings for Theme, Palette
and Mode. Density uses `density` with an integer from −4 to +4 (§11.154), the same
shell ID prefix and the same frame settings channel. The editor follows
`appearanceProfile` with `appearanceDensity`. Catalog resources group the
density samples under `densities`. The existing `gramlot_index` group exposes
`indexDensityScale` for editor tick selection and `indexResetSlider` for the
double-click command. Both are named methods under the strict CSP policy.

MultiFramePage (GC-000 §11.153). Declare the slot sequence as the Python
class attribute `menubar` or JavaScript `static menubar`. The built-in
`slot_settings(bar)` uses `opensettings`. The existing instance method
`menubar` remains the imperative form.

<a id="gc-225-ant"></a>
### Ant Design names — 2026-12-13

Under §11.167 the owner confirmed “Sì, nomi Ant con prefisso --gramlot-”.
Project Ant semantic camelCase names into kebab case with the Gramlot
prefix. For example, colorPrimaryHover becomes --gramlot-color-primary-hover.
Use the same projection for Gramlot extensions, including additional accent
families. Keep Gramlot's sys and comp scopes for its own non-color system
and component settings. The Ant palette generator follows the existing
palette module convention with ant in place of material. No old aliases.
The owner confirmed “Sì, picker e dieci gradazioni Ant”. The Designer
uses one to three color pickers and ten steps per seed in each mode.
Remove HCT controls, preset and spec choices.

<a id="gc-225-material"></a>
### Material 3 tokens — 2026-12-08

Historical record. Superseded by §11.167 and GC-225 Ant Design names.

Owner confirmation in the Material 3 design review (decisions 1–17,
“sì confermo”, “ok”, then “procedi tu con il resto delle scelte e passa
all’implementazione con gli agenti”). Use Google Material 3 34.0.21 names
`md.ref`, `md.sys`, `md.comp` and the same hierarchy under `gramlot` for
extensions. Prefix CSS names with two dashes and replace dots with hyphens.
Resolve references during generation. System colors use `--md-sys-color-*`.
Success and warning each add four `--gramlot-sys-color-*` roles following
error. Code uses `--gramlot-sys-typescale-code-font`. Existing Gramlot
component hooks remain scoped styling inputs. Component defaults use
`--md-comp-*` for catalog roles and `--gramlot-comp-*` for missing roles.
Internal build helpers live in js/scripts/material-colors.mjs
(`materialColors(seed, dark)`) and material-theme.mjs. CSS shadows use
`--gramlot-sys-elevation-shadow-1` through `-5` for the corresponding
Material elevation levels. Further visual choices are delegated for trial,
pending visual acceptance. No Material Web or Lit runtime.

The internal document event `index:theme-applied` follows a page theme
overlay change. The internal helper `watchTheme(element, read, redraw)` in `js/src/theme.js`
watches computed theme values for mounted chart and terminal engines.
The caller releases its observers at unmount.

The follow-up review on 2026-12-08 requested distinct Material treatments,
palettes and Material icons, leaving the old profiles alone. Settings uses
`base` (Filled), `tonal`, `outlined` and `elevated`. The latter three are
appearance overlays in `themes/appearances/`. Palette uses `default` (Blue),
`indigo`, `purple`, `green`, `teal`, `orange`, `red` and `neutral`.
`materialPalettes` declares seeds and schemes for `materialColors(seed, dark, variant)`.
The internal variants are `vibrant`, `monochrome` and `tonalSpot`.
The toolbar, tab bar, header, Settings, Tree and button use scoped `--gramlot-comp-*` properties
for selected colors, container shape and shadows where the Gramlot treatment
has no direct catalog role. Hosted pages use Phosphor behind the same logical Gramlot icon names. Upstream drawing names belong to the asset mapping. Hosted site configuration uses Python `site_icons`, JavaScript `siteIcons` and the manifest keys `sets`, `names` and `assets`. The Grid multiple membership column uses `checkStateField`, following `checkedField`, to name the record field for fixed, mixed or hidden checkboxes. Each base name occurs once in `base-groups.json` under one task group per base name. Sector and site membership reuse that name. Owner decision and migration: [#252](https://github.com/gramlot-org/gramlot/issues/252).
These names and treatments are trial choices delegated for visual review.

For the 0.6 framework pass the owner requested “procedi con tutte e 4 le
fasi” on 2026-12-08. Use the catalog family `--md-comp-badge-large-*` for
badges shared by Tree, tabs and commands. Gramlot extension names follow
the existing `--gramlot-comp-<component>-<role>` convention. Fixed technical
geometry belongs to the component. Use public system roles for visual choices
and resolve private CSS properties where the style is consumed.

`--gramlot-focus-custom-color` projects the existing custom outline color
when a selected control needs a different contrast pair. Clear it for all
other presets. `--gramlot-sys-elevation-shadow-1` through `-5` combine the
two Material shadow layers at their corresponding system levels. The
additional logical icon names are `cursor`, `arrow-up-right`, `circle`,
`text`, `crop` and `rotate-right`.

`buttonStyle(selector)` in `js/src/components/button-styles.js` supplies
technical CSS for native buttons inside component shadow roots. It has no
Source registration. Retain the component's own geometry and behavior.

The owner requested “sistema i colori delle serie dei grafici sempre nel framework”.
Use the existing internal `chartPalette` for categorical colors and new
measure defaults. Use `chartLabelColor` in chart-type-data.js for ink on an
individual hierarchy fill. Keep the existing Data and seriesOptions contracts.
No new public role or widget parameter is required.

Settings tabs (2026-12-08). The owner requested “fai un tab a parte. nei setting per styling”
and “no ance la densita va nel mixer”. The shared FramePage uses General
and Styling. Density retains its existing Data path. The trial mixer uses
relative styling.weight, styling.roundness, styling.elevation, styling.transparency,
styling.contrast and styling.saturation. Use gramlot-styling for the layout,
indexResetSlider and indexResetStyling for the existing index logic, and
private --gramlot-comp-icon-image-<name> slots for standard SVG variants.
These trial mappings are subject to visual review.

The owner requested “metterei un knob anche  per i bordi da 0 a sottlissimi ecc”.
The Borders slider binds styling.borders, ranging from 0 to 4 with
midpoint 2. Use --gramlot-border-width for ordinary theme borders in the
document and shadow roots. Focus indicators keep their own width.

Styling presets (2026-12-08). The owner requested “i temi potrebbero essere dei preset del mixer”
and “la save mi da la possinilta di cambiare nome per fare un derivato”.
Use the index-relative preset branch for language, options, selected, draft, open and error.
Use edit, cancel and save as local Source fire commands on that branch. The
preset captures appearance, density and styling.* only. Use the existing
index preference scope with a :presets suffix for the browser library. The :presets:source key distinguishes identical named snapshots. The index:theme-preset message transfers validated mixer values together from an owned frame.

Widget settings and sliders (2026-12-08). The owner requested “sliders invece di knobs”
and “una parte sui qidget dove mettere lblposition e box colo background border shadow e round”.
Retain the existing mixer paths and use horizontalSlider with indexResetSlider.
The Widgets tab binds the existing _gramlot.settings.lbl_position and a widgets
branch with color, background, border, shadow, radius and variant. Use the
existing copy_paths channel and Labelbox presentation defaults. The internal
data_settings_controls marker isolates the preference editors. The :widgets preference key shares the index scope. The sample
uses normal field defaults. indexResetWidgets restores only this section.

The hosted icon settings follow the file-server option convention with `site_icon_directory` / `siteIconDirectory`. The catalog calls the Page endpoints `canSaveSiteIcons`, `saveSiteIcons` and `saveThemeIconPreset`. The bootstrap carries the per-theme dictionary as `siteIconPresets`.

### Page hold of PageBootstrap — 2026-12-11

Issue #126 keeps a page hidden until its startup calls settle. The DOM marker
`data-gramlot-loading` on the document element follows the `data-gramlot-<name>`
markers (`data-gramlot-touch`, `data-gramlot-library-source`). Its values name the
states: `hidden`, `waiting` (the loading indicator, after the legacy class `waiting`)
and `revealing` (the fade-in). The export `pageLoadingStyle` of `js/src/bootstrap.js`
follows `mobileEnvironmentStyle`: static CSS, exported for its CSP hash. The keyframes
are `gramlot-loading-spin`, `gramlot-loading-appear` and `gramlot-loading-reveal`. The private methods
`#holdPage`, `#watchStartupCalls`, `#revealPage` and `#showPage` and the module constants are
internal. No proxy is added. The owner confirmed the marker values and the export on 2026-12-11.

The starting HTML of the server holds the page from its first frame (owner, 2026-12-11).
The module `js/src/page-loading.js` holds `pageLoadingStyle` and the build function
`themeBackgroundStyle(light, dark)`. Its Python counterpart is `gramlot.server.page_loading`
(`PAGE_LOADING_STYLE`, `THEME_BACKGROUND_STYLES`), loaded from the generated
`page_loading_styles.json`. The generated JavaScript module is `js/src/server/theme-backgrounds.js`
(`themeBackgroundStyles`). The server method `page_background_style(cls)` /
`pageBackgroundStyle(PageClass)` follows `theme_css`/`themeCss`. These names were chosen in
implementation.

Page authorization (2026-12-05, constitution 11.159): the owner-selected page-authoring method is `pageAuthTags()` in Python and JavaScript. It takes no method name.

<a id="gc-225-codes-20261207"></a>
### QR and linear barcode names · 2026-12-07

Owner correction “qrCode e poi anche barCode”, followed by “ok” for standard
`qrCode` and optional `barcodes`. The authoring names map to `gramlot-qr-code`
and `gramlot-bar-code`. The standard drawing collection owns `qrCode`.
`value`, `size` and `format` follow the existing read parameter conventions.
The library manifest keys are `leanQr` and `jsBarcode`. No new proxy is involved.

<a id="gc-225-language-selector"></a>
### Standard language slot · 2026-12-23

Owner, “sì procedi con languageSelector come componente standard del core”.
The container is `languageSelector` in both builders. The inherited Page method
`slot_languageSelector` follows §11.151. The browser proxy uses the same component
name. The UI language is distinct from the formatting locale.

<a id="gc-225-form-slots"></a>
### Contextual Form slots · 2026-12-23

Owner, “sì procedi con gli slot contestuali e compositi partendo dalle form e mantenendo i nomi del legacy”.
GC-000 §11.151 applies. Inherit Page methods named `slot_<name>` in both languages.
Use the legacy `navigation` and `formcommands` groups, `first`, `prev`, `next`,
`last`, `dismiss`, `delete`, `add`, `revert`, `save`, `locker` and `semaphore`.
Keep Gramlot's existing `discard`. The Form owns the target. No new JS marker.

<a id="gc-225-grid-slots"></a>
### Grid toolbar slots · 2026-12-23

Owner, “sì procedi con gli slot delle Grid includendo anche searchOn e le varianti di addrow con il menu dei valori predefiniti”.
Use `frameGrid(toolbar="addrow,duprow,delrow,*,searchOn")` and the existing
`slot_<name>` convention. Use `addrow_defaults` for one mapping or an ordered
list of (caption, mapping) pairs. Keep `export`, `printRows`, `advancedTools`,
`gridsemaphore` and `chart` as spelled on frameGrid. No new runtime marker.

<a id="gc-225-welcome-pane"></a>
### Welcome pane · 2026-12-28 · #398

The owner requested completion and integration of the #398 pilot on develop
after reviewing the shared Studio and GramlotX Home design (GC-070).
The layout component `welcomePane` uses `gramlot-welcome-pane`. Two direct
`contentPane` children in reading order are a composition convention.
The grammar permits arbitrary children. The host supplies the artwork,
localized copy and data. A child `navigationList` retains its existing
`storepath`, `selectedPath` and `action` contract.

<a id="gc-225-navigation-list"></a>
### Navigation list · 2026-12-27 · #393

Approved for #393 (owner confirmation in GC-070). The buttons component `navigationList`
uses `gramlot-navigation-list`. It keeps the existing names `storepath`,
`selectedPath` and `action`. The action receives `item`, `path` and `event`.
Item attributes are `title`, `description`, `icon` and `icon_color`.
`icon_color` is the accent of the icon tile. No alias exists.

<a id="gc-225-stack-buttons"></a>
### Stack buttons · 2026-12-23

Owner, “sì procedi con StackButtons come componente autonomo e con i due slot stackButtons e parentStackButtons come nel legacy”.
The layout component StackButtons uses stackButtons and gramlot-stack-buttons.
Use stack for a Source reference and stackNodeId for an explicit ID. The
stackButtons slot accepts stackNode or stackNodeId. parentStackButtons
uses the nearest ancestor Stack. Use page slot methods slot_stackButtons
and slot_parentStackButtons. Panel iconTitle uses the icon registry.
stackbutton_* styles its caption. onClose follows GC-000 §11.170.

<a id="gc-225-grid-configurable"></a>
### Grid configuration · 2026-12-23

Owner confirmed “Sì, configurable e albero locale per iniziare”, then
clarified “l'albero laterale è solo per kajen asquel”. The frameGrid
Boolean switch and toolbar slot are both named `configurable`. Follow
the Grid command convention with `grid:configurable`, topic `configurable`
and Page method `slot_configurable`. Core lists declared columns. The
relational sidebar belongs to the Kajenn and Asqueel integration.

<a id="gc-225-studio-transfer"></a>
### Studio transfer — 2026-12-25

Under GC-000's Studio decision, the Visual Editor names recorded above
belong to Studio. Shared catalog filtering uses the existing catalogueAllows
name in catalogue-scope.js. PageDocuments in page-documents.mjs names the
JavaScript page file service used by Gallery and Studio. Studio alone owns
VisualEditorDocuments and editor preview. Shared runtime modules keep their
source paths in sharedModules.

<a id="gc-225-grid-picker"></a>
### FrameGrid picker · 2026-12-28 · #400

Owner, “Sì, confermo il contratto proposto. Procedi con l’implementazione e fammelo provare sulle fatture.”
The toolbar slot and target field switch are named `picker`. Use `grid:picker`,
`GridPicker` in `grid-picker.js` and the existing grid Logic registration
pattern. Python and JavaScript share `picker_storepath`, `picker_identifier`,
`picker_columns`, `picker_searchOn`, `picker_filter`, `picker_mapping`
(source to destination), `picker_defaults` and `picker_nodup` (true by default).

<a id="gc-225-app-switcher"></a>
### AppSwitcher

Owner approval in the Gramlot Master session, “sì confermo l’API proposta per AppSwitcher”.
The MultiFramePage subclass AppSwitcher exposes apps(), optional home(pane)
and logo_url (logoUrl in JavaScript). The ordered Bag uses stable application
keys with title, url, icon and description. Reserve home for the initial page.
Reuse frameManager, .active, .urls and .opened. Frame IDs use shell ID, app
key and iframe separated by hyphens.

<a id="gc-225-component-authoring"></a>
### Component authoring · #350

Owner approval in Gramlot Master, “Sì, separa guida e modulo eseguibile”.
Studio and Catalog identify a component by collection and public name.
An opted-in host mounts `authoring/` beside the runtime. Inspect reads
`v1/<collection>/<name>.json` under that directory (schema 1, collection,
name, doc, guide and ordered examples with title and source). Only an
explicit example request imports the sibling trusted JS module. Its default
export is the array of build functions in the same order, indexed from zero.
Never evaluate source text. Publish the directory and runtime together.
Ordinary pages and default offline exports require no authoring resources.
