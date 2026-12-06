# Data binding and controllers

Document ID: **GC-097**.

<!-- The sections moved here from Writing pages keep their block IDs and anchors. -->

This guide covers the Data of a page and its connection to the Source: pointers,
initial values, formulas and controllers, named logic, bound controls, buttons and
the lifecycle of a branch. Page structure is in [Writing pages](095-writing-pages.md);
calls to the server are in [Calling the server](098-server-calls.md) and
[Remote content and lazy Data](099-remote-content.md).

The Binding and Controllers families of the gallery of
[gramlot-examples](https://gramlot-examples.readthedocs.io/en/latest/) show each
section in Python and JavaScript.

<a id="gc-095-040"></a>

## 040 · Data and pointers

Each page instance has one Data Bag, `app.data`. It is the same Bag as
`app.src.builder.data`. Paths written by the author never contain the internal
`_root_` wrapper segment; a user Data field named `main` is ordinary data. Gramlot
owns one subscription to the Data and routes each change to the declarations that
use the changed path.

An HTML attribute or a node value can hold a pointer to a Data path:

| Form | Meaning |
| --- | --- |
| `'^.name'` | Reads the value and reacts when it changes |
| `'=.name'` | Reads the value when the declaration runs; a change does not trigger it |
| `'==expression'` | Inline JavaScript expression, compiled only by the page runtime in the browser and evaluated at each projection of the node |
| `'^.name?color'` | Pointer to the `color` attribute of the Data node at `.name` |

A path starting with `.` is relative to the `datapath` of the enclosing branch.
A change of the Source or of the context registers the affected pointers again.

**Symbolic paths.** A path can start from a symbolic origin. Gramlot resolves it
in Python and JavaScript with the same rules, in the legacy GenroPy order:

| Origin | Resolves to |
| --- | --- |
| `#FORM` | the datapath of the first ancestor with `formId` or `form=True` |
| `#ANCHOR` | the datapath of the first ancestor with `_anchor` |
| `#<nodeId>` | the datapath of the node with that `nodeId`; an unknown `#name` is a `nodeId` |
| `#DATA.a.b` | the absolute Data path `a.b`; `#DATA` alone is an error |
| `#WORKSPACE` | the private area of the nearest ancestor with `_workspace`, at `_gramlot.workspace.<name>` |
| `#ROW.field` | the field of one row of the nearest ancestor with `storepath` (below) |

Example: `value='^#FORM.customer.name'`. `?attr` is kept on every symbolic path:
`'^#FORM.customer.name?color'`.

`#WORKSPACE` keeps state that belongs to one component instance and that the
author may read or bind. The name of the area is the `_workspace` string, or the
`nodeId` for `_workspace=True`, or a name derived from the tag and the Source path
of the node. Name the workspace when a Python Source and the browser must share
it. `_workspace_path` on the same node replaces the area with that path, resolved
from the node.

`#ROW` has a meaning only where a component supplies a row: the row key (the
label of the row node). It gives `<storepath>.<key>.field`, or
`<storepath>.<key>?field` with `rowMode='attributes'`. A grid formula parameter
`formula_k='=#ROW.factor'` reads the `factor` field of each evaluated row. In a
grid column `edit` option, `=#ROW.field` and `^#ROW.field` resolve to the edited
row, e.g. `edit=dict(placeholder='^#ROW.name')`. Without
a row, for example as `^#ROW` on a Source node, it is an error.

**Named children.** `#<origin>/<childpath>` walks Source nodes by their
`childname` attribute, as legacy `getChild`: a name finds the nearest descendant
with that `childname` (a named node hides its own descendants), `parent` goes up
one node and `#<symbol>` is resolved from the current node. `#/<childpath>`
starts from the nearest ancestor with a `nodeId`. Example:
`'^#FORM/parent/#FORM.pkey'`. Datapath aliases of the legacy are not available.

A change of the node that a symbolic origin names, such as its `datapath` or its
`childname`, registers the affected pointers again. When a change leaves a
pointer without its origin (the `nodeId` removed or renamed, the `childname` changed), the
change raises an error and the pointer keeps no registration; the return of the
origin restores it.

Gallery lessons: *Pointers* (with `#ANCHOR` and parent paths) and *Variable datapath*.

```python
panel = root.div(datapath=".customer")
panel.h2("^.name")                      # shows customer.name
panel.input(value="^.name", live=True)  # edits customer.name
```

**Variable datapath.** `datapath='^.foo'` makes the value stored at `.foo` the
datapath of the branch. When `.foo` changes, every relative path of the branch
changes and its registrations are redone. An empty value gives a null path.
Gramlot implements this rule in `absDatapath` of `GramlotBuilderBagNode`, which
also keeps `?attr` on symbolic paths. Builder and Bag are not modified.

**Attributes ending in `_path`.** An attribute whose name ends in `_path`, such
as `destination_path` or `result_path`, holds a bare path without `^` or `=`. If
the author writes a pointer there, the symbol is removed and a `console.warn`
appears once per declaration. A name ending in `path` without the underscore,
such as `foopath`, is an ordinary attribute. `datapath` follows its own rule
above.

<a id="gc-095-045"></a>

## 045 · Choose where initial Data comes from

| Situation | Use |
| --- | --- |
| Local interface preference, such as a preview color or selected tab | `default` for `value`, or `default_<attribute>` on its bound declaration. Defaults fill missing/null Data only. |
| Sample dataset accompanying `foo.py` or `foo.js` | `foo_data.tytx`: a serialized Data Bag loaded by the host before rendering. |
| Data computed by the server | An endpoint, `dataRpc`, or `dataRemote`, depending on when it is needed. |
| A Source fragment explicitly installs a Data value | `dataSetter`; its declaration is consumed after writing. |

Do not initialize every field with a setter. An empty bound field can start empty;
a record normally arrives from the server. Defaults do not replace existing
Data, including `False`, zero and the empty string. See [defaults](#gc-095-050)
and [page companions](095-writing-pages.md).

### Explicit installation writes: `dataSetter`

```python
dataSetter(destination_path, value=None, **attr)
```

`dataSetter` writes an initial value into the Data. It replaces the legacy
`data(path, value)` declaration. There is no alias. `root.data(...)` raises an
error that names `dataSetter` and `html_data`. On any other Source node `data` is
the genro-builders property that returns the Data Bag; it does not declare a value
and a call does not raise that error. The HTML5 `<data>` element is written
`html_data(...)`, in Python and JavaScript: `root.html_data("one", value="1")`
gives `<data value="1">`.

In JavaScript the parameters go in one object:
`root.dataSetter({destination_path: '.settings.caption', value: 'Orders'})`. The
same rule holds for `dataFormula` and `dataController`; JavaScript has no
positional form for these parameters.

```python
def main(self, root):
    root.h1("^.settings.caption")
    root.dataSetter(".settings.caption", "Orders")
    root.dataSetter(".settings", None, theme="light")   # attributes only
    root.dataSetter(".filters", {"year": 2026, "tags": ["open"]})
```

- `destination_path` is a Data path, relative or absolute. It does not accept
  `?attr`: a `destination_path` with `?` is a validation error.
- `value` is optional. The remaining keyword arguments become attributes of the
  Data node.
- A Python `dict` or a plain JavaScript object becomes a `Bag` using the default
  recursive population. Nested dictionaries and lists, including dictionaries
  inside lists, become Bags too. This preserves the logical content: sequence
  order and scalar leaf values stay the same; empty nested containers become
  empty Bags. In the example, both `filters` and its `tags` child are Bags.
- A list passed directly as `value` remains a literal list. A JSON string passed
  directly remains a string: `dataSetter` does not parse JSON.

**Typed values.** A `value` keeps its type: a Decimal, a date, a time and a Bag
travel in the Source with their TYTX type and arrive in the Data as the same
typed value. Both languages write the same Source:

| Type | Python | JavaScript |
| --- | --- | --- |
| Decimal (`N`) | `Decimal("12.75")` | `createDecimal('12.75')` |
| Date (`D`) | `date(2026, 10, 17)` | `new Date(Date.UTC(2026, 9, 17))` |
| Time (`H`) | `time(9, 30)` | `new Date('1970-01-01T09:30:00Z')` |
| Date and time (`DHZ`) | `datetime(2026, 10, 17, 9, 30, tzinfo=timezone.utc)` | `new Date(Date.UTC(2026, 9, 17, 9, 30))` |
| Bag | `Bag()` from `genro_bag` | `new Bag()` |

A JavaScript `Date` is typed by its content: midnight UTC is a date, a time on
1970-01-01 is a time, any other instant is a date and time. A JavaScript page
imports `Bag` and `createDecimal` from `@gramlot/gramlot/page`. The server runs
`main` of that module and the browser imports it for its `Logic`; in the browser
the import map resolves only this name, and the runtime exports the same names as
the server entry point, so the module loads in both
([Classes and hosts](090-classes-and-hosts.md#gc-090-024)).

**Installation order.** For the initial Source, and for every branch inserted
later, all `dataSetter` declarations of the branch are installed before its DOM
is built. They run in document order, including a `dataSetter` nested after a
visual sibling. An element declared before a `dataSetter` therefore shows the
final value at the first render. For the same path, the later declaration wins.
Duplicate declarations produce no warning.

**Null values (rule R1).** Only during installation:

- a non-null value is written; the later one wins;
- a null value on an existing path leaves the value and applies the attributes;
- a null value on a missing path creates the path with null and the attributes.

So `dataSetter('x', 7)` followed by `dataSetter('x', None)` leaves 7. Writes at
run time are not affected by R1.

`value` and the attributes are stored as written: `'^y'`, `'==a+b'` and
`'a${b}'` stay strings. A computed value comes from `dataFormula`.

Each processed `dataSetter` is removed from Source immediately after its Data
write. Its binding and nodeId registration are released before removal; the renderer
ignores the setter's deletion event. Other Source observers can still see that event.
The Data remains, including a Bag payload transferred without copying. A rebuild or
thaw cannot reinstall a consumed declaration. This applies to initial pages, remote
fragments and local insertions through the same installer. A null destination (Q7)
is consumed without a write. A failed write propagates its error; existing Data
writes are not rolled back. Controllers remain in Source and retain their lifecycle.
Gallery lesson: *Setters and defaults*.

<a id="gc-095-050"></a>

## 050 · Build-time defaults and data defaults

A declaration can give a default to its own pointers:

- `default` and `default_value` give the default of the `value` pointer;
  `default_value` prevails over `default`;
- `default_<attr>` gives the default of the pointer in attribute `<attr>`;
- `attr_<name>=v` sets the attribute `<name>` on the Data node of the control's
  `value` (or `src`). `v` can be a pointer.

Defaults are applied after all `dataSetter` declarations of the branch, and only
on empty paths. Null and a missing path count as empty. `false`, `0` and the
empty string are values. A default never overrides a `dataSetter`, even one
declared later.

`attr_*` follows the legacy rule. It applies only if the Data node of the
`value` exists, and without an emptiness check. It applies after the node's own
defaults, so a default that has just created the Data node receives the
attribute.

```python
root.input(type="number", value="^.font_size", default_value=14)
root.input(value="^.price", attr_dtype="N")   # dtype='N' on the Data node .price
```

These are **build-time defaults**: parameters of the page structure, such as a
font size or a colour. They are not the defaults of application records. Most
page Data arrives after construction, in a cycle of loading (for example from a
remote call), editing, saving and loading again. When a user inserts a new
record, a "newrecord" is loaded, and the record defaults belong to it. Forms,
records and newrecord are not provided, so the core offers only build-time
defaults. Do not use them to model record defaults. Gallery lesson: *Setters and
defaults*.

<a id="gc-095-055"></a>

## 055 · Formulas and controllers

```python
dataFormula(result_path, formula=None, func=None, **params)
dataController(script=None, func=None, **params)
```

- `dataFormula` computes a value and writes it at `result_path`. `result_path`
  does not accept `?attr`.
- `dataController` runs code; the code writes Data itself.
- `func` names a registered logic method (section 060). This is the recommended
  form.
- `formula` and `script` hold inline code (section 065).
- A declaration uses either `func` or inline code: both together are an error.

Keyword arguments with `^` trigger the declaration; with `=` they are only read.
The legacy form `dataFormula('.total', 'a + b', a='^.a', b='^.b')` keeps working
as inline code. Gallery lessons: *Formula* and *Controller*.

Control attributes:

| Attribute | Effect |
| --- | --- |
| `_if`, `_else` | If `_if` is false, `_else` runs when present, then execution stops |
| `_init` | Runs once, before the DOM is built |
| `_onBuilt` | Runs after the first successful build |
| `_onStart` | Runs when the page is ready; a number is a delay in ms; `true` and `0` mean no delay; a negative or non-finite number is an error |
| `_delay` | Debounce in ms; the last call wins |
| `_timing` | Repeats every given number of seconds |
| `_userChanges` | Runs only when the changed path is the registered path itself; changes of a containing path or of a path below it are skipped |

`_init`, `_onBuilt` and `_onStart` accept `true`, `false`, null or a number; any
other value, a pointer included, is an error naming node and attribute.

`_userChanges` separates edits from the loading of a whole structure. It does not
distinguish the user from the program. Removing the declaration stops its timers.

<a id="gc-095-060"></a>

## 060 · Named logic

Named logic is the primary way to attach behavior. A logic module that has logic
methods exports a class called `Logic`. Its methods are copied into a group of the
page instance. A module without `Logic` has no logic methods.

```python
class Page(BasePage):
    js_requires = "business"

    def main(self, root):
        root.input(type="number", value="^.price")
        root.dataFormula(".discounted", func="business.discount", price="^.price")
        root.dataFormula(".total", func="add", a="^.a", b="^.b")
```

```javascript
// _resources/business.js
export class Logic {
    discount(kwargs) { return round(kwargs.price * 0.9); }
}
function round(x) { return Math.round(x * 100) / 100; }   // private to the file
```

```javascript
// orders.js: the page module, with the page's name. The JavaScript page uses Page and
// Logic; the Python page orders.py beside it takes Logic only.
import {Page as BasePage} from '@gramlot/gramlot/page';

export class Page extends BasePage {
    main(root) { root.dataFormula({result_path: '.total', func: 'add', a: '^.a', b: '^.b'}); }
}

export class Logic {
    add(kwargs) { return kwargs.a + kwargs.b; }
    reset(node, kwargs) { this.page.logic.business.discount(kwargs); }
}
```

- The page logic is the `Logic` export of the page module: `orders.js` for the
  JavaScript page, and `orders.js` beside `orders.py` for the Python page, whose
  `Page` export stays unused. A separate companion `orders_aux.js` that exports
  `Logic` is also accepted; a page with both raises an error. Use the companion when
  the JavaScript `Page` imports server-only modules: the page module is imported by
  the browser too, so all its imports must resolve there. A page module without
  `Logic`, also beside a Python page, gives no logic methods: write `Logic` only when
  the page has methods. A misspelt export (`logic`) is not an error at load; it shows
  when a `func="..."` looks for its method, and the error names the method and the
  resources of the group.
- The page logic's methods live in `page.logic`. Each name in `js_requires`
  becomes a group: `page.logic.business`. A name with `/` becomes a nested group.
- `func='business.discount'` calls a group method; `func='add'` calls a
  method of the page logic.
- A formula method is called as `method(kwargs)` and returns the value. A
  controller method is called as `method(node, kwargs)`.
- `kwargs` contains the resolved author attributes, plus `_node`, `_triggerpars`,
  `_reason` and, for a button, `_evt` and the `button_*` arguments. Control
  attributes (`destination_path`, `result_path`, `func`, `formula`, `script`, `_if`,
  `_else`, `_init`, `_onStart`, `_onBuilt`, `_delay`, `_timing`, `_userChanges`) are
  not in `kwargs`.
- Inside a method, `this` is the group and `this.page` is the page instance.
- The same resource found at several levels fills the same group, from the
  generic to the specific; for the same method name the specific one wins.

These cases are errors: a `Logic` class with an explicit constructor; a method
named `page` or named like a child group; a missing name. A missing name never
falls back to inline code. State lives on the group or on the page, assigned by
the methods.

Named logic works under a Content Security Policy without `'unsafe-eval'`.
[Classes and server adapters](090-classes-and-hosts.md#gc-090-030) describes
resource lookup and file layout. With `GramlotFileServer`, which the current
adapters and the gallery use, only the page logic exists (the `Logic` of `foo.js`,
or `foo_aux.js`), and its methods are the root group: `func='add'`. A dotted name
such as `business.discount` needs a `js_requires` group, that is a `GramlotServer`
with a resource system, which comes with genro-kajenn. Gallery lesson: *Named
logic*.

The same method name registered twice in the same group: the last registration
wins. The page logic registers after the `js_requires` names.

<a id="gc-095-065"></a>

## 065 · Writing Data from code and inline code

Code writes Data through the methods of the Source node. Gramlot adds no
separate set of operations.

| Method | Effect |
| --- | --- |
| `node.GET(path)` / `getRelativeData` | Reads a value |
| `node.SET(path, value)` / `setRelativeData` | Writes and triggers reactions |
| `node.PUT(path, value)` | Writes without triggering reactions |
| `node.FIRE(path, value=true)` | Triggers even with an equal value, then resets the path to null silently |
| `node.FIRE_AFTER(path, value=true, delay=10)` | Fires after `delay` ms; 10 ms is the legacy default. A call cancels the fire still pending for the same absolute path, also one scheduled by another node, so rapid calls give one fire. Returns a function that cancels this call |
| `node.watch(watchId, conditionCb, action=null, delay=200)` | Calls `conditionCb` every `delay` ms. If it is already true, runs `action` at once; otherwise the first poll that finds it true stops the watch, then runs `action`. A second `watch` with the same id replaces the first. With a null `action`, a `conditionCb` that returns false runs until `unwatch` |
| `node.unwatch(watchId)` | Stops the watch `watchId` of the node |
| `node.fireNode(runKwargs={})` | Runs now the provider of the node (`dataFormula`, `dataController`, `dataRpc`, `dataRemote`), with `runKwargs` merged over its arguments; `_reason` is `fireNode`. A node without a provider is an error |

`watch`, `unwatch` and `fireNode` keep their legacy names and signatures. The watches
of a node stop when the node closes, as its `FIRE_AFTER` timer does; a node
outside the Source, or without an open binding, has no such cleanup and `fireNode` does nothing
on it.

In the browser every Source node is a `GramlotBuilderBagNode`, in a
`GramlotBuilderBag`. These Gramlot classes extend Builder's `SourceBagNode` and
`SourceBag`. `GET`, `SET`, `getRelativeData` and `setRelativeData` are Builder's.
Gramlot's node class provides the silent `PUT`, the `FIRE` that marks its write
for the Data router, `FIRE_AFTER` with its timer tied to the node, `watch`,
`unwatch`, `fireNode` and `absDatapath`. Builder and Bag are not modified.

**Inline code** is allowed but discouraged, and may be deprecated. `formula` and
`script` strings are compiled only in the page runtime in the browser, with
`this` bound to the Source node:

```python
root.dataController("this.SET('.count', 0)", _fired="^.reset")
```

No server compiles code: not the Python `GramlotServer`, the JavaScript
`GramlotServer`, the `GramlotWorkerServer` nor the DevTools panel. A page with
inline code needs `'unsafe-eval'` when its server sets a Content Security Policy.
Under a policy without it, the browser refuses the compilation and Gramlot raises an
`EvalError` that names the node and the attribute and points to named logic or to
the permissive profile ([Classes and server adapters](090-classes-and-hosts.md#gc-090-035)).
The error covers every inline declaration: `formula`, `script`, `_if`/`_else`, `==`,
`action` and `connect_on<event>`. Gallery lessons: *Inline expressions* and *Node
methods*. The file exported by `@gramlot/gramlot-serverless` allows
`'unsafe-eval'`, so inline code runs there too.

Inline code runs only as written in the Source the page receives: `main`, a remote
Source, or a `GramlotBuilderBag` given to `startSource`. Write it in `main` or in the
method of a remote Source, as a literal string. These are errors that name the node
and the attribute ([Classes and server adapters](090-classes-and-hosts.md#gc-090-035)):

- a code attribute changed by page code after the start, or a node with inline code
  inserted in the live Source: its text is not run. Code that must change at run time
  belongs in named logic;
- inline code built from data: a code attribute that holds a pointer
  (`formula='^.code'`) is refused when the Source is received. Data reaches inline
  code as parameters (`a='^.a'`), never as text;
- an attribute with the form of an HTML event handler (`onclick='…'`): write
  `connect_onclick` instead;
- a `javascript:` URL in `href`, `src`, native form `action` (`html_action`), `formaction` or `xlink:href`, written or
  from Data.

A `script` element's executable text and URL must be literal Source. Pointers,
pointer transforms and `==` expressions cannot supply its text, `_text` or URL,
including through a Data node's `_wdg`. In the browser, literal script content and
URLs are activated when Source is received; replacing them later is refused.

An `iframe` whose `srcdoc` comes from Data gets `sandbox=""`: the HTML is shown and
runs nothing, no script, form, popup or access to the page. `srcdoc` comes from Data
when it is a pointer (`srcdoc='^.preview'`), a `==` expression or an explicit
pointer template, or when the node value is a pointer, whose datum can carry
`srcdoc` in its `_wdg`. A literal `srcdoc` gets no `sandbox`. A `sandbox` written in
the Source is kept as written: `sandbox='allow-scripts'` lets the HTML run scripts,
and is the way to turn the rule off ([Classes and server adapters](090-classes-and-hosts.md#gc-090-035)).

```python
pane.dataFormula(".total", "price * quantity", price="^.price", quantity="^.quantity")
pane.button("Save", action="this.FIRE('.save')")
pane.span("x", connect_onclick="this.SET('.clicked', true)")
```

**Legacy macros** (`GET .a`, `SET .a = v`, `PUT`, `FIRE`, `FIRE_AFTER`, `$1`)
are accepted only by a deprecated compatibility preprocessor for inline code. It
uses the legacy regular expressions and translates to `this.GET(...)`,
`this.SET(...)` and the matching methods; `$1` becomes `arguments[0]`. Like the
legacy, it also translates a macro inside a string or a comment. A
`console.warn` appears once per declaration and shows the new form. Code already
written as `this.SET(...)` passes unchanged and without warning. The `PUBLISH`
macro is an error: use `gramlot.publish` ([Writing pages](095-writing-pages.md#gc-095-115)).

<a id="gc-095-070"></a>

## 070 · Bound controls and reactive attributes

`value='^path'` binds an HTML form control to a Data path in both directions. The
Data representation of each control:

| Control | Data value | Boundary behavior |
| --- | --- | --- |
| text, textarea (and `password`, `email`, `url`, `tel`, `search`) | string, or null shown empty | an empty string is kept; a Data change during an IME composition is shown when it ends |
| number | finite number, or null | an empty field writes null; an invalid draft stays in the DOM and writes nothing, never `NaN` |
| range | finite number, or null | the browser clamp writes nothing |
| select (single) | string, or null | a missing option selects nothing and leaves the Data unchanged |
| select (multiple) | array of strings, `[]` included, or null | null selects nothing; no delimiter strings; any other value is an error |
| date, time, month, week, datetime-local | string in the lexical form of the browser control, or null | no `Date` object, no time-zone conversion |
| color | string as serialized by the browser | a browser normalization writes nothing |

`hidden` and `file` inputs have no adapter; checkbox and radio are below; button
inputs keep the browser behavior. An input type the browser does not know behaves
as text. A literal or `=` value sets the control and never writes. A literal
`value` (neither `^` nor `=`) is also written as the control's default:
`defaultValue` for an input, the text for a textarea, so a form Reset restores the
value written in the page. A `^` value sets the property only. Select, checkbox and
radio keep the default of their authored `selected` or `checked` attribute.

- `live=False` is the default: the Data is written on `change`. `live=True`
  writes on every `input`, for text, textarea, number and range. Select, color
  and the temporal types always write on `change`.
- A correction written by a controller is shown on the control that produced the
  edit. Other attributes bound to the same path update while the user types.
- Changing an input's `type` uses its native setter and keeps the element and
  binding. For example, password → text retains focus and the uncommitted draft.
  A different value contract updates only the internal binding adapter. The browser
  can sanitize the displayed value for the new type; this never rewrites Data.
- Changing native input/select `multiple` also uses its setter, keeping the
  element, options and binding. A multiple select still needs an array or null;
  changing mode does not convert Data. Email drafts and selected files survive.
- Changing a radio's `group` keeps the widget and binding, but resets the writable
  boolean Data of the moving radio and both affected groups to `false`. Other
  forms/pages remain independent; an unchanged group does not reset selections.
  Literal and read-only values have no writable Data path and are not rewritten.

In `<input type="password">`, the **HTML tag** is `input` and the **input type** is
`password`. Changing the input type is different from replacing the HTML tag with
`textarea`. Native browser limitations still apply: selection is not available
for every input type, and a file input cannot receive a nonempty value from code.

Gallery lessons: *Native editing*, *Checkbox and radio*, *Style and visibility*
and *Bound SVG*. The input components of [Components](105-components.md) use the
same binding with their own Data values.

**Checkbox:** `input(type='checkbox', value='^.flag')` holds a boolean. Data
receives only `true` or `false`, never `'on'`.

**Radio:** `input(type='radio', group='size', value='^.small')`. Each button
has its own boolean. When the user chooses a button, it becomes `true` and the
other buttons of the group become `false`. `group` produces the generated `name`
in the DOM, scoped to the page instance. More than one initial `true` in a group
is an error. A radio group bound to a single value is the component
`radioButtonText` ([Components](105-components.md#gc-105-005)).

**Reactive attributes:**

| Attribute | Effect | Null |
| --- | --- | --- |
| `style='…'` | `style` attribute, a string | removes `style` |
| `class='…'` | `class` attribute, a string | removes `class` |
| `visible=…` | `false` sets `style.visibility='hidden'`; the element keeps its space | the current `style` returns |
| `hidden=…` | HTML boolean attribute | as any HTML boolean attribute |
| style shortcuts: `style_*`, `color`, `width`, `background_*`, `font_*`, `margin_*`, `padding_*`, `border_*`, …; `rounded`, `shadow`, `transform`, `filter`, `transition`, `zoom`, `gradient` | one CSS property in the composed `style`; a shortcut wins over the same property in `style='…'` | removes that property only |
| `width`/`height` on `img`, `canvas`, `embed`; `width`/`border` on `table` | HTML attribute, not CSS, as in legacy GenroPy | removes the attribute |
| SVG presentation attributes | SVG attribute; no style shortcuts on SVG | removes the attribute |
| `data_*`, `aria_*` | `data-*`, `aria-*` attribute | removes the attribute |
| other HTML attributes | the attribute, as written | removes the attribute |

For `style` and `class`, a value other than a string or null is an error. The check
runs in the Python and JavaScript static renderers and in the live renderer, before
the attributes are composed, also on resolved pointers and on live `==` results;
the static renderers leave `==` expressions to the browser. A rejected live value
leaves the displayed attribute unchanged and does not undo the Data or Source write;
correct the value to resume the projection. The same check applies to SVG and to
literal `html_style`/`html_class` attributes. The value of a style shortcut is not
checked for a unit: `width=10` is written as `width: 10` and the browser ignores it, so
write `width="10px"`; the rule and its exceptions (`rounded` and a few other sub-keys) are in
[Themes and CSS](096-themes-and-css.md#gc-096-040). `style` as a Bag or dictionary and
`root.css()` are not supported; themes are described in [Themes and CSS](096-themes-and-css.md).

### Attribute templates and text masks

An explicit pointer template reads its leading Data value with `{}` and other
current attributes of the same Source node with `{name}`. For example:

```python
root.div("Preview", title="^.name:Customer: {customer}", customer="^.name")
root.p("^.name", mask="Hello, {}")
```

The title follows `.name`; `customer` remains a normal projected attribute.
Ordinary `${customer}` text is literal, including any preceding backslash. To
migrate `title="Customer: ${customer}"`, write the explicit pointer template above.
An unknown Source attribute is an error. `:=` evaluates an activated JavaScript
expression using typed slots; `:` only composes text. JavaScript template literals
inside scripts or `==` expressions retain normal JavaScript semantics. Section 130
describes templates and expressions in full.

`mask` formats node text using `{}` and never enables raw HTML. Live `format` uses
`gramlot.format` before applying the mask
([Writing pages](095-writing-pages.md#gc-095-125)). The old `%s` placeholder is not
interpreted. Widget `value` keeps an ordinary pointer without a suffix.

<a id="gc-095-075"></a>

## 075 · Buttons and events

A `dataController` nested in a `button` is the main way to handle a click:

```python
btn = root.button("Save")
btn.dataController(func="orders.save", total="=.total")
```

`button` renders the component `gramlot-button`, with an internal HTML button
([Components](105-components.md#gc-105-095)); `toggleButton`, `dropDownButton` and
`menuline` use the same command engine. `html_button` renders an HTML `<button>`
(below).

- The nested controller is an ordinary `dataController`: it also reacts to `^`
  pointers, `_init`, `_onStart` and `_timing`. The click is one more trigger.
- It receives `_evt`, `button_counter`, `button_shift`, `button_ctrl`,
  `button_alt` and `button_meta`. The counter lasts as long as the Source node,
  including across rebuilds.
- `action`, `fire` and `fire_*` are alternatives to the nested controller:
  - `action='…'` is inline code run on click, with `this` bound to the button
    node. It receives the current button attributes plus `event`, `_counter` and
    `modifiers`. The inline code rules of section 065 apply;
  - `fire='.path'` calls `FIRE` on `.path` at each click. The value is the
    modifier string (`'Shift'`, `'CtrlAlt'`, …), or `true` without modifiers.
    The Data node receives the attributes `modifier` and `_counter`;
  - `fire_<name>='.path'` calls `FIRE` on `.path` with the value `'<name>'`, for
    example `fire_save='.action', fire_close='.closing'`.
- A `dataRpc` nested in a `button` is a click mechanism like a nested
  `dataController`: the click calls the endpoint
  ([Calling the server](098-server-calls.md#gc-095-100)).
- A button has one mechanism only. Several `dataController` or `dataRpc` children,
  or any combination of nested controller, `action` and the `fire` family, produce
  an error. Several `fire_*` attributes on the same button all fire, in attribute
  order. `fire` together with `fire_*` is one mechanism: `fire` wins and the
  `fire_*` are ignored, as in the legacy chain. The `fire_*` attributes also
  write `modifier` and `_counter` on their Data nodes.
- `connect_on<event>`, for example `connect_onclick`, attaches a DOM event
  listener to any element. On a button it runs after the Gramlot mechanism.

**Rule R3.** For a `button` with a Gramlot mechanism:

- without a `type` written by the author, the framework sets `type="button"`; an
  author's `type` stays, and `type="button"` stays if the mechanism is removed
  later;
- the click calls `stopPropagation`, as in legacy;
- no `preventDefault`;
- a disabled button does nothing and does not count the click;
- without `_delay`, a click blocks the button for 200 ms, as legacy
  `'*pendingclick*'`. A double click runs the mechanism once. A `disabled` from the
  Source during that time stays;
- a button whose mechanism is a nested `dataRpc` stays blocked until the request
  of that node returns: answer, error, abort or timeout. A second click cannot send
  a second write;
- a blocked button keeps the focus. Its inner `<button>` gets
  `aria-disabled="true"`, not the native `disabled`. Click, Enter and Space do
  nothing until the block ends. A `disabled` from the Source sets the native
  `disabled`, as before.

A `button` without a mechanism runs nothing and lets the click propagate; a
`dataController` of a parent node is not its mechanism. A `button` never submits or
resets a form. `input` elements of type button, submit, reset and image, and
`html_button`, keep the browser behavior. `LightButton` is not provided. A
`menuline` has no 200 ms block: its click closes the menu.

Known effect: in a form with one text field and no HTML submit button, Enter submits
the form through the browser, and the mechanism of a `button` does not run.

Gallery lessons: *Button controller* and *Events*. A `connect_on<event>` value made
of dotted names (`group.method`) is named logic; any other value is inline code.
The event name is the text after `connect_on`, lower-cased.

`gramlot.dom` relates Source and DOM through two methods with the legacy names.
`getBaseSourceNode(domNode)` climbs the DOM to the first rendered element and
returns its Source node, or null. `getDomNode(sourceNode)` returns the element of
the node, or null for a fragment, a data element, a removed node or a node not
yet built. Gramlot adds no properties to DOM elements or Source nodes.

### Plain HTML buttons and delayed clicks

`html_button` is a distinct Source element that renders an HTML `<button>`. It
keeps the form submit and reset of the browser and event bubbling, without an
implicit `type`; its click runs no Gramlot action, ask, fire or nested controller. Use
`type="button"` when it should not submit a form; events use `connect_onclick`.
Declare `action`, `ask`, `fire` and `_delay` on `button`, not on `html_button`.

```python
form.html_button("Reset", type="reset")
pane.button("Run", _delay=300).dataController(func="run")
```

With a positive button `_delay` (milliseconds), each click restarts the wait.
One execution follows the last click, using its event and modifiers and the number
of clicks in that group: `_counter` for action and fire, `button_counter` for the
nested controller or RPC. The next group starts again at 1. Arguments are read
when the mechanism runs. With no delay or zero, each click runs at once and the
counter lasts as long as the node. An ancestor may supply `_delay`; a button's zero
overrides it. The delay runs before ask and before the click mechanism. A
provider's own `_delay` stays separate, for Data and message triggers. Explicit
event listeners still run at each click, without waiting. Removal, page disposal
or DOM detachment cancels pending work; a disabled button cannot deliver it. R3 and
the one-mechanism rule stay the same. Gallery lesson: *Plain and delayed buttons*.

<a id="gc-095-080"></a>

## 080 · Lifecycle order

For a branch that is not frozen:

1. validation of the whole branch, without effects;
2. `dataSetter` installation, in document order;
3. defaults;
4. registration of pointers, formulas and controllers;
5. `_init`, once per node;
6. DOM construction with the current values;
7. `_onBuilt`, after the first successful build;
8. `_onStart`: after page readiness for the initial Source; right after step 7
   for a branch inserted later.

This order applies to the initial Source, to `remoteSource` and to every branch
inserted into the Source. Observers already active see the `dataSetter` writes
synchronously; the new branch's formulas and controllers wait until steps 2 and 3
end. On error, the new registrations are closed; Data is not rolled back.

**Source changes during a build.** Each build runs from start to end. A Source
change made during a build is queued and runs after it, in arrival order. A
change to a node that is being built is ignored.

**Freeze.** Freeze suspends only structural rebuilding
([Writing pages](095-writing-pages.md#gc-095-030)). Elements already built inside a
frozen branch still react to Data changes. A branch inserted under a freeze runs
steps 1–5 at once; its DOM and `_onBuilt` wait for the thaw; `_onStart` waits for
the first build. A thaw performs one build of the current Source, without
installing Data again and without repeating `_init` or `_onStart`. Removing a
branch closes its registrations and timers, also under freeze. Gallery lesson:
*Freeze*.

**Cleanup.** Removing a Source node closes its bindings: providers, timers,
registrations, event listeners and pending requests stop, and the renderer removes
the DOM. Closing the page disposes the `Gramlot` instance and does the same for
the whole page.

- Handlers of a node removed under freeze do nothing: a control does not write
  the Data, a button and a `connect_on<event>` do not run.
- A callback that removes its own node runs to its end: a `SET` after the removal
  still writes. Only the Gramlot handlers stop: the `fire_*` loop, the radio peer
  loop and the listeners.
- A failing disposer does not stop the others. The renderer completes the removal
  and then throws the closing errors: one error as it is, several as an
  `AggregateError`.
- A first render that fails removes the records its children created before the
  error (listeners, controls, radio groups, references); the Data is not rolled
  back.

Gallery lessons: *End-to-end story*, from the first render to the close, and
*Lifecycle*.

<a id="gc-095-085"></a>

## 085 · Excluded declarations

These attributes produce an explicit error: `serverpath`, `dbenv`, `shared_id` and
every name that starts with `formsubscribe_`. The `PUBLISH` macro in inline code is
an error too. The same keys inside a user Data Bag remain ordinary data.

These legacy features are not provided, without a dedicated error: store, grid and
tree; form, record and newrecord; server synchronisation of Data; rich text
editing; asynchronous scheduling and transactions; the developer warning Bag.
`script` in the Source is the HTML5 element and is not evaluated.

<a id="gc-095-090"></a>

## 090 · Differences from legacy GenroPy and migration

Intended differences:

- `dataSetter(destination_path, …)` replaces `data(path, value)`, without alias.
- R1: a null `dataSetter` value keeps an existing value but applies its
  attributes. Legacy skipped the whole write, attributes included.
- All `dataSetter` declarations of a branch are installed before its DOM. Legacy
  prepared only a node and its direct children before building it.
- `destination_path` and `result_path` do not accept `?attr`.
- R3: a Gramlot button calls `stopPropagation` but not `preventDefault`, and gets
  `type="button"` when the author wrote none. Legacy called both and set no
  type (section 075).
- `css_requires` and `js_requires` need a `GramlotServer` with a resource system,
  which comes with genro-kajenn, part of Genro, the framework that succeeds GenroPy
  (built on Kajenn, Gramlot and Asqueel); `GramlotFileServer` and the current
  adapters raise an error for any name. When the same method name is registered
  twice in a group, the last registration wins.
- `data(...)` is not a declaration: `root.data(...)` raises an error naming
  `dataSetter` and `html_data`; on other nodes `data` is the Data Bag property. The
  HTML5 `<data>` element is `html_data(...)`.
- `name:media` in `css_requires` is an error.
- Combining a nested controller, `action` and the `fire` family on one button is
  an error. Legacy chained them (`action`, then `fire`, then `fire_*`) and also
  ran the nested controller.
- Datapath aliases (legacy `#<alias>` names declared on the page) are not available.
- No `sourceNode.domNode` or `element.sourceNode` properties: use
  `getBaseSourceNode` and `getDomNode`.
- `script` in the Source is the HTML5 element, without `dojo.eval`.
- Legacy macros work only through the deprecated preprocessor.

Migration from legacy pages:

- replace each `data(path, value, …)` with `dataSetter(path, value, …)`;
- `Page.css` (a list of URLs) stays; a stylesheet of the page alone can move to
  the same-name file `foo.css` beside the page;
- move inline controller code to named logic in the page module's `Logic` or in
  a `js_requires` resource;
- write Data with `node.SET(...)` and the matching methods instead of macros.

Check migrated pages for remaining `data(` calls.

<a id="gc-095-130"></a>

## 130 · Attribute pointer templates and expressions

Start with the simple cases; use an expression only when the result must keep a
type or call a function.

```python
# Text: the number 38 becomes the CSS length "38px".
pane.div(width="^width:{}px")

# Boolean: editing is disabled when draft is false.
pane.input(value="^name", readonly="^draft:=!{}")

# Text content: format the number, then wrap the formatted text.
pane.p("^amount", format="0.00", mask="Total: {} €")
```

The runtime reads the pointer up to the first `:` in the normal Data context.
Without a suffix it returns the original value. `:` applies a text template;
`:=` evaluates a JavaScript expression and keeps its result type. Further colons
belong to that template or expression. Data is never rewritten by this
transformation. A plain literal containing a colon does not become a pointer.

`{}` supplies the pointer value. `{name}` reads another attribute on the same
Source node, including its binding, without removing that attribute from its normal
projection. First the runtime brings all Source attribute inputs current;
references and projection reuse that same set of values. It never reads these
values from DOM attributes or computed CSS. Reactive `^` dependencies update the
result; `=` remains a read without its own subscription. Relative paths, symbolic
paths and Bag attribute selectors keep their usual addressing rules.

```python
pane.div(width="^width:{}{unit}", unit="^settings.unit")
pane.div(title="^name:Customer: {}")
```

For a tooltip that needs formatting, the expression-local `_F` calls this page's
`gramlot.format`. It uses the same options and locale and time-zone precedence as
[formatting](095-writing-pages.md#gc-095-125); it does not install a global
function.

```python
pane.p("Hover here",
       title="^amount:=_F({}, {pattern: '0.00', mask: '{} €'})")
```

The first `{}` is a typed expression argument. The quoted `'{} €'` stays the mask
passed to the formatter. Data values are passed as arguments, never pasted into
JavaScript code. Expressions use the inline compiler, the Source activation rules
and the Content Security Policy requirements of inline code (section 065);
templates do not require JavaScript evaluation. `_F` is also available in the `==`
expression form.

A template returns null if its leading value or any required slot is null or an
empty string. Use `{?}` / `{?name}` to admit an empty string explicitly; null still
blocks the whole result. Zero and false are valid, and whitespace is not trimmed.
A missing Data path follows the null behavior. A missing Source attribute or a
circular attribute dependency raises an error rather than inventing a value.
Expressions receive typed null and empty strings and decide their own result.

```python
pane.div(title="^name:Customer: {?}")  # "" → "Customer: "; null → null
```

Suffixes are not allowed in the `value` of HTML inputs, textareas, selects and
components. Keep ordinary value bindings for editing; no inverse conversion is
defined. Node text uses `format` and `mask`, as above. Other attributes, including
live `datapath` and computed `*_path` attributes, use the same read-then-transform
rule, followed by the destination's checks. Data-path segment names use letters,
digits and underscore; dots and addressing operators remain path syntax.

Python authoring sends the same Source declarations as JavaScript authoring. Static
Python and JavaScript rendering resolve templates from the available Data;
expressions stay inert until the page starts in the browser. The Python static
renderer does not resolve variable contexts. Ordinary `${name}` text is literal; use explicit
pointer suffixes for interpolation. Gallery lesson: *Pointer templates and
expressions*.

Placeholder tokens in expressions are recognized outside quoted strings, template
literals, comments and regular-expression literals. An empty object or a shorthand
object such as `{name}` conflicts with the placeholder syntax: write explicit object
members when an object is intended. Template braces must form supported slots;
there is no escape for a literal brace.


<a id="gc-095-155"></a>

## 155 · Source identity spelling

Source identity is `nodeId` in both authoring languages:
`pane.div(nodeId="editor", id="editor-dom")` in Python and
`pane.div({nodeId: 'editor', id: 'editor-dom'})` in JavaScript.
Lookup remains `builder.node_by_id("editor")` / `builder.nodeById('editor')`.
Symbolic pointers such as `^#editor.value` address Source identity; DOM `id`
is separate and does not establish a Source identity.

When migrating from `node_id`, update declarations, direct attribute reads/writes
and named metadata templates to `nodeId`. Regenerate saved Source: no alias or
automatic conversion is supplied. Update Builder Python, Builder JavaScript,
Gramlot and its examples together. System callbacks `_onCalling`, `_onResult`,
`_onError` and namespaced `node_label`, `node_position`, `target_id` are unchanged.


<a id="gc-095-160"></a>

## 160 · Data bound to another store: `dataBinder` and `connection`

`dataBinder` keeps a client Data branch (`destination_path`) and a branch of a store
(`server_path`) in step, in both directions. Without `connection`, the store is the
page's server `PageStore`, reached through its WebSocket.

`connection` names another store, reached through a browser `MessagePort`. The
name is a literal; the port is registered under that name by JavaScript code with
`gramlot.rpc.registerConnection(name, port)`. A binder declared before its name is
registered waits for the port. Registering a new port under the same name moves
every binder of that name to it: each binder receives a new snapshot that replaces
its branch.

```python
pane.dataBinder(destination_path="target.data", server_path="data", connection="target")
```

```javascript
pane.dataBinder({destination_path: 'target.data', server_path: 'data', connection: 'target'});
```

The other end of the port serves its Bag with the same protocol as the
`PageStore`: a snapshot at subscription, then the changes of the branch. A change
written by one binder reaches the other binders of the same branch, not its writer.
Values travel as TYTX text; resolvers of the served Bag are never run, and a
resolver node arrives with its cached value. When the other end closes, the binders
stop and the copy keeps its last values. `gramlot.rpc.unregisterConnection(name)`
releases the port; the binders wait for the next one.
`gramlot.rpc.connection(name).state` reads the state of a connection: `waiting`
without a port, `open`, or `closed` after the other end closed it.


<a id="gc-095-165"></a>
## 165 · Sharing a server branch across pages

A Python PageStore can bind one local path to a branch of another PageStore with
`bind_path(path, target, target_path, authorize=check, writable=False)`. Ordinary
browser `dataBinder` declarations continue to address the local path. They receive
an initial snapshot and subsequent changes through their existing WebSocket;
using the same path spelling in two independent page stores does not share data.

Resolve the target through `self.shared_store(("application", room_id), factory)`
in a PageStore opened by GramlotServer. The factory returns a PageStore, started
once by the server. Keys are nonempty tuples of nonempty strings, selected by
server application code after authorization, never directly by a client binder.
The registry is process-local, bounded by `max_pages`, and lasts until explicit
`GramlotServer.close_shared_store(key)` or server shutdown. It is not persistence,
replication or automatic recovery after a restart. A multi-process host needs a
separate shared-state backend before this registry can serve a cross-process room.

The required `authorize()` callable checks the current page's access. It is checked
at binding, subscription, client writes and target deliveries. A denied delivery
clears the local branch and detaches it; revocation is observed on the next check,
not by a background membership monitor. Application code may call `unbind_path(path)`
for immediate removal. `is_path_bound(path)` reports whether the binding remains.
Client writes are denied by default, including replacing an ancestor that contains
the protected branch. `writable=True` forwards writes within the bound branch to
the target. Overlapping local bindings and binding cycles are rejected.

Server writers modify the target Data Bag, not the local mirror. Use `target.lock`
when a host invokes concurrent operations; sharing a key does not serialize an
application's read/compute/write sequence automatically. Closing a page releases
its bindings without closing the shared target; closing the target clears all
bound branches. Typed Gramlot Source survives the normal TYTX transport.

For a shared chat, bind only its message branch and keep requests, feedback and
responses page-local. `ChatPageStore.conversation_messages(chat_id)` selects the
authoritative message Bag and `conversation_authors()` supplies the user and
responder labels. Serialize processing in the shared store's lock. Reset semantics
and application authorization remain the application's responsibility.


<a id="gc-095-175"></a>

## 175 · Data of another page: `dataSubscriber`, `publish_paths` and `copy_paths`

A page can receive the changes of a Data path of another page of its family: its
parent page or one of its child pages. The changes go through the frame connection
of [Writing pages §115](095-writing-pages.md#gc-095-115). No server and no WebSocket
are necessary. `dataBinder` (§160) is a different element: it binds a branch to a store.

### The element `dataSubscriber`

`dataSubscriber` writes in `destination_path` the value and the attributes of the
path `ext_path` of another page. The changes go one way: from the other page to
this page.

```python
pane.dataSubscriber(".labels", "shared.labels", parent=True)
pane.dataSubscriber(".record", "form.record", iframe="detail")
pane.dataSubscriber(".any", "shared.any", iframe="*")
pane.dataSubscriber(".one", "shared.one", pageId=child_page_id)
```

```javascript
pane.dataSubscriber({destination_path: '.labels', ext_path: 'shared.labels', parent: true});
pane.dataSubscriber({destination_path: '.record', ext_path: 'form.record', iframe: 'detail'});
pane.dataSubscriber({destination_path: '.any', ext_path: 'shared.any', iframe: '*'});
pane.dataSubscriber({destination_path: '.one', ext_path: 'shared.one', pageId: childPageId});
```

One attribute names the other page. An element without one of them is an error.

| Attribute | Page |
| --- | --- |
| `parent=True` | The parent page: the page of the frame parent or of the opener. |
| `iframe="detail"` | The page in the iframe with that HTML id. JavaScript code can give the Source node of the iframe. |
| `iframe="*"` | Each child page. |
| `pageId` | The child page with that page id. |

The two paths have different rules:

- `ext_path` is a literal absolute path of the Data of the other page. A relative
  path, an attribute suffix (`?name`) and a `#` reference are errors.
- `destination_path` is a path of the Data of this page. It can be relative to the
  `datapath` of the node. An attribute suffix is an error.

The page receives the current value of `ext_path` when the two pages connect. A
path with no value sends nothing until its first value. An element made after the
connection receives the current value too. A change below `ext_path` goes to the
same relative path below `destination_path`. A deletion removes the node.

### `publish_paths` and `copy_paths` of an iframe

The parent page can name the paths that the page in an iframe receives. Two
attributes of `iframe` do this:

- `publish_paths`: the parent page sends the changes of these paths. The page in
  the iframe writes nothing: its subscribers of `ext_data_change` receive the records.
- `copy_paths`: the parent page sends the changes of these paths. The page in the
  iframe writes each change at the same path of its Data. It needs no declaration.

```python
pane.iframe(src="/detail/", id="detail",
            publish_paths="shared.a, shared.b", copy_paths="app.settings")
```

```javascript
pane.iframe({src: '/detail/', id: 'detail',
             publish_paths: 'shared.a, shared.b', copy_paths: 'app.settings'});
```

Each value is one string of literal absolute paths, separated by commas. A list
is an error. Gramlot reads the two attributes when the page in the iframe connects.
They are not attributes of the HTML element. When a component opens the page of an
iframe in a browser window, that window receives the paths of the iframe.

### The record and the topic `ext_data_change`

Each change is one publication of the topic `ext_data_change`. Its payload is the
record of the change:

| Field | Value |
| --- | --- |
| `path` | The path of the change in the page that sends it. |
| `evt` | `ins`, `upd_value`, `upd_value_attr`, `upd_attrs` or `del`. |
| `value` | The value of the node. |
| `attr` | The attributes of the node. |
| `index` | The position of the node when the change gives it, otherwise `null`. |

A page can subscribe to the topic. The subscriber receives the record, and reads
the page that sent it in `metadata.pageId`. Gramlot writes the record in the Data
before the subscribers run.

```javascript
gramlot.subscribe('ext_data_change', (record, metadata) => {
    console.log(metadata.pageId, record.path, record.evt, record.value);
});
```

These rules apply to each record:

- One change gives one record for each page, also when the page receives more than
  one path that contains the change. The record has the outermost of these paths,
  or the path of the change below it.
- A record of a path above an `ext_path` or above a copy path has the whole branch.
  The page writes the part at its own path. When the branch has no value at that
  path, the page removes its local value.
- A change that a page receives from another page does not go back to that page.
- `dataSubscriber` and `copy_paths` need pages of the same origin.
- Values travel as TYTX text.
