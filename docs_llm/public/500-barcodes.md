# Linear barcodes

Document ID: **GC-500**.

<a id="gc-500-start"></a>
## Start here

Use `barCode` to display a text identifier. For a QR image use standard [qrCode](495-drawing.md#gc-495-qrcode).

`barcodes` is outside the standard set: a page that uses it declares it in `Page.gramlots` ([declaring barcodes](340-components-and-collections-guide.md#gc-340-050-barcodes)). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-barcodes).

JsBarcode loads on first use. Choose CODE128 for general text within its character set. Use UPC for UPC-A. Choose EAN13 or EAN8 for the corresponding retail identifiers. Keep the value as text so leading zeros reach the encoder.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)


<a id="gc-500-005"></a>
<a id="gc-500-010"></a>

Ordinary Source/CSS attributes remain in Writing pages and Themes and CSS.
Pages inherit environment collections; Page.gramlots adds missing ones. Buttons are built in.
Contract JSON omits only undeclared keys: no default is not the same as null. dtype: T text, B Boolean, L integer, R real, X structured value; remaining codes are TYTX. binding: read = Data to widget, write = widget to Data, twoWay = both. nullable permits None; enum restricts values; annotation preserves type/regex constraints. Parameters sharing a table row have exactly the same contract. Child grammar: * allows arbitrary Source children; empty permits none. Parent None means no declared restriction.


<a id="gc-500-220"></a>
<a id="gc-500-shared-value"></a>
## Values and bindings

The value type and writeback behavior depend on the control. Use a Data pointer for binding; see [Data binding](097-data-binding.md).

| Parameters | Contract | Applies to |
| --- | --- | --- |
| `value` | `{"binding":"read","default":null,"dtype":"T","nullable":true}` | barCode |

<a id="gc-500-665"></a>
## QR codes and linear barcodes


<a id="gc-500-660"></a>
<a id="gc-500-barcode"></a>
### `barCode`

Collection: barcodes. Show a text identifier as a linear barcode in a selected format.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-barcode).


**Data contract.** Use a text value to preserve leading zeros. Bind format to a listed identifier or omit it for CODE128.


**Interaction and events.** A change to either input redraws the symbol. The component never writes back a calculated check digit.


**Composition.** Leaf in the optional barcodes collection. Declare the collection on the page or an inherited page base.


**Limits and lifecycle.** Null or empty text clears the image. Invalid data or an unsupported format removes the symbol and displays a message. JsBarcode applies format-specific checks.

Shared contracts: [Values and bindings](#gc-500-shared-value).


| Parameters | Contract |
| --- | --- |
| `format` | `{"binding":"read","default":"CODE128","dtype":"T","enum":["CODE128","CODE128A","CODE128B","CODE128C","CODE39","CODE93","CODE93FULLASCII","EAN13","EAN8","EAN5","EAN2","UPC","UPCE","ITF","ITF14","MSI","MSI10","MSI11","MSI1010","MSI1110","PHARMACODE","CODABAR"]}` |

Child grammar: `''`; parent grammar: `None`.
