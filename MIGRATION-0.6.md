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

- Density, Palette, Mode and Theme are four independent settings.
- Density is a slider from −4 to +4. Zero is the natural size.
- The labels "Theme", "Colors" and "Color mode" are now "Base style",
  "Palette" and "Mode". New tabs: Density, Focus ring, Styling and Widgets.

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
- Icons are Material Symbols Rounded. No icon name is removed.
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

- Python: `genro-toolbox>=0.20.0` is a new requirement.
- JavaScript: `@genrojs/toolbox` 0.20.0 or later.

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
