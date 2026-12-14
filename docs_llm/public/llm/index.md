# Guides for agents

Start with the page authoring rules in GC-095 §170. Apply the same component
choices when writing a page or reviewing an existing gallery lesson.
[Choosing the right component](../095-writing-pages.md#gc-095-170).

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

**Page-authoring rule:** GramlotServer automatically provides every packaged
standard collection to every site's Page base, in Python and JavaScript. Do not
import `gramlot.collections.*` or repeat `gramlots = [...]` for these collections.
Write component declarations directly. Explicit imports and collection declarations
are for custom additions and optional core collections (`barcodes`, `typst`). A missing standard component is a server/package defect,
not a reason for a one-off page import. The packaged inventory drives grammar and
bootstrap resources; it does not scan installed packages. External engines load on
first use in hosted pages. File exports embed the required resource bytes.

## Authoring pages with native components

- Group related fields in a `formlet`. Use a `framePane` for command bars and content regions. Give each reusable block a `datapath` and use relative bindings inside it.
- For a numeric level, bind a knob and slider to one number with matching min, max and step. For ratings, use `starRating`. Its positive integer `max` defaults to five and can read a relative path. Let the widget clamp the vote when the scale shrinks.
- Build toolbars with a bar menu and named commands. Use the supplied SVGs for common actions, a caption for each symbol, native separators and spacers for layout, and a named submenu with `expandInBar` for responsive groups. The larger priority stays expanded longer.
- Bind state once. Avoid page-specific DOM construction, copied icons, hand-written layout or overflow logic, and `dataSetter` calls that mirror a value into another field. Keep teaching prose in Explanation and complete, runnable native sources in Code.
- In Base, open **Icons** and choose **Catalogue** to choose icons and try zoom, badges and overflow. See the [toolbar authoring guide](../350-menus-toolbars-and-windows.md#gc-350-060) and [input contracts](../../../docs_llm/public/410-inputs.md#gc-410-knob).

Use one collection guide for the task, then follow its shared-contract links.
The downloadable Markdown is the compact counterpart of the human reference,
not a separate API. It preserves types, defaults, binding directions, nullability,
constraints and child grammars. Parameters share a row only when their contracts
are identical; a missing default is different from `None`.

## Read only what you need

- [inputs](../../../docs_llm/public/410-inputs.md): Fields, choices and validation.
- [buttons](../../../docs_llm/public/415-buttons.md): Buttons, menus and toolbars.
- [layout](../../../docs_llm/public/420-layout.md): Forms, tabs, windows and tray.
- [tree](../../../docs_llm/public/425-tree.md): Hierarchical Bags.
- [editors](../../../docs_llm/public/430-editors.md): Code, HTML and Markdown.
- [typst](../../../docs_llm/public/435-typst.md): Typst preview.
- [uploads](../../../docs_llm/public/440-uploads.md): Uploads and attachments.
- [grid](../../../docs_llm/public/445-grid.md): Rows, columns and grid search.
- [chat](../../../docs_llm/public/450-chat.md): Conversation composition.
- [grouplets](../../../docs_llm/public/455-grouplets.md): Reusable remote fragments.
- [charts](../../../docs_llm/public/480-charts.md): Shared charts, lazy engines and temporal snapshots.
- [audio](../../../docs_llm/public/490-audio.md): Microphone waveform and spectrum in Data.
- [catalog](../../../docs_llm/public/500-catalog.md) — Component and visual resource selection.
- [systools](../../../docs_llm/public/505-systools.md): Bag editors and the theme CSS variable editor.
- [drawing](../../../docs_llm/public/495-drawing.md): Standard QR codes and image annotations.
- [barcodes](../../../docs_llm/public/510-barcodes.md): Optional linear barcodes.

## Authoring essentials

Pages inherit all standard collections from GramlotServer. Use
`Page.gramlots` for custom or optional collections. Source owns the interface
structure and widget lifecycle; Data Bags hold current values. Logic is behavior,
not a state registry. Use relative datapaths to make blocks reusable. External editor
engines load when needed. Database authorization and persistence belong to the server.

For shared authoring rules, read [Writing pages](../095-writing-pages.md),
[Data and bindings](../097-data-binding.md), [Calling the server](../098-server-calls.md)
and [Remote Source](../099-remote-content.md). Use the
[complete component reference](../345-widget-reference.md) to locate a component.
Database query features marked Asqueel-only require that integration; a grid alone
does not provide database access. A static/file-only export cannot execute Python endpoints.

## Formats and scope

The manual provides these collection guides as direct Markdown downloads alongside
its human pages. The site root's `llms.txt` is the compact discovery index.
Resolve relative links against the downloaded document URL. Public content follows
`main`; choose the manual matching the installed packages. Internal work records,
constitutional history and future proposals are not part of this agent pack.
