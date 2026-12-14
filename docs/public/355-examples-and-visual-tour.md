# Examples and visual tour

Document ID: **GC-355**.

<a id="gc-355-005"></a>
## 005 · Read, run and inspect

The [gallery](https://gallery-py.gramlot.dev/) shows each lesson as a page that
runs, with its explanation and its Python, JavaScript and Rust source. The
[examples manual](https://gramlot-examples.readthedocs.io/en/latest/) is the
guide to the gallery: how to use it, how to run it on your computer and how to
change a lesson with Remote Edit.

Some lessons need a server: Python endpoints, resolver round trips and
filesystem tools. Use the Python gallery for them. The server adapter owns
startup; see [Try Gramlot](025-try.md). The selected lessons below name their
place in the tree of the gallery. Use matching core, examples and host packages
when running them locally.

Choose **Theme**, **Density**, **Palette** and **Mode** in Gallery Settings.
Try Compact and drag Density from −4 to +4. The controls grow while text size,
shapes and colors stay the same. Double-click the slider to return to 0.

<a id="gc-355-010"></a>
## 010 · Forms, regions and panels

![Compact drawer example, with the guide collapsed to leave the center usable](assets/showcase/drawers.png)

Try the four drawer handles, their labels and splitters. Enter a value, close its
region and reopen it: layout changes should preserve the Data. In nested layouts,
close or resize side regions when the central area becomes too narrow.

![Shaped and underline tabs with compact comparison panels](assets/showcase/tabs.png)

Tabs can be top, bottom, left or right. The label strip has independent start,
center and end alignment. A badge belongs to its tab even while the panel is hidden.

<a id="gc-355-015"></a>
## 015 · Commands and editing windows

![A classic menu bar with three levels of side-opening submenus](assets/showcase/menus.png)

A toolbar exposes the first level of a menu. Submenus stay hierarchical, while
an overflow menu collects lower-priority units when the available space shrinks.

![A complete dialog with a command toolbar, fields and footer actions](assets/showcase/dialog.png)

![The corresponding nonmodal floating editor](assets/showcase/floating.png)

Both editors use a framePane. The dialog blocks the page; the floating editor
allows background interaction. The example commits only to local page Data;
it is not a database save tutorial.

<a id="gc-355-020"></a>
## 020 · Density and color

![Compact fields and interaction states](assets/showcase/compact.png)

![Independent theme, color and light/dark selection in the gallery](assets/showcase/colors.png)

Use [Themes and CSS](096-themes-and-css.md) for application CSS declarations,
semantic variables, field labels, touch sizing and accessibility considerations.
Screenshots show specific viewports and states; they complement the live examples.

![A live field draft beside its last accepted Data value](assets/showcase/validation.png)

An invalid draft stays local to its editor. Another view of the accepted Data
keeps its last valid value. This distinction matters when composing validation,
Save actions and shared fields.

![Bag tree with expanded branches and lazy catalogue content](assets/showcase/tree.png)

The tree reads a Bag; disclosure, selection and lazy branches are separate from
application data editing. Its appearance follows the same theme variables.

![Markdown source shared by Code, Preview and Rich text views](assets/showcase/markdown.png)

Editors share the document value across views. Use the editing guide to distinguish
preserved Markdown blocks, rich-text editing, HTML sanitization and code options.

<a id="gc-355-025"></a>
## 025 · A small selection to start with

Each lesson explains what to do and what should change. Start with the first
three, then choose the feature you need. This is a reading route, not a second
copy of the catalogue.

Open the [gallery](https://gallery-py.gramlot.dev/), select **Base** and open the
lesson in the tree.

| Lesson | Folder in Base | Observe |
| --- | --- | --- |
| Hello, Gramlot! | HTML and SVG basics → HTML basics | One call creates one element. |
| Binding paths | Data and bindings → Data paths and updates | Edit one value and watch its bound views. |
| Calculate a value with dataFormula | Logic, actions and events → Formulas and page logic | Change a subscribed argument; compare a non-subscribed pointer. |
| Menus | Menus and toolbars | Use the same hierarchy as popup, toolbar and contextual menu. |
| Toolbars and slotbars | Menus and toolbars | Shrink the bar and observe grouped overflow. |
| Dialog: modal editing | Containers and layout | Edit a draft while the rest of the page is blocked. |
| Floating: keep the page usable | Containers and layout | Keep using the background while the editor stays open. |
| Tray workspace | Containers and layout | Move and resize cards, then save and restore their layout Bag. |
| Reusable color maker | Composition and reuse | Reuse one helper under independent Data paths. |

The gallery
also covers validation, typed fields, remote data, editors and application tools.

<a id="gc-355-030"></a>
## 030 · Menus, toolbars and composed windows

These examples are in the main gallery's **Menus and toolbars** section. Choose
one hierarchy first, then study toolbar groups and overflow, then a complete
frame with top, side and bottom bars. Dialog and floating examples also appear
under **Containers and layout**.

The [menu guide](350-menus-toolbars-and-windows.md) explains the shared command
message and receiver. Use the gallery's **Code** tab to compare the Python
structure with its browser Logic. Saving a draft in these examples updates local
Data; durable server persistence is a separate application responsibility.
