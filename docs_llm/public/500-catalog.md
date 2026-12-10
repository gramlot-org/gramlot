# Component and resource catalog

Document ID: **GC-500**.

<a id="gc-500-start"></a>
## Start here

Browse the widgets, native tags, themes, styles and icons available to a page.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-catalog).

Give the catalog a height and an independent Data address. Read or set `catalog.components.selectedPath` to choose a group or a widget. For a palette, enable `draggable=True` and let the receiving editor handle the drop.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)


<a id="gc-500-005"></a>
<a id="gc-500-010"></a>

Ordinary Source/CSS attributes remain in Writing pages and Themes and CSS.
Pages inherit environment collections; Page.gramlots adds missing ones. Buttons are built in.
Contract JSON omits only undeclared keys: no default is not the same as null. dtype: T text, B Boolean, L integer, R real, X structured value; remaining codes are TYTX. binding: read = Data to widget, write = widget to Data, twoWay = both. nullable permits None; enum restricts values; annotation preserves type/regex constraints. Parameters sharing a table row have exactly the same contract. Child grammar: * allows arbitrary Source children; empty permits none. Parent None means no declared restriction.


<a id="gc-500-330"></a>
## Trees


<a id="gc-500-655"></a>
<a id="gc-500-gramlotcatalog"></a>
### `gramlotCatalog`

Collection: catalog. Search the components and visual resources available on a page and preview a selection.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-gramlotcatalog).


**Data contract.** Give each catalog its own datapath. selectedPage selects components or resources. Each tab owns a searchText, a store Bag and a two-way selectedPath relative to that Bag.


**Interaction and events.** The toolbar selects one root (Gramlot, HTML or SVG). Search text persists across roots. The active root determines components.store and is reported in components.root. Expand a collection or search across unopened branches. Changing the selection through Data also displays the corresponding detail. A variant selector updates the existing live sample and the snippet. Default removes the variant override. Variants share one tree entry. Set draggable=True to offer component tags to a drop target.


**Composition.** The two tabs compose standard trees, search fields and detail panels. Component names come from the active page and its HTML and SVG grammars. Resource names come from the theme and icon inventories.


**Limits and lifecycle.** Only curated, self-contained fragments run live. Selecting another tag never executes its code. Appearance previews use a sandboxed frame and leave the host theme intact.


| Parameters | Contract |
| --- | --- |
| `draggable` | `{"default":false,"dtype":"B"}` |

Child grammar: `*`; parent grammar: `None`.
