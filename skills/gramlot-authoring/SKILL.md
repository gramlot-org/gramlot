---
name: gramlot-authoring
description: Design, implement and review Gramlot application pages. Use for forms, workspaces, commands, grids, relational data and shared state, especially with Python, Kajenn and Asqueel. Consult the backend contracts when implementing JavaScript or Rust equivalents.
---

# Build an application with Gramlot

Start with a user action and its observable result. For “choose a customer and load their invoices”, first decide what choosing a customer means. Does selecting a row immediately load invoices, or does the user review the choice and press Load? That decision determines the binding and when a server call runs.

**Further contracts for 0.4.0:** [Data and pointers](https://github.com/gramlot-org/gramlot/blob/v0.4.0/docs_llm/public/097-data-binding.md), [server calls](https://github.com/gramlot-org/gramlot/blob/v0.4.0/docs_llm/public/098-server-calls.md), [remote content](https://github.com/gramlot-org/gramlot/blob/v0.4.0/docs_llm/public/099-remote-content.md), [theme conventions](https://github.com/gramlot-org/gramlot/blob/v0.4.0/docs_llm/public/096-themes-and-css.md), [menus, toolbars and icons](https://github.com/gramlot-org/gramlot/blob/v0.4.0/docs_llm/public/350-menus-toolbars-and-windows.md).

**Vocabulary.** A formlet lays out related fields; its `datapath` gives descendants a Data address to work from. A `dataRpc` calls a registered endpoint. A PageStore owns server-side page state and can synchronize selected branches with clients.

## Source and Data, from the first field

**Source describes the interface.** A Python Page builds a tree of declarations. A formlet contains fields, a frame contains regions, and a button declares a command. The shared browser runtime renders that tree.

**Data holds the current values.** Each page instance has a Data Bag. A Bag is an ordered tree of named nodes; a node can hold a value, a nested Bag and attributes. A customer's name, a draft quantity and the selected record ID belong here. A Python Page instance is recreated for server calls. Store durable records in the database; use PageStore when server-side page state or synchronization is part of the requirement.

**A binding connects a Source declaration to a Data location.** Here is an entire Python page with two independent addresses:

```python
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        # Each instance resolves the same relative pointers against its own branch.
        self.address(root.formlet(datapath="shipping", columns=1), "Shipping city")
        self.address(root.formlet(datapath="billing", columns=1), "Billing city")

    def address(self, fields, caption):
        fields.textbox(value="^.city", lbl=caption, live=True)
        fields.div("^.city", lbl="Preview")
```

Typing *Rome* in Shipping city writes to `shipping.city`. The preview in the same formlet updates while you type. Billing uses the same two declarations but resolves `.city` to `billing.city`. The Source structure stays in place. The only value needed for each input and its preview is the city itself.

### Invariants and pointer contracts

Ordinary value changes update bindings on the existing Source tree. An application can intentionally change structure, for example by mounting a remote Source fragment. Keep shared application values in Data; let a widget own its private interaction state and the database own durable records. A readout observes a pointer. An editable widget with a write binding can also commit through it.

| Purpose | Use | Mistake and consequence |
| --- | --- | --- |
| Keep a field and preview in sync | `value="^.city"` and a readout of `^.city` under the same container | `=.city` reads without subscribing; the preview can go stale. |
| Read a parameter when a command executes | `customer_id="=.id"` on the explicit Load action | `^.id` on a standalone reactive RPC can fetch as soon as selection changes. Use that only for automatic loading. |
| Observe a Data node attribute | `icon_size="^.status?size"` | `^.status.size` addresses a child node. It does not address the attribute. |
| Scope a reusable block | Put `datapath="shipping"` on its container. Inside it, `^.city` resolves to `shipping.city`. | `^city` starts at the page root. Two instances can silently edit the same value. |
| Address intentionally shared state | Document who owns a root path such as `^preferences.currency`. | A reusable editor pointing to a fixed root record can change another editor's record. |
| Give a call a destination | `result_path=".record"` is a bare value path. | A pointer prefix is unnecessary; an attribute destination such as `.record?name` is unsupported for RPC results. |
| Initialize an empty field | Use its `default` when the application has an actual default. | An installation-time setter can overwrite a loaded record or an existing draft. |

Never include the internal `_root_` wrapper in an author path. Bare `#DATA` is invalid. Use row-relative origins such as `#ROW` only in documented row contexts. Keep user-entered IDs as values or bound query parameters. Concatenating arbitrary input into a path can interpret a dot as a new branch. Assigning distinct, application-controlled instance datapaths in a loop and generating fields from a known schema are supported uses.

## Anti-patterns and their replacements

| Warning sign in a proposed solution | Replace it with |
| --- | --- |
| A helper takes an ID and rebuilds every field path as `f"customer.{id}.name"`. | Give the instance container its scope once and pass that Source node to the helper. |
| A browser listener reads an input, changes Data manually and copies it to another widget. | Bind both widgets to the same path. Use an explicit write for a genuine command such as resetting a draft. |
| Separate raw labels, inputs and wrappers reproduce a form, or hand-built buttons reproduce a toolbar. | Use field `lbl`, a formlet and the native command bar. Keep HTML or SVG when the content itself calls for it. |
| A page installs every field with `dataSetter`. | Choose loaded record Data, a field default, or an initially empty field. Reserve the setter for an intentional installation write. |
| A remotely expensive lookup runs on every keystroke because a live field feeds a reactive RPC. | Bind the draft locally. Fetch on a deliberate command or use the native searchable selector when the task is autocomplete. |
| An RPC names an assumed method, discards a required result or leaves failures invisible. | Verify its registration, arguments, authorization and return shape. Supply `result_path` when another widget needs the value. A command that only consumes its response in a callback may omit it. Handle failures of user-facing requests. |

## Choose the smallest native solution

| User problem | Implementation decision |
| --- | --- |
| Enter and review related fields | Use a `formlet`, typed fields and each field's `lbl`. Put labelled readouts in the same scope. Use field validation and `formState` when tracking drafts, validity and restoration. Accepting a local draft and saving a database transaction are separate operations. |
| Display a total or react to an edit | Bind a second view directly when it shows the same value. Use `dataFormula` for a derived value. Use a controller for a side effect with an identifiable trigger. |
| Keep an editor open while hiding tools | Use a `borderContainer` with drawer panes for collapsible regions. Use `framePane` for an application workspace with command bars. Use `tabContainer` for user-selected tabs and `stackContainer` when a command elsewhere selects the pane. |
| Pick a value | For a fixed local list, use `filteringSelect`. For database-backed identities, use `dbSelect`; store the ID and project the caption. Use `dbComboBox` when the application also accepts free text. |
| Browse many records and inspect one | Bind a `frameGrid` to the collection and use the published selection. Read details by stable record ID. Decide which filters run in the database and which apply only to resident rows. |
| Explore a hierarchy | Use a native `tree`. For a model browser expose fields and relation paths. For a record browser expand actual records, loading children on demand when appropriate. |
| Fetch a result, build a remote pane or synchronize users | Use `dataRpc` with an endpoint for a request/result, `@source` for server-built Source, and PageStore with the supported binding or messaging mechanism for live server-owned state. Write down who may read or change each shared branch. |
| Offer several commands in a compact workspace | Use a native menu in bar presentation. Use slots for embedded inputs, separators for command groups, fixed or elastic spacers for spacing. Put responsive groups in a submenu with `expandInBar`; higher priority stays expanded longer. |

### Worked decision: choose a customer, confirm, then read the record

On a Python host configured with Kajenn DB and Asqueel selectors, put the selector and Load command under `datapath="customer"`. The page uses `DatabaseSelectors` with the host's registered selector tables. These lines belong in its page-building method, where `pane` is the contextualized container:

```python
pane.formlet().dbSelect(value="^.id", dbtable="customers",
                        selectedCaption=".name", lbl="Customer")
load = pane.button("Load customer", disabled="^.id:=!{}")
# Take the ID and caption together when Load is pressed.
load.dataRpc("load_customer", customer_id="=.id", name="=.name",
             result_path=".record",
             _ask=dict(title="Load {name}", msg="Read the record for {name}?"),
             _onCalling="this.SET('.status', 'Loading customer…')",
             _onResult="this.SET('.status', result.getItem('id') == null ? 'Customer not found' : 'Customer loaded')",
             _onError="this.SET('.status', 'Customer could not be loaded. Try again.')")
pane.div("^.status", lbl="Load status")
pane.formlet(datapath=".record").div("^.account_name", lbl="Account name")
```

The selector writes the ID and display name. Load reads both at click time. Cancel keeps the displayed record. Confirm invokes the page's `@endpoint` method `load_customer(self, customer_id=None, name=None)`. Use the ID for the lookup and the name for presentation. For this invoice schema the query starts at `self.db("invoices").table("invc.customer")`; bind `customer_id` to the query parameter in `where="$id=:customer_id"`. Return a Bag containing the record ID and requested fields, or an empty Bag for a missing record. The host supplies the database configuration and access policy. Confirm the actual database alias, selector registration, table names and allowed operations in the target project before adapting this example.

For automatic loading, bind the selected ID reactively to the RPC. For an invoice list, return a collection, bind the grid to its rows, and choose its row representation to match the returned Bag. For editing, design the save endpoint, validation, authorization and failure behavior explicitly. A selector, confirmation or client-side validator cannot authorize a write.

### Empty, pending and failed operations

- **No selection.** Disable a command when it requires an ID. `disabled="^.id:=!{}"` fits a nonempty string ID. If zero is a valid ID, use a missing-value test that preserves zero. A disabled control is a UI affordance; the endpoint still validates input and enforces authorization.
- **Pending or cancelled.** Start the loading indication in `_onCalling` so cancelling the confirmation leaves the previous view alone. If switching selection or submitting twice would be misleading, disable the relevant controls while busy. Release that state on success and failure. Keep the identity of the displayed record visible if selection can change during a request.
- **Missing record.** In the lookup above, an empty Bag is a successful empty result. It replaces the previous detail. Show “Customer not found” and allow another selection. Use the endpoint's documented empty shape.
- **Invalid draft.** Keep the user's input and show the field error. Gate Save on the form's accepted state. Repeat business validation on the server. A rejected save should preserve the draft and explain which value to correct.
- **Failed request.** Use `_onError` to clear pending state and show an actionable message. Keep the last successful detail identifiable. Offer retry for a read. After an uncertain write, establish whether it committed before submitting it again.

### Three smaller worked decisions

**List and detail.** An invoice browser needs a fast list of numbers, dates and customers. Load those columns into a grid. Fetch the lines by invoice ID when a user opens one. Loading all lines up front increases transfer and makes list startup depend on details the user may never open. If the rows are already resident and include every detail field, read the selected row locally instead.

**A form with a total.** A quantity field and its preview share `^.quantity`. A total depends on two inputs: declare `pane.dataFormula(".total", "quantity * price", quantity="^.quantity", price="^.price", _init=True)` for initialized numeric inputs. A second binding cannot perform that calculation. A controller that copies the result introduces an extra write. For money, apply the project's decimal and rounding rules to the authoritative amount.

**Many toolbar commands.** Keep Save directly available. Put related export formats in a submenu. Set `expandInBar` when exposing those commands individually on wide screens helps the user; give the more frequent group higher priority. Leave rare administrative actions in an ordinary submenu even on a wide screen. Test by narrowing the bar and selecting a command from the collapsed group.

### Backend boundaries

| Target | Confirm in the implementation |
| --- | --- |
| Shared browser runtime | Source attributes such as `datapath`, `result_path`, `lbl` and `icon` have the same meaning here. The relative binding and confirmation placeholders in the customer example use the same strings across backends. |
| Python on Kajenn DB / Asqueel | Use Page methods, `@endpoint`, named arguments and the configured `self.db(alias)`. Verify selector registration, schema, query methods and permissions in that application. |
| JavaScript server | The customer page uses `load.dataRpc({method: 'load_customer', ...})`, an async handler receiving an argument object and `Page.registerEndpoint('load_customer')`. Inspect the JS adapter for its database API. |
| Rust server | The native customer recipe declares `load.dataRpc(kw! {method:"load_customer", ...})`. The server registers the handler with `Endpoint::new`. Check handler types, database access and serialization in the Rust project. |

## Application conventions

- Use the collections supplied by the host. Declare an additional collection when the project actually needs it. Build the layout with Gramlot containers and the interaction with the owning widget. Use HTML for semantic content and SVG for a drawing. Hand-wired DOM events, direct HTTP wrappers and duplicated widget state are signs to revisit the component choice.
- Keep Source methods short and name them after parts of the application. Extract a shared module when multiple callers use it. Keep Python focused on declarations, queries and business behavior. Put reusable browser behavior in the owning component.
- Use the shared theme's semantic colors and density. Keep resting toolbar commands transparent. Keep keyboard focus visible, compact and stable. Give vertical icon commands accessible captions and tooltips. Test an already-open form when changing palettes.
- Set `icon="save"` or use an asset URL. Use `icon_color`, `icon_size` and `icon_opacity` for reactive presentation. A custom widget exposes `iconslot`. Python and JavaScript Pages register page-local names with `addIcon`; Rust recipes use standard names or asset URLs. Bind badge counts to their own Data. Use `copy` for the clipboard and `duplicate` for a new record.

## Instructions for an implementing LLM

1. Identify the target backend, the existing Page or application entry point, and the interaction to deliver. Inspect a working page and the component contract in that version before choosing methods and parameters. Scope Python database examples to the configured host.
2. Map each user action to its native widget, Data path, trigger and owner. Implement local editing first. Add a server call where the user needs a database read, a write or server-owned state. Reuse the project's existing abstractions where they implement this behavior.
3. Exercise the normal entry point. For the address form, type different cities and confirm isolation. For the record lookup, select A, cancel, then select B and confirm; verify which ID was queried and which record remains on screen. For a database write, exercise rejection and retry. For a toolbar, test focus, overflow and access to collapsed commands.
4. Report what you verified on the target backend. When an operation is missing from the host, identify the missing contract. Inventing a widget, silently switching to raw HTML or cloning a Python API name into Rust leaves the application with an unsupported dependency.

For work specifically on gallery lessons, use the [lesson authoring conventions](https://github.com/gramlot-org/gramlot/blob/v0.4.0/docs_llm/public/095-writing-pages.md#gc-095-170).

## Delivery checklist

- [ ] Each interaction uses its native widget, layout and binding where available.
- [ ] Two instances isolate their relative paths; every absolute path has a named owner. Field helpers do not concatenate an ID into each binding.
- [ ] Each reactive trigger and execution-time argument matches the requested behavior. Test whether changing a selection alone sends a request.
- [ ] Each endpoint exists on the target backend and accepts the exact named arguments; its result, errors and authorization match the UI.
- [ ] Commands handle missing inputs and pending operations. Check Cancel, missing record, validation failure and retry where applicable.
- [ ] A failed operation preserves the draft or clearly identifies the last displayed record. Native focus and commands work in a narrow layout.
