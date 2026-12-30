# Menus, toolbars, frames and windows

Document ID: **GC-350**.

This chapter describes the shared menu/toolbar model and its composition with
frames and windows. Start with one presentation, then reuse the same commands
in another. For a page you are building, start with the [toolbar recipe and icon library](#gc-350-050). The [gallery tour](355-examples-and-visual-tour.md#gc-355-030) points
to runnable examples. Interaction choices can evolve; use matching packages and
manuals when comparing behavior.

<a id="gc-350-005"></a>
## 005 · Choose a presentation, keep one command hierarchy

A **menu** is a hierarchy of `menuline` entries. A popup displays compact rows;
`presentation="bar"` displays the first level as a toolbar. Submenus still open
as menus. A `dropDownButton` is a separate split action control, not the definition
of a menu.

To choose a code, bind `value` to the selection and supply `values` in place of
explicit entries or an RPC resolver. For example, `values="01:First,02"` shows
**First** and **02**. Choosing **First** writes the text `01`. A `^` pointer
to the list also updates the entries when the list changes.

With the optional `barcodes` collection declared, both controls below read the
formats from the same widget definition. Right-click the group to open the menu.
The check mark follows the field even when the menu is closed.

```python
linear = pane.groupBox(lbl="Barcode", datapath=".linear")
options = "=_gramlot.widgets.enum?widget=barCode&property=format"
linear.filteringSelect(lbl="Format", value="^.format", values=options, default="CODE128")
linear.menu(value="^.format", values=options)
linear.barCode(value="^.value", format="^.format")
```

The absolute path belongs to the page runtime. Its read-only resolver reads
the page grammar when the `=` pointer is evaluated, even before the first
widget instance. It preserves declaration order and accepts nonempty text
codes without commas or colons. Missing or unsupported enums return null.
The resolver neither loads collections nor copies their lists into Data.

| Need | Declaration | What opens |
| --- | --- | --- |
| Context menu on an area | `area.menu()` | Right-click or keyboard context action |
| Popup opened by a normal click | `area.menu(modifiers="*")` | The attached popup |
| Popup opened by Shift+click | `area.menu(modifiers="Shift")` | Only an exact matching modifier combination |
| Horizontal toolbar | `frame.top.menu(presentation="bar")` | First level remains visible |
| Vertical toolbar | `frame.left.menu(presentation="bar", orientation="vertical")` | First level is a vertical rail |
| Classic named menu bar | Add captioned menulines, each with `.menu()` | File, Edit, View open their hierarchies |

Press Tab or Shift+Tab to reach a bar. Use the arrow keys to move between
commands and Enter to activate one. Escape closes an open menu and returns
focus to its trigger. Selection remains visible when the focus moves away.

The opening modifiers are separate from the activation modifiers carried in a
command message. The same command definition can appear in several presentations;
each occurrence has its own Source node and sender identity.

<a id="gc-350-010"></a>
## 010 · Register commands once in JavaScript

Commands belong to a collection. Python selects its prepared package; it does not
repeat command labels or implement a second command registry.

```javascript
import {defineCollection} from '@gramlot/gramlot/components';
import {IndexPage} from '@gramlot/gramlot/page';

export default defineCollection({
    name: 'document-tools',
    components: [],
    registerCommands(gramlot) {
        const documents = gramlot.commands.registerGroup('documents', {
            author: 'Example application',
            description: 'Document editing commands'
        });
        documents.register('save', {
            label: 'Save', icon: 'save', publish: 'save', tooltip: 'Save the draft'
        });
        documents.register('toggleDetails', {
            label: 'Details', publish: 'toggleDetails'
        });
    }
});
```

The generated descriptor is imported through `Page.gramlots`; see the complete
[collection build tutorial](340-components-and-collections-guide.md#gc-340-045).
A namespace identifies a group: `documents:save` and `save` are not interchangeable.
Duplicate namespaces or command names are errors. `icon` is a registered name or an image asset URL, including SVG. SVG is not injected as HTML.

<a id="gc-350-015"></a>
## 015 · One Python helper, popup and toolbar

The page Data supplies the document title, locked, details, hideSave and notice fields under the document path.
The following Page assumes that the collection above has been generated as
`document_tools.widgets`. The helper declares the same hierarchy twice; it does
not move a single Source node between parents.

```python
from gramlot import Page as GramlotPage
from document_tools.widgets import mygramlot as commands

class Page(GramlotPage):
    gramlots = [commands]

    def main(self, root):
        frame = root.framePane(datapath="document", height="360px")
        bar = frame.top.menu(presentation="bar", icon_size=24,
                             background="var(--gramlot-surface-subtle)",
                             border_bottom="1px solid var(--gramlot-border-control)")
        self.document_menu(bar)
        center = frame.center.contentPane(
            frameTarget=True, node_label="document_editor", padding="12px",
            selfsubscribe_save="save", selfsubscribe_toggleDetails="toggleDetails")
        center.p("Right-click this area for the same commands.")
        center.input(value="^.title", live=True)
        center.p("Details", hidden="^.details:=!{}")
        center.p("^.notice", role="status")
        self.document_menu(center.menu())

    def document_menu(self, menu):
        menu.menuline("documents:save", disabled="^.locked",
                      hidden="^.hideSave")
        menu.menuline("-")
        view = menu.menuline(caption="View").menu()
        view.menuline("documents:toggleDetails", checked="^.details")
```

Place the handlers in the JavaScript Logic module of the page. For a Python page `editor.py`, this module is `editor.js` beside it:

```javascript
export class Logic {
    save(node, message) {
        node.SET('.notice', `Save requested for ${node.GET('.title')}`);
    }
    toggleDetails(node, message) {
        node.SET('.details', !node.GET('.details'));
    }
}
```

This example reports an action; it does not write to a database. The recipient owns
application behavior. For real persistence, call a declared endpoint and update
Data after the server accepts the change.

<a id="gc-350-020"></a>
## 020 · Command message and frame recipient

Exactly five fields are delivered:

| Field | Meaning |
| --- | --- |
| `sender` | The Source node of the activated entry |
| `target` | The selected recipient Source node in the nearest frame's center |
| `command` | Qualified registry identity, such as `documents:save` |
| `parameters` | A snapshot of the entry's mapping, with pointer values resolved |
| `modifiers` | Boolean `shift`, `ctrl`, `alt`, `meta` activation keys |

Mark exactly one central descendant `frameTarget=True`. A nested frame establishes
its own recipient scope. Missing/ambiguous recipients or unknown commands do not
silently invoke a global action: dispatch is rejected with a console diagnostic.
The command definition's `publish` names the recipient's message. Messages are
captured before delivery and the runtime checks that sender and recipient still
belong to the live frame.

<a id="gc-350-025"></a>
## 025 · Groups, spacers and ordered overflow

Prefer a `slots` string for toolbar layout. It keeps command order, gaps and
dividers together so you can rearrange the toolbar without rewriting the
methods that build its commands.

<a id="gc-350-language-selector"></a>
**Language selection.** Every Page inherits `slot_languageSelector`.
For example, on a MultiFramePage with its standard Settings slot:

```python
root.menu(presentation="bar", slots="*,languageSelector,settings")
```

A popup can also declare `slots="languageSelector"`. Outside a menu, use
`pane.languageSelector()`. A selection reloads the document with `lang` in
the URL, keeping the other query parameters and fragment. The URL takes
precedence over the saved origin preference, then browser languages.
The formatting locale remains independent. To edit a record field instead,
use `pane.languageSelector(value="^.language", languages="it,en,ar")`.
That form updates the binding without changing the page language.

Use `slots` to compose a menu from methods of the current Page. Each method
adds children directly to the menu. A subclass can override a method or use
one inherited from its base page. This example uses the previously registered
`documents` commands.

```python
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        root.menu(presentation="bar", slots="save,10,|,*,details", save_mode="draft")

    def slot_save(self, bar, mode):
        bar.menuline("documents:save", parameters={"mode": mode})

    def slot_details(self, bar):
        bar.menuline("documents:toggleDetails")
```

The Builder calls `slot_save(bar, mode="draft")`, inserts a 10-pixel gap,
a divider and a flexible spacer, then calls `slot_details(bar)`. An attribute
`<slot>_<parameter>` of the menu gives the keyword `<parameter>` to the slot
`<slot>`. The Builder removes these attributes from the menu before it adds
the menu to the Source. An attribute without a slot of that name stays a menu
attribute. JavaScript uses the same names and order with `root.menu({presentation:
'bar', slots: 'save,10,|,*,details', save_mode: 'draft'})`. It calls
`slot_save(bar, {mode: 'draft'})` and `slot_details(bar, {})`.
A slot name has only letters and digits, and starts with a letter. It cannot contain `@` or `_`.
A named slot requires a Page and its matching method. A missing method
raises an error during authoring. Only the resulting children travel in Source.

For direct composition, add the same kinds of children to the returned menu.

```python
bar = frame.top.menu(presentation="bar", icon_size=24, labelPosition="tooltip")
editing = bar.menuline(group=True)
editing.menuline("documents:save")
editing.menuline("documents:toggleDetails", checked="^.details")
bar.spacer(size=12)
bar.spacer(flex=1)
search = bar.menuline(group=True)
search.input(value="^.search", placeholder="Search", width="12rem")
```

Initialize `document.search` in the Page Data before using this fragment. The visible toolbar is a contiguous prefix. The first non-fitting unit and
all following units enter the vertical popup in declaration order. A group
moves as one unit. No per-item priority or retention flag is required.
Spacers provide layout, not fake commands. Input values and bindings survive
transfer to overflow. A submenu is a hierarchy; a group is a layout unit.

To let a submenu open out into the bar, set `expandInBar` on its parent line.
Declare its commands once. They appear at that position as individual toolbar
commands while they fit. Narrow the catalogue's **Responsive submenus** bar:
**Transfer** (10) folds first, **Editing** (20) second. Open either popup to
use the same commands. Widen the window to see the icons return.

```python
editing = bar.menuline(caption="Editing", icon="edit",
                       expandInBar=20).menu()
```

A larger number keeps the children visible longer. Equal priorities fold from
the end of the bar. Once the submenus have folded, the double chevron takes
the remaining overflow. Omit the option for an ordinary popup.

| `labelPosition` | Toolbar presentation |
| --- | --- |
| `beside` | Icon and text side by side |
| `below` | Icon above a smaller caption |
| `tooltip` | Icon with accessible name and tooltip |

`icon_size` controls the icon separately from the entry's `width`, `height`,
`class_`, `color` and other ordinary Source styles. A line can override its menu's
presentation. Overflow always uses side-by-side icons and labels. Its double
chevron identifies overflow. A filled downward triangle inside the lower-right corner of an icon identifies
a toolbar popup on every side. Nested popup rows use a rightward arrow. Selection uses the toolbar's highlighted
background; popup checked entries retain their check indication.


<a id="gc-350-stack-buttons"></a>
### Stack navigation slots

Use `frame.top.menu(presentation="bar", slots="stackButtons")` for one
central Stack. Supply `stackButtons_stackNode=pages` to point to a Source
node or `stackButtons_stackNodeId="chapters"` for a Stack declared with
`nodeId="chapters"`. Inside a page of the Stack use
`pane.menu(presentation="bar", slots="parentStackButtons")`.
Both slots create the [same component](105-components.md#gc-105-stack-buttons).
The Stack owns the selection, so the controls need no separate binding.

#### When should I use Stack buttons?

Choose a Tab when the page titles and the panels always travel together.
Choose Stack buttons when the navigation shares a toolbar with commands,
lives inside one panel, or appears in several places. A plain Stack works
when a slider or a Data binding chooses the panel. For ordered steps with
validation use the Wizard variant.

For example, the Gallery lesson **One Stack, three controls** keeps Home
on the left and the selected page name on the right. Only the middle
group changes when the user closes a panel.

```python
# In Page.main, inside a container with its own datapath
frame = pane.framePane(height="18rem")
frame.top.menu(presentation="bar", slots="home,|,stackButtons,*,current")
pages = frame.center.stackContainer(selectedPage="^.page")
pages.contentPane(pageName="notes", title="Notes").p("Write a note")
pages.contentPane(pageName="draft", title="Draft", closable=True).p("Draft")
```

Define the two fixed slots on the same Page.

```python
def slot_home(self, bar):
    bar.menuline(group=True).button("Home", action="this.SET('.page', 'notes')")

def slot_current(self, bar):
    bar.menuline(group=True).span("^.page")
```

In GenroPy the source viewer added a custom plus menu as a child of
StackButtons. The legacy code counted those children when inserting page
buttons. Gramlot generates the contents of the control from the panels.
Place custom controls in neighboring slots so their order stays explicit.

<a id="gc-350-form-slots"></a>
### Form toolbar slots

Use the existing toolbar of the detail Form. For example, on a Page with a
memory grid named `grid`:

```python
form = grid.linkedForm(frameCode="ticket", datapath=".ticket", store="memory",
                       toolbar="navigation,*,semaphore,|,formcommands,locker")
form.record.textbox(value="^.description")
```

| Group | Slot | Effect |
| --- | --- | --- |
| Browse | `navigation` | `first,prev,next,last` in collection order. Shift saves before moving. |
| Browse | `dismiss` | Explicit dismissal through the pending-changes guard. Omit it when the dialog already has a close button. |
| Edit | `formcommands` | `delete,add,revert,save` in that order. |
| Edit | `delete`, `add` | Ask before deleting the row or begin a new record. |
| Edit | `revert`, `discard` | Reload from the store or confirm restoration of the local snapshot. |
| Edit | `save` | Save the record. Shift on an insert starts another record after success. |
| State | `locker`, `semaphore` | Toggle the edit lock or show the status light. Select the red light for invalid fields. |

Each group member can be used alone. To place the commands yourself, set
`toolbar=""` and use a bar directly in the Form frame:

```python
form.top.menu(presentation="bar", slots="first,prev,*,semaphore,save,next,last")
```

A single-item memory Form uses `locker,discard,save,semaphore`. It has no row
navigation or deletion. Use collection navigation on a linked Form. The same
names work in JavaScript. An application Page can override `slot_save`, for
example. The composite passes its group to each member method, so the override
also applies inside `formcommands`. Put buttons in the group. A Page override
with required options must be called individually with those options.

**Target.** In GenroPy, `formButton` called `this.form.publish(topic, kw)`.
The Form built `form_<formId>_<topic>` with a command and keyboard modifiers.
Gramlot resolves the Page slot when constructing Source. At activation the
existing `gramlot_form` controller finds the nearest Form store. No global
subscription or application-supplied target is needed. Use the Form frame's
data context for controller bindings.

**Grid controls.** Compose [Grid toolbar slots and row presets](445-grid.md#gc-445-toolbar-slots)
on `frameGrid`. The legacy JavaScript `searchOn` slot used the frame or
search code. Gramlot uses the existing SearchBox in the Grid frame.
A preset menu sends `grid:addrow` only after a choice.

<a id="gc-350-context-targets"></a>
### Context menus on a Grid or Tree

Attach the menu to the widget that owns the command. Use the same handler
for multiple entries and distinguish them by their code.

```python
menu = owner.menu(action='showContext')
menu.menuline(caption='Details', code='info')
tools = owner.menu(modifiers='Shift', title='Tools', auth='developer',
                   action='showContext')
tools.menuline(caption='Internal name', code='name')
```

Here `owner` is the Grid or Tree Source node. The page supplies
`showContext(node, {code, ctxTargetSourceNode, field, row, item, path})`.
A header supplies the field. A cell also supplies the row label. A Tree
entry supplies the item and path. Use `onOpeningMenu` to inspect the target
before display. Returning false vetoes opening. Use `selected_code` to
write the chosen entry code relative to the target.

Right-click opens the default menu. Shift-click opens Tools. Modifiers
match exactly (`Shift`, `Ctrl`, `Alt`, `Meta`, separated by spaces).
`*` selects a plain click. On touch, hold still for the default menu and
its authorized alternatives as submenus. Moving a draggable field after
the hold starts dragging. An early swipe scrolls. Filter the submenu
with `auth` and independently authorize the operation on the server.

<a id="gc-350-navigation-list"></a>
### Navigation lists

Use `navigationList` when each destination needs a title, a description and an
icon. The rows fill the width of the container. Long text wraps. Use a `menu`
for commands and a `tree` for a hierarchy.

`storepath` names a Bag in Data. The direct nodes are the rows, in Bag order.
The node label is the stable key of the row.

| Item attribute | Effect |
| --- | --- |
| `title` | Required text of the row. |
| `description` | Optional text below the title. |
| `icon` | Optional registered icon name or image asset URL. |
| `icon_color` | Optional accent color of the icon tile. The default is the primary color of the theme. |

Other attributes belong to the application. `action` can read them from `item`.

#### Run an action

`action` contains inline code or the name of a Logic method. It receives
`item` (the Bag node), `path` (the key) and `event`. Each click, Enter or Space
runs it once, also on the same row.

```python
"""Open a tool from a list. Each choice runs the action, also on the same row."""
from genro_bag import Bag
from gramlot import Page as GramlotPage


class Page(GramlotPage):
    title = "Tool launcher"

    def main(self, root):
        pane = root.div(datapath="launcher", max_width="36rem")
        pane.dataSetter(".tools", self.tools())
        pane.dataSetter(".count", 0)
        pane.navigationList(
            storepath=".tools", aria_label="Tools",
            action="this.SET('.opened', item.getAttr('title')); this.SET('.count', this.GET('.count') + 1)")
        pane.div("^.opened", lbl="Last tool")
        pane.div("^.count", lbl="Tools opened")

    def tools(self):
        tools = Bag()
        tools.set_item("editor", None, title="Page editor", icon="edit", icon_color="#2f6fde",
                       description="Change the layout and the text of a page")
        tools.set_item("data", None, title="Data browser", icon="database", icon_color="#1f8a5b",
                       description="Read the tables of the application")
        tools.set_item("icons", None, title="Icon catalogue", icon="palette", icon_color="#b4541a",
                       description="Compare the icons of the application in the available weights and colors")
        return tools
```

#### Select a view

Bind `selectedPath` to keep the selected key in Data. The list marks that row
as current. Bind `selectedPage` of a Stack to the same path to show its panel.
A list can use `selectedPath` and `action` together. The selection is written first.

```python
"""Choose a settings section. The selected key also selects the panel."""
from genro_bag import Bag
from gramlot import Page as GramlotPage


class Page(GramlotPage):
    title = "Settings chooser"

    def main(self, root):
        pane = root.div(datapath="settings", max_width="36rem")
        pane.dataSetter(".sections", self.sections())
        pane.dataSetter(".section", "account")
        pane.navigationList(storepath=".sections", selectedPath="^.section", aria_label="Settings")
        panels = pane.stackContainer(selectedPage="^.section", height="8rem")
        account = panels.contentPane(pageName="account")
        account.textbox(value="^.name", lbl="Name")
        region = panels.contentPane(pageName="region")
        region.filteringSelect(value="^.units", lbl="Units", values="metric:Metric,imperial:Imperial")
        about = panels.contentPane(pageName="about")
        about.p("The settings of this example stay in the page.")

    def sections(self):
        sections = Bag()
        sections.set_item("account", None, title="Account", icon="user")
        sections.set_item("region", None, title="Region and units", icon="settings",
                          description="Units for distances and weights")
        sections.set_item("about", None, title="About")
        return sections
```

Set `aria_label` to give the list an accessible name. Tab moves between the
rows. The list has no disabled rows and no nested levels. Omit an unavailable
destination from the Bag. See [the parameters](415-buttons.md#gc-415-navigationlist).

<a id="gc-350-030"></a>
## 030 · Load a submenu directly from a resolver

The menu owns the resolver; no auxiliary `dataRemote` or artificial Data scope
is necessary. The application must provide the declared endpoint.

```python
menu.menuline(caption="More").menu(
    resolver="document_menu", resolver_document_id="^.id", cacheTime=30)
```

A Python endpoint returns a Bag, with stable node labels identifying entries:

```python
from gramlot import endpoint
from genro_bag import Bag

@endpoint
def document_menu(self, document_id):
    result = Bag()
    result.setItem("save", None, kind="command", command="documents:save",
                   parameters=dict(id=document_id), disabled="^.locked",
                   hidden="^.hideSave")
    result.setItem("separator", None, kind="separator")
    view = Bag()
    view.setItem("details", None, kind="command", command="documents:toggleDetails",
                 checked="^.details")
    result.setItem("view", view, kind="submenu", caption="View")
    return result
```

This method belongs inside the Page class. Initialize the referenced Data paths.
`command` entries have no child Bag; separators contain only `kind`; a submenu
has a caption and exactly one content source: a child Bag **or** another resolver.
`checked`, `disabled` and `hidden` accept literal Booleans or live `^` bindings.
Their bindings stay reactive after the resolver returns. The result must be an
acyclic Bag; unsupported record fields are rejected. Empty, loading and error states
are represented in the menu, with retry after failure. Changed resolver arguments
invalidate the active request/projection; a late response must not replace newer content.

<a id="gc-350-035"></a>
## 035 · Frame regions and multiple bars

`framePane` exposes `frame.top`, `.bottom`, `.left`, `.right` and `.center`.
You can place several bars in a region and nest bars. Top/bottom regions stack
bars in rows; lateral regions can place vertical bars side by side. Ordinary
content and inputs remain Source children, with the same binding rules.

Use a borderContainer directly when you want explicit region declarations and
sizes. A framePane provides the prearranged region builders and command recipient
scope. Neither container saves documents automatically.

[Border regions, splitters and drawers](105-components.md#gc-105-100) describes
region sizes, clipping, nested layouts, drawer labels and pointer/keyboard use.
The [parameter reference](345-widget-reference.md#gc-345-framepane) lists the
actual frame declaration and inherited parent contract.

### Declare the MultiFramePage icon bar

To place the built-in settings button at the bottom of the vertical bar,
declare the [menu slots](#gc-350-025) on the page class.

```python
from gramlot import MultiFramePage


class Page(MultiFramePage):
    menubar = "*,settings"
```

Add a frame by defining a slot that calls `openframe`. The first frame
opens at startup. The `settings` slot calls the inherited `opensettings`.

```python
from gramlot import MultiFramePage


class Page(MultiFramePage):
    menubar = "home,*,settings"

    def slot_home(self, bar):
        self.openframe(bar, caption="Home", icon="home", url="/home/")
```

JavaScript uses `static menubar = 'home,*,settings'` and an instance method
`slot_home(bar)`. For a bar built entirely in code, define the instance
method `menubar(self, bar)` in Python or `menubar(bar)` in JavaScript instead.
The page supplies any other named slots, including `leftOpener` and `logout`.

<a id="gc-350-040"></a>
## 040 · Dialog and floatingPane

| Behavior | `dialog` default | `floatingPane` default |
| --- | --- | --- |
| Modal | Yes, including collapsed/maximized | No |
| Close button | Enabled | Enabled |
| Movement | Disabled | Enabled |
| Resize | Disabled | Enabled |
| Collapse | Disabled | Enabled |
| Maximize button | Disabled | Disabled |

```python
window = root.dialog(title="Edit document", open="^editor.open",
                     movable=True, resizable=True, collapsible=True,
                     maximizable=True, maximized="^editor.maximized",
                     width="620px", height="380px")
frame = window.frame
frame.top.menu(presentation="bar")
center = frame.center.contentPane(frameTarget=True, padding="12px", overflow="auto")
center.input(value="^editor.draft.title", live=True, width="100%")
footer = frame.bottom.menu(presentation="bar")
footer.spacer(flex=1)
footer.menuline("documents:save")
```

This fragment assumes initialized editor Data, the standard layout collection,
registered commands and the corresponding central handlers. The full gallery
editor includes Save and Cancel, validation, separate saved/draft Data and reset.
Replacing `root.dialog` with `root.floatingPane` gives the nonmodal version.

`open`, `collapsed`, `maximized`, position and dimensions can bind to Data.
A floating pane can start open inside a tab or stack. If the panel has no
layout box yet, the window keeps its requested dimensions until it can
measure its first visible rectangle. Closing or removing the pane cancels
the pending measurement. No delayed application action is required.

Maximize uses the viewport; Restore recovers normal geometry. Move and resize
are suspended while maximized. Collapsing a maximized window retains that state.
`beforeClose` can veto a user close; application code owns save/discard semantics.
`html_dialog` remains available for the HTML tag, distinct from this window shell.

<a id="gc-350-042"></a>
### 042 · Size a dialog to its contents

A short message can use a small dialog. A long message can grow the same
dialog until the center needs to scroll. Give it a starting width and leave
the height to the content.

```python
dialog = pane.dialog(open="^.open", width="420px", autoSize=True,
                     windowRatio=0.8, resizable=True)
dialog.frame.center.div("^.message")
```

```javascript
const dialog = pane.dialog({open: '^.open', width: '420px', autoSize: true,
                            windowRatio: 0.8, resizable: true});
dialog.frame.center.div('^.message');
```

With these settings, the dialog can grow up to 80% of the viewport on
each axis. A shorter message can shrink it again. For a fixed-width form,
use `autoSize="height"` to fit only the height.

Choose one ratio in (0, 1]. `windowRatio` uses the page viewport.
`parentRatio` uses the preceding open modal dialog in the same document,
or the viewport for a top-level dialog. The opening order determines the
parent, even for siblings in Source. Ratios follow changes in reference size.

| autoSize | Width | Height |
| --- | --- | --- |
| False (default) | Ratio or declared width | Ratio or declared height |
| True | Start at declared or theme width, grow for overflow up to the cap | Fit content up to the cap |
| `"height"` | Keep the declared or theme width | Fit content up to the cap |

For content fitting the default cap is 90% of the viewport. The window's
minimum dimensions and viewport margins still apply. The height includes
the title and frame bars. Overflow scrolls in the center. A nested
`borderContainer`, `framePane`, `stackContainer` or `tabContainer` uses the
available height up to the cap. The dialog measures live content without
rebuilding children. Changes to text, visibility and child size trigger fitting.

Moving retains automatic sizing. Resizing by pointer or keyboard suspends
it until the dialog reopens. Maximizing and collapsing preserve the session.
Only user geometry changes write back to bound dimensions. Both builders
support these sizing options on `dialog` and `floatingPane`.

<a id="gc-350-043"></a>
### 043 · Keep floating windows inside a container

`movable` controls whether the user can move a floating pane. Independently,
`constrainTo` sets its coordinate system and limits. Omit it for the page
viewport. Supply a rendered container with its own size, either by Source
reference or by its `nodeId` (distinct from the HTML `id`).

```python
workspace = pane.div(nodeId='tools', height='400px')
win = workspace.floatingPane(constrainTo=workspace, movable=False,
                             parentRatio=0.8, open=True)
win.frame.center.div('Tools')
```

```javascript
const workspace = pane.div({nodeId: 'tools', height: '400px'});
const win = workspace.floatingPane({constrainTo: 'tools', movable: false,
                                    parentRatio: 0.8, open: true});
win.frame.center.div('Tools');
```

Positions and percentages use the container's inner box. Moving, resizing
and maximizing stay inside it. Hiding the container hides its panes without
changing their open state.

For a floating pane, `parentRatio` uses this box, or the viewport if unconstrained.
`windowRatio` always uses the viewport. The pane still fits inside its container.
With `autoSize`, the ratio caps content fitting. The default cap is 90% of
the local area, or of the viewport when unconstrained. Manual resize suspends
automatic sizing until reopening. Moving alone preserves it.

<a id="gc-350-045"></a>
## 045 · Try and compare

See [the visual tour](355-examples-and-visual-tour.md) for screenshots and the
Python gallery chapters. Try changing a bound field, opening a submenu, hiding
a command, narrowing the toolbar, maximizing/restoring a window and closing it
with unsaved Data. The example tells you which actions commit or discard its draft.

Check [all parameters and defaults](345-widget-reference.md) before adding an
option. Unknown slot names, client persistence, server persistence and custom
keyboard shortcuts are not implicit features of the menu system.

<a id="gc-350-050"></a>

## 050 · Give each page a recognizable toolbar

When someone switches from Orders to Customers, they should be able to find the page commands in the same place. Put commands for the current workspace in the top region of its frame. Keep application navigation in the index rail. Put a selection count or a result message below the work. A grid already has a command strip. Add grid-specific commands to its existing `frameGrid.toolbar`.

In Gramlot a *slotbar* is a use of `menu(presentation="bar")`. Each `menuline` declares a command. A group can host an ordinary bound widget. The following fragment belongs to a frame with `datapath="orders"`. It assumes the application registered its Save command and marked the editor as the frame recipient as shown in §020.

```python
from gramlot import IndexPage

bar = frame.top.menu(presentation="bar", aria_label="Order tools", icon_size=20,
                     background="var(--gramlot-surface-subtle)",
                     border_bottom="1px solid var(--gramlot-border-control)")
bar.menuline("documents:save")
search = bar.menuline(group=True)
search.textbox(lbl="Search", value="^.query")
bar.spacer(flex=1)
view = bar.menuline(caption="View", icon="settings").menu()
view.menuline(caption="Details", icon="eye", checked="^.details",
              action="this.SET('.details', !this.GET('.details'))")
```

Put the most frequently used command first. Keep a caption beside unfamiliar symbols. A familiar command in a narrow rail can use `labelPosition="tooltip"` and still needs its caption. A grid toolbar uses the subtle surface and a one-pixel divider. For a continuous graphite strip, give the menu the class `gramlot-toolbar-graphite`. Apply these once to the strip. A checked or disabled command then uses the widget's own state styling.

Use a group for controls that belong together when space runs out. Use a submenu for a named choice such as View. A flexible spacer aligns trailing commands. At narrow widths the first group that no longer fits and the following commands move into the overflow menu in their original order. Group only controls small enough to use together on a phone.

When multiple pages share an action, put its caption, icon and publish target in the command registration. Both the toolbar and the context menu can then declare just `menuline("documents:save")`. Use a page-local action for a local change such as toggling Details.

In the catalogue, select a toolbar and its destination. A direct
`frame.menu(presentation="bar", region="^.position")` keeps the same commands
as it moves. Top, bottom and center stack horizontal strips. Left and right
place vertical strips side by side, in declaration order. Keep ordinary frame
content in its region pane. Adjacent toolbars on the same outer side share a one-pixel divider.

Use `bar.menuline("-")` for a visible divider, `bar.spacer(size=16)` for a
fixed gap and `bar.spacer(flex=1)` to push trailing commands to the far end.
The strip never shows a scrollbar. It folds eligible submenus, then reserves
room for the double chevron and places the remaining commands in its popup.

Set `showTooltip=False` on a menu to suppress hover text. By default its commands
show their captions, or their own `tooltip` string or read binding. With
`labelPosition="below"` each icon has a caption underneath and the strip grows
to fit it. The accessible name is available in both modes.

A frame (including a frameGrid), menu or individual menuline can bind
`icon_color` and `icon_opacity` (0 to 1). Each property inherits independently.
The icon colour tints the silhouette of a monochrome SVG. A command can bind
`badge="^.count"` and `badge_color` for the badge fill. Zero is visible;
null or empty hides the badge. The same opacity applies to the command icon and its caption, including in overflow. The badge keeps its own opacity.

For zoom, bind the magnifier's caption to the percentage (for example, `caption="^.zoom:{}%"`). Place a vertical slider inside the submenu's content pane. Bind it to the same Data with `thin=True`, `showValue=True` and `live=True`. Use `autofocus=True` to send keyboard focus to the slider when the popup opens. Escape returns focus to the magnifier.

<a id="gc-350-055"></a>

## 055 · Choose a shared SVG by the action

Gramlot icons are Phosphor icons. Every page uses Phosphor for the 132 base Gramlot icon names. A page without a theme root, for example a standalone bundle or a page of another server, uses the drawings embedded in the runtime. Write `bar.menuline(caption="Save", icon="save")` to use the Phosphor floppy disk. Use `grid` for a drawing grid (Phosphor `grid-nine`) and `table` for tabular data. Use `align-left` for text alignment. Gramlot maps it to Phosphor’s `text-align-left`. Keep using the Gramlot name in bindings and commands.

The host serves the drawings with the installed themes, including on mounted pages and in frames. Under that theme root, `gramlot-index/phosphor/save.svg` is Regular and `gramlot-index/phosphor/save-fill.svg` is Fill. A page may pass an explicit image URL when it needs a fixed drawing or register its own name with `addIcon`. Use the page's actual theme root for those URLs. The mapping to upstream names is distributed in `gramlot-index/phosphor/names.json`, with the Phosphor MIT license beside it. To refresh the shipped drawings from the repository, run `python scripts/prepare_phosphor_icons.py phosphor-icons-core-2.1.1.tgz` with the official npm archive. The script verifies its checksum before generating the SVG files.

A host that cannot serve the drawings as files gives them to the page with `setHostedIconAssets(document, assets)` of `@gramlot/gramlot`. A page opened from `file:` is an example: the browser refuses a CSS mask image from a `file:` URL. `assets` maps a hosted icon name to its weights `regular`, `thin`, `light` and `bold` (`HOSTED_ICON_WEIGHTS`). Each value is an icon asset, usually a `data:image/svg+xml` URL. `regular` is the drawing of the icon. `thin`, `light` and `bold` are the drawings of the Weight setting. A name or a weight without an asset keeps its file under the theme root. Call it before the page mounts. Without the call, nothing changes. The Gramlot serverless directory export writes every hosted icon this way.

```javascript
import {setHostedIconAssets} from '@gramlot/gramlot';
setHostedIconAssets(document, {save: {regular: 'data:image/svg+xml;base64,…', bold: 'data:image/svg+xml;base64,…'}});
```

### Base, sector and custom icons

Every hosted page can use any of the 132 base names. The Icons tab organizes them into 11 task groups directly under **base**. Open a group to see its drawings, for example `base>formatting>align-left`. Sector branches can display the same drawing again. For example, `truck` belongs to `base>business>truck` and also appears under transport and logistics. Choose `confirm` for the action and `success` for its outcome, `users` for people and `group` for a shared folder. A chat page uses `model` to choose a model, `agent` for an agent, `prompt` to edit the instructions and `chat-new` to start a new conversation.

A site can enable whole sets (`transport`, `sport`, `logistics`, `commerce`, `health`), pick individual names, and supply local artwork. Configure the server serving its pages once. A mounted application with its own server takes its own selection. Here a club uses all sport icons, the bus drawing and its crest. The bus keeps its public name and a page can use `root.button("Team bus", icon="bus")`.

```python
from gramlot.server import GramlotFileServer

site_icons = {
    "sets": ["sport"],
    "names": ["bus"],
    "assets": {"club-crest": "assets/club-crest.svg"},
}
server = GramlotFileServer(pages_dir, site_icons=site_icons)
```

JavaScript uses the same object with the option `siteIcons`. Serve the crest at the indicated asset URL. A relative site asset is resolved from the application mount on every page. Sector previews in the Catalog remain browsable before a site enables them. A name already supplied by the base or selected for the site cannot be redefined. Page-specific artwork still uses `Page.addIcon`.

In Catalog → Icons, **On site** edits a draft initialized from the current site. Base drawings have a locked check everywhere they appear. Select an optional drawing or check a sector to include all its optional drawings. A partial selection shows a mixed checkbox. Removing one member of a whole sector keeps its other members as individual names. The custom branch and its count follow the draft. The assets branch lets you include registered artwork. **Copy site_icons** copies a Python assignment containing the sets, individual names and original asset URLs. Each Catalog instance owns its draft.

To enable shared editing, configure the same private `site_icon_directory` on all file-server mounts of the site (`siteIconDirectory` in JavaScript). **Save site icon set** saves the checked optional names, sectors and asset URLs there. New pages read that selection before rendering. Configure different directories for independent sites. The Gallery accepts an explicit `GRAMLOT_SITE_ICON_DIRECTORY` and defaults to `$XDG_STATE_HOME/gramlot/newgallery/icons` (or `~/.local/state/gramlot/newgallery/icons`).

Use the **Icon size (px)** slider in the Icons toolbar to set one size for every preview state (10–48 px, default 32 px). **Options** opens by default. Drag the divider to resize it. Under **All states**, set Radius (0–32 px) and Padding (0–16 px per side) once for all four states. The glyph and box keep their dimensions when the state changes. In **Options**, choose a theme color such as `primary`, `on-surface` or `surface-container`. The list shows a swatch beside each color name. The field also shows the selected swatch when the list is closed. Both use the preview’s Light or Dark scheme. **Save theme preset** saves the glyph and box settings for Normal, Hover, Selected and Checked together for the displayed theme. An active tab uses Selected. A pressed toggle or checked menu option uses Checked. These states take precedence over pointer hover. Choose a state in Options to preview it independently of the site membership checkboxes. Light and dark resolve the same color name against the current scheme. Newly opened pages and frames read the saved presets. A widget can override the shared glyph with `icon_color`, `icon_size` or `icon_opacity`. Its CSS can override the box with `--gramlot-icon-box-background`, `--gramlot-icon-box-outline` `--gramlot-icon-box-radius` and `--gramlot-icon-box-padding`. Preview controls remain available to visitors. Both save commands require the host's `admin` permission.

#### Complete base inventory

| Group | Icons | Gramlot names |
| --- | ---: | --- |
| access | 8 | `key`, `lock`, `login`, `logout`, `unlock`, `user`, `user-add`, `users` |
| business | 7 | `bank`, `calendar`, `clock`, `credit-card`, `package`, `receipt`, `truck` |
| communication | 13 | `agent`, `chat`, `chat-new`, `email`, `globe`, `location`, `model`, `notification`, `notification-off`, `phone`, `prompt`, `send`, `share` |
| data | 13 | `chart`, `database`, `filter`, `filter-clear`, `grid`, `list`, `refresh`, `search`, `sort-ascending`, `sort-descending`, `table`, `tag`, `tree` |
| edit | 10 | `copy`, `cut`, `duplicate`, `history`, `link`, `paste`, `redo`, `select-all`, `undo`, `unlink` |
| files | 14 | `archive`, `attachment`, `document`, `download`, `export`, `folder`, `folder-new`, `group`, `import`, `new`, `open`, `print`, `save`, `upload` |
| formatting | 15 | `align-center`, `align-justify`, `align-left`, `align-right`, `bold`, `horizontal-rule`, `indent`, `italic`, `list-bulleted`, `list-numbered`, `outdent`, `paragraph`, `strikethrough`, `text`, `underline` |
| media | 10 | `circle`, `crop`, `cursor`, `eraser`, `image`, `palette`, `pause`, `play`, `rotate-right`, `stop` |
| navigation | 14 | `applications`, `arrow-up-right`, `bookmark`, `caret-double-right`, `caret-down`, `caret-up`, `favorite`, `first`, `home`, `last`, `navigation`, `next`, `pin`, `previous` |
| system | 17 | `book`, `cancel`, `code`, `confirm`, `delete`, `edit`, `error`, `eye`, `eye-off`, `help`, `info`, `inspector`, `loading`, `more`, `settings`, `success`, `warning` |
| workspace | 11 | `collapse`, `columns`, `detach`, `expand`, `layers`, `panel-bottom`, `panel-left`, `panel-right`, `panel-top`, `zoom-in`, `zoom-out` |

Use the open-book icon `book` for Documentation. The four pane-position icons are `panel-top`, `panel-bottom`, `panel-left` and `panel-right`. Reuse the same SVG keys on field or page actions. Hosts serving the shared themes expose each SVG at `/themes/gramlot-index/icons/<key>.svg`. <a href="../../gramlot-themes-and-icons.zip">Download the themes, icons and authoring skill</a>.


Python and JavaScript pages can use `"save"` as the value of `icon`. This also works inside an ordinary Page. No IndexPage import is needed. For environments that author image URLs directly, the archive supplies the same individual SVG files. Each filename is the command key followed by `.svg`.

| When the user wants to… | Choose |
| --- | --- |
| Create a document, open it, save edits or archive it | `new`, `open`, `save`, `archive` |
| Copy to the clipboard or create another record immediately | `copy` for the clipboard, `duplicate` for a second record |
| Move data between a file and the application | `import` or `export`. Use `upload` and `download` for file transfers |
| Find a record or restrict the records shown | `search` for a query, `filter` for selection criteria |
| Switch representation or leave the current pane | `table`, `chart`, `tree` or `detach` |
| Examine an element, configure the workspace or end a session | `inspector`, `settings` or `logout` |

In the catalogue, open **New** in Documents and **Navigate** in the vertical rail. A filled downward triangle overlaps the lower-right corner of each popup icon on both bars. Hover or focus a command to identify it. Selecting it highlights the command and shows its exact key in the status bar. When space is tight, open the overflow menu to reach the remaining commands. Open Settings in the index to compare palettes while keeping the selection.

<a href="../../toolbar-icons.zip">Download the SVG library</a> · <a href="../../toolbar-example.zip">Download the runnable Python catalogue for GramlotServer</a>

Select 24, 28, 32, 36 or 40 px above the graphite toolbars to compare desktop heights. The icon strips resize together. The initial 28 px strip uses 18 px icons. Each strip follows the axis of its frame region. Touch commands retain a minimum 44 px hit area, including the overflow opener.

<a id="gc-350-060"></a>

## 060 · Build your first icon toolbar

In the Base gallery, open **Labels, boxes and icons → Icons → Use an icon**. Choose **Tree**, then **Chart**. The heading and button display the selected icon. Press **Use this view** to show its name. Open **Code** to see the complete page in Python, JavaScript or Rust.

Start with a menu in bar presentation. Give the bar a name such as *Views*. For each command, choose a supplied SVG by meaning and give it a caption. Put the current choice in the containing pane's Data. A command sets that value once. Its checked state and the status line both read it. The menu already handles focus, hover and overflow.

| What you want to add | What to use |
| --- | --- |
| A row of page actions | A frame region with a bar menu. Add commands to the existing frameGrid toolbar for grid actions. |
| More room between commands | A separator for a visible boundary, a fixed spacer for a gap or an elastic spacer before trailing actions. |
| Commands that fold together | Give the submenu a caption and an icon. Set a higher `expandInBar` priority on the submenu that should stay expanded longer. |
| A changing count or appearance | Bind the badge to its count. Set the shared icon colour and opacity on the frame or bar, then override individual commands where needed. |
| Zoom with a readable percentage | Put a thin vertical slider in the magnifier popup. Bind the caption and the slider to the same percentage. |

Next open the **Catalogue** tab in the same lesson. Switch the labels below the icons, move a bar to the side and narrow the window. Check that you can still identify a command by keyboard and reach it through overflow. Use this lesson when choosing an SVG or checking a toolbar design.

Keep page code focused on the action. A list of names and a short loop are enough to declare related commands. Hand-built SVG buttons, resize listeners, custom chevrons and controllers that copy a value between widgets duplicate behavior the framework already supplies.

<a id="gc-350-065"></a>

## 065 · Choose the index sidebar tools

Set `sidebar_tools` on a Python `IndexPage` subclass or `static sidebarTools` on a JavaScript subclass. The order of the entries is their order on the bar. The default is navigation, the page's toolbar hook, then settings. The hook adds a flexible spacer by default. An empty list omits the rail. Each custom entry takes the same attributes as a native menu line.

```python
class ProjectIndex(IndexPage):
    sidebar_tools = (
        "navigation",
        {"caption": "Documentation", "icon": "book", "publish": "openDocs"},
        "toolbar",
        "settings",
    )
```

The page handles the `openDocs` topic. Omit an entry to hide that command.

Set `navigation_drawer = False` on a Python subclass or `static navigationDrawer = false` on a JavaScript subclass for a continuous workspace. The navigation region then has no drawer handle on its edge. Only the Navigation tool of the rail opens and closes it. The splitter still resizes it. The tab strip and the open page touch the navigation boundary, because the page sets `--gramlot-tab-inset` to `0px`. This option needs the `"navigation"` entry in `sidebar_tools`.

`--gramlot-tab-inset` is the inline inset of a tab strip and, in an `IndexPage`, of its tab content. The default is `8px`. Set it in a theme or on a container to change the inset of the tabs inside it.

### Icons: one name or asset, one presentation namespace

Use `icon="save"` for a standard name or `icon="/assets/logo.svg"` for an image
asset. `icon` and `icon_size`, `icon_color`, `icon_opacity` accept ordinary
reactive bindings. Numeric sizes are pixels; opacity is between 0 and 1.

```python
class Page(BasePage):
    def main(self, root):
        self.addIcon("brand", "/assets/brand.svg")
        pane = root.contentPane(datapath="editor")
        pane.button("Save", icon="save", icon_size="^.foo?icnsz")
        pane.button("Brand", icon="brand", icon_color="^.color",
                    icon_opacity="^.opacity")
```

Here `.foo?icnsz` reads the `icnsz` attribute of the `.foo` Data node. There is
no dot before `?`. Changing that attribute changes the displayed icon size.
The same namespace applies to buttons, menu commands and toolbars, tab captions,
tree row icons, drawer icons and HTML headings. Tree rows may provide their own
`icon` attribute. Tab icons belong to the panel's caption.

Python `self.addIcon(name, asset)` and JavaScript `this.addIcon(name, asset)`
register a custom name for the page. Names cannot replace standard names or an
already registered name. Unknown names fail explicitly. A remote Source response
can supply additional custom names; identical declarations on subsequent responses
retain their identity. Names do not leak into another page. Direct assets remain
image URLs: SVG markup is not inserted into the document. External assets still
require access to their URL; registration does not embed external files.

A custom widget declares an internal element with the `iconslot` attribute. The
framework fills that slot and projects `icon_` appearance through the same Data
binding mechanism as other attributes. The element can be a `span` or `div`.
A widget does not implement a separate name resolver or copy the icon catalogue.
`iconSrc`, `iconSize`, `iconColor` and `iconOpacity` are replaced by this contract.

<a id="gc-350-070"></a>
## 070 · Application settings with SettingsPane

Use one SettingsPane per application. IndexPage and MultiFramePage build it
inside their settings window. A plain index with no application sections
opens **Appearance → Theme**. Activate **Appearance** to expand or
collapse the group without changing the current editor. Its three children
are **Theme**, **Style** and **Widgets**. Their selection paths are
`appearance.theme`, `appearance.style` and `appearance.widgets`. MultiFramePage adds **Tabs** before Appearance to control
the frame strip.

Under **Appearance → Theme**, choose **System**, **Light** or **Dark**.
**Brightness** starts in the middle. With a neutral tint, the main background
is very light gray (`#f5f5f5`) in Light and very dark gray (`#141414`) in Dark.
Increase Brightness to lighten the background in either scheme. The main
surface retains a little room for Tint at both ends of the slider.

Use **Tint** to give both schemes the same subtle hue. For example, orange
makes the light background ivory and the dark one warm brown. Pick any gray
to remove the tint. System follows the device and keeps both preferences.
Both controls adjust backgrounds even when the theme locks the palette.

Here is a minimal Python index with only the inherited settings.

```python
from genro_bag import Bag
from gramlot import IndexPage

class Page(IndexPage):
    navigation = Bag()
```

The JavaScript equivalent uses a static navigation Bag.

```javascript
import {Bag, IndexPage} from '@gramlot/gramlot';

export class Page extends IndexPage {
    static navigation = new Bag();
}
```

As for any IndexPage, supply the browser companion (`index.js` for a Python
`index.py`, or `index_aux.js` for a JavaScript `index.js`).

```javascript
export {IndexLogic as Logic} from '@gramlot/gramlot/page';
```

### Add application sections

Add this method to the Python class. Enter a name, expand Connections with
Right Arrow and select Proxy with Enter. Return to General to see the draft.

```python
    def settings(self, options):
        options.section("general", "General").formlet().textbox(
            lbl="Display name", value="^.displayName", live=True)
        options.section("connections", "Connections").formlet().textbox(
            lbl="Server", value="^.server")
        options.section("connections.proxy", "Proxy").formlet().textbox(
            lbl="Proxy host", value="^.proxy")
```

Use the same paths in the JavaScript class.

```javascript
    settings(options) {
        options.section('general', 'General').formlet().textbox({
            lbl:'Display name', value:'^.displayName', live:true});
        options.section('connections', 'Connections').formlet().textbox({
            lbl:'Server', value:'^.server'});
        options.section('connections.proxy', 'Proxy').formlet().textbox({
            lbl:'Proxy host', value:'^.proxy'});
    }
```

Declare parents first. Each path segment starts with an ASCII letter followed
by letters, digits or underscores. Use unique paths and translate titles.
Each section returns a native contentPane. The first section opens initially.
The component owns `.sections` and `.selectedPath` in the shell Data.
The tree writes the path and the stack shows the matching page, keeping
other editors mounted. Closing and reopening the window retains selection
and drafts. The standard controls keep their existing theme storage and
shared widget paths. Applications own their fields, persistence and secrets.

### Migrate a settings panel

Replace manual OptionsPane construction and calls to the base settings
method with the hook above. Move application fields into sections.
Do not register Appearance or any of its descendants. The framework appends
it exactly once after the application hook and the applicable common sections.
The hook returns nothing. MultiFramePage reserves `tabs` for frame visibility.

For a custom FramePage with its own settings surface, set a nonempty shell
datapath and create `SettingsPane(parent, page=self)` or
`new SettingsPane(parent, {page:this})` once in that surface. Use the same
shell Data context for the theme controller. IndexPage and MultiFramePage
already provide both the surface and controller.

IndexPage places Settings last on its default rail. If you replace that rail
with a top bar in `command_bar(self, frame)` or `commandBar(frame)`, keep
one Settings gear immediately before the right panel opener, or last if
there is no right panel. Bind its checked state to `^.settingsOpen` in the
shell context and use `gramlot_index.indexToggleSettings`. Give the right
panel its own state. On MultiFramePage use the `settings` slot or call
`opensettings(bar)` once in a programmatic menu.

Check the gear with Enter and a pointer at 1280 and 390 CSS pixels.
Opening or closing Settings must preserve the state of the side panels.
The default settings window width is 44rem,
adjustable with `--gramlot-comp-settings-width`. At 32rem or less of pane
width, navigation moves above the editor. On wider panes, drag the
divider or focus it and use Left and Right to resize the navigation area.
The shaded navigation surface and the editor use the current theme.
The same layout applies to an independent OptionsPane.

### Other tree-based editors

Use the generic OptionsPane for an independent editor outside application
settings. Construct `OptionsPane(pane, datapath=".personal", title="Personal")`
or `new OptionsPane(pane, {datapath:'.personal', title:'Personal'})`.
It uses the same section API without inherited branches. Give a second
instance a different datapath such as `.team`. The same relative field
bindings then edit separate drafts. Both require a bounded parent or an
explicit CSS height.

### Search and section commands

SettingsPane always shows both toolbars. Type part of a caption to filter the
tree. Clear the query with Escape or the clear button. Filtering keeps the
current editor and its draft. The right bar starts with the section title.
Style and Widgets use Phosphor `undo` icons with **Reset style** and
**Reset widgets** as tooltips and accessible names. Theme keeps the same
header height with no reset command.

For an independent OptionsPane the boolean `toolbar` defaults to false.
Enable it to use `tools`. The callback receives the section's native menu
after the title and flexible spacer. Add menu lines or groups directly.
Each callback runs once at construction. Switching sections shows only the
current commands, and `section` still returns the contentPane for the fields.

```python
def proxy_tools(bar):
    bar.menuline(caption="Clear proxy", action="this.SET('.proxy', '')")

options = OptionsPane(pane, datapath=".personal", title="Personal", toolbar=True)
options.section("network", "Network").p("Network preferences")
options.section("network.proxy", "Proxy", tools=proxy_tools).textbox(value="^.proxy")
```

```javascript
const options = new OptionsPane(pane, {datapath:'.personal', title:'Personal', toolbar:true});
options.section('network', 'Network').p('Network preferences');
options.section('network.proxy', 'Proxy', {
    tools:bar => bar.menuline({caption:'Clear proxy', action:"this.SET('.proxy', '')"})
}).textbox({value:'^.proxy'});
```

The filter uses `.sectionSearch` in the pane context. For a translated
OptionsPane, pass `search_label` and `clear_label` in Python or `searchLabel`
and `clearLabel` in JavaScript. SettingsPane takes both labels from the frame.

<a href="../../options-pane.zip">Download the Python example</a>. Unzip it and open its index.py with GramlotServer.

<a id="gc-350-075"></a>
## 075 · One primary toolbar for a host page and its iframe

A host page can show the commands of the page in its iframe in its own menu.
The page in the iframe then hides its primary toolbar. The two pages use the
frame connection and the core logic group `gramlot_hosted`.

The page in the iframe declares what it offers. The paths are plain Data paths.
They can be relative to the datapath of the `dataController`.

```python
root.dataController(
    func="gramlot_hosted.offer", _onStart=True, datapath="editor",
    accepted_path=".hosted",
    commands={"save": {"action": "save", "enabled": ".canSave"}},
    states={"dirty": ".dirty"},
    preferences={"wrap": ".wrap"})
# The page defines slot_save(bar).
root.menu(presentation="bar", slots="save", datapath="editor", hidden="^.hosted")
```

The host names one iframe, one Data branch and the IDs that it accepts.

```python
root.iframe(id="editor-frame", src="/editor/")
root.dataController(
    func="gramlot_hosted.host", _onStart=True, datapath="studio",
    iframe="editor-frame", path=".editor",
    commands="save", states="dirty", preferences="wrap")
bar = root.menu(presentation="bar", datapath="studio.editor")
bar.menuline(caption="Save", icon="save", action="gramlot_hosted.activate",
             parameters={"command": "save"},
             hidden="^.commands.save.hidden", disabled="^.commands.save.disabled")
```

JavaScript uses the same names in one attribute object.

| Host Data below `path` | Value |
| --- | --- |
| `accepted` | True while the page in the iframe is accepted |
| `commands.<id>.hidden` | True when the page does not offer the command |
| `commands.<id>.disabled` | True when the command is not available |
| `states.<id>` | The boolean state |
| `preferences.<id>` | The scalar value, or null. The host can write it |

These rules apply:

- `action` is the name of a logic method. It receives the `dataController` node
  and `{command}`. Without `enabled`, the command is always enabled.
- `activate` reads the datapath of its menu line to find the host branch. Give the
  bar a variable datapath to follow the active iframe.
- A page has one offer. Use one host declaration for each iframe.
- The declarations read their paths and their IDs once, at the start.
- `accepted_path` is true only after the host accepts the offer.
- Core resets both pages after a reload, a removal or a disposal.
- The two pages have the same origin. A popup is not hosted.
- No Data path and no code crosses the frame.

Keep one SettingsPane in the host. Bind the fields of the active application to
`preferences` in a section of `settings(options)`. Declare the host sections
first. SettingsPane adds Appearance last.

<a id="gc-350-app-switcher"></a>
### Switch between applications

Use AppSwitcher for independent same-origin applications. The server builds
an ordered Bag for the signed-in user in apps(). Only include permitted entries
and display metadata. Each destination must enforce its own authorization.

```python
from genro_bag import Bag
from gramlot import AppSwitcher


class Page(AppSwitcher):
    title = "Office"
    shell_id = "office"
    datapath = "office"
    theme_group = "office"

    def apps(self):
        apps = Bag()
        apps.set_item("orders", None, title="Orders", url="/orders/",
                      icon="list", description="Review open orders")
        return apps
```

Use a stable key starting with a letter or underscore, followed by letters,
digits, underscores or hyphens. Use root-relative paths. Set logo_url for the
brand image. The optional home(self, pane) builds a welcomePane for first
entry only. The reserved key home stays out of the menu. Without Home the
first permitted app opens. An empty catalog loads no app.

The native bar uses brand, *, appNavigation. Selection writes .active.
Each frame loads on first selection and stays mounted until the launcher
closes or reloads. Extensions to behavior(shell) call the inherited method.
Each application owns its commands and preferences. The host acknowledges
toolbar offers without importing private settings. Theme, Style and Widgets
are shared in both directions. Set the same theme_group on standalone pages
for shared saved appearance. JavaScript uses logoUrl, shellId and themeGroup.
