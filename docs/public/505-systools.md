# System tools

Document ID: **GC-505**.

<a id="gc-505-start"></a>
## Start here

Inspect Data and theme variables with the standard system tools.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-systools).

Omit variables for the full theme. An empty list produces an empty Grid.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

## Edit several properties together

Use `multiValueEditor` when you know the Data address but the property list can
change. For example, a palette can edit a button draft stored in the attributes
of the Data node `.button`. Bind the preview to the same attributes, such as
`^.button?disabled`. The editor writes each accepted change immediately.

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-systools).

The optional `.fields` Bag supplies suggestions for missing properties.
Use `label` for a caption and `dtype` for a stable type. Text, Boolean,
integer, real, decimal, date and time use `T`, `B`, `L`, `R`, `N`, `D` and `H`.
Use `widget="colorpicker"` for a color string or `widget="filteringSelect"`
with `values` for a choice. A new choice starts at its first code.
For a free property, enter its name, choose Text, Number or Boolean and
press **+**. A field definition takes precedence over that selection.
Press **×** to remove a property.

For a flat Bag, omit `rowMode` and use the Bag address as
`storepath`. The editor then changes the values of its children.

## Edit CSS variables

Use `root.cssVariableEditor()` for all variables in the current document. Supply
a list of CSS names, or bind `variables="^.names"`, to show a subset. An empty
list yields no rows. Search the hierarchy and double-click a value or press F2.
The manifest supplies the editor for each type. Edits preview in this document
until you reload it.

## Choose a component

- [`multiValueEditor`](#gc-505-multivalueeditor): Edit the attributes of a Data node or the scalar entries of a flat Bag.
- [`bagNodeEditor`](#gc-505-bagnodeeditor): Edit the selected Data node value and its typed attributes.
- [`bagEditor`](#gc-505-bageditor): Browse a Data Bag and edit its selected node below the Tree.
- [`cssVariableEditor`](#gc-505-cssvariableeditor): Inspect and edit all theme variables or a selected list.


<a id="gc-505-005"></a>
<a id="gc-505-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-505-680"></a>
## System tools


<a id="gc-505-660"></a>
<a id="gc-505-multivalueeditor"></a>
### `multiValueEditor`

Edit the attributes of a Data node or the scalar entries of a flat Bag.

Collection: **systools**. Browser element: `gramlot-multi-value-editor`.

[Theme variables and previews](096-themes-and-css.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-multivalueeditor).


**Data contract.** Set `storepath` to the Data address of a flat Bag (default `rowMode='values'`) or a node whose attributes you want to edit (`rowMode='attributes'`).


**Interaction and events.** Edit a value in the Properties table. In the last row, enter a name and use Tab or Enter to reach Type. Choosing a type inserts the property, focuses its value and leaves one empty row below (autinsert). A field with a declared type or widget opens its value editor directly. Escape clears a pending entry. The draft stays outside Data. Use the remove command on the property row to delete it. Integer fields have step buttons and support the Up and Down arrow keys. Each typed control writes directly to its bound property. External changes update the editor.


**Composition.** The editor builds its own controls. Bind `fields` to a Bag keyed by property name. Optional node attributes include `label`, `dtype`, `widget` and `values`.


**Limits and lifecycle.** Use a letter or underscore followed by letters, digits, underscores or hyphens (ASCII). Prototype names, nested objects and lazy children are skipped. Specify `dtype` to preserve the type of an empty field. For a dialog with Cancel, edit a draft Bag and let the dialog apply it on acceptance.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `storepath` | T | — | — | required=true |
| `rowMode` | T | 'values' | — | enum=['values', 'attributes'] |
| `fields` | X or None | None | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-505-665"></a>
<a id="gc-505-bagnodeeditor"></a>
### `bagNodeEditor`

Edit the selected Data node value and its typed attributes.

Collection: **systools**. Browser element: `gramlot-bag-node-editor`.

[Theme variables and previews](096-themes-and-css.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-bagnodeeditor).


**Data contract.** Set `storepath` to a Data Bag address and bind `selectedPath` to the Tree selection relative to that Bag.


**Interaction and events.** The value field writes to the selected node. The attributes editor writes to individual attributes. Changing or clearing selection replaces the detail.


**Composition.** The component builds a scalar field and a multiValueEditor in attributes mode. Optional `fields` describes attribute editors.


**Limits and lifecycle.** A missing node clears the detail. For a Bag or an unsupported scalar type, only the attributes are editable.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `storepath` | T | — | — | required=true |
| `selectedPath` | T or None | None | read | — |
| `fields` | X or None | None | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-505-670"></a>
<a id="gc-505-bageditor"></a>
### `bagEditor`

Browse a Data Bag and edit its selected node below the Tree.

Collection: **systools**. Browser element: `gramlot-bag-editor`.

[Theme variables and previews](096-themes-and-css.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-bageditor).


**Data contract.** Set `storepath` to a Data Bag address. Optionally bind `selectedPath` two ways to share the selection with the page.


**Interaction and events.** Select a Tree row to edit it in the detail below. Expand a nested Bag to select a child. Without a binding the selection belongs to this editor.


**Composition.** The component builds one Tree above one bagNodeEditor. Optional `fields` describes attribute editors in the detail.


**Limits and lifecycle.** The editor addresses page Data. Tree selection paths are relative to its store.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `storepath` | T | — | — | required=true |
| `selectedPath` | T or None | None | twoWay | — |
| `fields` | X or None | None | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-505-675"></a>
<a id="gc-505-cssvariableeditor"></a>
### `cssVariableEditor`

Inspect and edit all theme variables or a selected list.

Collection: **systools**. Browser element: `gramlot-css-variable-editor`.

[Theme variables and previews](096-themes-and-css.md).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-cssvariableeditor).


**Data contract.** Pass a list of CSS names in variables or bind a Data list. Omit it for the complete inventory.


**Interaction and events.** Search by path or value and edit a Value cell. Accepted edits preview in the current document.


**Composition.** A frameGrid presents paths and values with manifest-driven cell editors.


**Limits and lifecycle.** Scoped declarations keep their rule paths. Preview changes last until the document reloads.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `variables` | {"arguments": [{"dtype": "T", "kind": "dtype"}], "kind": "generic", "origin": {"kind": "type", "module": "builtins", "name": "list"}} or None | None | read | annotation={"arguments": [{"dtype": "T", "kind": "dtype"}], "kind": "generic", "origin": {"kind": "type", "module": "builtins", "name": "list"}} |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
