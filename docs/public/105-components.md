# Components

Document ID: **GC-105**.

Use the [widget and parameter reference](345-widget-reference.md) to find a control,
its collection, defaults and bindings. Read [menus, toolbars and windows](350-menus-toolbars-and-windows.md)
for the shared command model and complete frame composition.

For local dirty state, errors, pending validation, and accepting or
restoring a baseline, read [Form editing state](340-components-and-collections-guide.md#gc-340-110).
For concise per-collection recipes and complete parameter contracts, start at the
[collection index](345-widget-reference.md#gc-345-010).

> The environment Page base supplies its configured collections to every page.
> Importing a definition alone does not activate it; `Page.gramlots` adds missing
> collections. Buttons are built in; layout and inputs are separate collections.
> See [one-time setup](340-components-and-collections-guide.md#gc-340-050).

<a id="gc-105-005"></a>
## 005 · One definition, two authoring languages

<a id="gc-105-component-kinds"></a>

### What creates the Source?

A slider and an options panel can both look like one control. Inspect the
Source to see the difference. A slider has one node. An options panel
creates a layout, a navigation tree and a set of editors.

| Kind | Where it runs | What appears in Source |
| --- | --- | --- |
| Gramlot component | The browser implements the widget or container. | One node for the component itself. A container such as `borderContainer` can have authored children. |
| Server component | An imported helper runs in the server language while composing the page. | The nodes emitted by the helper. For example, `OptionsPane` and its subclass `SettingsPane` compose several nodes in Python and JavaScript. |
| Client component | An application imports a JavaScript helper in the browser. | The fragment it builds with the Gramlot builder. Importing the helper does not register a new tag. |

Treat structure and server access as separate questions. A leaf such as
`horizontalSlider` handles local values. Another leaf, `remoteSelect`,
needs a search endpoint. A container can hold either one. A server helper
can build a completely local panel without adding an endpoint.

A [saved fragment](095-writing-pages.md#gc-095-export-grmlt) carries the
resulting Source. The authoring helper and any required endpoint
implementations stay in their respective applications.

A Gramlot component has one JavaScript definition for its parameters and browser behavior.
Python reads the generated JSON grammar; it does not run JavaScript and does not
need a handwritten Python class for each widget. Widget names are identical in
both languages and lookup is case-insensitive: `radioButtonText` and
`radiobuttontext` select the same declaration. Underscores are not case variants.

The inputs collection contains `textbox`, `checkbox`, `radioButtonText`, `textBoxArea`,
`passwordbox`, `radioButton`, `colorpicker`, `horizontalSlider`, `verticalSlider`,
`numberTextBox`, `dateTextBox`, `timeTextBox`, `filteringSelect`, `callbackSelect`,
`comboBox`, `remoteSelect`, `dbSelect`, `dbComboBox`, `checkBoxText` and `dateCalendar`.
It demonstrates a single native control and a composite group using the same
labelbox and binding contract. Localization is prepared through `intl_str`
metadata; text is not translated.

<a id="gc-105-010"></a>
## 010 · Author the controls in Python

Inherit the Page base configured by your environment. The host loads its Python
grammars and browser implementations together; individual pages need no collection
imports. Application code does not assemble a Builder or load grammar JSON.
`EnvironmentPage` below denotes that configured base, not a Gramlot class name.

```python
class Page(EnvironmentPage):
    def main(self, root):
        pane = root.div(datapath="preferences")
        pane.textbox(value="^.name", lbl="Name", live=True,
                     placeholder="Type your name")
        pane.checkbox(value="^.newsletter", default=False,
                      label="Show newsletter preview")
        pane.radioButtonText(value="^.preview", default="compact",
                             values="compact:Compact,full:Full", lbl="Preview")
```

`lbl` labels the whole field. A checkbox's `label` is the caption beside its
check mark. The radio group writes one option code, such as `compact`. The two
`default` values initialize local interface preferences only when Data is missing.
Loaded records and sample datasets belong in Data; see
[initial values](097-data-binding.md#gc-095-045).

Textbox writes on `change` by default, or on `input` with `live=True`. Editing
updates the existing control. The `values` shorthand accepts `code:Caption`
entries separated by commas; duplicate codes fail and commas/colons cannot be
escaped in that shorthand.

<a id="gc-105-015"></a>
## 015 · Activate the browser collection

For a hosted Page, inherited collections plus any `Page.gramlots` additions are sufficient: the normal bootstrap loads the
selected collections before rendering. You do not write the following startup
code in an application page.

For a custom embedding that owns its runtime, the equivalent low-level operation
is shown below. `wire` is the TYTX Source returned by that embedding's producer:

```javascript
import {Gramlot} from '@gramlot/gramlot';
import inputs from '@gramlot/gramlot/components/inputs';

const app = new Gramlot({
    element: document.getElementById('gramlot-root'),
    transport: false,
    collections: [inputs]
});
app.src.startSource(wire); // TYTX Source supplied by the embedding host
```

Bundle this entry point as one module graph. The existing application/runtime
bootstrap owns loading that entry point; this is a low-level runtime example. For hosted Python pages, use the configured environment Page base.
Declare `Page.gramlots` only for additional collections. Each selected collection
registers its custom-element classes in the destination document's realm before
rendering. Reusing the same collection there is harmless. A conflicting tag
registration raises an error. There is no per-widget `customElements.define`
in application code, and no scanning of installed packages.

For JavaScript authoring, pass `[inputs]` to `GramlotBuilder` too. Methods are
`pane.textbox({...})`, `pane.checkbox({...})`, `pane.radioButtonText({...})`.

<a id="gc-105-020"></a>
## 020 · Shared labels and layout

| Parameter prefix | Destination |
| --- | --- |
| `lbl` | Field label text, qualified as `intl_str` |
| `lbl_position` | Label position; `TL` by default; can bind to Data |
| `lbl_*` | Label attributes/styles |
| `box_*` | Outer labelbox attributes/styles |
| `box_l_*` | Label container attributes/styles |
| `box_c_*` | Control container attributes/styles |

`TL`, `TC`, `TR` place the label above, aligned left/center/right. `L` and `R`
place it beside the control. `BL`, `BC`, `BR` place it below. The labelbox applies
these changes without recreating the input, preserving focus and the selection.
Specific prefixes are resolved before generic prefixes, and `lbl_position` is
consumed as layout rather than sent to the label element.

Style shortcuts use the same renderer as ordinary Source elements. For example,
`lbl_color="navy"` becomes label CSS and `box_c_width="^width:{}px"` binds the
control-container width. Removing an attribute or resolving it to null removes
its previous projection. Reading another Source attribute never consumes it.
Native script attributes remain forbidden, including under these prefixes.
See [styles and CSS](096-themes-and-css.md).

The renderer creates one Labelbox presentation around the content; `lbl` is a
shortcut for this same presentation on HTML elements and components. Changing
its label or styles preserves the content instance. A component's `Labelbox`
mixin connects that outer label to its shadow control for focus and accessible
naming. Native radio inputs share a name inside each group's shadow tree. A `radioButtonText` instance owns its option group. Separate `radioButton`
instances instead join the existing Source-scoped boolean group using `group`;
the runtime maintains exclusivity and arrow navigation across their shadow roots.

<a id="gc-105-025"></a>
## 025 · Define and compose components

For an icon-only control, supply an accessible name such as
`pane.button(icon="settings", aria_label="Settings")`. Component grammars
qualify the DOM attribute `aria-label` as `intl_str`. The usual attribute
mapping applies to `aria_label`. A binding remains a binding, and
`aria-labelledby` and `aria-describedby` still refer to element IDs.
This metadata does not translate strings at runtime.

Public component descriptors declare an ordered `examples` list. Give each example a title and a JavaScript `build(pane)` method that constructs Gramlot Source in the supplied pane. Use relative bindings so different instances can run independently. The catalog displays the method and mounts the selected example when the reader opens **Examples**. Examples that use a page service should identify that service before the action that needs it.

```javascript
import {
    defineComponent, defineCollection, NativeControl, Labelbox, FieldState
} from '@gramlot/gramlot/components';

const Searchbox = defineComponent({
    name: 'searchbox', tag: 'app-searchbox',
    base: NativeControl, mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        placeholder: {dtype: 'T', qualification: 'intl_str', default: 'Search', target: 'control'}
    },
    implementation: Base => class extends Base {
        createControl() {
            const input = this.ownerDocument.createElement('input');
            input.type = 'text';
            return input;
        }
        readControlValue() { return this.control.value; }
        writeControlValue(value) {
            if (this.control.value !== (value ?? '')) this.control.value = value ?? '';
        }
    }
});

export default defineCollection({name: 'search', components: [Searchbox]});
```

The DOM creation here belongs to framework/component implementation. Applications
continue to declare Source; they do not scrape inputs or install a second binding
system. `NativeControl` supplies lifecycle and the inner native control;
`ChoiceGroup` supplies multiple options and one selected code. `Labelbox` adds
label metadata and the connection to the renderer-owned presentation; `FieldState.setFieldState({invalid, pending})` projects
accessibility state, without deciding validation or commit policy.

Effective metadata combines the base, mixins in declared order, then explicit
component parameters. Conflicting mixin declarations fail; concrete parameters
can override an inherited declaration. The class factory runs only during browser
activation. Importing definitions and calling `collection.toDocument()` require no
DOM. JSON includes the effective parameters, including inherited label metadata.
`intl_str` is exported as a string signature plus its retained qualification.

When building Source for localization, pass the authoring package's
`sourceLanguage` to `GramlotBuilder` in Python or its options in JavaScript.
For example, with `sourceLanguage="it"`, a button caption `Salva` becomes
`Salva::[it]` in Source. Explicit suffixes such as `Dare::[it/cont]`,
bindings and expressions pass through unchanged. Without this option,
literals remain unchanged. The Builder does not discover package metadata.
The Builder collects distinct marked literals as elements are created,
including those in branches that authorization will later hide. The
inventory stays on that Builder. No translation request is sent by collection.
The temporary Source serialization trial looks up marked literals and
removes the suffix on a miss. Static HTML rendering still sees the authored
Source. This trial is not a released translation service.

Generate the built-in Python artifact with `node js/scripts/export-components.mjs`.
The ordinary runtime build also runs this export, and tests compare the generated
document against the JS definitions to detect drift.

<a id="gc-105-030"></a>
## 030 · Current limits and verification

The inputs collection covers the nineteen controls listed above, Data binding,
reactive labelbox, styling prefixes, typed editing, constrained choices, keyboard
behavior and cleanup. Validation is described in §076. Other input families, form
submission and reset of a component through ElementInternals, automatic collection
discovery and translated messages are not provided. The packaged density and color
profiles style components through shared CSS tokens; see [Themes and CSS](096-themes-and-css.md). The component value does not accept `:` or `:=`
transforms; those remain available on presentation attributes.

A known upstream Python Builders limitation affects a literal-type-or-pointer
signature: `Union[bool, Annotated[str, Regex(...)]]` accepts arbitrary strings
because its nested Regex is not checked. JavaScript rejects them. A direct
expected-failure regression records this discrepancy; Gramlot adds no consumer
validation workaround. Valid booleans, integers and pointers work in both languages.
The Python grammar loader also retains nullable declarations explicitly so
`textbox(value=None)` remains distinct from a boolean-only checkbox value.

The Python-first fixture is in `tests/fixtures/components/inputs.py`. Automated
browser qualification runs on Chromium and WebKit, including label click/focus,
caret preservation, typing, checkbox clicks, radio arrow-key navigation and group
isolation. WebKit qualification is not a claim of testing the Safari application.

<a id="gc-105-035"></a>
## 035 · Activate collections in a Python page

For a new environment, select prepared descriptors once on its Page base using
`gramlots`. The self-contained example below also works for a page outside such an
environment; do not repeat these imports in pages that already inherit them. The import supplies
both grammar metadata and verified browser resources; the host resolves dependencies
and sends the matching descriptors in the bootstrap.

```python
from gramlot import Page as GramlotPage
from gramlot.collections.inputs import mygramlot as inputs
from gramlot.collections.layout import mygramlot as layout

class Page(GramlotPage):
    gramlots = [inputs, layout]

    def main(self, root):
        form = root.formlet(datapath="customer", columns=1, max_width="28rem")
        form.textbox(value="^.name", lbl="Name", live=True)
        form.checkbox(value="^.active", label="Active", mode="switch")
```

The base grammar and command buttons remain available. Prepared descriptors are
also provided for `gramlot.collections.tree`, `editors` and `typst`; `typst` is
outside the standard set, so a page that uses it declares it
([GC-340 §050](340-components-and-collections-guide.md#gc-340-050-typst)). Importing a
package alone does not select it. Class-local `gramlots` selections accumulate
through the Page inheritance hierarchy, with dependencies loaded first.

Do not assemble `{grammar, module}` URL-only entries for this preparation path.
See [How components and collections work](340-components-and-collections-guide.md)
for package generation, dependencies, CSS/assets, integrity checks and deliberate
overrides. The guide distinguishes collection authors from applications consuming a package.

<a id="gc-105-040"></a>
## 040 · Simple native input variants

These controls reuse NativeControl, Labelbox, FieldState and the existing Data
binding engine. They have the same names and parameters in Python and JavaScript.
The HTML elements `textarea`, `input` and `html_button` keep their meaning.

| Component | Native control | Data value | Specific parameters |
| --- | --- | --- | --- |
| `textBoxArea` | `textarea` | string or null | `placeholder`, `rows=4`, `cols=24` |
| `passwordbox` | password input | string or null | `placeholder`, `reveal=False` |
| `radioButton` | radio input | boolean | `group`, `label` |
| `colorpicker` | color input | color string | initial value `#000000` |
| `horizontalSlider` | horizontal range input | number | `min=0`, `max=100`, `step=1` |
| `verticalSlider` | vertical range input | number | the same numeric parameters |

```python
pane.textBoxArea(value="^.notes", lbl="Notes", rows=4, cols=24, live=True)
pane.passwordbox(value="^.secret", lbl="Password", placeholder="Enter a password", reveal=True)
pane.radioButton(value="^.standard", group="delivery", label="Standard", lbl="Delivery")
pane.radioButton(value="^.express", group="delivery", label="Express")
pane.colorpicker(value="^.color", lbl="Color", live=True)
pane.horizontalSlider(value="^.level", lbl="Level", min=0, max=100, step=5, live=True)
pane.verticalSlider(value="^.level", lbl="Same level", min=0, max=100, step=5, live=True)
```

Let records arrive in Data, or use `default` for a local interface choice as in §010. Each single radio stores
its own boolean; choosing one clears the other bound radios in the same `group`
and Source form scope. This differs from `radioButtonText`, which stores one option
code. Arrow keys navigate grouped single radios across their shadow roots, skipping
disabled controls. An unrelated group remains independent.

Text, password, multiline, color and range controls write on `change` by default;
`live=True` writes on `input`. Slider writes are numbers, including fractional
steps. Color writes are the native browser's serialized color string; the initial
scope uses ordinary opaque hex colors. Color normalization remains presentation-only
until an editing event commits it.

Horizontal and vertical sliders also correct finite numeric values received from
Data: the native range applies `min`, `max` and `step`, then the slider writes the
result back through its plain reactive `value` pointer only if it differs. This
also applies initially and when reactive limits or step change. With `step=1`,
`176.73` becomes `177` in Data, so a bound panel and its label follow the same
number. This correction is independent of `live`, which governs user editing
events. Equal writes and reentrant corrections are suppressed; literal and `=`
values never write Data. Controls sharing a Data path must use compatible ranges
and step grids. Other component normalization contracts are unchanged.
`disabled` works across the family; native `readonly` applies to text/password/
multiline editing, not to radios, color pickers or sliders. Use `disabled` there.
Password masking hides the display only: its Data value remains inspectable.
`reveal=True` adds an icon button at the end of a `passwordbox`. The button
shows the text in clear and hides it again. It changes only the input type, not
the value or the binding. The field starts hidden. A new value from Data or a
rebuild hides it again.

Vertical sliders use CSS writing mode and direction: minimum at the bottom,
maximum at the top. ArrowUp increases and ArrowDown decreases. Home/End retain
the browser's native behavior; WebKit and Chromium can choose opposite endpoints
in this writing mode. No custom keyboard replacement is added for native ranges.

All six variants support `lbl`, reactive `lbl_position`, `lbl_*` and `box_*`.
For compact examples, place them in a card with `width="100%", max_width="24rem"`;
use `box_c_width` when a narrower control container is needed. The vertical control
starts at 10rem high. The gallery demonstrates shared values, live/commit switching,
reactive label placement and disabled state without fixed viewport-wide fields.

The bounded verification covers Python-authored TYTX, numeric metadata export,
shared values, selection preservation, radio grouping/cleanup and native editing.
Browser tests exercise Chromium and WebKit on Python, Node and serverless, including
real range drags and 360px overflow checks. Color value events are automated; the
operating-system color chooser itself is not driven by those tests.


<a id="gc-105-045"></a>
## 045 · Numeric, date and time text editors

`numberTextBox`, `dateTextBox` and `timeTextBox` reuse NativeControl, TypedEditor,
Labelbox and FieldState. They are text editors: localized presentation and typed
Data are separate. Native `input(type="number"/"date"/"time")` remains available.

```python
from datetime import date, time
from decimal import Decimal

# Page.locale = "it-IT"; omitted locale uses the page/browser context.
pane.numberTextBox(value="^.amount", lbl="Amount", format="0.00",
                   min=0, max=100, lbl_position="^position", box_c_width="14rem")
pane.numberTextBox(value="^.quantity", lbl="Quantity", dtype="L")
pane.numberTextBox(value="^.exact", lbl="Exact amount", dtype="N", format="0.00")
pane.dateTextBox(value="^.day", lbl="Date", format="long")
pane.timeTextBox(value="^.departure", lbl="Departure", format="medium")
pane.dataSetter(".amount", 12.5)
pane.dataSetter(".quantity", 3)
pane.dataSetter(".exact", Decimal("9007199254740993.25"))
pane.dataSetter(".day", date(2026, 10, 16))
pane.dataSetter(".departure", time(9, 30))
```

| Editor | Data | Editing grammar |
| --- | --- | --- |
| `numberTextBox` | finite Number; Decimal for `dtype="N"` | Locale decimal separator, sign and optional exponent. The locale grouping separator only between complete digit groups (it-IT `5.000`, en-IN `12,34,567`); a space separator also accepts a typed space. `dtype="L"` requires a safe integer. Optional `min`/`max` bound accepted edits. |
| `dateTextBox` | civil `D` | Existing date parser: locale date or supported words such as `oggi`/`domani`; one complete date, not a period. Without `workdate`, relative words use the browser's current local day at each edit, not the current field value. `workdate` explicitly overrides that reference day. |
| `timeTextBox` | civil `H` | 24-hour `H:mm`/`HH:mm`, optional `:ss` and `.fff`; no timezone shift. |

For an editable quantity with two arrows, enable `spinner`. The same field fits
a form or a toolbar. These Python and JavaScript declarations use a relative
binding inside a pane with its own datapath.

```python
pane.numberTextBox(value="^.quantity", lbl="Quantity", spinner=True, step=0.25, min=0, max=12)
```

```javascript
pane.numberTextBox({value:"^.quantity", lbl:"Quantity", spinner:true, step:0.25, min:0, max:12});
```

Click an arrow or press ↑ or ↓ to add or subtract one step from the current
draft. An empty field starts from zero. A step outside the bounds leaves the
field unchanged. Correct invalid text before stepping. The default step is 1.
Use a positive step and a safe integer step for `dtype="L"`. Direct entry
accepts values between steps. Read-only and disabled fields cannot step.
Without `spinner`, the field keeps its normal text editing behavior.

Focus shows editable text; leaving shows Gramlot formatting. The component's
`format` is the formatter's `pattern`; `locale` overrides the page locale.
Numbers default to `0.####################`, times to `short`. Dates default to
the locale `short` date with a four-digit year, as legacy date boxes: it-IT
`01/06/2025`, en-US `6/1/2025`. Focus shows the same text. Temporal
`short`/`medium`/`long`/`full` and explicit date patterns are display formats, not parser patterns. A short time
can hide seconds without removing them from Data; focus restores full precision.
JS carries D as UTC midnight and H on 1970-01-01 UTC. Their declared dtype prevents
midnight being displayed as a timestamp. Time editing preserves milliseconds.

Valid edits commit on Enter or change/blur, or on input with `live=True`. Invalid
or partial drafts remain visible with an associated message and `aria-invalid`;
they do not overwrite Data. Escape restores the last accepted value. Empty text
writes null (unlike textbox, which writes an empty string). A new Data value
replaces the draft. Editing keeps the locale captured at focus; later presentation
uses current attributes. IME, readonly, disabled, label placement and cleanup use
the shared control path. No time popup is
introduced in this block. Decimal formatting requires an exact TYTX Decimal
backend and Intl support for exact decimal strings; unsupported precision support
raises rather than silently rounding through a Number.

<a id="gc-105-050"></a>
## 050 · Portable dtype signatures

Component parameters declare `dtype` using the TYTX registry, with independent
`nullable`, `binding`, default and presentation metadata:

```javascript
value: {dtype: 'D', nullable: true, binding: 'twoWay'}
lbl: {dtype: 'T', qualification: 'intl_str', binding: 'read'}
```

A list such as `dtype: ['L', 'R', 'N']` declares a union. Exported grammar uses
`{kind: 'dtype', dtype: 'D'}`; nullable adds `NN`, and a bound non-text parameter
also accepts a pointer string. Python uses TYTX's `SUFFIX_TO_TYPE`; JS uses
`getRegisteredType`, with TYTX's Decimal recognition for N. Unknown dtype codes
fail grammar loading. Values are never stringified or decoded just to validate
an annotation. Existing named primitive grammar descriptors remain readable.
Python's grammar exporter emits dtype descriptors for registered domain classes
such as date, time and Decimal; component JSON uses dtype for primitives too.

The internal `setPageContext` supplies formatting and Decimal operations from the
page runtime. A separately bundled collection therefore uses the same TYTX
identity as the Data; it must not bundle a second Decimal registry for editing.
`acceptControlValue` validates/parses a draft, `sameControlValue` compares typed
values, and the existing ControlAdapter remains the only Data writer.

<a id="gc-105-055"></a>
## 055 · Local and callback choices

Both controls display a caption and store its string code. They share labelbox,
readonly/disabled behavior and the existing value binding. Native `select` remains
available separately. A query is an editing draft: even with `live=True`, typing
never writes that query into Data.

```python
pane.filteringSelect(value="^delivery", values="standard:Standard,express:Express",
                     lbl="Delivery", box_c_width="16rem")
pane.callbackSelect(value="^sample", callback="searchChoices",
                    lbl="Sample", box_c_width="18rem")
```

`filteringSelect.values` accepts comma-separated `code:Caption` entries (an entry
without a colon uses the same text for both). It can itself be a pointer. Updating
it refreshes choices and the caption of the current code. Codes must be unique,
nonempty strings. A selected code absent from the list is shown with an error;
refreshing choices never silently changes Data.

`callbackSelect.callback` names an existing page Logic method, including the usual
group-qualified names. The method receives `(node, kw)` with either `_querystring`
for a search or `_id` for the caption of an already selected code:

```javascript
export class Logic {
    searchChoices(node, kw) {
        const rows = node.GET('samples').getNodes().map(item => ({
            id: item.getValue().getItem('id'),
            name: item.getValue().getItem('name')
        }));
        return {
            rows: rows.filter(row => kw._id != null ? row.id === kw._id
                : row.name.toLocaleLowerCase().includes(kw._querystring.toLocaleLowerCase())),
            identifier: 'id', caption: 'name'
        };
    }
}
```

The result is `{rows, identifier, caption}`: `rows` is an array of records, and the
other two properties name their code and caption fields. Codes and captions are
strings; codes are nonempty and unique within a result. The provider owns search
policy; the component does not filter its results a second time. The method may
return a Promise. Pending state uses `aria-busy`; a superseded response or a response
after disposal cannot replace the current results. Errors are shown beside the
field. This uses the same Logic registry as controllers, without an inline-code
fallback, separate callback registry or endpoint requirement.

Click the arrow or press Down to open choices, use Up/Down to move, then Enter or
a click to select. Enter with an open list chooses its highlighted row. A unique
exact caption can also be committed on change/blur. Arbitrary text remains an
invalid draft; the existing Data value stays intact. Escape cancels the draft.
An empty committed field writes null. A new external Data value resolves its
caption. The popup uses the browser Popover API and stays in the top layer.

The gallery lessons *Filtering select* and *Callback select* progress from local
pairs to 100 records generated once in a Data Bag. The Python page of *Callback
select* declares the component and a startup controller;
shared browser Logic creates and searches the random records. There is no server
request and repeated searches preserve the records. Cards and fields have bounded
widths. Free-text comboBox and multiple selections follow in §§060–065.

For choices supplied by an application endpoint, use
[`remoteSelect`](410-inputs.md#gc-410-remoteselect). It shares the RPC protocol
with `dbSelect` and `dbComboBox`. An ordinary Page can resolve keys and search
without a table. See the [weather example](095-writing-pages.md#gc-095-170).
Database integration remains host-owned.


<a id="gc-105-060"></a>
## 060 · Suggestions with free text

`comboBox` uses the same popup and labelbox as filteringSelect, but accepts text
outside the list. It stores the text itself; choosing a suggestion stores its
caption rather than a separate identity code.

```python
pane.comboBox(value="^city", values="Rome,Paris,Berlin", lbl="City")
```

The `values` parameter supports the same local pairs and reactive pointer as
filteringSelect. For a `code:Caption` pair, comboBox still writes the caption.
External unlisted text is valid. Empty edits write an empty string, as textbox
does; an untouched null remains null. Change/blur or Enter commits by default;
`live=True` writes each edit through the existing binding and IME handling.
Enter with an open suggestion list chooses the highlighted item; Escape cancels
an uncommitted draft. Shared readonly, disabled and labelbox rules still apply.
See the gallery lesson *Combo box* for two fields bound to the same city text.


<a id="gc-105-065"></a>
## 065 · Multiple choices with checkBoxText

Dropdown fields share one outer border. Their chevron sits inside the trailing
edge, without a separate border or background, and inherits the theme text color.
The same convention applies to choice selectors and dropdown command buttons.


```python
root.checkBoxText(value="^channels", values="email:Email,sms:SMS,push:Push",
                  popup=True, lbl="Notifications")
```

The value is a comma-separated string of codes or null. Existing selections keep
 their order; new selections append. Unknown codes survive option changes and
are displayed literally until their captions become available again. No automatic
clearing is performed when a condition changes.

`popup=False` (default) displays the options inline in `cols` columns (default 1).
`popup=True` shows an editable description field and an arrow opening the same controls in a popup. Checks
commit immediately through the existing field binding and validation lifecycle;
the popup stays open for further choices. Escape closes it and returns focus to
the button; outside click or focus closes it. Readonly/disabled lock both views.
Changing presentation does not recreate the group or retained checkbox controls.

`values` accepts `code:Caption` text or a `^` pointer to a Bag in Data. For a Bag
the node label is the code and default caption; `identifier` and `labelAttribute`
select fields from a child Bag or attributes from a scalar row. Codes must be
unique, nonempty, comma-free strings. The component reads the Bag at the pointer
address at each projection: an in-place change and a new Bag at the address
update the options; it keeps no subscription on the Bag. Selected captions
are written to `_dv_displayedValue` on the bound value node (not an attribute binding).
An attribute whose name starts with `_dv_` is a derived value: writing it never makes
a form modified.

For database options use `table` with a `DbPage`,
or `select_method` for an application endpoint. The method receives `select_qs=""`,
`limit=None` and the declared `table`, `caption_field`, `order_by`, `condition`
and resolved `condition_*` parameters. It returns `{rows, identifier, caption}`.
A null limit requests the **complete** eligible list, not remote search or paging.
Database integer identities become decimal text codes in the multi-value string.
The base endpoint accepts bound equality filters such as `condition="$state=:state"`
and `condition_state="^.state"`. The host controls access to model tables and columns.
`values` and remote options are mutually exclusive. Stale requests are aborted
and ignored; errors are visible without overwriting the stored selection.

With `hierarchical=True`, `values` is the original hierarchical Bag. The shared
`tree` handles propagation, lazy resolvers and `checked="disabled:on"` /
`checked="disabled:off"` nodes. `eagerCheck=True` loads descendants on a branch click. `checkChildren=True` is the default; `cols` applies
only to flat choices. Inline and popup views use the same tree instance.

The saved string contains paths (for example `documents.guide`) unless
`identifier="code"` selects a node attribute. In that case every loaded node,
including branches, must have a unique, nonempty, comma-free text code. Captions
come from `labelAttribute`, or the node label. Unloaded identifier codes remain
in the value and are recognized when their lazy branch loads; indexing never
loads branches itself. Disabled checks keep their state when the value is cleared,
as in the shared tree. Their fixed states are not added to the editable selection.

```python
root.checkBoxText(values="^options", value="^selected", hierarchical=True,
                  popup=True, labelAttribute="caption", lbl="Documents")
```

The popup text is a comma-separated description list. For example Data
`MI,TO,CO` displays `Milano,Torino,Como`; append `,Pavia` and confirm to add `PV`.
Native suggestions complete the last description. Enter or change commits an
exact, case-insensitive match for each description through existing validation.
Deleting a description removes its code; empty text writes null. Unknown or
ambiguous text stays on Source and blocks form acceptance without changing Data.
Escape restores the current selection. Use checkboxes for duplicate captions or
captions containing commas. Explicit external Data changes supersede a draft.

Load remote hierarchy into a Bag with `dataRemote`; `table`/`select_method` supply flat
choices and cannot be combined with `hierarchical`. Typing searches descriptions of loaded options; it does not fetch unloaded branches.

<a id="gc-105-070"></a>
## 070 · Inline calendar and date field popup

```python
pane.dateTextBox(value="^.day", lbl="Appointment")  # calendar=True by default
pane.dateTextBox(value="^.day", lbl="Text only", calendar=False)
pane.dateCalendar(value="^.day", lbl="Choose a day", lbl_position="TL")
```

`dateCalendar` displays a compact calendar directly in the page. `dateTextBox`
reuses that same calendar view in a popup. Both read and write a nullable civil
`D` value through the existing control adapter; they never store a display string.
Python and JavaScript use the same names and parameter spellings. `calendar` is a
boolean read binding and may also follow a Data pointer.

Shared calendar parameters are `value`, `locale`, `workdate`, `readonly` and
`disabled`, plus Labelbox's `lbl`, `lbl_position`, `lbl_*` and `box_*` attributes.
`locale` defaults to the page locale. `workdate` is an ISO civil date (`YYYY-MM-DD`),
used by Today and as the initial view when value is null; omitted, it uses the
browser's local today. The calendar preserves the current civil-date convention:
JavaScript carries it at UTC midnight; timezone changes do not shift the day.

Weeks start on Monday. Month and weekday captions use Intl;
Today/Clear/tool captions are English until the localization service is introduced.
Previous/next browse months without changing Data. Arrow keys navigate days/weeks,
Home/End move to Monday/Sunday and PageUp/PageDown browse months (clamping the day
at month end). Enter/Space select. Clear commits null and Today commits workdate.

For dateTextBox, the button or Alt+Down opens the popup. Selecting commits
immediately and returns focus to the editor; Escape closes without selecting.
An invalid text draft is preserved when opening/cancelling: the calendar opens on
the last committed date. `calendar=False` removes the button and disables opening,
without disabling text or natural-language editing. Readonly/disabled close and
lock the popup. Removing the Source node closes it and releases window listeners.
The implementation uses the browser Popover API for top-layer placement.

Try the gallery lesson *Date calendar*: inline calendar, popup editor and text-only
editor share one pointer. *Date editing* also compares the default popup with
`calendar=False`. Range selection, min/max date constraints, time popups and
form-save orchestration are not provided.


<a id="gc-105-075"></a>
## 075 · Required values and text length

```python
pane.textbox(value="^.name", lbl="Name", validate_notnull=True,
             validate_len="2:40",
             validate_notnull_error="Enter your name.",
             validate_len_error="Use 2 to 40 characters.")
```

These parameters belong to the shared FieldState capability, not an individual
widget. Their generated signatures are the same in Python and JavaScript. Rules
and messages accept read bindings; message parameters carry intl_str qualification
without activating translation. Messages omitted or empty use the built-in text.

`validate_notnull=True` rejects null and the empty string. Zero, false and whitespace
are present values: this rule is not a checkbox consent requirement and does not
trim text. `validate_len="2:40"` gives an inclusive minimum/maximum; `"2:"` only
a minimum, `":40"` only a maximum, `"4"` an exact length. Empty optional values
pass the length rule. Length requires a string and uses JavaScript string length
(UTF-16 units), not grapheme counting. For choice components it
checks the stored code/string, not the displayed caption or the number of choices.

A failed edit remains in the control with an associated message. It does not
replace the last valid Data value. A valid edit clears the error and uses the same
ControlAdapter writer as before. Conversion errors are checked before these rules;
a missing required date, for example, is distinct from an unparsable date. Typed
editors and constrained choices do not accept the candidate into their committed
state until these rules pass.

Validation follows the existing editing events: input with live=True where the
component supports it, otherwise change/blur, plus Enter for typed editors. IME
composition completes before validation. Readonly/disabled controls do not commit.
Changing labels or projecting the unchanged Data preserves the rejected draft;
a different external Data value replaces it and clears the rule error. Direct
application writes are not filtered or silently corrected. Current rules are used
on the next edit; there is no form-wide or startup validation.

Invalid controls have an error-colored background; text editors also show their text in red. The normal focus indicator is preserved.
The message is a floating tooltip in the browser top layer, never a row in the
layout. It stays visible for 1.8 seconds and fades out over 200ms, or closes immediately on Escape, scrolling or resizing. Reduced-motion preferences disable the fade animation. Focus or
mouse entry shows the message again while invalid; hiding it does not clear the
error or change Data. Its text remains available through aria-describedby.
Correcting the value clears both the error and tooltip. Removing the component
releases the tooltip timer and window listeners.

One shared message drives aria-invalid, aria-describedby and native custom validity
for input/textarea controls. Native required is configured on compatible text
controls; it is not applied to a checkbox because false is a present boolean.
Native maxlength is not imposed: users must be able to see and correct a rejected
long draft. HTML controls outside the inputs collection keep their behavior.

Try the gallery lesson *Required values and length* for the basics. The complete field engine is described in §076; form and save handling is not provided.

Component shadow roots inherit semantic theme variables for fields, labelbox,
choices, calendar and errors. The Style themes support light and dark modes. See [theme profiles](096-themes-and-css.md).

Text editors request `autocomplete="off"`, `autocorrect="off"`, `autocapitalize="off"`, `spellcheck="false"` and `writingsuggestions="false"` on the actual internal input/textarea. These hints reduce unrelated browser/OS suggestions; they cannot force external password managers or OS services to comply. Filtering/callback selection keeps its own accessible list suggestions.


<a id="gc-105-076"></a>
## 076 · Validation engine: transformations, warnings and callbacks

The shared engine runs after the component parses its draft and before its single
ControlAdapter writes Data. Constrained selectors check the selected item before
this pipeline: `validate_select` does not turn a filteringSelect into free text.
HTML controls outside the inputs collection do not use this engine.

Rules run in this order: selection integrity, notnull, empty, case, len, min, max,
email, regex, call, remote. Each rule sees the preceding rule's transformed value.
The first error stops evaluation; warnings accumulate and permit acceptance.
A required empty value fails before `validate_empty`, matching the legacy order.

| Declaration | Meaning |
| --- | --- |
| `validate_empty="Guest"` | Replace null/empty text; false and zero are valid replacement values |
| `validate_case="upper"` | `upper`, `lower`, `title`, `capitalize`; legacy `u/l/t/c` also supported |
| `validate_min=0`, `validate_max=100` | Inclusive typed numeric or temporal limits; exact Decimal comparisons |
| `validate_email=True` | Email-shape warning by default, not proof that an address exists |
| `validate_regex="(?:^[A-Z]+$)"` | JavaScript Unicode regular expression; initial `!` negates the match |
| `validate_call="checkCode"` | Named Logic method, or an activated inline body; may return a Promise |
| `validate_remote="check_code"` | Existing typed data RPC to a Page endpoint, also in a serverless Worker |

Optional null/empty values skip case/len/min/max/email/regex; remote skips null.
`validate_call` receives empty/null candidates too. Numeric/date comparisons do not
parse strings or turn Decimals into floating-point numbers. Date/time bounds are
actual typed values, not date strings. `validate_case` uses Unicode letter words
for title case and consistently normalizes capitalization; unlike legacy it does
not preserve manual capitalization by comparing against the previous Data value.
The email check is a pragmatic shape check, not Dojo's retired regular expression
or a complete RFC mailbox parser.

Every rule supports `validate_<rule>_if` (an activated expression, or boolean),
`validate_<rule>_error`, `_warning`, and `_iswarning`. A supplied warning message
without an error message makes the rule advisory; explicit `_iswarning` wins,
including `False` to make the email check blocking. Messages carry intl_str
metadata; messages are not translated. Messages can use the
`{value}`/`{name}` template grammar. Missing required message values are configuration
errors, never silently successful validation.

```python
pane.textbox(value="^.code", validate_case="upper",
             validate_regex="(?:^[A-Z]{2,6}$)",
             validate_regex_error="Use 2–6 letters.")
pane.textbox(value="^.email", validate_email=True,
             validate_email_iswarning="^.advisory")
pane.textbox(value="^.name", validate_len="4:",
             validate_len_if="enabled", validate_enabled="^.strict")
pane.textbox(value="^.nickname", validate_call="checkNickname",
             validate_onAccept="accepted", validate_onReject="rejected")
```

Named callbacks use the existing Logic registry and `(node, kwargs)` convention:

```javascript
export class Logic {
    checkNickname(node, {value, signal}) {
        return value === 'admin'
            ? {errorcode:'reserved', message:'Choose another nickname.'}
            : true;
    }
    accepted(node, {value, result}) {
        // Data already contains the accepted value here.
        node.SET('status', result.warnings.length ? 'Accepted with warning' : 'Accepted');
    }
}
```

Validation parameters are resolved from Source, never read from DOM. Their
`validate_` prefix is removed in callback/condition arguments: `validate_enabled`
becomes `enabled`. Reserved arguments are `value`, `result`, `validations`,
`userChange` and the cancellation `signal` for validators. `validations` is the
resolved rule dictionary without the prefix. Inline bodies have `this = Source
node`; they and rule conditions must have arrived with activated Source. Named
Logic avoids dynamic compilation. No global evaluator is installed.

A validator returns true/null for success, false for failure, a string error code,
or an object/Bag containing `value`, `errorcode`, `message`, `iswarning`, `required`
and/or `data`. A returned `value` transforms the candidate; typed editors check the
result type before accepting it. A constrained selector cannot replace its stored
code through normalization: change its Data explicitly instead. An optional `data`
patch must be a Bag and the field must resolve a Bag datapath; patches apply only
on acceptance, after the primary value write. Rejected or stale replies never
apply patches. This intentionally corrects legacy remote side effects on rejected
values. It is not a transactional form-save service.

Error-code-specific messages (`validate_call_reserved`, for example) override the
rule's severity message, then the returned message, then the opposite severity's
message, then the code itself. Custom message fields are ordinary validation
parameters; the standard error/warning fields are explicitly typed in the shared
grammar. `result` contains `value`, `modified`, `error`, `warnings`, `issues` and
`datachanges`; each issue records rule, code, severity and message.

`validate_remote_<name>` supplies resolved endpoint arguments; `value` is the
candidate. The suffixes `if/error/warning/iswarning` are rule controls, not endpoint
arguments. A remote endpoint has exactly the same return contract as a local
callback. The legacy `validate__onResult` hook (double underscore) observes a current
remote result before evaluation, through the same named/activated callback path.
`validate_onAccept` runs after the primary Data write and patches; `validate_onReject`
runs with unchanged Data. These are notifications, not additional validators.

Asynchronous work sets `aria-busy`. Further input/composition, changed rules,
readonly/disabled state, an external Data value, rebinding or disposal invalidates
the old result. RPC uses AbortSignal; custom callbacks receive it too. An optional
positive `validate_timeout` is measured in milliseconds. Rejection, timeout and
transport failure retain the draft and last accepted Data. Errors are blocking;
warning tooltips use a distinct severity without aria-invalid or native custom
validity. Both use the existing floating, fading message presentation.

The engine does not validate initial values or filter application Data writes,
and does not introduce a form-wide save API. `validate_nodup` and `validate_exist`
require database integration and remain unsupported. In a Grid column, use
`edit=dict(validate_gridnodup=True)` to check nonempty values against the
other resident rows, including unmounted rows. A string specifies the
column to compare. The rule requires a Grid editor. Try the gallery lessons
*Validation rules and callbacks* and *Required values and length*.

A literal regular expression starting with `^` must be enclosed, for example `(?:^[A-Z]+$)`, because a leading `^` is a Data pointer in Source. This is ordinary regex grouping, not another validation syntax; `validate_regex="^.pattern"` deliberately reads a pattern from Data.

<a id="gc-105-078"></a>
## 078 · Form stores and editing status

Use `pane.frameForm(frameCode="customer", datapath=".customer", store="memory")`
for a standalone record. The working Bag is `.record` and the memory
location defaults to `.data` inside the frame. Use `store_locationpath`
to choose the backing Bag. A child scope such as
`form.record.div(form=True, datapath=".address")` edits a sub-Bag directly.
The parent validates its children before saving and reports their field errors.
Restoring the parent resets the children. A missing child Bag starts empty.

For an embedded detail panel pass `formRoot=panel` and
`loadEvent="onSelected"` to `grid.linkedForm`. Use a selectable Grid.
The optional `locker` toolbar slot toggles the editing lock. Unlocking
cannot override record protection. The lock controls user interaction and
store commands. The server still enforces permissions.

For a single database row use
`pane.frameForm(frameCode="notes", datapath=".notes", store="record", table="note", store_startKey=0)`.
Omit `store_startKey` for an insert. The server returns the saved key,
including zero. A linked record Form reloads the Grid via `.reload`.
`deleteSelection(labels)` on its collection store maps selected Grid row
labels to explicit keys. Call it only after confirming the selection.
A missing key aborts the transaction.

An application subclass of `DbPage` must explicitly declare and authorize
the endpoints it offers. The base helpers are not remotely callable.
A page checks the operation, table, row access and allowed fields on each
request, including **every** key of a selection. Use the existing endpoint
authorization rules and declare the corresponding `base.save_record`,
`base.delete_record` and `base.delete_selection` requirements on that page.
Use one dedicated request per write. A standard save has no version check.

| Application endpoint | Helper after authorization | Result |
|---|---|---|
| `getRecord` | `_getRecord(table=table, pkey=pkey, columns=["name"])` | Bag of editable fields chosen by the server |
| `saveRecord` | `_saveRecord(table=table, pkey=pkey, data=data)` | `{pkey: saved_key}` |
| `deleteRecord` | `_deleteRecord(table=table, pkey=pkey)` | `{deleted: 1}` |
| `deleteSelection` | `_deleteSelection(table=table, pkeys=pkeys)` | `{deleted: count}` |

Keep keys separate from fields. A flat Bag is the only record payload.
The base operations cover one row or deletion by explicit keys. Related
records and optimistic merge belong to Asqueel #144.

`editingStatus` reports changes and validation from the nearest Source form.
- [`textbox`](#gc-410-textbox): Single-line text with label, validation and optional live updates.
- [`checkbox`](#gc-410-checkbox): Boolean value, displayed as a checkbox or a switch.
- [`radioButtonText`](#gc-410-radiobuttontext): A group of local radio choices storing one option code.
- [`textBoxArea`](#gc-410-textboxarea): Multiline plain text with the same field and validation contract.
- [`passwordbox`](#gc-410-passwordbox): Masked text entry; masking does not encrypt or persist the value.
- [`radioButton`](#gc-410-radiobutton): One Boolean radio option; the Source-scoped group keeps its members mutually exclusive.
- [`colorpicker`](#gc-410-colorpicker): Browser color input, with a bound color value.
- [`horizontalSlider`](#gc-410-horizontalslider): A bounded numeric range displayed horizontally.
- [`verticalSlider`](#gc-410-verticalslider): A bounded numeric range displayed vertically.
- [`slider2d`](#gc-410-slider2d): Adjust a pair of numbers on a plane or play a spring-return joystick.
- [`knob`](#gc-410-knob): Edit a bounded number by rotating a dial through a 270-degree arc.
- [`starRating`](#gc-410-starrating): Choose a whole-number rating by clicking or dragging across a configurable row of stars.
- [`numberTextBox`](#gc-410-numbertextbox): Locale-aware numeric editing; Data keeps the declared numeric type.
- [`dateTextBox`](#gc-410-datetextbox): Civil date editing with an optional calendar popup.
- [`timeTextBox`](#gc-410-timetextbox): Civil time editing with locale-aware text parsing.
- [`filteringSelect`](#gc-410-filteringselect): Search a closed set of local choices; Data stores the selected code.
- [`callbackSelect`](#gc-410-callbackselect): Choices supplied by a page callback.
- [`comboBox`](#gc-410-combobox): Suggestions with free text allowed.
- [`remoteSelect`](#gc-410-remoteselect): Search an application RPC and store the chosen key without a database.
- [`dbSelect`](#gc-410-dbselect): Remote choices through an application method or the configured Asqueel integration; the component itself supplies no database adapter.
- [`dbComboBox`](#gc-410-dbcombobox): Remote suggestions with free text; the application owns authorization and persistence.
- [`checkBoxText`](#gc-410-checkboxtext): Multiple choices from text, a Bag, a remote list or the shared checkbox tree.
- [`dateCalendar`](#gc-410-datecalendar): An inline civil-date calendar.


<a id="gc-410-005"></a>
<a id="gc-410-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-410-220"></a>
<a id="gc-410-shared-value"></a>
## Values and bindings

The value type and writeback behavior depend on the control. Use a Data pointer for binding; see [Data binding](097-data-binding.md).

Applies to: [textbox](#gc-410-textbox), [checkbox](#gc-410-checkbox), [radioButtonText](#gc-410-radiobuttontext), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [radioButton](#gc-410-radiobutton), [colorpicker](#gc-410-colorpicker), [horizontalSlider](#gc-410-horizontalslider), [verticalSlider](#gc-410-verticalslider), [knob](#gc-410-knob), [starRating](#gc-410-starrating), [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect), [dbComboBox](#gc-410-dbcombobox), [checkBoxText](#gc-410-checkboxtext), [dateCalendar](#gc-410-datecalendar).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `value` | T or None | — | twoWay | — | [textbox](#gc-410-textbox), [radioButtonText](#gc-410-radiobuttontext), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [dbComboBox](#gc-410-dbcombobox), [checkBoxText](#gc-410-checkboxtext) |
| `value` | B | — | twoWay | — | [checkbox](#gc-410-checkbox) |
| `value` | B | False | twoWay | — | [radioButton](#gc-410-radiobutton) |
| `value` | T | '#000000' | twoWay | — | [colorpicker](#gc-410-colorpicker) |
| `value` | R | 0 | twoWay | — | [horizontalSlider](#gc-410-horizontalslider), [verticalSlider](#gc-410-verticalslider), [knob](#gc-410-knob) |
| `value` | L | 0 | twoWay | — | [starRating](#gc-410-starrating) |
| `value` | L / R / N or None | — | twoWay | — | [numberTextBox](#gc-410-numbertextbox) |
| `value` | D or None | — | twoWay | — | [dateTextBox](#gc-410-datetextbox), [dateCalendar](#gc-410-datecalendar) |
| `value` | H or None | — | twoWay | — | [timeTextBox](#gc-410-timetextbox) |
| `value` | T / L or None | — | twoWay | — | [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect) |

<a id="gc-410-225"></a>
<a id="gc-410-shared-state"></a>
## Disabled, readonly and live updates

Disabled prevents interaction; readonly preserves reading without accepting edits. live controls when edits reach Data. See [Field behavior](105-components.md#gc-105-040).

Applies to: [textbox](#gc-410-textbox), [checkbox](#gc-410-checkbox), [radioButtonText](#gc-410-radiobuttontext), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [radioButton](#gc-410-radiobutton), [colorpicker](#gc-410-colorpicker), [horizontalSlider](#gc-410-horizontalslider), [verticalSlider](#gc-410-verticalslider), [slider2d](#gc-410-slider2d), [knob](#gc-410-knob), [starRating](#gc-410-starrating), [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect), [dbComboBox](#gc-410-dbcombobox), [checkBoxText](#gc-410-checkboxtext), [dateCalendar](#gc-410-datecalendar).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `disabled` | B | False | read | — | All listed above |
| `readonly` | B | False | read | — | All listed above |
| `live` | B | False | read | — | [textbox](#gc-410-textbox), [checkbox](#gc-410-checkbox), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [radioButton](#gc-410-radiobutton), [colorpicker](#gc-410-colorpicker), [horizontalSlider](#gc-410-horizontalslider), [verticalSlider](#gc-410-verticalslider), [slider2d](#gc-410-slider2d), [knob](#gc-410-knob), [starRating](#gc-410-starrating), [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect), [dbComboBox](#gc-410-dbcombobox) |

<a id="gc-410-230"></a>
<a id="gc-410-shared-labels"></a>
## Labels and field presentation

lbl supplies a field label; lbl_position places it. The lbl_* and box_* style families are described in [Themes and CSS](096-themes-and-css.md).

Applies to: [textbox](#gc-410-textbox), [checkbox](#gc-410-checkbox), [radioButtonText](#gc-410-radiobuttontext), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [radioButton](#gc-410-radiobutton), [colorpicker](#gc-410-colorpicker), [horizontalSlider](#gc-410-horizontalslider), [verticalSlider](#gc-410-verticalslider), [slider2d](#gc-410-slider2d), [knob](#gc-410-knob), [starRating](#gc-410-starrating), [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect), [dbComboBox](#gc-410-dbcombobox), [checkBoxText](#gc-410-checkboxtext), [dateCalendar](#gc-410-datecalendar).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `lbl` | T or None | — | read | qualification="intl_str" | All listed above |
| `lbl_position` | T | 'TL' | read | enum=['TL', 'TC', 'TR', 'L', 'R', 'BL', 'BC', 'BR'] | All listed above |

<a id="gc-410-235"></a>
<a id="gc-410-shared-placeholder"></a>
## Placeholders

Placeholder text is a hint, not a value or a replacement for a field label.

Applies to: [textbox](#gc-410-textbox), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect), [dbComboBox](#gc-410-dbcombobox).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `placeholder` | T | '' | — | qualification="intl_str"; target="control" | All listed above |

<a id="gc-410-240"></a>
<a id="gc-410-shared-validation"></a>
## Validation

The validate_* family belongs to the shared validation contract, not to each widget. See [Validation rules, callbacks and messages](105-components.md#gc-105-076). Rule conditions and messages use the documented _if, _iswarning, _error and _warning suffixes. For example: root.textbox(value="^customer.email", lbl="Email", validate_email=True).

Applies to: [textbox](#gc-410-textbox), [checkbox](#gc-410-checkbox), [radioButtonText](#gc-410-radiobuttontext), [textBoxArea](#gc-410-textboxarea), [passwordbox](#gc-410-passwordbox), [radioButton](#gc-410-radiobutton), [colorpicker](#gc-410-colorpicker), [horizontalSlider](#gc-410-horizontalslider), [verticalSlider](#gc-410-verticalslider), [knob](#gc-410-knob), [starRating](#gc-410-starrating), [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [filteringSelect](#gc-410-filteringselect), [callbackSelect](#gc-410-callbackselect), [comboBox](#gc-410-combobox), [remoteSelect](#gc-410-remoteselect), [dbSelect](#gc-410-dbselect), [dbComboBox](#gc-410-dbcombobox), [checkBoxText](#gc-410-checkboxtext), [dateCalendar](#gc-410-datecalendar).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `validate_select` | B or None | — | read | — | All listed above |
| `validate_notnull` | B or None | False | read | — | All listed above |
| `validate_empty` | T / L / N / R / B / D / H / DH / DHZ or None | — | read | — | All listed above |
| `validate_case` | T or None | — | read | enum=['upper', 'lower', 'title', 'capitalize', 'u', 'l', 't', 'c'] | All listed above |
| `validate_len` | T or None | — | read | — | All listed above |
| `validate_min` | T / L / N / R / B / D / H / DH / DHZ or None | — | read | — | All listed above |
| `validate_max` | T / L / N / R / B / D / H / DH / DHZ or None | — | read | — | All listed above |
| `validate_email` | B or None | — | read | — | All listed above |
| `validate_regex` | T or None | — | read | — | All listed above |
| `validate_call` | T or None | — | — | — | All listed above |
| `validate_remote` | T or None | — | read | — | All listed above |
| `validate_onAccept` | T or None | — | — | — | All listed above |
| `validate_onReject` | T or None | — | — | — | All listed above |
| `validate__onResult` | T or None | — | — | — | All listed above |
| `validate_timeout` | L or None | — | read | — | All listed above |
| `validate_select_if` | T / B or None | — | — | — | All listed above |
| `validate_select_iswarning` | B or None | — | read | — | All listed above |
| `validate_select_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_select_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_notnull_if` | T / B or None | — | — | — | All listed above |
| `validate_notnull_iswarning` | B or None | — | read | — | All listed above |
| `validate_notnull_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_notnull_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_empty_if` | T / B or None | — | — | — | All listed above |
| `validate_empty_iswarning` | B or None | — | read | — | All listed above |
| `validate_empty_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_empty_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_case_if` | T / B or None | — | — | — | All listed above |
| `validate_case_iswarning` | B or None | — | read | — | All listed above |
| `validate_case_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_case_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_len_if` | T / B or None | — | — | — | All listed above |
| `validate_len_iswarning` | B or None | — | read | — | All listed above |
| `validate_len_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_len_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_min_if` | T / B or None | — | — | — | All listed above |
| `validate_min_iswarning` | B or None | — | read | — | All listed above |
| `validate_min_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_min_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_max_if` | T / B or None | — | — | — | All listed above |
| `validate_max_iswarning` | B or None | — | read | — | All listed above |
| `validate_max_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_max_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_email_if` | T / B or None | — | — | — | All listed above |
| `validate_email_iswarning` | B or None | — | read | — | All listed above |
| `validate_email_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_email_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_regex_if` | T / B or None | — | — | — | All listed above |
| `validate_regex_iswarning` | B or None | — | read | — | All listed above |
| `validate_regex_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_regex_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_call_if` | T / B or None | — | — | — | All listed above |
| `validate_call_iswarning` | B or None | — | read | — | All listed above |
| `validate_call_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_call_warning` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_remote_if` | T / B or None | — | — | — | All listed above |
| `validate_remote_iswarning` | B or None | — | read | — | All listed above |
| `validate_remote_error` | T or None | — | read | qualification="intl_str" | All listed above |
| `validate_remote_warning` | T or None | — | read | qualification="intl_str" | All listed above |

<a id="gc-410-250"></a>
<a id="gc-410-shared-formatting"></a>
## Locale and formatting

Data retains its typed value; locale and format affect presentation and parsing. workdate supplies date-editing context. See [Typed controls](105-components.md#gc-105-040).

Applies to: [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox), [dateCalendar](#gc-410-datecalendar).

| Parameter | Type | Default | Binding | Constraints | Applies to |
| --- | --- | --- | --- | --- | --- |
| `locale` | T or None | — | read | — | All listed above |
| `format` | T or None | — | read | — | [numberTextBox](#gc-410-numbertextbox), [dateTextBox](#gc-410-datetextbox), [timeTextBox](#gc-410-timetextbox) |
| `workdate` | T or None | — | read | — | [dateTextBox](#gc-410-datetextbox), [dateCalendar](#gc-410-datecalendar) |

<a id="gc-410-300"></a>
## Text fields


<a id="gc-410-015"></a>
<a id="gc-410-textbox"></a>
### `textbox`

Single-line text with label, validation and optional live updates.

Collection: **inputs**. Browser element: `gramlot-textbox`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-textbox).


**Data contract.** A nullable two-way string. Null displays as empty, while clearing an edited field writes an empty string. Use `variant='search'` for a search field with a magnifier and a clear button.


**Interaction and events.** Change commits the string. With `live=True`, input commits outside IME composition. There is no component-specific change callback.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** Single-line plain text. Outside an editing session, rejected validation can leave a visible draft while Data retains its previous value. In a shared editing session, parseable edits can update Data while validation records errors and blocks acceptance.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `variant` | T or None | None | read | enum=['search'] |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-035"></a>
<a id="gc-410-passwordbox"></a>
### `passwordbox`

Masked text entry; masking does not encrypt or persist the value.

Collection: **inputs**. Browser element: `gramlot-passwordbox`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-passwordbox).


**Data contract.** A nullable two-way string. The native password control masks its display while the binding carries the entered string.


**Interaction and events.** Change commits the string. With `live=True`, input commits outside IME composition. There is no component-specific change callback. With `reveal=True`, an icon button at the end of the field shows the text in clear and hides it again. The button changes only the input type: the value and the binding do not change. It has the accessible name "Show password" or "Hide password", carries `aria-pressed` and is reachable with Tab.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** The component supplies visual masking. Credential handling and storage remain application responsibilities. The revealed text starts hidden, and a new value from Data or a rebuild hides it again.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `reveal` | B | False | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-030"></a>
<a id="gc-410-textboxarea"></a>
### `textBoxArea`

Multiline plain text with the same field and validation contract.

Collection: **inputs**. Browser element: `gramlot-text-box-area`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-textboxarea).


**Data contract.** A nullable two-way string can include line breaks. Reactive row and column counts change the presentation of the same Data.


**Interaction and events.** Change commits the string. With `live=True`, input commits outside IME composition. There is no component-specific change callback.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** The textarea handles plain text. Changing the row count preserves the existing control and caret.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `rows` | L | 4 | read | target="control" |
| `cols` | L | 24 | read | target="control" |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-305"></a>
## Choices and selectors


<a id="gc-410-020"></a>
<a id="gc-410-checkbox"></a>
### `checkbox`

Boolean value, displayed as a checkbox or a switch.

Collection: **inputs**. Browser element: `gramlot-checkbox`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-checkbox).


**Data contract.** A two-way Boolean is shared by checkbox and switch modes. The option caption and switch color affect presentation.


**Interaction and events.** Changing the checked state commits a Boolean. There is no component-specific toggle callback.


**Composition.** A field leaf. Use `label` for the inline option caption and `lbl` for the shared field label.


**Limits and lifecycle.** Only `checkbox` and `switch` are valid modes. Readonly prevents activation while external Data can still update the check.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `mode` | T | 'checkbox' | read | enum=['checkbox', 'switch'] |
| `switch_color` | T or None | None | read | — |
| `label` | T | '' | — | qualification="intl_str"; target="optionCaption" |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-040"></a>
<a id="gc-410-radiobutton"></a>
### `radioButton`

One Boolean radio option; the Source-scoped group keeps its members mutually exclusive.

Collection: **inputs**. Browser element: `gramlot-radio-button`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-radiobutton).


**Data contract.** Each member owns a two-way Boolean path. Selecting a member of a Source-scoped group clears the other members' Boolean values.


**Interaction and events.** Native activation and group keyboard navigation select a member. Writes go through the member bindings. There is no component-specific group callback.


**Composition.** A field leaf. Declare group members as separate Source nodes with their own labels and bindings.


**Limits and lifecycle.** Use `disabled` to lock interaction. Removing a member releases its group membership.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `label` | T | '' | — | qualification="intl_str"; target="optionCaption" |
| `group` | T or None | — | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-025"></a>
<a id="gc-410-radiobuttontext"></a>
### `radioButtonText`

A group of local radio choices storing one option code.

Collection: **inputs**. Browser element: `gramlot-radio-button-text`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-radiobuttontext).


**Data contract.** A nullable string stores the selected code from the `code:Caption` pairs in `values`.


**Interaction and events.** A native radio change commits the code. There is no component-specific selection callback.


**Composition.** The field generates options from `values` and arranges them in `cols` columns. It takes no Source option children.


**Limits and lifecycle.** The column count must be positive. Readonly and disabled lock the options. Caption updates can retain the selected code.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `values` | T | — | read | — |
| `cols` | L | 1 | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-100"></a>
<a id="gc-410-checkboxtext"></a>
### `checkBoxText`

Multiple choices from text, a Bag, a remote list or the shared checkbox tree.

Collection: **inputs**. Browser element: `gramlot-check-box-text`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-checkboxtext).


**Data contract.** A nullable string stores comma-separated codes, or null for no selection. Editing preserves the order of retained codes and appends newly selected ones.


**Interaction and events.** A native check change commits the code list. Arrows, Home and End move focus among options. There is no component-specific selection callback.


**Composition.** The field generates options from text or Bag `values`, or a complete `table`/`select_method` result. `popup=True` puts the same choices behind a caption button; `cols` arranges them. It takes no Source option children.


**Limits and lifecycle.** The column count must be positive. Readonly and disabled lock the options. An edit preserves stored codes that have no current visible option.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `values` | T / X | '' | read | — |
| `cols` | L | 1 | read | — |
| `popup` | B | False | read | — |
| `hierarchical` | B | False | read | — |
| `eagerCheck` | B | False | read | — |
| `checkChildren` | B | True | read | — |
| `identifier` | T | — | read | — |
| `labelAttribute` | T | — | read | — |
| `table` | T | — | read | — |
| `select_method` | T | — | read | — |
| `caption_field` | T | — | read | — |
| `order_by` | T | — | read | — |
| `condition` | T | — | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-045"></a>
<a id="gc-410-colorpicker"></a>
### `colorpicker`

Browser color input, with a bound color value.

Collection: **inputs**. Browser element: `gramlot-colorpicker`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-colorpicker).


**Data contract.** A two-way color string projects to a native color input, with `#000000` as the component default.


**Interaction and events.** The native chooser commits on change, or on input with `live=True`. There is no component-specific color callback.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** The browser supplies the chooser and its accepted color representation. Use `disabled` to lock it.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-075"></a>
<a id="gc-410-filteringselect"></a>
### `filteringSelect`

Search a closed set of local choices; Data stores the selected code.

Collection: **inputs**. Browser element: `gramlot-filtering-select`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-filteringselect).


**Data contract.** A nullable string code resolves to a caption in local `values`. Search matches captions case-insensitively and identity lookup compares codes. Use `variant='search'` for a search field with suggestions. Clearing it writes null.


**Interaction and events.** Mouse or keyboard choice commits the code. Clearing commits null and Escape cancels the draft. There is no component-specific selection callback.


**Composition.** The control builds its own popup. Declare choices through the provider, with no Source option children.


**Limits and lifecycle.** An unmatched caption remains a draft even in live mode. Codes must be nonempty and unique. `separator` changes the delimiter between declared options.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `filter` | T | — | — | — |
| `maxResults` | L or None | — | read | — |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `values` | T | '' | read | — |
| `separator` | T | ',' | read | — |
| `variant` | T or None | None | read | enum=['search'] |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-080"></a>
<a id="gc-410-callbackselect"></a>
### `callbackSelect`

Choices supplied by a page callback.

Collection: **inputs**. Browser element: `gramlot-callback-select`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-callbackselect).


**Data contract.** A nullable string code. The named browser Logic provider returns `{rows, identifier, caption}` with unique nonempty string codes and string captions.


**Interaction and events.** The provider receives `_querystring` or `_id` and can return a Promise. Mouse or keyboard choice commits the code. There is no component-specific selection notification.


**Composition.** The control builds its own popup. Declare choices through the provider, with no Source option children.


**Limits and lifecycle.** The provider owns filtering. The editor discards obsolete results on superseding edits and release and reports lookup failures in its choice error state.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `filter` | T | — | — | — |
| `maxResults` | L or None | — | read | — |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `callback` | T | — | — | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-085"></a>
<a id="gc-410-combobox"></a>
### `comboBox`

Suggestions with free text allowed.

Collection: **inputs**. Browser element: `gramlot-combo-box`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-combobox).


**Data contract.** A nullable string stores the entered text or selected caption. Supply `values` (which may be empty) or a `store` Bag whose node values are unique string codes and whose `caption` attributes are strings.


**Interaction and events.** Mouse or keyboard choice commits the caption. Free text also commits through the editor, including live input outside composition. There is no component-specific selection callback.


**Composition.** The control builds its own popup. Declare choices through the provider, with no Source option children.


**Limits and lifecycle.** The bound value distinguishes null from an edited empty string. Malformed or duplicate Bag choices are rejected.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `filter` | T | — | — | — |
| `maxResults` | L or None | — | read | — |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `values` | T | '' | read | — |
| `separator` | T | ',' | read | — |
| `store` | X or None | None | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-705"></a>
<a id="gc-410-remoteselect"></a>
### `remoteSelect`

Search an application RPC and store the chosen key without a database.

Collection: **inputs**. Browser element: `gramlot-remote-select`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-remoteselect).


**Data contract.** A nullable safe integer or nonempty string key. The endpoint returns `{rows, identifier, caption}`. The latter two name the row fields for the unique key and text caption. Preserve key types. Return an empty array for no matches.


**Interaction and events.** The required `select_method` receives `select_qs` or `select_id`, plus `limit` and `ignoreCase`. Optional column and ordering arguments follow `dbSelect`. Choosing commits the key and clearing writes null.


**Composition.** Use `template` for sanitized HTML with text placeholders such as `<b>{name}</b><br>{region}`. It takes precedence over `auxColumns`. Both search and key lookup request these fields through `hiddenColumns`. Return every field, including nulls. `templateNull` replaces null with literal text and defaults to empty text.


**Limits and lifecycle.** An exact caption alone does not commit. The provider owns filtering and identity resolution.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `filter` | T | — | — | — |
| `maxResults` | L or None | — | read | — |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `select_method` | T | — | read | — |
| `enrich_method` | T | — | read | — |
| `template` | T | — | read | — |
| `templateNull` | T | '' | read | — |
| `columns` | T | — | read | — |
| `auxColumns` | T | — | read | — |
| `hiddenColumns` | T | — | read | — |
| `order_by` | T | — | read | — |
| `limit` | L | 10 | read | — |
| `ignoreCase` | B | True | read | — |
| `searchDelay` | L | 200 | read | — |
| `hasDownArrow` | B | True | read | — |
| `emptyLabel` | T | 'Clear selection' | read | qualification="intl_str" |
| `selectedCaption` | T | — | — | — |
| `selectedRecord` | T | — | — | — |
| `selectedCb` | T | — | — | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-090"></a>
<a id="gc-410-dbselect"></a>
### `dbSelect`

Remote choices through an application method or the configured Asqueel integration; the component itself supplies no database adapter.

Collection: **inputs**. Browser element: `gramlot-db-select`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-dbselect).


**Data contract.** A nullable string or safe integer key identifies the selection. The endpoint returns `{rows, identifier, caption}`. Caption, record and requested `selected_*` projections are separate from the key.


**Interaction and events.** The page's remote service uses `select_method` for searches and identity lookup. Accepted selection writes the outputs and calls optional named Logic `selectedCb` with `{value, record}`. Identity resolution can refresh outputs without notifying that callback.


**Composition.** A field leaf with an internal popup. Its optional sanitized row template supports record placeholders in text.


**Limits and lifecycle.** Unmatched drafts cannot write a key. `autoSelect` checks for a sole candidate with a two-row request. Selections using `validate_notnull` have a condition-change check. Database behavior and required response fields belong to the provider.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `filter` | T | — | — | — |
| `maxResults` | L or None | — | read | — |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `table` | T | — | read | — |
| `caption_field` | T | — | read | — |
| `condition` | T | — | read | — |
| `weakCondition` | B / T | False | read | — |
| `select_method` | T | 'dbSelect' | read | — |
| `columns` | T | — | read | — |
| `hiddenColumns` | T | — | read | — |
| `auxColumns` | T | — | read | — |
| `template` | T | — | read | — |
| `templateNull` | T | '' | read | — |
| `order_by` | T | — | read | — |
| `limit` | L | 10 | read | — |
| `searchDelay` | L | 200 | read | — |
| `ignoreCase` | B | True | read | — |
| `hasDownArrow` | B | True | read | — |
| `emptyLabel` | T | 'Clear selection' | read | qualification="intl_str" |
| `selectedCaption` | T | — | — | — |
| `selectedRecord` | T | — | — | — |
| `selectedCb` | T | — | — | — |
| `autoSelect` | B | False | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-095"></a>
<a id="gc-410-dbcombobox"></a>
### `dbComboBox`

Remote suggestions with free text; the application owns authorization and persistence.

Collection: **inputs**. Browser element: `gramlot-db-combo-box`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-dbcombobox).


**Data contract.** A nullable string stores a selected caption or free text. Selection can populate caption, record and field projections. Free-text or clear commits remove the previous selection outputs.


**Interaction and events.** The remote service supplies suggestions. Choosing a row or committing free text goes through validation. Optional named Logic `selectedCb` receives the accepted value and a record or null.


**Composition.** A field leaf with an internal suggestion popup and optional sanitized row template.


**Limits and lifecycle.** The editor waits for a complete edit even with `live=True`. Condition changes preserve free text and do not auto-select a sole candidate. The provider runs in the configured host.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `filter` | T | — | — | — |
| `maxResults` | L or None | — | read | — |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `table` | T | — | read | — |
| `caption_field` | T | — | read | — |
| `condition` | T | — | read | — |
| `weakCondition` | B / T | False | read | — |
| `select_method` | T | 'dbSelect' | read | — |
| `columns` | T | — | read | — |
| `hiddenColumns` | T | — | read | — |
| `auxColumns` | T | — | read | — |
| `template` | T | — | read | — |
| `templateNull` | T | '' | read | — |
| `order_by` | T | — | read | — |
| `limit` | L | 10 | read | — |
| `searchDelay` | L | 200 | read | — |
| `ignoreCase` | B | True | read | — |
| `hasDownArrow` | B | True | read | — |
| `emptyLabel` | T | 'Clear selection' | read | qualification="intl_str" |
| `selectedCaption` | T | — | — | — |
| `selectedRecord` | T | — | — | — |
| `selectedCb` | T | — | — | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-310"></a>
## Numbers, dates and time


<a id="gc-410-060"></a>
<a id="gc-410-numbertextbox"></a>
### `numberTextBox`

Locale-aware numeric editing; Data keeps the declared numeric type.

Collection: **inputs**. Browser element: `gramlot-number-text-box`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-numbertextbox).


**Data contract.** A nullable typed number. Use the default finite real entry, `dtype='L'` for safe integers or `dtype='N'` for exact Decimal entry. Empty input commits null.


**Interaction and events.** Enter, change and blur attempt a commit. Live editing commits parseable input. Escape restores the accepted value. There is no component-specific change callback.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** Entry accepts the locale decimal symbol. It accepts the locale grouping separator only between complete digit groups: in it-IT, 5.000 is 5000 and 1.5 is rejected. It rejects incomplete numbers and input outside configured bounds. Exact editing requires a Decimal backend and also follows an existing Decimal value. With `spinner=True`, arrows and ↑/↓ apply a positive `step` (default 1) to the current draft. See [typed editors](105-components.md#gc-105-045). A rejected parse leaves the last typed Data value in place.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation), [Locale and formatting](#gc-410-shared-formatting).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `dtype` | T | 'R' | — | — |
| `min` | R or None | — | read | — |
| `max` | R or None | — | read | — |
| `spinner` | B | False | — | — |
| `step` | R | 1 | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-050"></a>
<a id="gc-410-horizontalslider"></a>
### `horizontalSlider`

A bounded numeric range displayed horizontally.

Collection: **inputs**. Browser element: `gramlot-horizontal-slider`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


Use `thin=True` for a two-pixel track and `showValue=True` to display the current number at the thumb during dragging or keyboard adjustments. Both options accept read bindings and default to false. The label follows the native input value even when `live=False` commits Data on release. A horizontal slider places it above the thumb and a vertical slider beside it. Choose a step such as 0.25 when the user needs to stop at 3.75.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-horizontalslider).


**Data contract.** A two-way real number uses the native range grid defined by reactive `min`, `max` and `step`.


**Interaction and events.** Native range interaction commits on change, or on input with `live=True`. There is no component-specific slider callback.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** A finite incoming value that the range clamps or snaps can write a correction through a plain reactive value binding. Shared controls need compatible ranges. Use `disabled` to lock it.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `thin` | B | False | read | — |
| `showValue` | B | False | read | — |
| `min` | R | 0 | read | target="control" |
| `max` | R | 100 | read | target="control" |
| `step` | R | 1 | read | target="control" |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-055"></a>
<a id="gc-410-verticalslider"></a>
### `verticalSlider`

A bounded numeric range displayed vertically.

Collection: **inputs**. Browser element: `gramlot-vertical-slider`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


Use `thin=True` for a two-pixel track and `showValue=True` to display the current number at the thumb during dragging or keyboard adjustments. Both options accept read bindings and default to false. The label follows the native input value even when `live=False` commits Data on release. A horizontal slider places it above the thumb and a vertical slider beside it. Choose a step such as 0.25 when the user needs to stop at 3.75.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-verticalslider).


**Data contract.** A two-way real number uses the same range grid as the horizontal slider.


**Interaction and events.** Native range interaction commits on change, or on input with `live=True`. There is no component-specific slider callback.


**Composition.** A field leaf with an internal range that exposes a vertical accessibility orientation.


**Limits and lifecycle.** Browser range rules can clamp or snap incoming finite Data and write the correction through a plain reactive value binding. Use `disabled` to lock it.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `thin` | B | False | read | — |
| `showValue` | B | False | read | — |
| `min` | R | 0 | read | target="control" |
| `max` | R | 100 | read | target="control" |
| `step` | R | 1 | read | target="control" |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-700"></a>
<a id="gc-410-slider2d"></a>
### `slider2d`

Adjust a pair of numbers on a plane or play a spring-return joystick.

Collection: **inputs**. Browser element: `gramlot-slider2d`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


Bind `point` to a Bag with numeric `x` and `y`. Right and up are positive.
Drag to change both values together. Arrow keys move by one step. Home,
a double click or a double tap centers the point. Both axes share the range.

Set `min=-30`, `max=30`, `step=0.1` and `curve="quadratic"` for a position.
Use `variant="joystick"`, `returnSpeed=8` and `returnEasing="ease-out"` for a joystick.

The default response is linear. With a quadratic response, moving halfway
from zero to the right edge gives 7.5 in the position range. The point stays
where you release it. In joystick mode, release starts a return to zero.
Distance divided by `returnSpeed` (units per second) sets the duration.
`returnEasing` is a CSS easing function. The bound point updates throughout
the return, which a new gesture can interrupt.


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-slider2d).


**Data contract.** Bind point to one Bag with numeric x and y. Both coordinates update together.


**Interaction and events.** Drag or use arrow keys. Home centers the point. A joystick returns on release.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** Choose bounds around zero and a positive step and returnSpeed. The response curve and return easing are independent.

Shared contracts: [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `curve` | T | 'linear' | read | enum=['linear', 'quadratic'] |
| `point` | X or None | None | twoWay | — |
| `min` | R | -4 | read | — |
| `max` | R | 4 | read | — |
| `step` | R | 1 | read | — |
| `returnSpeed` | R | 8 | read | — |
| `returnEasing` | T | 'ease-out' | read | — |
| `variant` | T or None | None | read | enum=['joystick'] |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-645"></a>
<a id="gc-410-knob"></a>
### `knob`

Edit a bounded number by rotating a dial through a 270-degree arc.

Collection: **inputs**. Browser element: `gramlot-knob`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-knob).


**Data contract.** Bind a real value to the same min, max and step as a slider. The optional showValue displays the localized number in the dial. The font becomes smaller when the number has more characters, so the number stays inside the indicator. A page can style the number with the CSS part value: gramlot-knob::part(value).


**Interaction and events.** Click or drag along the arc. Arrow keys adjust one step. The default commits on release and live=True updates Data during the drag.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** Use compatible bounds when sharing a value with a second control.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `min` | R | 0 | read | target="control" |
| `max` | R | 100 | read | target="control" |
| `step` | R | 1 | read | target="control" |
| `showValue` | B | False | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-650"></a>
<a id="gc-410-starrating"></a>
### `starRating`

Choose a whole-number rating by clicking or dragging across a configurable row of stars.

Collection: **inputs**. Browser element: `gramlot-star-rating`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-starrating).


**Data contract.** Bind an integer from zero to max (default 5). Each filled star represents one point. Zero clears all stars.


**Interaction and events.** Click a star or drag across the row. Arrow keys adjust by one. Home clears the rating. The default commits on release and live=True updates Data during the drag.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** Set max to a positive integer or bind it to Data. Reducing max clamps the bound vote to the new scale.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `max` | L | 5 | read | target="control" |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-065"></a>
<a id="gc-410-datetextbox"></a>
### `dateTextBox`

Civil date editing with an optional calendar popup.

Collection: **inputs**. Browser element: `gramlot-date-text-box`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-datetextbox).


**Data contract.** A nullable civil date (`D`). Formatting and text drafts are separate from Data. Relative entry uses `workdate` or local today as its reference.


**Interaction and events.** Enter, change and blur attempt a commit. Live mode commits parseable input, and selecting a calendar day commits the typed date directly. Escape cancels the draft. There is no component-specific date callback.


**Composition.** A field leaf with an internal trigger and popup unless `calendar=False`.


**Limits and lifecycle.** The parser requires a single date unless period_to declares a relative Data output path. An accepted period writes its start to value and its end to period_to; ordinary dates leave that output unchanged. Empty input commits null, while an invalid expression preserves both typed values. Without `format`, the field shows the locale short date with a four-digit year (01/06/2025 in it-IT). Disabling the calendar or releasing the editor closes its popup.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation), [Locale and formatting](#gc-410-shared-formatting).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |
| `period_to` | T or None | — | — | — |
| `calendar` | B | True | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-105"></a>
<a id="gc-410-datecalendar"></a>
### `dateCalendar`

An inline civil-date calendar.

Collection: **inputs**. Browser element: `gramlot-date-calendar`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-datecalendar).


**Data contract.** A two-way nullable civil date (`D`). `workdate` can supply the reference day for the calendar view.


**Interaction and events.** Month and keyboard navigation move the view or focus without a Data write. Selecting a day or using Clear commits a date or null. There is no component-specific day callback.


**Composition.** An inline field leaf with internal navigation, day grid and clear control.


**Limits and lifecycle.** Readonly and disabled lock interaction. The control checks for civil dates and locks its view when released.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Validation](#gc-410-shared-validation), [Locale and formatting](#gc-410-shared-formatting).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-070"></a>
<a id="gc-410-timetextbox"></a>
### `timeTextBox`

Civil time editing with locale-aware text parsing.

Collection: **inputs**. Browser element: `gramlot-time-text-box`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-timetextbox).


**Data contract.** A nullable civil time (`H`) uses the TYTX time epoch and preserves seconds and milliseconds without a timezone conversion. Clearing commits null.


**Interaction and events.** Enter, change and blur attempt a commit. Live editing commits parseable input. Escape restores the accepted value. There is no component-specific change callback.


**Composition.** The component renders its own control and optional field label. It takes no Source children.


**Limits and lifecycle.** Entry uses a 24-hour clock with minutes, optional seconds and optional fractional seconds. Display formats leave the entry grammar unchanged.

Shared contracts: [Values and bindings](#gc-410-shared-value), [Disabled, readonly and live updates](#gc-410-shared-state), [Labels and field presentation](#gc-410-shared-labels), [Placeholders](#gc-410-shared-placeholder), [Validation](#gc-410-shared-validation), [Locale and formatting](#gc-410-shared-formatting).

| Specific parameter | Type | Default | Binding | Constraints |
| --- | --- | --- | --- | --- |
| `lbl_value` | T or None | — | twoWay | — |
| `lbl_values` | T or None | — | read | — |

Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.

<a id="gc-410-320"></a>
## Forms and containers


<a id="gc-410-355"></a>
<a id="gc-410-editingstatus"></a>
### `editingStatus`

The status light opens the current report. Green indicates no outstanding
edits, amber indicates changes, red indicates validation errors and blue
indicates pending input or validation. A linked form also distinguishes
read-only and empty records. The light has an accessible status label.
Standalone reports retain separate error and change counters. In a
`linkedForm` toolbar, the `semaphore` slot shows only the light. Select
the red light to list invalid fields and their messages, then select an
entry to focus its field. The amber light lists outstanding changes.
The linked form uses standard named icons with accessible titles. Allow
SettingsPane to control icon size, weight and padding. Use the dialog's
close button to leave the form.

<a id="gc-105-080"></a>
## 080 · Touch interaction

Block ID: **GC-105-080**.

With Base loaded, a primary coarse pointer automatically activates touch sizing.
Applications can explicitly choose through the existing DOM proxy:

```javascript
gramlot.dom.setTouchMode('on');   // touch targets, independent of theme
gramlot.dom.setTouchMode('off');  // ordinary theme density
gramlot.dom.setTouchMode('auto'); // browser pointer detection again
```

This changes presentation only. Source, Data, input instances and rejected drafts
are retained. Text editors have a minimum height of 44 CSS pixels and 16px text;
labelbox labels use 14px, and checkbox/radio option labels, calendar buttons and
choice rows gain touch targets. Palette, light/dark mode, validation, keyboard
editing and Data binding retain their meaning. Validation messages remain
available on focus, so reading them does not require hover.

The gallery settings offer **Touch mode** (Automatic, On, Off) for the examples.
This is a layout preview, not emulation of a real phone keyboard, gestures or
operating system. Check final applications on devices.


Popup triggers appear inside the field on the right: dateTextBox reserves text
padding for its calendar icon, as the choice editors do for their dropdown icon.
The icon remains a keyboard-accessible button; touch mode enlarges its target
inside the field. With calendar=False, both the icon and its reserved space are
absent. Readonly/disabled behavior and Alt+ArrowDown/Escape are unchanged.


<a id="gc-105-085"></a>
## 085 · Formlet, groupBox and switch

Activate both the `inputs` and `layout` collections for a page using fields in
containers. Their JS modules are `@gramlot/gramlot/components/inputs` and
`@gramlot/gramlot/components/layout`; their portable Builder grammars ship as
`gramlot/collections/inputs.json` and `layout.json`. The gallery selects both.
The same case-insensitive authoring names work in Python and JavaScript.

```python
group = pane.groupBox(lbl="Customer", datapath="customer", copy=True)
fields = group.formlet(
    col_min_width="18rem", lbl_position="L", gap="8px 16px",
)
fields.textbox(value="^.name", lbl="Name")
fields.dateTextBox(value="^.date", lbl="Date")
fields.checkbox(value="^.enabled", lbl="Active", mode="switch")
fields.textBoxArea(value="^.notes", lbl="Notes", lbl_position="TL")
```

**formlet** is a slotted CSS grid, not a form state or persistence service.
`columns` accepts a positive integer (default 1) or a CSS track list.
`col_min_width` selects an auto-fitting grid instead, shrinking to one column
without overflowing a narrow container. Choose this mode for responsive forms.
`gap`, width and other container styles retain normal Gramlot CSS semantics.

`lbl_*` and `box_*` on formlet are shared presentation defaults for descendant
input components; a nested formlet can override them. Defaults resolve their
pointers in the declaring formlet's Data context. Explicit attributes on each
field win, including a field pointer resolving to null to clear an inherited style. No
attributes are written into the descendant Source. The existing labelbox owns
the field presentation: no second wrapper is created. For `lbl_position="L"`,
formlet automatically measures the widest label in each rendered column and
aligns the controls, with right-aligned labels and the theme gap plus 2px label
padding. Each column and nested formlet sizes independently. Label, font and
responsive column changes recalculate the layout, including shrinking after a
label is shortened or removed. Directly slotted labelled components participate;
ordinary wrappers are separate content, so place related fields directly in a
formlet. `lbl_width` is an optional explicit override on the formlet or field,
not a required size or a default constant. Changing columns or defaults keeps controls, focus and uncommitted
text when the bound Data value has not changed.

**groupBox** supplies an accessible group title and slotted children.
`lbl_variant="bar"` is the default; `"underline"` uses a lighter heading.
The group's labelbox styles address its own title and body, independently of
formlet defaults for fields. A group is not a database record or save service.

With `copy=True`, the header shows a copy icon and a format-menu arrow. Clicking
the icon copies TYTX text; the menu offers TYTX or JSON. Copy reads the current
Bag at the group's explicit `datapath`, including nested values, rather than
rendered DOM or editor drafts. TYTX uses Bag serialization, preserving its
supported types and node attributes. JSON exports the recursive values-only
object: it drops node attributes, can lose type distinctions, and reports values
that the standard JSON serializer cannot encode. It is not a typed round trip.
The action requires browser clipboard permission and a context where clipboard
writing is available. Failure is shown on the copy action and announced as a
status; it never changes Data. Copy is off by default. No paste or drag/drop is
introduced.

**checkbox** accepts `mode="checkbox"` (default) or `mode="switch"`, also
reactively. Switch keeps the same boolean binding and labelbox, with a native
checkbox input exposed as `role="switch"`. Space or a caption click toggles it;
readonly and disabled lock it. Theme tokens `--gramlot-switch-on`,
`--gramlot-switch-off` and `--gramlot-switch-thumb` can customize its palette.
Touch mode increases the clickable option area without changing its Data value.

Use `switch_color="purple"` to override only the active switch track, or
`switch_color="^preferences.switch_color"` for a reactive color. Omission or
`None` restores the theme; the off state remains theme-controlled. The ordinary
`color` attribute still styles text.

```python
fields.checkbox(value="^enabled", mode="switch", switch_color="purple", lbl="Active")
```

The inspector presents literal `mode` values as a dropdown populated from the
component's parameter `enum` metadata. The same mechanism covers `lbl_position`
and `groupBox.lbl_variant`. A bound attribute such as `mode="^presentation"`
remains a text editor so that inspecting it does not replace the pointer with a
literal. Enumerations are exported with the component's portable JSON metadata.


<a id="gc-105-090"></a>
## 090 · Editing, layout and theme guarantees

Presentation changes preserve an uncommitted component draft when its Data value
has not changed, including textbox, textBoxArea and passwordbox. A different Data
value still replaces the draft; IME composition defers that projection until the
composition ends. This policy applies to direct label/style bindings as well as
formlet defaults. Validation still keeps rejected text and the last valid Data.

Both radioButtonText and checkBoxText support reactive readonly. Their choices
remain visible but cannot be changed while locked. Local groups and selectors
share the same code:caption parser: an empty whole values string means no options;
empty codes, empty entries between commas and duplicate codes are errors. A colon
inside a caption is ordinary caption text after the first code separator.

Formlet defaults resolve in their declaring Source scope. Updating only columns
does not reproject fields. Changes to inherited defaults affect only consumers
without an explicit override; nested formlets can override defaults for their
branch. An inherited page/theme --gramlot-formlet-gap is honored, while an explicit
formlet gap wins.

Theme geometry is configurable without patching component code:

```css
:root {
    --gramlot-formlet-gap: 8px 16px;
    --gramlot-switch-width: 2.5em;
    --gramlot-switch-height: 1.4em;
    --gramlot-switch-inset: 2px;
    --gramlot-group-padding: .65em;
    --gramlot-group-header-padding: .35em .65em;
    --gramlot-group-action-padding: .2em .4em;
    --gramlot-group-action-size: 24px;
    --gramlot-choice-max-height: 12rem;
    --gramlot-popup-padding: 4px;
    --gramlot-slider-height: 10rem; /* vertical slider */
    --gramlot-slider-width: 1.5rem;
}
```

The switch thumb derives its size and checked position from the track dimensions.
Popup geometry respects available viewport space and the component's CSS size
limits. Choice lists, error messages and the copy menu close on viewport changes;
the date popup repositions while open. A successful copy clears earlier failure
feedback. Clipboard permissions remain controlled by the browser.

Choice lists keep three row states apart. The keyboard target uses
`--gramlot-selected` and a 1px inset line in `--gramlot-focus-ring`. The row
under the pointer uses
`--gramlot-choice-hover-background`, with `--gramlot-surface-subtle` as the
default. Rows have no stripe by default; set
`--gramlot-choice-alternate-background` to give even rows a background.


<a id="gc-105-095"></a>
## 095 · Command buttons, LED toggle and dropdown

Pass a caption as the first argument of `button`, `toggleButton` or
`dropDownButton`, for example `pane.button("Save")`. The grammar qualifies
that text as `intl_str` even when the button gains children. The builder
preserves the original value or binding. Do not pass `_text` as a keyword.
The first argument of `menuline` is a command identifier or separator.

These components are built in: no additional collection declaration is needed. Python and JavaScript use the same case-insensitive names.

Use `variant` on `button`, `toggleButton` and `dropDownButton` for emphasis.
Omit it or use `standard` for an ordinary action, `primary` for the main action,
`secondary` for a supporting action and `quiet` for a discreet action.
The presentation can follow Data, for example `pane.button("Apply", variant="^.emphasis")`
or `pane.button("Apply", {variant: "^.emphasis"})` in JavaScript. The same
control keeps its focus and command binding when emphasis changes.

```python
pane.button("Save", variant="primary", icon="confirm", action="this.SET('saved', true)", ask="Save now?")
pane.toggleButton("Enabled", value="^enabled", disabled="^locked")

dropdown = pane.dropDownButton("Export", id="export", persist=True,
                              action="this.SET('exportKind', 'default')")
menu = dropdown.menu()
menu.menuline("CSV", code="csv", action="this.SET('exportKind', 'csv')")
menu.menuline("PDF", code="pdf", action="this.SET('exportKind', 'pdf')")
menu.menuline("-")
menu.menuline("Unavailable", code="later", disabled=True)
```

`button` renders `gramlot-button` with an internal native button. It retains the single command mechanism: action, one nested dataController/dataRpc, or fire/fire_*. Existing ask, references, modifiers, counters and inherited _delay use the same engine. `icon` is an optional registered name or image asset URL, including SVG. Theme tokens and touch sizing also apply inside the component. Its caption can contain Source children.

`toggleButton` adds a boolean value binding and a visible LED. Its internal button exposes aria-pressed. Clicking, Enter or Space updates Data before running the optional action. An action confirmation does not undo that state change. Readonly and disabled prevent user toggling; external Data changes still update the LED. No implicit exclusive group is introduced.

`dropDownButton` has separate main and arrow surfaces. Main click executes the current command and never opens the menu. Normal menu selection executes only; Shift+selection executes and also installs the selected command and its caption as the default. The same Shift rule applies to keyboard activation. Arrow keys, Home/End, Escape and native popover light-dismiss manage the menu. On touch, ordinary selection executes; changing the default currently requires Shift.

`persist=True` requires an explicit stable id. Browser storage remembers only the unique menu-item code, scoped to this page URL and id. A saved code absent from the menu uses the authored default. Storage denial leaves the current in-memory selection functional. Each actionable menuline requires code; `menuline("-")` is a separator. This split-button example is local. Hierarchical menus and permanent toolbars use the shared menu/menuline system described in [Menus, toolbars, frames and windows](350-menus-toolbars-and-windows.md).

**Migration:** `html_button` remains a real HTML button, including type=submit/reset and explicit connect_on events. Use it for native form actions. Gramlot command components do not implicitly submit forms. Native CSS selectors targeting button no longer select the component host; theme tokens style its internal button.

The gallery lessons *Button commands*, *Toggle button with LED* and *Dropdown commands and persistence* demonstrate commands/ask/delay, shared toggle Data, and dropdown selection/persistence respectively.


<a id="gc-105-100"></a>
## 100 · Border regions, live splitters and drawers

These containers are in the `layout` collection. The same collection declaration activates `borderContainer` and `contentPane` in Python
and JavaScript. Give the container a bounded height, or place it in a bounded
parent region. Each direct visual child has one `region`: `top`, `bottom`, `left`,
`right` or `center`, with at most one child per region.

```python
border = pane.borderContainer(height="420px", design="headline")
left = border.contentPane(region="left", width="180px", splitter=True,
                          minSize=100, maxSize=320, drawer=True,
                          drawer_label="Filters", drawer_top="12px",
                          drawer_margin_top="0", drawer_width="44px",
                          drawer_height="24px")
left.textbox(value="^.filter", lbl="Filter", width="100%")
center = border.contentPane(region="center", padding="16px")
center.textBoxArea(value="^.notes", lbl="Notes", rows=4)
border.contentPane(region="bottom", height="100px", splitter=True,
                   drawer="close", drawer_label="Output").p("^.notes")
```

`design="headline"` gives top and bottom the whole width; `"sidebar"` gives left
and right the whole height. Design and ordinary regional attributes can use Data
pointers. A nested `borderContainer(region="center")` uses the same regional
contract as a contentPane. Width controls left/right; height controls top/bottom;
the center receives the remaining space. Numeric regional dimensions are finite,
nonnegative pixel values; the component adds the CSS unit. Normal CSS lengths
remain accepted for presentation.

Use a plain pointer to a number when both a slider and the splitter control the
same size:

```python
pane.horizontalSlider(value="^navigationWidth", default=150, min=90, max=240, live=True)
border = pane.borderContainer(height="420px")
border.contentPane(region="left", width="^navigationWidth", splitter=True,
                   minSize=90, maxSize=240)
border.contentPane(region="center")
```

Dragging writes the constrained number through that same binding on every effective
resize; keyboard resizing does the same. The slider and other Data consumers update
immediately. Source pointers and mounted content are retained. There is no need for
`:{}px`, a controller, or an additional regions Bag. Literal sizes, `=` pointers,
CSS string values and transformed pointers do not write Data; templates and expressions
have no inverse conversion. Regional numeric dimensions are distinct from the
separator's own thickness (`splitter_width` / `splitter_height`).

`splitter=True` enables continuous pointer/touch resizing and arrow-key resizing.
Home and End move the separator to its minimum and maximum permitted region size.
A `minSize` on the center region reserves that much space while a side is resized.
`minSize` and `maxSize` are numeric pixel drag limits. There is no `liveSplitters`
option: resizing is always live. `splitter_width` sets a vertical separator's
thickness, `splitter_height` a horizontal separator's thickness;
`splitter_background`, `splitter_style` and other ordinary styling attributes use
the shared style projection. Explicit individual styles override the style string.
The `splitter_*` namespace is a Gramlot addition, not a claimed legacy API.

`drawer=True` starts open; `drawer="close"` starts closed. Initial configuration and later Source/Data visibility changes are immediate.
Only activation of the drawer handle starts the open/close transition; native keyboard activation follows the same path. A drawer also works
with `splitter=False`: its handle toggles a fixed-size region. `drawer_label`
provides the handle's sanitized HTML label, including when bound to Data. Safe
markup is retained; scripts, event handlers, unsafe URLs, style elements and form
controls are removed using the same DOMPurify HTML policy as tree captions.
`drawer_top`, `drawer_left`, `drawer_width`,
`drawer_height`, margins, `drawer_style` and `drawer_class` customize it. Keep the
handle within the container's visible bounds. `drawer_onclick` is an activated
Source script with `evt` and `show` (the new visible state), and the region's Source
node as `this`. For example, `drawer_onclick="this.setRelativeData('.open', show);"`
explicitly reports the UI state to Data. Closing does not automatically rewrite
an application's data or its authored `drawer` attribute.

Optional `persist=True` requires a stable container `id` and remembers resized
pixel sizes in same-origin session cookies, as a presentation preference. It does
not persist business Data or drawer visibility. A changed authored width/height
supersedes the previous drag size during the mounted page's lifetime.

Layout and drawer changes operate on CSS tracks and visibility. They do not
remove, move or recreate content nodes: drafts (including invalid text), Data,
nested components and iframe browsing contexts stay intact. Resizing to a narrow
viewport uses the same content and touch targets; no automatic mobile drawer
policy is imposed. Themes can set `--gramlot-splitter-size`,
`--gramlot-splitter-background`, `--gramlot-splitter-hover`,
`--gramlot-drawer-color` and `--gramlot-drawer-background`.

Try the gallery lessons *Border regions and splitters* and *Nested borders and
layout designs*. Tab/stack selection is described in §110 below; framePane and
application-level region state orchestration are not provided.

The gallery lesson *Rounded borders and popups* binds the existing `rounded="^rounded"` style macro
on both outer and nested borders to one live slider. Numeric values are pixels;
zero removes rounding. The shared value changes both outlines without replacing
their DOM or Data. This is explicit binding, not implicit inheritance of a parent
radius. Ordinary pane backgrounds are clipped at their
container's rounded outline; internal region joints remain square. Drawer handles
are placed toward the interior and remain reachable when a region closes. Calendar,
choice and validation popovers use the native top layer, so the rounded ancestor
does not clip them; the browser viewport (including an example iframe) still
limits their placement. This uses the existing CSS/popover behavior, not an extra
rounded mode or a separate mobile tree.

Drawer handles follow the legacy attached-tab shape: corners on the protruding
edge are rounded, and the edge joined to the separator has no border. Unlabelled
handles are 4px thick and 28px long, with a tooltip (`drawer_title`, or the
automatic open/close description). Splitters default to a 1px line. Invisible
hit areas retain mouse/touch usability without enlarging the visible controls.
Text is opt-in: `drawer_label` gives a compact text tab. Themes can adjust
`--gramlot-drawer-font-size` and `--gramlot-drawer-padding`, while explicit
`drawer_*` dimensions and placement still override defaults. The reference is
GenroPy's `09_gnr_dialogs_forms.css` drawerHandle rules, not the browser's default
button appearance.

Choice editors and native selects use a neutral inset focus indicator instead
of an outer blue ring. Gramlot choice popups are inset by 2px on each side of
their field; themes can set `--gramlot-choice-popup-inset`. The operating-system
popup of an HTML `select` is not restyled by this setting. Gallery border
examples use filteringSelect for consistent choice popup rendering.

A drawer handle also drags its splitter when `splitter=True`. Pulling a closed
drawer towards the content reopens and sizes it, respecting minSize/maxSize;
opening this way invokes drawer_onclick once with show=true. A click (including
small pointer jitter) still toggles the drawer; releasing a drag does not toggle
it or invoke drawer_onclick. Regions with splitter=False retain ordinary click
activation.
On hover, grips gently grow towards the content using a transform, without
changing layout dimensions. Explicit labels grow more subtly. The transition
respects prefers-reduced-motion.


Drawer authoring requires no presentation class:

```python
# Small, always-visible caption; rotation follows the region.
border.contentPane(region="left", width="120px", drawer=True,
                   drawer_label="Filters", drawer_minimize=False)
# Icon and text appear together on hover/focus.
border.contentPane(region="top", height="48px", drawer=True,
                   drawer_icon="⌕", drawer_label="Search", drawer_minimize=True)
# A slim grip without an icon, initially closed.
border.contentPane(region="right", width="120px", drawer="close",
                   drawer_label="Details", drawer_minimize=True)
```

`drawer_minimize` is boolean, defaults to True and accepts Data bindings.
With False, captions are visible and sized to their text; left/right captions
rotate automatically, top/bottom remain horizontal. With True, the handle expands
and fades in its caption on hover or keyboard focus. On touch the caption remains visible in a compact, text-sized handle at rest.
Hover, keyboard focus and pointer press retain enlargement and zoom; release restores
the compact touch presentation. The hit area remains large without enlarging the
resting label. `drawer_icon` is an image resolved from a registered name or asset in the same flow
as the caption. Minimize hides both together; no square icon slot remains at rest.
`drawer_title` is its tooltip. Expanded side handles stay narrow and top/bottom
handles stay shallow; their content determines length along the separator.

Handles have a solid gray fill and no border, inset stroke or outline. Caption
color is white on dark fills and dark gray on pale fills; explicit color overrides
are supported. Multicolor emoji keep their own colors. Keyboard focus reveals
minimized captions. Layout, Source, Data and content identity do not change.

`drawer-reveal` and `drawer-rotated` are internal classes derived from these
parameters, not required authoring settings. Optional CSS variables on an ancestor
or in drawer_style customize the theme; explicit drawer dimensions still override.

| CSS variable (prefix `--gramlot-drawer-`) | Default / role |
| --- | --- |
| `thickness`, `length` | `4px`, `28px`: plain resting grip |
| `icon-size` | `1em`: glyph size, without a reserved square |
| `content-gap` | `4px`: space between icon and caption |
| `opacity`, `active-opacity` | `.45`, `1`: plain grip / active or readable caption |
| `hover-cross-scale`, `hover-length-scale` | `1.75`, `1.12`: unlabelled grip zoom |
| `label-hover-scale` | `1.04`: caption/icon zoom; `1` disables zoom only |
| `duration`, `easing` | `.16s`, `ease-out`: growth and fade |
| `font-size` | `11px`: compact caption and icon text |
| `padding` | `2px 8px` horizontal, `8px 2px` vertical |
| `hit-target` | `12px`: minimum mouse target; touch sizing takes precedence |
| `reveal-width`, `reveal-height` | Intrinsic icon/text size including padding; optional explicit limits override the measured defaults |
| `reveal` | `0` normally; `1` keeps minimized captions visible, as on touch |
| `background`, `color` | Gray fill; automatic caption contrast unless overridden |

Zoom and expansion are independent. Setting
`drawer_style="--gramlot-drawer-label-hover-scale:1;"` disables zoom but still lets
a minimized handle expand to reveal its text. Reduced-motion disables transitions.
The gallery lesson *Drawers: handles, content and retained Data* demonstrates
defaults and minimized captions without custom classes or CSS dimensions.


<a id="gc-105-105"></a>
## 105 · Border notifications

`closable_change` applies to drawers and `splitter_resize` reports completed resizing. These use the Source-local publish/subscribe service, not a DOM or global event bus.

| Topic suffix | Publishing Source | Payload |
| --- | --- | --- |
| closable_change | The drawer's region/pane | open (boolean), region (top/bottom/left/right) |
| splitter_resize | The borderContainer | region, size, previousSize (CSS pixel strings) |

Give the emitter a nodeId to subscribe by its stable qualified topic: filters_closable_change or workspace_splitter_resize. selfsubscribe on a controller addresses that controller, not its containing pane.

closable_change fires after the region's effective visibility and handle state have changed. It covers handle activation, reopening through dragging, and reactive drawer/hidden changes. Initial mounting, unchanged visibility and teardown emit nothing. drawer_onclick remains the separately authored interaction callback. The notifications themselves do not write application Data. Numeric regional bindings are updated by the splitter during resizing, before the completed-resize notification.

splitter_resize fires once after a pointer gesture ends (including cancellation/lost capture when the live size is retained), or after an effective arrow-key resize. Payload sizes are the measured before/after pixel extents; unchanged size emits nothing. It does not fire for every pointermove, an authored width/height change or window resize. Pointer capture and the drag cover are released before subscribers execute. Numeric dimension writeback happens during resizing through the declared width/height binding; it does not introduce a separate regions Bag.

```python
border = pane.borderContainer(nodeId="workspace", height="360px")
border.contentPane(nodeId="filters", region="left", width="160px",
                   splitter=True, drawer=True, drawer_label="Filters")
border.contentPane(region="center")
pane.dataController("this.SET('.filtersOpen', open)",
                    subscribe_filters_closable_change=True)
pane.dataController("this.SET('.lastRegion', region); this.SET('.lastSize', size)",
                    subscribe_workspace_splitter_resize=True)
```

Payload fields are normal controller arguments; _reason is the qualified topic and _subscription_kwargs is the original payload. The synchronous delivery and exception rules of publish apply. Subscribers should not unconditionally toggle the same region back, which would create an application feedback loop. Geometry, drafts and mounted content keep their existing lifecycle.

<a id="gc-105-110"></a>
## 110 · Stack and tab selection and closing

`stackContainer` and `tabContainer` share selection. Tab adds a scrollable, touch-aware tab strip (presentation and orientation: §115); stack creates no strip. A panel can be contentPane or a nested component/container. Selection changes only shadow viewport visibility; light DOM, Source, widget instances, invalid drafts and iframe contexts remain mounted in place.

Use `selectedPage="^.page"` with a child's unique `pageName`, or `selected="^.index"` with a zero-based index. Both may be bound and are updated together without duplicate notifications. A changed named request takes precedence if both inputs change in the same turn; otherwise the changed index is honored. Omitted selection starts at the first available panel. Unknown requests leave the current available selection unchanged. Parent-owned child metadata is pageName, title, closable (default false), onClose, hidden and disabled. Hidden/disabled panels cannot be chosen; an unavailable or removed current panel selects the next available child, otherwise the previous. Empty selection writes null to both bound selection attributes. `^` writes back; literal/`=` selection is read-only from the application's perspective. The component keeps its current user selection until a declared selection input changes.

For A → B, container-local publications use the existing nodeId prefix:

| Topic | Timing | Payload |
| --- | --- | --- |
| hiding | Before hiding A | {pageName, index} |
| showing | Before showing B | {pageName, index} |
| selected | After visibility and both selection bindings are updated, once for A | {page, index, selected: false, change: "A_hide"} |
| selected | After the same update, once for B | {page, index, selected: true, change: "B_show"} |

`page` is pageName when supplied, otherwise the numeric index; change uses that identity plus _show/_hide. Initial selection publishes only selected:true once, after Source construction so controller subscriptions exist. No publications for no-op selection, resize or ancestor drawer toggling. Source/Data projections are coalesced within the current turn before resolving selection. The same notifications follow clicks, keyboard and Data-driven requests. ArrowLeft/ArrowRight and Home/End select and focus tabs, scrolling only the strip as necessary; Delete requests closing of the focused closable tab.

`closable=True` offers a close button on a tab. The shared closing operation calls the panel's activated `onClose` code first, if supplied. It must return a synchronous boolean; false vetoes without notifications. It is not a DOM event handler, is allowed only on direct tab/stack panels, and never becomes a DOM attribute. As with other inline code, later unactivated Source replacement cannot execute it.

If allowed, the container publishes closing {pageName, index, wasSelected}, removes the panel Source node, resolves selection and its normal notifications, then publishes closed with the same pre-removal identity. Closing an inactive panel has no selection notifications. Application Data is not cleared; rejected local drafts disappear with the deleted widget. Direct application Source removal also resolves selection, but is not a close-button request and does not run onClose or emit closing/closed. Ordinary switching never deletes Source. `onClose` restores the useful Dojo veto; the inspected Genropy close-button patch bypassed it. closing/closed are explicit Gramlot additions. Legacy per-binding duplicate selected publications are intentionally not reproduced.

```python
tabs = pane.tabContainer(nodeId="editor", selectedPage="^.page",
                         default_selectedPage="customer", height="360px")
tabs.contentPane(pageName="customer", title="Customer").textbox(
    value="^.customer.name", lbl="Name")
tabs.contentPane(pageName="notes", title="Notes", closable=True,
                 onClose="return !this.GET('.notesDirty')").textBoxArea(
    value="^.customer.notes", lbl="Notes")
pane.dataController("if (selected) { this.SET('.lastVisited', page); }",
                    subscribe_editor_selected=True)
pane.dataController("this.SET('.lastClosed', pageName)",
                    subscribe_editor_closed=True)
```

Substitute stackContainer to retain the same selection and notification contract without tabs. Controllers receive named payload variables and the complete _subscription_kwargs object. Closing a `closable` panel removes it from the Source and keeps its Data. For region composition use [framePane](350-menus-toolbars-and-windows.md#gc-350-035). Incoming switchPage commands and asynchronous tab-close guards are not provided.


<a id="gc-105-115"></a>
## 115 · Tab presentation, icons and badges

`tabMode="tabs"` (default) displays compact tab shapes; `tabMode="underline"` displays text with a selection indicator, without tab outlines. `tabPosition="top"` (default), `"bottom"`, `"left"` or `"right"` places the strip. `tabAlign="start"` (default), `"center"` or `"end"` aligns the entries along that strip: left/center/right horizontally, top/center/bottom vertically. All three parameters accept Data pointers. If the entries overflow, alignment falls back to the start so no tab becomes unreachable. Left/right strips stack horizontally written labels vertically; their width is bounded and long captions ellipsize with a title tooltip. The strip scrolls on its own axis. ArrowLeft/Right navigate horizontal strips; ArrowUp/Down navigate vertical strips. Home/End and Delete retain their existing semantics.

The IndexPage uses `tabMode="tabBar"`. The strip shows equal-width tabs with a sliding selection indicator. Horizontal tabs share the available width up to 200 px each. When their 80 px minimum no longer fits, the » menu lists the overflow tabs with their badges. Choosing one activates its existing panel and reveals its title when space permits. Drag a title to reorder the buttons. Arrow keys move focus and Enter selects the focused tab. Use the close button, middle click or Delete to close a closable panel. A single docked tab remains visible when detachable.

During a drag, the title and badge follow the pointer and neighboring tabs slide aside to show the proposed drop position. Escape cancels the gesture. A small arrow on the lifted tab indicates that releasing it will detach the panel. On a detachable panel, release its tab more than 24 px across either edge perpendicular to the strip to open the panel in a floating window. The floating panel leaves the tab bar and its overflow menu. Closing the window restores the same panel and selects its tab in its previous position. Hold Shift at the release to open the page of the panel in a browser window: see [§960](#gc-105-960). IndexPage opens navigation entries as detachable panels. Set `detachable=False` on a navigation entry to keep it docked. Entries can supply `badge` and `badge_color` to the opened contentPane. Changing the navigation entry’s badge updates the tab and its overflow menu item. A directly authored contentPane can also bind `badge="^.notices"`. Zero is visible and an empty or null badge is hidden.

Direct panels accept `icon` (registered name or image asset, matching button icons), `badge` (number or short text) and `badge_color` (CSS background color). These are parent-owned presentation metadata, including when the child is another container. Null/empty badges disappear; zero remains visible. A badge stays reactive while its panel is unselected; `hidden=True` hides the entire tab. Captions and badges are text; icons are image assets, never injected HTML. Icons are decorative; the tab accessible name includes its caption and badge. Badge foreground defaults to the theme's contrasting text token; authors choosing a custom fill must keep that contrast suitable.

Direct panels also accept `caption_color` and `tab_align`. `caption_color` is the CSS colour of the tab caption, for example `var(--gramlot-success)`. Set `tab_align="end"` on a panel to put its tab at the end of the strip, after a flexible space; the default is `"start"`. The end tabs keep their Source order between them. Keyboard navigation, the overflow menu and the selection after a close follow the Source order. The flexible space takes the free space of the strip, so the container `tabAlign` has no effect while an end tab is visible. In `tabMode="tabBar"` the tabs share the strip width, so the space shows only when the tabs reach their maximum width. A drag moves a tab only among the tabs of its own group. Both parameters accept Data pointers and stay the same after a detach and a dock.

```python
tabs = pane.tabContainer(tabMode="^.mode", tabPosition="^.position", tabAlign="^.align",
                         selectedPage="^.page", height="300px")
tabs.contentPane(pageName="profile", title="Profile", icon="👤")
tabs.contentPane(pageName="messages", title="Messages", icon="✉",
                 badge="^.unread", badge_color="crimson")
tabs.contentPane(pageName="help", title="Help", tab_align="end",
                 caption_color="var(--gramlot-success)")
```

Changing mode, position, alignment, icons, badge values or caption colours never rebuilds panels or emits selection notifications. CSS owns layout and theme presentation. Existing --gramlot-tab-* tokens cover density, shape, palette and indicator/badge styling. Touch retains larger interaction targets and scrollable strips.


<a id="gc-105-120"></a>

## 120. Bag tree presentation

Block ID: **GC-105-120**. Development increment.

Load the `tree` collection and give `tree` a Data Bag through `storepath`. The component reads loaded values without evaluating resolvers during rendering; opening a branch evaluates its node resolver. `selectedPath` is a two-way path relative to the store. `autoCollapse=True` closes sibling branches when a branch opens.

```python
pane.tree(storepath=".items", hideValues=False,
          selectedPath="^.selection", labelAttribute="caption",
          selectedLabelClass="chosen-caption")
```

`hideValues` defaults to **False**: scalar values appear as children when their owning row is expanded. `True` hides them; use it explicitly for navigation. Zero, false and null are retained. A scalar child is only a visual row: selection reports its owning BagNode path, without creating another store node.

Caption precedence is `getLabel`, then `labelAttribute`, then `labelCb`, then the BagNode label. A configured labelAttribute falls back to the node label when that attribute is absent. Attribute labels are always text.

`resolveLazy=False` prevents expansion, search and programmatic selection from
loading resolver-backed nodes; this is useful for an inspector. The default is
`True`. Bind `labelState` when label callbacks need reactive presentation state:
they receive its value as `state` alongside the real node and path.

The tree reads its store only at `storepath`, an address in the page Data. A tool
that shows a Bag owned by another Gramlot instance, such as the inspector, keeps a
copy of it in its own Data with a `dataBinder` on a named `connection` and points
`storepath` at that copy.

`labelCb`, `getLabel`, `getLabelClass` and `getIconClass` name synchronous browser Logic methods. Each receives `(sourceNode, {item, path, opened, selected, state})`; item is the real BagNode and state is `labelState`. Label callbacks return exactly one of `{text: string}` and `{html: string}`. HTML is sanitized with DOMPurify; scripts, event handlers, unsafe URLs, styles and form controls cannot supply application behavior. Use Gramlot commands for actions. There is no `innerHTML:` string sentinel.

```javascript
export class Logic {
    caption(sourceNode, {item, opened}) {
        return {text: `${item.label}${opened ? ' (open)' : ''}`};
    }
    richCaption(sourceNode, {selected}) {
        return {html: selected ? '<strong>Selected</strong>' : '<em>Choose me</em>'};
    }
}
```

Class callbacks return a CSS class string. `getLabelClass` replaces the node's label classes; otherwise `labelClassOpened` or `labelClassClosed` overrides `labelClass`. `selectedLabelClass` is additive. `node_class` styles the node container. `getIconClass` replaces the default folder/file icon classes; an empty result hides the icon. Custom classes are also CSS parts, allowing external styles such as `gramlot-tree::part(chosen-caption) {font-weight: bold}` to reach the shadow tree.

A branch with the Bag node attribute `section=True` shows its caption and disclosure arrow without a folder icon. Its arrow and keyboard controls follow normal expansion, including `autoCollapse`. Selecting the caption selects the branch.

A single branch with the Bag node attribute `navigation=True` toggles on
click, Enter or Space and keeps the selected editor. It retains its disclosure
arrow and the tree's existing sibling expansion policy. SettingsPane uses
this for Appearance beside selectable application sections.

`navigation=True` on the tree makes a navigation tree. A branch row opens and closes its branch and never selects it. A branch has no disclosure arrow and a semibold caption. Opening a branch closes its siblings, as `autoCollapse` does. A leaf row selects its leaf.

Structural parts include tree, group, node, branch, leaf, row, caption, icon, expander, spacer, value-node, value-row and value. Default icon parts distinguish branch-icon, leaf-icon, opened-icon and closed-icon. Named callbacks and live Bag attribute changes refresh the presentation. Callback results must satisfy their contract; asynchronous results and legacy string label callbacks are unsupported.

`searchText` filters captions and loads unresolved branches, stopping at nodes marked
`loop=True`. Clearing it restores the ordinary tree. External `selectedPath`
loads missing ancestors sequentially; explicit opening and selection do not ask
for confirmation at loops. `child_count=0` hides an unloaded branch disclosure.

```python
pane.tree(storepath=".items", hideValues=True, searchText="^.search",
          selectedPath="^.selection", checkedPaths="^.checked")
```

`checkedPaths` enables checkboxes and binds the comma-separated checked paths
(`checkedPaths_joiner` changes the separator). The list is the only source of the
checks: each draw computes them from the text at the address, so editing the text
changes the checks and emptying it clears every editable check. A node is checked
when the list names its path or, with `checkChildren=True` (the default), the path
of an ancestor; a branch with checked and unchecked loaded children is mixed.
With `eagerCheck=True`, a click loads the editable descendants before publishing the checked leaves, even on a collapsed branch. By default, children loaded later by a resolver follow the list. With `checkChildren` the list
holds the checked nodes without loaded children, so an unresolved branch stands for
itself until its loaded descendants replace it. Only a node attribute
`checked='disabled:on'` or `'disabled:off'` fixes a check that clicks and the list
do not change. `checked_<attribute>='.ids'` (a bare Data path; the separator after `:`, as
`'.ids:;'`) binds, with the same rule, the list of the values of that attribute
of the checked nodes, as the legacy tree.
A synchronous named `onChecked` callback
receives `{item, path}` and can return false to veto a click; `onChecked=True`
enables ordinary checks without a callback.

Nodes can expose `badge` (text or number) and `badge_color`; zero remains visible.
The experimental `tree.rowActions(position="start"|"end")` holds one shared
Source action bar. Its buttons/controllers receive `{item, path, event}` for the
hovered or focused row. Optional `actionState` is a named synchronous callback
returning `{hidden, icon, title}` for each identified `rowAction`, with reactive
`state` supplied by a binding. `favorites` points to a Bag in Data, rendered as a collapsible
group; entries retain `originalPath` and selection loads that original path.
Tree drop callbacks receive `placement`: `before`, `inside` or `after`, according
to the pointer's position over the destination row.

For one endpoint serving every level, use `from gramlot.page import tree_store`:
`tree_store(root, datapath="catalog", method="children")`. The endpoint returns a
Bag; unresolved branches contain `gramlot.tree_store.TreeStoreResolver()`.
The companion page Logic exports `TreeStoreLogic as Logic` from
`@gramlot/gramlot/page`. The endpoint receives `path`, `label`, and `attributes`;
these are client input, not authorization. Source disposal cancels pending loads.
Database-specific relation exploration belongs to the Kajenn adapter.

Gallery: the tree examples cover Bag values, captions, search and drag/drop.
The store/row-action additions remain a development increment; complete legacy
parity and visual acceptance are separate.

<a id="gc-105-125"></a>

## 125. CodeMirror and its options composition

Block ID: **GC-105-125**.

Activate the `editors` collection for `codeMirror`. The optional browser collection owns the locally bundled CodeMirror 6 engine; it does not fetch a CDN or create a textarea substitute. The value is a string and `value="^document.source"` uses the shared control binding. User changes write live by default. `live=False` commits on leaving the editor. External Data updates are silent document transactions on the existing editor: they retain configuration and prior undo history, and map the selection through the changed range. Equal values do not create a transaction.

```python
pane.codeMirror(value="^document.source", language="python", height="340px")
```

Languages: `text` (default), `python`, `javascript`, `typescript`, `json`, `html`, `css`, `xml`, `markdown`, `sql`, `typst`. Unknown languages fail explicitly. Defaults are four spaces (`indentUnit`, range 1–16), monospace 14px (`fontFamily`, `fontSize`, range 8–48), with `lineNumbers`, `lineWrapping`, `folding`, `bracketMatching`, `autoCloseBrackets`, `autoIndent`, `autocompletion`, `highlightActiveLine` and `highlightSelectionMatches` enabled. These parameters accept read bindings. Existing text is never reformatted by configuration. Completion uses local language support, without an LSP or remote project service.

Omit `theme` to follow the application palette. To change one editor at runtime,
bind `theme` to Data and set that value to `None` in Python or `null` in JavaScript
to follow the current application palette again.

```python
document = pane.div(datapath="document")
document.dataSetter(".theme", "one-dark")
document.codeMirror(value="^.source", language="python", theme="^.theme", height="340px")
```

The supported values are `light`, `dark`, `one-dark`, `dracula`, `monokai` and
`solarized` (Solarized Dark). Other names are rejected. Switching changes
the editor colors in place and preserves text, selection, cursor, scroll
position and undo history. Other editors keep their own colors.

`readonly` prevents changes while preserving selection, copy and search. `disabled` also prevents focus. Incoming Data changes still project in either state. Tab indents, Shift+Tab outdents; Escape followed by Tab leaves the editor. Ctrl/Cmd+F opens search/replace with case and regex controls. Replacement is unavailable in read-only mode. Ctrl/Cmd+S publishes the editor's local `save` topic with `{value}`; the consuming application owns persistence and error handling. The gallery examples use a Data snapshot, not filesystem saving.

Use the reusable Source composition to give the editor its own settings button.

```python
from gramlot.page import code_mirror_with_options

code_mirror_with_options(pane, datapath="document", value="^.source",
                         language="python", height="420px")
```

JavaScript exports `codeMirrorWithOptions(parent, {datapath, value, language, theme, height, ...attributes})` from `@gramlot/gramlot/page`. Python accepts the corresponding keyword arguments. The required `datapath` scopes the composition. Relative editor pointers resolve there. Select **Editor options** on the document toolbar in the IDE or above a standalone editor. The dialog changes the current editor immediately through `.settings` under that instance’s path. Closing the dialog leaves the editor and its settings in place. The caller still controls `readonly` and `disabled`. The helper returns the composed Source pane.

In **Editor options**, choose a **Theme** or clear the field to **Follow application**.
A literal `theme` initializes `.settings.theme`. If you supply a binding such as
`theme="^.palette"`, the selector and editor share that Data path.

The DOM component's `ready` promise resolves after the optional engine is created. Once ready, `setDiagnostics([{from, to, severity, message}])` replaces diagnostics; an empty array clears them. `revealPosition(offset)` selects and reveals a document offset. `undo()` and `redo()` execute the corresponding editor history command, returning whether it ran; read-only and disabled editors reject them. The local `historyChanged` publication carries `{canUndo, canRedo}` when availability changes, including initial readiness and external replacement. Removing the component cancels pending creation and destroys its engine. Syntax diagnostics supplied by a host are separate from language highlighting; Python server validation, remote file save/reload, Markdown preview and the IDE are subsequent work.

Gallery: **Input components → Code editors → CodeMirror / CodeMirror with options**.


<a id="gc-105-130"></a>

## 130 · Filesystem tree and document IDE

Block ID: **GC-105-130**.

`file_system_tree` / `fileSystemTree` is a reusable Source composition over `tree`, with a scoped Data Bag. Load the `tree` collection and expose the integration's filesystem endpoints. The page Logic uses `FileSystemLogic`, exported by the browser runtime.

```python
from gramlot.page import file_system_tree

file_system_tree(pane, datapath=".files")
pane.button("Open").dataController(
    "this.SET('.files.requestedRoot', directory)", directory="^.directory")
```

The component Data contains `requestedRoot`, the successfully opened `root`, `store`, `selectedPath` and `status`. The host returns one directory level as a Bag. Directory nodes receive `DirectoryResolver` instances; expansion loads children once per opened workspace. The row attributes include `path` (relative to root), `caption`, `is_directory`, `size` and `modified`. Selection uses the normal tree Bag path; read the selected node's `path` to identify its filesystem entry. Icons and keyboard interaction belong to the shared tree. Replacing a workspace aborts the previous tree's resolvers; disposal cancels owned pending requests.

`IdePage` composes FramePage, this filesystem tree, an editable workspace combo and CodeMirror document tabs. Its companion module exports `IdeLogic as Logic` from `@gramlot/gramlot`. The first implementation is Python-authored and served with the Python integration's `stage_ide`; all filesystem access stays in that integration. Optional inputs/layout/tree/editors browser bundles ship separately under core resources/components.

The workspace combo remembers six successfully opened directories in sessionStorage, most recent first, without duplicates. It suggests the most recent directory after a reload; opening remains explicit. The values are server paths. Session storage does not persist drafts, grant file permissions, or promise sharing across browser tabs. Switching directories retains document tabs and drafts; documents with the same relative path in different roots remain distinct.

Save and Ctrl/Cmd+S submit the draft with its loaded revision. Conflicts retain the draft. Python syntax is checked before writing, without executing the file. The document's saved baseline becomes the submitted snapshot, so typing during a save remains dirty. Each document has Save, Revert, Undo and Redo icons in its own toolbar. Save and Revert are disabled without changes or while saving; Save is also disabled for read-only documents. Revert restores the last loaded or successfully saved baseline without closing the tab or writing the file, and preserves editor history; the replacement can be undone. Undo and Redo use the editor’s independent history and are disabled when unavailable. Closing a dirty or pending document is vetoed: save or revert before closing. The workspace combo opens a nonempty changed directory on focus-out after committing its value; no Open button is required. Executable Python preview, file creation/rename/delete and filesystem watches remain outside this increment. HTML, Markdown and Typst views are described below.



IDE instance ownership: each composition has its own Source root and relative Data
context. Give composed `IdePage` instances distinct `shell_id` values and relative
`datapath` values under their parent. The same `IdeLogic` group may serve both:
drafts, saved baselines and selection belong to their Data; request lifetimes and
editor identities belong to the owning Source. Document panels are read from
Source rather than tracked in a second panel map. Disposing one IDE cancels only
its requests. Floating detachment moves presentation DOM only, keeping Source,
Data and editor identity intact.

Named controllers receive their Source node automatically. Direct JavaScript calls
to instance-dependent helpers now pass that node explicitly, for example
`this.ideOpenDocument(node, root, path)` or `this.ideNew(node)`; there is no implicit
current IDE. `FileSystemController(page, sourceNode)` likewise resolves its Data
through the node. This changes the earlier helper signatures without adding a
compatibility overload. SessionStorage still stores only the already documented
recent-directory preference, never drafts or instance coordination.

### Local-choice sources

For `comboBox`, `store="^.recent"` accepts a Bag of string-valued nodes with a string `caption` attribute. Values must be unique. `store` and nonempty `values` are mutually exclusive. The combo keeps its existing free-text/caption selection semantics; filesystem choices use the same exact path for value and caption.

Both comboBox and filteringSelect accept `separator`, default comma, for their local `values` text. For example:

```python
pane.comboBox(value="^.choice", values="First, with comma\nSecond", separator="\n")
```

The separator must be nonempty; code/caption pairs still use the first colon. Structured stores keep arbitrary directory punctuation out of this text grammar.




IDE new documents (2026-10-21): select a document type and use **New document**. Each empty draft has independent history and the matching preview before a file exists. The first **Save** opens Directory / File name fields inside that tab; **Cancel** keeps the draft. **Create file** calls the host's `document_create(root, path, content)`. The directory must already exist and be allowed by the host; an occupied destination is rejected, never overwritten. The host validates Python syntax and enforces `remote_edit` for creation just as for updates. Empty files are supported. Creation retains the tab identity and any edits made while the request is pending; reopening its path selects the same tab. Later saves use the ordinary revision-checked update. Refreshing the browser does not persist drafts.


<a id="gc-105-135"></a>
## HTML editor and preview

The optional `editors` collection provides `htmlEditor` (Jodit Community 4.18.10)
and `htmlPreview`. They share an HTML string through ordinary Data bindings:

```python
pane.htmlEditor(value="^.content", height="400px", readonly="^.readonly")
pane.htmlPreview(value="^.content", height="400px")
```

`htmlEditor` is a complete editor: a `framePane` with the editing area in its
center and a Gramlot toolbar in `top.bar`. The toolbar is an ordinary
`menu(presentation="bar")`. It is not the Jodit toolbar. The same call exists in
Python and JavaScript (`pane.htmlEditor({value: '^.content'})`) and returns the frame.

```python
editor = pane.htmlEditor(value="^.content", height="400px")
editor.toolbar.menuline("documents:save")                   # host command in the standard toolbar
editor.bottom.menu(presentation="bar").menuline("htmlEditor:bold")
plain = pane.htmlEditor(value="^.content", toolbar=False)     # no toolbar
```

- `toolbar=False` omits `top.bar`. Then `editor.toolbar` raises an error.
- `toolbar=[...]` chooses the toolbar content, in order. An entry is a group name, a command name or `"-"` for a divider. A group shows its commands. One divider separates a group from the entries around it, and `"-"` separates commands. An unknown name, a repeated command or a list with no command raises an error. For example, `toolbar=["history", "bold", "italic", "-", "link"]`.
- The `htmlEditor` groups are `history` (`undo`, `redo`), `format` (`paragraph`, `bold`, `italic`, `underline`, `strikethrough`, `color`, `eraser`), `lists` (`ul`, `ol`, `outdent`, `indent`, `align`), `insert` (`link`, `image`, `table`, `hr`) and `tools` (`find`, `selectall`). The standard toolbar is `["history", "format", "lists", "insert", "tools"]`.
- `editor.top`, `.bottom`, `.left` and `.right` are the frame regions. Put more bars there when necessary.
- The default frame height is `400px`. Frame parameters, such as `height` and `datapath`, stay on the frame.
- Editor parameters (`value`, `readonly`, `disabled`, `live`, `lbl`, `validate_*`) go to the editing area.
- The prefix `canvas_` sends any other attribute to the editing area, for example `canvas_nodeId`. The prefix `frame_` keeps an attribute on the frame.

The commands belong to the `htmlEditor` namespace. Use them in any bar or menu of
the same frame. Each command goes to the editing area of its frame
([GC-350 §020](350-menus-toolbars-and-windows.md#gc-350-020)).

| Command | Effect |
| --- | --- |
| `undo`, `redo` | Editor history |
| `paragraph` | Block format. Parameter `tag`: `p`, `h1`–`h4`, `blockquote`, `pre` |
| `bold`, `italic`, `underline`, `strikethrough` | Inline format |
| `color` | Jodit colour form: text and background |
| `eraser` | Remove the inline format |
| `ul`, `ol`, `outdent`, `indent` | Lists and indentation |
| `align` | Parameter `value`: `left`, `center`, `right`, `justify` |
| `link`, `image`, `table` | Jodit form for the insertion |
| `hr`, `find`, `selectall` | Horizontal line, Jodit find and replace, select all |

The standard toolbar shows all the commands, in this order, with a divider between
two groups. `paragraph` and `align` are submenus with one line for each parameter value. The Jodit forms of
`color`, `link`, `image` and `table` open below the menuline that sent the command.
When that menuline is in the overflow popup, the form opens on the editing area.

The editing area keeps the state of every `htmlEditor` menuline in its frame, in all
bars. `checked` follows the selection for `bold`, `italic`, `underline`,
`strikethrough`, `ul`, `ol`, `link`, and for each `paragraph` and `align` line.
`disabled` follows the history for `undo` and `redo`. `readonly` disables all the
commands except `selectall`. `disabled` disables all the commands. Do not bind
`checked` or `disabled` on these menulines: the editor writes them.

The editor writes live by default; `live=False` commits on blur. It accepts the
standard `readonly` and `disabled` parameters. The `undo()`/`redo()` methods of the
editing area and its `historyChanged` publication follow CodeMirror's control
contract. Ctrl/Cmd+S publishes `save`; the application owns persistence.
Dependencies and styles are bundled locally in the optional collection, without a CDN.

Jodit edits the body while retaining the original head, doctype and document
attributes. Scripts, styles, embedded content, SVG/MathML, form controls, noscript and comments appear as
protected placeholders. Active attributes are kept outside the editable DOM.
Removing or duplicating protected content rejects the edit with a visible message;
change that content in Code instead. Visual edits serialize the DOM and can
normalize whitespace, quoting and markup. Undo to the initial rich snapshot restores
the original source string exactly. External Data updates use the same Jodit instance and retain its history. Undo/Redo also retain the corresponding head, styles and protected content; internal history markers are not written to Data.

The preview is an iframe with an empty sandbox: page scripts do not execute.
The rich editor uses an iframe for document-style isolation, without the sandbox
that prevented WebKit editing events. Jodit's official `cleanHTML.sanitizer` uses
DOMPurify for assigned HTML. The canvas CSP still blocks scripts, external
resources and form submission; it is essential, not an optional styling setting.
The official paste and drag/drop plugins are bundled locally. Ordinary formatted
HTML can be inserted and undone; active/embedded rich content is rejected by the
existing document guard with an instruction to use Code, without changing Data.
Jodit 4.18.10 does not pass fragment contents correctly to its string sanitizer on
all insertion paths, so the CSP and document guard must remain. See
[GC-365 §060](https://github.com/gramlot-org/gramlot/blob/main/docs/internal/365-review-0-3-16.md#gc-365-060).
Chromium and Playwright WebKit pass the editor/content/security regression;
this is not an iPhone or Safari-application qualification.
Original head styles apply to its editing canvas; the toolbar is a Gramlot menu. These are HTML document views, not Python execution previews.

The IDE opens HTML documents with Code, Preview and Rich text tabs over the same
Data document. Save/Revert affect that document; Undo/Redo follow the active editor
and are disabled in Preview. Filesystem permissions and remote-edit remain the
integration's responsibility. Gallery: Input components → Code editors → HTML:
code, preview and Jodit; the opt-in Document IDE also supports HTML files.


<a id="gc-105-140"></a>
## Markdown editor and preview

The optional `editors` collection includes `markdownEditor` and `markdownPreview`:

```python
pane.markdownEditor(value="^.content", height="400px", readonly="^.readonly")
pane.markdownPreview(value="^.content", height="400px")
```

`markdownEditor` is a complete editor, as `htmlEditor` is
([HTML behavior](#gc-105-135)): a `framePane` with the editing area in its center
and a Gramlot toolbar in `top.bar`. ProseMirror has no toolbar of its own. The same
call exists in Python and JavaScript and returns the frame.

```python
editor = pane.markdownEditor(value="^.content", height="400px")
editor.toolbar.menuline("documents:save")                   # host command in the standard toolbar
editor.bottom.menu(presentation="bar").menuline("markdownEditor:bold")
plain = pane.markdownEditor(value="^.content", toolbar=False) # no toolbar
```

`toolbar`, the frame regions, the default height, and the `canvas_` and `frame_`
prefixes work as in `htmlEditor`. The `markdownEditor` groups are `history`
(`undo`, `redo`), `block` (`paragraph`), `marks` (`bold`, `italic`, `code`), `lists`
(`ul`, `ol`, `outdent`, `indent`) and `insert` (`link`, `image`, `hr`). The standard
toolbar is `["history", "block", "marks", "lists", "insert"]`. For example,
`pane.markdownEditor(value="^.content", toolbar=["history", "marks", "link"])`. Editor parameters (`value`, `readonly`,
`disabled`, `live`, `lbl`, `validate_*`) go to the editing area.

The commands belong to the `markdownEditor` namespace. Use them in any bar or menu
of the same frame. Each command goes to the editing area of its frame
([GC-350 §020](350-menus-toolbars-and-windows.md#gc-350-020)). The commands are the
public API of the editor. The ProseMirror engine is internal.

| Command | Effect |
| --- | --- |
| `undo`, `redo` | Editor history |
| `paragraph` | Block format. Parameter `tag`: `p`, `h1`–`h6`, `blockquote`, `pre`. `blockquote` wraps the block in a quote, or removes the quote |
| `bold`, `italic`, `code` | Inline format: strong, emphasis, inline code |
| `ul`, `ol` | Bulleted and numbered list. The command removes its own list type and converts the other one |
| `outdent`, `indent` | Lift or sink the list item |
| `link` | Form for the URL of the link. It links the selection; with no selection it inserts the URL as linked text. `Remove` removes the link |
| `image` | Form for the URL and the description of an image, inserted at the cursor |
| `hr` | Horizontal line |

The standard toolbar shows all the commands, in this order, with a divider between
two groups. `paragraph` is a submenu with one line for each `tag`. The forms of `link` and `image` open below
the menuline that sent the command, or on the editing area when that menuline is in
the overflow popup. A URL that the Markdown renderer does not accept is refused in
the form, for example a `javascript:` link. The schema has no table: there is no
table command, and tables stay preserved source blocks (see below).

The editing area keeps the state of every `markdownEditor` menuline in its frame,
in all bars. `checked` follows the selection for `bold`, `italic`, `code`, `link`,
`ul`, `ol` and each `paragraph` line. `disabled` follows the history for `undo` and
`redo`, and the selection for the other commands: for example, `indent` is
disabled on the first item of a list. `readonly` and `disabled` disable all the
commands. Do not bind `checked` or `disabled` on these menulines: the editor writes
them.

Typed Markdown becomes rich content:

| Type at the start of a block | Result |
| --- | --- |
| `#` to `######` and a space | Heading of that level |
| `>` and a space | Quote |
| `-`, `+` or `*` and a space | Bulleted list |
| `1.` (any number) and a space | Numbered list from that number |
| ` ``` ` | Code block |

Backspace just after the conversion restores the typed text. In a list, Enter
splits the item (Enter on an empty item leaves the list), Tab indents the item and
Shift+Tab outdents it. The other keys are Ctrl/Cmd+B/I/\` for the inline formats,
Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z or Ctrl/Cmd+Y for the history. Pasted plain text is
parsed as Markdown, with the same rules as the value. Pasted HTML keeps the rich
paste rules and their link checks. Shift+paste and paste in a code block insert the
text as it is.

Ctrl/Cmd+S publishes `save`; persistence remains application-owned.
`historyChanged`, `undo()` and `redo()` of the editing area follow the other editors.
Edits write live by default; `live=False` commits on blur. `readonly` and `disabled`
prevent user edits, while external Data updates use transactions on the existing view, retaining plugins and history without emitting an input echo.
Disabled editing also leaves the keyboard tab order. Removing the control releases
its engine and prevents late history publications.

Headings, paragraphs, lists, quotes, fenced code, inline links/images and basic
emphasis use the rich schema. Tables, embedded HTML, strikethrough and task lists
are preserved source blocks: edit their internals in Code. They can be selected or
deleted as whole blocks. Frontmatter or reference definitions preserve the whole
document as one source block. This is the bounded PoC dialect, not a claim of full
GitHub-flavored Markdown visual editing. Supported Markdown syntax is normalized
after rich editing; Undo back to the initial document restores its original string.

Preview uses markdown-it in a sandboxed iframe. `allowHtml=False` is the default:
embedded HTML appears as text. Set `allowHtml=True` (or bind it to Data) to render
embedded HTML, sanitized with DOMPurify before insertion. Scripts, event handlers,
unsafe link targets, embedded frames and form controls are removed. External image
requests remain blocked by the preview content policy. The original Markdown is
never sanitized or rewritten: HTML source blocks remain preserved by the rich
editor, with markup editable in Code. Switching allowHtml leaves undo history intact.
For example: `pane.markdownPreview(value="^.content", allowHtml="^.allowHtml")`.
The IDE Preview tab and gallery Markdown lesson expose an **Allow embedded HTML**
checkbox, initially off and scoped to that document. The toolbar is a Gramlot menu and the canvas uses Gramlot theme tokens; preview
retains a paper-style document canvas.

Markdown IDE documents have Code, Preview and Rich text views sharing a Data draft,
Save/Revert and active-editor history, like HTML documents. The Python gallery
example is Input components → Code editors → Markdown: code, preview and rich text.
The opt-in Document IDE can open `.md` and `.markdown` files through the existing
host filesystem provider. The components require no Markdown-specific server API.


<a id="gc-105-145"></a>

## 145 · Typst editor, SVG preview and client PDF

Block ID: **GC-105-145**.

Use CodeMirror from the `editors` collection and `typstPreview` from the optional
`typst` collection. `typst` is outside the standard set: the page declares it in
`Page.gramlots` ([GC-340 §050](340-components-and-collections-guide.md#gc-340-050-typst)).
Both consume the same Data string:

```python
pane.codeMirror(value="^.content", language="typst", height="400px")
pane.typstPreview(value="^.content", filename="report.pdf", height="500px")
```

The preview includes a Download PDF link and compiler diagnostics. It compiles
after a short typing pause in a shared browser Worker; SVG and PDF are produced
from the same draft. A change immediately hides the stale preview and disables
the preceding download. Late results cannot replace a newer draft. Removing the
last preview terminates the Worker; Blob URLs are revoked on change or disposal.
The rendered SVG is displayed as an image, with renderer JavaScript disabled.
The toolbar follows Gramlot theme tokens; the document retains a white paper canvas.

The module embeds the compiler, renderer and five fonts, without CDN or runtime
network access. Self-contained documents work offline. Includes, custom assets and
external packages are not supplied by this initial component; missing resources
produce a diagnostic. The browser compiler is Typst 0.14.2 from typst.ts 0.7.0; it
is not claimed equivalent to the native 0.15.0 compiler in genro-typst. CodeMirror
uses the experimental codemirror-lang-typst 0.6.0 Lezer grammar for Typst 0.15:
highlighting a newer construct does not guarantee that it compiles.

IDE `.typ` documents have Code and Preview views. Save/Revert and undo/redo retain
their existing source-document behavior; PDF download does not save the source.
The Python filesystem provider retains its remote-edit gate. No server compile
endpoint is required.

The gallery example is Input components → Code editors → Typst: editor, preview
and PDF. Its Python and JavaScript pages author equivalent Source. Serverless
directory export includes the collection modules as shared local assets, so the
compiler is not duplicated per route. The current single-HTML export command
does not accept optional collections. The optional Typst module is about 41 MiB
uncompressed; compiler initialization is lazy. Only pages that declare `typst`
receive the collection.


Python Typst recipes use the compound extension `.typ.py` and export `class Recipe(TypstBuilder)`. In the IDE choose **Typst Python recipe** for a new draft, or open an existing `.typ.py`. The Code tab remains Python. **Generate preview** sends the current draft to the host, which calls `Recipe().create()` and `render()`. **Generated Typst** is read-only; **Preview** renders that output to SVG/PDF in the browser. Editing Python immediately hides the old preview and clears generated source; generation is explicit, independent of saving.

```python
from genro_typst import TypstBuilder

class Recipe(TypstBuilder):
    def main(self, root):
        doc = root.document(paper="a5")
        doc.paragraph(content="Hello from a Python recipe")
```

The Python host requires `genro-typst` and `remote_edit=True`. Recipes run as server Python code in a short-lived process, with a 15-second timeout; this is not a sandbox. Opening and saving a `.typ.py` only read/validate text and never execute it. The first slice uses self-contained generated Typst and the existing bundled browser fonts. Serverless can compile the generated `.typ` source but does not execute `.typ.py`.


<a id="gc-105-950"></a>

## 950 · Page-local loading and cache lifetime

Block ID: **GC-105-950**.

On the Python and JavaScript hosts, declare only the prepared descriptors needed by that page in
`Page.gramlots`, including components produced by its remote Source methods and
authoring helpers. A textbox in a formlet needs inputs and layout, not editors or
Typst. An iframe is a separate page and declares its own dependencies. The host's
startup registry can contain all installed page collections without activating
all of them in every browser page. Server-wide collections are additive defaults;
do not put the whole gallery catalogue there.

The servers retain verified grammar documents and one prepared builder class per
builder class and ordered collection composition. Its class schema is the prepared
grammar. Each request builds with an instance of it, reads that schema without a
copy and gets a fresh Source. A builder that changes its own grammar copies the
class schema first. Data, authentication and authorization are never cached by
this mechanism. The resource host retains the verified artifact bytes
for the lifetime of its process. Restart after changing a collection build.

Successful GET/HEAD responses for fingerprinted collection assets use
`Cache-Control: public, max-age=31536000, immutable`. Changed builds have different
URLs. Unknown fingerprints do not resolve to another build. Page bootstrap and
RPC responses retain `no-store`; browser caching does not cache application Data.

<a id="gc-105-955"></a>
## 955 · IDE draft editing and host persistence

Block ID: **GC-105-955**.

An IDE document's `writable` flag describes permission to persist it on the host,
not permission to edit its in-memory draft. A document with `writable=False` still
supports typing, Undo, Redo and Revert. Save remains disabled, including keyboard
save, and the host must independently reject writes. Ordinary editor `readonly`
attributes are unchanged. New IDE documents inherit the opened workspace's write
permission. The Python gallery demonstrates this contract on a bounded sample
workspace; see GP-020 for its `--remote-edit` startup flag.


<a id="gc-105-960"></a>
## 960 · Detachable tab panels

Set `detachable=True` on a child `contentPane` of a `tabContainer`. Drag its tab label
out of the strip to place the panel in a nonmodal floating window. No key does this
action. A single detachable tab keeps its label.
The floating has the usual move, resize and close controls. Closing it returns
the panel to its original tab and selects that tab; it does not delete Source.

```python
tabs = root.tabContainer(height="100%")
tabs.contentPane(title="Example", pageName="example").div("Your running example")
code = tabs.contentPane(title="Code", pageName="code", detachable=True)
code.codeMirror(value="^document.source", language="python", height="100%")
```

Source ownership and the content's DOM parent do not change. Only the native
viewport and its slot projection move inside the same shadow root. Existing
widget instances, Data bindings, invalid drafts, editor selection and Undo remain
alive. The internal WindowSurface supplies the same chrome and geometry behavior
as floatingPane; no second Source subtree is built. The existing window component
continues to require its framePane content.

When the selected panel detaches, another available tab is selected. In `tabBar` mode its button returns when the window docks. In `tabs` and
`underline` modes its button remains available to raise the floating window. Hiding,
disabling or removing detachability docks the panel; removing its Source or
removing the container releases the floating presentation. Ordinary tab closing
with `closable=True` still deletes Source and follows its separate `onClose`
contract. `detachable` defaults to false. This first version covers tab panels;
groupBox detachment and drag-to-dock targets are not implemented.

Hold Shift when you release the tab to open the page of the panel in a separate
browser window. This applies to a panel that has an iframe with a page (`src`). The
panel stays in its tab. The window is a child page of the page: it receives the paths
of `publish_paths` and `copy_paths` of the iframe
([Data binding §175](097-data-binding.md#gc-095-175)). A panel without such an iframe
opens the floating window.


<a id="gc-105-965"></a>
## 965 · Searching a tree

`searchAttributes="description,tags,component"` additionally searches those node
attributes. Each may be text or an array of text; matching remains literal and
case-insensitive. Default `""` searches only the displayed caption. Metadata-only
matches preserve that caption without adding hidden text or false highlights.
The gallery supplies these attributes from each lesson's JSON and enables eager
search so unopened directories are included.

Bind `searchText` to a text field to filter displayed captions, case-insensitively and literally (not as a regular expression). Initialize that text with the field's `default`. For example:

```python
pane.input(type="search", value="^navigation.search", default="", live=True,
           placeholder="Search examples", aria_label="Search examples")
pane.tree(storepath="navigation.items", labelAttribute="title", hideValues=True,
          searchText="^navigation.search")
```

With `searchEager=True` (default), after 200 ms without a new query, search reads previously unloaded resolver branches and keeps matching nodes and their ancestor path visible. It highlights text within sanitized captions. Ordinary rendering still does not load branches. Results update as reads finish; an unavailable branch stays visible with its error and can be expanded to retry. Large remote trees can require many branch reads; this parameter is not a server-side search endpoint or pagination API.

`searchEager=False` searches only already loaded nodes, without executing resolvers. Manual expansion is still allowed when `resolveLazy=True`. `resolveLazy=False` prevents resolver execution even when `searchEager=True`. Both parameters accept reactive bindings. Turning eager search off stops further traversal; an already running request may still populate its cache. The gallery explicitly enables `searchEager=True`.

Clearing the field removes highlighting and restores the previous expansion set. Search does not select a result, replace the Bag or change its node identities. Selecting a result uses the ordinary `selectedPath` binding. A late response after clear may fill the resolver cache, but does not reopen branches or restore the old filter. Closing the tree cancels pending search scheduling; resolver lifetime remains with its owner.


<a id="gc-105-970"></a>
## 970 · Tray workspaces and shared Labelboxes

`lbl` asks the renderer to wrap a node in the shared Labelbox presentation. The
content remains the same HTML element or component: label, box and content-box
styles belong to the presentation, while bindings and child Source remain with
the original node. `lbl_variant="card"` gives it a centered title on a dark
header. A direct tray child uses this variant by default.

A card can declare `closable=True` to show a removal cross on the right of its
header. Closing removes its Source subtree and its keyed layout row, not other
cards or their contents. Layout lock hides and disables removal. Rotation, zoom
and layer controls are grouped on the left; the title remains the drag handle.

A `trayPane(storepath="layout")` arranges its direct labelled children. Give each
child a stable `node_label`; that label is the key of its row in the layout Data
Bag. Do not add `movable` or `resizable`: tray membership owns those operations.
An outer `framePane` can place an ordinary `menu(presentation="bar")` toolbar in
its top region and the tray in its center.

Rows store `left`, `top`, `width`, `height`, integer `layer`, boolean `selected`,
`rotation` in degrees and positive `scale` (1 = 100%). Move from the title, resize
from the lower-right grip, rotate from the upper-left grip, or open the layer and
zoom controls beside it on the left. The controls remain outside the card transform.
Widgets, editor instances and their bindings are preserved during arrangement.

On the same layer, transformed outer rectangles stop at contact. Different layers
may overlap; larger values appear above. A conflicting layer change is refused.
Shadows and rounded corners do not participate in contact geometry.

Click selects a card; Shift+click toggles it. Dragging from empty space selects
fully enclosed transformed rectangles; Shift adds to the selection. Escape
cancels. Dragging a selected title translates the whole selection without changing
its spacing; the first contact or tray boundary stops the group. Rotation and
resize affect the individual card.

Bind `locked`, `gridStep`, `gridVisible` and `rotationStep` to Data to build your
own toolbar. `locked` hides layout controls but keeps content usable. Shift snaps
movement and resize to `gridStep`, rotation to `rotationStep`; zero disables a
step. Without Shift, movement remains free. `gridVisible` only changes the grid's
presentation. Defaults are false, 10, false and 15 respectively.

Bind `autoArrange` (twoWay) and `autoSize` to Data for automatic arrangement.
With `autoArrange` true, the tray writes an even grid of its direct children into
the layout rows, in Source order. It rearranges when a child is added or removed
and when the pane is resized. The column count is the one that gives the cards the
largest area without overflow; `gridStep` is the gap between cells and the pane
edge, and an incomplete last row is centered. Without `autoSize`, each card keeps
its size and only `left`/`top` change. With `autoSize`, each card fills its cell
and keeps its `aspectRatio` (for example `aspectRatio=16/9`); a card without
`aspectRatio` fills the whole cell. `minWidth` and `minHeight` take precedence
over the visible area. A user move or resize writes `autoArrange=false`, so the
user arrangement stays; setting it true again rearranges immediately. Bind
`autoArrange` outside the layout Bag. Arrangement ignores rotation and scale, and
a manual resize stays free of `aspectRatio`. Both default to false.

Saving is an application Data operation: copy the layout Bag with `deepcopy()`,
then assign a copy back to restore it. Persist its TYTX through your application's
storage when durability is needed. The gallery's **Tray workspace** lesson shows
an in-page snapshot, four different live cards and matching Python/JS code.

<a id="gc-105-uploader"></a>
## Uploader and attachments

Include the `uploads` collection in the environment base page and initialize its
`storepath` with a Bag before rendering. The page declares an application
operation with `@upload`; that method returns an `UploadTarget` with its own
limit, incremental writes, finalization, cancellation and status. The server,
not the browser, chooses the destination.

```python
from genro_bag import Bag

root.dataSetter("uploads", Bag())
root.uploader(operation="import_source", storepath="uploads",
              accept=".grmlt", multiple=False, autoUpload=False,
              onComplete="sourceUploaded")
```

`autoUpload=True` starts on selection or drop; `False` waits for Upload when `manualUpload=True`. Set `manualUpload=False` to hide and disable manual start while allowing file selection; the application can enable automatic start after a record is saved. When a bound `autoUpload` becomes true, already queued files also start. Applications that defer uploads until a record is saved must set and validate their record metadata before enabling it.
`onComplete` names page Logic and receives `item` and `result`. The queue supports removal and safe local text/raster previews. Its summary derives bytes and state counts from the queue. It contains
metadata and progress, not browser File objects or the temporary authorization. Each row contains a `metadata` Bag that application bindings may edit before upload; its values are sent as the `fields` mapping and validated by the server operation.
For an application-defined metadata form, bind `selectedPath` to the selected
queue row and use a reactive datapath for ordinary Gramlot controls. For example:

```python
from genro_bag import Bag

pane = root.div(datapath="uploadDemo")
pane.dataSetter(".queue", Bag())
pane.dataSetter(".empty", Bag({"status": "empty"}))
pane.dataSetter(".editPath", "uploadDemo.empty")
pane.uploader(operation="receive", storepath=".queue", selectedPath="^.selected",
              multiple=True, autoUpload=False)
pane.dataFormula(".editPath", "selected ? 'uploadDemo.queue.' + selected : 'uploadDemo.empty'",
                 selected="^.selected", _init=True)
form = pane.div(datapath="^.editPath")
form.textbox(value="^.metadata.title", lbl="Title", live=True,
             disabled="^.status:={} !== 'queued'")
```

`selectedPath` is the row label relative to `storepath`; removing the selected
row clears it. The idle branch keeps the form outside the queue when nothing is
selected. The application declares and validates its fields and can disable them
once the selected row is no longer queued. Manual start gives the user time to
edit; automatic start takes its snapshot immediately.

A connection failure after an upload is reconciled with the server before a
retry; Check status is available while the outcome is unknown.

The first server implementation is Uvicorn/ASGI and stores transfer state in
one process. It does not offer restart or multi-worker recovery. The serverless
Worker transfers files locally in bounded chunks; its status does not survive
Worker termination. Chromium supports this transfer from a local HTML file;
WebKit currently fails to read File objects inside file-origin Workers
([upstream issue](https://bugs.webkit.org/show_bug.cgi?id=258443)). Serving the same
export over HTTP works in the tested WebKit engine. Other adapters do not yet provide this transfer. The application's target
retains responsibility for validating content, storage and cleanup.


### Editable images

`imageUploader` edits one image and writes its confirmed PNG to a bound `value`. Initialize its `storepath` with a Bag. With no `operation`, the value is a browser data URL. With an upload operation, the application target stores the PNG in its chosen database or file storage and returns the displayable URL written to the value. The same queue tracks progress and an uncertain upload can be checked before proceeding.

```python
pane.dataSetter(".imageQueue", Bag())
pane.imageUploader(value="^.image", storepath=".imageQueue", operation="save_image")
```

Set `cropWidth`, `cropHeight`, `outputWidth` and `outputHeight` to positive integers with matching crop/output aspect ratios. PNG, JPEG and WebP input is accepted through selection or file drop; output is PNG. The original and framing are retained while the component is mounted. An existing value can be edited if its URL permits canvas access (CORS); after a reload it is the source image. Clear changes the value and does not delete an application-owned file.

Beside the rotate and zoom controls, **Crop** shows the whole image with a dashed rectangle: drag it to move, drag one of its eight handles to resize, or use the arrow keys. The rectangle keeps the crop aspect ratio and stays inside the image. **Apply** frames the selected area and returns to the frame with rotation 0; **Back** leaves the frame unchanged. `screenCapture=False` hides **Capture screen**.

In the crop dialog, drag to move the image, Shift-drag vertically to zoom, and Alt-drag vertically to rotate. On touch, use one finger to move or two fingers to move, pinch and rotate. The focused preview responds to arrow keys for movement.

A trackpad pinch over the crop frame changes zoom. In browsers exposing gesture scale and rotation, the trackpad gesture also rotates. Availability depends on the browser; Alt-drag and the rotation handle remain available.

Alt plus two-finger trackpad scrolling over the crop frame rotates the image without a click, including in browsers that do not expose native trackpad rotation. Ordinary scrolling is unchanged.

Drag the rotation or zoom handle beside the preview for direct adjustment; focused handles also respond to arrow keys.


The optional `contextPath` on `uploader` or `imageUploader` identifies an application-owned Data Bag shared by files in that component. At the start of each preparation, its current contents are sent to the upload operation as `metadata["context"]`, separate from the file’s `metadata["fields"]`. For example, the application can set the saved record ID in that Bag before enabling automatic upload. Without `contextPath`, the context is an empty mapping. A configured path must resolve to a Bag. The context is client input, not host identity.

When the page has an attached device provider with the `camera` capability, `imageUploader` also offers **Take photo**. Capture uses the existing device camera command; the resulting photo opens in the same crop dialog and is saved using the component’s configured destination. Cancellation or a failed capture preserves the current image. The application explicitly attaches `BrowserCameraProvider` for browser capture; it does not replace an already attached provider. Browser capture needs a secure context and camera permission.

Where the browser exposes screen capture, **Capture screen** opens its screen, window or tab picker. One frame is captured and the stream is stopped before the same crop editor opens. The frame uses the configured crop aspect ratio and follows the same browser or application destination on confirmation. A secure context and browser/operating-system permission are required; cancellation preserves the current image.


### Reusable attachment manager

`attachmentManager` composes the shared upload queue with application endpoints. Supply `storepath` and `contextPath` Bags, a bound `ready` flag, `operation` for upload, and `listMethod`, `readMethod`, `removeMethod` for application endpoints. While `ready` is false, files stay queued in the browser. On save, update the context Bag before setting `ready` true. `selectedPath` can bind an application form to the selected upload row’s metadata.

The list endpoint receives `context` and returns a Bag whose node labels are opaque attachment IDs and whose `caption` attributes are display text. Read and remove receive `context` and `selected`. Read returns a Bag with `kind` (`text`, `image`, `message`, or `link`) and a corresponding `text`, `src` or `href` value. A `link` result can also carry `filename`; the preview then shows a link with a `download` attribute. A list node can carry a non-empty `href` attribute and an optional `download` attribute; the item then shows a Download link next to its caption. Use `href` on the list node when the URL is known at list time. Use `kind: "link"` from read when the endpoint computes the URL at read time, for example a signed or temporary URL. The application builds each URL and owns its authorization. The remove endpoint returns true after deletion; a false result retains the selection and reports an error. Applications own record access, storage and transaction behavior. Changing context clears the previous displayed selection and ignores late results.

<a id="gc-105-visual-editor"></a>
## Visual Source editor

`VisualEditor` composes the existing frame, trees, menus, fields and upload widget.
It edits live Source; it is not a second renderer. Install the component collections
in the environment as usual, then compose it in Python:

```python
from gramlot import Page as BasePage, SourceImport, VisualEditor, upload

class Page(BasePage):
    def main(self, root):
        VisualEditor(root, datapath="__editor", height="100dvh")

    @upload
    def import_source(self, metadata):
        return SourceImport()
```

The page's Logic module delegates to `VisualEditorLogic` from `@gramlot/gramlot`.
The gallery's **Examples → Tools → Visual editor** supplies a complete
Python/JavaScript pair. Ordinary environment collections remain available; the
heavy external editors are still loaded only when needed.

Open **Catalogue** and choose one root in [gramlotCatalog](500-catalog.md).
Use **Gramlot** for widgets, **HTML** for native elements and **SVG** for
vector graphics. To add a circle, first drag `svg` onto `pageRoot`, then
drag `circle` onto that SVG node. Switching roots keeps the current query.

The catalogue uses installed widget metadata and the destination's child metadata.
Drop a widget onto Source; only required values are asked before creation. Select
an existing node to edit its properties. Inputs in the preview remain editable;
commands and links are intercepted for selection. Source/Data trees share the
actual Bags. Editor UI state lives under `__editor`, omitted from Data inspection.
Use distinct editor IDs/datapaths and data roots for independent editors.

The workbench uses a DevTools-style desktop density: a 30 px command bar, 32 px
activity rail, 240 px initial sidebar, and 24 px tree/property rows. Search remains
rounded and sits above each tree. Tool controls, tab strips, forms and catalogue
spacing are compact; panels remain resizable and detachable. Density overrides
are scoped to editor tools, so they do not shrink authored canvas widgets. Color,
focus and selection continue to follow the selected Gramlot theme.

Limit the available tags with `VisualEditor(..., catalogue="html")` or an explicit
list such as `catalogue=["div", "a", "img"]`. Omission keeps the full catalogue.
Lists use exact Source tag names and include `div` for the fixed pageRoot.
The HTML scope follows the HTML grammar, excludes runtime components and
`webcomponent`, and retains plain controls such as `html_button`. SVG dialects
and Data/controller declarations are not part of this HTML-only scope.

The scope is checked recursively before insertion, clipboard paste, imported
Source, AI edits and code preview. Rejection identifies the offending tag/path
and preserves the current page. Configure the upload target with the same scope,
for example `return SourceImport(catalogue="html")`; the client checks it again
before mounting. This constrains tags, not arbitrary scripts or attributes: open
trusted Source only. Editor tools remain available regardless of canvas scope.

The **Styles** and **More attributes** tabs use the same compact, inspector-like
attribute table: **Attribute** and **Value** columns, with a **+** command in the
header. Only attributes present on the selected node occupy rows. Styles shows
style contributions recognized by the renderer and widget style metadata; More
attributes shows all node attributes. Both views share values and stay synchronized.

Press **+** to open a new row, enter any valid attribute name and its value, and
choose a scalar type when needed (string by default). **Enter** or **✓** applies
the new row; **Escape** or **×** cancels it. Existing values apply on change;
**×** beside an existing value removes that attribute. Add styles such as
`border_radius` and `margin_top`, HTML attributes such as `href` or `src`, custom
names such as `kpress_slot` and `data-*`, or binding strings such as `^page.title`.
Names are not limited to the widget's declared parameters.

Addition uses the inspector's scalar conversions; writes still pass destination
metadata and renderer validation before changing live Source. Duplicate names
and stale edits are rejected. `_meta` is hidden; non-scalar values remain read-only.
Attributes use normal Source serialization, including its null semantics, and
unedited attributes and child nodes are preserved.

New resets the edited Source/Data. Download and Copy Source export one `.grmlt`
file (GC-101 §205): the pageRoot Source block, then the page Data block when the
Data is not empty. The file holds no collections, Logic or editor state, and never
`__editor`. Open uses SourceImport and the shared uploader (5 MiB maximum); it reads
the file with `read_grmlt`/`readGrmlt`, then replaces the Source and the page Data.
A file without a Data block empties the page Data. A malformed file leaves the
design and the Data intact.
Only open trusted Source: its page behavior may execute. Clipboard errors are
reported; there is no alternate clipboard path.

The named branch Clipboard is distinct from Copy Source. Open it from the left
rail, or drop a Source branch directly onto its Clipboard icon even while the
panel is closed. The icon and panel accept only this editor's Source branches:
drop moves, Option/Alt at drop copies. Both ask for a name; Save branch stores the
snapshot before a cut removes the original, and Cancel preserves it. Select a
saved entry and destination, then Paste branch (F9), or drag the entry onto Source.
Repeated paste retains the entry and its authored bindings; destination metadata
and nodeId validation still apply. Cut branch uses F8. Standard clipboard shortcuts
remain native. Entries survive New/Open within the session, but not reload, and
are excluded from .grmlt exports.

The properties, Source/Data and optional Code regions can detach; closing the
floating restores their DOM without rebuilding content. Moving a Source branch
inside another node is a different operation and rebuilds the moved control.

Code editing requires an explicitly configured host document. It starts read-only;
Save checks revision and syntax, and Preview executes only saved Page.main. It
neither installs that page's RPC endpoints/companion Logic nor converts Source
back to Python/JS. Optional chat is application-owned and does not save files
implicitly. See the adapter guides for the host boundary.

### Host-owned documents

Delegate the page Logic to `VisualEditorLogic`. The host calls
`loadSource(node, {source, filename})` with `.grmlt` text to open a stored document, reads
`currentSource(node)` to save the `.grmlt` text of the edited page, then calls
`markSaved(node)` only after its storage operation succeeds. Loading uses the same
shape, catalogue and renderer validation as upload; a rejected load preserves the
Source, filename, selection and modified state. A successful load resets selection
to pageRoot, clears the Source search and marks the document clean.

`.modified` belongs to the editor Data subtree: it is false after initial mounting,
a successful load or `markSaved`, and true after page Source changes, including
nested attributes, text, insertion, removal and AI edits. Selection, editor UI
state and sample Data changes do not affect it. New creates an unsaved document;
Download and Copy Source do not acknowledge host persistence. “Unsaved changes”
remains visible until the host marks the document saved.

`editor.toolbar` is the extension point for host commands. For example:

```python
editor = VisualEditor(root, catalogue="html", file_commands=False)
editor.toolbar.menuline(caption="Save", action="saveTemplate")
```

`file_commands=False` (`fileCommands:false` in JavaScript) hides the standard
New/Open/Download/Copy Source command group. The host's `saveTemplate` Logic owns
its storage request, calls `currentSource(node)` for the payload and `markSaved`
after success. The host must guard against a concurrent edit while saving: if
`currentSource(node)` changed since the submitted payload, do not clear `.modified`.
There is no automatic save, storage backend or close/navigation prompt in core.

### Isolated canvas styles

Pass `canvas_css=["body { background: white; color: #222; }"]`
(`canvasCss` in JavaScript) to render the canvas in its own iframe document.
Omit the option to retain the ordinary editor canvas. CSS strings are stylesheet
text, not URL descriptors; the host owns retrieval of external stylesheets.
`setCanvasCss(node, texts)` replaces the styles at runtime; an empty list clears
the site styles while retaining the isolated document.

Selectors including `html` and `body` apply inside that document without styling
the editor panels. The iframe uses the same Source, Data and NodeBindings, not a
copied page model. On first isolation the presentation is rebuilt in the new
document realm; subsequent CSS replacements retain the controls. Existing
collections are registered in that realm, so later Source inserts and page loads
continue to render components. Selection and native input bindings remain active.
Styles live in editor state and are not included in the exported `.grmlt` Source.
This is style isolation for trusted pages, not an execution/security sandbox.

### Sample Data for template previews

Use `data_root` to give the canvas a dedicated Data subtree. Populate it with
ordinary Data declarations; the Data tree shows that subtree and omits unrelated
host/editor state:

```python
root.dataSetter("preview.page.title", "Example site")
root.dataSetter("preview.texts.nav_home", "Home")
editor = VisualEditor(root, data_root="preview", height="100dvh")
```

Inside that page, bind template text to `^.page.title` or `^.texts.nav_home`.
The leading dot makes these paths relative to the page's `preview` datapath.
Absolute bindings such as `^page.title` still address the actual Data root:
for an existing template using those paths, keep the default `data_root=""`
and populate `page.title` / `texts.nav_home` there. The editor never rewrites
bindings when choosing a Data root. The sample Data goes in the Data block of the
`.grmlt` file; the publishing host supplies its own values.

Known limits: scalar metadata editors do not cover every object/callback type;
undo/redo and sibling reordering are not implemented. WebKit automatic bottom
region sizing remains a documented layout issue. WebKit cannot read uploaded
Files in a file-origin Worker in the qualified environment; Chromium file export
and WebKit HTTP use the shared uploader without an alternate transport.


<a id="gc-105-selector-caption-field"></a>
### Choosing a database selector's caption

```python
pane.dbSelect(value='^.state', table='invc.state', caption_field='code')
```

`caption_field` chooses the record field used as its displayed text. It also
accepts a Data binding, for example `caption_field='^.state_caption'`. The selected
identifier stays in `value`; `selectedCaption` receives the resulting text.
Omitting the parameter uses `db.caption_field(table)`. The default endpoint
searches the caption by prefix, then by containment if necessary. A custom
`select_method` receives the same `caption_field` parameter.

For a filtered list use `condition="$state=:state", condition_state="^.state"`.
The default endpoint accepts equality tests joined by `AND`. It binds values
separately. Set `weakCondition=True` to repeat an empty search without this filter.
For ordering use comma-separated field names and prefix descending fields with
`-`. Filtering choices does not restrict access to records. The application must
authorize the requested table and fields.

The widget sends `select_qs` for text or `select_id` for a stored key. A custom
endpoint returns `rows` (records), `identifier` (key field name) and `caption`
(display field name). For `auxColumns`, include `columns` and `headers` in display
order, even for empty results. Use the actual result keys in `columns` and in
each record. With Asqueel, `auxColumns='@state.name'` displays `_state_name`.
Use `selected__state_name='.state_name'` to copy its value to Data. A null
value keeps its key. Hidden fields alone do not add display columns.

<a id="gc-105-selectable-labels"></a>
## Selectable labels

`lbl` is a fixed caption. Add `lbl_values="name:Name,email:Email"` and
`lbl_value="^search.field"` to make it a menu: captions are visible, codes go to
Data. Both attributes accept reactive bindings. An unbound `lbl_value` stays in
Source. Choices use the existing unique comma-separated `code:caption` syntax.
The shared renderer Labelbox provides this for HTML, components and groupBox;
changing the label never replaces the content. The searchBox uses it for its
external column label. Menu behavior and styles are shared; the small chevron
inherits the label color and size. Disabled or read-only content disables its label menu.
