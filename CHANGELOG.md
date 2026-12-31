# Changelog

All notable changes to Gramlot are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/). Releases up to 0.3.37 are described
in `.github/release-notes/`.

## [Unreleased]

## [0.7.3] — 2026-12-30

### Added

- Configure Grid views with typed formulas, quick edits, advanced column
  attributes and Python export. Save personal defaults and favorites
  with a host-provided view store. Configure ordered group subtotals
  and field drops with Shift.

- Switch between authorized applications with `AppSwitcher`. An optional
  Home appears at startup. Each app loads on first use and retains its
  work while you switch. Apps share appearance settings and keep their
  other preferences separate (#406).
- Place an introduction beside actions and recent work with `welcomePane`.
  The panels stack in reading order on narrow screens (#398).
- Add several records to an editable FrameGrid with the `picker` slot.
  Search, select and drag rows without closing the picker. Assigned keys
  are excluded by default (#400).

### Changed

- Grid selection uses a theme tint without an outline. Headers, separators
  and standard icons remain distinct in light and dark themes. Keyboard
  focus and external checkboxes no longer disturb row selection (#409).

- Grid accepts grouped decimal patterns such as `#,###.00` and keeps the
  previous format when an invalid edit is submitted. The configurator
  explains where totals are available when the footer is hidden.

- Editor options use two columns when space permits and a single column
  on narrow screens in both the IDE and standalone CodeMirror editors (#403).
- In multiValueEditor, enter a name and choose its type in the last row.
  The editor focuses the new value and keeps unfinished entries out of Data.
  Property rows are more compact and show plain type codes (#404).

## [0.7.2] — 2026-12-28

### Added

- A same-origin host can present an embedded app’s primary commands and preferences.
  The app keeps its own toolbar until the host accepts and restores it on disconnect (#396).
- Inherit the UI language in managed same-origin frames unless explicitly selected.
  Translate built-in control messages through the core catalog (#389).

- Show a Grid as a list with `variant="list"`. The dense table stays the default (#394).
- Show several row fields in one Grid cell with `cellTemplate`. Sort, filter, export and
  editing keep the column field (#394).
- Show destinations as full-width rows with `navigationList`. An ordered Bag supplies the title,
  description, icon and accent color. A row selects its key, runs an action, or does both.

### Fixed

- Apply the saved or inherited scheme before the first paint to avoid a flash of the opposite theme (#391).
- Increasing Brightness now lightens both schemes. Existing slider values keep their number
  and now follow the corrected direction. Tint remains visible on the main surface at both ends.
- Translate the aggregate Grid search caption and both accessible password visibility labels (#390).

## [0.7.1] — 2026-12-26

- Python shares immutable collection declarations across applications and
  loads optional components on demand. Page state remains application-specific.
- **Migration required.** VisualEditor, SourceImport and the source picker
  moved to Gramlot Studio. Use Studio for visual editing. The old core exports
  are no longer available.

## [0.7.0] — 2026-12-24

### Added

- Configure Grid columns and column sets, edit rows, add formulas and show totals and conditional styles.
- Explore grouped selections in flat and hierarchical views. Use context menus with a pointer or touch.
- Edit records with linked Forms backed by memory, documents, a database or page RPCs.
  Inspect validation errors from the status light and keep drafts when navigation or saving fails.
- Use the Wizard variant of a Stack to validate each step and keep a shared in-memory record.
- Localize Source captions and accessible names. Set the page direction to mirror regions,
  tree navigation and menus for right-to-left layouts.
- Compare Markdown with a live preview in Split mode. Reload an iframe from its tab.
- Adjust background brightness and tint in the appearance settings.

### Fixed

- Preserve inline HTML on Markdown paste, resolve hosted TreeStore branches through
  their owning endpoint and refresh versioned JavaScript resources.

## [0.6.3] — 2026-12-20

### Added

- Enable `numberTextBox(spinner=True)` to adjust a localized number with
  the arrow buttons or the Up and Down keys. The default step is 1.
  Set `step` to change it. The field respects `min` and `max` (#345).

- Load `gramlot-embed.js` once to use horizontal sliders, vertical sliders
  and text boxes directly in HTML. Mount reusable, trusted, same-origin
  `.grmlt` blocks with `gramlot-grmlt` and give each copy its own Data path.
- Drag SVG nodes and branches with their connectors. Use `canvasSvg` for
  pan, zoom, grid spacing, snapping, Undo, Redo and layout restoration (#341).
- Build settings with `OptionsPane` and the inherited `SettingsPane`.
  Index pages add Appearance after application sections and keep Theme,
  Style and Widgets together (#333).
- Query application endpoints with `remoteSelect` without a database.
  Show templates and progressive details, filter locally and apply
  `maxResults` after filtering (#339, #340, #344).
- Handle planned PageStore pauses with `onBeforeSuspend` and `onResume`
  when the host supports cooperative recovery.

### Changed

- Shared appearance settings now use Ant Design colors and Phosphor icons.
  Review custom styles that reference Material tokens or the retired
  Compact, Joanna and Mimi theme paths.
- Show search progress, timeouts and empty results. The clear control
  resets nullable selections and restores the placeholder (#342, #343).

### Fixed

- Keep the native axis controls hidden when disabling a two-axis slider
  or joystick so no extra thumb appears in the upper left corner.

## [0.6.2] — 2026-12-15

### Added

- Bind a two-axis slider to a single point with numeric x and y values.
  Use the joystick variant to return to the center on release. The return
  speed and easing are independent of the position curve.

### Fixed

- Wait for remote children before publishing the eager checkbox selection in a closed tree.

- Wait for completion in the Worker upload test instead of assuming that
  two timer ticks are sufficient to read a file (#331).

## [0.6.1] — 2026-12-15

### Added

- Choose from six CodeMirror themes in the toolbar options dialog, or use
  the application palette (#325).
- Render QR codes with the standard collection and barcodes with the
  optional collection. Menus and selectors can share choices from widget
  schemas (#295, #326).
- Enable chat history while keeping application tools visible in both views
  (#327).
- Use DbPage and AsqueelPage for database selectors. Compiled column names
  and labels are available even if a query returns no rows (#267, #328).

### Changed

- Refresh JavaScript dependencies and the bundled chart, spreadsheet and
  editor libraries. The Mela theme has moved out of the core.

### Fixed

- Protect the first Python page module load when concurrent requests reach
  the same file server instance. The lock does not coordinate separate
  instances or concurrent reloads.

## [0.6.0] — 2026-12-13

[Upgrade from 0.5.x to 0.6.0](MIGRATION-0.6.md) gives each change below with the steps to make.

### Breaking changes

- Every RPC answer is one JSON Lines document (`application/jsonl`): an envelope line, then one `.tytxl` block for each Bag. An error answer has no block. Read it with `read_answer` / `readAnswer` (#290).
- The XML Recipe is removed: its reader, `sourceFormat` and the `.grmt.xml` files. The Visual Editor `loadSource` takes and `currentSource` returns `.grmlt` text (#290).
- genro-bag 0.32.0 and `@genrojs/bag` 0.14.0: `to_tytx` and `toTytx` have no compact mode. A resolver payload holds every parameter of the resolver (#290).
- `@genrojs/builders` 0.8.0: an HTML element is void by its rendered tag, not by a collection `_meta.void`. SVG `metadata`, `feDiffuseLighting` and `feSpecularLighting` keep their content (#310).
- JavaScript `GramlotServer.openChatImage` is renamed `openChatAttachment` (#305).
- Icons are Phosphor only, also on a page without a theme root (#302).
- A Python page loads only the file that `Page.js_auto_requires` names, by default `foo.js`. It no longer loads `foo_aux.js` when `foo.js` is missing. Rename `foo_aux.js` to `foo.js`, or set `js_auto_requires = "{page}_aux"`. A leftover `foo_aux.js` gives "named logic ... not found ... (resources: none)".
- A JavaScript page `foo.js` loads `foo_aux.js`. The browser no longer imports the page file. Move the `Logic` export to `foo_aux.js`.
- The core does not load `foo_data.tytx`. `resolve_data`, `resolveData` and the field `data` of the answer of `main` are removed. A page gets its data with the logic of the application.
- `IndexPage.panel(pane, node)` and the Source `index_panel` are removed. The index opens the URL of an entry in a local iframe and copies the page settings to it.
- The Settings values change. Theme: `base`, `tonal`, `outlined`, `elevated` replace `compact`, `mimi`, `joanna`, `mela`. Palette: `default`, `indigo`, `purple`, `green`, `teal`, `orange`, `red`, `neutral` replace `compact`, `mimi`, `joanna`. Old saved values fall back to the default. `setFrameAppearance` raises `TypeError` for an old name. The phone default is `tonal`.
- The keyboard focus outline is off by default. Add the class `gramlot-focus-ring` or choose a preset in Settings → Focus ring.
- Profiles and palettes set the Material 3 roles `--md-sys-color-*`. A custom palette that sets only `--gramlot-*` colours changes only a part of the interface. `--gramlot-toolbar-icon-scheme` is removed. Base does not define `--gramlot-grid-row-hover-background`.
- `iframe` is a managed frame that loads on its first display. Use `lazy=False` to load it at once, or `html_iframe` for the native element.
- The tab of a detachable panel has no Shift+Enter key. Shift + drag of the tab title opens the page in a separate browser window.
- The page ID is the 22-character identifier of `genro_toolbox.get_uuid()`. It was 32 hexadecimal characters.
- The JavaScript `PageStore` methods `subscribe`, `unsubscribe`, `change` and `publish` can return a `Promise`. `bindPath` returns `string | Promise<string>` and `unbindPath` returns `void | Promise<void>`.
- `Page.application`, `Page.storage`, `Page.db` and `gramlot.dev` are reserved names.
- `Page.devices`, `config.devices`, `gramlot.devices` and the field `devices` of `THEME_READY` are removed.
- A marked method (`@source`, `@endpoint`, `@upload`, `@terminal`) cannot use the name of a non-marked attribute of a base class. Python raises `TypeError` in `Page.__init_subclass__`. JavaScript raises `TypeError` in `declare`.
- Python `visual_editor.TOOL_ICONS` holds icon names, not data URIs.
- `reference(node)` takes one argument. The reference kind `dom` is removed. `References.register(node)` takes no element and `resolve` accepts only `kind: 'node'`. The browser gets the DOM element with `gramlot.dom.getDomNode(node)`.

### Added

- `MultiFramePage`: a bar of icons that opens pages in frames, in Python and JavaScript. A page can declare its bar as a `menubar` string.
- Data between pages: `dataSubscriber`, `publish_paths` and `copy_paths` on an iframe, a publication to all the child pages. A `dataSubscriber` asks the current value with `{op: 'subscribe', path, request}` and receives it only in the answer `{op: 'value', request, record}`, not as an `ext_data_change` publication. `record` is null when the path has no value.
- `css_requires` and `js_requires` load their files in the bootstrap. A JavaScript class outside the pages folder declares `static module_url = import.meta.url;`.
- `gramlot.addProxy` lets a JavaScript file add its methods to the `gramlot` namespace.
- `page.application` and `page.storage` on the page, on all Python adapters and on the Node.js and Bun adapter.
- Page middleware: the URL parameter `wrapper` selects named middleware that act around `main`.
- `IndexPage`: a search field above the navigation tree, `index_url` for the page shown while no entry is open, `openframe`, and the Compact appearance on a phone.
- `gramlot.dev.openInspector()` opens the inspector of a page.
- `iframe`: `src_<name>` query parameters, `lazy` and `onStarted`. `html_iframe` is the native element.
- Modal dialogs: `autoSize`, `windowRatio` and `parentRatio`. `floatingPane`: `constrainTo` and `movable`.
- Component variants: a reactive `variant` attribute, `extends` and a local `setVariant` hook.
- `menu(slots=...)` builds a bar from a comma-separated sequence. A named slot calls the page method `slot_<name>`. The slot `foo` gets the parameter `xxx` from the menu attribute `foo_xxx=...`. A slot name has only letters and digits. Every Builder level reaches the page through the root Builder.
- Material 3 themes, colour roles and Phosphor icons. Styling groups nine
  sliders with independent text and icon weights and a percentage readout
  for spacing. Standard Filled buttons use the primary container colour pair.
- uPlot charts: grouped bars, areas, scatter and chart options from a Bag.
- Grid: `hierarchical` on the first column shows a path as a tree.
- Grid: `grid:export` and `grid:printRows` open a dialog. Export asks the file name, the format, the CSV separator and the rows. Print asks a title, the orientation and the rows. The rows are `all`, `visible` or `selected`. Shift+click, or `ask` false, skips the dialog. The frameGrid toolbar has one Export command; its parameter `formats` lists the formats.
- `AskDialog` accepts `select` fields with `code:caption` values.
- `.grmlt`, the Visual Editor file: a header line, the Source block and an optional Data block. `.grmltx`, the serverless package: the blocks of `main`, its icons and metaformats, and its resources. Python `write_grmlt`, `read_grmlt`, `write_grmltx`, `read_grmltx` and their JavaScript translations (#290).
- The module name of a page file comes from the hash of its path, the same in Python and JavaScript: `page_module_name` / `pageModuleName` (#290).
- Static output formats values too: `gramlot.format.format_value` is the Python translation of `format.js`, with Babel (#306).
- `pageAuthTags()` on the page: the auth rule of `main` and of each Source or endpoint method without its own `auth` rule. The base result `None` / `null` keeps the 0.5.x behaviour (#284).
- Server resolvers run on the server: a resolver in an answer travels as a signed `::RSLV:` token, and a read of its node calls the server (#282).
- A page stays hidden while it starts and shows when its startup calls settle. After 300 ms a ring shows in the middle of the window (#265).
- `numberTextBox` accepts the locale grouping separator. `gramlot.format` accepts explicit date patterns such as `dd/MM/yyyy` (#266).
- `passwordbox`: the option `reveal` shows a button that shows or hides the text (#303).
- Python `GramlotServer.open_chat_attachment` (#305). ChatPane takes its Send icon from the icon registry (#304).
- `IndexPage.navigation_drawer` (JavaScript `static navigationDrawer`) and the CSS property `--gramlot-tab-inset` (#300).
- The `systools` collection groups `multiValueEditor`, `bagNodeEditor`, `bagEditor` and the new `cssVariableEditor` (#260).
- Containers declare the child attributes that they read. `defineComponent` accepts `childParameterPattern` and `descendantParameters` (#264).
- The PageStore keeps the socket identity (`request_identity` / `requestIdentity`) and the application of the page (#263).
- Colours: a colour name for every colour notation; a text colour through the colour formats; a boolean value through its format; a `--name` style value written as `var(--name)` (#257, #258, #259, #261).
- The chat reply shows in parts while the model writes it (#272).
- The tree has a navigation mode, which the IndexPage uses (#206).
- `markdownEditor`: inline input rules (#247).
- Scoped access to a live store: Python `page_store(page_id, path=...)` and JavaScript `pageStore(callback, {pageId, path})` lock the whole store.

### Changed

- Python requires `genro-toolbox` 0.21.0, `genro-bag` 0.32.0, `genro-builders` 0.32.0 and `babel` 2.19.0 or later. The JavaScript package requires `@genrojs/toolbox` 0.21.0, `@genrojs/bag` 0.14.0 and `@genrojs/builders` 0.8.0 or later.
- The base theme CSS contains the Roboto fonts. It grows from about 33 KB to about 178 KB.
- Buttons use the Material 3 look. The classes `button--secondary` and `button--quiet` still apply.

### Fixed

- `htmlEditor`: Jodit popups, tooltips and dialogs stay in the shadow root of the editor. In a modal `<dialog>` they can be clicked. The editor adds no CSS to `document.head`.
- The server uses less memory for the first page: the grammars are JSON lines, and the prepared grammar is shared between page openings (#280, #285).
- A page stays alive while one of its calls runs (#274).
- A new user message in the chat shows at every scroll position (#262).
- `htmlPreview` with a null value, the `indexMount` options, menu texts and the `html_*` hint (#256).

## [0.5.3] — 2026-12-03

### Breaking changes

- `markdownEditor` is now a frame, as `htmlEditor` since 0.5.0 (#184). It is a `framePane` with the editing area `markdownEditorCanvas` in its center and a Gramlot toolbar of `markdownEditor` commands in `top.bar`. The browser element of the editing area is `gramlot-markdown-editor-canvas`, and the JavaScript export is `MarkdownEditorCanvas`. Change selectors and imports that name `gramlot-markdown-editor` or `MarkdownEditor`. Use `toolbar=False` to omit the toolbar.

### Added

- The `markdownEditor` commands are `undo`, `redo`, `paragraph` (`p`, `h1`–`h6`, `blockquote`, `pre`), `bold`, `italic`, `code`, `ul`, `ol`, `outdent`, `indent`, `link`, `image` and `hr` (#184). The canvas writes `checked` and `disabled` on the `markdownEditor` menulines of its frame. The link and image forms refuse URLs that the Markdown renderer rejects. There is no table command, because the prosemirror-markdown schema has no table.
- Input rules in `markdownEditor` make headings, quotes, lists and code blocks (#184). Enter splits a list item. Tab and Shift+Tab indent and outdent it. Pasted plain text is parsed as Markdown.
- `toolbar` of `htmlEditor` and `markdownEditor` takes `True`, `False` or a list of group names, command names and `-` dividers (#184). `editorToolbar` and `editor_toolbar` compose the lines for both editors.
- `attachmentManager` shows download links (#199). A list node can carry a non-empty `href` attribute and an optional `download` attribute; the item then shows a Download link next to its caption. `readMethod` can return `kind: "link"` with `href` and an optional `filename`; the preview then shows a link. Use `href` when the URL is known at list time. Use `kind: "link"` when the endpoint computes the URL at read time, for example a signed URL.

### Changed

- The JavaScript package depends on `prosemirror-inputrules` 1.5.1 and `prosemirror-schema-list` 1.5.1.

## [0.5.2] — 2026-12-02

### Fixed

- A page with its own Logic no longer delegates the IndexPage sidebar tools, the IndexPage navigation drawer or the chat composer state. The core registers these methods in the logic groups `gramlot_index` and `gramlot_chat`. This removes the 0.5.1 breaking change that broke pages with their own Logic, such as the gramlot-examples 0.5.0 gallery.

## [0.5.1] — 2026-12-02

### Breaking changes

- `node.requests.pending` is now `true` or `false`. It was `{method, params}` or `null`. A call made during a flight keeps no parameters (#182).
- A page with its own `IndexLogic` must also delegate `indexToggleNavigation`, `indexToggleSettings`, `indexNavigationDrawer` and `indexNavigationChange` (#185).
- A page with its own chat Logic must also delegate `chatComposerState` (#185).

### Added

- `_lockScreen` on `dataRpc` locks a part of the page while the call runs (#186). Write `_lockScreen=True` for the page root, or `_lockScreen=dict(nodeId=..., delay=..., message=...)`. The element gets `inert` and the class `gramlot-locked` at once. A layer with `message` covers it after `delay` (default 200 ms). When the call returns, the focus goes back to the element that had it.
- A button blocks repeated clicks (#192). Without `_delay`, a click blocks the button for 200 ms; the focus stays on it. A button whose click mechanism is a nested `dataRpc` stays blocked until the request returns.

### Changed

- A call made while a request of the same node is in flight no longer waits with its parameters (#182). It sets a flag. When the answer arrives with the flag set, the answer is discarded and one new request starts with the current parameters. `remote` and `dataRpc` read their attributes again from the current Data. `gramlot.src.remoteSource` called by code uses the last call. The request in flight is not aborted.
- Gramlot core components use no inline code (#185). Pages and widgets of the core work under the strict CSP profile, without `'unsafe-eval'`. This covers the IndexPage sidebar tools (#180) and the error notifications (#181).
- `genro-tytx` 0.16.4 or later is required.

### Fixed

- When `PageStore.on_startup` fails, the server closes the page before it sends `closed` to the page channel. A client message that arrives after `closed` now finds no page, and the channel refuses it as for an expired page (#178).
- A frame of a page opened from `file://` gets the page theme (#177).
- `htmlPreview` and `markdownPreview` no longer add an entry to the browser history on each change (#183).

## [0.5.0] — 2026-12-01

### Breaking changes

- `htmlEditor` is now a frame: a `framePane` with the editing area `htmlEditorCanvas` in its center and a Gramlot toolbar of `htmlEditor` commands in `top.bar` (#145). The browser element of the editing area is `gramlot-html-editor-canvas`, and the JavaScript export is `HtmlEditorCanvas`. Change selectors and imports that name `gramlot-html-editor` or `HtmlEditor`. Use `toolbar=False` to omit the toolbar, and `canvas_` to force an attribute to the editing area.
- Enter in the chat composer sends the message; Shift+Enter inserts a new line. A page with its own chat Logic must delegate `chatDraftKey`, as it delegates `chatSend`.
- `ChatPane` no longer reserves a 44px top region. If a page puts content in `frame.top` without a height, set the height to keep the previous layout (#167).

### Added

- `chartView` and the chart types: `legend` (default true) hides the legend; `axes` (default true) hides the axes. The chart engines take their colours from the theme.
- `chartSunburst`: a `label` Bag in `seriesOptions.<field>` configures the labels; the default labels no longer turn radial (#143).
- Treemap and sunburst children take a shade of the colour of their branch; a node attribute `color` sets the colour of a node and of its descendants (#130).
- `tabContainer` panes: `caption_color` and `tab_align` (#139).
- `ChatPane(models=...)` shows a model selector beside the attachment button; each request carries the chosen model. The status line shows `feedback` while an asynchronous reply runs (#167).
- `PageStore.on_startup` runs a task on the server loop when the page is active; `PageStore.run_sync` runs synchronous code through the adapter.
- `tree` and `checkBoxTree`: `eagerCheck` checks the selectable leaves of a collapsed branch without opening it.
- `trayPane`: `autoSnap` and tray-local drop placement. New `formTrayPane` for form fields.
- Source nodes: `watch`, `unwatch` and `fireNode`. `FIRE_AFTER` keeps one pending fire for each Data path.
- `objectExtract` (JavaScript) and `object_extract` (Python).
- `remote`: `_waitingMessage` covers the element while the request runs; `sendInheritedAttributes` sends the inherited attributes of the element.
- `grid`: `emptyText`; a header checkbox on a `check="multiple"` column checks or unchecks the rows of the view (#93); `autoHeight` sizes the grid to its rows (#110).
- `codeMirror`: the `yaml` language (#94).

### Changed

- The JavaScript package requires `@genrojs/tytx` 0.16.4 or later.
- The built-in texts of the grid and of the IndexPage follow the page locale, in English and Italian (#106, #122).
- Chart series take the caption of `seriesOptions` in the legend, the tooltip and the axis title (#133). With `chartFields`, the default caption is the field with a capital first letter.
- In choice lists, pointer hover, keyboard target and selection are three distinct states (#119, #127).

### Fixed

- IndexPage: no scrollbar under the framed page, tab content aligned with the tab strip, tab bar capsule on the selected tab while tabs resize (#123, #125, #142).
- The htmlEditor editing area fills the frame center. The placeholder shows on an empty document (#62). Backspace in an empty document raises no error (#169).
- Typed editors (`numberTextBox`, `dateTextBox`, `timeTextBox`) keep the selection of `select()` (#147).
- A knob value of four or more digits stays inside the indicator; the value has `part="value"` (#157).
- An open popup menu closes when the window resizes, loses focus or becomes hidden (#155).
- Grid: no scrollbar gutter without overflow, an empty-body background token, word wrap that breaks identifiers only when they are wider than the column (#111, #114, #115).
- The inspector row actions use icon names and image assets (#149).
- `Page.locale` and `Page.time_zone` have type annotations (#108).
- The PyPI page links the documentation on Read the Docs (#48).

## [0.4.0] — 2026-11-30

[What's new in Gramlot 0.4.0](https://github.com/gramlot-org/gramlot/blob/v0.4.0/WHATS_NEW.md)

#### Galleries

- Switch between Base, Advanced, Chart and Asqueel in one workspace and return to
  lessons you already have open. Python, JavaScript and Rust share the catalogue
  order. The Code tab shows the available implementations and opens in the
  language of the server you are using.
- Base groups 137 lessons by task. Advanced includes PageStore messaging and
  PostgreSQL examples for DB Select, DB Selection, DB Record and Grid. The
  dedicated Chart gallery shares the browser runtime and styles across servers.
  Changing the theme from the index updates an open Gauges lesson in place.
- In Advanced → DB Record → Customer record, choose a customer and press **Load
  customer**. The confirmation shows the selected name in its title and message.
  **Confirm** reads the record by ID. **Cancel** keeps the displayed record.
  The lesson is available in Python, JavaScript and Rust.
- Explore invoice relations in three read-only Asqueel lessons. Use a grid to
  inspect a customer's invoice lines, the model tree to discover fields and
  relation paths, or the data tree to follow a customer through invoices and
  lines to individual products. The data tree loads each branch as you open it.

#### Controls and toolbars

- Use `icon` with a standard name or image asset throughout the interface. Register
  page-local names with `self.addIcon(name, asset)` in Python or `this.addIcon(name, asset)` in JavaScript. Rust recipes use standard names and asset URLs directly. Widgets declare `iconslot`; the framework paints
  it and projects reactive `icon_size`, `icon_color` and `icon_opacity`, including
  Data-node attribute bindings such as `icon_size="^.foo?icnsz"`. This replaces
  `iconSrc`, `iconSize`, `iconColor` and `iconOpacity`; examples use the same contract.

- In a filtering select, the pointer underlines the hovered option. The highlighted
  option is the one Enter commits, even when the pointer rests on another row.
- The uploader shows an accessible file chooser, drag feedback, file type and size
  hints, and progress and status for each file. Its built-in labels follow the page
  language for English and Italian.
- Editable grid toolbars offer localized New row and Delete buttons with optional
  custom labels. Set `delrow="row"` to put the delete command on each row.

- Use named arguments such as `{name}` in the `title` and `msg` of a controller
  or RPC `_ask` confirmation. Gramlot fills in their values when the dialog
  opens. The Base greeting lesson demonstrates this without adding dialog fields.
- Build responsive toolbars with shared SVG icons. Submenus can expand into
  individual commands when space allows. As the bar narrows, higher-priority
  groups keep their icons visible longer. The Base toolbar catalogue lets you
  try different heights, captions, separators and overflow menus.
- Choose a thin track or show the current value on the thumb for horizontal
  and vertical sliders. The two options work independently. For other numeric
  inputs, use a rotary knob or a star rating with a configurable maximum.
- File uploads can resume from the last byte offset confirmed by the server
  after an interruption.

#### Running and editing locally

The examples include a single Docker Compose setup for the Python, Node and
Rust galleries, with a PostgreSQL fixture for trying the database lessons.

| Gallery server | Editing a lesson locally |
| --- | --- |
| Python | Enable remote editing to edit the Python source in Code, and save changes. The end-to-end save and preview check in single-page mode remains open. The comparison tabs are read-only. |
| JavaScript (Node) | Code is read-only. Use the separate Visual Editor for file editing. |
| Rust | Code displays the compiled lesson's source. Edit the Rust file and rebuild the server to see the change. |

## [0.3.41]

- Expose page and store lifecycle hooks for stateful hosts. Opt-in store reconnection resumes the same page and reads authorized snapshots from the server.

## [0.3.40] — 2026-11-17

### Added

- Authorized server-side `PageStore.bind_path` subscriptions to shared stores,
  with read-only defaults, optional client writes, revocation checks and page-independent lifecycle.
- Process-local `GramlotServer.shared_store` registry and explicit shared-store closure.
- Chat message-store and author hooks for shared conversations with page-local requests and feedback.

### Fixed

- The native chat Send icon no longer intercepts pointer events intended for its button.

## [0.3.39] — 2026-11-15

### Added

- `@gramlot/gramlot/build-plugins` (Node only): `absentPackagePlugin` and
  `libraryPlugin`, the esbuild plugins of the runtime build. A host that bundles
  the core sources for the browser applies them to keep third-party libraries
  external as `@gramlot/libraries/<name>`. Since 0.3.38 such a bundle fails
  without `libraryPlugin`.

## [0.3.38] — 2026-11-15

### Changed

- A page loads the runtime and no file of a standard collection: 3 files at start
  instead of 29. `gramlot.min.js` carries the 11 standard collections and their
  grammar, composed at build time; a page composes only its declared and custom
  collections. Declared collections (`gramlots = [typst]`) and custom collections
  load as before. No page change.
- Third-party libraries of components stay out of the runtime and load on first
  use. With `local` they are served from `assets/libraries/<name>.js` of their
  collection under the import map specifier `@gramlot/libraries/<name>`, which
  the Python and JS `GramlotServer` add to the bootstrap import map. With `cdn`
  they load from jsDelivr as before.
- markdown-it loads on first use as the library `markdownIt`.

### Added

- `bundledCollections` (`@gramlot/gramlot`): the collections the runtime carries.
- `randomId` (`@gramlot/gramlot`) and `Container` (`@gramlot/gramlot/components`),
  for collections prepared outside the core.
- trayPane `autoArrange` (two-way) and `autoSize`; child option `aspectRatio`.
- floatingPane `titlebar` and `detachable`; `docked` is two-way; `collapsed` and
  `maximized` also apply while docked.
- imageUploader Crop view with a rectangle selection on the whole image, and
  `screenCapture`.
- drawingPane `aspectRatio` and `toolbar`; custom property
  `--gramlot-drawing-background`.
- chatMessages custom property `--gramlot-chat-padding`.
- Parameter-spec key `childParameter`: a child offers its value to the parent
  child parameter of the same name.
- `@codemirror/lint` 6.9.8 in the libraries manifest.
