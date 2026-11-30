# What's new in Gramlot 0.4.0

## Try a lesson in your own language

Open **Base → Menus and toolbars** to explore the icon catalogue. Resize a toolbar to see commands regroup into menus. In **Code**, the first selected tab matches your server. Switch tabs to compare the available Python, JavaScript and Rust implementations. All three servers use the same browser runtime and CSS.

The workspace also includes **Chart** for plotting, **Advanced** for RPC, PageStore and database controls, and **Asqueel** for read-only invoice relations. In Asqueel, expand a customer to see invoices, then open an invoice to follow its lines to the products.

## Use one icon vocabulary

Use a standard name such as `icon="save"` in buttons, menus, toolbar commands and tree rows. Use `icon_size`, `icon_color` and `icon_opacity` for presentation. Each accepts a Data binding. For example, `icon_size="^.foo?icnsz"` follows the size stored on a Data node. Migrate older camel-case icon attributes to these names.

Python and JavaScript pages can give a custom asset a page-local name with `addIcon`. Rust recipes can use standard names and asset URLs directly. For new widgets, expose an `iconslot` so the framework handles rendering.

## Build responsive controls with less code

- Put related commands in a submenu with `expandInBar`. Give frequent commands higher priority so they stay visible longer as the toolbar narrows.
- Choose a thin slider track and show the value on the thumb independently. Both options work horizontally and vertically. A rotary knob and a star rating with a configurable maximum give you two other ways to choose a value.
- Use `{name}` in the title and message of an `_ask` confirmation. In **Advanced → DB Record → Customer record**, the dialog uses the selected customer's name before the RPC reads the record.

## Editing locally

Python offers opt-in editing in the Code tab. The final Docker check for saving and refreshing the preview in single-page mode is still open. Node provides a separate Visual Editor. For Rust, edit the source file and rebuild the server.

For the native containers, relative bindings, toolbar conventions and patterns to avoid, start with the [Gramlot authoring guide for LLMs](skills/gramlot-authoring/SKILL.md). The [changelog](CHANGELOG.md) lists additional control and upload changes.
