# Writing pages

Use the native widget and its bindings for each interaction. A field declares its own `lbl`; related fields share a formlet. Prefer the built-in menu, toolbar and layout containers to HTML wrappers and custom event handling. Reserve `dataSetter` for an assignment the binding cannot express. For contextual help, use the shared Phosphor `icon="help"` with an accessible name and tooltip, as requested by the owner on 2026-12-14. Use `icon="copy"` for a shared icon and bind `icon_size`, `icon_color` or `icon_opacity` to Data. Python and JavaScript support page-local names via `addIcon`. Rust supports standard names and asset URLs. [Toolbar and icon contract](350-menus-toolbars-and-windows.md#icons-one-name-or-asset-one-presentation-namespace)

**Self-contained examples:** each example page contains its application-specific
Page, PageStore, endpoints and helper code. Extract a shared module only when it
is actually reused by other pages. The Code tab must show the complete example;
do not inject application classes or imports from launchers. Framework and
third-party dependencies remain imports and are explained in the lesson.

**Relative-path authoring rule:** give each reusable block a container `datapath`.
Inside that block use fixed relative paths (`.samples`, `^.step`, `^.options`),
including controller GET/SET/FIRE paths. Pass the contextualized Source node to
helper methods; do not pass a base path and concatenate names for each binding.
Creating distinct instance datapaths in a loop is legitimate; generating field
names from a schema is also different from rebuilding a block's context. Absolute
paths require an intentional shared or server-owned contract, explained in the
lesson. Fundamentals that explicitly introduce root Data paths remain introductory
examples, not a pattern for reusable blocks.

Document ID: **GC-095**.

This guide covers the structure of a page: its Source, the way it reaches the
browser, SVG, live Source changes, data exchange, the application index, messages,
dates and formatting. The Data of a page and its bindings are in
[Data binding and controllers](097-data-binding.md); endpoints are in
[Calling the server](098-server-calls.md); Source and Data loaded from the server
are in [Remote content and lazy Data](099-remote-content.md). For appearance, use
[Themes and CSS](096-themes-and-css.md). Start with [Try Gramlot](025-try.md) and
an editable page from your adapter's setup guide.

**Execution model.** Page/main and exposed methods run on the server (or the JS
Worker). Logic runs in the browser. Source describes what to build; Data holds
the values; bindings connect them to the rendered DOM. Each server call creates
a fresh Page, so its fields are not persistent application state.

**Examples.** The gallery of gramlot-examples shows these guides in Python and
JavaScript, in families by topic, from HTML and SVG structure to binding,
controllers, server calls, input components and containers. Open the
hosted gallery for [Python](https://gallery-py.gramlot.dev/) or
[JavaScript](https://gallery-js.gramlot.dev/). To run the gallery on your computer, read the
[examples manual](https://gramlot-examples.readthedocs.io/en/latest/). Prepared collections load through the ordinary bootstrap. Host resource names
in `js_requires` and authorization rules require corresponding host services;
they are separate from the portable collection mechanism.

<a id="gc-095-170"></a>

## 170 · Choosing the right component

For a Grid column, `edit_live=True` enables direct Boolean editing. The
`edit_` keywords take precedence over matching keys in the `edit` dictionary.
See [Grid](445-grid.md).

**Local package builds in development (P8).** Write the original once.
For example, use `pane.button("Save")` for a qualified Source argument and
`"Save::[en]"` for a display literal in Data. Keep ids, user values, paths
and codes separate. Use marked parameterized templates for computed messages.
Resource files have their own localized siblings, outside the string catalog.

Place `{"sourceLanguage":"en","languages":["it","zh"]}` in
`resources/localization/config.json` under the package root. The language
list contains only targets. Install the development core with
`python -m pip install '.[localization]'` from the core checkout. This installs
the published collector. Node applications using the catalog directly install
`@genrojs/localization` from npm.

1. Add `python -m gramlot.localization src/my_package` to the local build.
   This updates `resources/localization/localization.jsonl`. Keep it with
   the source. Call the same command with `--check` in CI. A stale catalog or
   missing cell fails the check. Review computed expressions separately.
2. For optional translation, install the `translator` extra too. Provide one
   of `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` externally.
   Run the package command with `--authorize --provider gemini --limit 100`
   for Gemini, or choose `openai` or `anthropic`. With only one key the
   provider option is unnecessary. Confirm the model and scope locally.
   The limit counts units per run. It does not cap spending. Use `--revoke`
   to remove the grant. Renew it when languages change.
3. New and changed literals create entries. Exact matches may reuse a
   translation. Old entries survive edits. Without a grant, fill gaps manually.
   Review linguistic quality even after structural checks pass.

The examples build runs this step after index generation in `npm run build`.
The core uses `npm run build:localized` from `js` to include schema defaults
and declared controls. Its JavaScript build alone validates public dictionaries.
Both repositories use `python scripts/localize.py` from their root for the
package-specific options above. A new component message needs a declaration
in `js/scripts/control-messages.json`. Additional page grammars need their
own prepared signatures. Package configuration controls collection. Hosts
must still load the catalog and select the request language.

**Markdown resources.** Put Markdown under the package's `resources/`
directory. The Gallery build also scans lesson files under `pages/`.
Use the same language configuration and build command. For example,
`resources/help.md` becomes `resources/help_md_localized/zh/help.md`.
Commit the variants and `resources/localization/markdown.json` together.
The latter stores content digests and update ownership. A manually written
or edited variant stays protected. Review its warning when the original changes.

Run the package command with `--check` to see missing counts and block volume.
For paid translation, explicitly renew any strings-only grant with `--authorize`.
One translated message cell or one Markdown block in one language consumes
one unit. The default 100-unit limit applies to the whole build. An excess
stops all calls before transmission. Approve an appropriate limit only after
reviewing the package. Missing documents are advisory in CI. Invalid structure
and stale generated documents fail the check. Existing string checks still apply.

**Localized Data in development (P4).** Keep display text separate from
identifiers and navigation targets. Mark each translatable literal in a
Data Bag or data endpoint result, for example `Overview::[en]`. Leave user
values unmarked. Compose a caption from the translated parts and stable
code on the client. Only Source parameters qualified as `intl_str` can
rely on automatic marking.

**Model labels in development (P7).** Keep the field identifier and its
display text separate. For a manually authored form or grid override use
`lbl` or the column's `name`. A marked label such as `Customer::[en]` retains
its origin even in an Italian page. An unmarked literal in those display
slots inherits the page's source language. Do not copy a technical key
into a translatable slot to infer a model label. In a dbSelect result,
the header can carry the marker while the column alias and the selected
value keep their original meaning.

**Parameterized results in development (P6).** On a Python or Node host
configured for template localization, pass a marked template and its
display values to the request localizer inside the data endpoint.

```python
@endpoint
def save_summary(self, name, count):
    return {
        "code": "saved",
        "count": count,
        "message": self.localizer(
            "{name} saved {#} file::[en/save]", {"name": name, "count": count}
        ),
    }
```

Return the result directly in the response. In Node use
`this.localizer('{name} saved {#} file::[en/save]', {name, count})`.
For a Rust data endpoint, return
`DataValue::localizer("{name} saved {#} file::[en/save]", serde_json::json!({"name": name, "count": count}))`
directly or as a Bag node value. Let the host project it before encoding.
Use a nonnegative safe integer for the count. The winning language
determines the thousands separator, including for four-digit quantities.
When changing users, close the previous page before opening a new one.
Provide count forms in the catalog, including English source forms.
Translation precedes substitution. The client receives a string and
the separate numeric count.

For a large Asqueel selection, declare
`frameGrid(table=…, datapath=…, configurable=True, groupable=True, …)`
(owner confirmation 60bd74b9, GC-225). The left control opens the grouped
view. The right control opens the primary field configurator. Bind the
primary Grid through `windowSelection` and declare the initial `group_by`
field in the Python selection store. Use a field projected by the selection.
The grouped Grid takes fields from the primary headers. Drag a header onto
the flat view, choose a grouping level or aggregate, then reorder the levels
and switch to Hierarchical. Expand a branch to load children. Select it to
filter the primary Grid. Closing the panel clears the branch filter.
Each Grid has its own view menu. Grouped views retain their plan, presentation
mode, editable layout and count preference in the current browser. Interactive grouping
requires a cached selection. Small resident selections show a count summary.

For the table-backed Grid, use the existing Asqueel relation explorer.
The page declares the allowed root in `AsqueelRelations.relation_roots` and
supplies `TreeStoreLogic` in its JavaScript companion. Use the Tree, Inputs,
Layout and Grid collections. In the Python selection pilot the view binds
to `selection_structure` inside the Grid's dedicated Data scope.

```python
pane.dataBinder(".view", "selection_structure")
frame = pane.frameGrid(table="invc.invoice_row", configurable=True,
                       storepath=".rows", structpath=".view", rowMode="attributes")
```

The right opener uses the adapter's `fieldsTree` to mount `relation_tree`.
The server resolves branches on expansion. Search covers loaded branches.
Drop a field or a to-one relation on the primary Grid, click a leaf to
toggle it, or drag a header onto the tree to remove it. Favorites retain
their original field paths. Saved views must not contain a copy of the
model tree. The store resolves paths from the authorized table and reads
related fields through keys in the cache. In the Python virtual selection, include the primary
key so a selection follows the record. Adding an uncached field extends
the original query and replaces the shared cached fetch once. A matching
alias reuses the saved value. Reordering, hiding and restoring a retained
column leave the snapshot intact. New formulas can be sorted across the
entire selection. The primary and grouped views share the refreshed data.

With the Python Asqueel adapter, expand a to-many relation and drop a
field from it on the primary Grid. Pick one operation per to-many edge,
starting with the innermost. The header shows the operation and path,
for example `sum(rows.vat)`. Count counts non-null values. Count distinct
counts different non-null values. Text also supports Join with an editable
separator on the outermost edge. Cancel any step to keep the current view.

A rejected field shows a temporary warning on the requesting page. A local Grid without a table uses the declared-column chooser.
The primary table configurator accepts an empty view. Dropping the last
header on the trash leaves the Grid ready for another drop without clearing
the selection store (owner confirmation 694e2190). The ordinary local
column chooser still requires a visible column. In the relation tree,
compact badges show field types. Light blue indicates a physical column.
Virtual fields have neutral badges and italic captions, including formulas.
The owner requested a lighter presentation after comparing the PoC with
the legacy tree. The field tree uses 12 px regular text, 17 by 12 badges
and 19 px rows subject to the touch target. Long captions wrap before the
row actions. Both relation directions have green captions with an @ prefix.
Badge colors distinguish ascending from descending relations.
A turtle indicates possible subquery cost, links a composite, and the Python
mark a Python field. Hover over the badge for the type and direction.
Saved fields retain a heart. Use the trash action inside Favorites to
remove a favorite without changing the Grid.
Owner confirmation 7d0390fb and subsequent request to reuse `relation_tree`.

Use icon-only toolbar toggles for the left grouping panel and the right
configuration panel. Keep the accessible names and tooltips. The owner
requested this for both standard openers. Grid display cells prevent native
text selection across rows. The active cell editor supports text selection.

Use [Stack buttons](105-components.md#gc-105-stack-buttons) for external
page controls. Put `stackButtons` in the frame toolbar or
`parentStackButtons` inside a Stack panel. A standalone control accepts
`pane.stackButtons(stack=pages)`.

Use [Grid toolbar slots](445-grid.md#gc-445-toolbar-slots) on the existing
`frameGrid` bar. Use one mapping for a direct insert or caption and mapping
pairs for a menu of row presets.

For rows that read as a list, use the Grid with
[`variant="list"`](096-themes-and-css.md#gc-096-grid-list). To show several
fields in one cell, use [`cellTemplate`](445-grid.md#gc-445-cell-template).
Each choice works without the other. Do not write page CSS or HTML strings for
them.

Compose [Form commands](350-menus-toolbars-and-windows.md#gc-350-form-slots)
in the Form's own toolbar. Use `navigation` and `formcommands` for standard
groups or name their members individually.


Use the inherited `languageSelector` slot in a menu or toolbar. No
application slot method is needed. Use `pane.languageSelector()` elsewhere.
See [language selection](350-menus-toolbars-and-windows.md#gc-350-language-selector).

For a single widget, a container or a reusable composition, see
[component kinds](105-components.md#gc-105-component-kinds). For a page,
a block or a few controls in an existing HTML document, see
[choosing an export](#gc-095-export-grmlt).

Prefer Phosphor icons for recognizable toolbar actions. Keep a localized
`caption` for the tooltip and accessible name and set `labelPosition="tooltip"`
on the menu line. Keep the label visible when the icon alone is ambiguous.

Use one [SettingsPane](350-menus-toolbars-and-windows.md#gc-350-070) for
application settings. Declare only application branches in `settings(options)`.
The framework supplies Appearance last, with Theme, Style and Widgets
as child sections. SettingsPane includes tree search and a title bar for
each section. Pass `tools` to `section` for its own commands. Place the Settings gear
immediately before the right panel opener in the application toolbar.
When there is no right panel, place Settings last.

For a list supplied by an application RPC, use [remoteSelect](410-inputs.md#gc-410-remoteselect)
on an ordinary Page. This offline example starts with Pine Bay. Type `Lake`,
then choose Lake Vale to load its forecast. Typing even a complete name leaves
the key unchanged. Clearing writes null. The popup shows the region and
country below the name. The field displays just the name after selection.
The selector requests the template fields in `hiddenColumns` for both
search and key lookup. This fixture always returns all its fields.

```python
from gramlot import Page as BasePage, endpoint


class Page(BasePage):
    towns = {
        1: {"name": "Pine Bay", "region": "East", "country": "Italy"},
        2: {"name": "Lake Hill", "region": None, "country": "Italy"},
        3: {"name": "Lake Vale", "region": "West", "country": "Italy"},
    }

    def main(self, root):
        pane = root.div(datapath="weather")
        pane.dataSetter(".place", 1)
        pane.remoteSelect(value="^.place", select_method="searchPlaces",
                          lbl="Place", searchDelay=350, templateNull="—",
                          template="<b>{name}</b><br><small>{region} · {country}</small>")
        pane.dataRpc("outlook", place_id="^.place", result_path=".forecast")
        pane.span("^.forecast")

    @endpoint
    def searchPlaces(self, limit, ignoreCase, hiddenColumns, select_qs=None, select_id=None):
        def matches(key, name):
            if select_id is not None:
                return key == select_id
            if ignoreCase:
                return select_qs.casefold() in name.casefold()
            return select_qs in name

        rows = [{"id": key, **town} for key, town in self.towns.items()
                if matches(key, town["name"])]
        return {"rows": rows[:limit], "identifier": "id", "caption": "name"}

    @endpoint
    def outlook(self, place_id):
        return "" if place_id is None else "Sunny in " + self.towns[place_id]["name"]
```

<a id="gc-095-choice-filter"></a>

**Filter the returned choices.** To show only snowy places, include a
`weather` field in each row returned by `searchPlaces`. In the weather pane
above, bind the preference to `.weather` and use this declaration:

```python
pane.remoteSelect(value="^.place", select_method="searchPlaces",
                  filter="matchesWeather", filter_weather="^.weather")
```

The same declaration in JavaScript:

```js
pane.remoteSelect({value:'^.place', select_method:'searchPlaces',
    filter:'matchesWeather', filter_weather:'^.weather'});
```

Both call this synchronous browser Logic method:

```js
export class Logic {
    matchesWeather(node, {record, weather}) {
        return !weather || weather === 'any' || record.weather === weather;
    }
}
```

Use `filter_weather="snow"` for a fixed choice. Each `filter_*` supplies
the argument named after the prefix. Return a boolean and treat `record`
as read-only. For `remoteSelect`, `callbackSelect`, `dbSelect` and
`dbComboBox` it is the full provider row. For `filteringSelect` and
`comboBox` with `values`, `a:Alpha` gives `{id:'a', caption:'Alpha'}`.
A combo store supplies node attributes plus the node value as `id`.

Changing sun to snow to any while the list is open reuses the original
matches for the current query. The latest preference applies when a reply
arrives or a combo store row changes. Only visible suggestions participate
in keyboard navigation. Filtering leaves the selected value, caption,
identity lookup, clear action and free-text editing intact.

**Limit the displayed matches.** Keep the provider's candidate count
separate from the number of suggestions shown. For example, request 12
places and bind the display cap to a positive integer in Data.

```python
pane.dataSetter(".maxResults", 3)
pane.remoteSelect(value="^.place", select_method="searchPlaces", limit=12,
                  filter="matchesWeather", filter_weather="^.weather",
                  maxResults="^.maxResults")
```

```js
pane.dataSetter({destination_path:'.maxResults', value:3});
pane.remoteSelect({value:'^.place', select_method:'searchPlaces', limit:12,
    filter:'matchesWeather', filter_weather:'^.weather', maxResults:'^.maxResults'});
```

If the first six places are sunny, a rain filter can still show matches
seven through nine. The clear command does not use a result slot. Changing
the filter or cap reuses all candidates, including enriched fields. Omit
`maxResults` or set it to null to display all matches. A local filter that
excludes every candidate shows a separate status from an empty search.

Use the circled × to reset an editable nullable choice to null and restore
its placeholder. RPC suggestion searches debounce typing for 200 ms by
default. Set `searchDelay` to change this interval. When the request starts,
the popup shows a non-selectable searching status. Escape cancels the draft.
After a 12-second search timeout, type again to retry.

**Progressive details.** To show initial matches while weather data loads,
add `enrich_method="placeWeather"` to the filtered `remoteSelect` above.
The search endpoint receives `select_progressive=True` for `select_qs`
only. Keep `select_id` lookups complete. Include a JSON-compatible
`detailKey`, `detailPending=True` and a null value for each pending field
in every search row. Keep pending rows visible with
`return record.detailPending || !weather || weather === 'any' || record.weather === weather;`
inside `matchesWeather`.

The detail endpoint receives `keys` as a JSON string containing the list of
detail keys. Validate the keys and their ownership on the server. Return
`{"rows": [{"id": 3, "weather": "snow"}]}` using the original ID types.
The editor matches by ID, fills only null fields, clears `detailPending`
and reapplies the current filter and template. A new search or dismissal
cancels the update. A missing detail leaves the field null.

The provider receives no filter arguments. Use `condition_country="^.country"`
to send `country` to an endpoint that accepts it. Enforce access and query
constraints there. A local filter cannot recover rows beyond the provider's
`limit`, so an empty list need not mean there are no matches in the database.

For a database selector use `DbPage` from `gramlot.db` or `@gramlot/gramlot/db`.
For example, `pane.dbSelect(value="^.customer", table="invc.customer")` stores a
model key. The application supplies the database and controls access to its tables
and columns. The `dbSelect` endpoint reads its key and caption from the model.
To supply your own remote choices, set `select_method` to your endpoint name.
The request contains either `select_qs` or `select_id`. The `select_` prefix is reserved.

A page or PageStore reads the default database through `self.db` or `self.async_db`
and a named database through `self.get_db(name)` or `self.get_async_db(name)`.
JavaScript uses `this.db`, `this.asyncDb`, `this.getDb(name)` and `this.getAsyncDb(name)`.
Storage is `self.storage` or `this.storage`. The `capabilities` of each service have
`base` and `extended` groups of booleans. Unsupported services have all flags false.

Declare additional requirements on the class, for example
`requires = {"db": ["extended.table"], "storage": ["base.node"]}` (a static field
in JavaScript). Use `server` for bootstrap capabilities. These lists accumulate
through inheritance. `DbPage` requires `base.pkey`, `base.caption_field`, and
`base.query`. A host missing a requirement refuses the page. A menu can use
`server.supports_page(PageClass)` or `server.supportsPage(PageClass)` to omit it.

Use [qrCode](495-drawing.md#gc-495-qrcode) directly for a QR image, e.g. `pane.qrCode(value="^.url", size=200)`.
For a linear symbol, [declare barcodes](340-components-and-collections-guide.md#gc-340-050-barcodes)
and use `pane.barCode(value="^.product", format="EAN13")`. Keep identifiers as text.
Both components observe Data. For a format field, [read the widget's choices](350-menus-toolbars-and-windows.md#gc-350-005)
with `values="=_gramlot.widgets.enum?widget=barCode&property=format"`.
Keep example payloads in the page's Data, separate from the supported formats. Scanning and access authorization are separate operations.

The standard `systools` collection supplies the Bag editors and `cssVariableEditor`. Call them directly on a Source container. In the Catalog they appear under Gramlot → systools. [System tools](505-systools.md)

On a hosted page, use a standard Gramlot name such as `icon="save"` to show the packaged Phosphor icon. Use [gramlotCatalog](500-catalog.md) to choose a widget or compare Phosphor Regular and Fill in the searchable Icons grid.
Choose the HTML, SVG or Gramlot tab to search its tree. Setting `components.selectedPath` also selects the matching root.
Give each instance its own `datapath` and height. Read the selected path from
Data. The containing page decides what to do with the selection.

Technical fields use the default suppression of native contact autofill, spelling and writing suggestions. Label the field by its purpose (for example, *Property key*). Supply schema choices through the Gramlot control. A native HTML field can explicitly declare an autocomplete purpose such as `email` when the page calls for it.

To browse a Data Bag and edit the selected node below the Tree, use `pane.bagEditor(storepath=".record")`.
When your page already has a Tree, share its selection with a separate detail editor:

```python
pane.tree(storepath=".record", selectedPath="^.selection")
pane.bagNodeEditor(storepath=".record", selectedPath="^.selection")
```

The value field edits the selected scalar. The embedded `multiValueEditor` edits its attributes.
For a nested Bag, expand it in the Tree to edit a child.

**Gallery lessons and advanced examples.** A widget or component lesson
has one teaching goal. Show as many variants of that component as help the
reader compare its behavior. Include other mechanisms only when the reader
needs them to observe that behavior.

When the goal is to show how several components or mechanisms work together,
present the example as a composition. These examples normally belong in the
advanced gallery. Judge placement by what the reader learns, regardless of
the number of controls or lines of code.

Use [dialog sizing](350-menus-toolbars-and-windows.md#gc-350-042) for
content that changes after opening. Choose `windowRatio` for the viewport
or `parentRatio` for a nested dialog. With `autoSize` the ratio is a cap.
For a [local floating pane](350-menus-toolbars-and-windows.md#gc-350-043),
set `constrainTo` to the container's Source reference or `nodeId`.
Use `parentRatio` to size it against that container. Set `movable` independently.
A manual resize suspends automatic sizing until the next opening.

Use an [application index](#gc-095-110) for navigation. Put page-specific controls
in the destination page. A family of pages can share optional middleware
around the construction of `main` in Python and JavaScript.

A plain URL runs `main(root)` directly. With `?wrapper=data,gallery`, the
outer method `wrapper_data(self, root, next)` passes a container to
`next(root)`. The inner method `wrapper_gallery(self, root, next)` can create
a pane and call `next(pane)` to build `main` in it. JavaScript uses
`wrapperData(root, next)` and `wrapperGallery(root, next)`. Each wrapper may
do work on return or stop by omitting the call. Return the continuation
when forwarding an asynchronous result. Use an async wrapper and
`await next(pane)` for work after an asynchronous step.

Use comma-separated names starting with a lowercase ASCII letter followed by
lowercase letters or digits. Gramlot passes only `wrapper` from the URL to
the initial Source request and consumes it before calling `main`. Unknown
names and invalid selections fail before the chain runs. Use ordinary page
methods, including inherited methods. Keep authorization independent of
middleware because the caller can omit or reorder it.

Use `html_iframe` for native navigation with ordinary HTML attributes and
Gramlot bindings. Use `iframe` for a managed child page. Both produce an
HTML iframe and apply the same sandbox rule to Data-bound `srcdoc`.
Only the managed frame accepts `src_*`, `lazy`, `onStarted`, `copy_paths`
and `publish_paths` and participates in Gramlot family messaging.

In P5 development, a managed same-origin HTTP(S) child inherits the
current UI language through the navigation query. Set `lang` in the
child URL or supply `src_lang` to choose another language. The renderer
keeps other query fields and the fragment. Native frames, external URLs
and inline documents receive no implicit query parameter. A hidden panel
keeps its existing session. A change of URL still navigates the frame.

The live renderer waits for a visible frame with positive layout dimensions
before assigning `src` or `srcdoc`. This includes a displayed panel below the
viewport. A hidden stack panel waits until its first selection. Hiding it again
keeps its page and edits. A later change of URL still navigates the frame.
Use `lazy=False` in Python or `lazy: false` in JavaScript to start immediately.
Static HTML rendering emits the address directly.

Use `connect_onload` for the browser load event. Use `onStarted` to send a
command once a direct Gramlot child is ready. A named Logic method receives
`(node, {pageId})`. Inline Source code runs with the iframe node as `this`
and the child's `pageId` in scope. Repeated announcements and switching panels
do not repeat this hook. A new child session can fire it again. An ordinary
HTML document never announces Gramlot readiness.

```python
pane.iframe(src="^.address", src_wrapper="data", onStarted="this.FIRE('.ready', pageId)")
```

```javascript
pane.iframe({src: '^.address', src_wrapper: 'data', onStarted: "this.FIRE('.ready', pageId)"});
```

A managed iframe can pass query parameters separately from its address. For example,
`pane.iframe(src="^.url", src_wrapper="data")` in Python and
`pane.iframe({src: '^.url', src_wrapper: 'data'})` in JavaScript request
the child's `data` middleware. The child must define that wrapper.

Each `src_<name>` supplies a scalar query parameter named `<name>`.
Use `src_wrapper="^.mode"` for a reactive selection. A change to a bound
parameter or address recomputes the URL from the original `src`. Changing
the resulting URL navigates the iframe. An unset `src` stays unset.
Null and empty string values contribute nothing. Zero and false are values.
Parameters replace matching query keys and preserve unrelated fields and
the fragment. The browser receives only the composed `src`. Other query
parameters remain in the child URL and do not become arguments to `main`.

For a full-height page, give the outer container a definite available height.
Keep that sizing local to the page that owns the layout. A percentage height
depends on its containing block. For a CodeMirror that fills a bounded pane,
set both `box_height="100%"` on its Labelbox and `height="100%"` on the editor.
This keeps long documents scrollable inside the editor.

Make the behavior visible: give the reader a control to try, an observable result and a reason to use that variant.

Give a component family one catalogue entry when its variants answer the same question. Keep small comparisons side by side. For longer examples use a native `tabContainer` with a named `contentPane` for each part. In each language keep the tab order in the source and identify each pane with a descriptive method name or a short section comment. Keep the complete source in Code. Use a separate lesson for a distinct task or prerequisite.

For an adjustable level, place a knob and a slider in a formlet and bind both to the same number. Give them the same bounds and step. For a rating, use the star rating field and bind its maximum if the scale changes. In Base, try **Rotary knob and slider** and **Adjustable star rating**.

Choose button emphasis through `variant`, for example `pane.button("Save", variant="primary")`. See [command buttons](105-components.md#gc-105-095). Keep the component tag unchanged when its variant changes.

Put commands, including Confirm and Cancel, in a native `menu(presentation="bar")`.
Give each `menuline` a caption even if the current theme shows only icons.
Keep the command group recognizable through placement and spacing on a
transparent surface. See [surface roles and toolbar labels](096-themes-and-css.md#gc-096-060).

Display toolbar icons as commands in a native toolbar. A grid of individually bordered form buttons is prohibited for these commands and their catalogue. Use a compact silhouette and a distinct fill or visible edge for a push button. In an icon toolbar, keep the resting command transparent and highlight it on hover, selection or while its popup is open. Reserve shadows for surfaces that need elevation. Preserve the touch target and visible keyboard focus. For placement, grouping, overflow and shared SVG names, use the [toolbar recipe](350-menus-toolbars-and-windows.md#gc-350-050).

Use the Gramlot container, widget, collection or binding whenever it provides
the behaviour a page needs. A local reconstruction in HTML, CSS, Python or
JavaScript is an authoring defect, even when the result looks the same. This
applies to gallery navigation, lessons and review pages on all three hosts.

| When the page needs… | Use |
| --- | --- |
| Related fields with labels on one or more rows | A `formlet` with each field's `lbl`. Set `columns` for a specific arrangement or `col_min_width` to let the available width decide. |
| Read-only values with captions | Put the binding and `lbl` on the same display element. Group related values in a `formlet` so their labels align and the values wrap together on narrow screens. |
| A row or rail of commands | A `menu` with `presentation="bar"` and `menuline` entries. |
| Destinations with a title, a description and an icon | A [`navigationList`](350-menus-toolbars-and-windows.md#gc-350-navigation-list) bound to a Bag. |
| Commands around a workspace | A `framePane` with its bar and content regions. |
| Regions that open, close or resize | A `borderContainer` with the corresponding pane options. |
| Several views in one space | A `tabContainer` for visible tabs or a `stackContainer` bound to the active pane when navigation lives elsewhere. |
| Browsing rows or a hierarchy | A `frameGrid` for rows with commands or a `tree` for branches and leaves. |

In a dialog that edits a draft, put `form=True` on the container that owns
the draft's `datapath`. Declare validation on the fields. Let `formState`
validate, accept and restore the draft. A Save command can then publish the
accepted record in one operation.

For a grid and a chart editing the same collection, bind both to the same
rows. An adaptive formlet can place them side by side on a wide screen and
stack them on a phone while preserving edits. For a drawer, bind the field
and its summary to the same value. The handle can hide and reopen the field
without a controller. Subscribe to changes in panel visibility only when
another part of the page needs those events.

For example, these two fields share responsive columns and a Data context.

```python
def contact_fields(pane):
    fields = pane.formlet(datapath="contact", col_min_width="14rem")
    fields.textbox(lbl="Name", value="^.name")
    fields.textbox(lbl="Email", value="^.email")
```

Give each reusable block a Data context and bind its children with relative
pointers. Prefer a widget's published selection, value or open state to a
controller that copies it. Reserve `dataSetter` for cases that need an explicit
write. When reviewing one, identify what supplies the value and why a binding,
a field default or the page's initial Data cannot express it.

Keep focus, spacing, colours and interaction under the shared theme and widget
contracts. Put the lesson narrative in Explanation and keep Code centred on the
feature. In a multilingual lesson, describe what the reader can try in each
version. A lesson about HTML or SVG can use the element it teaches. Choose
Gramlot components for the surrounding fields, commands and layout.

Write the smallest readable page that demonstrates the behaviour. Keep commands
and fields next to the container that owns them. Reuse the shared recipe when
another page implements the same interaction. The host supplies the standard
collections. Declare additional custom collections on the page that uses them.

During review, inspect the Source and companion CSS, then exercise the affected
interactions, including keyboard focus and a narrow viewport. For a missing
capability, record the use case and the owning component for review.
[Layout containers](420-layout.md) · [Menus and toolbars](350-menus-toolbars-and-windows.md) · [Data binding](097-data-binding.md) · [Themes and CSS](096-themes-and-css.md).

<a id="gc-095-005"></a>

## 005 · A first HTML page

This is an authoring example, not a standalone server command. A server loads the
module and supplies `root`.

```python
from gramlot import Page as BasePage

class Page(BasePage):
    title = "People"

    def main(self, root):
        panel = root.div(id="people")
        panel.h1("People")
        panel.p("Choose a person")
```

`root.div(...)` returns a real SourceBagNode, so nested calls create child Source
nodes. Text is literal text, not parsed HTML. HTML attributes such as `id` are
supported; `class_` escapes the Python keyword. The exported HTML5 collection
defines the vocabulary; its open signatures accept any HTML attribute.

Separate style attributes become CSS styling in the browser: `color='red'`,
`font_size='12px'`, `margin_top='4px'`, `style_aspect_ratio='16/9'`, `rounded=8`. They
compose one `style` attribute with `style='…'`, as the static Builder
`HtmlRenderer` does. `_class` is `class`. They react to Data like any attribute
([Data binding and controllers](097-data-binding.md#gc-095-070)). A length is written
with its CSS unit, except in a few legacy sub-keys such as `rounded`; the rule is in
[Themes and CSS](096-themes-and-css.md#gc-096-040).

### HTML tags and Gramlot components

`input` and `html_button` declare browser HTML tags. `textbox` and `button`
declare Gramlot components with their own parameters and behavior. Select the
`inputs` collection to use `textbox`; command buttons are built in. Use the
`html_` prefix when an HTML tag's name would otherwise select a component.

Both HTML and components use the same renderer-owned Labelbox: `lbl="Name"`
adds a label, `lbl_position="L"` places it beside the content, and `box_*`
styles its surrounding box. For example, `pane.div(lbl="Summary")` can contain
a whole layout, not just a field. See [shared labels](105-components.md#gc-105-020).
Style keywords such as `color` and `padding` describe CSS independently from
HTML attributes such as `type`, `name` and `disabled`.

<a id="gc-095-export-grmlt"></a>

### Choose a page, a block or a direct control

For a recipe page that already contains the instructions, add just a
slider in HTML. If several pages need the same calculator, compose it
once as a block. To study a complete application page, start in the Gallery.

| Goal | Where to start | Result |
| --- | --- | --- |
| Download an application page | In the Gallery, choose **Download .grmlt** on a page that offers it. | A page document containing Source and, optionally, a Data block. |
| Reuse a group of controls in HTML | Compose and test the block in Gramlot Studio. | A trusted `.grmlt` document for `gramlot-grmlt` with a single `pageRoot`, relative bindings and inline defaults. |
| Add one or two controls | Load the embed module once and write the supported tags directly in HTML. | Live controls without a separate document or a Studio project. |

The document APIs are `write_grmlt` and `read_grmlt` in
`gramlot.documents`, and `writeGrmlt` and `readGrmlt` in
`@gramlot/gramlot/documents`. When a builder is already available, serialize its wire
Source so that references and the configured authorization rules apply.
Include only Data intended for the recipient.

Pass the authoring package's `sourceLanguage` to the Builder. A qualified
literal such as a button caption then carries the package language. Explicit
`Salva::[it/action]` keeps its own language and context. Bindings stay intact.
For example, `builder.wire_source(translations.get)` looks up complete
marked strings while writing a document. A missing translation displays the
original text without the marker. In JS use `builder.wireSource(key => translations.get(key))`.
Read nodes on `builder.source`. The wire handle is for serialization only.

```python
from gramlot.documents import read_grmlt, write_grmlt

def export_page(builder, public_data=None):
    return write_grmlt(builder.wire_source(), public_data)

def read_page(text):
    document = read_grmlt(text)
    return document["source"], document["data"]
```

Omitting Data gives `None` on read in Python and `null` in JavaScript.
A page with a separate Data block cannot be mounted by `gramlot-grmlt`.
A saved document does not include server methods or create a standalone
HTML application. A block invoking a server method still needs a host
providing that method. Use local computation in the static example below.

<a id="gc-095-embedded"></a>

### Static HTML with live Gramlot controls

Serve `gramlot-embed.js` as a JavaScript module from your site. Copy it from
`js/dist` after the core build, or use the packaged asset
`runtime_asset("gramlot-embed.js")` in Python or `runtimeAsset("gramlot-embed.js")`
in JavaScript. Load it once per document. It includes the browser runtime.
List the standard collections used by the page on the script, separated by
spaces. Their dependencies are activated automatically (`inputs` brings `tree`).

```html
<script type="module" src="./gramlot-embed.js" collections="inputs"></script>
<gramlot-horizontal-slider datapath="pan" value="^.width" default="30"
    min="10" max="70" step="1" live="true" lbl="Width in cm"></gramlot-horizontal-slider>
<gramlot-grmlt src="./pan.grmlt" datapath="pan"></gramlot-grmlt>
```

Remove the `gramlot-grmlt` line to use the slider on its own. The first direct controls are
`gramlot-horizontal-slider`, `gramlot-vertical-slider` and `gramlot-textbox`.
Use `lbl` to name the real control. The host element is preserved inside
the renderer's field layout. Attributes are read on mount. A slider value
can be numeric or bound. Use `default` for the initial value of a binding.
Use the normal native input and change events on the host page.

The second tag takes a trusted, same-origin HTTP(S) `.grmlt` v1 file with
one GramlotBuilderBag Source rooted at `pageRoot`, inline defaults and no
Data block. Redirects fail. Use a simple instance name for `datapath`.
Author blocks with relative paths. For example, a control bound to
`^.width` in this block and the external slider share `pan.width`.
Use a different path for an independent copy. Each instance gets fresh
Source nodes. Concurrent instances share the document download.
Removing the tag releases its Source and bindings. Data remains in the
page. Changing `src` or `datapath` loads a replacement. Listen on the
element for `load` or `error` (message in `event.detail`).
An unsuccessful fetch or decode leaves the previous view intact.
Optional fallback HTML elements inside the tag remain visible until a
successful mount. Keep recipe text and other permanent content outside.

Use the site's own stylesheet, scoped to the block. The module leaves
the host viewport in place. A Data path provides no security boundary.
Source can run code with the page's privileges and use absolute paths.
Only embed documents you control. Inline actions and formulas require a
compatible CSP. No backend is needed for local computation. Server calls,
companion Logic, stylesheets and third-party engines are outside this
single-file example. A standalone HTML export is a separate operation.

To inspect the shared page, call `openInspector()` on a document element
or import the named function from the same module URL. In development
place this import map **before** the module script. Serve the optional
Inspector from `js/tools` and the two prepared collection modules from
`js/dist/components` using the paths below.

```html
<script type="importmap">
{"imports":{
  "@gramlot/gramlot":"./gramlot-embed.js",
  "@gramlot/gramlot/tools/inspector":"./gramlot-tools-inspector.js",
  "@gramlot/collections/layout":"./components/layout/assets/collection.js",
  "@gramlot/collections/tree":"./components/tree/assets/collection.js"
}}
</script>
```

<a id="gc-095-010"></a>

## 010 · From a page to the browser

During `main` and remote Source construction, use `root.root_builder.page` or
`node.root_builder.page` to reach the current Page in Python. JavaScript uses
`root.rootBuilder.page` or `node.rootBuilder.page`. This also works inside SVG.
The reference stays with the authoring Builder. A Builder created without a
Page has `None` in Python or `null` in JavaScript.

1. The server returns a document with a root element, default `gramlot-root`, and
   the runtime bootstrap.
2. `Gramlot` prepares Data and Source roots and subscribes before requesting main.
3. The server executes `main(root)` and sends a typed SourceBag through TYTX.
4. The generic builder decodes and associates the Source, then Gramlot validates it
   before insertion.
5. Inserting the completed block under Source `main` triggers the renderer.

Later Source insertions, removals and updates use the same subscription. Attribute
updates can update an existing element; structural changes rebuild the affected
subtree and release its owned objects. Framework code owns this work.

The bootstrap creates `PageBootstrap`, loads the theme, selected collections and
page resources in that order, and waits for required CSS before starting the
page. Collection dependencies precede their consumers. A failed required load
stops startup. The framework does not load a data file beside the page. See
[start data of a page](#gc-095-155) and [the server protocol](101-server-protocol.md).
Between validation and DOM construction, each branch installs its Data
declarations ([lifecycle](097-data-binding.md#gc-095-080)).

Every page loads a theme before its own CSS: Gramlot Base, unless the server or
the page chooses another ([Themes and CSS](096-themes-and-css.md#gc-096-005)).
**Base** has the original spacing. **Compact** is an overlay with smaller headings,
gaps, card padding and form controls; load it after Base with `Page.css`:

```python
class Page(BasePage):
    css = ("/themes/palettes/teal.css",)
```

In JavaScript, write `static css = ['/themes/palettes/teal.css']`. Put the
list on a shared application Page base class to avoid repeating it in every page.
HTML elements and classes in `main` stay the same. Application CSS can override
theme rules. Color mode is separate: `data-theme="light"` or `data-theme="dark"` on
the document root, or the system preference when absent. There is no `root.css()`
API.

<a id="gc-095-015"></a>

## 015 · Source built on the server

`main` builds the whole page on the server. A page can declare more Source
fragments with `@source` / `registerSource(...)` and endpoints with `@endpoint` /
`registerEndpoint(...)`. The `remote` attribute mounts a fragment as the content of
an element; from code a fragment is requested with
`gramlot.src.remoteSource(target, method, params)`. See
[Remote content and lazy Data](099-remote-content.md) and
[Calling the server](098-server-calls.md).

<a id="gc-095-020"></a>

## 020 · Where to find the other capabilities

- Data, pointers, formulas, controllers, named logic, bound controls and buttons:
  [Data binding and controllers](097-data-binding.md).
- Endpoints and `dataRpc`: [Calling the server](098-server-calls.md).
- `remote` and `dataRemote`: [Remote content and lazy Data](099-remote-content.md).
- Input components, command buttons and containers:
  [Components](105-components.md).

The tree component is provided through its own collection. Record management,
automatic form persistence and database services are application concerns; do not
infer them from an HTML form or an endpoint-backed selector.
[Excluded declarations](097-data-binding.md#gc-095-085) lists the legacy
declarations that raise an error.

<a id="gc-095-025"></a>

## 025 · SVG inside a page

The exported SVG collection provides the element declarations. Enter its dialect
with `svg`; return to HTML with `html`:

```python
class Page(BasePage):
    def main(self, root):
        drawing = root.svg(viewBox="0 0 100 100", width=100, height=100)
        drawing.circle(cx=20, cy=20, r=10, stroke="red", stroke_width=2)
        drawing.html(width=80, height=25).div("A label")
```

`html` creates an SVG `foreignObject` whose children are HTML. The same Source
subscription handles SVG insertions, attribute changes and removals; ordinary
attribute changes preserve the DOM element. `stroke_width` becomes the SVG
`stroke-width` attribute. This is SVG attribute adaptation, not general CSS
styling. JavaScript page authoring has equivalent `root.svg({...}).circle({...})`
calls.

SVG presentation attributes (`fill`, `stroke`, `stroke-width`, `opacity`,
`transform` and the others) accept `^` pointers like every other attribute. A null
value removes the attribute
([Data binding and controllers](097-data-binding.md#gc-095-070)).

<a id="gc-095-svg-movable"></a>

### Move a node or branch

Drag B in the example to move just B. Shift-drag B to move C with it.
On touch, hold for half a second before dragging a branch. Click or tap a
group to select it through its ordinary `connect_onclick` handler. A drag
starts at five screen pixels and suppresses that click. A cancelled node
drag discards its preview. A second touch cancels the preview and starts
a pinch around the midpoint of the two fingers. On a trackpad, pinch over
the drawing to zoom around the pointer. The browser reports this through
Ctrl-wheel or native gesture events. Ordinary wheel input remains available
for scrolling. Drag the lower right corner of the example panel to resize
it horizontally and vertically.

Declare standard event bindings on the SVG group. In the example,
`connect_onmouseenter` and `connect_onmouseleave` track the pointer across
the whole node, including its label. `connect_onclick` selects the node
and `connect_ondblclick` records the last double click. The browser sends
two clicks before a double click. Each method receives the declaring
Source node and the event, even when the target is a child shape.

For a toolbar, place the SVG inside `panel.canvasSvg(height="300px")`.
**Show grid** covers the viewport, including the space beyond the SVG
when zooming out. The thin horizontal slider sets `gridStep` from 1 to 100 SVG units
(default 10, in increments of 1). The value stays visible beside the slider. Set `gridStep=20` for a different starting value or bind
`gridStep="^.step"` to share it with Data. Zoom changes the apparent
spacing and pan keeps the grid aligned to the drawing. Neither changes
the step. **Snap to grid**
aligns the dragged group's origin to the nearest intersection even when the
grid is hidden. Both controls start off and belong to this canvas alone.
Only the dragged group snaps. Its logical descendants travel the same
distance when dragging a branch, keeping their spacing. Neither switch
moves any nodes by itself. A plain SVG still works without the toolbar.

**Zoom in** and **Zoom out** change the scale around the viewport center
by a factor of 1.25 and its inverse. The percentage tracks the buttons,
pinch and Data changes.

**Undo** and **Redo** each act on one completed drag, including a whole
branch and its connections. Each command appears in the toolbar or its
overflow menu only when a step is available in that direction. A new move
after Undo discards the redo steps.
The canvas keeps its own history in memory. Replacing the bound offsets
starts a new history. **Restore layout** clears offsets and history, keeping
zoom, scrolling, selection and both grid settings. These controls also
work without external bindings.

Set `movable=True` on the live `svg` to enable pinch and background pan,
even for a drawing without movable groups. Give it a scrollable container.
The background moves only where the drawing overflows. `zoom` is a
percentage (100 initially). Bind it to a positive number with `^.zoom` to
synchronize pinch and a control without rebuilding the diagram.

Set `movable=True` on each draggable `g`. Use a unique `moveId` per drawing
(letters, digits and underscores). Use `moveParent` for the logical parent.
Keep the groups and their edges in the same SVG coordinate system as
siblings. Connecting two groups does not make one the parent of the other.

On a `line` with numeric endpoints or a `path` with one absolute cubic
(`M x y C x1 y1 x2 y2 x y`), set `moveFrom` and `moveTo` to the group IDs.
Each endpoint keeps its original position relative to its group. Each
cubic control follows the adjacent endpoint. The original Source geometry
stays intact.

By default offsets belong to the live SVG instance. Use
`moveOffsets="^.offsets"` to share them with the page. A completed drag
writes a Bag keyed by group ID, with numeric `dx` and `dy` in SVG units in
each child Bag. Replace the binding value with an empty Bag or null to
restore the current automatic layout without resetting zoom or requesting
a new diagram. Keep the Bag outside a rebuilt branch to retain offsets for
the same diagram. Clear it when changing to unrelated data.

```{literalinclude} examples/svg/movement.py
:language: python
```

```{literalinclude} examples/svg/movement.js
:language: javascript
```

<a id="gc-095-030"></a>

## 030 · Freeze a rendered branch

The runtime offers `app.src.renderer.freeze(node)` and `app.src.renderer.unfreeze(node)`
for a mounted SourceNode. Freeze is an idempotent flag, not a counter. Source
changes normally; the branch's existing DOM remains visible and its rendering
events are discarded. Other branches continue updating synchronously in FIFO order.

```javascript
const root = app.src.builder.wrapSource(app.src.source.getItem('main'));
const panel = root.section();
panel.span('Old content');
app.src.renderer.freeze(panel);
panel.value.clear();
app.src.builder.wrapSource(panel).span('Final content');
app.src.renderer.unfreeze(panel);
```

Unfreeze releases that branch and all descendants, then rebuilds from current
Source. If an ancestor remains frozen, it only releases the flags; rendering waits
for that ancestor. Releasing a parent therefore also releases frozen children.
There is no event replay, timer or Source rollback. Rendering errors propagate.

Old DOM records and their references/cleanup callbacks remain until rebuild or
renderer disposal, even for descendants removed from Source during freeze. If the
frozen root itself was deleted, unfreeze removes its old DOM without recreating it.
An ancestor removed/rebuilt outside that frozen branch disposes its records normally;
freeze/unfreeze require a currently mounted record. These are runtime APIs, not
Python page event declarations or generic SourceBag methods.

Freeze suspends only structural rebuilding. Elements already built inside a frozen
branch still react to Data changes. A branch inserted under a freeze installs its
Data declarations at once; its DOM and `_onBuilt` wait for the thaw
([lifecycle](097-data-binding.md#gc-095-080)).

<a id="gc-095-035"></a>

## 035 · Changing an element type

To replace a live `div` with a `section`, delete its Source node and insert a new
`section` through the builder. Deletion releases the old DOM and owned resources;
insertion renders the new node. Choose the insertion position explicitly when
sibling order matters. Changing only the tag in place is not supported; do not use
an extended `BagNode.setValue` tag argument. Ordinary value and attribute updates
continue through their Source methods.

<a id="gc-095-095"></a>

## 095 · Sending and saving data: `gramlot.utl.inout`

`gramlot.utl.inout` holds what a page sends, receives, saves and downloads. It is part
of the browser runtime, so Python and JavaScript pages use it alike: from inline
code (`action="gramlot.utl.inout.sendMail('modulo', 'office@example.org')"`) or from a
`Logic` method (`this.page.utl.inout`). Each function takes the Data path of a Bag
branch, here `modulo`.

```python
root.button("Send by email", action="gramlot.utl.inout.sendMail('modulo', 'office@example.org')")
root.button("Save", action="gramlot.utl.inout.save('modulo', 'registration.json')")
root.button("Reload", action="gramlot.utl.inout.restore('modulo')")
```

| Function | Effect |
|---|---|
| `sendMail(path, email)` | Prepares an email in the mail program of the user (`mailto:`): recipient `email`, subject the page title, one line `name: Rossi` per value, `address.street: …` for a nested value. The email leaves when the user presses send. |
| `sendHttp(path, url)` | Sends the branch as a JSON object with an HTTP `POST` to `url`; resolves with the response, rejects on a status outside 200–299. |
| `save(path, name)` | Saves the branch as a TYTX file named `name`. |
| `restore(path)` | Opens the choice of a local file and loads a file written by `save` into `path`, with the exact types: dates and decimals come back as dates and decimals. Cancelling rejects with `AbortError` and leaves Data unchanged. |
| `download(path, name, 'json' \| 'xml')` | Exports the branch for other programs: `Bag.toJson`, or `Bag.toXml` inside one root element named after the last segment of `path`. Types become text. |

- A date is written `1990-05-02` in the email; a date with a time keeps its ISO text.
- An email longer than 2000 characters, the practical limit of a `mailto:` link,
  raises an error that names its length; use `sendHttp` or `save` instead.
- A missing path, or a value that is not a Bag, raises
  `gramlot.utl.inout: no data Bag at '<path>'`.
- `restore` opens a file dialog, so it runs from a user action such as a button.
- JSON and XML are export formats only: `restore` reads back the files of `save`.
  The decoded root must be a typed Bag; plain objects, lists and scalar roots
  are rejected without replacing the existing Data branch.
- Inline code needs a Content Security Policy that allows `'unsafe-eval'`
  ([Classes and server adapters](090-classes-and-hosts.md#gc-090-035)); under a
  strict policy call the functions from `Logic`.
- `sendHttp` reaches the addresses that the Content Security Policy of the page
  allows in `connect-src`.

Gallery lesson: *Data exchange*.

<a id="gc-095-110"></a>

## 110 · A reusable application index and an installable root

Block ID: **GC-095-110**.

Three classes separate these responsibilities: `FramePage`
provides a five-region frame, `IndexPage` adds navigation and retained page tabs,
and an application supplies its own region contents. The gallery is one such
application; the core does not depend on it.

`FramePage` always provides `center(pane)`. The optional `top(pane)`,
`bottom(pane)`, `left(pane)` and `right(pane)` hooks create their region only
when defined, including inherited implementations. Each hook receives a
contentPane and sets its dimensions, splitter/drawer attributes and contents.
An undefined outer region occupies no space and has no drawer.

For a Python application, put this in `pages/index.py`:

```python
from genro_bag import Bag
from gramlot import IndexPage


class Page(IndexPage):
    title = "My application"

    @property
    def navigation(self):
        navigation = Bag()
        navigation.set_item("work", Bag(), title="Work")
        navigation.set_item("work.hello", None, title="Hello", url="hello")
        return navigation

    def top(self, pane):
        pane.set_attr({"height": "42px"})
        pane.h1(self.title)

    def right(self, pane):
        pane.set_attr({"width": "280px", "splitter": True,
                       "drawer": "close", "drawer_label": "Tools"})
        pane.p("Application tools")
```

Its companion `pages/index.js` connects the standard browser behavior:

```javascript
export {IndexLogic as Logic} from '@gramlot/gramlot/page';
```

Create `pages/hello.py` as an ordinary Page. The navigation URL is passed to its
iframe unchanged. The same exact URL identifies the same tab, preserving its
Source, Data and iframe state. No separate application key is required and URLs
are not normalized. A node without a URL only groups children. A folder can
have both a URL and resolver-backed children: selecting its label opens its own
page; its expansion arrow loads its children.

The browser creates the iframe locally. Its title comes from the navigation
node's `title` or its label. Selecting the URL requires no Source RPC to the
index. The destination still loads its own page and may call a server.

The index rail, navigation drawer, settings pane and page load error titles
use English captions. The page `locale` still controls date and number
formatting. Application sections supply their own captions.

`IndexPage.left` declares the tree and `IndexPage.center` its tabContainer. The tree uses `navigation=True`: a tap on a folder opens or closes it and opens no page. A `url` on a folder node is not opened from the tree. Put the introduction of a folder in a child page, for example an Overview entry.
Call the corresponding superclass hook when adding content to either region.
`behavior(shell)` declares the standard startup controller. `datapath` defaults
to `index`; its Data contains `navigation`, `navigationSelection`, `navigationSearch`, `active` and
`opened`. Active pages are identified by URL; opened records retain panel labels
and navigation paths. `shell_id` (JS `shellId`) defaults to `index`. For multiple
indexes in one document, give each shell a distinct ID and Data path. Relative
paths such as `.leftIndex` inherit the containing Source's datapath. The tree and
tabs use `.navigation`, `^.navigationSelection` and `^.active` in their own scope.
The search field above the tree writes `^.navigationSearch`. The tree reads it as
its `searchText` and shows only the entries that match.
Use `textbox(variant="search", live=True, value="^.query")` for free text
and `filteringSelect(variant="search", values=..., value="^.choice")` for
a search that selects a code. Keep the FrameGrid `searchBox` for column
filters. All use the same compact rounded presentation with a magnifier and
a clear button that appears when the field contains text. Base sets
`--gramlot-search-width` to 240px. Search fields shrink in narrower
containers and keep their preferred width when more space is available.
Set `index_url` (JS `indexUrl`) to the URL of a page. That page fills the center
while no page is open. It is in a frame with no tab. It receives the settings, as
each frame of `openframe`. The frame hides when a page opens. The tabs hide while
no page is open. The Data keys `indexHidden` and `tabsHidden` hold the two states.
With no `index_url` the center has only the tabs.
There is no tab-count or eviction policy.

The owning Source node retains the coordinator through its internal `_internal.indexContext`
attachment; Logic only supplies behavior. `IndexLogic.indexMount(node, options)` receives
the startup controller's Source node and mounts its parent shell, without a DOM
ID lookup or a Logic field. The optional `options` object holds `onSelection`,
`prepareEntry`, `state`, `createEntry` and `onLoad`, and `indexMount` passes them to `mountIndexPage`. Its Data registrations, its Source subscription and
pending entries are released through the renderer's existing Source disposal
mechanism. Each iframe page has its own Gramlot, Source and Data. Detaching a
containing panel moves DOM only: its Source, Data scope, coordinator and iframe
element are retained.

The coordinator reaches its state by address. The `state` option of
`mountIndexPage` is the absolute Data path of the index state; it defaults to the
shell's datapath. A Bag is not accepted. `navigationSelection` and `active` are
observed at their paths through the Data router, so a value written there by the
tree, the tabs or the application selects a page. `navigation` and `opened` are
read at their paths when they are used: a navigation Bag replaced at its path is
the one the next selection reads. Each entry keeps `url`, `path`, `title`,
`paneLabel` and `loading`; `entry.pane` and `entry.node` read the tab panel (by
`paneLabel` in the tabs) and the navigation node (by `path`) on each access. A
panel removed from the tabs, by its close button or by the application, closes
its entry.

`mountIndexPage` also accepts `onLoad(url, status, error)`. Each new load emits
`loading`, followed once by `ready`, `error` or `cancelled`, including loads that
finish in a background tab. Closing a pending tab or disposing its index emits
`cancelled`; late replies are ignored, including after reopening the same URL.
Closing an already loaded tab does not emit another load outcome. `ready` reports
successful panel preparation, not completion of the iframe's own page resources.
A callback failure is reported separately without changing an outcome already sent.

Load outcomes do not select tabs. `onSelection(entries, active)` reports the current
selection, and the active entry's `loading` flag determines its indicator. Consumers
must not clear a current spinner merely because a different URL completed. During
index disposal, callbacks settle pending loads but must not update disposed UI.

The JavaScript equivalent uses `static navigation` (a Bag or a getter returning
one), `static datapath` and the same five region hooks. Its file `index_aux.js` exports IndexLogic
as Logic. Custom Logic delegates to the coordinator; Logic
classes themselves cannot inherit under the existing Logic contract.

The gallery builds a navigation Bag from its catalogue. An executable
`00-index.py` or `00-index.js` supplies its own introduction. A Markdown
overview uses the gallery's welcome page with a fragment identifying the text.
The catalogue requests `?wrapper=data,gallery` before any fragment. The
destination supplies the lesson views and Inspector. The index
shares its theme with same-origin Gramlot pages in its frames.

Applications with lazy directories can use `NavigationResolver` to request
children over RPC and cancel nested requests. File discovery belongs to the
application and its host. Opening a known URL remains local.

### Build a site with the gallery's structure

IndexPage and MultiFramePage provide SettingsPane automatically.
For a project default, set `.density` to an integer from −4 to +4 in the
shell's Data. Leave individual dimensions unset in a catalog example so the
same control follows each choice. [Appearance settings](096-themes-and-css.md#gc-096-065)

The shared index builds a Navigation rail, title header and Settings panel from standard Gramlot components. Set `title`, `logo_url` (JavaScript `logoUrl`) and a navigation Bag. Set `navigation_selection` (JS `navigationSelection`) to a navigation path to open that page on startup. Set `index_url` (JS `indexUrl`) to the URL of the page that fills the center while no page is open. Each subclass can add tools with `toolbar(rail)`, header content with `header(pane)`, and application sections with `settings(options)`. The header hook returns its header. Each `options.section(path, title)` returns a content pane. The settings hook has no return value. Set `theme_group` (JS `themeGroup`) to the same string on separate index pages to share the preference across browser tabs on the same origin. With no group, each pathname has its own preference. The standard settings IDs use the shell ID as their prefix. A project can set `settings_id` (JS `settingsId`) to choose a distinct prefix. The standard Navigation action writes the local `.navigationOpen`; the Settings action writes `.settingsOpen`. A click on the drawer handle updates the same navigation field. [Shared themes and retained tabs](096-themes-and-css.md#gc-096-045)

Use `IndexPage` for a navigation tree plus retained iframe tabs. Use `FramePage`
when the center is your own layout and you do not need that navigation/tab
coordinator. Both are ordinary Page base classes; region hooks belong to your
application and are the extension points.

| Region hook | A typical application supplies | Keep from IndexPage |
| --- | --- | --- |
| `top(pane)` | Branding, title, toolbar | No prescribed contents |
| `left(pane)` | Navigation width, logo, drawer presentation | Call `super().left(pane)` for the tree |
| `center(pane)` | Tab presentation | Call `super().center(pane)` for the retained tabs |
| `right(pane)` | Tools, details or a Code panel | No prescribed contents or automatic source viewer |
| `bottom(pane)` | Output drawer or status | No prescribed contents |

Put the root Page above the pages it navigates to. A concrete numbered layout is:

```text
pages/
    index.py
    index.js
    01-work/
        00-index.py
        01-hello.py
```

`pages/index.py` is the entry point served at `/` (or at the application's mount).
`00-index.py` is the page describing a navigation directory; it is not a replacement
for the host's root `index.py`. Numbering sorts siblings and remains in the URL.
Use lowercase names with underscores inside names, such as `08-html_svg`.
Keep each nested directory in its public path.

In the root Page above, replace `navigation` with:

```python
    @property
    def navigation(self):
        navigation = Bag()
        children = Bag()
        children.set_item("hello", None, title="Hello", url="01-work/01-hello")
        navigation.set_item("work", children, title="Work", url="01-work/00-index")
        return navigation
```

The Bag label (`work`, `hello`) identifies a node within its parent. `title` is
what the tree and tab show; `url` identifies the page and the retained tab.
The folder has both children and a URL: its arrow expands the children, and its
caption opens its description. Do not add `00-index` again as a child.
For a small static menu, author this Bag directly. For generated navigation,
populate `title` from the target module's `Page.title`; the core does not import
page modules automatically to discover navigation captions.

Create `pages/01-work/00-index.py`:

```python
from gramlot import Page as BasePage


class Page(BasePage):
    title = "Work"
    css = ("/themes/gramlot-base/theme.css",)

    def main(self, root):
        page = root.main(padding="24px")
        page.h1(self.title)
        page.p("Choose a work page in the navigation tree.")
```

Create `pages/01-work/01-hello.py`:

```python
from gramlot import Page as BasePage


class Page(BasePage):
    title = "Hello"
    css = ("/themes/gramlot-base/theme.css",)

    def main(self, root):
        page = root.main(padding="24px")
        page.h1(self.title)
        page.textbox(lbl="Name", value="^name", default="Ada", live=True)
        page.p("^name", mask="Hello, {}")
```

Keep the root `index.js` re-export of `IndexLogic` shown above. The two child
pages need no Logic companion because their behavior is entirely declarative.
The center starts empty until a page is selected.
Select Hello, edit its name, visit Work, then select Hello again: the same iframe
is retained, so its Data and input stay unchanged. Reloading the browser document
starts a new instance; retained tabs are not cross-reload persistence.

### Configure navigation and drawers through Source

Add these hooks to the root Page to refine its navigation and bottom drawer:

```python
    def left(self, pane):
        super().left(pane)
        pane.set_attr({"width": "260px", "drawer_label": "Navigation"})
        pane.value.get_node("tree").set_attr({"autoCollapse": True})

    def bottom(self, pane):
        pane.set_attr({"height": "140px", "drawer": "close",
                       "drawer_label": "Output", "padding": "12px"})
        pane.p("Build output appears here.")
```

Leave `center` inherited unless you need to customize it. If you override it,
keep the superclass tabContainer at `frame.center.tabs`; the standard coordinator
uses that Source structure. Region sizes, `splitter`, `drawer`, `drawer_label`,
`drawer_icon` and `drawer_minimize` are described in
[borderContainer, GC-105 §100](105-components.md).
Automatic Source/Data visibility updates are immediate. Activating a drawer
handle uses its transition (including native keyboard activation); splitter
resizing remains live. Do not simulate an operator click to initialize a drawer.

### Serve the index and its destinations

GramlotServer provides the standard layout, tree, buttons and inputs collections used by the index. A normal application declares its navigation and the browser companion above. Applications declare additional custom collections only when their own pages need them. See [collection activation](105-components.md) and [resource ownership](340-components-and-collections-guide.md#gc-340-055).

Navigation URLs are resolved by the iframe against the shell document URL. The
relative paths in this example work at `/` and at a mounted root such as `/app/`.
For another shell location, author the appropriate paths explicitly. `IndexPage`
passes URLs unchanged: it does not prepend `pages/`, rewrite short catalogue
keys or translate them to filesystem paths. The host must serve those exact
routes and their `.css` / Logic companions. For a static export, use the actual
nested `…/index.html` URLs produced by that exporter.

### Grow the tree with directory resolvers

A filesystem tree is application/host policy, not part of FramePage. To reproduce
the gallery convention, the server reads one directory level, orders files and
directories together by numeric filename, reads executable captions from
`Page.title`, and omits `00-index` from the returned children. It must keep requests
inside its configured pages root. Each returned node has `title` and, when
selectable, `url`; directory nodes also have `directory` and an unresolved value.

Expose that one-level reader through an `@endpoint` taking `directory` and
returning a Bag. In the root's building phase (`_onBuilt`), attach a
`NavigationResolver` to each root directory with `navigation.setResolver`:

```javascript
const resolver = new NavigationResolver({
    gramlot: this.page.src.renderer.binding.gramlot,
    method: 'navigation_section',
    directory: node.attr.directory,
    onError: error => state.setItem('navigationError', error.message),
});
navigation.setResolver(node.label, resolver);
```

This is a fragment inside the application's Logic initialization: `navigation` is
its navigation Bag, `state` is its index Data Bag and `node` is the directory node.
Import `NavigationResolver` from `@gramlot/gramlot`. Register cleanup on the
shell's disposal and call `resolver.abort()` for the installed roots. The resolver
wraps nested directory nodes returned by the endpoint, caches loaded levels and
aborts nested requests on cleanup. Expanding the arrow performs the request;
selecting the label only opens its URL. Initialize the resolvers before starting
the ordinary index coordinator. With custom Logic, delegate its `indexMount`
method to `IndexLogic.prototype.indexMount.call(this, node, options)` rather than
subclassing a Logic class. The sidebar tools and the navigation drawer need no
delegation: the core registers them in the logic group `gramlot_index`.

### Build the destination page

The selected iframe copies `_gramlot.settings` from the index to the same
[Data path](097-data-binding.md#gc-095-175) in the child. Each child owns its
Source, Data and lifecycle. Use <a href="#gc-095-115">frame publish</a> to
request a change in the parent.

For an explicitly authored frame, including the initial `index_url`, use
`self.openframe(pane, caption, url)` or `this.openframe(pane, {caption, url})`.
It returns the iframe and accepts additional iframe attributes. An empty or
non-string URL raises `ValueError` in Python and `TypeError` in JavaScript.

When migrating a server-side `panel(pane, node)` override, move the shared
presentation to the destination's wrapper. The index no longer calls
`index_panel`. For documents such as Markdown, supply a URL for a page that
renders the document. The core file server executes pages.

### The manifest belongs to the root

Installation is also available to an ordinary `Page`: it does not require
`IndexPage`. `installable` defaults to false. Only the application's root page
can advertise `/app.webmanifest`; enabling it on a child page has no effect.
The root's default `manifest` method builds `id`, `name`, `short_name`,
`start_url`, `scope`, `display: "standalone"` and `icons` from its properties.
It uses the application's mount prefix for identity, scope and launch URL.

Override the method to customize standard manifest fields:

```python
def manifest(self, *, base_url="./"):
    return {
        **super().manifest(base_url=base_url),
        "description": "My team's workspace",
        "background_color": "#ffffff",
    }
```

In JavaScript the signature is `manifest({baseUrl = './'} = {})`, with
`super.manifest({baseUrl})`. The result must be a JSON object. An override may
supply additional icon sizes or replace the icons. The manifest is public
application metadata: keep user/session data out of it.

Python and Node serve this method as a plain HTTP GET/HEAD resource, without a
Gramlot RPC envelope, `@endpoint` or `registerEndpoint`. A disabled root returns
404. Serverless directory export writes the method's result to
`app.webmanifest`, with relative scope and start URL. A single-file export rejects
an installable root: choose directory export for installation.

### Open the application in its own window

Serve the application over HTTPS, or on localhost for development. The index
Settings panel offers installation instructions and, when the browser supplies its
installation prompt, an **Install** button. Dismissing the prompt leaves the
browser's own installation menu available. On Safari for macOS Sonoma or later,
use **File → Add to Dock**; see [Apple's web-app guide](https://support.apple.com/en-gb/104996).

The Python and Node servers must remain available. Serverless runs its application
in the browser, but installation still needs a static HTTP(S) origin. Opening
`index.html` directly from disk remains supported for running a directory export;
it is not the installation path. This feature adds no service worker or offline
cache, and does not install anything without the user's browser confirmation.

<a id="gc-095-115"></a>

## 115 · Messages, authored references and ask

Page and Source-node topics use the controller pipeline of
[Data binding and controllers](097-data-binding.md#gc-095-055). Gallery lessons:
*Publish and subscribe*, *Parent and child messages* and *Actions, confirmations and
references*.

### Reuse a controller from a click or a message

```python
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        pane = root.main(datapath="messages")
        pane.p("^.summary")
        pane.dataController("this.SET('.summary', text)", subscribe_saved=True)
        pane.button("Publish").dataController(
            "gramlot.publish('saved', {text: 'Hello'})")
```

`subscribe_saved=True` activates that controller whenever the page publishes
`saved`. No Data trigger path is needed. Repeating the same message delivers it
again. Use `func` with a named Logic method for reusable behavior and a strict
Content Security Policy; the inline snippets here require the permissive profile.

A message adds named arguments. Declared controller arguments take precedence;
`_reason` is the topic and `_subscription_kwargs` is the original payload.
Data triggers and messages share the same controller/formula/RPC implementation,
including `_delay`, `_if`/`_else` and lifecycle. As in legacy, a provider subscription
registers by declaration presence, even with `False`. `_userChanges` retains its
exact-level filter: ordinary topic names do not pass that filter.

For an imperative subscription:

```javascript
const handle = gramlot.subscribe('saved', payload => console.log(payload.text));
gramlot.publish('saved', {text: 'Hello'});
gramlot.unsubscribe(handle);
```

Callbacks run synchronously in registration order; equal payloads are not suppressed.
Exceptions stop the remaining callbacks. Nested publication is allowed. A registration
added during delivery starts with the next publication; removal is immediate.
Unsubscribe handles belong to their page. Declarative subscriptions disappear with
the Source node; imperative subscriptions last until unsubscribed or page disposal.
Returned callback promises are not awaited by `publish`.

### Address an individual Source node

```python
target = pane.div(selfsubscribe_refresh="this.SET('.summary', p_0.text)")
pane.button("Refresh", target=target,
            action="target.publish('refresh', {text: 'Updated'})")
```

The button receives the `div` as its `target` attribute. Gramlot resolves it to
the mounted node when the action runs. The next section gives the rules.

### Source node references

Pass a Source node directly as an attribute value of another node. You can give it
when you create the node or later with `set_attr`/`setAttr`. When Gramlot renders or
serializes the Source, it replaces the node with the descriptor
`{"$gramlotRef": id, "kind": "node"}`. You do not call `builder.reference()` for this.
The Python and JS Builders apply the same rule.

- The Builder keeps the id in the `__ref` attribute of the target node.
  The same node always gives the same id.
- The descriptor and `__ref` are Source data. They go to the browser with the
  Source, also through TYTX.
- In the browser, Gramlot resolves the descriptor to the mounted node when the code
  runs. A removed node gives an error, also after an ask wait.

Gramlot resolves descriptors in these places:

- the declared arguments of `dataController`, `dataFormula`, `dataRpc` and
  `remote` providers;
- `selfsubscribe_*` handlers and button `action` arguments;
- `stack` of [Stack buttons](105-components.md#gc-105-stack-buttons)
- `constrainTo` of a [local floating pane](350-menus-toolbars-and-windows.md#gc-350-043).

In other browser code, call `gramlot.dom.reference(descriptor)` to get the Source node.
Call `gramlot.dom.getDomNode(node)` to get its DOM element.

Limits:

- Gramlot converts only a direct attribute value. A node in a dict or in a list
  stays a live object. A transport boundary rejects a live object.
- The only kind is `node`. In the browser, `gramlot.dom.getDomNode(node)` gives the DOM
  element. A component is a custom element, so its DOM element is the component instance.
- A reference is valid only in its page. A node built by another server request is not
  available as an object: give it a `nodeId`.

GenroPy authors find the legacy helpers here:

| GenroPy | Gramlot |
|---|---|
| node as a keyword value (`js_sourceNode`) | node as an attribute value, kind `node` |
| `js_domNode` | node as an attribute value, then `gramlot.dom.getDomNode(node)` |
| `js_widget` | node as an attribute value, then `gramlot.dom.getDomNode(node)`: the component instance |
| `js_form` | no equivalent: Gramlot has no form object |

`target.publish` addresses its `selfsubscribe_refresh` handler. Rendered-node inline
handlers receive the single payload as `p_0`; dotted named Logic handlers receive
`(node, payload)`. Providers use their usual argument signatures. A node with
`nodeId="editor"` can also receive
`gramlot.publish({topic: 'refresh', nodeId: 'editor'}, {text: 'Updated'})`.
Source `subscribe`/`unsubscribe` keep their Bag-observation meaning;
they are not topic APIs. Node self-topics retain legacy qualified topic naming.

### Ask before executing

```python
pane.button("Send").dataController(
    "gramlot.publish('saved', {text})",
    _ask=dict(title="Message", fields=[
        dict(name="text", lbl="Message", required=True)
    ]),
    text="Hello")
```

The dialog is built with Gramlot Source, Data and HTML controls. Confirm
runs the controller once; Cancel or Escape runs no action. Values entered in the
dialog override current arguments and are also available as `_askResult`. A node
removed while waiting cannot execute later. Temporary Source and Data are removed
when the dialog closes. Repeated activations create separate prompts.

Use `ask` for a button `action`, `_ask` for a controller, formula or RPC. A string
`_ask="Proceed?"` accepts `_ask_title`, `_ask_if` and `_ask_onCancel`. A false
`_ask_if` skips the prompt and continues execution. A dictionary accepts `title`,
`msg`, `fields`, `_if` and legacy `askIf`; dictionary `_if` controls prompting.
The legacy `askIf` option by itself does **not** suppress the dialog when false;
its modifier options are not supported. Provider `_if` is evaluated after ask, as in
legacy. There is no fluent `.ask()` method.

In a controller or RPC confirmation, use `{name}` in `msg` or `title` to
insert the current argument when the dialog opens. For example,
`_ask=dict(title="Hello {name}", msg="Send a greeting to {name}?")` uses the
argument `name` directly. The string form and `_ask_title` accept the same
placeholders. Missing names stay in braces. A whole Data pointer such as
`^ui.confirmation` keeps its normal binding.

Each field requires a unique simple `name`; optional `lbl` is its label. Supported
fields: HTML `input`, `textarea` or `select`, input types `text`, `number`, `date`,
`checkbox`, `email`, `password`, `url`, `tel`; options `default_value`, `required`,
`min`, `max`, `step`, `placeholder`. A `select` field requires `values`, the legacy
text of `code:caption` items separated by commas, such as `"xls:Excel,csv:CSV"`. An
item without a caption shows its code. The field returns the code. Current arguments supply initial values before
field defaults. The validity checks of the browser apply. Unsupported legacy widgets
or options raise an error; no general widget collection is implied.

### Publish to a parent or selected child

```javascript
gramlot.publish({topic: 'refresh', iframe: 'detail'}, {text: 'Hello'});
gramlot.publish({topic: 'refresh', parent: true}, {text: 'Reply'});
gramlot.publish({topic: 'refresh', iframe: '*'}, {text: 'Hello'});
// Development: a registered direct Gramlot child, including an opened window.
gramlot.publish({topic: 'refresh', pageId: childPageId}, {text: 'Hello'});
```

The `iframe` selector accepts its HTML ID or a local iframe Source reference passed
from Python. `parent` addresses the direct frame parent or opener. In the current
development implementation, `pageId` selects a registered direct Gramlot child,
including a popup. The descriptor replaces the
first topic argument, as in legacy; there is no third routing argument.

`iframe: '*'` sends the publication to each ready child page. Each of these pages
delivers it to its subscribers and sends it to its own child pages. With no ready
child page the publication is local only, with no error.

Local subscribers run first, then forwarding uses `postMessage`, even for same-origin
frames. The receiving page activates its ordinary subscriptions and does not forward
again automatically, except a publication of `iframe: '*'`. The target must be a connected, ready Gramlot page. Invalid or
unready targets fail before local delivery; no queue, replay or acknowledgement is
provided. A local callback error prevents forwarding. Reloading a child establishes
a new session; disposed/stale sessions are rejected.

The common family connection checks the exact parent/owned iframe or registered
same-origin opener-linked popup, expected origin and
session. Opaque sandbox/file origins use wildcard targetOrigin with the exact
window/session checks retained. Payloads cross as TYTX data. Live Source/DOM
objects remain local and are rejected by frame and RPC transport; the iframe
reference selects a local destination, not a remote live object.

Each Gramlot manages its own direct children. Closing a page or removing a Source
iframe closes its registered descendants recursively, including their popup
windows. Ordinary non-Gramlot windows are excluded. The common family protocol
also carries binder and RPC traffic when a server WebSocket is configured;
family membership and publication do not require a WebSocket. Only the primary
opens a physical socket. Browser scheduling may delay detection of a destroyed
parent when its final close message is lost.

In the isolated Python/Uvicorn PageStore PoC, `server: true` sends a publication
through the shared WebSocket to the sender's PageStore. An optional `pageId`
selects another live PageStore of the same owner, including on another socket:

```javascript
gramlot.publish({topic: 'load_customer', server: true}, {pkey: 27});
gramlot.publish({topic: 'load_customer', server: true, pageId: otherPageId},
                {pkey: 27});
```

The server recipe declares `root.dataController(func="load_customer",
subscribe_load_customer=True)`; its Python method receives the Source node and
the named payload arguments. Declared parameters take precedence over payload
fields. A server publication returns a Promise resolving to "ok" when validated
and accepted, before executing its subscribers, or rejecting with RpcError when
acceptance is refused. There is no option to wait for completion. The controller
updates Data and binders carry the produced values back. This destination cannot combine with
parent/iframe/nodeId. Readiness and serializability are checked before local
publication; local subscribers still run before forwarding. There is no replay
or HTTP fallback. A rejected destination or invalid publication payload returns
an error for that message and leaves the shared channel open. Later subscriber
exceptions are logged on the server without a second response or channel closure;
controllers expose application outcomes in Data. The acknowledgement does not
imply completion, rollback or a database commit.
This is development behavior, not released adapter parity.

Unrelated browser windows, forms, cross-owner/user recipients and combined
remote `nodeId` routing are not supported. Unsupported descriptor keys fail explicitly.

### Access server state from a Page endpoint

Keep mutable state in the destination store even when the server reuses the
Page. In Python, use `with self.page_store(page_id, path="record") as record:`
or `async with` in a coroutine. In JavaScript, use
`await this.pageStore(record => { ... }, {pageId, path: 'record'})`.
Omit the page ID for the current page and the path for the entire Bag.
Access to another page requires the same owner.

The lock covers the whole destination store. Only the selected branch is
copied into the temporary Bag. Its changes and the store's reactions flow
in both directions until the context or callback ends. Use Bag operations
that emit changes. Never retain the temporary Bag for later writes. An
exception releases the lock and leaves already applied changes in place.
JavaScript reuses ownership within one Page invocation, so sequence callbacks
when their order matters. Other requests wait for that store only.

### Write PageStore Data from a task on the server loop

A PageStore can run one asynchronous task for the life of its page:
`async def on_startup(self)`. The server starts it on its event loop once the
recipe is active, after `main(root)` and the `_onStart` controllers. The base
implementation does nothing. Closing the page cancels the task, so a `finally`
block can release what it opened.

Controllers, formulas and binder changes stay synchronous. The task writes Data
with `await self.run_sync(function, *args, **kwargs)`: the adapter runs
`function` on the same path and under the same lock it uses for controllers and
binder changes. A write therefore never runs beside a controller, triggers the
declared controllers and reaches the binders like any other change:

```python
import asyncio
from gramlot import PageStore as BasePageStore

class PageStore(BasePageStore):
    def main(self, root):
        root.dataSetter("feed.samples", 0)

    async def on_startup(self):
        count = 0
        while True:
            await asyncio.sleep(1)
            count += 1
            await self.run_sync(self.data.set_item, "feed.samples", count)
```

`ChatPageStore.process_message` is async too and writes Data the same way, for
example a reply in parts (GC-450). The JavaScript PageStore has `runSync` with
the same arguments. It runs the function at once: one JavaScript thread never
runs store code beside a controller. Code that writes through `runSync` is the
same in both languages.

If the task raises, the server logs the error with its traceback and closes the
page; the browser's PageStore channel fails with "PageStore page closed on the
server". The task needs an event loop that outlives the request: Uvicorn and
Kajenn run it. Flask and Django refuse to open a page whose PageStore defines
`on_startup`; PageStores without it keep working there.

<a id="gc-095-120"></a>
## 120 · Natural-language dates and periods

`parseDateExpression` comes from `@genrojs/toolbox` and is re-exported by
`@gramlot/gramlot`. It uses the built-in Italian/English semantics of Toolbox
Python `parse_period`, with structured JavaScript results. It interprets complete
expressions; it does not format values, edit a widget or write a Data Bag.

```javascript
import {parseDateExpression} from '@gramlot/gramlot';

const context = {locale: 'it-IT', workdate: '2026-10-16'};
parseDateExpression('domani', context);
// {ok: true, kind: 'date', date: '2026-10-17'}
parseDateExpression('10 gennaio 2026', context);
// {ok: true, kind: 'date', date: '2026-01-10'}
parseDateExpression('mese scorso', context);
// {ok: true, kind: 'period', start: '2026-09-01', end: '2026-09-30'}
parseDateExpression('dicembre;marzo', context);
// {ok: true, kind: 'period', start: '2026-12-01', end: '2027-03-31'}
parseDateExpression('', context);
// {ok: true, kind: 'period', start: null, end: null}
parseDateExpression('31/02/2026', context);
// {ok: false, error: {code: 'INVALID_DATE', message: '...'}}
```

Use the named export from page JavaScript Logic, Node or Worker code. The normal
browser runtime also exports it. No Python Builder method, symbolic date editor
or calendar is introduced. The parser implementation has no dependencies, network,
DOM, clock or timezone conversion. The caller supplies the working date, checks
`ok`, distinguishes `date`/`period`, and owns conversion and any Data write.

### Context, dates and outcomes

- `workdate` is required: a Gregorian civil ISO string `YYYY-MM-DD`, years
  `0001`–`9999`. JavaScript `Date`/timestamp objects are not accepted.
- `locale` defaults to `it-IT`. Built-in languages are `it` and `en`; region and
  case variants and hyphen/underscore separators use Toolbox's interpretation.
  Italian defaults to DMY, English to MDY; English GB/AU/IE/NZ/IN use DMY.
  Other regions use their language's default, rather than loading another locale.
  Unsupported languages fail. Custom Python `locale_dir` packs have no JavaScript counterpart.
- English **keywords** are accepted in Italian too (`today`, `from`, `to`, etc.).
  Month and weekday names still belong to the selected language.
- `twoDigitYearAhead` retains the JS name but has Python `pivot_year` semantics:
  integer 0–99, default 20; inclusive window
  `[workdate.year + value - 100, workdate.year + value - 1]`.
  In 2026 the default is **1946–2045**: `46` means 1946, `45` means 2045.
- A single day returns `{ok:true, kind:'date', date}`; a period returns
  `{ok:true, kind:'period', start, end}`. Endpoints are inclusive civil ISO strings,
  with `null` for an open bound. An explicit range remains a period even if its
  endpoints are equal. TypeScript declarations expose this discriminated union.
- Empty/whitespace-only input means a fully open period, as in Toolbox. A field
  that requires a date must reject this result; the parser does not decide whether
  empty input should clear a field or remove a filter.

### Supported expressions

| Meaning | Italian | English |
| --- | --- | --- |
| Relative days | `oggi`, `ieri`, `domani`, `oggi-3` | `today`, `yesterday`, `tomorrow`, `today+7` |
| Weeks | `questa settimana`, `la settimana scorsa`, `settimana prossima+2` | `this week`, `last week`, `next week+2` |
| Months | `questo mese`, `il mese scorso`, `mese prossimo` | `this month`, `last month`, `next month` |
| Named month | `marzo`, `mar`, `m3`, `marzo 26` | `march`, `mar`, `m3`, `march 2026` |
| Last/next named month | `lo scorso ottobre`, `marzo prossimo` | `last october`, `next march` |
| Named date | `10 gennaio 2026`, `10 gennaio` | `january 10, 2026`, `10 january 2026` |
| Quarter | `q1`, `t1`, `1º trimestre`, `2024Q1` | `q1`, `1st quarter`, `Q1 2024` |
| Weekday | `lunedì`, `lun` | `monday`, `mon` |
| Year | `2026`, `26` | `2026`, `26` |
| Closed range | `dal gennaio al marzo`, `tra gennaio e marzo`, `oggi;domani` | `from january to march`, `between january and march` |
| Open range | `da oggi`, `a marzo`, `oggi;`, `;marzo` | `from today`, `to march` |
| Fully open | empty text, `sempre`, `senza periodo`, `-`, `;` | empty text, `always`, `no period`, `;` |

Weeks run Monday–Sunday. A weekday means that weekday in the reference week.
Offsets are integer days/weeks/months according to the keyword. A named month
without a year starts from the working year. `scorso`/`last` selects the latest
such month, including the current month; `prossimo`/`next` selects the first such
month from the current month, also including it.

Month and quarter endpoints are resolved together using Toolbox's year inference:
`dicembre;marzo` crosses into the next year, and `from december to march 2025`
with locale `en` and workdate in 2026 gives December 2024 through March 2025.
Toolbox can also adjust the year of explicitly named month endpoints against the
opposite bound: `da 2025 a gennaio 2024` gives January 2025. Use complete ISO dates
when endpoints must stay literal. Explicit complete-date ranges are preserved even
when reversed (`2026-10-17;2026-10-16`); consumers requiring an ordered interval
must validate `start <= end`. No automatic clipping or swapping of these bounds.

Numeric forms include exact ISO `2026-01-10`, locale-ordered `10/1/26`, `10-1-2026`
and compact six/eight-digit forms (`100126` in Italian). Separated numeric dates
follow Toolbox: mixed/repeated separators are accepted; if the parsed month is over
12 and the day is at most 12, the two are exchanged. Thus Italian `1/13/08` means
13 January 2008, while compact `011308` fails. Two-part dates such as `1/3` fail.
A bare two/four-digit number is a year period, not an unfinished day.

Input is lowercased and outer whitespace trimmed; commas are removed, allowing
`january 10, 2026` but not making a comma a range separator. Articles such as
`il`, `lo`, `la`, `the` are discarded within bounds; unknown words remain errors.
Accents and abbreviations must be in the language dictionary (`lunedì` or `lun`,
not `lun.`). There is no implicit accent removal or editor `/` prefix.

### Errors and migration

Failures return `{ok:false, error:{code, message}}`. Codes are `INVALID_CONTEXT`,
`INVALID_INPUT`, `UNRECOGNIZED_EXPRESSION`, `INVALID_DATE`, `INVALID_RANGE`.
Messages are English diagnostics; an application can map codes to localized text.
Impossible dates and arithmetic outside years 0001–9999 fail without rollover.
Times, timezones and partial input such as `oggi+` are not parsed.

The semantics follow Toolbox Python, including empty input. The forms `/oggi`,
`1/3`, `mar.`, `LUNEDI` and `2 trimestre` are not accepted; write `oggi`, a complete
numeric date, `mar`, `LUNEDÌ` and `2º trimestre` respectively.

The shipped tests run all **2,796 Toolbox reference cases**, applying its declared
legacy divergences unchanged. Differences retained at the API boundary:
Python returns `DatePeriod` with Python dates and raises exceptions; JS distinguishes
single dates from periods, returns civil ISO strings and structured errors. JS has
a default locale, a validated 0–99 pivot option and no filesystem locale loader.
This is not a claim that the two APIs have identical types or extension mechanisms.

<a id="gc-095-125"></a>
## 125 · Formatting values: numbers and temporal styles

The page instance exposes `gramlot.format(value, options)`. It supports finite
JavaScript numbers, TYTX Decimal objects, Date objects, booleans and null. Numeric values need an
explicit `pattern`. Locale and instant timezone come from the page unless the call
overrides them.
Use this method from page Logic or a controller expression:

```javascript
gramlot.format(12345.5, {pattern: '#,##0.00', locale: 'it-IT'})
// "12.345,50"
gramlot.format(-12.5, {pattern: '0.00;-;(0.00)', locale: 'it-IT'})
// "(12,50)"
gramlot.format(1234.5, {pattern: '0.00', locale: 'it-IT', mask: 'Totale: {} €'})
// "Totale: 1234,50 €"
gramlot.format(0, {pattern: '0.00;;(0.00)', locale: 'it-IT', mask: '{} €'})
// ""
gramlot.format(null) // ""
```

Supported numeric skeletons contain one or more integer `0` digits, or `#,##0` or `#,###`
for grouping, optionally followed by a decimal point and required `0` / optional
`#` fractional digits (required digits come first). Examples: `0000`, `0.00`,
`0.0##`, `#,##0.00`. The invoice pattern `#,###.00` displays zero as `0.00` and a quarter as `0.25` in en-US. Decimal rounding and locale symbols use
[Intl.NumberFormat](https://tc39.es/ecma402/#sec-intl.numberformat).
This is a bounded [Unicode pattern](https://unicode.org/reports/tr35/tr35-numbers.html#Number_Format_Patterns)
subset, not full LDML support.

Two sections mean **positive;negative**; zero uses the positive section. Three
mean **positive;zero;negative**, a Gramlot extension. The negative section can
have a minus prefix or enclosing parentheses; its digit settings come from the
positive section, as in Unicode. The zero section can be a numeric section, the
literal `-`, or empty. Empty suppresses zero and skips the mask. Negative zero
uses the zero case. Null always returns empty text without pattern or mask.

A section can carry one currency sign `¤`, as in CLDR, before or after the
digits, with at most one space (U+0020 or U+00A0) between: `¤ #,##0.00`,
`#,##0.00 ¤`, `¤#,##0.00;(¤#,##0.00)`. The `currency` option gives the ISO 4217
code; `¤` becomes the symbol of that currency in the locale, as Intl writes it:
EUR in it-IT gives `1.234,50 €`, USD in en-US gives `$1,234.50`, USD in it-IT
gives `USD 1.234,50`. The digits come from the pattern, not from the currency.
Without a negative section, the minus sign comes before a leading `¤`
(`-$1,234.50`), as the implicit CLDR negative section. A pattern with `¤` and no
`currency` raises a TypeError; a code that is not three letters raises a
RangeError. `¤¤` and `¤¤¤` are not implemented. In Source, `currency` is a
display directive as `locale`: `div('^total', format='#,##0.00 ¤', currency='EUR')`.

Mask composition follows formatting and substitutes each `{}` with the formatted
text. Other brace forms are not implemented. Legacy `%s` has no placeholder
meaning. In migrating legacy numeric formats, review two-section patterns: legacy
used positive/zero, whereas Gramlot uses Unicode positive/negative.

**Limits:** no implicit numeric pattern,
strings, BigInt, percent/scientific patterns, currency codes or names (`¤¤`, `¤¤¤`),
quoted pattern literals, arbitrary affixes, named/optional mask slots or brace
escaping. Unsupported inputs/options/patterns raise errors. String pattern shorthand uses the page context. JavaScript Number precision
still applies.

**Temporal values and dtype:** `dtype` overrides type inference. Without it,
Date inference follows TYTX: a non-midnight time on 1970-01-01 UTC is H, UTC
midnight on another day is D, otherwise DHZ. These are interpretation rules, not
a recovery of the original wire type. Explicit `dtype` disambiguates midnight
instants and date/time values on the epoch day. Numeric L/R/N require finite JS
numbers (L requires an integer); N/R also format finite TYTX Decimal values without converting them to Number. Decimal inference selects N. Strings are not implicitly parsed. Decimal output requires Intl exact decimal-string support; otherwise it raises explicitly.

D formats the UTC calendar fields without shifting them. H formats the UTC time
fields without shifting them. DHZ displays an instant in the explicit `timeZone`,
from the call or page context. If neither supplies it, formatting raises an error.
D/H are unaffected by `timeZone`. Styles `short` (the default), `medium`, `long`,
and `full` use Intl.DateTimeFormat: D includes the date, H the time, DHZ both.

An explicit date pattern follows the [Unicode date
fields](https://unicode.org/reports/tr35/tr35-dates.html#Date_Field_Symbol_Table).
The supported fields are `y`, `yy`, `yyyy`; `M`, `MM`, `MMM`, `MMMM`;
`d`, `dd`; `E`, `EE`, `EEE`, `EEEE`; `H`, `HH`; `m`, `mm`; `s`, `ss`. D accepts
the date fields, H the time fields and DHZ both. Text in single quotes is
literal, and `''` writes one quote. Other letters raise an error. The locale
writes the digits and the month and weekday names. Use
`dd/MM/yyyy` for a four-digit year in a grid column or a text node.

```javascript
gramlot.format(new Date('2025-06-01T00:00:00Z'), {dtype: 'D', pattern: 'dd/MM/yyyy', locale: 'it-IT'})
// "01/06/2025"
gramlot.format(new Date('2025-06-01T00:00:00Z'), {dtype: 'D', pattern: "EEEE d MMMM yyyy", locale: 'it-IT'})
// "domenica 1 giugno 2025"
```

```javascript
const value = new Date('2026-10-16T00:00:00Z');
gramlot.format(value, {dtype: 'D', locale: 'it-IT'})
// "16/10/26"
gramlot.format(value, {
    dtype: 'DHZ', pattern: 'short', locale: 'it-IT',
    timeZone: 'America/Los_Angeles'
})
// "15/10/26, 17:00"
gramlot.format(value, {dtype: 'D', pattern: 'long', locale: 'it-IT'})
// "16 ottobre 2026"
```

Locale data may affect punctuation and wording. Formatting leaves the Date
unchanged. Null still bypasses all formatting and masks. Invalid Dates, incompatible
dtypes and missing instant timezone raise errors. The old DH alias is not included
in this formatter; use DHZ for instants. Timezone-free datetimes are not supported.

### Booleans (dtype B)

A boolean value is dtype B. Its format has its own grammar. Without a format, a
boolean shows `true` or `false`.

```python
pane.div("^.active", format="Yes;No")
pane.div("^.active", format="#tick")
grid.struct().column(field="active", dtype="B", format="#semaphore")
```

- A format that starts with `#` is a metaformat name. An unknown name is an error.
- Any other format has 1 to 3 segments separated by `;`: true, false and null.
  More than 3 segments is an error. An empty or missing segment shows nothing.
- Put a segment that contains `;` between `[ ]`. Write a literal `[x]` as `[[x]]`.
- A segment mixes text and element dicts in any order:
  `{icon:'circle', icon_color:'green'} Active`.
- An element dict uses the form of a JavaScript object literal. The keys are
  element attributes: style shortcuts (`background_color`), `icon`, `icon_size`,
  `icon_color`, `icon_opacity`, `title` and `tag`. A value `--name` is
  `var(--name)`.
- `tag` is `span` (the default), `div` or `img`. Another tag is an error.
  `tag:false` writes the attributes on the cell or element that shows the value.
- A `{...}` that does not parse as a dict stays text.
- Text that contains `<` or `>` and is well-formed markup is sanitized HTML.
  Malformed markup stays text.
- A segment without text has an English accessible name (`true`, `false` or
  `not assigned`). The grid footer, column filter and `_F` use the segment
  text when supplied, otherwise the accessible name.
- A boolean format has no mask.

The standard metaformats are `#semaphore` (a green, red or grey circle) and
`#tick` (a check mark for true). A page adds its own with
`self.addMetaformat(name, format)` in Python or `this.addMetaformat(name, format)`
in JavaScript. A page name cannot replace a standard or registered name, and it
does not pass to other pages.

### Colours (text values)

A text value that holds a CSS colour has three named formats:

```python
pane.div("^.color", format="color")             # the swatch only
pane.div("^.color", format="color-text")        # the swatch, then the value
pane.div("^.color", format="color-text-name")   # the swatch, the value and its CSS name
grid.struct().column(field="value", format="color-text")
```

- The browser decides what is a colour. A value that is not a colour shows as
  text only, without a swatch. A column with colours and other text can use
  `color-text` on every row.
- The CSS-wide keywords `inherit`, `initial`, `unset`, `revert` and
  `revert-layer` are not colours. They show as text only.
- `color` gives the swatch an accessible name: the value.
- `color-text-name` adds the standard CSS name of the colour, if one exists:
  `#ff0000 red`. The name is found for every notation: hex, `rgb()`, `hsl()` and
  a CSS name. The browser computes the `rgb()` form of the value for the lookup.
  A colour with no CSS name shows the value only. A colour that changes with its
  context has no name: `currentcolor`, a system colour such as `Canvas`, and
  `light-dark()`. When a colour has two names,
  Gramlot shows the most recent one (`cyan`, `magenta`, `grey`).
- The grid footer, the column filter and `_F` show the text without the swatch.
- A colour format has no mask.

### Page context and declarative text

Declare the page context in Python:

```python
class Page(BasePage):
    locale = "it-IT"
    time_zone = "Europe/Rome"

    def main(self, root):
        root.numberTextBox(lbl="Amount", dtype="R", value="^amount", default=1234.5)
        root.p("^amount", format="0.00", mask="Total: {} €")
```

Equivalent JavaScript Page metadata is `static locale = 'it-IT'` and
`static timeZone = 'Europe/Rome'`. The HTTP bootstrap and serverless Worker
carry these values to the browser instance as `gramlot.locale` and
`gramlot.timeZone`. A direct `new Gramlot({locale, timeZone, ...})` uses the
same context. Metadata is applied at startup; changing those properties later
does not automatically refresh existing text. For omitted page settings, startup uses the browser locale and timezone from
`Intl.DateTimeFormat().resolvedOptions()`. Precedence is call/node, then Page,
then browser. Each iframe has its own context; the host server timezone is not
used as an implicit default.

`gramlot.format(1234.5, '0.00')` uses the page locale. Explicit call `locale` or
`timeZone` takes precedence. D/H keep their civil fields; only DHZ shifts zones.

In live HTML text, Source `format` supplies `pattern` to that same method; node
`locale`, `timeZone` and `dtype` options override the page. Format and mask are
applied to the resolved scalar node text or `_text` before child elements, not
to a form control's editable `value`. Data, format, mask, locale, timezone and
dtype pointers participate in the reactive projection. Formatting does
not write the transformed string back into Data. These directives are consumed
and do not appear as DOM attributes. Unsupported `places` with active formatting
raises an error; express precision in the pattern.

A mask without `format` wraps ordinary text, preserving booleans/zero and
skipping null/empty text, with the same `{}` composition. This also works in
Python and JavaScript static HTML rendering. SVG text is not formatted.

Migration from legacy: replace mask `%s` with `{}`; `%s` stays literal text. A
legacy `format` pattern outside the supported patterns raises an error in the
browser: rewrite it. Attribute pointer suffixes and the expression-local `_F` are
described in [pointer templates](097-data-binding.md#gc-095-130).

### Static rendering

The Python and JavaScript static renderers apply the same attribute and style
rules, so `style_*`, `color` and the other shortcuts compose a `style` attribute in
both. Static rendering applies `format` with the same formatter as the browser:
`formatValue` in JavaScript and its translation `format_value` in Python, which
reads the CLDR data through Babel. A static renderer has no page context, so the
node gives `locale`, and `timeZone` for DHZ values. A boolean or colour format
that shows elements, markup or a colour swatch raises an error in a static
renderer: only the browser writes them. Babel and the browser can read different
CLDR versions; `tests/fixtures/format-parity-cases.json` lists the known
differences, such as Latin digits in Python where the locale writes native
digits. Without `format`, the node text of a number differs: Python writes
`str(value)`, so `1.0` stays `1.0`, while JavaScript writes `String(value)`,
which gives `1`. `mask` only wraps that text.


<a id="gc-095-155"></a>

## 155 · Start data of a page

Block ID: **GC-095-155**.

The framework does not load a data file for a page. A file `foo_data.tytx` beside `foo.py` or `foo.js` has no effect by itself. The answer of `main` has the Source only.

A page gets its data with the logic of the application. An endpoint, `dataRpc` or `dataRemote` reads the database or calls the network. The start data of a page are usually almost empty. Use `default` for small interface values.

A page with a file of sample data reads the file in `main`. It writes each node with `dataSetter`:

```python
start = from_tytx(Path(__file__).with_name("catalogue_data.tytx").read_text())
for node in start.nodes:
    root.dataSetter(node.label, node.value)
```

The file server answers only `.css` and `.js` files of the pages folder. A `.tytx` file has no public URL.

Use the common `icon` and reactive `icon_` attributes for icon presentation; register custom page names with `addIcon`. See [the shared icon contract](350-menus-toolbars-and-windows.md#icons-one-name-or-asset-one-presentation-namespace).
