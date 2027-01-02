# Component and icon catalog

Document ID: **GC-500**.

<a id="gc-500-start"></a>
## Start here

Browse the widgets, native tags and icons available to a page.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-catalog).

Give the catalog a height and an independent Data address. Read or set `catalog.components.selectedPath` to choose a group or a widget. For a palette, enable `draggable=True` and let the receiving editor handle the drop.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

## Select a component or an icon

Python and Node serve the packaged `authoring/` directory at
`/themes/authoring/` under the page's mount prefix. Standalone hosts
offering Catalog mount it beside the browser runtime on the same origin
and version. Include it explicitly for offline authoring. A hidden Catalog waits until visible before loading
its interface and stylesheet. Selecting a shipped component reads only its
JSON guide, including example titles and source. **Examples** and **Test**
load that component's trusted module when needed. Source text is never evaluated.
Serve JSON as `application/json` and JavaScript with a module-compatible MIME type.

Choose **HTML**, **SVG** or **Gramlot** in the tab strip. Gramlot starts selected and lists the active collections. Switching
roots keeps the search text and clears the previous selection. Try searching
for `circle` and selecting SVG to see the shape and its declaration.
Search can open unresolved groups without constructing their widgets. Only a
selection builds the detail view. A trusted sample can run live. Other items
show the declaration and any required parameter placeholders.

Set `catalog.selectedPage` to `html`, `svg`, `gramlot` or `icons`. Set
`catalog.components.selectedPath` to `inputs.horizontalSlider` to open the
slider and its preview. A branch such as `inputs` is a valid selection too.

Select a component such as `buttons.button` to see its **Variant** selector.
The choices come from the component grammar. Each choice updates the same
live control and adds `variant` to the Python snippet. Choose **Default** to
remove the override. Variants share the component's tree entry and drag tag.

Open **Reference** to expand Description, Preview, Properties and CSS variables
independently. **Test** uses multiValueEditor to edit the selected widget's properties.
Choose General, Behaviour, Validation, Styles or Label and box where available.
A change updates the live example beside or below the editor. Each widget keeps its own
draft while the catalog is open. Structured bindings are edited as Data pointers.
Widgets that need a host or parent can show a declaration until a suitable example is provided.

Each public Gramlot widget has an **Examples** tab between **Reference** and **Test**. Opening it mounts the selected recipe. Open **JavaScript** to see its source. For a service-backed widget such as Terminal, the page must provide the named service to complete the interaction.
For `systools.multiValueEditor`, change the button attributes or edit the shared counter.
Each recipe edits its own local Data. The separate authoring module supplies the ordered
`examples` list. Each entry has a `title` and a `build(pane)` method that declares
the live Source using relative bindings and field defaults.

Select a widget to see **CSS variables**. Search by variable name to see its computed
value on the preview widget, or in the catalog when the widget has no live sample.
Unset means the theme supplies no value there. The widget can still use a CSS fallback.

Expand **edit → align** to compare **align-left** and **align-right**. Search matches the section path and the full Gramlot name.
Choose **Light** or **Dark** in the toolbar to change the whole grid. Open **Options** on the right
to adjust icon size (16–48 px), opacity, glyph color, background, border and hover colors.
Expand **Icon** or **Icon hover** for color, size and opacity. Expand **Icon box** or **Icon box hover** for fill, border, stroke color and radius in pixels. Point to a sample or turn on **Hover** to hold the preview. Compare Phosphor Regular and Fill side by side for each standard Gramlot name. Page-registered images have an Original column.

## Choose a component

- [`gramlotCatalog`](#gc-500-gramlotcatalog): Explore components and compare the icons available on a page.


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

Explore components and compare the icons available on a page.

Collection: **catalog**. Browser element: `gramlot-catalog`.

[Choosing a component or a resource](095-writing-pages.md#gc-095-170).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-gramlotcatalog).


**Data contract.** Give each catalog its own datapath. selectedPage selects html, svg, gramlot or icons. The component tree owns components.searchText and components.selectedPath.


**Interaction and events.** Select HTML, SVG or Gramlot directly in the tab strip. Search text persists across roots. The active root determines components.store and is reported in components.root. Expand a collection or search across unopened branches. Changing the selection through Data also displays the corresponding detail. A variant selector updates the existing live sample and the snippet. Default removes the variant override. Variants share one tree entry. Set draggable=True to offer component tags to a drop target.


**Composition.** Reference groups description, preview, properties and CSS variables into independent disclosures. Test edits local widget parameters by group with multiValueEditor and renders an available recipe. Icons lists the 131 base names by group and subgroup under base, the topical views under sectors, and the site selection and page-owned images under custom. Each leaf shows the full Gramlot name. The toolbar searches names and switches the entire grid between Light and Dark. The Options drawer has four expandable sections. Icon and Icon hover set color, size and opacity. Icon box and Icon box hover set fill, border visibility, stroke color and corner radius. The Hover switch holds the hover preview.


**Limits and lifecycle.** The Examples tab before Test runs the selected authoring recipe in its own Data scope and shows its JavaScript source. Each standard Gramlot name has a Phosphor Regular and a Phosphor Fill preview. Page-registered images appear in the Original column. Preview controls apply inside this icon grid.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `draggable` | B | False | — | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
