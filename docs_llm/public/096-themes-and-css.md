# Themes and CSS

Document ID: **GC-096**.

[Full guide](../../docs/public/096-themes-and-css.md). Gramlot owns its widgets
and uses the Google Material 3 visual vocabulary without a Material Web or Lit
runtime. Use Base plus scoped CSS. The October 2026 captures in the full guide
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
theme; Compact, Mimi, Joanna and Mela are overlays loaded with `Page.css`. No `root.css()`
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

In Settings, **Filled** (`base`) uses solid navigation indicators and
tinted standard commands. **Tonal** (`tonal`) uses secondary containers.
**Outlined** (`outlined`) emphasizes edges and **Elevated** (`elevated`)
uses shadows to separate controls from the page. Select a theme while
keeping Palette, Density and Mode fixed to compare the same controls.
Hosted pages use the packaged Phosphor Regular SVGs by default. Keep using the
Gramlot icon names. Application-provided images keep their own artwork.

Load Base → optional Compact → application CSS → same-name companion. The standalone Compact overlay is distinct from the Density slider in Settings.
See [standalone profiles](#gc-096-017) for their own metrics and seeds.

A shared application Page base can own the URL tuple;
subclass replacement is not automatic merging. The full guide includes a complete
inheritance example and stylesheet placement. Root-relative URLs receive mount
prefix once; relative URLs resolve against page URL. Custom hosts serve their
resources; Python is not executed by JavaScript serverless exports.

<a id="gc-096-017"></a>

## 017 · Standalone profiles and field styling

Block ID: **GC-096-017**.

Standalone order is Base → optional `gramlot-compact` → optional `mimi`,
`joanna` or `mela` → optional palette. Use `/themes/<folder>/theme.css`.
Desktop field height/root font in px are Base 23/13, Compact 28/13,
Mimi 24/12.5, Joanna 32/14 and Mela 28/13. Settings offers separate Material treatments. Standalone `/themes/densities/compact.css` and `wide.css` also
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

## 030 · Material roles and Gramlot styling hooks

Block ID: **GC-096-030**.

Google Material 3 34.0.21. Resolve `md.ref` at generation. CSS converts
`md.sys`/`md.comp` to `--md-sys-*`/`--md-comp-*`. Gramlot extensions use the
same hierarchy under `gramlot`. Verify the consuming component. Neither
private `--_*` variables nor Material Web property names form a public API.

Base aliases below omit `--gramlot-` and `--md-sys-color-` respectively.

| Hook | Role |
| --- | --- |
| `background` | `surface` |
| `surface`, `field-background` | `surface-container-lowest` |
| `surface-subtle` | `surface-container-low` |
| `ink`, `header-color`, `navigation-text` | `on-surface` |
| `text-secondary`, `label-color` | `on-surface-variant` |
| `navigation` | `surface-container` |
| `grid-header-background`, `header-background` | Filled mixes 10% and 12% of `primary` into `surface`, respectively. |
| `button-background`, `button-color` | The standard Filled button uses `primary-container` and `on-primary-container`, respectively. |
| `border`, `border-control` | `outline-variant`, `outline` respectively |
| `action`, `action-hover` | `primary`, `on-primary-container` respectively |
| `selected` | `secondary-container` |
| `error`, `error-background` | `error`, `error-container` respectively |

Pair `primary` with `on-primary`, `secondary-container` with
`on-secondary-container` and `error-container` with `on-error-container`.
For success/warning use `--gramlot-sys-color-{status}`, `on-{status}`,
`{status}-container` and `on-{status}-container` with that same prefix.
`--gramlot-success` and `--gramlot-warning` alias the solid roles and their
`-background` hooks alias the containers.

CSS aliases resolve at declaration scope. A child override of the system color
alone leaves an inherited, already resolved alias unchanged. For a primary
button in `class_="review-actions"`, set both local properties.

```css
.review-actions {
  --gramlot-action: var(--md-sys-color-tertiary);
  --md-sys-color-on-primary: var(--md-sys-color-on-tertiary);
}
```

Check standard icons and text after hover (8%) and press (10%) compositing.
Base embeds OFL Roboto/Roboto Mono WOFF2. `--gramlot-font-ui` and
`--gramlot-font-code` select them. Type roles cover display, headline, title,
body and label. Base radius hooks `radius-sm`/`radius`/`radius-lg` use
4/8/12px. `--gramlot-sys-elevation-shadow-1` through `-5` supply CSS shadows.
The shadows combine 30% key and 15% ambient layers. Headings h1–h3 use
emphasized title styles and h4–h6 use emphasized label styles, with tracking.
Use `--md-sys-motion-*` for supported motion roles. Reduced motion disables
transitions. Charts theme surfaces, axes, grid lines and labels. New series and
categories share nine Material HCT colors. Preserve existing measure colors
and explicit node colors. Editors can preserve document colors.

<a id="gc-096-035"></a>

## 035 · Ready-made HTML styles and classes

Block ID: **GC-096-035**.

Gramlot buttons declare emphasis with `variant`. For native HTML controls and
button-like links, the CSS classes are `button--primary`, `button--secondary`
and `button--quiet`. Ordinary buttons use `--gramlot-button-background` and the CSS border shorthand
`--gramlot-button-border`. Compact, Joanna and Mimi use a one-pixel control
border on the panel surface. Base and Mela use a distinct fill. Keep the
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

`IndexPage.css` includes the packaged index chrome after the host base theme. Its settings bind to `.theme` (auto/light/dark), `.appearance` (base/tonal/outlined/elevated), `.density` (integer −4 to +4) and `.palette` (default/indigo/purple/green/teal/orange/red/neutral). Defaults are auto/base/0/default. The initial phone appearance is tonal when the short side of the screen, in CSS pixels, is below 600. The window size has no effect. Before mount a project may seed its Data. Top-level preferences persist and synchronize across browser tabs per origin and pathname. An explicit `theme_group` / `themeGroup` shares a preference between different index URLs on that origin. A parent choice supersedes child defaults and saved preferences. A change in a nested index updates the parent and other retained tabs. New ordinary Gramlot pages require only their normal startup: the receiver is part of the runtime. Page CSS remains in the child document. Peer checks require same origin and an iframe rendered by that Gramlot instance, including the file origin/window rules. Sandbox previews without allow-same-origin and unrelated frames stay isolated. A received choice temporarily suspends only canonical linked profile, density and palette URLs under the declared theme root. Base and application CSS keep their place in the cascade. Disposal restores previously active links; an initially disabled link stays disabled. Standalone pages retain authored profiles. Prefer application overlay, common tokens with mode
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

Open **Settings → Styling** and choose a preset to apply its base style
and nine sliders together. Palette, Mode and Focus ring stay independent.
Use General to change the base style on its own.

| Preset | Starting point |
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

Choose **Save preset**. A factory preset suggests an unused name.
For a personal preset, keeping its name updates it. Changing the name
creates a separate copy. Names already used by another preset are reserved.
The browser stores personal presets under the same origin and project path
or theme group as the index preferences. Other devices have their own library.

The seven groups organize nine sliders. The last group points to the
keyboard focus controls in General. Paths are relative to the index.

| Group | Controls and Data paths | Effect |
| --- | --- | --- |
| Spacing | Spacing (`density`) | Field height, gaps and padding |
| Base style | Transparency (`styling.transparency`) | Dialogs, menus and modal backdrop |
| Palette | Contrast (`styling.contrast`), Saturation (`styling.saturation`) | Border and secondary text contrast, accent saturation within the available gamut |
| Typography | Text weight (`styling.weight`) | Local type scale |
| Geometry | Corners (`styling.roundness`), Depth (`styling.elevation`), Borders (`styling.borders`) | Corner radius except the search capsule, shadows and ordinary border width |
| Icons | Icon weight (`styling.iconWeight`) | Stroke weight of standard Phosphor icons |
| States | Focus ring (`focusRing`) in General | Keyboard focus indicator, independent of the preset |

Drag or use the arrow keys. Double-click to reset one slider. **Reset all**
centers all nine while keeping the base style, palette, scheme and focus ring.
The index saves adjustments and sends them to its owned frames.

Sliders use integer steps from −4 to +4 except Borders. Its five positions
0 through 4 give ordinary borders of 0, 0.5, 1, 2 and 3 CSS pixels.
Browsers may round up a half-pixel stroke.

Icon weight selects Thin at −4 and −3, Light at −2 and −1, Regular at zero
and Bold above zero. A hosted page reads these drawings under its theme root.
A page without a theme root uses the drawings of the 130 base names embedded
in the runtime. Custom icons keep their own artwork.
When loading older browser preferences or personal presets without an icon
weight, the index uses the saved text weight for both. Subsequent edits are
independent. An explicit icon weight of zero keeps Regular.

**Settings → Widgets** controls the page defaults for labeled widgets.
Pick a label position, a card presentation, text and background roles,
a border and an elevation shadow. **Rounded** sets the outer box corners
from **Square** to **Extra large**. Choose **Card** or a visible border,
background or shadow to see the shape in the preview. The input inside
the box keeps its own shape. A formlet or individual field can set its own values.
Unlabeled controls and separate native HTML labels keep their layout.
The widget defaults are independent of Styling presets. **Reset widgets**
returns to top-left labels and the theme defaults for the box.

The root index stores the choices in the browser in its own preference scope.
`_gramlot.settings.lbl_position` and `_gramlot.settings.widgets` reach child
pages through `copy_paths`. The latter contains `variant`, `color`,
`background`, `border`, `shadow` and `radius`. The renderer supplies these
defaults before applying the group and node attributes.

Spacing displays 0% (compact), 50% (natural) and 100% (spacious) at
`density` values −4, 0 and +4. Each step represents 12.5 percentage points.
At 50%, desktop fields and buttons are 23px high. Each step adds one CSS pixel
to the single-line field height. Padding and gaps change with it. Double-click
the slider to restore 0. Missing or obsolete saved density resets to 0 while
preserving the other choices.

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

Material Color Utilities generates light and dark sRGB roles at build time.
The seven chromatic palettes use Vibrant at standard contrast. Neutral uses
Monochrome at contrast level 0.65. The seed guides the scheme and can differ
from the final `primary` color. The browser loads packaged CSS.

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

Standalone Mela uses `#0066cc`. It has no separate Settings palette entry.
Success and warning use fixed seeds `#2e7d32` and `#ffb300` across all
palettes. Their light and dark values still differ.

In a standalone Python page with Base supplied by the host, add this class
attribute to use Compact sizing with Teal colors.

```python
css = ("/themes/gramlot-compact/theme.css", "/themes/palettes/teal.css")
```

The palette overlay supplies colors and color scheme only. Settings composes
visual treatment, palette and density in that order. Mode sets or removes the
document's `data-theme` attribute. See [frame and preference scope](#gc-096-045).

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

Tree and Grid use the same selected fill in Base, mixing 20% `primary`
into `surface` with `on-surface` text. Their component roles are
`--md-comp-list-list-item-selected-container-color` and
`--md-comp-data-table-row-item-selected-container-color`.
Override `--gramlot-tree-selected-background` and
`--gramlot-tree-selected-color` together on the Tree or its container.
`--gramlot-grid-selected-background` adjusts its fill. `--gramlot-grid-color`
also affects ordinary row text. Both controls keep selected rows visible
when focus leaves. The primary active marker follows focus within the control,
independently of the configured keyboard outline.

<a id="gc-096-080"></a>

## 080 · Mela on desktop and touch

Block ID: **GC-096-080**.

Mela remains a standalone profile. Load Base,
Compact and then `/themes/mela/theme.css`. The profile supplies its own
generated colors and responsive sizing. Toolbar placement, modal dialogs and
nonmodal floating windows remain application and component responsibilities.

<a id="gc-096-mela-mobile"></a>

### Mela on touch devices

The standalone profile has additional rules for a viewport up to 640px wide
or a coarse pointer. These can increase type and control sizes. They are
separate from the initial phone choice in Settings. The mobile environment
owns outer safe-area clearance. Avoid duplicating it inside iframe content.
Check native viewport behavior on the target device.
