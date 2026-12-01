# Changelog

All notable changes to Gramlot are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow
[Semantic Versioning](https://semver.org/). Releases up to 0.3.37 are described
in `.github/release-notes/`.

## [Unreleased]

### Fixed

- IndexPage tabs no longer show a scrollbar for a few pixels under the framed page (#123).
- IndexPage tab content lines up with the tab strip, so a page's scrollbar ends under the tabs (#125).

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
