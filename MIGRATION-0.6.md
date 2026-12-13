# Upgrade from Gramlot 0.5.x to 0.6.0

This guide lists the changes that an application must make when it moves from
Gramlot 0.5.x to 0.6.0. Each item gives the old form, the new form and the
change to make. Do the steps in the order of the sections.

All Gramlot packages of one release share `MAJOR.MINOR`. Upgrade the core,
`gramlot-py-server`, `gramlot-js-server` and `gramlot-examples` together to 0.6.

## 1. Page files

### 1.1 Python page: the automatic JavaScript file is `foo.js`

- Old (0.5.x): a Python page `foo.py` loaded `foo.js` when that file exported
  `Logic`. Otherwise it loaded `foo_aux.js`.
- New (0.6.0): a Python page loads only the file that `Page.js_auto_requires`
  names. The default is `"{page}"`, so `foo.py` loads `foo.js`.
- A file `foo_aux.js` that stays beside `foo.py` is still served. The browser
  does not bind it as the page Logic. No error shows until a controller calls a
  method of that Logic.

Symptom:

```text
dataController 'dataController_0': named logic 'indexMount' not found:
the page logic has no method 'indexMount' (resources: none)
```

Change, for each Python page that has a `foo_aux.js`:

1. Rename `foo_aux.js` to `foo.js`. Do not change its content.
2. If a JavaScript version of the same page uses `foo.js`, keep `foo_aux.js`.
   Then add `js_auto_requires = "{page}_aux"` to the Python page class.

Example. An application with a Python `IndexPage` and this `pages/index_aux.js`:

```javascript
export {IndexLogic as Logic} from "@gramlot/gramlot";
```

Rename the file to `pages/index.js`. The specifiers `@gramlot/gramlot` and
`@gramlot/gramlot/page` give the same bundle. The manual uses
`@gramlot/gramlot/page`.

### 1.2 JavaScript page: the automatic file is `foo_aux.js`

- Old (0.5.x): the browser imported the page module `foo.js`. Its `Logic`
  export was the page Logic.
- New (0.6.0): a JavaScript page `foo.js` loads `foo_aux.js`. The page file
  stays on the server. The browser does not import it.

Change, for each JavaScript page with a `Logic` export:

1. Move the `Logic` class from `foo.js` to a new file `foo_aux.js`.
2. Export it from `foo_aux.js` with the name `Logic`.
3. Remove the `Logic` export from `foo.js`.

A JavaScript page class with `js_auto_requires = "{page}"` keeps the old
behaviour: the browser imports the page file.

The rule applies on the Node.js and Bun server, in the serverless export and in
the projects of `npm create @gramlot`.

### 1.3 `foo_data.tytx` is not loaded

- Old (0.5.x): the server read `foo_data.tytx` beside the page and sent it in
  the field `data` of the answer of `main`.
- New (0.6.0): the core does not read the file. `GramlotFileServer.resolve_data`,
  `GramlotServer.resolve_data` and the JavaScript `resolveData` are removed.
  The answer of `main` has no field `data`. The serverless build does not put
  `foo_data.tytx` in the bundle.
- An application override of `resolve_data` is not called. No error shows.

Change:

1. Get the start data of the page with the logic of the application, for
   example from the database or from a network call.
2. If the page must keep a file of sample data, read the file in `main`. Write
   each node with `dataSetter`. The manual example `toolbars/catalogue.py` does
   this.

### 1.4 Names reserved on the page

- `Page.application`, `Page.storage` and `Page.db` are now attributes of the
  framework. Rename application attributes with these names.
- In JavaScript, `gramlot.dev` is a new member of the `gramlot` namespace. An
  application proxy cannot have the name `dev`.
- A marked method (`@source`, `@endpoint`, `@upload`, `@terminal`) cannot use
  the name of a non-marked attribute of a base class. Python raises `TypeError`
  in `Page.__init_subclass__`. JavaScript raises `TypeError` in `declare`.
  Rename the method. A JavaScript static attribute does not collide. A marked
  method can replace a marked method of a base class.

### 1.5 `devices` is removed

- `Page.devices`, `config.devices`, `gramlot.devices` and the field `devices`
  of `THEME_READY` are removed. No code of the framework read the value.
- Remove `devices` from page classes and from the configuration. Code that
  reads `gramlot.devices` gets `undefined`.

### 1.6 `css_requires` and `js_requires`

- Old (0.5.x): a page that declared `css_requires` or `js_requires` got an error.
- New (0.6.0): the bootstrap loads the files. See GC-090.
- A JavaScript class outside the pages folder that declares requires needs the
  line `static module_url = import.meta.url;`. The file server writes
  `module_url` on page classes itself.

## 2. IndexPage

### 2.1 The panel hook is removed

- Old (0.5.x): `IndexPage.panel(pane, node)` and the Source `index_panel` built
  the content of a tab on the server.
- New (0.6.0): the browser opens the URL of the selected entry in a local
  iframe. The tab stays open for the same URL. The page settings go to the
  iframe.
- An application override of `panel` is not called. No error shows.

Change: move the presentation of a destination page into that page, or into
a page middleware of that page (`wrapper` URL parameter, GC-095).

### 2.2 Search field and size

- A search field shows above the navigation tree. No attribute removes it.
- The settings panel height is `var(--gramlot-comp-settings-height, 478px)`.
  It was 420px.
- `TEXTS` and `settings` moved from `index_page` to `FramePage`. The imports
  from `index_page` still work.

### 2.3 Introduction of the index

`IndexPage.index_url` (JavaScript `indexUrl`) names a page that fills the
centre while no entry is open. This is new and needs no change.

## 3. Themes and settings

### 3.1 Settings values

| Setting | Old values | New values | Old saved value |
| --- | --- | --- | --- |
| Theme | `base`, `compact`, `mimi`, `joanna`, `mela` | `base` (shown "Filled"), `tonal`, `outlined`, `elevated` | falls back to `base` |
| Palette | `default`, `compact`, `mimi`, `joanna` | `default` (Blue), `indigo`, `purple`, `green`, `teal`, `orange`, `red`, `neutral` | falls back to `default` |
| Phone default | `compact` | `tonal` | — |

- General holds Theme, Scheme, Base style, Palette and Focus ring.
- Styling displays Spacing from 0% to 100%. Keep writing `density` as an
  integer from −4 to +4. Zero still means natural size (50%).
- Text weight and Icon weight are independent. If application code needs
  both to move together, set `styling.weight` and `styling.iconWeight` to
  the same value. Older browser preferences and personal presets initialize
  a missing icon weight from the saved text weight.
- The standard Filled button now uses the primary container and its matching
  foreground. Check custom palettes for contrast in both schemes.

Change:

1. Replace the old values in Data that sets the theme or the palette.
2. In JavaScript, `setFrameAppearance('compact')` and the other old names now
   raise `TypeError`. Use a new value.
3. Update tests that look for the old labels.

### 3.2 Keyboard focus outline is off by default

- Old (0.5.x): the base theme drew an outline on `:focus-visible` controls.
- New (0.6.0): the outline is `var(--gramlot-focus-outline, none)`. The
  default preset `focusRing` is `none`. This holds also for a page without
  IndexPage.

Change, to keep a visible outline:

1. Add the class `gramlot-focus-ring` to `<html>` or to a container, or
2. Choose a preset in Settings → Focus ring.

### 3.3 Colour roles are Material 3 roles

- Old (0.5.x): profiles and palettes set `--gramlot-action`, `--gramlot-ink`,
  `--gramlot-surface` and about 30 other tokens.
- New (0.6.0): profiles and palettes set the `--md-sys-color-*` roles. Base
  computes the `--gramlot-*` tokens from them. Many components read the
  `--md-sys-color-*` roles directly.
- A custom palette that sets only `--gramlot-*` colours changes only a part of
  the interface.

Change: set the `--md-sys-color-*` roles in a custom palette or theme (GC-096).

### 3.4 Removed CSS variables

- `--gramlot-toolbar-icon-scheme` is removed. Remove overrides.
- Base does not define `--gramlot-grid-row-hover-background`. The grid still
  reads it with a fallback. Set it in the application if you need a value.

### 3.5 Visual changes that need no code change

- Buttons use the Material 3 look. `variant` takes `standard`, `primary`,
  `secondary` and `quiet`. The classes `button--secondary` and `button--quiet`
  still apply.
- Icons are Phosphor Icons only. No icon name is removed.
- The base theme CSS is about 178 KB. It was about 33 KB. The Roboto fonts are
  in the file.

## 4. Widgets and containers

### 4.1 `iframe` waits for its first display

- Old (0.5.x): `iframe` set `src` at once.
- New (0.6.0): `iframe` is the managed frame. It loads on its first display,
  then stays mounted when hidden. `html_iframe` is the native element.
  `html_iframe` refuses `src_*`, `lazy`, `onStarted`, `copy_paths` and
  `publish_paths`.

Change:

1. Add `lazy=False` (JavaScript `lazy: false`) to a hidden frame that must load
   at once.
2. Use `html_iframe` for plain browser navigation.

### 4.2 Detachable tab

- Old (0.5.x): Shift+Enter on the tab of a detachable panel detached it.
- New (0.6.0): the tab has no key. Shift + drag of the tab title opens the page
  in a separate browser window.

### 4.3 Python `visual_editor.TOOL_ICONS`

The constant holds icon names. It held data URIs. Change code that reads it.

### 4.4 Source node references have one kind

- Old (0.5.x): `reference(node, kind)` took the kind `"node"` or `"dom"`.
  A `dom` reference gave the DOM element to the browser.
- New (0.6.0): `reference(node)` takes one argument and gives
  `{"$gramlotRef": id, "kind": "node"}`. The kind `dom` is removed.
  `References.register(node)` takes no element. `resolve` accepts only
  `kind: 'node'`.
- A Source node given as an attribute value becomes a reference when the Source
  is rendered or serialized. An attribute set later with `set_attr` or
  `setAttr` is converted too.

Change:

1. Remove the second argument of `reference`.
2. Where the browser code needs the DOM element, call
   `gramlot.dom.getDomNode(node)` with the Source node.

Symptom: Python raises `TypeError` for the second argument of `reference`.
JavaScript ignores it and gives a `node` reference.

### 4.5 Visual Editor files are `.grmlt`

- Old (0.5.x): `loadSource(node, {source, filename})` took a TYTX text, and
  `currentSource(node)` gave the TYTX text of `pageRoot`.
- New (0.6.0): both use `.grmlt` text: a header line, the Source block and an
  optional Data block. The XML Recipe is removed: its reader, `sourceFormat`
  and the `.grmt.xml` files.

Change: save and open Visual Editor files as `.grmlt`. Convert a saved TYTX
Source with `write_grmlt` / `writeGrmlt` of the core.

### 4.6 HTML void elements by tag

An HTML element is void when its rendered tag is in the HTML void list (`br`,
`input`, `img` and others). A collection `_meta.void` no longer makes an
element void. A collection alias is void only when its rendered tag is void.
SVG `metadata`, `feDiffuseLighting` and `feSpecularLighting` keep their
content.

## 5. Server side

### 5.1 Page ID

- Old (0.5.x): 32 lowercase hexadecimal characters.
- New (0.6.0): the 22-character identifier of `genro_toolbox.get_uuid()`, for
  example `Z` followed by 21 letters and digits. It contains its creation time.
- Change regular expressions and database columns that expect 32 hexadecimal
  characters.

### 5.2 JavaScript `PageStore`

`subscribe`, `unsubscribe`, `change` and `publish` can return a `Promise` when
another call holds the store. Code that calls them outside the store must
`await` the result or catch its error. `bindPath` returns
`string | Promise<string>` and `unbindPath` returns `void | Promise<void>`.
When the target store is held, the bind finishes later. If the bind fails, the
`Promise` rejects and the binding is removed.

### 5.3 Scoped store access

Python `page_store(page_id, path=...)` is a context manager (`with` or
`async with`). JavaScript `pageStore(callback, {pageId, path})` takes a
callback. On the Python event loop, use `async with` when the store can be in
use.

### 5.4 Dependencies

- Python: `genro-toolbox>=0.21.0`, `genro-bag>=0.32.0`,
  `genro-builders>=0.32.0` and `babel>=2.19.0`.
- JavaScript: `@genrojs/toolbox` 0.21.0, `@genrojs/bag` 0.14.0 and
  `@genrojs/builders` 0.8.0 or later.
- genro-bag 0.32.0 and `@genrojs/bag` 0.14.0: `to_tytx` and `toTytx` have no
  compact mode. Remove the `compact` argument.
- `@gramlot/gramlot-js-server`, `@gramlot/gramlot-serverless` and
  `@gramlot/gramlot-examples` declare the peer dependency `@gramlot/gramlot`
  as `*`. Install `@gramlot/gramlot` 0.6 in the same project. npm does not
  select the version of the core for you.
- `npm create @gramlot` writes `*` for `@gramlot/gramlot`,
  `@gramlot/gramlot-js-server` and `@gramlot/gramlot-serverless` in the
  `package.json` of a new project. Pin the versions in the project if you need
  a repeatable install.

### 5.5 Server resolvers run on the server

A resolver in a Bag of an endpoint answer travels as a signed `::RSLV:`
token. Each page has its own secret. In the browser the node holds a
`ServerSideResolver`. A read of the node sends the token back with the request
`{contentType: "resolver", name: "load"}`, and the server runs the resolver.

- `@genrojs/bag`: `OpaqueResolver` is renamed `ServerSideResolver`. There is
  no alias. Change the imports and the `instanceof` checks.
- An adapter that builds its own page records must add the page secret
  (GC-230 §015).
- A resolver class that the browser must run must be registered on both sides.
  Other classes stay on the server.

### 5.6 RPC answers are JSON Lines

- Old (0.5.x): an RPC answer was one TYTX JSON object. The Source or the Data
  Bag was its `value`.
- New (0.6.0): every RPC answer is one JSON Lines document, media type
  `application/jsonl`. Line 1 is the envelope `{"__envelope": {...}}` with
  `__blocks`. Each Bag follows as a `.tytxl` block. An error answer has no
  block. The request does not change.
- A host that calls `GramlotServer.call` and sends the text itself must send
  `application/jsonl`. A reader uses `read_answer` / `readAnswer` of the core.
- Python `open_chat_attachment` and JavaScript `openChatAttachment` replace
  `openChatImage`. Adapters call them for `/gramlot/attachment/{pageId}/{ref}`.

### 5.7 `dataSubscriber` initial value

- Old (0.5.x): the initial value of the first `dataSubscriber` of a path came
  as an `ext_data_change` publication. A later `dataSubscriber` of the same
  path received `{op: 'value', record}`.
- New (0.6.0): each `subscribe` message carries a `request` number. The page
  answers each request with `{op: 'value', request, record}`. `record` is null
  when the path has no value. The answer goes only to the `dataSubscriber`
  elements of that request.
- A subscriber of `ext_data_change` does not receive the initial value of a
  `dataSubscriber` path. It receives the changes that follow. `publish_paths`
  and `copy_paths` do not change.
- Code that sends or reads the `dataSubscriber` channel messages itself must
  send and read `request`.

## 6. Adapters and examples

- The `gallery` command of the adapters is removed: `gramlot <server> gallery`
  in `gramlot-py-server` and the Node.js and Bun adapter of `gramlot-js-server`.
  Install `gramlot-examples` and start the galleries with `gramlot-gallery`.
- `gramlot-js-server`: the server package has no `bin` entry.
  `GramlotWorkerServer` has no option `initialData` and no method
  `resolveData`. Give the data to the page with its own logic.
- Each Python adapter gives its pages `application` and `storage`.
  `create_site` and `serve_site` start a site of several applications on
  `uvicorn`, `django`, `flask` and `fastapi`.
- The extra `postgresql` of `gramlot-py-server` requires
  `asqueel[postgresql]>=0.10.2,<0.11`. In Asqueel 0.10, `AsqueelDb.session()`
  is not public. Open a `ContextDb` with `AsqueelDb.open()`. End it with
  `close()`, or with `abort()` when the work must not be committed. Change the
  application code that calls `session()`. The extra `kajenn-asqueel` does not
  change.
- The lessons of `gramlot-examples` are `GalleryPage` classes. A copy of a
  0.5.x lesson must follow sections 1.1 to 1.3.

## 7. Check list

1. Rename each Python `foo_aux.js` to `foo.js`, or set `js_auto_requires`.
2. Move each JavaScript `Logic` from `foo.js` to `foo_aux.js`.
3. Replace `foo_data.tytx` and `resolve_data` with application logic.
4. Remove overrides of `IndexPage.panel`.
5. Replace old theme and palette values.
6. Decide about the keyboard focus outline.
7. Set `--md-sys-color-*` roles in custom palettes.
8. Add `lazy=False` to frames that must load at once.
9. Accept 22-character page IDs in stored data.
10. Remove `devices` from pages and configuration.
11. Rename marked methods that use the name of a base class attribute.
12. Open every page in the browser and read the console.
13. Remove the kind argument of `reference` and use `gramlot.dom.getDomNode`.
14. Install `@gramlot/gramlot` 0.6 beside the adapters: their peer
    dependency is `*`.
15. Replace `AsqueelDb.session()` with `open()` and `close()` or `abort()`.
16. Save Visual Editor files as `.grmlt`.
17. Read RPC answers with `read_answer` / `readAnswer`, and rename
    `openChatImage` to `openChatAttachment`.
18. Do not expect the initial value of a `dataSubscriber` path in an
    `ext_data_change` subscriber.
19. From a version before 0.5.x, do section 8 first.

## 8. Upgrade from a version before 0.5.x

This guide starts from 0.5.x. An application on an earlier version must first
make the changes of each release between its version and 0.5.3. Then it does
sections 1 to 7. The sections of `CHANGELOG.md` give the full text.

### 8.1 From 0.3.x to 0.4.0

- `iconSrc`, `iconSize`, `iconColor` and `iconOpacity` are removed. Use `icon`
  with a standard name or an image asset, and `icon_size`, `icon_color` and
  `icon_opacity`. Register a page-local name with `self.addIcon(name, asset)`
  in Python or `this.addIcon(name, asset)` in JavaScript.

### 8.2 From 0.4.0 to 0.5.0

- `htmlEditor` is a frame: a `framePane` with the editing area
  `htmlEditorCanvas` in its center and a toolbar in `top.bar`. Change selectors
  that name `gramlot-html-editor` to `gramlot-html-editor-canvas`. Change
  imports of `HtmlEditor` to `HtmlEditorCanvas`. Use `toolbar=False` to omit
  the toolbar and `canvas_` to give an attribute to the editing area.
- Enter in the chat composer sends the message. Shift+Enter inserts a new
  line. A page with its own chat Logic must delegate `chatDraftKey`.
- `ChatPane` does not reserve a 44px top region. Give a height to content that
  the page puts in `frame.top`.

### 8.3 From 0.5.0 to 0.5.1

- `node.requests.pending` is `true` or `false`. It was `{method, params}` or
  `null`. Change code that reads its content.
- A page with its own `IndexLogic` must also delegate `indexToggleNavigation`,
  `indexToggleSettings`, `indexNavigationDrawer` and `indexNavigationChange`.
- A page with its own chat Logic must also delegate `chatComposerState`.

### 8.4 From 0.5.1 or 0.5.2 to 0.5.3

- `markdownEditor` is a frame, as `htmlEditor`. Change selectors that name
  `gramlot-markdown-editor` to `gramlot-markdown-editor-canvas`. Change
  imports of `MarkdownEditor` to `MarkdownEditorCanvas`. Use `toolbar=False`
  to omit the toolbar.
