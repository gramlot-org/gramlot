# QR codes, drawing and annotations

Document ID: **GC-495**.

<a id="gc-495-start"></a>
## Start here

Use `pane.qrCode(value="^.url", size=200)` for a QR image. Lean QR encodes the text locally. For linear symbols see [barcodes](510-barcodes.md). Use [canvasSvg](095-writing-pages.md#gc-095-svg-movable) for a movable diagram with grid and snap controls. Use drawingPane to annotate an image or an empty surface. Annotation records stay in the supplied Data Bag.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-drawing).

Initialize the annotations Bag before mounting. image supplies an optional image URL. The component observes and edits the original Bag; saving to a server is a separate application operation. Its shared menu offers selection, arrows, circles, freehand, text, color, pen width and deletion.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

### Original annotation Bag

annotations must point to a Bag in Data. The component reads the Bag at that address when it
draws and writes shape records there; a change inside the Bag or a new Bag at the address
redraws the surface. image changes the background without replacing the annotation store.
Without an image, coordinates use a 1000 by 1000 surface; an image uses its natural dimensions.
The toolbar is a shared menu. Its tool, color and pen size are Data values in the private area of
the drawingPane node (`_gramlot.workspace.<name>`, the `#WORKSPACE` naming rule). Removing the
component releases event handlers and Data registrations. Save annotations through the
application's own persistence contract; the drawing component does not perform a server save.

## Choose a component

- [`drawingPane`](#gc-495-drawingpane): SVG annotation editing over an original Data Bag.
- [`qrCode`](#gc-495-qrcode): Show text or a URL as a QR code on the page.
- [`canvasSvg`](#gc-495-canvassvg): Move SVG groups with an optional fine grid and snapping toolbar.


<a id="gc-495-005"></a>
<a id="gc-495-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-495-220"></a>
<a id="gc-495-shared-value"></a>
## Values and bindings

The value type and writeback behavior depend on the control. Use a Data pointer for binding; see [Data binding](097-data-binding.md).

Applies to: [qrCode](#gc-495-qrcode).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `value` | T or None | None | read | — | All listed above |

<a id="gc-495-695"></a>
## QR codes and linear barcodes


<a id="gc-495-685"></a>
<a id="gc-495-qrcode"></a>
### `qrCode`

Show text or a URL as a QR code on the page.

Collection: **drawing**. Browser element: `gramlot-qr-code`.

[QR images and annotation tools](495-drawing.md#gc-495-start).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-qrcode).


**Data contract.** Bind value to text and size to a positive integer in CSS pixels (default 200). Both are read-only inputs.


**Interaction and events.** Changes redraw the image in the browser. No Data write, navigation, pairing or scan occurs.


**Composition.** Leaf in the standard drawing collection. Put a descriptive caption or a usable link beside the image.


**Limits and lifecycle.** Empty or null clears the code. An invalid value, size or encoding failure leaves a message and no previous symbol. Allow room for the four-module border.

Shared contracts: [Values and bindings](#gc-495-shared-value).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `size` | L | 200 | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-495-490"></a>
## Audio and drawing


<a id="gc-495-485"></a>
<a id="gc-495-drawingpane"></a>
### `drawingPane`

SVG annotation editing over an original Data Bag.

Collection: **drawing**. Browser element: `gramlot-drawing-pane`.

[QR images and annotation tools](495-drawing.md#gc-495-start).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-drawingpane).


**Data contract.** annotations reads and mutates the Data Bag at its pointer address; image reads an optional background URL.


**Interaction and events.** Shared toolbar actions select, draw, edit text and delete shapes. Bag changes redraw the surface.


**Composition.** Composes a shared Source menu and an SVG drawing surface.


**Limits and lifecycle.** Requires an initialized annotation Bag. Coordinates follow image dimensions or a 1000 by 1000 empty surface. Disposal releases Data registrations; persistence belongs to the application.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `image` | T or None | None | read | — |
| `annotations` | X | — | read | — |
| `aspectRatio` | R or None | None | read | — |
| `toolbar` | B | True | read | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-495-710"></a>
<a id="gc-495-canvassvg"></a>
### `canvasSvg`

Move SVG groups with an optional fine grid and snapping toolbar.

Collection: **drawing**. Browser element: `gramlot-canvas-svg`.

[QR images and annotation tools](495-drawing.md#gc-495-start).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-canvassvg).


**Data contract.** Grid visibility and snapping are independent flags in the component workspace. Both start off. The child SVG owns zoom and moveOffsets.


**Interaction and events.** Use Show grid and Snap to grid in the toolbar. Zoom out and Zoom in flank the scale readout. Restore layout clears manual offsets and keeps the view. Dragging a branch snaps its leading group and preserves the relative positions of all descendants.


**Composition.** Give the canvas a height and add one standard svg child with movable=True. The viewport scrolls independently of its toolbar.


**Limits and lifecycle.** The thin toolbar slider shows and edits gridStep in whole SVG units (1–100, default 10). The grid fills the viewport through zoom and pan. The origin of the dragged group snaps to the nearest grid intersection. Undo and Redo replay one completed move. Restore clears offsets and history. Removing the canvas releases its Data and size observers.

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `gridStep` | R | 10 | twoWay | — |

Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
