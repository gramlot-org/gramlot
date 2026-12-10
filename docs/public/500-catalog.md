# Component and resource catalog

Document ID: **GC-500**.

<a id="gc-500-start"></a>
## Start here

Browse the widgets, native tags, themes, styles and icons available to a page.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-catalog).

Give the catalog a height and an independent Data address. Read or set `catalog.components.selectedPath` to choose a group or a widget. For a palette, enable `draggable=True` and let the receiving editor handle the drop.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

## Select a component or a visual resource

On the Components tab, choose one toolbar icon to search **Gramlot**, **HTML**
or **SVG**. Gramlot starts selected and lists the active collections. Switching
roots keeps the search text and clears the previous selection. Try searching
for `circle` and selecting SVG to see the shape and its declaration.
Search can open unresolved groups without constructing their widgets. Only a
selection builds the detail view. A trusted sample can run live. Other items
show the declaration and any required parameter placeholders.

Set `catalog.selectedPage` to `components` or `resources`. Each tab retains
its own `searchText` and `selectedPath`. For example, set
`catalog.components.selectedPath` to `inputs.horizontalSlider` to open the
slider and its preview. A branch such as `inputs` is a valid selection too.

Select a component such as `buttons.button` to see its **Variant** selector.
The choices come from the component grammar. Each choice updates the same
live control and adds `variant` to the Python snippet. Choose **Default** to
remove the override. Variants share the component's tree entry and drag tag.

The Visual resources tab previews themes, appearances and palettes in a
sandboxed frame. Styles display the CSS variable and its inherited value.
Icons include the names registered on this page. The host chooses how to use
a selection. The catalog never applies a theme or inserts a widget.

## Choose a component

- [`gramlotCatalog`](#gc-500-gramlotcatalog): Search the components and visual resources available on a page and preview a selection.


<a id="gc-500-005"></a>
<a id="gc-500-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-500-330"></a>
## Trees


<a id="gc-500-655"></a>
<a id="gc-500-gramlotcatalog"></a>
### `gramlotCatalog`

Search the components and visual resources available on a page and preview a selection.

Collection: **catalog**. Browser element: `gramlot-catalog`.

[Choosing a component or a resource](095-writing-pages.md#gc-095-170).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-gramlotcatalog).


**Data contract.** Give each catalog its own datapath. selectedPage selects components or resources. Each tab owns a searchText, a store Bag and a two-way selectedPath relative to that Bag.


**Interaction and events.** The toolbar selects one root (Gramlot, HTML or SVG). Search text persists across roots. The active root determines components.store and is reported in components.root. Expand a collection or search across unopened branches. Changing the selection through Data also displays the corresponding detail. A variant selector updates the existing live sample and the snippet. Default removes the variant override. Variants share one tree entry. Set draggable=True to offer component tags to a drop target.


**Composition.** The two tabs compose standard trees, search fields and detail panels. Component names come from the active page and its HTML and SVG grammars. Resource names come from the theme and icon inventories.


**Limits and lifecycle.** Only curated, self-contained fragments run live. Selecting another tag never executes its code. Appearance previews use a sandboxed frame and leave the host theme intact.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `draggable` | B | False | — | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
