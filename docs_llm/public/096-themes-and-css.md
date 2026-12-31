# Themes and CSS

Document ID: **GC-096**.

[Full guide](../../docs/public/096-themes-and-css.md). Gramlot owns its widgets
and uses Ant Design for semantic colors. Use Base plus scoped CSS. The October 2026 captures in the full guide
are historical illustrations. Current settings, measured dimensions and token
sources are specified below. Python pages require a Python host.

<a id="gc-096-005"></a>

## 005 · Four ideas to know

Block ID: **GC-096-005**.

Themes style rendered HTML; tokens are CSS variables read with `var(...)`; classes
select rules; bindings connect Source attributes to Data. CSS is presentation,
not validation or persistence. The server loads a theme on every page before its
stylesheets: Base (`gramlot-base`) unless the server option `css_theme`/`cssTheme`
chooses another or `False` none; a page replaces it with `css_theme = "<name>"` or
loads none with `css_theme = False`. `Page.css` = stylesheets after the theme
(overlays, application CSS); a listed Base loads once. Base is the one complete core
theme. Load palettes with `Page.css`. No `root.css()`
API. `css_requires` names CSS files beside the class that declares them (GC-090 030); `Page.css` holds stylesheet URLs.

<a id="gc-096-010"></a>

## 010 · First example: a card and its own stylesheet

Block ID: **GC-096-010**.

The full guide supplies `appearance.py` and its discovered companion
`appearance.css`: Base from the server (no `css`), `html_main`, `.example-page`, `.stack`,
`.card`, semantic status and a secondary link. CSS overrides page width/radius
and adds a scoped accent. Expected result and a width-change exercise are stated.
Before/after captures show the 72rem → 64rem width, blue leading border and
content-width button. The page sets the radius to 0.75rem. URLs name served resources,
not filesystem paths.

<a id="gc-096-015"></a>

## 015 · Choose a theme and organize application styles

Block ID: **GC-096-015**.

Grid headers and column dividers derive their contrast from the current palette.
Selected rows use the theme selection background when configured. Otherwise the grid tints its surface with the palette link color without adding a border.
Standard cell icons follow the text color unless a specific icon color is set.
Custom images retain their artwork. The list variant omits vertical dividers.

Expand **Appearance** in the settings tree and select **Style** to choose
a named theme. **Theme** and **Widgets** are sibling entries in the same tree. Standard uses filled
commands, Soft uses tonal surfaces, Blueprint uses outlines and Relief uses
elevation. Each choice starts from its own defaults. Adjust the available
controls as described in [Application Style](#gc-096-060).
Hosted pages use the packaged Phosphor Regular SVGs by default. Keep using the
Gramlot icon names. Application-provided images keep their own artwork.

Load Base → optional palette → application CSS → same-name companion. The standalone density stylesheet is distinct from the Density slider in Settings.
See [standalone profiles](#gc-096-017) for their own metrics and seeds.

A shared application Page base can own the URL tuple;
subclass replacement is not automatic merging. The full guide includes a complete
inheritance example and stylesheet placement. Root-relative URLs receive mount
prefix once; relative URLs resolve against page URL. Custom hosts serve their
resources; Python is not executed by JavaScript serverless exports.

<a id="gc-096-017"></a>

## 017 · Standalone profiles and field styling

Block ID: **GC-096-017**.

Load a palette after Base with `Page.css`. The two standalone density
files `/themes/densities/compact.css` and `/themes/densities/wide.css` also
set typography and are distinct from the slider.

Field metrics inherit through `--gramlot-field-*` and label metrics through
`--gramlot-label-*`. Preserve explicit `lbl_*`/`box_*` targets. Base choices
use a 1px border, a thin inset keyboard indicator when enabled and a native
select arrow in forced colors.

<a id="gc-096-020"></a>

## 020 · Customize with variables, classes or inline styles

Block ID: **GC-096-020**.

Root tokens for shared values; class-scoped tokens/rules for areas; direct CSS
for untokenized properties; bound shortcuts for individual dynamic properties;
bound class strings for coordinated appearance. Custom properties inherit, but
descendant declarations override inherited values. Root-dependent rules cannot
be changed from a child. Layers: `gramlot.reset`, `.tokens`, `.base`,
`.components`, `.utilities`, `.touch`. For normal declarations later layers win, unlayered
application rules outrank layered rules; specificity and order apply within a
layer. Inline styles normally win; important declarations reverse layer order
and can override normal inline styles. Avoid escalating specificity blindly.
Root font size/card padding are direct declarations; tokens affect only users
of those tokens. `rem` follows root size; pixel-based body and field sizes do not.
Before/after captures show scoped Summary radius/gap changes and larger root
text/card padding. For the Summary variant, replace the first page's final notes
paragraph; keep the rest of its content and companion CSS.

<a id="gc-096-025"></a>

## 025 · Light and dark mode

Block ID: **GC-096-025**.

On document `<html>`, no `data-theme` follows system; `light`/`dark` select
explicit modes. Source `main(root)` is inside the host document; a panel's
`data_theme` cannot activate Base's root selectors. Ordinary pages can follow
system mode; IndexPage provides its existing shell controls. The full guide
shows unlayered light, system-dark-excluding-explicit-light, and explicit-dark
overrides for a subtle surface. An unconditional unlayered root colour override
wins in both modes. Light/dark screenshots show the same page with a final
subtle-surface card replacing the notes paragraph. Explicit host document modes
are used for capture; no application DOM manipulation is introduced.

<a id="gc-096-030"></a>

## 030 · Ant roles and Gramlot styling hooks

Block ID: **GC-096-030**.

Project Ant color names into kebab case with prefix `--gramlot-`.
Example: `colorPrimaryHover` becomes `--gramlot-color-primary-hover`.
Component and system hooks retain Gramlot scopes.

Base aliases below omit `--gramlot-` and `--gramlot-color-` respectively.

| Hook | Role |
| --- | --- |
| `background` | `bg-container` |
| `surface`, `field-background` | `bg-base` |
| `surface-subtle` | `bg-layout` |
| `ink`, `header-color`, `navigation-text` | `text` |
| `text-secondary`, `label-color` | `text-secondary` |
| `navigation` | `bg-container` |
| `grid-header-background`, `header-background` | `bg-container` |
| `grid-group-background` | `bg-elevated` |
| `grid-row-alt-background` | `bg-layout` |
| `button-background`, `button-color` | `primary-bg`, `primary-bg-ink` respectively |
| `border`, `border-control` | `border-secondary`, `text-tertiary` respectively |
| `action`, `action-hover` | `primary`, `primary-bg-ink` respectively |
| `selected` | `secondary-bg` |
| `error`, `error-background` | `error`, `error-bg` respectively |

Pair `primary` with `primary-ink`, `secondary-bg` with
`secondary-bg-ink` and `error-bg` with `error-bg-ink`.
Use the same pairs for success and warning under `--gramlot-color-`.
`--gramlot-success` and `--gramlot-warning` alias the solid roles and their
`-background` hooks alias the containers.

CSS aliases resolve at declaration scope. A child override of the system color
alone leaves an inherited, already resolved alias unchanged. For a primary
button in `class_="review-actions"`, set both local properties.

```css
.review-actions {
  --gramlot-comp-button-filled-container-color: var(--gramlot-color-tertiary);
  --gramlot-comp-button-filled-label-text-color: var(--gramlot-color-tertiary-ink);
}
```

Check standard icons and text after hover (8%) and press (10%) compositing.
Base embeds OFL Roboto/Roboto Mono WOFF2. `--gramlot-font-ui` and
`--gramlot-font-code` select them. Type roles cover display, headline, title,
body and label. Base radius hooks `radius-sm`/`radius`/`radius-lg` use
4/8/12px. `--gramlot-sys-elevation-shadow-1` through `-5` supply CSS shadows.
The shadows combine 30% key and 15% ambient layers. Headings h1–h3 use
emphasized title styles and h4–h6 use emphasized label styles, with tracking.
Use `--gramlot-sys-motion-*` for supported motion roles. Reduced motion disables
transitions. Charts theme surfaces, axes, grid lines and labels. New series and
categories share nine Ant preset colors. Preserve existing measure colors
and explicit node colors. Editors can preserve document colors.

<a id="gc-096-035"></a>

## 035 · Ready-made HTML styles and classes

Block ID: **GC-096-035**.

Gramlot buttons declare emphasis with `variant`. For native HTML controls and
button-like links, the CSS classes are `button--primary`, `button--secondary`
and `button--quiet`. Ordinary buttons use `--gramlot-button-background` and the CSS border shorthand
`--gramlot-button-border`. Base uses a distinct fill. Keep the
default styling for ordinary actions. Toolbar commands remain plain unless
a menu line explicitly requests `button--standard`.

Base styles semantic HTML/forms/tables/details/dialogs/progress/meter. Classes:
`example-page`, `stack`, `grid`, `card`, `muted`, `actions` (wrapping flex row of actions, gap
`--gramlot-space-2`), `eyebrow` (small bold uppercase label above a heading), `surface-subtle`, `button`,
`button--secondary`, `button--quiet`, `status` plus `status--success/warning/error`,
`sr-only`, `example-art`, `gramlot-icon`, `gramlot-icon--stroke`. Also recognizes
`button.secondary/quiet`. Card is a query container; narrow nested grids collapse
to one column. In a vertical `stack`, a native label with `for` immediately before an input, select or textarea uses `--gramlot-label-gap` within the pair and `--gramlot-space-4` between groups.
SVG icons use currentColor and need appropriate accessible naming.
ARIA invalid and selected states reflect actual semantics. Status regions
inherit text color. Use explicit success or warning classes. Alerts use error.
CSS styles `.hljs-*` spans but does not highlight code, open dialogs or implement
button actions. Full guide provides class meanings and Python usages.

<a id="gc-096-040"></a>

## 040 · Python styles and a reactive example

Block ID: **GC-096-040**.

`class_`/`_class` writes class; classes and style accept strings/null, not
dicts/Bags/lists. Shortcuts compose inline style and win over the same property
in `style`; null removes a shortcut property. The value of a shortcut is written with its CSS unit, as in
legacy (`width="12rem"`, `margin_top="4px"`) and copied unchanged: `width=20` gives `width: 20`, invalid CSS
that the browser ignores. Plain-number properties (`opacity`, `z_index`) take a number. A number becomes px only
in these sub-keys, Python and JS alike: `rounded` and its side/corner forms (`rounded_top`, `_bottom`, `_left`,
`_right`, `_top_left`, `_top_right`, `_bottom_left`, `_bottom_right`; `rounded=4` → `border-*-radius: 4px`),
`transform_translate_x`/`transform_translate_y` (`translateX(10px)`), `filter_blur` (`blur(2px)`). The first two
are legacy behaviour; legacy `filter` has no blur. Only a number converts: `rounded="4"` stays `4`,
`rounded="1rem"` stays `1rem`. Every other shortcut is unchanged, `shadow` included (a full `box-shadow` value).
A shortcut value `--name` becomes `var(--name)`, also for `icon_color`/`icon_size` (#246). Unchanged: `style`, `style_*` and the CSS-name properties `position_anchor`, `font_palette`, `transition`, `transition_property`, `grid_area`, `grid_row[_start|_end]`, `grid_column[_start|_end]`, `grid_template_areas`.
SVG stays SVG (`svg(width=100)` valid); width/height on
img/canvas/embed and width/border on table remain HTML attributes with plain numbers.
The full guide adds a three-column Python → Source → DOM comparison: literal
color/font_size, duplicate style/shortcut precedence, and a pointer before/after a
Data update. Source snapshots are attribute excerpts, not a serialized Bag. DOM
snapshots omit unrelated declarations and may be browser-normalized. A complete
main-body color-input excerpt demonstrates Data → CSS, with Source retaining the
pointer. Shortcut precedence composes inline CSS before the browser cascade;
!important can affect computed results; null removes rather than restores a base
style property. Reverse-direction table distinguishes Data edits, literal Source
edits, DevTools DOM edits and theme-variable previews. DOM/CSS edits do not write
Source/Data or source files; later projection can overwrite them. Inspector theme
previews can be exported with Download CSS. Practice in the lesson *Styles and visibility* of the [gallery](https://gallery-py.gramlot.dev/) (Base → Data and bindings → Binding the presentation).
The full `style_state.py` example uses `datapath="appearance"` for relative paths,
setters, two bound selects, a bound class,
bound width with max-width 100%, a checkbox and bound visibility. No JS file is
required. Initial/changed screenshots show Success → Warning, Narrow → Wide
and checked → unchecked Show details; these are static illustrations, not live
controls in the manual. Visibility keeps space; hidden removes
layout space. Neither is authorization. Real statuses also need meaningful text.

<a id="gc-096-045"></a>

## 045 · Application shells, frames and custom themes

Block ID: **GC-096-045**.

`IndexPage.css` includes the packaged index chrome after the host base theme. The initial theme is Standard, or Soft on screens with a short side below 600 CSS pixels. System color scheme and touch mode are independent of screen width. The root index owns browser storage by pathname or theme group. Same-origin owned frames inherit the selection without reloading. External and opaque frames stay isolated. Prefer application overlay, common tokens with mode
variants, shared classes and local companions. Keep installed framework files
intact. Use documented hooks across Shadow DOM. Component technical CSS owns layout, positioning and overflow. Derived components inherit and specialize those rules. Variant CSS applies only while active. Application themes do not change Read the Docs styling.

<a id="gc-096-050"></a>

## 050 · Practical rules for a maintainable application

Block ID: **GC-096-050**.

Start with semantic HTML/Base; use semantic tokens and foreground/background
pairs; scope selectors; keep reusable styles in CSS and state in Data. Check
light/dark, status labels, focus, disabled/invalid/selected states, zoom, touch,
long content, narrow screens and reduced motion. Negative density steps require
audience-specific usability review. Prefer flexible layout and local overflow.
Modern CSS includes layers, Grid, logical properties, clamp, has, color-scheme
and container queries; no legacy fallback or universal-browser/a11y certification.

<a id="gc-096-055"></a>

## 055 · Troubleshooting

Block ID: **GC-096-055**.

Full guide maps symptoms to checks/fixes: missing Base, Compact without Base,
misnamed companions, relative URL mistakes, cascade/inline conflicts, unused
tokens, missing dark overrides, incorrect mode target, iframe isolation, invalid
binding types and stale exports. Use Network and Computed/Styles panels. Rebuild
exports after edits. Continue with GC-095 authoring and GC-090 host/resources.


<a id="gc-096-060"></a>

## 060 · Desktop density and touch

Block ID: **GC-096-060**.

Open **Settings → Appearance → Style**. Choose **Reset style** in the
section toolbar or change the base theme. Either action restores that theme's palette, geometry, typography, spacing, motion and
toolbar presentation. The operating system supplies light or dark mode.
Keyboard focus stays in Theme. Widgets keeps its own defaults.

| Theme | Starting point |
| --- | --- |
| Standard | Filled with centered sliders |
| Soft | Tonal with centered sliders |
| Flat | Flat surfaces without ordinary borders |
| Blueprint | Compact square controls and crisp outlines |
| Pillow | Spacious, fully rounded controls and little separation by lines |
| Relief | Raised surfaces and soft outlines |
| Elegant | Light type, fine icons and muted accents |
| High Visibility | Heavy type, strong icons and thick borders |
| Monochrome | Square controls with grayscale accents |
| Portolano | Blue commands, yellow selection, teal focus and labels beside icons |
| Officina | Compact slate controls, square corners and orange focus |
| Serra | Spacious green surfaces, round controls and labels below icons |
| Amarena | Raised berry surfaces, violet selection and automatic labels |
| Faro | Large text, yellow selection, a wide focus outline and motion off |

Open **Themes** in Theme Designer to inspect these five recipes. They
ship with fixed brand palettes in **Settings → Appearance → Style**. Choose **Reset**
to restore a theme's defaults after changing a slider. Local edits in
Studio do not replace the recipes shipped in other applications.


Use short sliders with labels on the left for option panels. Keep touch
targets accessible. Adjust rounding, density and font size in Style. One font step
changes type sizes and line heights together by 1/16 of their starting
values. Turn off animations and transitions to suppress motion. An unbranded
theme offers the Ant palette choices in [§065](#gc-096-065). A branded theme
keeps its palette locked. [Brightness and Tint](350-menus-toolbars-and-windows.md#gc-350-070)
in **Appearance → Theme** adjust the container, base, layout and elevated
backgrounds in every theme. The frame saves `.brightness` and `.tint` with
the scheme. Resetting Style leaves these preferences in place.

**Toolbar labels** offers Automatic, Beside, Below and Icons only. Automatic
uses Below on a vertical bar. Horizontal bars try Beside, then Below before
moving excess commands to the overflow menu. A command without an icon
retains its caption. Popup menus retain captions in every mode.

Use the same surface classes on a BorderContainer, a region, a FramePane,
a FrameGrid or a toolbar. An unstyled region shows its container's base.
Use `surface--default` for the theme base, `surface--transparent` to expose
the underlying surface, `surface--muted` or `surface--contrasted` for a tint
over the local background, `surface--elevated` for depth and
`surface--emphasized` for primary color and its paired ink. For example,
`frame.top.menu(presentation="bar", class_="surface--muted")` keeps the
bar's tint relative to the enclosing surface.

An application can include trusted CSS exported from Theme Designer using
a frame class attribute. The JS equivalent is static `styleThemes` (Bag).
Use a unique theme name and a standard base. Optional `min` and `max`
narrow the −4 to +4 slider range. Equal endpoints hide a fixed adjustment.
Map a semantic command icon to another Phosphor name, or use a null value
to omit it. The application owns the catalogue. Browser preferences contain
only the name and deviations from its defaults, never theme CSS.

```python
from pathlib import Path
from genro_bag import Bag
from gramlot import MultiFramePage

class OfficeFrame(MultiFramePage):
    style_themes = Bag({"Rome": {
        "base": "Soft", "branded": True,
        "css": Path(__file__).with_name("Rome.css").read_text(encoding="utf-8"),
        "defaults": {"fontSize": 1, "labelPosition": "auto"},
        "min": {"fontSize": 0}, "icons": {"undo": None}
    }})
```

At login, call `await gramlot.dom.loginStyle(resolve, save)` on the mounted
root frame. The application supplies `resolve(local)`, which can await its
own authenticated preferences and return a selection such as
`{name:'Rome', spacingX:-10, spacingY:15, fontSize:3}`. The application decides how to
combine office, environment, user and browser choices. Optional `save(selection)`
receives later edits and resets. The browser also saves changes. The
application owns account persistence and reporting errors from its save
operation. A newer edit takes precedence over a pending login result.

**Settings → Appearance → Widgets** previews the defaults on Name and Quantity.
**Label color** affects the captions. **Box background** fills the area
around the editor. **Border** outlines that box. Each menu shows a sample
beside its name. Theme default follows the theme. Choose **Custom** and
use the color picker beside the menu for an independent RGB color.
A role such as Primary follows theme changes. A custom color stays fixed.

**Rounded** and **Shadow** start at Auto. The next step, 0, sets square
corners or removes the shadow. Steps 1 to 5 increase the effect. Use Card
or a visible background or border to see the outer corners. The inner
editor keeps its own shape. **Reset widgets** in the Widgets toolbar leaves
Style unchanged.

The root index stores preferences in its own browser scope.
`_gramlot.settings.lbl_position` and `_gramlot.settings.widgets` reach child
pages through `copy_paths`. The latter contains `variant`, `color`,
`background`, `border`, `shadow`, `radius`, `customColor`, `customBackground`
and `customBorder`. Custom values use `#RRGGBB`. Group and node attributes
take precedence over these defaults.

**Style → Curvature** adjusts the inset lighting on buttons and toolbars.
Negative values are concave, zero is flat and positive values are convex.
**Icon size** changes the glyph (10–48 px). **Icon box padding** adds
0–16 px per side. **Icon box radius** rounds the box (0–32 px), visible
when the box has a background or outline. The leftmost Auto step uses
the theme. An explicit icon size on a component takes precedence.

In **Style → Spacing**, the center (0, 0) keeps the selected theme's spacing.
Move right for more horizontal space and down for more vertical space. Each axis
ranges from −50% to +50%. The quadratic response gives 12.5% at half travel.
Use Home or double-click the pad to center it. Reset restores all theme
defaults. The browser and optional application preferences store nonzero
offsets as `spacingX` and `spacingY`. Touch targets keep their 44px minimum.
See [slider2d](345-widget-reference.md#gc-345-685) for both input modes.

The underlying theme density runs from −4 through +4, centered on 23px fields and buttons. Each step adds one CSS pixel
to the single-line field height. Padding and gaps change with it. Reset restores the theme default.

| Base control | −4 | 0 | +4 | Touch |
| --- | --- | --- | --- | --- |
| Single-line field | 19px | 23px | 27px | 44px |
| Search field | 21px | 25px | 29px | 44px |
| Tree row minimum | 22px | 26px | 30px | 44px |
| Grid row setting | 21px | 25px | 29px | 44px |
| Single-line input text | 13px | 13px | 13px | 16px |

Outlined fields keep 4px corners on desktop and touch. Search uses the full
corner shape. The inline Grid editor uses square corners, inherits the field
font size and fits the measured cell. Content can increase actual row heights.

The `gramlot.touch` layer follows `(pointer: coarse)` in automatic mode.
`gramlot.dom.setTouchMode('on')` explicitly enables touch, `'off'` disables
that layer and `'auto'` restores detection. Gramlot owns `data-gramlot-touch`.
Keep `--gramlot-touch-target` at least 44px for touch controls. Explicit
application styles and standalone profile rules can affect the result.
Check long labels, zoom and keyboard navigation. A touch setting alone
cannot rearrange an application layout. See [Touch interaction](105-components.md).

<a id="gc-096-065"></a>

## 065 · Choose a palette independently of Theme

Block ID: **GC-096-065**.

Gramlot generates ten steps per seed and mode with `@ant-design/colors`.
Step 6 is the main accent. Light preserves the seed. Dark adapts it to
dark surfaces. The browser loads packaged CSS.

| Palette in Settings | Key | Seed | Standalone stylesheet |
| --- | --- | --- | --- |
| Blue | `default` | `#0090ff` | Base, no palette overlay |
| Indigo | `indigo` | `#4635ff` | `/themes/palettes/indigo.css` |
| Purple | `purple` | `#ab24da` | `/themes/palettes/purple.css` |
| Green | `green` | `#098038` | `/themes/palettes/green.css` |
| Teal | `teal` | `#007f86` | `/themes/palettes/teal.css` |
| Orange | `orange` | `#ff8300` | `/themes/palettes/orange.css` |
| Red | `red` | `#ef003f` | `/themes/palettes/red.css` |
| Neutral | `neutral` | `#7a7a7a` | `/themes/palettes/neutral.css` |

Success and warning use fixed seeds `#52c41a` and `#faad14` across all
palettes. Their light and dark values still differ.

In a standalone Python page with Base supplied by the host, add this class
attribute to use compact spacing with Teal colors.

```python
css = ("/themes/densities/compact.css", "/themes/palettes/teal.css")
```

The palette overlay supplies colors and color scheme only. Settings composes
visual treatment, palette and density in that order. The system supplies the color scheme. See [frame and preference scope](#gc-096-045).

On **Gramlot · Widget Catalog & Style Maker**, the header starts in the
page's color mode or the system preference. Select **Light** or **Dark**
to preview the whole page in that mode, including the widgets and icon
options. Each picker edits its own background in the selected palette.
Editing the other background keeps the current mode. Switch drafts to
compare their colors on the same widgets.

In Catalog → **Theme Configuration**, choose one to three starting colors
for a named draft. The **Palette** tab shows the corresponding Primary,
Secondary and Tertiary pickers and columns in each Light and Dark group.
Start with Primary. Secondary and Tertiary follow it until you choose
separate colors. In the Catalog use Auto to link a color to Primary again.
In Theme Designer use Reset beside the corresponding picker.

Each seed has ten swatches per mode. For example, `#0090ff` yields
`#0090ff` in Light and `#037ddc` in Dark at step 6. The Ant hover role
uses step 5 in Light and step 7 in Dark. Active reverses that pair.
Catalog drafts last for the page session.

In Theme Designer, **Save** stores the editable recipe in the browser's
SQLite database. **Export CSS** downloads a stylesheet for both modes.
Use **Style** to set the base, branding, limits, motion, toolbar labels and
command icons. Applications need the [Style definition](#gc-096-060) for
preferences such as adjustment limits and hidden commands. CSS alone cannot
supply these settings.

In **Preview**, choose a widget in **Widgets**, then open **Customize**.
Choose a variable and enter a CSS value. Clear **All variants** to check
individual variants. For example, set `--gramlot-button-height` to `47px`,
check primary and secondary and press **Apply value**. Switch **Variant**
above the preview to compare the two with quiet. Select an entry under
**Customized widgets** to edit or remove that individual rule. A rule for
all variants also covers the widget without an explicit variant.

The runtime exposes the current variant on the host. A selector such as
`gramlot-button[data-variant="primary"]` only matches an explicit primary
variant. Continue to declare `variant` in Source. The renderer sets and
removes `data-variant` as the bound value changes.

In **Icons**, compare the Light and Dark column groups side by side.
In an embedded Catalog, **Icon swatches** sets the samples in Options locally.
Both groups preview the same state (Normal, Hover, Selected or Checked).
Use **Light background** or **Dark background** to
override that mode's surface independently. The matching foreground keeps its
generated color when it has enough contrast and otherwise uses black or white.
**Use generated backgrounds** restores the automatic surfaces. The Role column
explains each color's purpose. The value beneath a swatch is the CSS color for
that mode. With the default inputs, the Primary seed `#0090ff` yields
`#005fac` in Light and `#a4c9ff` in Dark. **Download CSS** exports the full
color stylesheet for both modes. Load it after the theme to override its
colors. Drafts belong to the open Catalog page. Download a draft before
reloading the page.

In **Icons**, **Copy site_icons** copies the site selection of icon sets,
names and assets. On a site with admin editing enabled, **Save theme preset**
stores the icon styling for the active theme profile. The preset stores color
roles such as `primary`, so its colors resolve through the palette applied to
that theme. Radius and padding are shared across Normal, Hover, Selected
and Checked. Existing presets use the Normal box values. The Catalog has
no separate icon preset download or selector.

<a id="gc-096-070"></a>
## 070 · Keyboard focus outline

Block ID: **GC-096-070**.

The Settings field `focusRing` accepts `none` (default), `standard` (component
width and offset), `thin` (1px solid), `dashed` (1px dashed) and `custom`.
Only custom uses a fixed color. Its preview reflects the derived outline.
Preserve its values across preset changes.
PageTheme persists the preference with the theme and forwards it to owned
frames. Disabling the outline can make keyboard position hard to identify.

The `outline` Data Bag holds `width` (1–6 px), `style` (solid, dashed,
dotted or double), `color` (six-digit hex with a leading #) and `offset`
(−6 to 6 px). The initial values are 1, solid, `#456bc4` and 1.
The `gramlot-focus-ring` class enables the outline on a containing element.
Settings manages it on the document root. Components inherit
`--gramlot-focus-outline` or `--gramlot-focus-thin-outline` with a default of
`none`, and use `--gramlot-focus-custom-offset` before their own offset.
A selected menu command uses its surface foreground for the focus outline.
Custom mode sets `--gramlot-focus-custom-color` to preserve the chosen color.
Keep selection, validation and drag indicators independent of this preference.

Tree and Grid use `surface-container-highest` for selected rows in Base
with `on-surface` text. Their component roles are
`--gramlot-comp-list-list-item-selected-container-color` and
`--gramlot-comp-data-table-row-item-selected-container-color`.
Override `--gramlot-tree-selected-background` and
`--gramlot-tree-selected-color` together on the Tree or its container.
`--gramlot-grid-selected-background` adjusts its fill. `--gramlot-grid-color`
also affects ordinary row text. Both controls keep selected rows visible
when focus leaves. Tree uses a uniform selection fill and a heavier label.
Grid keeps its primary marker while it has focus. The keyboard outline is
configured separately.

<a id="gc-096-grid-list"></a>

## 075 · Grid list presentation

`pane.grid(variant="list")` and `pane.frameGrid(variant="list")` show rows as a
list. Without `variant` (or with null) the Grid stays a dense table.
The list has higher rows, one horizontal separator, no vertical rules
and a quiet header. Selection, hover and focus keep the rules of the Grid.
A bound `variant` keeps the element, scroll position and selection.

Theme variables: `--gramlot-grid-list-row-height`, `--gramlot-grid-list-cell-padding`,
`--gramlot-grid-list-row-border-color`, `--gramlot-grid-list-header-background`,
`--gramlot-grid-list-header-color`, `--gramlot-grid-list-header-weight`. They follow
density, touch, palette and the light or dark scheme.

[Cell templates](445-grid.md#gc-445-cell-template) are a separate choice.
Example: [list_templates.py](../../docs/public/examples/grid/list_templates.py).

<a id="gc-096-080"></a>

## 080 · Comparing application themes

Block ID: **GC-096-080**.

Choose **Portolano** in **Settings → Appearance → Style** and note the selection color.
Switch to **Officina** to compare spacing, or **Faro** to see larger labels
and motion turned off. Reset restores the selected theme's defaults.

The Ant ten-step scale keeps the original seed. Filled primary buttons use
the nearest step that maintains a 4.5:1 text contrast under the configured
hover and pressed layers when the scale permits it.

<a id="gc-096-mela-mobile"></a>
### Touch devices

Touch targets have their own minimum size. The mobile environment owns
outer safe-area clearance. Avoid duplicating it inside iframe content.
