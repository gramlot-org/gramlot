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
