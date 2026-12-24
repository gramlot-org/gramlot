# What's new in Gramlot 0.7.0

## Configure and group a grid

- Configure Grid columns and column sets, edit rows, add formulas and show totals and conditional styles.
- Explore grouped selections in flat and hierarchical views. Use context menus with a pointer or touch.

## Edit a record from a grid

Use a linked Form with a memory, document, database or RPC store. A list can
contain just the summary fields. Load a separate detail Bag on demand and
refresh the list after a confirmed write. Select the red status light to
inspect invalid fields. Shift-click a navigation button to save before moving,
or Shift-click Save on a new record to start another.

## Guide users through a form

Use a Stack with `variant="wizard"` for a multi-step Form. Each step edits
its own sub-Bag. Next validates the current step. Finish validates the entire
record before invoking the application callback.

## Localize the interface

Set the authoring package's `sourceLanguage` for Source text. Set the HTML
direction for right-to-left pages. The language alone does not set direction.

## Work with editors and tabs

Markdown offers Code, Split, Preview and Rich Text modes. In Split, resize
the source and preview panes side by side. Tabs with an iframe can offer
a reload action. The appearance panel adjusts brightness and tint on backgrounds.

See the [changelog](CHANGELOG.md) for previous releases.
# What's new in Gramlot 0.6.3

## Use Gramlot in an HTML page

Load `gramlot-embed.js` once. With `collections="inputs"`, you can add a
horizontal slider, a vertical slider or a text box directly to the page.
For a reusable block, load a trusted same-origin `.grmlt` document with
`gramlot-grmlt`. Give each instance its own `datapath`.

## Edit a diagram

Drag nodes or whole branches in `canvasSvg`. Their connectors follow.
Adjust grid spacing and snapping independently. Undo and Redo appear
when a move is available in that direction.

## Configure an application

Declare application sections in `settings(options)`. Index pages supply
a single `SettingsPane` and add Appearance last, with Theme, Style and
Widgets. Review custom styles that reference Material tokens or the
retired Compact, Joanna and Mimi theme paths.

## Edit numbers and search records

Use `pane.numberTextBox(value="^.quantity", spinner=True, step=0.25)`
to adjust a quantity with the mouse or arrow keys. Use `remoteSelect`
to search an application endpoint, show details progressively and apply
`maxResults` after filtering.

## Resume a paused Kajenn page

With gramlot-py-server 0.6.3, a planned pause can preserve authorized
pages in the same process. Restarting the process ends those sessions.

## Gramlot 0.6.2

In **Base → Sliders**, drag the point to change two values together.
The `slider2d` input binds both coordinates to one point. In joystick mode
the point returns to the centre on release. Try **Synthesizer** to hear
how the two axes control tremolo and vibrato.

In **Base → Hierarchical choices**, check Documents with the branch
closed. With `eagerCheck` enabled, the tree waits for the remote children
and reports the selected leaves together.

## Six gallery lessons

- **Chart → Comparing series** shows synchronized cursors, confidence
  bands, independently sampled series and missing readings.
- **Advanced → Real-time** lets you mix up to four signals, save an
  experiment and control the instrument from a second page. The console
  reads the peak back from the laboratory.

These lessons include Python and JavaScript sources. Use Gramlot and
Gramlot Examples 0.6.2 with the 0.6.1 Python or JavaScript server.

## Gramlot 0.6.1

Choose a CodeMirror theme in the toolbar, switch between chat and history
without losing a draft, and share barcode formats across selectors and
menus. See the [0.6.1 release notes](https://github.com/gramlot-org/gramlot/releases/tag/v0.6.1).

# What's new in Gramlot 0.6.0

Before you upgrade an application, read [Upgrade from 0.5.x to 0.6.0](MIGRATION-0.6.md).
The [changelog](CHANGELOG.md) lists every change.

## A new gallery

Install `gramlot-examples` and run `gramlot-gallery`. One process serves a start
page and several galleries. Each lesson is a `GalleryPage`. Each folder has an
**Overview** entry that opens its introduction. Use the search field above the
tree to find a lesson.

The gallery runs on Kajenn, `uvicorn`, `django`, `flask` and `fastapi`, and on
Node.js and Bun. The lessons with a PageStore need a WebSocket channel. They run
on Kajenn and `uvicorn`.

## Pages that work together

- `MultiFramePage` shows a bar of icons. Each icon opens a page in a frame.
  Write the bar as a `menubar` string of menu slots. The slot `settings`
  opens the settings panel.
- Send Data from a page to the page of an iframe with `publish_paths` and
  `copy_paths`. Receive Data of another page with `dataSubscriber`.
- Shift + drag a tab title to open its page in a separate browser window.

## A page has its application

`self.application` and `self.storage` are available on every adapter. Declare
the files that a page needs with `css_requires` and `js_requires`. Wrap a page
with middleware selected by the URL parameter `wrapper`.

## Material 3 appearance

Gramlot follows Material 3 with its own components. Settings has four
independent choices: Theme, Density, Palette and Mode. Move the Density slider
to add or remove space. Choose a keyboard focus outline in Settings → Focus ring.
Mix weight, roundness and contrast in Settings → Styling.

## More from the widgets

- Give a component a `variant`. Derive a component from another with `extends`.
- Build a bar with `menu(slots=...)`: `*` is a flexible spacer, a number is a
  gap in pixels, `|` is a divider, and a name calls the page method
  `slot_<name>`. Give the slot `foo` the parameter `xxx` with the menu
  attribute `foo_xxx=...`.
- Size a dialog with `autoSize`, `windowRatio` and `parentRatio`. Keep a
  `floatingPane` inside a container with `constrainTo`.
- Show grouped bars, areas and scatter plots with uPlot.
- Show a path column of a grid as a tree with `hierarchical`.

## Where the page logic goes

A Python page `foo.py` loads `foo.js`. A JavaScript page `foo.js` loads
`foo_aux.js`. The core does not load `foo_data.tytx`: a page gets its data with
the logic of its application.
