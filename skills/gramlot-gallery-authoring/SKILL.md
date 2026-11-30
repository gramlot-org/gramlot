---
name: gramlot-gallery-authoring
description: Maintain Gramlot gallery lessons. Use for lesson scope, observable exercises, native example code and presentation across the Python, JavaScript and Rust galleries.
---

# Author a Gramlot gallery lesson

1. Start with a task the reader can try. Put explanation in the lesson Markdown. Keep each native source complete enough to read in Code. Base interactions run locally after the initial page load.
2. Use a native container for each layout. Use a formlet for related fields, a framePane for workspace regions and a stack or tab container for retained pages. Give each reusable block a datapath and pass its Source node to helpers. Bind fields and views to the same relative path. Put `lbl` directly on a bound readout. Group related readouts in one formlet so their captions align and the values wrap on narrow screens. Prefer the widget's existing write binding to a controller that copies its value.
3. Let the host load Base. Put shared density and palette CSS on the application Page. For example, load /themes/gramlot-compact/theme.css followed by /themes/palettes/mimi.css for compact spacing and sage colours. Read semantic tokens for ink, surfaces, focus and errors. Verify a palette switch with the lesson already open.
4. Compose a command strip with menu(presentation="bar"). On a frame, give it a region and accessible name. Adjacent toolbars on the same outer side get a single divider. Use a separator for a visible group boundary, spacer(size=16) for a fixed gap, or spacer(flex=1) before trailing actions.
5. Supply a caption and `icon`: a shared name such as `"copy"` or an image asset URL. Register a custom page name with Python `self.addIcon(name, asset)` or JavaScript `this.addIcon(name, asset)`. Use the same names in Rust `icon` attributes. Use `copy` for the clipboard and `duplicate` for a new record. Choose `panel-top`, `panel-bottom`, `panel-left` or `panel-right` to identify a pane's position. A widget declares `iconslot`; the framework owns icon resolution and painting. Bind `icon_size`, `icon_color` and `icon_opacity` like any reactive attribute, for example `icon_size="^.foo?icnsz"`.
6. Keep resting toolbar icons transparent. Use the graphite toolbar class gramlot-toolbar-graphite for the dark strip. Use labelPosition="tooltip" for icon-only commands or "below" when captions should stay visible. Bind icon_color and icon_opacity at frame, menu or command scope. The command caption shares the icon opacity in the toolbar and overflow menu. Bind the individual badge to its count; its opacity stays independent. Keep keyboard focus visible.
For a zoom command, bind the caption and the popup slider to the same relative percentage. Both slider orientations offer independent thin and showValue options. Use live updates for a zoom preview.

7. Put related commands in a submenu. Set expandInBar on its parent line when they should appear individually while space permits. Higher numeric priority keeps them expanded longer. Leave the chevron to the native toolbar. Test narrow width, touch, keyboard, open popups and command selection.

8. For a dial use `knob`. Bind its value, bounds and step to the same contract as any companion slider. Use `starRating` for whole-number votes, with a positive integer `max` (default five). Bind the scale directly if the user can change it.
9. Keep lesson names, field labels, accessibility names, explanations and source examples in English. Keep explanatory prose in Explanation. Verify the three complete sources in Code, with the active gallery language selected.

10. Give each component an overview lesson. Cover its supported interaction variants around one task, with a visible result for each. For buttons, let the reader compare immediate actions, click counts, delayed clicks, confirmation, icons, disabled state, toggles and dropdown commands. Keep small comparisons together. Use a native tabContainer for longer parts of the same task, and mirror its pane order with descriptive method names or short section comments in Code. Give a distinct task or prerequisite its own lesson. Use Explanation to say when to choose each variant.

## Before delivering a page

- Use the widget that owns the interaction. Start with HTML and SVG in lessons that teach markup. In application forms use the field's `lbl`, and use the native menu, slotbar, tree and grid for their respective tasks. Avoid building a field out of separate HTML labels, inputs and layout wrappers, or rebuilding a toolbar with buttons and CSS.
- Bind shared values once. A drawer, two fields or a grid and its detail view can read the same Data. Add a controller for an actual action or transformation. Reserve `dataSetter` for a value assignment the widget binding cannot express. Avoid DOM queries, copied widget state, hand-wired events and direct HTTP calls to reproduce a framework feature.
- Let the server provide standard collections. Declare extra collections only for capabilities the host does not supply. Keep the application-specific Page, PageStore and endpoints visible in Code. Use the server's configured database access and parameterized queries. The Python Kajenn DB lessons use `self.db`.
- For icons, use the shared name or asset in `icon`. Avoid embedding SVG fragments per lesson or using the old `IndexPage.icons`, `iconSrc`, `iconSize`, `iconColor` and `iconOpacity` API. Python and JavaScript provide page-local registration. Rust recipes use standard names and asset URLs directly.
- Exercise the behavior through the public widget. Check keyboard focus, narrow layouts, toolbar overflow and theme changes with the lesson already open. Verify Code opens on the current backend's language and that all offered implementations describe the same interaction.

Start with [Writing pages](../../docs_llm/public/095-writing-pages.md). Use [Data binding](../../docs_llm/public/097-data-binding.md), [Themes and CSS](../../docs_llm/public/096-themes-and-css.md) and [Menus, toolbars, windows and icons](../../docs_llm/public/350-menus-toolbars-and-windows.md) for specific contracts. In the Base gallery, open **Labels, boxes and icons → Icons** to try the catalogue.
