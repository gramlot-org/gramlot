# Linear barcodes

Document ID: **GC-500**.

<a id="gc-500-start"></a>
## Start here

Use `barCode` to display a text identifier. For a QR image use standard [qrCode](495-drawing.md#gc-495-qrcode).

`barcodes` is outside the standard set: a page that uses it declares it in `Page.gramlots` ([declaring barcodes](340-components-and-collections-guide.md#gc-340-050-barcodes)). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-barcodes).

JsBarcode loads on first use. Choose CODE128 for general text within its character set. Use UPC for UPC-A. Choose EAN13 or EAN8 for the corresponding retail identifiers. Keep the value as text so leading zeros reach the encoder.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

### Reading the printed identifier

The image includes the human-readable identifier. Some formats compute a check digit
when supplied with the payload alone. The original Data stays unchanged. To verify
a complete EAN-13, supply all thirteen digits. An incorrect check digit clears the
image. Give the symbol enough space and check the printed result with the intended scanner.

## Choose a component

- [`barCode`](#gc-500-barcode): Show a text identifier as a linear barcode in a selected format.


<a id="gc-500-005"></a>
<a id="gc-500-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-500-220"></a>
<a id="gc-500-shared-value"></a>
## Values and bindings

The value type and writeback behavior depend on the control. Use a Data pointer for binding; see [Data binding](097-data-binding.md).

Applies to: [barCode](#gc-500-barcode).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `value` | T or None | None | read | — | All listed above |

<a id="gc-500-665"></a>
## QR codes and linear barcodes


<a id="gc-500-660"></a>
<a id="gc-500-barcode"></a>
### `barCode`

Show a text identifier as a linear barcode in a selected format.

Collection: **barcodes**. Browser element: `gramlot-bar-code`.

[Choosing a linear barcode format](500-barcodes.md#gc-500-start).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-barcode).


**Data contract.** Use a text value to preserve leading zeros. Bind format to a listed identifier or omit it for CODE128.


**Interaction and events.** A change to either input redraws the symbol. The component never writes back a calculated check digit.


**Composition.** Leaf in the optional barcodes collection. Declare the collection on the page or an inherited page base.


**Limits and lifecycle.** Null or empty text clears the image. Invalid data or an unsupported format removes the symbol and displays a message. JsBarcode applies format-specific checks.

Shared contracts: [Values and bindings](#gc-500-shared-value).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `format` | T | 'CODE128' | read | enum=['CODE128', 'CODE128A', 'CODE128B', 'CODE128C', 'CODE39', 'CODE93', 'CODE93FULLASCII', 'EAN13', 'EAN8', 'EAN5', 'EAN2', 'UPC', 'UPCE', 'ITF', 'ITF14', 'MSI', 'MSI10', 'MSI11', 'MSI1010', 'MSI1110', 'PHARMACODE', 'CODABAR'] |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
