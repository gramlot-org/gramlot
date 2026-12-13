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

**Material 3 in Gramlot.** Base supplies the shared visual roles, embedded
Roboto fonts and control styles. Gramlot renders its own widgets. Material Web
and Lit are not runtime dependencies.

In Settings, try changing **Palette** while a form is open. The field colors
change while its measurements and draft stay in place. Change **Density** to
adjust spacing without changing the palette, type size or corners.

| Setting | Controls | Initial desktop choice |
| --- | --- | --- |
| Theme | Visual treatment of components | Filled |
| Density | Desktop heights, padding and gaps | 0 |
| Palette | The color scheme used in both modes | Blue |
| Mode | System preference or explicit light or dark | System |

See [desktop and touch measurements](#gc-096-060), [palette sources](#gc-096-065)
and [keyboard focus](#gc-096-070). A [standalone profile](#gc-096-017) can
combine visual treatment, measurements and colors in one stylesheet.

> **Historical record.** The figures in this guide are pre-Material browser
> captures from October 2026. They illustrate the sequence of edits and Data
> changes. Use the current role and sizing tables for implementation. The
> screenshots do not document the current palette, fonts or control dimensions.

This is a topic guide alongside the [learning route](025-try.md).
The first examples use HTML Source and CSS; the interactive example adds
[Data bindings](097-data-binding.md). Python pages run on a Python server. If you
have no project yet, follow [the quick route](018-quickstart.md).

- <a href="#gc-096-010">Build your first styled page</a>.
- <a href="#gc-096-015">Share application CSS</a>, or try the <a href="#gc-096-017">standalone profiles</a>.
- <a href="#gc-096-020">Understand overrides</a> and <a href="#gc-096-025">light/dark mode</a>.
- <a href="#gc-096-030">Look up variables</a> and <a href="#gc-096-035">ready-made classes</a>.
- <a href="#gc-096-040">Connect appearance to Data</a>.
- <a href="#gc-096-050">Apply good practices</a> or <a href="#gc-096-055">diagnose a problem</a>.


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

**Historical capture · Before — Base alone.** Run the Python page without `appearance.css`: the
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

**Historical capture · After — add the companion CSS alongside.** The maximum width becomes 64rem,
the card gains a blue leading border, and `justify-self: start` makes the button
fit its content. The page explicitly sets a 0.75rem radius.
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

In Settings, **Filled** (`base`) uses solid navigation indicators and
tinted standard commands. **Tonal** (`tonal`) uses secondary containers.
**Outlined** (`outlined`) emphasizes edges and **Elevated** (`elevated`)
uses shadows to separate controls from the page. Select a theme while
keeping Palette, Density and Mode fixed to compare the same controls.
Hosted pages use the packaged Phosphor Regular SVGs by default. Keep using the
Gramlot icon names. Application-provided images keep their own artwork.

Base supplies the complete stylesheet. The standalone Compact overlay changes
the palette, measurements and visual treatment. The **Base style** selector in
Settings only applies the treatment. A separate [Density slider](#gc-096-060)
controls the desktop spacing there.

The following historical comparison uses the same content in both cases.

::::{container}

:::{container}

**Base**

Keep the first example's Python content and companion CSS, with no `css`
declaration: the server loads Base.

:::

```{figure} assets/themes/appearance-after.jpg
:alt: Base with the companion stylesheet: larger text, spacing and controls.
:width: 100%

**Historical capture · Base — the first example.** Keep the same Python content and companion CSS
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

**Base + Compact — add one stylesheet URL.** This capture predates the
current profiles. See [standalone measurements](#gc-096-017).
```

::::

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

## 017 · Standalone profiles and field styling

Block ID: **GC-096-017**.

The server supplies Base. For a standalone page, add Compact after Base, then
optionally one of Mimi, Joanna or Mela. Each profile includes a generated
palette and its own desktop sizing. These profiles remain available as standalone stylesheets. Settings uses the
Material treatments below and controls density independently.

| Profile | Last stylesheet | Desktop field height | Root size |
| --- | --- | --- | --- |
| Base | `/themes/gramlot-base/theme.css` | 23px | 13px |
| Compact | `/themes/gramlot-compact/theme.css` | 28px | 13px |
| Mimi | `/themes/mimi/theme.css` | 24px | 12.5px |
| Joanna | `/themes/joanna/theme.css` | 32px | 14px |
| Mela | `/themes/mela/theme.css` | 28px | 13px |

```python
from gramlot import Page as BasePage


class Page(BasePage):
    css = ("/themes/gramlot-compact/theme.css", "/themes/mimi/theme.css")

    def main(self, root):
        root.textbox(lbl="Customer", value="^customer")
```

The standalone field uses Mimi sizing. JavaScript pages use the same URLs in
`static css`. To change only the colors, load a [palette stylesheet](#gc-096-065)
after the chosen profile. The separate `/themes/densities/compact.css` and
`/themes/densities/wide.css` overlays also carry font sizes. They are distinct
from the nine live slider steps.

Inputs, choices, calendar controls and validation messages inherit custom
properties into their shadow roots. Field sizing uses `--gramlot-field-height`,
`--gramlot-field-padding`, `--gramlot-field-font-size` and
`--gramlot-field-line-height`. Labels use `--gramlot-label-size`,
`--gramlot-label-gap` and `--gramlot-label-color`. Explicit `lbl_*` and
`box_*` styles still apply to their own targets.

Base uses a one-pixel outline for selectors and a CSS arrow on native selects.
Forced colors restore the native arrow. The standard keyboard preset draws a
thin inset indicator on choices. Opening a choice with the pointer does not
request a keyboard outline. The choice popup and field keep their local scope.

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
/* --gramlot-space-4: 12px at density 0 */
```

:::

```{figure} assets/themes/summary-before.jpg
:alt: Two cards before the scoped override, both with rounded corners and the default row gap.
:width: 100%

**Historical capture · Before — add the Summary card without the `.summary` CSS rule.** Both cards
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

**Historical capture · After — add the two scoped variables.** Summary gets a 0.25rem corner radius
and a 1.5rem row gap. The Project notes card above keeps its previous appearance.
```

::::

### Understand the cascade

Base declares six ordered layers.

```css
@layer gramlot.reset, gramlot.tokens, gramlot.base,
       gramlot.components, gramlot.utilities, gramlot.touch;
```

Reset establishes basic sizing; tokens define variables; base styles text and
elements. Components style controls, utilities supply classes such as `.card` and
the touch layer sets minimum targets and adjusts type.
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

**Historical capture · Before — the first example with its companion CSS.** Base uses a 13px root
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

**Historical capture · After — append the two declarations alongside.** Rem-based text grows and the card gains
more inner space. Sizes expressed in rem grow too: the 64rem content area is
now 1024px instead of 832px at this viewport.
```

::::

`rem` follows the root font size; `em` follows the relevant element's font size.
Base sets body and field type sizes in pixels. Changing the root size alone
leaves these sizes unchanged. Changing a token affects only rules that actually use it.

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

Base connects two independent background/text pairs to the active palette.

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

**Historical capture · Light — custom subtle surface `#eef2f8`.** The lower card uses the new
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

**Historical capture · Dark — custom subtle surface `#26364a`.** The same Python and CSS use the
dark override. These captures use the host document's explicit Light and Dark
modes; no page-side DOM code is needed.
```

::::

A single unlayered `:root` colour override wins in **both** modes unless you also
provide dark overrides. Test text, controls and focus on every surface you change.

<a id="gc-096-030"></a>

## 030 · Material roles and Gramlot styling hooks

Block ID: **GC-096-030**.

A primary action uses `primary` for the fill and `on-primary` for its text
and standard icon. A secondary action uses `secondary-container` and
`on-secondary-container`. Keep each pair together when customizing a control.
For example, this fragment inside `Page.main` gives a familiar action a local
color treatment. Supply its CSS in the page companion.

```python
actions = root.div(class_="actions review-actions")
actions.button("Review", variant="primary")
```

```css
.review-actions {
  --gramlot-action: var(--md-sys-color-tertiary);
  --md-sys-color-on-primary: var(--md-sys-color-on-tertiary);
}
```

The primary button in this group now follows the palette's tertiary pair.
The fragment illustrates presentation only. Other groups keep the original
primary colors.

### From the catalog to CSS

Google Material 3 catalog 34.0.21 names references `md.ref`, shared roles
`md.sys` and component roles `md.comp`. Gramlot resolves references during
generation. The CSS spelling replaces dots with hyphens and adds `--`.
For example, `md.sys.color.primary` becomes `--md-sys-color-primary`.
Gramlot-specific extensions follow the same hierarchy under `gramlot`.
The public variables of Google's Material Web components are a separate
interface. A catalog entry alone does not establish a Gramlot styling hook.

| Family | Example | Where to use it |
| --- | --- | --- |
| System color | `--md-sys-color-on-surface` | Text on a surface |
| Type | `--md-sys-typescale-body-medium-size` | Body text and desktop fields |
| Shape | `--md-sys-shape-corner-extra-small` | A 4px corner in Base |
| Component | `--md-comp-search-bar-container-shape` | The search capsule |
| State | `--md-sys-state-hover-state-layer-opacity` | Hover color compositing |
| Gramlot extension | `--gramlot-sys-elevation-shadow-2` | A CSS shadow for elevation level 2 |
| Scoped hook | `--gramlot-field-radius` | Field corners in a particular form |

Base embeds Roboto and Roboto Mono as WOFF2 data with their OFL notices.
`--gramlot-font-ui` and `--gramlot-font-code` select the UI and code families.
The type scale covers display, headline, title, body and label. Base uses
desktop-specific metrics. The corner hooks `--gramlot-radius-sm`,
`--gramlot-radius` and `--gramlot-radius-lg` map to 4, 8 and 12px in Base.
Headings h1 through h3 use the three title sizes. Headings h4 through h6 use
the three label sizes. Each applies the emphasized weight and the tracking
of its role. Set these properties on the heading to adjust it locally.

Elevation levels 1 through 5 combine a 30% key shadow with a 15% ambient
shadow. Change the elevation on the root to scale both shadows together.
Stacking and popup positioning belong to the component. Motion timing and
easing use `--md-sys-motion-*` roles. Reduced motion turns off transitions.

Charts follow the theme for the plot surface, labels, axes and grid lines.
[Charts](480-charts.md) share nine Material HCT colors for new series and
categories. Existing measure colors stay in Data. Document editors can
also preserve the paper and ink colors of the content being edited.

### Color aliases in Base

The table gives the target of each existing hook. In the right column, supply
the prefix `--md-sys-color-`.

| Gramlot hook | Material role |
| --- | --- |
| `--gramlot-background` | `surface` |
| `--gramlot-surface`, `--gramlot-field-background` | `surface-container-lowest` |
| `--gramlot-surface-subtle` | `surface-container-low` |
| `--gramlot-ink`, `--gramlot-header-color`, `--gramlot-navigation-text` | `on-surface` |
| `--gramlot-text-secondary`, `--gramlot-label-color` | `on-surface-variant` |
| `--gramlot-navigation` | `surface-container` |
| `--gramlot-grid-header-background`, `--gramlot-header-background` | Filled mixes 10% and 12% of `primary` into `surface`, respectively. |
| `--gramlot-button-background`, `--gramlot-button-color` | The standard Filled button uses `primary-container` and `on-primary-container`, respectively. |
| `--gramlot-border`, `--gramlot-border-control` | `outline-variant`, `outline` respectively |
| `--gramlot-action`, `--gramlot-action-hover` | `primary`, `on-primary-container` respectively |
| `--gramlot-selected` | `secondary-container` |
| `--gramlot-error`, `--gramlot-error-background` | `error`, `error-container` respectively |

A CSS alias resolves where it is declared. Setting only `--md-sys-color-primary`
on a child leaves a `--gramlot-action` value already resolved at the root
unchanged. Set the hook consumed by the component in the intended scope, as in
the example above. A component's internal `--_*` variables remain private.

Use `--md-sys-color-on-error-container` for text on the error container.
Success and warning add four roles each under `--gramlot-sys-color-`.
For example, `success` pairs with `on-success` and `success-container` with
`on-success-container`. The `--gramlot-success` and `--gramlot-warning` hooks
read the respective solid colors. Their `-background` hooks read the containers.

Hover and press on a primary button apply separate state layers of 8% and 10%
over the fill. Check the resulting composite in both modes, including text
and icons. The focus outline is a [separate preference](#gc-096-070).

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
| `stack` | Vertical grid. An adjacent native label with a `for` attribute and its input, select or textarea use `--gramlot-label-gap`. Groups use `--gramlot-space-4`. | `root.div(class_="stack")` |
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
styles a selected table row. A live region with `role="status"` inherits its text color, so
progress messages stay neutral. Use `status--success` for success and
`status--warning` for a warning. A region with `role="alert"` uses the error color. `.hljs-*` classes style already-highlighted code spans; CSS does not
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

A shortcut value that starts with `--` is a CSS custom property. Gramlot writes it
as `var(...)`: `background_color="--gramlot-error"` gives
`background-color: var(--gramlot-error)`. The same rule applies to `icon_color` and
`icon_size`. Some properties take a CSS name that starts with `--`, not a variable.
Their values stay unchanged: `position_anchor`, `font_palette`, `transition`,
`transition_property`, `grid_area`, `grid_row`, `grid_row_start`, `grid_row_end`,
`grid_column`, `grid_column_start`, `grid_column_end` and `grid_template_areas`.
`style="…"` and `style_*` also stay unchanged.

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

Every `IndexPage` supplies Navigation, a project header and Settings. The host loads the page's base theme followed by `/themes/gramlot-index/theme.css`. Settings binds **Base style**, **Density**, **Palette** and **Mode** to `.appearance`, `.density`, `.palette` and `.theme`. A new project starts with Filled, density 0, Blue and System mode. On a phone the initial theme is Tonal and density stays at 0 when the short side of the screen (`screen.width` or `screen.height`, in CSS pixels) is below 600. The window size has no effect, so a narrow desktop window stays on Base. A project may initialize these four fields before mounting the index. The top-level index restores a valid saved selection for its URL path and origin. A change also updates other open browser tabs on that pathname. To share it across different index URLs on the same origin, give their page classes the same `theme_group` (JS `themeGroup`). System mode follows the device through CSS. [IndexPage setup](095-writing-pages.md#gc-095-110)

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
that component.

The theme owns reusable visual choices. Components own the inherited technical
CSS for positioning, layout and overflow. A derived component can specialize
these rules. Variant-specific technical CSS applies only to its active variant. Application themes also do not change the public manual's
Read the Docs theme.

<a id="gc-096-050"></a>

## 050 · Practical rules for a maintainable application

Block ID: **GC-096-050**.

1. **Start with semantic HTML and Base.** Add classes when the visual role needs
   a name. A short rule that changes layout is easier to maintain than a copied
   button or input stylesheet.
2. **Keep meaning in tokens.** Use `--gramlot-error` for errors and
   `--gramlot-text-secondary` for supporting text. Change foreground/background
   pairs together. Primary buttons pair `--gramlot-action` with
   `--md-sys-color-on-primary`.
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
   Try zoom, long labels, narrow screens and touch. Negative density steps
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
