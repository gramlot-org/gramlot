"""Teaching notes for generated references; executable contracts live in grammars."""

# title, purpose, minimal main() body, behavior and boundaries
COLLECTION_GUIDES = {
    'systools': (
        'System tools', 'Inspect Data and theme variables with the standard system tools.',
        'root.cssVariableEditor(variables=["--gramlot-border-width"])',
        'Omit variables for the full theme. An empty list produces an empty Grid.',
    ),
    'catalog': (
        'Component and icon catalog',
        'Browse the widgets, native tags and icons available to a page.',
        'root.gramlotCatalog(datapath="catalog", height="420px")',
        'Give the catalog a height and an independent Data address. Read or set '
        '`catalog.components.selectedPath` to choose a group or a widget. '
        'For a palette, enable `draggable=True` and let the receiving editor handle the drop.',
    ),
    'inputs': (
        'Inputs',
        'Use a component when you need typed values, shared labels, validation or choices. '
        'Use `html_input` when you want the native HTML tag. Both participate in Source/Data bindings; '
        'a component adds its own parameter and editing contract.',
        'pane = root.div(datapath="customer")\n'
        'pane.textbox(value="^.name", lbl="Name", live=True)\n'
        'pane.numberTextBox(value="^.seats", lbl="Seats")',
        '`^` paths are relative to the containing datapath when they start with a dot. '
        'Put interface defaults in `default`; load record values into Data. '
        'Do not rebuild a control when its value changes.\n\n'
        'For typed fields, incomplete text belongs to Source editing state; Data retains the '
        'last typed value. A parseable value can be invalid under validation rules: the form '
        'tracks the error and blocks saving. See '
        '[form editing state](340-components-and-collections-guide.md#gc-340-110) and '
        '[field behavior](105-components.md#gc-105-040).\n\n'
        '`dbSelect` and `dbComboBox` use `table` on a `DbPage`. The host supplies the database. '
        'Set `select_method` to name an application endpoint. Searches send `select_qs` and '
        'identity lookups send `select_id`. A Worker can supply its own values through a '
        'custom JavaScript endpoint.\n\n'
        '[Local choice filters](095-writing-pages.md#gc-095-choice-filter) use a synchronous '
        'Logic predicate in `filter`. Only the predicate receives stripped `filter_*` arguments. '
        'Reactive changes narrow the original query results without RPC or selection writes.'),
    'buttons': (
        'Menus and buttons',
        'One command hierarchy can appear as a popup or a toolbar. A toolbar is '
        '`menu(presentation="bar")`; its entries remain `menuline`, with ordinary Source children '
        'for embedded controls. A dropdown button is a different component.',
        'bar = root.menu(presentation="bar")\n'
        'bar.menuline("documents:save")\n'
        'bar.spacer(flex=1)\n'
        'bar.menuline("documents:close")',
        'This body assumes the environment has registered `documents:save` and `documents:close`. '
        'The entries inherit the registered captions/icons; commands publish to the configured target. '
        'A Save command does not itself persist Data. '
        '[Register commands and choose targets](350-menus-toolbars-and-windows.md).\n\n'
        'The same guide covers resolver submenus, context/modifier opening, grouped overflow, '
        'priorities and icon-only presentation. Use `icon` for a registered name or an image asset URL, including SVG. '
        'The buttons collection is built into the base grammar.'),
    'layout': (
        'Layout and windows',
        'Choose `formlet` for aligned fields, `borderContainer` for regions, `tabContainer` '
        'for selectable panels and `framePane` for reusable toolbar/content compositions. '
        '`dialog` is modal; `floatingPane` keeps the rest of the page usable.',
        'tabs = root.tabContainer(height="240px")\n'
        'for key, title in (("details", "Details"), ("notes", "Notes")):\n'
        '    panel = tabs.contentPane(node_label=key, title=title, datapath=key)\n'
        '    panel.textbox(value="^.text", lbl=title)',
        'This example also uses the inputs collection. Distinct relative datapaths isolate each '
        'panel\'s Data. `title` is a child parameter projected by the tab container, not a textbox '
        'parameter. See [containers](105-components.md#gc-105-085).\n\n'
        'Use the shared Labelbox (`lbl`, `lbl_*`, `box_*`) around HTML or components. '
        'A `trayPane` owns card geometry and selection through its `storepath` Bag; '
        'moving/resizing its DOM must retain content and bindings. '
        '[Tray workspaces](105-components.md#gc-105-970). '
        '`transformPane` metadata declares read bindings, but user gestures write simple reactive '
        '`^` pointers during interaction; `onEnd` receives final values. '
        '[Form state and editingStatus](340-components-and-collections-guide.md#gc-340-110) '
        'track local changes/errors/pending validation; accepting a local baseline is not a server save.'),
    'tree': (
        'Trees',
        'A tree presents a Data Bag. Nodes can carry captions and child resolvers; '
        'the tree owns disclosure and selection, while the Bag remains the data source.',
        'pane = root.div(datapath="catalog")\n'
        'pane.textbox(value="^.search", placeholder="Search", live=True)\n'
        'pane.tree(storepath=".items", searchText="^.search", height="280px")',
        'The example also uses inputs and expects `catalog.items` to contain a Bag, loaded '
        'by the page or a resolver. `searchText` filters the tree, including resolvable branches; '
        'clearing it restores the prior tree view. Resolver work may involve server requests. '
        '[Tree data, selection and drag/drop](105-components.md#gc-105-120). '
        '`rowActions` supplies contextual commands; it is not a second data store.'),
    'editors': (
        'Editors and previews',
        'Editors bind a retained editing instance to Data; previews display a value without '
        'editing it. Engine resources load when needed, independently of collection availability.',
        'pane = root.div(datapath="draft")\n'
        'pane.markdownEditor(value="^.text", height="220px")\n'
        'pane.markdownPreview(value="^.text")',
        'Both controls share one value. External Data updates use supported engine setters rather '
        'than recreating the editor. Editor instances are not application state. '
        'HTML/Markdown rendering uses the runtime sanitization/Markdown services, with component-specific '
        'policies; do not bypass them by inserting generated HTML yourself. '
        '[Modes and engine options](105-components.md#gc-105-125).\n\n'
        'A serverless export opened from file must include the required engine resources in its '
        'exported module graph. Do not replace imports with CDN requests or assume a Python endpoint '
        'exists in a file-only page.'),
    'typst': (
        'Typst previews',
        'Render a Typst document using the preview component. Compiler/worker resources are '
        'separate from ordinary input and layout components.',
        'root.typstPreview(value="^document.source", height="360px")',
        'Load `document.source` as text before rendering, or bind an editor to the same path. '
        'Compiler resources and document assets must be available to the configured preview engine. '
        'Do not infer a server endpoint from this component declaration. '
        '[Compilation and resource contract](105-components.md#gc-105-145).'),
    'uploads': (
        'Uploads and attachments',
        'Use an uploader for a file queue, an imageUploader for an editable image, or '
        'attachmentManager for an attachment list. Upload destinations remain application-owned.',
        'root.uploader(operation="receive", storepath="uploads",\n'
        '              selectedPath="^selectedUpload")',
        'Initialize `uploads` as an empty Data Bag before rendering. This body requires '
        'the host/application upload operation `receive`. Queue/progress '
        'state goes into the Data Bag at `uploads`; selecting a queued file writes the bound '
        '`selectedPath`. Declaring the control does not configure storage or permissions. '
        '[Upload operations, callbacks and limits](105-components.md#gc-105-uploader). '
        'Keep the documented WebKit limitation when qualifying file-input behavior; do not '
        'claim that browser automation validates every native chooser interaction.'),
    'grid': (
        'Grids',
        'A grid displays rows from a Bag and columns from a Source struct or a separate structure '
        'Bag. Loading records is the responsibility of a selection store/provider. '
        'The grid itself is independent of SQL and Asqueel.',
        'grid = root.grid(storepath="customers", rowMode="values", height="280px")\n'
        'columns = grid.struct()\n'
        'columns.column("name", name="Customer")\n'
        'columns.column("seats", name="Seats", dtype="L")',
        'Load `customers` with a Bag whose row nodes contain Bags with `name` and `seats` fields. '
        '`storepath` and `rowMode` are required. Use `values` for nested row Bags or `attributes` '
        'for rows whose fields are node attributes; these representations are explicit, not guessed. '
        'Declare an inline `struct` or use `structpath`, not both.\n\n'
        'For a small editable grid, `delrow="row"` gives each row a localized trash action. '
        'Set `delrow=True` for a toolbar Delete button that enables on selection. '
        'Use `addrow_label` and `delrow_label` to customize the captions.\n\n'
        'The grid\'s built-in texts follow the language of the page locale: Italian for `it`, '
        'English for all other languages. These texts are the empty-body text, the header and '
        'resize tooltips and the row trash caption. Set `emptyText` to show a specific text when '
        'the grid has no rows, for example `emptyText="Nessuna anomalia"`. The empty text is '
        'centred on the visible width of the grid. The `--gramlot-grid-empty-background` theme '
        'color is the body background under the last row. The body shows a vertical scrollbar '
        'only when the rows overflow. A column with `white_space="normal"` or `"pre-wrap"` wraps '
        'at spaces, hyphens and slashes. A word breaks inside only when it is wider than the column.\n\n'
        'Set `autoHeight=True` to give the grid the height of its rows, for a short list in a '
        'column of other content. Header, rows and footer give the height; an empty grid keeps one '
        'row for the empty text. A `max_height` style, for example `max_height="20em"`, caps the '
        'height; beyond it the body scrolls and shows only the visible rows. In `frameGrid`, '
        '`autoHeight` goes to the grid and `max_height` goes to the frame, so the cap includes the '
        'toolbar. `autoHeight` replaces any `height` of the grid.\n\n'
        '`frameGrid(...)` is a Python composition helper: it returns a frame with `.grid`, '
        '`.top`, `.bottom`, `.left` and `.right` for ordinary Source controls. `searchBox` '
        'requires a grid Source context; place it in that composition\'s toolbar.\n\n'
        'Columns are described below, including nested column groups and validation constraints. '
        'Column editing uses the shared field/form contract; see '
        '[local editing](340-components-and-collections-guide.md#gc-340-110). '
        'A resident Bag, server-backed cached selection and database query are different store '
        'capabilities. Generic endpoints remain application-owned; Asqueel-only query options '
        'require the Asqueel host and its authorization policy. No DB access is implied by `grid`. '
        'Viewport output is for the configured store/provider, not an instruction to fetch every row.'),
    'chat': (
        'Chat',
        '`chatMessages` is the scrolling live-Source message viewport. Python and JavaScript offer `ChatPane` as a '
        'composition helper. It combines this viewport with frames, '
        'a composer, status and ordinary toolbar controls.',
        'from gramlot import ChatPane\n\n'
        'chat = ChatPane(root, datapath="assistant", height="480px")\n'
        'chat.frame.top.strong("Assistant")',
        'The environment needs both chat and layout. This body is the UI part; sending also '
        'requires the Page Logic delegates and PageStore below, plus a host with PageStore WebSocket enabled. For Uvicorn, pass `websocket=True` to `create_application(pages, websocket=True)`; the default HTTP-only setup is insufficient. Kajenn also supports its explicit WebSocket option. `ChatPane` accepts a required '
        '`datapath`, optional `chat_id="main"` (a literal identifier starting with a letter, '
        'then letters/digits/underscores), optional `models`, `history` and frame attributes. `models` maps each '
        'model value to its caption, for example `models={"haiku": "Haiku"}`. It adds a model selector '
        'beside the attachment button that writes `.model`. Each conversation uses its own '
        'Data scope. `.frame`, `.composer`, `.messages` and `.toolbar` expose existing Source '
        'containers for composition.\n\n'
        '<a id="gc-450-history"></a>\n'
        'Pass `history=True` (JavaScript `history: true`) to start in Chat with a Chat/History '
        'selector in the top region. This uses the standard inputs collection. Add application '
        'content to `chat.history` and persistent controls to `chat.topTools`. Both share the pane '
        'datapath. The selector and stack bind to `^.chatView` (`chat` or `history`). Switching '
        'keeps the conversation and unsent draft mounted. The application supplies the history '
        'and tool actions. By default both handles are None (JavaScript null) and the top region '
        'remains available to the page.\n\n'
        'Companion page JavaScript:\n\n'
        '```javascript\n'
        'import {chatRender, chatSend, chatDraftKey, chatCompleted, chatReset, chatResize,\n'
        '        chatPickAttachments, chatRenderAttachments, chatRemoveAttachment}\n'
        '    from "@gramlot/gramlot";\n'
        'export class Logic {\n'
        '    chatRender(node, params) { return chatRender(this.page, node, params); }\n'
        '    chatSend(node) { return chatSend(this.page, node); }\n'
        '    chatDraftKey(node, event) { return chatDraftKey(this.page, node, event); }\n'
        '    chatCompleted(node, params) { return chatCompleted(this.page, node, params); }\n'
        '    chatReset(node) { return chatReset(this.page, node); }\n'
        '    chatResize(node) { return chatResize(this.page, node); }\n'
        '    chatPickAttachments(node) { return chatPickAttachments(this.page, node); }\n'
        '    chatRenderAttachments(node, params) { return chatRenderAttachments(this.page, node, params); }\n'
        '    chatRemoveAttachment(node) { return chatRemoveAttachment(this.page, node); }\n'
        '}\n```\n\n'
        'A companion PageStore supplies processing; the default hook echoes the submitted message:\n\n'
        '```python\nfrom gramlot import ChatPageStore\n\n'
        'class PageStore(ChatPageStore):\n    pass\n```\n\n'
        'Override `async def process_message(self, text)` to return a string or Gramlot SourceBag, '
        'or None after writing `self.reply_node` through `await self.run_sync(...)` to show the reply in parts; '
        'plain Data Bags and HTML response formats are not accepted. Build a SourceBag with `self.source_builder()`: in a PageStore opened by GramlotServer it returns a new builder with the collections of the page already loaded, as for `@source` methods, so the store imports no collection. Distinct panes need distinct '
        '`datapath` and `chat_id`; declare allowed IDs in `ChatPageStore.chat_ids` (default `("main",)`). '
        'Application integrations replace the processing hook and own credentials, permissions '
        'and persistence. Logic only delegates behavior; conversation state remains in Data/Source. '
        'During `process_message`, `request_model` gives the selected model, or None without a selector. '
        '`self.request_identity` gives the identity of the user who wrote the message, as the adapter gives it for the WebSocket, '
        'and `self.application` gives the application of the page, for example to call its own routes as that user. '
        'In JavaScript they are `this.requestIdentity` and `this.application`. '
        'The component has no provider/temperature parameters. A file-only export cannot '
        'execute this Python PageStore.\n\n'
        'On the JavaScript server, import `ChatPane` and `ChatPageStore` from `@gramlot/gramlot/page`. '
        'Compose the page with `new ChatPane(root, {datapath: "assistant"})` and export a `PageStore` '
        'subclass. Override `async processMessage(text, {chatId, attachments, feedback, model})` to return text '
        'or interactive Source, or nothing after writing `this.replyNode` through `await this.runSync(...)`. For a Source reply, create a builder with `this.sourceBuilder()`, populate `builder.root` and return `builder.source`. The hook must be async; `feedback` returns a promise. '
        'The attachments Bag contains page-owned references. Call `await this.attachmentContents(attachments)` '
        'when a provider needs the file contents as base64. Declare extra conversation IDs in static `chatIds`. '
        'The Advanced lesson **Echo and interactive replies** includes the complete native page and browser Logic.'),
    'grouplets': (
        'Grouplets',
        'Reuse a Source-building method as a fragment. A grouplet provides the content host; '
        'groupletCard adds a title, folding and optional bound controls. Relative datapaths '
        'make the same fragment reusable with different Data.',
        'for key in ("billing", "shipping"):\n'
        '    root.groupletCard(title=key.title(), remote="address", datapath=key,\n'
        '                      collapsible=True)',
        'Define the Source endpoint on the same Page (the inputs collection supplies textbox):\n\n'
        '```python\nfrom gramlot import source\n\n'
        '@source\ndef address(self, pane):\n'
        '    pane.textbox(value="^.city", lbl="City")\n```\n\n'
        'The remote binding owns requests, children and cleanup. Do not add a second request '
        'from component DOM lifecycle hooks. [Remote Source contract](099-remote-content.md).\n\n'
        '`collapsed` and `checkbox` support writeback. `checkbox=None` hides the control; '
        '`False` displays it unchecked. `delitem=None` hides Clear, `False` disables it, '
        '`True` enables it. The optional `doc` is bound Markdown for the in-card guide; '
        'empty text hides its information button. `chromeSide` only accepts top/left/right. '
        'Card folding, remote fragments and a full form/save lifecycle are distinct responsibilities; '
        'do not infer legacy GroupletForm APIs from this card.'),
}


COLLECTION_GUIDES.update({
    'charts': ('Charts', 'Configure a chart over an existing Data Bag; engines load on demand.',
        'root.chartPane(storepath="sales.rows", configpath="sales.chart", height="500px")',
        'Supply rows and a configuration Bag in Data. chartPane composes the shared controls; '
        'chartView renders supported types using ECharts, Plotly, Vega or uPlot; one element per '
        'chart type, such as chartCandlestick, declares its columns as attributes. '
        'Temporal playback selects prepared rows; it does not calculate business aggregates. '
        'Map territories must match GeoJSON names. Geographic 3D bars are ECharts-only.'
        "\n\nGramlot assigns new measures and categories a common cycle of nine colors.\nThe series keep their colors when you switch mode or engine. With a time\ndomain, pie and donut charts keep each category's position even when it\ndisappears from a frame. An existing `seriesOptions` color stays in Data.\nTree charts choose black or white text for each fill, including custom node\ncolors. An explicit sunburst label color takes precedence."),
})

COLLECTION_GUIDES.update({
    'audio': ('Audio analysis',
        'Capture microphone samples through audioAnalyser and bind its outputs to Data. '
        'This component analyses live audio; it does not record or save an audio file.',
        'pane = root.div(datapath="audio")\n'
        'pane.checkbox(value="^.running", lbl="Microphone")\n'
        'pane.audioAnalyser(running="^.running", waveform="^.waveform", spectrum="^.spectrum",\n'
        '                   sampleRate="^.sampleRate", status="^.status", error="^.error")',
        'Microphone access requires permission and a secure browser context. Waveform and spectrum '
        'are arrays stored as Bag values, not a node per sample. Bind status and error to display '
        'feedback. Stopping, pagehide and disposal release the microphone and audio context.'),
    'drawing': ('QR codes, drawing and annotations',
        'Use `pane.qrCode(value="^.url", size=200)` for a QR image. Lean QR encodes the text locally. '
        'For linear symbols see [barcodes](510-barcodes.md). '
        'Use [canvasSvg](095-writing-pages.md#gc-095-svg-movable) for a movable diagram with grid and snap controls. '
        'Use drawingPane to annotate an image or an empty surface. '
        'Annotation records stay in the supplied Data Bag.',
        'from genro_bag import Bag\n'
        'pane = root.div(datapath="drawing")\n'
        'pane.dataSetter(".annotations", Bag())\n'
        'pane.drawingPane(annotations="^.annotations", height="360px")',
        'Initialize the annotations Bag before mounting. image supplies an optional image URL. '
        'The component observes and edits the original Bag; saving to a server is a separate '
        'application operation. Its shared menu offers selection, arrows, circles, freehand, '
        'text, color, pen width and deletion.'),
})


GRID_HIERARCHY_GUIDE = """<a id="gc-445-hierarchical"></a>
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
"""

COLLECTION_GUIDES['barcodes'] = (
    'Linear barcodes',
    'Use `barCode` to display a text identifier. For a QR image use standard [qrCode](495-drawing.md#gc-495-qrcode).',
    'pane = root.div(datapath="label")\n'
    'pane.dataSetter(".number", "4006381333931")\n'
    'pane.barCode(value="^.number", format="EAN13")',
    'JsBarcode loads on first use. Choose CODE128 for general text within its character set. '
    'Use UPC for UPC-A. Choose EAN13 or EAN8 for the corresponding retail identifiers. '
    'Keep the value as text so leading zeros reach the encoder.')
