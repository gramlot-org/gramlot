# Inputs

Document ID: **GC-410**.

<a id="gc-410-start"></a>
## Start here

Use a component when you need typed values, shared labels, validation or choices. Use `html_input` when you want the native HTML tag. Both participate in Source/Data bindings; a component adds its own parameter and editing contract.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-inputs).

`^` paths are relative to the containing datapath when they start with a dot. Put interface defaults in `default`; load record values into Data. Do not rebuild a control when its value changes.

For typed fields, incomplete text belongs to Source editing state; Data retains the last typed value. A parseable value can be invalid under validation rules: the form tracks the error and blocks saving. See [form editing state](340-components-and-collections-guide.md#gc-340-110) and [field behavior](105-components.md#gc-105-040).

`dbSelect` and `dbComboBox` use `table` on a `DbPage`. The host supplies the database. Set `select_method` to name an application endpoint. Searches send `select_qs` and identity lookups send `select_id`. A Worker can supply its own values through a custom JavaScript endpoint.

[Local choice filters](095-writing-pages.md#gc-095-choice-filter) use a synchronous Logic predicate in `filter`. Only the predicate receives stripped `filter_*` arguments. Reactive changes narrow the original query results without RPC or selection writes.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

## Choose the value contract before the appearance

Use `textbox` for a single string, `textBoxArea` for multiline plain text and
`passwordbox` for masked text. All bind their value to Data; password masking is
only visual and does not encrypt that value. `checkbox` stores a Boolean, including
when `mode="switch"` changes its appearance. A single `radioButton` also stores a
Boolean: its Source-scoped `group` clears the other member values. In contrast,
`radioButtonText` stores the chosen option code in one string, and `checkBoxText`
stores comma-separated codes, or null for no selection. Their captions are not
record values. Use `cols` to arrange these inline option groups; `checkBoxText`
also offers `popup=True`, Bag options and complete remote option lists. See [native variants](105-components.md#gc-105-040)
and [multiple choices](105-components.md#gc-105-065).

`filteringSelect` is for a closed local set, `callbackSelect` for a set supplied by
a named browser Logic method, and `comboBox` for suggestions that also allow free
text. Local `values` uses `code:Caption` pairs. The constrained selectors store a
code; `comboBox` stores the caption/text itself, including unlisted text. A query
in a constrained field is an editing draft and never becomes Data merely because
`live=True`. The callback receives `_querystring` or `_id` and returns
`{rows, identifier, caption}`, synchronously or as a Promise. It matches the query;
the control discards obsolete replies. Selection can use mouse or keyboard;
Escape cancels the draft, and an arbitrary unmatched caption remains invalid.
See [choice editing](105-components.md#gc-105-055) and
[free text suggestions](105-components.md#gc-105-060).

To narrow an open list without another lookup, use the
[local choice filter](095-writing-pages.md#gc-095-choice-filter). For example,
`filter="matchesWeather", filter_weather="^.weather"` passes each candidate
and the current weather to a browser Logic method. Changing weather leaves
the selected key and caption intact. Set `maxResults="^.maxResults"` to show
only the first matching records, independently of the provider's `limit`.
The clear action does not count toward the cap. A filter with no matches
shows a message. The clear button on editable nullable fields resets Data
to null. Remote suggestions show a pending status and time out after 12
seconds. Type again to retry.

Use `pane.remoteSelect(value="^.place", select_method="searchPlaces", lbl="Place")`
for [RPC choices without a database](095-writing-pages.md#gc-095-170).
In JavaScript use `pane.remoteSelect({value:'^.place', select_method:'searchPlaces', lbl:'Place'})`.
The required endpoint receives `limit` (10), `ignoreCase` (true) and exactly one
of `select_qs` (filter text, empty to list choices) or `select_id` (initial or
externally assigned key). Return `{"rows":[{"id":0,"name":"Pine Bay"}],"identifier":"id","caption":"name"}`.
The last two fields name the key and text columns. Return an empty rows array
for no matches. Keep keys unique and preserve their type, including zero.
The default search delay is 200 ms. Click a result or press Enter on the
highlighted row to commit. A matching draft alone cannot change the key.

`dbSelect` and `dbComboBox` obtain remote suggestions through `select_method`,
which defaults to `dbSelect` on a `DbPage`. `dbSelect` stores the selected key (text or integer),
while `dbComboBox` accepts free text. `caption_field` controls display separately
from identity; `selectedCaption`, `selectedRecord` and `selectedCb` expose the
selection contract. Database query features require the relevant server
integration. A file-only export cannot execute a Python endpoint or provide a
database integration; a JavaScript Worker endpoint may supply its own values. Authorize access to the table and fields in the host.

`numberTextBox`, `dateTextBox` and `timeTextBox` separate localized editing text
from typed Data. Numbers use finite real values by default; `dtype="L"` requests
safe integers and `dtype="N"` exact Decimal support. Dates are civil `D` values,
times civil `H` values; formatting does not change them into strings. Incomplete
or unparseable drafts retain the last typed Data value. Enter/change/blur commits
valid text, `live=True` commits valid input as it is entered, Escape restores the
accepted value, and clearing writes null. `dateCalendar` edits the same date type
inline; `dateTextBox` provides its calendar popup unless `calendar=False`.
`workdate` sets the reference day for relative date editing, not the field value.
Set `period_to=".end"` to accept periods too: the start becomes the value and the
end is written to that relative Data path after acceptance. Invalid drafts write neither bound.
See [typed editors](105-components.md#gc-105-045) and
[calendar interaction](105-components.md#gc-105-070).

`colorpicker` uses the browser's color chooser and stores a color string.
`horizontalSlider` and `verticalSlider` store numbers within `min`, `max`, `step`.
The native range also corrects finite incoming Data to that grid through a plain
reactive value pointer; controls sharing a path need compatible ranges. This
correction is independent of `live`. Native range keyboard details can vary by
browser. Use `disabled` to lock radios, colors and ranges: native `readonly` does
not lock those controls. Text, password, multiline, color and range controls commit
on change by default and on input with `live=True`.

Bind `value="^.field"` within the intended datapath, load record values into Data,
and reserve `default` for interface defaults. Labels (`lbl`, `lbl_position`) and
`validate_*` are shared field services, not persistence. Parseable values can still
fail validation and block form saving. `editingStatus` presents the nearest shared
editing session's errors and changes; it requires that session and creates neither
a record store nor a save implementation. See [editing sessions](340-components-and-collections-guide.md#gc-340-110),
[validation](105-components.md#gc-105-076) and the parameter contracts below.

## Choose a component

- [`editingStatus`](#gc-410-editingstatus): Use `pane.frameForm(frameCode="customer", datapath=".customer", store="memory")`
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

Changes and validation feedback from the nearest Source form state.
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

Changes and validation feedback from the nearest Source form state.

Collection: **inputs**. Browser element: `gramlot-editing-status`.

[Field behavior, typed values, choices and validation](105-components.md#gc-105-040).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-editingstatus).


**Data contract.** Reads the nearest shared editing session's errors and baseline-relative changes. It declares no value binding or separate change journal.


**Interaction and events.** Errors and Changes open live reports. Selecting an entry asks the session to focus the Data path and closes the report on success. There is no public report callback.


**Composition.** Place this leaf within a Source scope that provides a shared editing session. Its internal report controls take no Source children.


**Limits and lifecycle.** Mounting without a session raises an error. A field that cannot be focused leaves a notice without changing the grid filter. Disconnecting releases the session subscription and closes the popup.

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `''`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
These editors moved to the standard system tools collection:

<a id="gc-410-660"></a><a id="gc-410-multivalueeditor"></a>
- [`multiValueEditor`](505-systools.md#gc-505-multivalueeditor)
<a id="gc-410-665"></a><a id="gc-410-bagnodeeditor"></a>
- [`bagNodeEditor`](505-systools.md#gc-505-bagnodeeditor)
<a id="gc-410-670"></a><a id="gc-410-bageditor"></a>
- [`bagEditor`](505-systools.md#gc-505-bageditor)
