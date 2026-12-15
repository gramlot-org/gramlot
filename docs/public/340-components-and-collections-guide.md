# 340 · How components and collections work

**Page-authoring rule:** GramlotServer automatically provides every packaged
standard collection to every site's Page base, in Python and JavaScript. Do not
import `gramlot.collections.*` or repeat `gramlots = [...]` for these collections.
Write component declarations directly. Explicit imports and collection declarations
are for custom additions and for the optional core collections `typst` and `barcodes` (§050). A missing standard component is a server/package defect,
not a reason for a one-off page import. The packaged inventory drives grammar and
bootstrap resources; it does not scan installed packages. External engines load on
first use in hosted pages. File exports embed the required resource bytes.

Document ID: **GC-340**.


Standard prepared collections need no declaration. Add custom collections once
with the host `collections` option, or use `Page.gramlots` for page-specific additions.
Read this guide when you need to **create, package or deliberately override** a
component. It describes the implemented contract; experimental plans and past
release decisions are kept in internal documents.

- Sections 005–030 explain Source, component instances and metadata.
- Sections 035–065 cover packaging and bootstrap resources.
- Sections 070–085 explain extension and replacement.
- Sections 090–105 cover lifecycle, troubleshooting and verification.

Collection generation is a development tool. Follow the installation prerequisites
in §045 rather than assuming a generator package is available on npm.

<a id="gc-340-005"></a>
## 005 · Start with three different objects

Consider this Python declaration:

```python
pane.textbox(value="^.name", lbl="Name", live=True)
```

There is no Python `Textbox` instance behind that call. The Builder recognizes a
name in its grammar and adds a typed node to **Source**. Source describes what
should exist. When the browser receives it, Gramlot creates an instance of the
component associated with that name and connects it to **Data**.

| Object | What it holds | Where it is used |
| --- | --- | --- |
| Component definition | Name, DOM tag, parameters, base, mixins and implementation factory | Authored in JavaScript; inspected during generation; activated in a browser |
| Source node | One occurrence, its parameters, pointers and children | Authored by a Builder; serialized and rendered |
| Browser component instance | The actual control and transient presentation; application state stays in Source/Data | Created in the destination document; connected to Data by the runtime |

Calling `pane.textbox(...)` twice creates two Source nodes and eventually two
component instances. Both instances use the same definition. They share Data
only when their bindings deliberately resolve to the same path.

A **collection** groups definitions, their dependencies, CSS, assets and optional
command registrations. A prepared collection also has a Python descriptor and
verified browser files. It is the unit selected by `Page.gramlots`.

<a id="gc-340-010"></a>
## 010 · Two phases: preparation and page execution

```text
JavaScript collection → generator → Python descriptor + grammar + browser assets
Python Page → typed Source → browser runtime → component instances ↔ Data Bag
```

**Preparation happens when developing the collection.** The generator imports
its JavaScript definitions without a DOM, exports the effective grammar, bundles
browser code and resources, and writes an importable Python package. You do not
maintain a second handwritten Python declaration for every component.

**Execution happens for every page.** The host reads the selected Python
collection descriptors, makes the packaged browser resources available, and gives
Python the grammar. The browser loads those resources before starting Source.
The component implementation runs there, not inside the Python Builder.

A Python application consuming an already prepared package needs that package and
the appropriate Gramlot environment. It does not need Node or the generator.
The collection developer does need them.

<a id="gc-340-015"></a>
## 015 · Builder, grammar, Source and Data

The grammar answers questions such as “does `searchbox` exist?”, “which parameters
are declared?” and “which children are allowed?”. The Builder uses it while
constructing Source. Source is a typed Bag tree, not a string of HTML and not the
browser DOM. `dataSetter` and controllers create no visible control. A setter is consumed
after writing Data and leaves Source; a controller remains to handle later events.

Data is a separate Bag. A component's `value="^.query"` is a declaration that the
runtime resolves against the node's Data context. The literal `"^.query"` is not
assigned to the native input's value.

For an existing `textbox`, under `datapath="form"`:

1. `value="^.name"` resolves to `form.name`.
2. The runtime reads that Data value and calls the component's value-writing hook.
3. An accepted user edit is read through the component's value-reading hook.
4. The shared binding machinery writes Data and updates other bound consumers.
5. A label or `disabled` binding can update without reconstructing the input.

`^` is reactive; `=` reads without subscribing. A plain reactive value pointer is
what enables a two-way editor to write back. A literal is a value, not a writable
Data destination. Component values do not accept the presentation transforms
used by labels and other read attributes.

A grammar default and a rendered default are different things. The Builder does
not insert all descriptive defaults into each Source node. The component's
parameter projection supplies defaults when the runtime receives no authored
value. Therefore an omitted attribute may be absent from Source and still have a
default in `element.parameters`.

<a id="gc-340-020"></a>
## 020 · What a component definition contains

`defineComponent` and `defineCollection` are exported by
`@gramlot/gramlot/components`. Importing them does not register browser tags.

| Field | Meaning |
| --- | --- |
| `name` | Builder authoring name, such as `searchbox` |
| `tag` | Custom-element tag, such as `acme-searchbox` |
| `base` | Factory receiving the destination realm's `HTMLElement` and returning a class |
| `extends` | Parent descriptor in place of `base`, as in [specializing a component](#gc-340-075) |
| `css` | Static technical CSS text appended inside the open shadow root |
| `mixins` | Ordered class-transforming functions, each with parameter metadata |
| `parameters` | The concrete component's parameter declarations |
| `implementation` | Factory receiving the composed base class and returning the final class |
| `subTags` | Builder child-content rule; default is no declared children |

Names and tags are separate identities. Authoring names contain letters and
numbers and start with a letter. Builder lookup is case-insensitive; underscores
are not alternative spellings. DOM tags follow the custom-element naming rules.
Collection names do not automatically namespace authoring names: a collection
called `acme` does not turn `searchbox` into `acme:searchbox`.

The definition is a descriptor, **not a constructor**. Do not write
`new Searchbox()` or `class Special extends Searchbox` when `Searchbox` is the
return value of `defineComponent`. Class composition happens through the factories.

Other descriptor fields, such as `dataScope`, `command`, `sourceContext`,
`dragSource`, `childParameters` and `presentationDefaults`, connect
specific component families to existing runtime capabilities. They are not
switches that implement a feature automatically. A simple input needs none of
them; a container, editor or command surface must satisfy its owning runtime
contract before opting in.

A container has two structures to consider: its declared Source children and its
private browser implementation. `subTags` authorizes Source children; it does not
create a shadow DOM slot or arrange those children. The implementation must
provide the corresponding presentation. Private input/label/wrapper elements
inside a component are not extra authored Source nodes. Conversely, a toolbar's
menulines are actual Source children, not private button markup invented by the
component. Grammar, rendering and lifecycle must agree on that distinction.

<a id="gc-340-025"></a>
## 025 · Parameters are a contract, not just HTML attributes

```javascript
value: {dtype: 'T', nullable: true, binding: 'twoWay'},
placeholder: {
    dtype: 'T', qualification: 'intl_str',
    default: 'Search', binding: 'read', target: 'control'
}
```

`dtype` describes the accepted data type using TYTX's vocabulary; for example,
`T` is text and `B` is boolean. `nullable` adds null explicitly. `binding` records
read or two-way intent and allows the supported pointer forms in exported
metadata. These declarations feed both the portable grammar and runtime behavior.
They do not themselves implement parsing or a new editor commit policy.

`default` is the component default. `target: 'control'` is understood by
`NativeControl`: after values have been resolved, it projects the parameter to a
property of the inner control. It is not a universal DOM selector. A different
base must implement its own projection contract.

`childParameter: true` offers the parameter to the parent. When the parent
declares a child parameter of the same name in `childParameters`, its
`projectChild` receives the child's value, or the child's `default` when the
Source omits it. The child keeps the value for its own projection. A tile that
declares `aspectRatio` (16/9 by default) this way gives a trayPane parent its
shape. Without such a parent the flag has no effect.

`childParameters` declares the attributes that a parent reads from its direct
children. `childParameterPattern` is regular expression text for an open family
of child attributes, for example `splitter_<name>` and `drawer_<name>` of a
borderContainer region. `descendantParameters` declares the attributes that a
component reads from any descendant, for example `frameTarget` of a framePane.
These three fields are metadata for the widget reference and for tools. A
derived component inherits them.

`qualification: 'intl_str'` marks text for localization metadata. It does not
translate the string. Nor should a component author assume that an arbitrary
metadata key automatically becomes validation: for example, label positions have
an `enum` annotation and explicit runtime validation in `Labelbox`.

The exported grammar includes inherited parameters and their effective types.
Its open `**attr` allowance retains Gramlot's ordinary attribute/style support;
it is not a guarantee that every misspelled extra attribute will be caught.
There is also a recorded upstream Python limitation for some boolean-or-pointer
union signatures: nested regex validation is weaker than in JavaScript. Do not
rely on that discrepancy as an accepted input format.

### Component variants

Declare `variants` on the component definition. Each entry supplies a unique
name and optional default attributes. For example, a definition with an
`icon` parameter could include `variants: [{name: 'save', attributes: {icon: 'save'}}]`.
The exported grammar provides the values of the reactive text parameter
`variant`. Leave it unset for the base component. Keep the same authoring tag.

The renderer applies variant defaults before explicit attributes. A change of
variant must discard the previous defaults. Source retains the original
attributes and bindings. A component that can update its own structure may
implement `setVariant(newVariant, oldVariant)` using names or null. Without
that hook, the renderer rebuilds the component on a variant change. Keep state
that must survive reconstruction in Data.

A variant can change the layout inside the component's open shadow root.
For example, a component built on `Container` can arrange its control box
as a grid when the user selects `matrix`.

```javascript
variants: [
    {name: 'standard'},
    {name: 'matrix', css: '.control-box { display: grid }'}
]
```

Declare `css` as static stylesheet text in the JavaScript definition. The
instance appends it after its own styles before calling `setVariant`. Switching
to `standard` or clearing `variant` removes the grid rule. Other instances keep
their own layout. The Builder grammar carries names and default attributes
only. Keep shared colors and typography in the theme.

<a id="gc-340-030"></a>
## 030 · Base classes and mixins: metadata and methods

For a definition using `NativeControl`, `[Labelbox, FieldState]` and an
implementation factory, the runtime constructs:

```text
NativeControl(destinationWindow.HTMLElement)
    → Labelbox(Base)
    → FieldState(Base)
    → implementation(Base)
```

The metadata has a related but distinct composition rule:

1. Start with `base.parameters`.
2. Add each mixin's parameters in order. A name already present is an error.
3. Apply the concrete `parameters`. These may explicitly replace inherited
   parameter specifications.

Replacing a specification replaces that specification as a whole: include its
`dtype`, `binding` and other required properties, not only a changed `default`.

Methods follow JavaScript class inheritance. An outer mixin or implementation can
override a method. Use `super` to preserve the responsibilities of earlier layers.
Overriding `projectAttributes` without calling the base can silently lose label,
readonly or disabled handling. Keep and return the remaining attributes for the
outer renderer to project.

The current public primitives are `NativeControl`, `ChoiceGroup`, `Labelbox` and
`FieldState`. Several built-in families use additional internal bases and helpers;
their presence in source code is not a promise that they are exported extension
APIs. `FieldState` presents invalid/pending state; adding it alone does not add the
full validation engine used by built-in editors.

<a id="gc-340-035"></a>
## 035 · A complete small component

Create `ui/searchbox.js` in the collection-authoring project:

<!-- example-file: ui/searchbox.js -->
```javascript
import {
    defineComponent, NativeControl, Labelbox, FieldState
} from '@gramlot/gramlot/components';

export function searchImplementation(Base) {
    return class extends Base {
        createControl() {
            const input = this.ownerDocument.createElement('input');
            input.type = 'text';
            return input;
        }
        readControlValue() {
            return this.control.value;
        }
        writeControlValue(value) {
            const text = value ?? '';
            if (this.control.value !== text) this.control.value = text;
        }
    };
}

export const Searchbox = defineComponent({
    name: 'searchbox',
    tag: 'acme-searchbox',
    base: NativeControl,
    mixins: [Labelbox, FieldState],
    parameters: {
        value: {dtype: 'T', nullable: true, binding: 'twoWay'},
        placeholder: {
            dtype: 'T', default: 'Search', binding: 'read',
            qualification: 'intl_str', target: 'control'
        }
    },
    implementation: searchImplementation
});
```

This is a text editor with a search-oriented default. It does not execute a
search, contact a server or own application Data. That behavior belongs to the
page's controllers/Logic or a separately specified reusable service.

`NativeControl` calls `createControl` during construction and supplies the wrapper,
control identity, disabled/readonly projection and editing integration. The two
value hooks bridge browser state and the shared binding adapter. Comparing before
assigning prevents unnecessary text/caret replacement. Displaying null as empty
does not write an empty string back until the user commits an edit.

Because the inner control is a text input, the existing `live` contract applies:
`change` by default and `input` when `live=True`, with the shared composition
handling. There is no second listener writing Data in this component.

Creating DOM here is appropriate: this is reusable component implementation.
Python application code continues to describe Source.

<a id="gc-340-040"></a>
## 040 · Put it in a collection

Create `ui/acme.js`:

<!-- example-file: ui/acme.js -->
```javascript
import {defineCollection} from '@gramlot/gramlot/components';
import {Searchbox} from './searchbox.js';

export default defineCollection({
    name: 'acme',
    components: [Searchbox],
    css: [new URL('./acme.css', import.meta.url)],
    assets: {searchIcon: new URL('./search.svg', import.meta.url)},
    registerCommands(gramlot) {
        const group = gramlot.commands.registerGroup('acme', {
            author: 'Acme',
            description: 'Document commands'
        });
        group.register('save', {
            label: 'Save', icon: '↓', publish: 'save',
            tooltip: 'Save the current document'
        });
    }
});
```

Create `ui/acme.css`:

<!-- example-file: ui/acme.css -->
```css
acme-searchbox {
    display: block;
    max-width: 28rem;
}
```

Create `ui/search.svg` as a small example packaged asset:

<!-- example-file: ui/search.svg -->
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
  <circle cx="10" cy="10" r="6" fill="none" stroke="currentColor"/>
  <path d="m15 15 6 6" stroke="currentColor"/>
</svg>
```

The named asset is included to demonstrate packaging; the sample component does
not display it. `collection.assets.searchIcon` is a `URL` for reusable browser
code that needs it. Declaring an asset does not automatically insert an image or
change a command icon.

Top-level collection CSS styles the custom-element host and ordinary light DOM.
It cannot select arbitrary elements inside the component's shadow root. Inner
styling belongs to the component or to its supported CSS custom properties.
`lbl_*` and `box_*` are additional documented projection channels for `Labelbox`.

During preparation CSS entry points are bundled, local `@import` and referenced
files are included, and named assets are emitted with content-derived filenames.
URLs are relocated in the generated artifact. Author declarations use local
`new URL(..., import.meta.url)` values, not host-specific public paths.

The command hook is executed at build time against a registry and again for each
page at activation. Keep it deterministic and confined to command registration:
no DOM, network request, Data reads or business action. The `save` definition
supplies metadata and a publish topic; it does not save a record by itself.
Python receives the generated command catalogue, but does not author it.

<a id="gc-340-045"></a>
## 045 · Generate the Python-facing package

Use a project with an ESM `package.json` (`"type": "module"`), a Python environment
containing this development version of `gramlot`, and project-local installations
of the matching `@gramlot/gramlot` and `@gramlot/builder` source packages. The latter
currently lives at `tools/gramlot-builder` in the core repository. Node major 22,
24 or 26 is required. This is a development setup prerequisite, not an instruction
to install an unpublished npm version.

Create `gramlot.build.json`:

<!-- example-file: gramlot.build.json -->
```json
{
  "output": "./src",
  "collections": [
    {"entry": "./ui/acme.js", "pythonPackage": "acme_ui.widgets"}
  ],
  "externals": []
}
```

Run the **Python-provided command** in that project:

```sh
gramlot-builder build --config gramlot.build.json
gramlot-builder check --config gramlot.build.json
```

Despite the command's name, Python owns configuration validation, invocation,
output verification and replacement. It launches the project-local npm generator
through `@gramlot/builder/cli`. That generator imports JS, exports metadata and
bundles with esbuild into staging. The Python launcher verifies the staged output
before replacing managed files.

The generated directory contains:

```text
src/acme_ui/widgets/
    __init__.py          exports mygramlot
    grammar.jsonl        effective Builder declarations, one per line
    commands.json        command metadata
    assets/
        index.js         entry wrapper exporting the buildId
        collection.js    prepared browser collection
        styles/...      prepared CSS
        files/...       named and CSS-referenced assets
```

Ensure the package is importable: use `PYTHONPATH=src` for a local trial, or include
it in your ordinary Python package configuration. The generator does not write a
complete application `pyproject.toml` or promise that an arbitrary packaging backend
will include every asset. When distributing a wheel, include the generated JSON, JSONL,
JS, CSS and resource files and verify the installed package.

Treat generated files as outputs. Edit the JS/CSS/assets and rebuild; do not patch
`grammar.jsonl` or its wrapper by hand. `check` reports stale output without
updating it. Exit codes are 0 for success/current, 1 for stale check output and 2
for an error or recovery condition. An interrupted replacement may require a
recovery invocation and then a separate build. Preserve the journal/backups when
reporting a recovery error; do not delete them to force success. Current locking
uses POSIX facilities; Windows execution is not verified.

<a id="gc-340-050"></a>
## 050 · Use the prepared collection from Python

Create a page such as `pages/search.py`:

<!-- example-file: pages/search.py -->
```python
from gramlot import Page as GramlotPage
from acme_ui.widgets import mygramlot


class Page(GramlotPage):
    gramlots = [mygramlot]

    def main(self, root):
        pane = root.div(datapath="form", padding="16px")
        pane.searchbox(value="^.query", lbl="Search", live=True)
        pane.p("^.query")
```

`from ... import mygramlot` imports a `GramlotCollection` descriptor. Import alone
does not activate a page or install a browser script. `gramlots = [mygramlot]`
selects it for this Page; that selection drives both authoring grammar and
bootstrap resources. The base Gramlot grammar remains available.

The paragraph and input share one Data path. Typing updates Data through the
existing binding machinery, and the paragraph displays the same value. The Python
page contains no JS registration code and does not need to know the asset URL.

Prepared built-in collections are automatic for every GramlotServer site: pages
import only `Page`, not `inputs`, `layout` or `grid`. The runtime bundle carries
every standard collection (`bundledCollections`, GC-325 §165): a page loads no file of
a standard collection, and a third-party library loads on first use. The host integration serves
the matching verified prepared artifacts. A grammar-only JSON file
is not a substitute for this package descriptor in `Page.gramlots`.

<a id="gc-340-050-barcodes"></a>
The standard `drawing` collection supplies `qrCode`. Only linear [barCode](510-barcodes.md)
requires `barcodes`. In Python import `from gramlot.collections.barcodes import mygramlot as barcodes`
and set `gramlots = [barcodes]` on the Page class. In JavaScript use
`import barcodes from '@gramlot/gramlot/collections/barcodes'` and `static gramlots = [barcodes]`.
Both encoders run in the browser and load independently on first use.

<a id="gc-340-050-typst"></a>
The other optional core collection is `typst`
(`typstPreview`). Its compiler is a WebAssembly module of about 41 MiB, so a page
that uses it declares it (owner, 2026-11-08, gramlot-org/gramlot#84). The
declaration accumulates along the class hierarchy (§065), so a base class can
declare it once for the pages that derive from it.

```python
from gramlot import Page as GramlotPage
from gramlot.collections.typst import mygramlot as typst


class Page(GramlotPage):
    gramlots = [typst]

    def main(self, root):
        root.typstPreview(value="^document.source", height="360px")
```

```javascript
import {Page as BasePage} from '@gramlot/gramlot/page';
import typst from '@gramlot/gramlot/collections/typst';

export class Page extends BasePage {
    static gramlots = [typst];
    main(root) { root.typstPreview({value: '^document.source', height: '360px'}); }
}
```

The default export of `@gramlot/gramlot/collections/typst` is the JavaScript
descriptor of the same prepared artifact as the Python `mygramlot`. In the browser,
where the page module is imported for its Logic, the bootstrap import map points the
same specifier at the collection module. The inventory of these collections is
`collections/declared.json` beside `standard.json`; Python lists their descriptors
with `gramlot.collection.declared_collections()`, as `standard_collections()` lists
the standard set. The Python
`IdePage` declares `typst` for its Typst preview.

Hosts serve only the collections of the page graph. Python reads a declared
collection from its package (`GramlotCollection.resource`). JavaScript hosts read
the entry files of the collections packaged with the core, standard and declared,
from `collectionAssets()` of `@gramlot/gramlot/server`; custom collections come from
the host `assets`. Exports therefore carry the typst WebAssembly only for pages that
declare it.

<a id="gc-340-055"></a>
## 055 · What the host and bootstrap do for you

The Python integration derives a dependency-first registry from environment and page declarations
at process startup, verifies the packages and keeps the registry fixed for that
process. Page discovery imports candidate modules, so module import should be
safe and should not start application jobs. Each worker initializes its own
registry. Rebuilds require restarting the server; visiting a page is not the
mechanism for registering a new artifact.

A page bootstrap names a collection with exactly:

```json
{"name": "acme", "url": "/gramlot/collections/acme/<digest>/assets/index.js", "buildId": "sha256:<digest>"}
```

The digest placeholders above are explanatory, not valid literal IDs. The adapter
creates the actual URLs, including its mount prefix. Only inventoried browser
assets are exposed, not Python initializers or grammar/command JSON.

The host emits the import map before modules execute. Theme CSS, dependency-first
collection CSS and page CSS have that cascade order. Loads may overlap; startup
waits for CSS and module completion. The browser checks imported collection names
and build IDs, registers custom-element classes, creates the runtime with the
selected grammars, registers collection commands and page Logic, then starts the
page. A failed stylesheet, module import or identity check prevents normal startup.

Collection activation imports its lightweight component definitions. A component
uses a dynamic `import()` for a heavy external engine. The generator emits that
engine in separate verified files; the first use of the component loads it.
Importing the editors collection alone does not download CodeMirror, Jodit or
ProseMirror; importing Typst alone does not download its compiler. Repeated use
in one document shares the module import. Self-contained file-origin exports
still embed engine bytes and are not covered by this deferred-download claim.

The build ID ties generated grammar, command metadata and files to one artifact.
It is a consistency fingerprint, not a digital signature establishing who wrote
or trusted the package. Python and browser environments must use coherent
artifacts; copying a newer JS file over an old generated package is not an update.

<a id="gc-340-060"></a>
## 060 · Add a dependency without duplicating its declaration

Declare the semantic dependency in JavaScript:

```javascript
import baseUi from './acme.js';
import {defineCollection} from '@gramlot/gramlot/components';

export default defineCollection({
    name: 'reports',
    dependencies: [baseUi],
    components: []
});
```

The build configuration maps entry modules to package destinations:

```json
{
  "output": "./src",
  "collections": [
    {"entry": "./ui/acme.js", "pythonPackage": "acme_ui.widgets"},
    {"entry": "./ui/reports.js", "pythonPackage": "acme_ui.reports"}
  ]
}
```

The dependency edge appears only in JS. The generated reports descriptor imports
the base descriptor; Python does not maintain a second dependency graph by hand.
Selecting only reports in `Page.gramlots` includes acme first. Shared dependencies
are used once; cycles, missing build mappings and conflicting collection
identities fail.

An ordinary JS import and a collection dependency have different roles. Importing
a helper function bundles code; declaring `dependencies` selects another
collection's grammar, resources and registrations. Importing a collection object
without declaring the dependency does not establish that selection contract.

For a dependency already shipped as a Python package, put it in `externals`:

```json
{
  "output": "./src",
  "collections": [
    {"entry": "./ui/reports.js", "pythonPackage": "myapp.ui.reports"}
  ],
  "externals": [
    {"entry": "@acme/widgets", "pythonImport": "acme_ui.widgets:mygramlot"}
  ]
}
```

Here the reports JS imports the installed `@acme/widgets` collection and declares
it as a dependency. These package names are illustrative. The generator verifies
the mapped JS/Python identity and dependency names; it does not regenerate or
replace the external package. Both sides must be installed in the developer's
build environment. Python consumers install the prepared Python packages.
Browser references to declared collections are linked through the host import map,
so the page uses one selected dependency artifact rather than bundling a second
copy into every dependent collection.

<a id="gc-340-065"></a>
## 065 · Inherit page selections deliberately

The host `collections` option applies an environment-local Page base to every
opened page, without mutating imported page classes. Environments can also expose
a shared Page subclass with the same `gramlots` declaration. Both servers cache
that composition and reuse the prepared grammar. A page does not repeat its
environment collection imports.

Python collects class-local `gramlots` declarations in base-to-derived MRO order,
then resolves their dependency graph:

```python
class ApplicationPage(GramlotPage):
    gramlots = [base_ui]

class ReportsPage(ApplicationPage):
    gramlots = [reports_ui]
```

The derived page receives both selections. `gramlots = []` in the derived class
does **not** erase the base declaration. This is accumulation, not ordinary
replacement of the effective class attribute. Repeated equal descriptors are
coalesced; a different descriptor with the same collection name is a conflict.

If two selected collections intentionally redefine an authoring name, their
resolved order matters. Express a dependency when one requires the other to
precede it; do not rely on incidental import timing.

<a id="gc-340-070"></a>
## 070 · “Override” can mean five different things

| Desired change | Mechanism | Important boundary |
| --- | --- | --- |
| Change one occurrence's label, placeholder or size | Pass attributes in Python, possibly bound to Data | No new component or registration |
| Change defaults or reusable browser behavior | Use `extends` with the parent descriptor | Give the derived component its own tag |
| Keep an authoring name but select another component | Load a later grammar declaration mapping that name to a distinct custom-element tag | Replaces the complete grammar element, not a parameter patch |
| Redefine an existing custom-element tag | Not supported | A conflicting tag in the same browser realm raises |
| Replace an already registered command/group | Not supported by the current registry | Duplicate namespace or command raises; use a distinct command identity |

A sixth case is ordinary CSS cascading. Later page CSS can override applicable
host styles; it cannot reach private shadow DOM internals without an exposed
mechanism. Do not confuse styling a component with replacing its implementation.

<a id="gc-340-075"></a>
## 075 · Specialize a component while keeping both names

Use `extends: Searchbox` to keep the existing input, label, validation and
bindings. The new component changes two defaults and sets a minimum width
on its internal control box.

<!-- example-file: ui/quick-searchbox.js -->
```javascript
import {defineComponent} from '@gramlot/gramlot/components';
import {Searchbox} from './searchbox.js';

export const QuickSearchbox = defineComponent({
    name: 'quickSearchbox',
    tag: 'acme-quick-searchbox',
    extends: Searchbox,
    css: '.control-box { min-inline-size: 10em }',
    parameters: {
        live: {dtype: 'B', default: true, binding: 'read'},
        placeholder: {
            ...Searchbox.parameters.placeholder,
            default: 'Search immediately'
        }
    }
});
```

Export it in a collection's `components` list and rebuild. Python can then use
both `pane.searchbox(...)` and `pane.quickSearchbox(...)`. An explicit
`live=False` still overrides QuickSearchbox's default for that occurrence.

Pass the descriptor itself. Each window builds the parent class once, even
when the child is registered first. Extending a component does not register
the parent's tag. List both components to expose both names.

The child inherits the effective parameter specifications, child rules and
capabilities. Local mixins and an optional `implementation` build on the
parent class. Replace a parameter by supplying its complete specification.
For method changes, use `implementation: Base => class extends Base { … }`
and call `super` where the base behavior must run.

Technical styles accumulate in the same shadow root, from parent to child.
The active local variant's CSS comes last. Normal CSS specificity still
applies. Each component declares its own variants, including their defaults
and styles. Even a matching name starts fresh. A child without variants has
no generated `variant` parameter. Only a local `setVariant` handles changes
in place. Without it, changing the variant rebuilds the element.

Prefer occurrence attributes or page-level Source composition when that meets the
need. A reusable Python method can declare ordinary nodes, but there is no general
recipe declaration/expansion API to invoke. A new Web Component is justified when
it owns reusable browser behavior or a control contract, not merely to avoid
writing two lines of page authoring.

<a id="gc-340-080"></a>
## 080 · Keep the Python name and replace its implementation

Suppose a site wants its own `searchbox` wherever that name is authored. Define a
second collection with a **different collection name and DOM tag**, while keeping
the same Builder name:

<!-- example-file: ui/site.js -->
```javascript
import {defineComponent, defineCollection} from '@gramlot/gramlot/components';
import acme from './acme.js';
import {QuickSearchbox} from './quick-searchbox.js';

const SiteSearchbox = defineComponent({
    extends: QuickSearchbox,
    name: 'searchbox',
    tag: 'site-searchbox'
});

export default defineCollection({
    name: 'site-ui',
    dependencies: [acme],
    components: [SiteSearchbox]
});
```

Add `ui/site.js` to the build mapping with, for example, the package
`acme_ui.site`. Selecting its generated `mygramlot` brings in acme first and
site-ui second. Both Python and browser load the declarations in that order.
A newly authored `pane.searchbox(...)` selects the complete site declaration and
renders `site-searchbox`. The base custom element `acme-searchbox` can remain
registered under its distinct tag; it has not been redefined.

The override is a whole element declaration. Parameters, child rules and render
metadata are those of the replacement. This example inherits the contract
through `extends: QuickSearchbox`. Matching the authoring name alone does
not transfer parameters.
Other names from earlier collections remain available.

Two components in one collection cannot have the same case-insensitive authoring
name or the same tag. Separate collections can replace a grammar name in order,
but still cannot register the same DOM tag twice with different definitions.
Reusing the exact same collection object in the same document is harmless;
creating a different collection object with an already registered tag is not.

This is startup selection for newly constructed Source. It does not promise hot
replacement of existing component instances. Rebuild, restart the host registry
and reload the page after changing prepared artifacts. Do not patch
`customElements`, mutate component metadata or modify another package's generated
files to force an override.

<a id="gc-340-085"></a>
## 085 · Grammar loading is not browser activation

There are three levels that are easy to confuse:

| API/input | What it does |
| --- | --- |
| `GramlotBuilder(collections=[grammar_document])` in Python | Adds portable declarations to that Builder |
| JS `new GramlotBuilder(null, {collections: [collection]})` | Reads a JS collection's `toDocument()` or a grammar document |
| Python `Page.gramlots = [prepared_descriptor]` | Selects the coherent package for page grammar, dependency resolution and host/bootstrap resources |

A raw grammar document contains no executable component factory. It can tell the
renderer which DOM tag to create without providing that tag's behavior. Conversely,
registering a custom element alone does not teach the Python Builder its name.
The prepared-package path supplies both halves from the same source definition.

The lower-level JS `new Gramlot({collections: [...]})` can register passed component
collections for a manually constructed runtime. It is not the whole prepared-page
pipeline: it does not discover dependencies, host their assets, load their CSS or
invoke every collection command hook for you. `PageBootstrap` owns that orchestration.
Use the low-level API for an explicit test/integration fixture; use Page selection
for the Python application path taught here.

`gramlot.getCollection(name)` returns the component collection activated for that
page, or `undefined` if it was not activated. An optional tool can pass that same
object to its own Gramlot instance and reuse the document's existing registrations.
Prepared-page bootstrap retains the verified objects for this purpose.

<a id="gc-340-090"></a>
## 090 · Lifecycle and ownership when behavior grows

`projectAttributes(attrs, adapt)` receives resolved runtime attributes. The base
populates `this.parameters`, applies its owned properties and returns the rest.
Mixins consume their own attributes and return the remaining set. The renderer
handles ordinary host attributes and styles. Keep this chain intact.

`readControlValue` returns the component's accepted data representation;
`writeControlValue` projects a value into the control. Do not emit a user edit
from a programmatic write or independently call `SET` on the same value path.
The binding adapter owns writeback, listener disposal and subscriptions. A custom
control that does not behave like a native text input needs a specified event and
commit contract; a `value` parameter alone is insufficient.

The runtime supplies page context through `setPageContext` and releases a bound
control through `releaseControl`. A component allocating observers, document-level
listeners, asynchronous work or third-party editors must release them through its
appropriate lifecycle and ignore stale completion. Preserve base cleanup when
overriding it. Do not allocate per-instance mutable state on a shared descriptor.

A standard DOM `disconnectedCallback` and binding cleanup have related but
separate responsibilities. Do not assume a constructor runs again on reconnection,
or that a temporary DOM move is always equivalent to Source removal. Verify the
actual lifecycle of the base you extend; this guide does not invent a universal
mixin teardown order beyond the implemented class chain.

The runtime maintains typed Source and Data. There is no approved formal “Live
Object Tree” model to substitute for those contracts.

For component HTML sanitization, import `createDOMPurify` from
`@gramlot/gramlot`. It is the upstream DOMPurify factory shared by the runtime,
not a shared mutable sanitizer. Create a separate instance with
`createDOMPurify(this.ownerDocument.defaultView)` for the consumer, retaining its
own configuration and hooks. Prepared collections externalize the runtime import;
they should not bundle their own DOMPurify implementation. This does not replace
the component's HTML policy or enable HTML in plain-text fields.

To hand a family of attributes to an inner part (a button, a tooltip, a palette),
import `objectExtract` from `@gramlot/gramlot`, as the legacy one.
`objectExtract(attrs, 'tooltip_*')` returns the attributes whose name starts with
`tooltip_`, named without the prefix, and removes them from `attrs`;
`{pop: false}` keeps them and `{slice: false}` keeps the prefix. A list of names,
`objectExtract(attrs, 'width, height')`, takes the names present. Python has the
same function as `gramlot.object_extract(attrs, keys, pop=True, slice=True)`.

<a id="gc-340-095"></a>
## 095 · Common failures and what they mean

| Symptom | First check |
| --- | --- |
| Python does not recognize a component name | The generated package is current and the Page selects its descriptor |
| A custom tag appears without behavior | Only grammar was loaded, or browser activation failed |
| `Custom element already registered` | Two definitions used one DOM tag; use a distinct tag for a replacement |
| `Duplicate mixin parameter` | Base/mixins claim the same parameter; concrete overrides belong in `parameters` |
| A replacement lost attributes or child rules | Grammar replacement is whole-declaration, not a deep merge |
| An inherited collection remains selected | Page `gramlots` declarations accumulate through the MRO |
| A dependency is missing | It is declared in JS and mapped as output or external in build configuration |
| Generated output is stale | Edit sources, run build/check, then restart the host |
| Fingerprint or identity mismatch | JS, grammar, metadata and descriptor came from different builds or were edited |
| Component CSS has no effect internally | The selector targets shadow DOM; use the component's supported channels |
| A command name collides | Namespaces are page-local registry identities, not last-one-wins overrides |
| A new attribute is accepted but has no effect | Grammar acceptance does not implement projection or behavior |

A failed preparation, verification or bootstrap is an actionable error. Do not
work around it by loading a second runtime, fetching an unverified alternate
module, disabling grammar validation or hand-editing generated output.

<a id="gc-340-100"></a>
## 100 · How to verify an extension

A useful verification sequence follows the boundary you changed:

1. **Definition:** import the module without a browser; inspect `toDocument()`;
   check inherited parameters, duplicate errors and child rules.
2. **Preparation:** build, then check; confirm that all declared files are present,
   the generated Python package imports and `mygramlot.verify()` succeeds.
3. **Python authoring:** construct Source using the generated grammar; exercise
   valid values and relevant invalid types/structure.
4. **Runtime binding:** mount that Python-produced Source with the selected JS
   definition; check initial value, Data-to-control updates, user-to-Data edits,
   defaults, disabled/readonly behavior and removal cleanup.
5. **Composition/override:** select base and replacement; verify which authoring
   name maps to which DOM tag, without altering an unrelated Builder instance.
6. **Real browser/host:** check actual CSS, focus, keyboard, sizing and packaged
   URLs through the integration you use. A JSDOM assertion is not visual QA.
7. **Distribution:** install the wheel in a clean consuming environment and verify
   resources there. A source checkout can hide missing wheel package-data rules.

The sample's focused checks are recorded in GC-070; they are not a blanket claim
that every custom component or every browser has been qualified. Broader release
qualification remains a separate activity.

### Document a collection

Maintain a guide with the collection's source and distribution. Identify the
importable descriptor, required collections and host services, then show a small
page and its environment setup. For each public component explain its purpose,
parameters and defaults, Data paths and writeback, events or callbacks, children,
resource needs and error or lifecycle behavior. Distinguish implemented behavior
from proposals and state which browsers and hosts were actually checked.

The built-in [collection guides](345-widget-reference.md#gc-345-010) combine
manually maintained explanations with parameter tables generated from the packaged
grammars. That generator and the manual's publication list live in the Gramlot
core repository. Preparing or installing a third-party collection does not
automatically add its documentation to this site. Publish and link its own guide
through its owning project; the explicit collection preparation and activation
steps in this chapter still apply.

<a id="gc-340-105"></a>
## 105 · Where to read next

- [Existing component families](105-components.md): controls, labels,
  typed editing, layout and validation contracts.
- [Data binding and controllers](097-data-binding.md): application Data
  and named behavior.
- [Themes and CSS](096-themes-and-css.md): host styles and supported
  presentation conventions.
- [Collection design and implemented preparation path](https://github.com/gramlot-org/gramlot/blob/main/docs/future/325-how-to-extend-gramlot.md#gc-325-150): protocol, build IDs, recovery and host integration.
- [Common menu system](350-menus-toolbars-and-windows.md): provisional command,
  menu and frame behavior.
- [Naming conventions](https://github.com/gramlot-org/gramlot/blob/main/docs/internal/225-naming-and-proxy-conventions.md): terminology and
  boundaries for new APIs.

For application loading, use the prepared-package path in this guide.
The lower-level Builder grammar API remains useful for authoring and serialization tools.


<a id="gc-340-shared-markdown"></a>
## Optional Markdown engine

The runtime exports `loadMarkdown()`, which resolves the module exported by
`@gramlot/gramlot/markdown`. That module re-exports the markdown-it constructor:

```javascript
import {loadMarkdown} from '@gramlot/gramlot';
const {default: MarkdownIt} = await loadMarkdown();
const parser = new MarkdownIt({html: false});
const html = parser.render('# Heading');
```

The library code loads once per window, only when requested. Each consumer owns
its parser options, rules and sanitizer policy; do not mutate another consumer's
parser. The collection generator maps imports of `markdown-it`, including those
inside ProseMirror, to this shared subpath. Core Markdown previews and Grouplet
guides load their rendering module on use; an unopened guide does not request
the parser. `markdownPreview.ready` and `groupletCard.docReady` settle after their
first asynchronous load. Subsequent Data updates keep the existing content host.

The Python and JavaScript hosts map the subpath to the packaged
`gramlot-markdown.js` asset beside the runtime URL. It must be served together
with the corresponding runtime and prepared collections. The file-origin
serverless exporter embeds the library in the runtime output once, then imports
it through a local blob on first use. No CDN or network access is required.

Parsing is not sanitization: consumers allowing HTML must still sanitize the
rendered output before inserting it into the DOM. The shared engine does not
change `allowHtml`, safe URL checks, editor history or component Data semantics.


<a id="gc-340-110"></a>
## 110 · Local editing shared by forms and grids

Development preview: resident grids can use the same local editing session as
form controls. Mark a column with edit=True or provide editor options:

```python
form = root.div(form=True, datapath='record')
grid = form.grid(storepath='.rows', rowMode='values', height='320px')
struct = grid.struct()
struct.column('description', edit=True)
struct.column('quantity', dtype='L', edit=dict(validate_min=0))
form.button('Accept locally', action='validateAndAccept')
form.button('Restore', action='this.formState.restore();')
```

The form scope and rows must already contain Bags. values and attributes row
modes use the same session. Include the inputs and grid collections when using
the raw JavaScript authoring/runtime API; prepared grid collections declare the
inputs dependency through the normal collection mechanism.

The Source formState accessor owns baseline, changes, errors, pending checks
and drafts. A grid inside the form shares these registers, while a standalone
editable grid owns its scope. load(Bag) establishes local working data and its
baseline; accept() accepts a validated local snapshot; restore() restores that
snapshot. These are local operations, not database load/save or server replies.

Cell editors are ordinary Source controls. An `edit` option with a `=#ROW` or
`^#ROW` pointer, such as `placeholder='^#ROW.name'`, resolves to the edited row,
as legacy `condition_*='=#ROW.x'` did. A Bag among the `edit` options is used as
is only when it has no parent; a sub Bag of other data is an error: pass its path
(`storepath` or a `^` pointer) instead. Enter confirms, Tab/Shift+Tab moves
between editable cells, and Escape discards unfinished text. Double-click or
Enter/F2 opens an editable cell. Scrolling releases editor DOM while preserving
incomplete drafts and errors in the session. Reopening restores the draft.
Typed invalid values stay in working Data; unparseable text stays in the session.
Both block acceptance. Validation belongs to the session: a check already running
continues after scrolling removes the editor. Its result updates Data and errors,
and clears pending state without reopening the cell. Reopening during a check
does not repeat the request. A new candidate, changed rules, removed/replaced row
or session reset invalidates obsolete replies.

The first tranche does not add DB writes, autosave, remote-window editing,
a configurator or undo/redo. Complete resident-cell validation is described in §125.
See [the editing contract](https://github.com/gramlot-org/gramlot/blob/main/docs/future/380-forms-and-validation-recovery.md#gc-380-065).


<a id="gc-340-115"></a>
## 115 · Editing reports and keyboard navigation

Add `form.editingStatus()` from the inputs collection inside a form scope. Its
compact Errors and Changes buttons open reports from that same session, including
both form controls and resident grid cells. Errors display the validation messages;
Changes display original → current values since the accepted snapshot. Repeated
edits update one entry, returning to the original value removes it, and local
accept/restore clears the outstanding changes. This is not a chronological audit
log or undo/redo stack. The presentation owns no copy of the editing registers.

Selecting an entry focuses its form field or reveals and opens its grid cell,
including rows outside the rendered window. A filtered-out or removed target is
reported as unavailable; navigation does not change filters. Session validation
continues while reports are open and after editor disposal.

While editing a single-line grid cell, Up/Down commits its candidate and opens the
same column in the previous/next row of the current sorted/filtered view. Invalid
drafts and errors remain in the session and do not prevent navigation. Left/Right
move the caret within text. With a collapsed selection, Left at the beginning
opens the previous editable cell (caret at its end); Right at the end opens the
next editable cell (caret at its beginning), even if that field is already filled.
Selected text and controls without a text caret keep their own keys.
Tab/Shift+Tab advances through editable cells. Textareas,
date/time fields and open choice menus retain their own vertical arrows; Down
opens a choice menu. IME composition and modified arrow keys are not intercepted.


<a id="gc-340-120"></a>
## 120 · Bounded text cells and textarea editors

Declare one limit on the column struct for display and editing:

```python
struct.column('notes', name='Notes', white_space='pre-wrap', max_height='96px',
              edit=dict(tag='textBoxArea'))
```

`max_height` accepts a nonnegative CSS length in px, em or rem. Omit it for the
existing natural-height behavior. Wrapped text uses a stable internal viewport
with automatic scrollbars; the complete value remains in the Bag. The textarea
uses the same maximum and scrolls internally when its value exceeds its visible
height. The limit also works for noneditable text columns.

The limit bounds the content box (including its padding), rather than forcing all
cells in the row to the same maximum. Another column or manual row sizing can
make the row taller, while this column's display/editor remains bounded. Opening
an editor does not grow its row; adding text uses the editor's internal scroll.
Theme padding and typography still apply. No separate editor-only max-height
setting or additional editing state is needed.


<a id="gc-340-125"></a>
## 125 · Validate every declared cell before acceptance

The development editing session validates the complete resident Bag at confirmation,
including cells never opened and rows hidden by a filter. Define the named Logic
method used by the Python `action='validateAndAccept'` button:

```javascript
export class Logic {
    async validateAndAccept(node) {
        const session = node.formState;
        if (await session.validate()) session.accept();
    }
}
```

`validate()` awaits local and asynchronous rules without constructing cell editors.
Errors appear in the same `editingStatus` report used by form fields. Correct a
reported cell and confirm again. Unparseable drafts continue to block acceptance.
`accept()` records a local baseline only when complete validation is current;
it does not save to a database. Changes during validation invalidate that attempt,
so the user must confirm again. Edited cells still validate immediately.

Remote rules run for each applicable cell, with bounded concurrency; validation
cost therefore depends on row count and endpoint latency. No remote batch protocol
or cross-cell result cache is introduced.


<a id="gc-340-130"></a>
## 130 · Components that read a store: addresses, not objects

A component never receives a Data Bag as an object and never keeps one. Its
store, its structure and every `^` parameter that points to a Bag stay
addresses in the page Data; the component reads the values only where it writes
the DOM or hands them to an engine that does, and reads them again at the next
draw. A replacement of the Bag at the address and a change inside it reach the
component as the same event.

A component with `sourceContext: true` receives a context with the functions
for this rule:

| Context member | Use |
| --- | --- |
| `sourceNode` | the component's own Source node; reach other nodes by path or `childname` when they are needed |
| `attrDatapath(name)` | the absolute Data path of the attribute `name` as the author wrote it (`storepath='.rows'`, `seriesOptions='^.options'`), resolved now in the node's context; null when absent |
| `getStaticData(path)` | the value at an absolute Data path, read without running resolvers |
| `readRelativeData(path)`, `setRelativeData(path, value)` | read and write relative to the node |
| `writeParameter(name, value)` | write through a two-way `^` parameter |
| `collectionView(path, rowMode)` | the view of the rows at `path`; stores are shared by path and `rowMode` |

```javascript
async draw() {
    const path = this.context.attrDatapath('seriesOptions');
    const options = this.context.getStaticData(path);   // read for this draw only
    this.engine.update(options);
}
```

A row of a collection is its key, the label of the row node: selection, editing
and row tools keep keys and build row paths with `#ROW` ([Data
binding](097-data-binding.md#gc-095-040)). State that belongs to one instance and
that an author may read goes under `#WORKSPACE`. A component may pass a node to a
synchronous call, such as a drag or a row action, but does not keep it.
