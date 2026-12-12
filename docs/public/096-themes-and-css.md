# Themes and CSS

Document ID: **GC-096**.

```{raw} html
<style>
/* Wrap reference cells within this guide's Read the Docs content column. */
#themes-and-css .wy-table-responsive table.docutils td,
#themes-and-css .wy-table-responsive table.docutils th { white-space: normal; }
/* Keep code and its rendered result together, without changing RTD typography. */
body:has(#themes-and-css) .wy-nav-content { max-width: 1440px; }
#themes-and-css .container:has(> figure) {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  margin: 1.5rem 0 2.5rem;
  padding-bottom: 1.5rem;
  border-bottom: 1px solid #e1e4e5;
}
#themes-and-css .container:has(> figure) > * { min-width: 0; }
#themes-and-css .container > figure { margin: 0; }
#themes-and-css .container > figure img { max-width: 1080px; }
#themes-and-css .container pre { white-space: pre-wrap; overflow-wrap: anywhere; }
@media (min-width: 1600px) {
  #themes-and-css .container:has(> figure) {
    grid-template-columns: minmax(16rem, 1fr) minmax(0, 3fr);
    align-items: start;
  }
}
</style>
```

Use this guide to give a Gramlot application a consistent appearance, then adapt
it without copying the framework's stylesheets. Start with the working Python
page below; use the catalogues when you need a particular variable or class.

Each visual comparison shows the Python example running in a browser, with a
caption explaining the change. On wide screens, results take three quarters of
the comparison row. When space is limited, the result uses the full width below
the code so its details stay readable. Images use the same desktop viewport and scale;
click an image to inspect it at full size. They are static screenshots: run the
Python page to try its controls yourself.

This is a topic guide alongside the [learning route](025-try.md).
The first examples use HTML Source and CSS; the interactive example adds
[Data bindings](097-data-binding.md). Python pages run on a Python server. If you
have no project yet, follow [the quick route](018-quickstart.md).

- <a href="#gc-096-010">Build your first styled page</a>.
- <a href="#gc-096-015">Choose Base or Compact and share application CSS</a>, or try the <a href="#gc-096-017">GenroPy-inspired profiles</a>.
- <a href="#gc-096-020">Understand overrides</a> and <a href="#gc-096-025">light/dark mode</a>.
- <a href="#gc-096-030">Look up variables</a> and <a href="#gc-096-035">ready-made classes</a>.
- <a href="#gc-096-040">Connect appearance to Data</a>.
- <a href="#gc-096-050">Apply good practices</a> or <a href="#gc-096-055">diagnose a problem</a>.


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

| Idea | Meaning | Example |
| --- | --- | --- |
| Theme | A stylesheet that supplies common colours, typography and element styles. | Gramlot Base styles buttons and inputs. |
| Token | A named CSS variable reused by several rules. Read it with `var(...)`. | `var(--gramlot-surface)` is a panel background. |
| Class | A name attached to an element, matched by a CSS selector. | Python `class_="card"` matches CSS `.card`. |
| Binding | A connection from a Source attribute to a value in Data. | `class_="^.status_class"` follows a Data string. |

Python declares the elements through Source. The browser applies CSS to the
rendered HTML. CSS controls presentation; Data, bindings and controllers control
application state and behaviour. A stylesheet does not create a controller,
validate a form or save its values.

The server loads a theme on every page, before the page's stylesheets: Gramlot
Base (`gramlot-base`) unless the server chooses another with its `css_theme`
option (`cssTheme` in JavaScript) or none with `False`. A page replaces it with
`css_theme = "<name>"`, or loads none with `css_theme = False`. `Page.css` lists
the stylesheets loaded after the theme: overlays such as Compact and application
CSS. A page that still lists Base in `Page.css` loads it once. There is no
`root.css()` API. `css_requires` names CSS files beside the class that declares them
([Classes and server adapters](090-classes-and-hosts.md#gc-090-030)); `Page.css` holds stylesheet URLs.

The core ships one complete theme, Base. Compact, mimi, joanna and Mela are overlays:
load them with `Page.css`, after Base.

<a id="gc-096-010"></a>

## 010 · First example: a card and its own stylesheet

Block ID: **GC-096-010**.

In an existing Python project, put these two files in its pages folder:

```text
pages/
    appearance.py
    appearance.css
```

**`pages/appearance.py` — complete page:**

```python
from gramlot import Page as BasePage


class Page(BasePage):
    title = "Appearance"

    def main(self, root):
        main_content = root.html_main(class_="example-page stack")
        main_content.h1("Your workspace")
        main_content.p("A small page styled with Gramlot Base.", class_="muted")
        pane = main_content.section(class_="card stack workspace")
        pane.h2("Project notes")
        pane.p("Keep the theme's colours and customize the layout.")
        pane.span("Ready", class_="status status--success")
        pane.a("Read the notes", href="#notes", class_="button button--secondary")
        main_content.p("Your project notes go here.", id="notes")
```

### See the result: before and after companion CSS

::::{container}

:::{container}

**Base alone**

The complete Python page above declares no stylesheet: the server loads Base.
Leave out the companion stylesheet.

:::

```{figure} assets/themes/appearance-before.jpg
:alt: Base alone: wide card with a full-width secondary button and no blue accent.
:width: 100%

**Before — Base alone.** Run the Python page without `appearance.css`: the
content uses Base's 72rem maximum width and the button stretches across the card.
```

::::

::::{container}

:::{container}

**Add pages/appearance.css**

Complete companion stylesheet. Keep the Python page unchanged.

```css
:root {
  --gramlot-page-width: 64rem;
  --gramlot-radius-lg: 0.75rem;
}

.workspace {
  border-inline-start: 4px solid var(--gramlot-brand-blue);
}

.workspace .button {
  justify-self: start;
}
```

:::

```{figure} assets/themes/appearance-after.jpg
:alt: Companion CSS: narrower card with a blue left border and a content-width button.
:width: 100%

**After — add the companion CSS alongside.** The maximum width becomes 64rem,
the card gains a blue leading border, and `justify-self: start` makes the button
fit its content. The 0.75rem radius keeps Base's existing corner shape.
```

::::

Open the `appearance` page through your project's server. You should see a
centred content area with a heading and a rounded card, a green Ready badge and a link styled as a
secondary button. The link moves to the notes; there is no JavaScript to write.
The colours follow the operating system's light/dark preference.

**Why it works:** the server loads Base. The file server discovers the same-name
`appearance.css` and loads it afterwards. `.card` supplies the surface and border;
`.stack` spaces its children; `.workspace` adds only the page-specific accent.
Change `64rem` to `48rem`, reload, and the page becomes narrower on wide screens.
The theme's width rule still leaves gutters on a small screen.

Use your server's page URL and reload/restart procedure. A CSS file is a served
resource, not a filesystem path in `Page.css`.

<a id="gc-096-015"></a>

## 015 · Choose a theme and organize application styles

Block ID: **GC-096-015**.

Base is the complete stylesheet. Compact is an overlay: it keeps Base's colours
and changes density. Compare the first example, which declares no `css`, with one
`css` declaration that adds Compact:

Load Base first, Compact second. Both can be light or dark: **density** and
**colour mode** are separate choices.

::::{container}

:::{container}

**Base**

Keep the first example's Python content and companion CSS, with no `css`
declaration: the server loads Base.

:::

```{figure} assets/themes/appearance-after.jpg
:alt: Base with the companion stylesheet: larger text, spacing and controls.
:width: 100%

**Base — the first example.** Keep the same Python content and companion CSS
for this comparison.
```

::::

::::{container}

:::{container}

**Base + Compact**

Add one Page.css declaration; keep the companion CSS.

```python
css = ("/themes/gramlot-compact/theme.css",)
```

:::

```{figure} assets/themes/compact.jpg
:alt: The same page with Compact: smaller text, shorter button and tighter spacing.
:width: 100%

**Base + Compact — add one stylesheet URL.** This earlier illustration shows the
complete profile. The table below lists the current sizes.
```

::::

| Setting | Base | Base + Compact |
| --- | --- | --- |
| Root font size | 13px | 13px |
| Body line height | 1.5 | 1.35 |
| Stack/grid gap | 1rem | .6rem |
| Single-line field height | 20px | 28px |
| Card padding | .75–1rem, responsive | .6rem |
| Table cell padding | .7rem .8rem | .4rem .5rem |

For several pages, keep shared overrides in one application stylesheet and the
URL list on a shared Python Page base. Here is a complete page module illustrating
inheritance; move the base class into your application's importable Python
package when sharing it across modules:

```python
from gramlot import Page as BasePage


class ApplicationPage(BasePage):
    css = (
        "/themes/gramlot-compact/theme.css",
        "/application.css",
    )


class Page(ApplicationPage):
    def main(self, root):
        main_content = root.html_main(class_="example-page stack")
        main_content.h1("Orders")
        main_content.p("This page inherits the application's stylesheet list.")
```

Put `application.css` in the served pages folder for the file-server layout, or
configure that URL through your host's asset facilities. A page's same-name CSS
still follows the explicit list. A subclass that replaces `css` replaces the
inherited list; include the common URLs when adding another stylesheet.

The loading sequence is **Base → optional Compact → shared application CSS →
same-name page CSS**. Loading order resolves otherwise equal rules; it does not
override cascade layers, specificity or inline styles (next section).

Root-relative URLs such as `/application.css` receive the application's mount
prefix once. Relative URLs resolve against the page URL, and absolute URLs remain
as written. See [resources and companion files](090-classes-and-hosts.md).
The adapters serve packaged themes at `/themes/…`; a custom host must serve them.
Python pages require Python hosting; JavaScript serverless exports package the
declared styles for their JavaScript pages.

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

Use the smallest change that expresses your intention:

| You want to change… | Use | Reason |
| --- | --- | --- |
| A shared surface, font or radius | A token on `:root` | Every rule using that token stays consistent. |
| One area of the application | A class and, where useful, tokens on that class | The change is scoped to that area. |
| Layout or a property with no token | A CSS rule | Not every size in Base is tokenized. |
| One dynamic property driven by Data | A bound style shortcut | Gramlot updates the rendered property. |
| Several visual properties together | A bound class string | CSS keeps responsibility for the appearance. |

### Change one part of the page

Inside `main` in the first example, replace the final notes paragraph with this
second card:

```python
        pane = main_content.section(class_="card stack summary", id="notes")
        pane.h2("Summary")
        pane.p("Only this card has tighter corners and more space between rows.")
```

Compare the inherited values with a scoped override in the companion CSS:

Custom properties inherit. The card and its children see these values; other
cards keep their existing values. A descendant's own declaration takes precedence
over an inherited value. Root-dependent rules, such as the `html` font size,
cannot be changed by setting a variable on a child card.

::::{container}

:::{container}

**Inherited values**

The first example already sets the radius. Add no .summary override yet.

```css
:root {
  --gramlot-radius-lg: 0.75rem;
}

/* Base supplies this spacing token: */
/* --gramlot-space-4: 1rem */
```

:::

```{figure} assets/themes/summary-before.jpg
:alt: Two cards before the scoped override, both with rounded corners and the default row gap.
:width: 100%

**Before — add the Summary card without the `.summary` CSS rule.** Both cards
inherit the page's radius and spacing values.
```

::::

::::{container}

:::{container}

**Override only Summary**

Append this rule to appearance.css. It affects only the Summary card.

```css
.summary {
  --gramlot-radius-lg: 0.25rem;
  --gramlot-space-4: 1.5rem;
}
```

:::

```{figure} assets/themes/summary-after.jpg
:alt: Only the Summary card has tighter corners and a larger gap between its heading and text.
:width: 100%

**After — add the two scoped variables.** Summary gets a 0.25rem corner radius
and a 1.5rem row gap. The Project notes card above keeps its previous appearance.
```

::::

### Understand the cascade

Base declares five layers, in order:

```css
@layer gramlot.reset, gramlot.tokens, gramlot.base,
       gramlot.components, gramlot.utilities;
```

Reset establishes basic sizing; tokens define variables; base styles text and
elements; components style controls; utilities supply classes such as `.card`.
For normal declarations, a later layer wins over an earlier layer. Normal
application CSS **outside a layer** wins over these layered rules, even when the
theme selector is more specific. Within the same layer, specificity and then
source order resolve otherwise competing declarations.

For application overrides, start with ordinary unlayered CSS as in the examples.
Avoid adding `!important` to make a rule work: it reverses layer precedence and
makes later overrides harder. Inline styles normally beat stylesheet rules;
an important declaration can beat a normal inline declaration. Check the browser's
Computed/Styles panel before increasing specificity.

### A property without a variable

Base's root font size and card padding are CSS declarations, not dedicated tokens.
For larger application text and more generous card padding, append the declarations
shown next to the second result:

::::{container}

:::{container}

**Default text size**

Keep the original companion stylesheet and Base's card padding.

```css
/* From Base; no new override needed. */
html { font-size: 13px; }
```

:::

```{figure} assets/themes/appearance-after.jpg
:alt: The first example with Base's 13px root font size and default card padding.
:width: 100%

**Before — the first example with its companion CSS.** Base uses a 13px root
font size and its default responsive card padding.
```

::::

::::{container}

:::{container}

**Increase text and padding**

Append these two rules to the original companion stylesheet.

```css
html { font-size: 16px; }
.workspace { padding: 1.5rem; }
```

:::

```{figure} assets/themes/larger-text.jpg
:alt: Larger text and more padding inside the card after the two CSS declarations.
:width: 100%

**After — append the two declarations alongside.** Text grows and the card gains
more inner space. Sizes expressed in rem grow too: the 64rem content area is
now 1024px instead of 832px at this viewport.
```

::::

`rem` follows the root font size; `em` follows the relevant element's font size.
Compact also contains fixed pixel sizes, so changing the root font does not scale
every control dimension. Changing a token affects only rules that actually use it.

<a id="gc-096-025"></a>

## 025 · Light and dark mode

Block ID: **GC-096-025**.

Base chooses its palette on the document's `<html>` element:

| Document root | Result |
| --- | --- |
| No `data-theme` attribute | Follow `prefers-color-scheme` from the system/browser. |
| `data-theme="light"` | Explicit light palette. |
| `data-theme="dark"` | Explicit dark palette. |

The `root` passed to `main` builds application Source inside the host document.
It is not that document's `<html>`. Adding `data_theme="dark"` to a `div` does
not activate Base's root selectors. Ordinary pages can simply follow the system.
For the selector of the index shell, see [IndexPage](095-writing-pages.md#gc-095-110)
and the application-shell section below. Do not add application DOM manipulation to switch modes.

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

### Customize a surface in both modes

Add this to `application.css` or to the first example's companion CSS:

```css
:root {
  --gramlot-surface-subtle: #eef2f8;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --gramlot-surface-subtle: #26364a;
  }
}

:root[data-theme="dark"] {
  --gramlot-surface-subtle: #26364a;
}
```

The first rule supplies the light value. The media query supplies automatic dark
mode unless Light was explicitly selected. The last rule handles explicit Dark
even on a light system. The CSS is unlayered, so it overrides Base and Compact.
The sample colours are application choices, not additions to Gramlot's brand palette.

In the first example, replace the final notes paragraph with this surface:

```python
        pane = main_content.section(class_="card surface-subtle", id="notes")
        pane.p("This surface changes with the colour mode.")
```

::::{container}

:::{container}

**Light surface rule**

This part of the complete stylesheet above supplies the light value. The host document uses Light mode.

```css
:root {
  --gramlot-surface-subtle: #eef2f8;
}
```

:::

```{figure} assets/themes/surface-light.jpg
:alt: Light mode: white project card and pale blue-grey custom surface below it.
:width: 100%

**Light — custom subtle surface `#eef2f8`.** The lower card uses the new
surface token; the rest of the page retains Base's light palette.
```

::::

::::{container}

:::{container}

**Dark surface rules**

These parts of the same stylesheet supply automatic and explicit dark values. The capture uses explicit Dark.

```css
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --gramlot-surface-subtle: #26364a;
  }
}

:root[data-theme="dark"] {
  --gramlot-surface-subtle: #26364a;
}
```

:::

```{figure} assets/themes/surface-dark.jpg
:alt: Dark mode: dark project card, light text and a blue-grey custom surface below it.
:width: 100%

**Dark — custom subtle surface `#26364a`.** The same Python and CSS use the
dark override. These captures use the host document's explicit Light and Dark
modes; no page-side DOM code is needed.
```

::::

A single unlayered `:root` colour override wins in **both** modes unless you also
provide dark overrides. Test text, controls and focus on every surface you change.

<a id="gc-096-030"></a>

## 030 · Complete application theme variable catalogue

Block ID: **GC-096-030**.

These are all the `--gramlot-*` variables declared by Base. Compact changes only
the spacing and radius variables listed below. The catalogue describes the checked-in
stylesheets, including their current limitations; it is not a new component API.

### Colours

Base uses the sRGB scales from [Radix Colors](https://www.radix-ui.com/colors)
3.0.0. Gray supplies backgrounds (1), panels (2), tab strips (4), secondary
text (11) and main text (12). Blue supplies selection (5), actions (11) and
hovered actions (12). Green, Amber and Red supply status colors. The CSS
includes the MIT notice. Components keep reading Gramlot's semantic variables.

The dark column applies to both automatic and explicit dark mode. Brand colours
do not change. Use semantic names such as `--gramlot-error` for meaning, instead
of hard-coding a red in each component.

| Variable | Light | Dark | Intended use |
| --- | --- | --- | --- |
| `--gramlot-brand-blue` | `#456bc4` | same | Brand accents, selected navigation, native control accent. |
| `--gramlot-brand-yellow` | `#ffc400` | same | Highlights and brand accents. |
| `--gramlot-ink` | `#202020` | `#eeeeee` | Main text. |
| `--gramlot-background` | `#fcfcfc` | `#111111` | Body background. |
| `--gramlot-surface` | `#f9f9f9` | `#191919` | Cards/controls; also primary-button text. |
| `--gramlot-surface-subtle` | `#e8e8e8` | `#2a2a2a` | Code, table headers and quieter surfaces. |
| `--gramlot-text-secondary` | `#646464` | `#b4b4b4` | Supporting text and placeholders. |
| `--gramlot-border` | `#d9d9d9` | `#3a3a3a` | Decorative borders and separators. |
| `--gramlot-border-control` | `#838383` | `#7b7b7b` | Control boundaries. |
| `--gramlot-navigation` | `#202020` | `#111111` | Navigation background, used by IndexPage. |
| `--gramlot-navigation-text` | `#fcfcfc` | `#eeeeee` | Text on navigation surfaces. |
| `--gramlot-action` | `#0d74ce` | `#70b8ff` | Links, primary buttons and highlighted code. |
| `--gramlot-action-hover` | `#113264` | `#c2e6ff` | Hovered actions. |
| `--gramlot-selected` | `#c2e5ff` | `#004074` | Selection and hovered table rows. |
| `--gramlot-success` | `#193b2d` | `#3dd68c` | Success text and status badges. |
| `--gramlot-success-background` | `#e6f6eb` | `#132d21` | Success badge background. |
| `--gramlot-warning` | `#4f3422` | `#ffca16` | Warning text and badges. |
| `--gramlot-warning-background` | `#fff7c2` | `#302008` | Warning badge background. |
| `--gramlot-error` | `#ce2c31` | `#ff9592` | Error text, alerts and invalid fields. |
| `--gramlot-error-background` | `#feebec` | `#3b1219` | Error badge background. |
| `--gramlot-focus-ring` | `#0d74ce` | `#70b8ff` | Keyboard-focus outline. |
| `--gramlot-header-background` | `#202020` | `#3a3a3a` | Title background. |
| `--gramlot-header-color` | `#fcfcfc` | `#eeeeee` | Title text. |

The standard Base keyboard focus color follows `--gramlot-action` in both automatic and explicit dark mode.

### Spacing and corners

Values are the same in light and dark. The number in a spacing token is a scale
name, not a pixel count. Base and the standalone Compact profile use a 13px root.

| Variable | Base | Compact | Use |
| --- | --- | --- | --- |
| `--gramlot-space-1` | `3px` | `3px` | Small separation, such as below labels. |
| `--gramlot-space-2` | `6px` | `4px` | Button content gap and caption spacing. |
| `--gramlot-space-3` | `9px` | `8px` | Available scale step for application CSS. |
| `--gramlot-space-4` | `12px` | `8px` | Stack/grid gap and form-child spacing. |
| `--gramlot-space-6` | `18px` | `12px` | Available scale step for application CSS. |
| `--gramlot-space-8` | `24px` | `16px` | Available scale step for application CSS. |
| `--gramlot-space-12` | `36px` | `24px` | Available scale step for application CSS. |
| `--gramlot-radius-sm` | `4px` | `4px` | Controls and inline code. |
| `--gramlot-radius` | `.5rem` | `4px` | Code blocks, details and fieldsets. |
| `--gramlot-radius-lg` | `.75rem` | `6px` | Cards and dialogs. |

Some scale steps are provided for reuse without being consumed by Base itself.
Card padding and many heading/table dimensions use direct CSS values; changing
the spacing scale alone does not change all whitespace.

### Fonts, width and shadow

| Variable | Base value | Compact | Use |
| --- | --- | --- | --- |
| `--gramlot-font-ui` | `system-ui, -apple-system, BlinkMacSystemFont, sans-serif` | same | Body and inherited control font. |
| `--gramlot-font-code` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | same | Code and preformatted text. |
| `--gramlot-page-width` | `72rem` | same | Maximum width of `.example-page`; not every container. |
| `--gramlot-shadow` | Light/dark values below | same token | Card and dialog shadow; Compact explicitly removes the card shadow. |

```css
/* Base light */
--gramlot-shadow: 0 1px 2px rgb(24 35 51 / 5%),
                 0 8px 24px rgb(24 35 51 / 5%);
/* Base dark, automatic or explicit */
--gramlot-shadow: 0 1px 2px rgb(0 0 0 / 15%),
                 0 8px 24px rgb(0 0 0 / 12%);
```

These last declarations are reference values: put a chosen declaration inside
a selector when using it in a stylesheet. The theme does not download fonts.
If you introduce a web font, serve it through your application's assets and
declare its `@font-face` before using its family name.

The separate `gramlot-index` stylesheet also reads `--sidebar-width` with a
`240px` fallback. IndexPage's resize behaviour writes that value on its shell;
it is shell layout state, not another general `--gramlot-*` design token.

<a id="gc-096-035"></a>

## 035 · Ready-made HTML styles and classes

Block ID: **GC-096-035**.

Base already styles headings, paragraphs, links, lists, code, blockquotes, forms,
buttons, tables, details, dialogs, progress and meter. Start with meaningful HTML
elements. Styling a dialog does not open it or supply an application dialog API.
An ordinary anchor with `.button` remains a link; keep its `href` meaningful.

| Class | What it does | Python usage inside `main` |
| --- | --- | --- |
| `example-page` | Centred content with responsive gutters and maximum width. | `root.html_main(class_="example-page")` |
| `stack` | Grid with vertically spaced children; clears their block margins. | `root.div(class_="stack")` |
| `grid` | Responsive columns, normally at least 18rem when space permits. | `root.div(class_="grid")` |
| `card` | Bordered surface, padding, rounded corners and a query container. | `root.section(class_="card")` |
| `muted` | Supporting text colour. | `root.p("Optional", class_="muted")` |
| `actions` | A row of actions or buttons: flex, wrapping onto the next line, spaced by `--gramlot-space-2`. | `root.div(class_="actions")` |
| `eyebrow` | A small label above a heading: no margin, supporting colour, 0.75rem, bold, uppercase, letter-spaced. | `root.p("Field notes", class_="eyebrow")` |
| `surface-subtle` | Quieter background. | `root.div(class_="surface-subtle")` |
| `button` | Button appearance for a suitable element, such as a link. | `root.a("Notes", href="#notes", class_="button")` |
| `button--primary` | Main action. | `root.html_button("Save", class_="button--primary")` |
| `button--secondary` | Supporting action. | `root.html_button("Preview", class_="button--secondary")` |
| `button--quiet` | Low-emphasis action variant. | `root.html_button("Cancel", class_="button--quiet")` |
| `status` + `status--success`, `status--warning` or `status--error` | Rounded badge with semantic colours. | `root.span("Pending", class_="status status--warning")` |
| `sr-only` | Visually hidden text that remains available to assistive technology. | `root.span("Additional information", class_="sr-only")` |
| `example-art` | Fluid SVG illustration width. | Apply to the SVG root. |
| `gramlot-icon` | Small SVG icon filled with `currentColor`. | Apply to the SVG root. |
| `gramlot-icon--stroke` | Stroke-based SVG icon; combine with `gramlot-icon` for its size. | Apply both to the SVG root. |

Gramlot buttons declare emphasis with `variant`. For native HTML controls and
button-like links, the CSS classes are `button--primary`, `button--secondary`
and `button--quiet`. Ordinary buttons use `--gramlot-button-background` and the CSS border shorthand
`--gramlot-button-border`. Compact, Joanna and Mimi use a one-pixel control
border on the panel surface. Base and Mela use a distinct fill. Keep the
default styling for ordinary actions. Toolbar commands remain plain unless
a menu line explicitly requests `button--standard`.

The stylesheet also recognizes `button.secondary` and `button.quiet`. The
`button--…` spelling used above works for button-like links too, when combined
with `.button`. The table illustrates presentation; plain buttons have no
application action until one is declared through Gramlot.

A `.card` is an inline-size query container. A `.grid` inside a sufficiently
narrow card becomes one column through a container query. You can also write
application media queries for layouts that depend on viewport width.

`aria-invalid="true"` marks a field's error border; `aria-selected="true"`
styles a selected table row. `role="status"` and `role="alert"` get semantic
text colours. Set these attributes for their actual meaning, not only to obtain
a colour. `.hljs-*` classes style already-highlighted code spans; CSS does not
perform syntax highlighting.

<a id="gc-096-040"></a>

## 040 · Python styles and a reactive example

Block ID: **GC-096-040**.

Use `class_` in Python to write the HTML `class` attribute; `_class` is also
supported. Multiple classes are one space-separated string. `style` is a CSS
string. Neither `style` nor `class` accepts a dictionary or Bag; a resolved
`None` removes the attribute.

Inside `main`, these declarations illustrate a one-off style and shortcuts:

```python
        root.p("A small note", style="font-style: italic;")
        root.div("A sized panel", width="12rem", padding="1rem", rounded=8)
        root.div("One composed style", style="color: red;", color="blue")
```

The last element is blue: a shortcut wins over the same property in `style`.
Shortcuts include `font_size`, `margin_top`, `padding_*`, `border_*` and the general
`style_*` form. A null shortcut removes its property from the composed inline style.

The value of a style shortcut is written with its CSS unit, as in legacy GenroPy:
`width="12rem"`, `margin_top="4px"`. Gramlot writes the value into the composed
`style` unchanged. A length without a unit, such as `width=20`, is written as
`width: 20`. That is not valid CSS, and the browser ignores the declaration.
A property whose CSS value is a plain number, such as `opacity` or `z_index`, takes
a number.

A number becomes pixels only in these sub-keys, in Python and in JavaScript alike:

- `rounded` and its side and corner forms (`rounded_top`, `rounded_bottom`,
  `rounded_left`, `rounded_right`, `rounded_top_left`, `rounded_top_right`,
  `rounded_bottom_left`, `rounded_bottom_right`). `rounded=4` gives
  `border-*-radius: 4px`.
- `transform_translate_x` and `transform_translate_y`. `transform_translate_x=10`
  gives `transform: translateX(10px)`.
- `filter_blur`. `filter_blur=2` gives `filter: blur(2px)`.

The first two groups are legacy GenroPy behaviour. Legacy has no `blur` in `filter`;
`filter_blur` follows the same rule. Only a number is converted. `rounded="4"` is
written as `4`, and `rounded="1rem"` as `1rem`. Every other shortcut writes its value
unchanged, including `shadow`, which takes a complete `box-shadow` value such as
`shadow="0 2px 6px gray"`.

SVG presentation attributes remain SVG attributes, not HTML style shortcuts, so
`svg(width=100)` is valid. `width`/`height` on `img`, `canvas` and `embed`, and
`width`/`border` on `table`, remain HTML attributes and take plain numbers.
The [binding reference](097-data-binding.md#gc-095-070) gives the full rules.

### Follow one style from Python to the browser

Read the columns from left to right. **Source is the declaration; DOM is the rendered
result.** Source entries below are readable attribute excerpts, not a Bag serialization
or a second API. DOM entries show only the relevant inline declarations; browsers
may normalize colors to `rgb(...)` and change spacing/order.

| Python inside `main` | Source node attributes | Rendered DOM style |
| --- | --- | --- |
| `pane.div("Hello", color="red", font_size="18px")` | `color: "red"`, `font_size: "18px"` | `style="color: red; font-size: 18px;"` |
| `pane.div("Hello", style="color: red; padding: 8px", color="blue")` | `style: "color: red; padding: 8px"`, `color: "blue"` | `style="color: blue; padding: 8px;"` |
| `pane.div("Hello", color="^text_color")` with Data `text_color = "red"` | `color: "^text_color"` | `style="color: red;"` |
| The same bound node after Data `text_color = "green"` | Still `color: "^text_color"` | `style="color: green;"` |

`color="red"` becomes a CSS declaration, not a `color="red"` HTML attribute on the
div. `font_size` becomes `font-size`. The Source keeps the original attributes:
Gramlot composes the browser's inline style without rewriting the declaration.

Try the binding with this excerpt inside `main(root)`:

```python
pane = root.div()
pane.html_label("Text color", for_="text-color")
pane.input(id="text-color", type="color", value="^text_color", default="#ff0000")
pane.div("Watch my color", id="style-demo", color="^text_color")
```

Choose a color: the native control writes its `value` to Data, and the div's `color`
binding projects that Data into CSS. The Source of the div still says
`color="^text_color"`. This is two bindings sharing Data, not CSS writing back to Data.

**Which value wins?** Gramlot first composes the inline style: an explicit shortcut
wins over the same property in the `style` string; unrelated properties remain.
For example, blue wins over red in the second row, but padding stays 8px. Afterwards,
the browser applies the CSS cascade, including stylesheets and `!important` rules.
The computed color can therefore differ from the inline declaration; inspect both
in browser DevTools. A null shortcut removes its property from the composed style;
it is not a request to restore that property from the original `style` string.

### What happens in the reverse direction?

| What you edit | What changes | What does not happen automatically |
| --- | --- | --- |
| A bound color input, or the corresponding Data value | Data changes; the binding updates the DOM style | The Source pointer is not replaced by the color |
| A literal Source style attribute in Gramlot's Source inspector | The renderer projects the new declaration | The Python file is not edited or saved |
| An element's inline CSS in browser DevTools | The rendered DOM changes for that inspection | Source and Data are not rewritten |
| A stylesheet rule or an inspector **Styles** theme variable | The cascade changes the appearance of elements that use it | Gramlot does not reconstruct per-node Source attributes or Data values |

A direct DOM edit is a debugging experiment. A later projection of the affected
style can overwrite it; reloading rebuilds the page from its declarations. There is
no automatic inverse mapping: a computed color might come from a shortcut, an inline
style, a class, inheritance or a theme variable. Gramlot cannot infer which original
authoring choice you intended to change. To keep a change, edit the appropriate
Python/JS declaration, stylesheet or application data through its normal persistence.
Inspector Styles previews are temporary; **Download CSS** exports their theme overrides.

Practice the same steps in the lesson *Styles and visibility* of the
[gallery](https://gallery-py.gramlot.dev/): open **Base**, then **Data and bindings** and
**Binding the presentation**.

### Let Data select a class and a width

Save this complete page as `pages/style_state.py`. It needs only Base, which the
server loads, so no `css`, companion CSS or JavaScript file is required:

```python
from gramlot import Page as BasePage


class Page(BasePage):
    def main(self, root):
        main_content = root.html_main(class_="example-page stack", datapath="appearance")

        main_content.h1("Appearance follows Data")
        main_content.html_label("Badge appearance", for_="status-choice")
        choices = main_content.select(id="status-choice", value="^.status_class",
                                      default="status status--success")
        choices.option("Success", value="status status--success")
        choices.option("Warning", value="status status--warning")
        choices.option("Error", value="status status--error")
        main_content.span("Preview", class_="^.status_class")

        main_content.html_label("Panel width", for_="width-choice")
        widths = main_content.select(id="width-choice", value="^.panel_width", default="16rem")
        widths.option("Narrow", value="16rem")
        widths.option("Wide", value="24rem")
        pane = main_content.section(
            class_="card", width="^.panel_width", max_width="100%"
        )
        pane.p("This panel follows the selected width.")

        label = main_content.html_label()
        label.input(type="checkbox", value="^.show_details", default=True)
        label.span(" Show details")
        main_content.p("The layout keeps this space when hidden.",
                       visible="^.show_details")
```

Select Warning: the badge changes colour. Select Wide: the card widens, bounded
by the available width. Clear Show details: the text becomes invisible but its
space remains. `visible=False` uses CSS visibility; `hidden=True` instead removes
the element from layout. These are presentation choices, not access controls.

::::{container}

:::{container}

**Initial Data values**

Each control declares its own `default`. These are interface preferences, so
there is no sample record to load and no `dataSetter` is needed. If the Data
already contains a preference, that value wins over the default.

:::

```{figure} assets/themes/state-before.jpg
:alt: Initial controls: Success, Narrow and checked Show details, with a green badge and narrow panel.
:width: 100%

**Initial state — Success, Narrow, Show details checked.** The green preview
uses `status--success`; the card is 16rem wide and the details text is visible.
```

::::

::::{container}

:::{container}

**Change the bound values**

Select Warning and Wide, then clear Show details. These are the resulting Data values, not extra Python code; the existing class, width and visible bindings update the result.

```text
appearance.status_class = "status status--warning"
appearance.panel_width = "24rem"
appearance.show_details = False
```

:::

```{figure} assets/themes/state-after.jpg
:alt: Changed controls: Warning, Wide and unchecked Show details, with a yellow badge, wider panel and no details text.
:width: 100%

**After changing the controls — Warning, Wide, Show details unchecked.** Data
selects `status--warning` and a 24rem width; the details become invisible while
retaining their layout space. The wider card also needs fewer lines of text.
```

::::

`datapath="appearance"` groups this example's Data under `appearance`; the leading
dot in `.status_class` resolves inside that group. `dataSetter` supplies initial
values. The `^` bindings keep Source attributes and
controls connected to those Data paths. No input scraping, DOM listener or manual
class mutation is needed. This exercise isolates styling; a real status label
should also describe the actual state in words.

<a id="gc-096-045"></a>

## 045 · Application shells, frames and custom themes

Block ID: **GC-096-045**.

Every `IndexPage` supplies Navigation, a project header and Settings. The host loads the page's base theme followed by `/themes/gramlot-index/theme.css`. Settings binds **Theme**, **Density**, **Palette** and **Mode** to `.appearance`, `.density`, `.palette` and `.theme`. A new project starts with Base appearance, density 0, Radix Gray & Blue and System mode. On a phone the initial theme is Compact and density stays at 0 when the short side of the screen (`screen.width` or `screen.height`, in CSS pixels) is below 600. The window size has no effect, so a narrow desktop window stays on Base. A project may initialize these four fields before mounting the index. The top-level index restores a valid saved selection for its URL path and origin. A change also updates other open browser tabs on that pathname. To share it across different index URLs on the same origin, give their page classes the same `theme_group` (JS `themeGroup`). System mode follows the device through CSS. [IndexPage setup](095-writing-pages.md#gc-095-110)

Each iframe loads its own page CSS. The Gramlot runtime applies the index choice in Source-owned same-origin iframe pages, including ordinary pages with no companion Logic. Open tabs keep their document, Data, text selection and focus. Newly loaded tabs receive the current choice. An embedded IndexPage adopts its parent's choice on opening. Changing one of its settings updates the parent and its other tabs. The top-level index remembers that change. For a file export the receiver checks the actual parent or owned child window and the file origin. External websites and sandboxed opaque previews keep their own presentation.

A tab that explicitly loads Compact, Mimi, Joanna, Mela, a density stylesheet or a Gramlot palette also takes the index choice, including a return to Base. The runtime temporarily disables the corresponding linked stylesheets under the host’s canonical theme directory (`/themes/`, after any mount prefix). Application stylesheets, inline CSS and links to other origins remain in place. When the Gramlot instance is disposed, the original linked profiles regain their previous state. Standalone pages keep their own declared theme.

For a custom application theme, start with Base plus one shared stylesheet:

1. Keep semantic token names so existing element styles can reuse your values.
2. Put shared values on `:root`, with explicit light and dark rules where needed.
3. Add application classes for layouts and visual patterns used across pages.
4. Keep same-name page CSS for local details.
5. Test the result with real content, both modes and keyboard focus.

Keep the framework's installed files intact. An application overlay can live in
the application; a separately maintained replacement theme must define the tokens
and element styles it promises. Do not load Compact on its own: it is not such
a replacement. This guide does not introduce automatic theme discovery or a
component styling registry.

Custom-element shadow trees have their own styling boundary. Ordinary document
selectors do not reach their internals; use only the styling hooks documented by
that component. There is no general Gramlot widget token contract beyond the
styles described here. Application themes also do not change the public manual's
Read the Docs theme.

<a id="gc-096-050"></a>

## 050 · Practical rules for a maintainable application

Block ID: **GC-096-050**.

1. **Start with semantic HTML and Base.** Add classes when the visual role needs
   a name. A short rule that changes layout is easier to maintain than a copied
   button or input stylesheet.
2. **Keep meaning in tokens.** Use `--gramlot-error` for errors and
   `--gramlot-text-secondary` for supporting text. Change foreground/background
   pairs together. `--gramlot-surface` also supplies primary-button text, so a
   surface change needs a button check.
3. **Scope page rules.** Prefer `.workspace .button` to an application-wide
   `button` rule when only that page's buttons should change. Avoid generated DOM
   structure and IDs as a styling contract.
4. **Keep reusable styles in CSS.** Inline shortcuts are useful for a single
   computed dimension; use classes for reusable appearances. Do not expect a
   normal stylesheet rule to override a bound inline style.
5. **Use mode-aware colours.** A fixed light background can make dark-mode text
   unreadable. Check automatic mode and explicit Light/Dark separately. Do not
   communicate a status through colour alone; include text and, where useful, icons.
6. **Preserve usability.** Keep visible keyboard focus and associated field labels.
   Try zoom, long labels, narrow screens and touch. Compact's smaller controls
   suit dense interfaces only when the resulting targets remain usable for your
   audience. Base respects reduced-motion preferences; custom animations should too.
7. **Use flexible dimensions.** Prefer `max-inline-size`, wrapping and responsive
   grids to fixed page widths or heights. Give wide tables/code their own overflow
   container rather than hiding clipped content.
8. **Keep styling separate from behaviour.** State belongs in Data; bindings and
   controllers project it. Hiding content does not protect it or replace server
   authorization. A status colour does not implement validation.
9. **Verify the rendered result.** Check computed variables, labels, focus,
   disabled/invalid/selected states, both modes and all supported layouts. A theme
   file or a successful build is not an accessibility or cross-browser audit.

Modern browser features used by the styles include cascade layers, logical
properties, `clamp()`, Grid, `:has()`, `color-scheme` and container queries. There
is no legacy-browser fallback in the theme. Qualify the browsers your application
supports instead of assuming universal compatibility.

<a id="gc-096-055"></a>

## 055 · Troubleshooting

Block ID: **GC-096-055**.

| Symptom | Check | What to do |
| --- | --- | --- |
| Everything looks unstyled | Network response for the Base URL; rendered stylesheet links. | Check `css_theme` of the server and of the page, and that the host serves the packaged themes at `/themes/`. |
| Compact is incomplete | Whether Base loads first. | Load both files in the documented order. |
| Companion CSS is missing | Page and CSS names, folder and response status. | Put `appearance.css` beside `appearance.py`; reload/restart as your server requires. |
| A nested page cannot find shared CSS | Whether a relative URL resolves under the nested route. | Use the intended root-relative URL and let the host apply its mount prefix. |
| A rule is crossed out | Layers, specificity, inline style and `!important` in DevTools. | Correct the rule's scope or remove a conflicting authored inline property. |
| A variable seems to do nothing | Whether the target rule actually uses it and which element defines it. | Use the catalogue; add a direct CSS rule for untokenized properties. |
| Dark mode has a light patch | Unconditional application colour overrides. | Supply the matching dark rules, including explicit and system modes. |
| `data_theme` on a panel does nothing | Base's mode selector targets the document root. | Follow system mode or the documented shell setup; do not add nested `<html>`. |
| A parent theme does not style a frame | Child document's stylesheet list and integration. | Load themes in the child; check that both pages run Gramlot and the index owns the same-origin iframe. |
| A style/class binding errors | The resolved value's type. | Supply a CSS/class string or null, not a dict/Bag/list. |
| New styles are absent from an export | Exported CSS and browser cache. | Regenerate the export after changing sources; verify the served bytes. |

For the underlying authoring rules, continue with [Writing pages](095-writing-pages.md).
For resource URLs, packaging and host responsibilities, see
[Classes and server adapters](090-classes-and-hosts.md).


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

Use **Settings → Focus ring** to make keyboard navigation easier to follow.
Choose **Standard** and press Tab to see the outline move between controls.
**Thin** and **Dashed** use a one-pixel line in the theme focus color.
**None** is the default. It hides the Gramlot outline while keeping keyboard
navigation active. Without a visible indicator it can be hard to tell which
control will respond to the next key.

Choose **Custom** to edit the line width, style, color and offset. The preview
shows the result while you edit, even before you press Tab. A negative
offset draws the line inside the control. The custom color stays fixed across
palettes, so check it in both light and dark modes. Switching presets keeps
your custom values. The choice is saved with the page appearance and reaches
owned frames as you change it.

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


<a id="gc-096-mela-mobile"></a>
## Mela on touch devices

Mela uses the system font stack, grouped light/dark surfaces and existing primary, `button--secondary` and `button--quiet` variants. Load Base, Compact and Mela in order. Its mobile sizing grows with text and maintains touch targets; WebKit can use its system body text style. Explicit `data-theme="light"`/`"dark"` continues to override the OS preference. Shared command components use `--gramlot-button-color` beside the existing background/hover tokens so the Shadow DOM remains themeable without per-application styles.

The shared MobileEnvironment owns outer safe-area clearance; do not repeat it in iframe content. The theme supplies `--gramlot-chrome-background` for the corresponding surface. Toolbar translucency is a CSS treatment, not native Liquid Glass, and becomes opaque for increased contrast/reduced transparency when available. The component retains focus, disabled, press and forced-color handling. Actual Dynamic Type coverage and native viewport behavior require device testing.

Design references: [Apple buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [typography](https://developer.apple.com/design/human-interface-guidelines/typography), [materials](https://developer.apple.com/design/human-interface-guidelines/materials) and [touch sizing](https://developer.apple.com/design/tips/). The mobile demonstration belongs to gramlot-capacitor, separately from the core and general gallery.
