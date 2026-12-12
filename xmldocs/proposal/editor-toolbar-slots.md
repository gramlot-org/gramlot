<!-- generated from editor-toolbar-slots.xml by xmldocs: do not edit, edit the XML -->

## Editor toolbars: named slots, slot sets and the insert command
*Proposal · editor-toolbar-slots · 2026-12-09 · draft*

### Problem

An application cannot add its own command to the toolbar of `htmlEditor` or `markdownEditor`. The toolbar accepts only the commands that the editor defines. No command writes given text into the editor. Issue [gramlot-org/gramlot#226](https://github.com/gramlot-org/gramlot/issues/226) asks for this, for example to insert a table.

The toolbar of an editor also uses a syntax of its own. The menu slots of a Page use a different syntax for the same kind of bar.

### Current state

#### Editor toolbars

- `READ` `js/src/builder/gramlot-builder.js:164` · 2026-12-09 — `editorFrame` puts a `menu(presentation="bar")` in `frame.top` and fills it with the toolbar of the editor.
- `READ` `js/src/components/editor-toolbar.js:10` · 2026-12-09 — `editorToolbar(bar, editor, entries)` reads a list of entries. An entry is a group name, a command name or `-`. An unknown entry raises a `TypeError`.
- `READ` `js/src/builder/gramlot-builder.js:139` · 2026-12-09 — The `toolbar` option is `true` (the standard toolbar), `false` (no toolbar) or a list of entries.
- `READ` `src/gramlot/page/builder.py:92` · 2026-12-09 — Python has the same function, `editor_toolbar(bar, editor, entries)`.

*Groups and standard toolbar today*

| Editor | Groups | Standard toolbar |
|---|---|---|
| `htmlEditor` | `history` (undo, redo), `format` (paragraph, bold, italic, underline, strikethrough, color, eraser), `lists` (ul, ol, outdent, indent, align), `insert` (link, image, table, hr), `tools` (find, selectall) | all five groups |
| `markdownEditor` | `history` (undo, redo), `block` (paragraph), `marks` (bold, italic, code), `lists` (ul, ol, outdent, indent), `insert` (link, image, hr) | all five groups |

- `READ` `js/src/components/html-editor-commands.js:36` · 2026-12-09 — The groups of `htmlEditor` are in `HTML_EDITOR_GROUPS`. The standard toolbar is `HTML_EDITOR_TOOLBAR`.
- `READ` `js/src/components/markdown-editor-commands.js:25` · 2026-12-09 — The groups of `markdownEditor` are in `MARKDOWN_EDITOR_GROUPS`. The standard toolbar is `MARKDOWN_EDITOR_TOOLBAR`.
- `READ` `js/src/components/html-editor-commands.js:45` · 2026-12-09 — Two commands open a menu of fixed choices: `paragraph` (block formats) and `align` (alignments). `link`, `image`, `table` and `color` open a form that asks for their parameters.

#### Menu slots

- `READ` `develop:js/src/builder/gramlot-builder.js:397` · 2026-12-09 — `menu(presentation="bar", slots="save,10,|,*,details")` calls the Page methods `slot_save(bar)` and `slot_details(bar)`. A number adds a gap, `|` adds a divider, `*` adds a flexible spacer. A named slot without its Page method raises an error.
- `READ` `develop:src/gramlot/page/builder.py:92` · 2026-12-09 — Python applies the same steps in `_menu_slots(bar, slots)`.

The branch `fix/slot-prefix-parameters` adds slot parameters by prefix: the menu attribute `save_mode="draft"` calls `slot_save(bar, mode="draft")`. The branch is not merged.

#### Insert and replace in the two engines

- `READ` `js/src/components/prose-mirror-engine.js:115` · 2026-12-09 — The ProseMirror engine already calls `tr.replaceSelectionWith(node)` to insert an image or a horizontal line. ProseMirror also has `tr.replaceSelection(slice)` and `tr.insertText(text)`.
- `READ` `js/src/components/prose-mirror-engine.js:70` · 2026-12-09 — Pasted plain text goes through `codec.parse(text)`, which makes ProseMirror nodes from Markdown.
- `READ` `js/node_modules/jodit/esm/core/selection/selection.js:655` · 2026-12-09 — Jodit 4.18.10 has `editor.s.insertHTML(html)` and `editor.s.insertNode(node)`. In one history transaction, they delete a selection that is not empty and then insert.

### Proposed solution

#### 1 · Named slots

Each editor supplies named slots. A named slot is a function that receives the bar and its parameters and adds menulines to the bar. The editor documents each named slot: its name, what it adds and its parameters.

- Each group of today becomes a named slot with the same name and the same commands.
- Each command becomes a named slot with the name of the command. For example `bold` adds one menuline.
- The new slot `insert` adds one menuline that calls the command `insert` (section 3).

The editor toolbar uses the menu slot syntax: names, numbers, `|` and `*`. `|` replaces `-` as the divider.

- **must** — Resolve a slot name in this order: the Page method `slot_<name>`, then the named slot of the editor. A name with neither raises an error.

With this order a Page can replace a named slot of the editor, as a subclass replaces a method of its base page.

#### 2 · Slot sets

A slot set is a named slot list. Each editor supplies three slot sets.

*Proposed slot sets*

| Slot set | `htmlEditor` | `markdownEditor` |
|---|---|---|
| `minimal` | `history,|,bold,italic,|,link` | `history,|,bold,italic,|,link` |
| `standard` | `history,|,format,|,lists,|,insert,|,tools` (today) | `history,|,block,|,marks,|,lists,|,insert` (today) |
| `full` | `standard` plus the new slots of section 5 | `standard` plus the new slots of section 5 |

The `toolbar` option takes `true` (`standard`), `false` (no toolbar) or a string of slots. A slot set name in the string expands in place, so a toolbar can extend a slot set.

**Example — A standard toolbar with one more button**

```python
class Page(BasePage):
    def main(self, root):
        root.markdownEditor(value="^.text", toolbar="standard,*,table")

    def slot_table(self, bar):
        bar.menuline("markdownEditor:insert", caption="Table", icon="table",
                     parameters={"text": "| A | B |\n|---|---|\n| 1 | 2 |"})
```

#### 3 · The insert command

Both editors get the command `insert`. Without a selection, it inserts at the cursor. With a selection, it replaces the selection.

*Parameters of insert*

| Parameter | Meaning |
|---|---|
| `text` | The text to write. Markdown in `markdownEditor`, HTML in `htmlEditor`. |
| `pattern` | Optional. A regular expression applied to the selected text. The result of `selected.replace(pattern, text)` replaces the selection, so `text` can use `$&`, `$1` and the other JavaScript replacement patterns. |

- `markdownEditor`: the selected text is the Markdown of the selection, from the codec. The result goes through `codec.parse()` and `tr.replaceSelection(slice)`.
- `htmlEditor`: the selected text is the HTML of the selection range. The result goes through the DOMPurify sanitizer of the engine and `editor.s.insertHTML()`.
- The insert is one step of the history: one Undo removes it.

**Example — Wrap the selection in a Markdown link**

```python
bar.menuline("markdownEditor:insert", caption="Issue link",
             parameters={"pattern": "#(\\d+)", "text": "[#$1](https://github.com/gramlot-org/gramlot/issues/$1)"})
```

The named slot `insert` takes its parameters by prefix: `markdownEditor(toolbar="standard,insert", insert_text="---", insert_caption="Rule")`. For more than one insert button, the Page writes one slot method for each button.

#### 4 · Slots that open a menu

The slot syntax has no way to put slots inside a dropdown menu. This proposal uses the prefix parameters, without a new grammar.

- **must** — A slot token `X` with the parameter `X_slots` and no slot named `X` becomes a menuline with a dropdown menu. The Builder fills the dropdown with the slots of `X_slots`. `X_caption` and `X_icon` set the menuline.
- **must** — A slot that opens a menu of choices, as `paragraph` and `align`, takes `X_items`: the list of the choices to show, in order.

**Example — A dropdown and a reduced block menu**

```python
root.htmlEditor(value="^.html",
    toolbar="history,|,paragraph,bold,italic,*,tools",
    paragraph_items="p,h1,h2,blockquote",
    tools_slots="find,selectall,|,print", tools_icon="more")
```

The rule is valid for all menu slots, not only for the editors. `tools` is a named slot of `htmlEditor` today, so the example shows a second point: the parameter `X_slots` applies only when no slot named `X` exists.

The character `@` stays reserved for future sections and is not used here.

#### 5 · New named slots

#### htmlEditor

Jodit 4.18.10 has these controls with no Gramlot command today. Each one needs its Jodit plugin in the bundle of the engine.

*Proposed for htmlEditor*

| Slot | Jodit control | Note |
|---|---|---|
| `unlink` | `unlink` | Removes the link at the cursor. |
| `script` | `subscript`, `superscript` | Two toggles. |
| `symbols` | `symbols` | Opens a form of special characters. |
| `clipboard` | `cut`, `copy`, `paste` | Three commands. |
| `copyformat` | `copyformat` | Copies the format of the selection. |
| `font` | `font`, `fontsize`, `lineHeight` | Menus of choices. They write inline styles, which a theme does not control. |
| `fullsize` | `fullsize` | The plugin is already in the bundle. |
| `print` | `print` | Prints the document. |
| `video` | `video` | The iframe CSP of the engine blocks embedded players today. |

#### markdownEditor

The Markdown schema has the nodes `doc`, `paragraph`, `blockquote`, `horizontal_rule`, `heading`, `code_block`, `ordered_list`, `bullet_list`, `list_item`, `text`, `image`, `hard_break` and the marks `em`, `strong`, `link`, `code`. Gramlot adds `source_block`.

*Proposed for markdownEditor*

| Slot | Implementation | Note |
|---|---|---|
| `eraser` | Remove all marks in the selection | Same command as in `htmlEditor`. |
| `selectall` | `selectAll` of prosemirror-commands | Same command as in `htmlEditor`. |
| `unlink` | Remove the `link` mark around the cursor | The link form already has Remove. |
| `hardbreak` | Insert a `hard_break` node | The schema has the node and no command uses it. |
| `table` | `insert` with a Markdown table of the chosen size | The table becomes a `source_block`. The schema has no table node. |

- The slots `find` and a table that the user edits cell by cell need prosemirror-search and prosemirror-tables. Neither is a dependency in `js/package.json`. Strikethrough and task lists need new schema elements: today they stay in a `source_block`.

### Decisions

- **d-divider** `proposed` — Which character divides two segments in an editor toolbar?
   1. **| as in menu slots**: One syntax for all bars. Each current toolbar list changes `-` to `|`.
   2. **keep -**: The editors keep a syntax different from the menu slots.
- **d-dropdown** `proposed` — How does a slot open a dropdown with other slots?
   1. **X_slots parameter**: Uses the prefix rule that exists. No new grammar.
   2. **inline X(a,b)**: Needs a nested parser of the slot string in Python and JavaScript.
- **d-pattern** `proposed` — What does insert with `pattern` do when the selection is empty?
   1. **replace on empty text**: `$&` and the groups become empty, and the result goes in at the cursor.
   2. **disabled**: The menuline is disabled while the selection is empty.

### Consequences

- The change is in Python and JavaScript together: `editor_toolbar`, `editorToolbar`, `_menu_slots`, `#menuSlots`.
- A toolbar list of today, for example `["history", "-", "bold"]`, becomes the string `"history,|,bold"`.
- The documentation of each editor gets a table of its named slots and slot sets, with their parameters.
- The proposal needs the merge of `fix/slot-prefix-parameters` first.

### Related documents

- `issue-226` — markdownEditor: a table in a list item or a quote is serialized as broken Markdown
