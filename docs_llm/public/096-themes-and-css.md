# Themes and CSS

Document ID: **GC-096**.

[Full guide](../../docs/public/096-themes-and-css.md). Topic reference alongside
the chronological learning route, with complete Python pages, companion CSS,
captioned browser screenshots beside the relevant code, token/class catalogues and troubleshooting. Guide-scoped table
wrapping preserves the classic Read the Docs appearance. Each of twelve result
rows pairs the relevant declaration or explicitly labelled Data-state snapshot
with its capture. Rows have a narrow code column and a result column three times as wide at
1600px viewport width and above. Below that, results use the full content width
under the code. The guide content cap is 1440px; images never enlarge beyond
their 1080px source width. Full-size image inspection remains available. Complete Python pages
remain available; moved CSS declarations are not duplicated. Public rendering
omits reference metadata and numeric heading prefixes; source IDs and anchors stay. Python requires a
Python server. Interactive styling uses [Data bindings](097-data-binding.md).


In Settings, choose **Theme**, **Density**, **Palette** and **Mode** independently.
Try the same Variant selector in the catalog while changing just Density.
The desktop measurements below apply to single-line fields. Touch targets
retain a minimum of 44px.

| Density | Field height | Text |
| --- | --- | --- |
| −4 | 16px | 13px |
| 0 | 20px | 13px |
| +4 | 24px | 13px |

A standalone page can load a complete [profile](#gc-096-060) or a density
stylesheet such as `/themes/densities/compact.css` or `/themes/densities/wide.css`
after Base. A complete profile carries its own spacing and colors.

For example, load Compact and then the Sage palette in a Python page:

```python
class Page(GramlotPage):
    css = ("/themes/gramlot-compact/theme.css",
           "/themes/palettes/mimi.css")
```

Here `GramlotPage` is imported from `gramlot.Page`. The host supplies Base first.
For a complete Mimi or Joanna profile, put the corresponding profile after Compact. Palette
CSS belongs after the density profile. Component attributes can still override
local geometry; prefer shared tokens for application-wide consistency.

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
theme; Compact, mimi, joanna are overlays loaded with `Page.css`. No `root.css()`
API. `css_requires` names CSS files beside the class that declares them (GC-090 030); `Page.css` holds stylesheet URLs.

<a id="gc-096-010"></a>

## 010 · First example: a card and its own stylesheet

Block ID: **GC-096-010**.

The full guide supplies `appearance.py` and its discovered companion
`appearance.css`: Base from the server (no `css`), `html_main`, `.example-page`, `.stack`,
`.card`, semantic status and a secondary link. CSS overrides page width/radius
and adds a scoped accent. Expected result and a width-change exercise are stated.
Before/after captures show the 72rem → 64rem width, blue leading border and
content-width button. Radius stays at Base's 0.75rem. URLs name served resources,
not filesystem paths.

<a id="gc-096-015"></a>

## 015 · Choose a theme and organize application styles

Block ID: **GC-096-015**.

Load Base → optional Compact → application CSS → same-name companion. The standalone Compact overlay is distinct from the Density slider in Settings.
Base/Compact: root font 13/13px, line height 1.5/1.35, stack/grid gap 1/.6rem,
single-line height 20px/28px, card padding .75–1rem/.6rem, table padding
.7rem .8rem/.4rem .5rem. A shared application Page base can own the URL tuple;
subclass replacement is not automatic merging. The full guide includes a complete
inheritance example and stylesheet placement. Root-relative URLs receive mount
prefix once; relative URLs resolve against page URL. Custom hosts serve their
resources; Python is not executed by JavaScript serverless exports.

<a id="gc-096-017"></a>

## 017 · GenroPy-inspired themes

> **Historical record:** the measurements and former profile values below describe
> the initial legacy-inspired implementation. The current professional profiles
> supersede these values; see [§060](#gc-096-060).

The compact proportions were checked against the live `test_invoice_pg` invoice:
Mimi fields measured 17.5px with 12px text and 10.8px labels. Gramlot uses an 18px
minimum field height, 1px × 3px padding and a 2px label gap. joanna uses a 20px
minimum with 13px text and .8em labels, following Joanna’s label ratio. Its live
invoice appearance has not been measured independently. These are desktop density
profiles, not a port of the legacy formbuilder layout. Widths remain page choices.

Choose **mimi** or **joanna** in the gallery/index Theme selector.
The selection reaches open example frames and uses the existing preference storage.
Color mode is independent.

| Profile | Legacy reference | Light appearance | Root font / field minimum |
| --- | --- | --- | --- |
| mimi | mimi.css | Titanium grays, dark navigation, blue actions, small corners | 12px / 18px |
| joanna | joanna.css | Light gray/white surfaces, softer corners, blue actions | 13px / 20px |

The profile `joanna` adapts the legacy file `joanna.css`. These profiles adapt the legacy light palettes and compact
proportions. They do not port Dojo widgets or guarantee pixel-identical layouts.
Dark palettes are Gramlot adaptations. Legacy user color variants are not
provided; Base and Compact remain available.

In an application, the server loads Base; load Compact and the profile after it:

```python
from gramlot import Page as BasePage

class Page(BasePage):
    css = (
        "/themes/gramlot-compact/theme.css",
        "/themes/mimi/theme.css",
    )
```

Use `/themes/joanna/theme.css` as the last path for joanna. JavaScript
`static css` uses the same list. Assets ship in core packages and serverless exports;
no legacy runtime or remotely downloaded font is needed.

Input components inherit theme variables into their shadow roots, including
labelbox, choices, calendar and validation messages. Shared metrics are
`--gramlot-field-height`, `--gramlot-field-padding`, `--gramlot-field-font-size`,
`--gramlot-field-line-height`, `--gramlot-label-size`, `--gramlot-label-gap`
and `--gramlot-label-color`. Field surfaces are `--gramlot-field-background` and
`--gramlot-field-readonly-background`. Colors use the existing palette, including
`--gramlot-ink`, `--gramlot-text-secondary`, `--gramlot-error` and
`--gramlot-error-background`. Override these variables in your application CSS;
explicit `lbl_*`/`box_*` Source styles retain their precedence.

In Base, dropdown selectors use `--gramlot-choice-background` to distinguish
the control from the panel in light and dark mode. The resting border width is
zero. Single-line HTML selects use the field height and a CSS arrow.
Forced colors restore the browser arrow. With the Standard preset, keyboard
focus draws a one-pixel ring just
inside the control. Native select elements, editable choices and the multiple
choice popup share this treatment, including in IndexPage settings.

Changing themes does not reconstruct components or change Data. Error indication
uses an outline and text color without changing field dimensions. Native checkboxes,
radios and sliders retain browser rendering with the theme accent color.

<a id="gc-096-020"></a>

## 020 · Customize with variables, classes or inline styles

Block ID: **GC-096-020**.

Root tokens for shared values; class-scoped tokens/rules for areas; direct CSS
for untokenized properties; bound shortcuts for individual dynamic properties;
bound class strings for coordinated appearance. Custom properties inherit, but
descendant declarations override inherited values. Root-dependent rules cannot
be changed from a child. Layers: `gramlot.reset`, `.tokens`, `.base`,
`.components`, `.utilities`. For normal declarations later layers win, unlayered
application rules outrank layered rules; specificity and order apply within a
layer. Inline styles normally win; important declarations reverse layer order
and can override normal inline styles. Avoid escalating specificity blindly.
Root font size/card padding are direct declarations; tokens affect only users
of those tokens. `rem` follows root size; fixed Compact pixel sizes do not.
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

## 030 · Complete application theme variable catalogue

Block ID: **GC-096-030**.

Base uses the sRGB scales from [Radix Colors](https://www.radix-ui.com/colors)
3.0.0. Gray supplies backgrounds (1), panels (2), tab strips (4), secondary
text (11) and main text (12). Blue supplies selection (5), actions (11) and
hovered actions (12). Green, Amber and Red supply status colors. The CSS
includes the MIT notice. Components keep reading Gramlot's semantic variables.

The full guide enumerates every Base `--gramlot-*` declaration, meaning and
light/dark value. Other appearance profiles supply their own colors. Groups:

- Colours: `brand-blue`, `brand-yellow`, `ink`, `background`, `surface`,
  `header-background`, `header-color`, `surface-subtle`, `text-secondary`, `border`, `border-control`, `navigation`,
  `navigation-text`, `action`, `action-hover`, `selected`, `success`,
  `success-background`, `warning`, `warning-background`, `error`,
  `error-background`, `focus-ring` (all with the `--gramlot-` prefix).
- Spacing `space-1/2/3/4/6/8/12`: Base 3/6/9/12/18/24/36px,
  standalone Compact 3/4/8/8/12/16/24px. Some are available but unused by Base.
- Radius `radius-sm/radius/radius-lg`: Base 4px/.5rem/.75rem,
  standalone Compact 4/4/6px.
- `font-ui`: system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  `font-code`: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace.
- `page-width`: 72rem, consumed by `.example-page`.
- `shadow`: light `0 1px 2px rgb(24 35 51 / 5%), 0 8px 24px rgb(24 35 51 / 5%)`;
  dark `0 1px 2px rgb(0 0 0 / 15%), 0 8px 24px rgb(0 0 0 / 12%)`.
  Compact retains the token but removes card shadows explicitly.

The standard Base keyboard focus color follows `--gramlot-action` in both automatic and explicit dark mode.
`surface` is also primary-button text. Font sizes/card padding are not dedicated
tokens; no automatic font download. Index CSS reads `--sidebar-width` with 240px
fallback, written by shell resize behaviour; it is not a general design token.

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
to one column. SVG icons use currentColor and need appropriate accessible naming.
ARIA invalid/selected and status/alert styling should reflect actual semantics.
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

`IndexPage.css` includes the packaged index chrome after the host base theme. Its settings bind to `.theme` (auto/light/dark), `.appearance` (base/compact/mimi/joanna/mela), `.density` (integer −4 to +4) and `.palette` (default/compact/mimi/joanna/sandOrange). Defaults are auto/base/0/default. The initial phone appearance is compact when the short side of the screen, in CSS pixels, is below 600. The window size has no effect. Before mount a project may seed its Data. Top-level preferences persist and synchronize across browser tabs per origin and pathname. An explicit `theme_group` / `themeGroup` shares a preference between different index URLs on that origin. A parent choice supersedes child defaults and saved preferences. A change in a nested index updates the parent and other retained tabs. New ordinary Gramlot pages require only their normal startup: the receiver is part of the runtime. Page CSS remains in the child document. Peer checks require same origin and an iframe rendered by that Gramlot instance, including the file origin/window rules. Sandbox previews without allow-same-origin and unrelated frames stay isolated. A received choice temporarily suspends only canonical linked profile/palette URLs under the declared theme root. Base and application CSS keep their place in the cascade. Disposal restores previously active links; an initially disabled link stays disabled. Standalone pages retain authored profiles. Prefer application overlay, common tokens with mode
variants, shared classes and local companions. Keep installed framework files
intact. No discovery/registry or general widget token API. Shadow roots require
component-documented hooks. Application themes do not change Read the Docs styling.

<a id="gc-096-050"></a>

## 050 · Practical rules for a maintainable application

Block ID: **GC-096-050**.

Start with semantic HTML/Base; use semantic tokens and foreground/background
pairs; scope selectors; keep reusable styles in CSS and state in Data. Check
light/dark, status labels, focus, disabled/invalid/selected states, zoom, touch,
long content, narrow screens and reduced motion. Compact's small controls require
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
## 060 · Touch density across themes

Block ID: **GC-096-060**.

Touch density is a separate Base layer (`gramlot.touch`, after utilities), shared
by Base, Compact, mimi and joanna. The layer adjusts field height, padding, text,
label gap and control targets without replacing the selected palette. It is active
for `(pointer: coarse)` unless disabled, or explicitly through
`gramlot.dom.setTouchMode('on')`. Use `off` for ordinary theme sizes and `auto`
to restore detection. The root marker `data-gramlot-touch` is runtime-owned.
The touch target token is `--gramlot-touch-target`; calendar width and choice
button width use `--gramlot-calendar-width` and `--gramlot-choice-toggle-width`.
Existing field and label tokens also flow into component shadow roots.
Application inline sizing can still override ordinary CSS; declared phone
suitability is not an automatic layout conversion. See
[Touch interaction](105-components.md) for Page.devices and previews.


<a id="gc-096-060"></a>
## 060 · Professional density previews (2026-10-23)

At the owner's request for two or three professional, space-efficient themes,
the existing profiles have been revised. These are provisional visual choices,
not new theme identifiers or a claim that every third-party component is covered.

| Profile | Field height | Text | Character |
| --- | --- | --- | --- |
| Joanna | 32px | 14px | Balanced, warm neutrals and blue accent |
| Compact | 28px | 13px | Compact, neutral blue-gray |
| Mimi | 24px | 12.5px | Dense, restrained green accent |

All three provide coordinated light/dark surfaces, selected/focus/error/read-only
states, quiet borders and modest radii. Body and field text use the same scale;
labels are not made tiny to save space. Text/secondary/action/error pairs exceed
4.5:1 contrast and control borders exceed 3:1 against the field surface in both
palettes. These measured pairs are not a blanket accessibility certification.
Existing touch policy preserves larger targets.

The review found hardcoded toolbar, popup and window dimensions that ignored
density. Those now use existing field-height, button-padding, button-gap, radius
and spacing tokens. Normal menu rows cap density height at 28px before touch
policy. Authored large icons can still make a toolbar taller. Text controls fill
their control container; read-only native fields use the same surface as components.
Toolbar selection uses the theme's selected surface. No alternate Source API.

Python gallery lessons 11_joanna, 12_compact and 13_mimi share one Source specimen
in gramlot_examples.trials.menu.theme_preview. Compare native/component inputs,
labels, validation, read-only and disabled state, hierarchical menu, tabs, table,
dialog and floatingPane. The complete dialog editor also follows Compact, uses
18px action icons and a 380px initial height rather than reserving unused space.

Limits: explicit pixel dimensions in older examples and independent third-party
editor surfaces are not automatically restyled. Original Base remains available;
documentation sites retain the mandated Read the Docs appearance. No user theme
preference is made permanent by this work. The profiles await visual acceptance.


<a id="gc-096-065"></a>
## 065. Choose colors independently of density

**Theme** controls corners, borders, shadows and typeface. **Density**
adjusts spacing and control heights. **Palette** chooses the color scales.
**Mode** chooses System, Light or Dark. Changing one keeps the other three
and updates the open pages in place. Drag the slider from −4 to +4 to preview each step.
Each step changes single-line field height by 1px. Double-click to return to 0.
A missing or obsolete saved density resets to 0 and leaves the other choices intact.

| Palette | Packaged stylesheet | Combination |
| --- | --- | --- |
| Radix Gray & Blue | Base | Neutral surfaces, blue accent |
| Blue & slate | `/themes/palettes/compact.css` | Cool gray surfaces, blue accent |
| Sage & green | `/themes/palettes/mimi.css` | Green-tinted neutrals, green accent |
| Warm gray & blue | `/themes/palettes/joanna.css` | Warm gray surfaces, blue accent |
| Radix Sand & Orange | `/themes/palettes/sandOrange.css` | Trial with Sand surfaces and Orange selection |

In the trial, `--gramlot-selected` uses accent step 5 and `--gramlot-ink`
uses neutral step 12. Switch Mode to compare the same roles in light and dark.
Grass, Amber and Tomato supply success, warning and error colors.

The color-only stylesheets contain no typography, dimensions, spacing or
radii. Each includes light/dark colors, focus, selected, readonly and semantic
status colors. They may also be loaded by an application after its chosen theme:

```python
class Page(GramlotPage):
    css = ["/themes/gramlot-compact/theme.css", "/themes/palettes/mimi.css"]
```

This uses Compact sizing with Sage & green colors. The host still supplies Base.
The host must serve the packaged theme files at the illustrated paths. Standalone
pages use their declared CSS and system/explicit color mode; an index shares its choice with its owned Gramlot tabs. The
existing `data-theme="light"` / `data-theme="dark"` convention remains unchanged.
The color combinations are provisional visual choices to try with real content.


<a id="gc-096-070"></a>
## 070 · Keyboard focus outline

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
Keep selection, validation and drag indicators independent of this preference.

A selected Tree row uses `--gramlot-selected` and `--gramlot-ink`.
Use `--gramlot-tree-selected-background` or `--gramlot-tree-selected-color`
to override either one independently. Changing palettes updates the mounted row.

<a id="gc-096-080"></a>

## Mela: desktop and touch

Mela is an Apple-inspired web appearance, with system typography, neutral surfaces,
blue actions and rounded controls. It does not use Apple artwork or turn web
controls into native macOS/iOS controls. The design reference is Apple's
[button guidance](https://developer.apple.com/design/human-interface-guidelines/buttons).

Load Base, Compact, then `/themes/mela/theme.css`. In the gallery select
**Theme → Mela**, then choose the density, palette and mode independently.

The standalone Mela profile uses 13px type and a 28px desktop field minimum; at viewport widths up to 640px
or with a coarse pointer, type is 16px and fields/command targets use 44px.
The existing touch-mode support remains available. Light/dark honor the standard
`data-theme` choice and the system preference when no explicit choice exists.

```python
class Page(GramlotPage):
    css = ("/themes/gramlot-compact/theme.css", "/themes/mela/theme.css")
```

The host serves packaged theme assets. Theme CSS changes appearance; application
Source still owns toolbar placement and window composition. Dialogs remain modal;
floating windows remain nonmodal. The gallery lesson **Containers → Mela: desktop
and touch** compares a hierarchical menu, toolbar, fields and both window types
using shared draft Data. Narrow windows scroll their content rather than clipping
the form permanently. Try both modes at your intended viewport and input size.

### Surface and title colors

Each theme and palette defines two independent background/text pairs:

| Role | Background | Text |
| --- | --- | --- |
| Content surface | `--gramlot-surface` | `--gramlot-ink` |
| Card/window title | `--gramlot-header-background` | `--gramlot-header-color` |

Light and dark modes choose these values independently. Dark mode keeps dark
surfaces with distinct tones; it does not invert or swap the colors. Card titles,
dialogs and floating windows share the title pair. Define both members together
when customizing a surface, and check text contrast in both modes. Explicit
`--gramlot-card-header-background` and `--gramlot-card-header-color` customize
only cards; title labels inherit that pair instead of the normal field-label color.


<a id="gc-096-mela-mobile"></a>
## Mela on touch devices

Mela uses the system font stack, grouped light/dark surfaces and existing primary, `button--secondary` and `button--quiet` variants. Load Base, Compact and Mela in order. Its mobile sizing grows with text and maintains touch targets; WebKit can use its system body text style. Explicit `data-theme="light"`/`"dark"` continues to override the OS preference. Shared command components use `--gramlot-button-color` beside the existing background/hover tokens so the Shadow DOM remains themeable without per-application styles.

The shared MobileEnvironment owns outer safe-area clearance; do not repeat it in iframe content. The theme supplies `--gramlot-chrome-background` for the corresponding surface. Toolbar translucency is a CSS treatment, not native Liquid Glass, and becomes opaque for increased contrast/reduced transparency when available. The component retains focus, disabled, press and forced-color handling. Actual Dynamic Type coverage and native viewport behavior require device testing.

Design references: [Apple buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [typography](https://developer.apple.com/design/human-interface-guidelines/typography), [materials](https://developer.apple.com/design/human-interface-guidelines/materials) and [touch sizing](https://developer.apple.com/design/tips/). The mobile demonstration belongs to gramlot-capacitor, separately from the core and general gallery.
