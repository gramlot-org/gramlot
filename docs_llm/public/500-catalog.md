# Component and icon catalog

Document ID: **GC-500**.

<a id="gc-500-start"></a>
## Start here

Browse the widgets, native tags and icons available to a page.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-catalog).

Give the catalog a height and an independent Data address. Read or set `catalog.components.selectedPath` to choose a group or a widget. For a palette, enable `draggable=True` and let the receiving editor handle the drop.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

Python and Node serve the packaged `authoring/` directory at
`/themes/authoring/` under the page's mount prefix. Standalone hosts
offering Catalog mount it beside the browser runtime on the same origin
and version. Include it explicitly for offline authoring. A hidden Catalog waits until visible before loading
its interface and stylesheet. Selecting a shipped component reads only its
JSON guide, including example titles and source. **Examples** and **Test**
load that component's trusted module when needed. Source text is never evaluated.
Serve JSON as `application/json` and JavaScript with a module-compatible MIME type.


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

Collection: catalog. Explore components and compare the icons available on a page.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-gramlotcatalog).


**Data contract.** Give each catalog its own datapath. selectedPage selects html, svg, gramlot or icons. The component tree owns components.searchText and components.selectedPath.


**Interaction and events.** Select HTML, SVG or Gramlot directly in the tab strip. Search text persists across roots. The active root determines components.store and is reported in components.root. Expand a collection or search across unopened branches. Changing the selection through Data also displays the corresponding detail. A variant selector updates the existing live sample and the snippet. Default removes the variant override. Variants share one tree entry. Set draggable=True to offer component tags to a drop target.


**Composition.** Reference groups description, preview, properties and CSS variables into independent disclosures. Test edits local widget parameters by group with multiValueEditor and renders an available recipe. Icons lists the 131 base names by group and subgroup under base, the topical views under sectors, and the site selection and page-owned images under custom. Each leaf shows the full Gramlot name. The toolbar searches names and switches the entire grid between Light and Dark. The Options drawer has four expandable sections. Icon and Icon hover set color, size and opacity. Icon box and Icon box hover set fill, border visibility, stroke color and corner radius. The Hover switch holds the hover preview.


**Limits and lifecycle.** The Examples tab before Test runs the selected authoring recipe in its own Data scope and shows its JavaScript source. Each standard Gramlot name has a Phosphor Regular and a Phosphor Fill preview. Page-registered images appear in the Original column. Preview controls apply inside this icon grid.


| Parameters | Contract |
| --- | --- |
| `draggable` | `{"default":false,"dtype":"B"}` |

Child grammar: `*`; parent grammar: `None`.
