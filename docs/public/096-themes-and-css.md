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

**Ant Design colors in Gramlot.** Base supplies the shared color roles,
embedded Roboto fonts and control styles. Gramlot renders its own widgets.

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
the stylesheets loaded after the theme: palette overlays and application
CSS. A page that still lists Base in `Page.css` loads it once. There is no
`root.css()` API. `css_requires` names CSS files beside the class that declares them
([Classes and server adapters](090-classes-and-hosts.md#gc-090-030)); `Page.css` holds stylesheet URLs.

The core ships Base. Applications choose their style in [Settings](#gc-096-060).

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

Base supplies the complete stylesheet. Choose a theme in **Settings → Appearance → Style**.
The two-axis Density slider adjusts horizontal and vertical spacing.
A standalone page can load a palette after Base with `Page.css`.

For several pages, keep shared overrides in one application stylesheet and the
URL list on a shared Python Page base. Here is a complete page module illustrating
inheritance; move the base class into your application's importable Python
package when sharing it across modules:

```python
from gramlot import Page as BasePage


class ApplicationPage(BasePage):
    css = (
        "/themes/palettes/teal.css",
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

The loading sequence is **Base → optional palette → shared application CSS →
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

The server supplies Base. A standalone page can add a palette and a density
stylesheet independently. Use `css = ("/themes/palettes/teal.css",)` in Python
or `static css = ['/themes/palettes/teal.css']` in JavaScript.
The standalone density files `/themes/densities/compact.css` and
`/themes/densities/wide.css` also set typography.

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
even on a light system. The CSS is unlayered, so it overrides Base and the palette.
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

## 030 · Ant roles and Gramlot styling hooks

Block ID: **GC-096-030**.

A primary action uses `primary` for the fill and `primary-ink` for its text
and standard icon. A secondary action uses `secondary-bg` and
`secondary-bg-ink`. Keep each pair together when customizing a control.
For example, this fragment inside `Page.main` gives a familiar action a local
color treatment. Supply its CSS in the page companion.

```python
actions = root.div(class_="actions review-actions")
actions.button("Review", variant="primary")
```

```css
.review-actions {
  --gramlot-comp-button-filled-container-color: var(--gramlot-color-tertiary);
  --gramlot-comp-button-filled-label-text-color: var(--gramlot-color-tertiary-ink);
}
```

The primary button in this group now follows the palette's tertiary pair.
The fragment illustrates presentation only. Other groups keep the original
primary colors.

### From the catalog to CSS

Gramlot uses Ant semantic color names. Convert camel case to kebab case
and prefix it with `--gramlot-`. For example, `colorPrimaryHover` becomes
`--gramlot-color-primary-hover`. Gramlot supplies component and layout hooks.

| Family | Example | Where to use it |
| --- | --- | --- |
| System color | `--gramlot-color-text` | Text on a surface |
| Type | `--gramlot-sys-typescale-body-medium-size` | Body text and desktop fields |
| Shape | `--gramlot-sys-shape-corner-extra-small` | A 4px corner in Base |
| Component | `--gramlot-comp-search-bar-container-shape` | The search capsule |
| State | `--gramlot-sys-state-hover-state-layer-opacity` | Hover color compositing |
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
easing use `--gramlot-sys-motion-*` roles. Reduced motion turns off transitions.

Charts follow the theme for the plot surface, labels, axes and grid lines.
[Charts](480-charts.md) share nine Ant preset colors for new series and
categories. Existing measure colors stay in Data. Document editors can
also preserve the paper and ink colors of the content being edited.

### Color aliases in Base

The table gives the target of each existing hook. In the right column, supply
the prefix `--gramlot-color-`.

| Gramlot hook | Ant role |
| --- | --- |
| `--gramlot-background` | `bg-container` |
| `--gramlot-surface`, `--gramlot-field-background` | `bg-base` |
| `--gramlot-surface-subtle` | `bg-layout` |
| `--gramlot-ink`, `--gramlot-header-color`, `--gramlot-navigation-text` | `text` |
| `--gramlot-text-secondary`, `--gramlot-label-color` | `text-secondary` |
| `--gramlot-navigation` | `bg-container` |
| `--gramlot-grid-header-background`, `--gramlot-header-background` | `bg-container` |
| `--gramlot-grid-group-background` | `bg-elevated` |
| `--gramlot-grid-row-alt-background` | `bg-layout` |
| `--gramlot-button-background`, `--gramlot-button-color` | `primary-bg`, `primary-bg-ink` respectively |
| `--gramlot-border`, `--gramlot-border-control` | `border-secondary`, `text-tertiary` respectively |
| `--gramlot-action`, `--gramlot-action-hover` | `primary`, `primary-bg-ink` respectively |
| `--gramlot-selected` | `secondary-bg` |
| `--gramlot-error`, `--gramlot-error-background` | `error`, `error-bg` respectively |

A CSS alias resolves where it is declared. Setting only `--gramlot-color-primary`
on a child leaves a `--gramlot-action` value already resolved at the root
unchanged. Set the hook consumed by the component in the intended scope, as in
the example above. A component's internal `--_*` variables remain private.

Use `--gramlot-color-error-bg-ink` for text on the error container.
Pair `success` with `success-ink` and `success-bg` with `success-bg-ink`.
Apply the same pattern to warning. The `--gramlot-success` and `--gramlot-warning` hooks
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
`--gramlot-button-border`. Base uses a distinct fill. Keep the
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

Every `IndexPage` supplies Navigation, a project header and Settings. The host loads the page's base theme followed by `/themes/gramlot-index/theme.css`. The default theme is Standard, or Soft on screens whose shorter side is below 600 CSS pixels. The top-level index restores a valid saved selection for its URL path and origin. A change also updates other open browser tabs on that pathname. To share it across different index URLs on the same origin, give their page classes the same `theme_group` (JS `themeGroup`). System mode follows the device through CSS. [IndexPage setup](095-writing-pages.md#gc-095-110)

Each iframe loads its own page CSS. The Gramlot runtime applies the index choice in Source-owned same-origin iframe pages, including ordinary pages with no companion Logic. Open tabs keep their document, Data, text selection and focus. Newly loaded tabs receive the current choice. An embedded IndexPage adopts its parent's choice on opening. Changing one of its settings updates the parent and its other tabs. The top-level index remembers that change. For a file export the receiver checks the actual parent or owned child window and the file origin. External websites and sandboxed opaque previews keep their own presentation.

A tab that explicitly loads a density stylesheet or a Gramlot palette also takes the index choice, including a return to Base. The runtime temporarily disables the corresponding linked stylesheets under the host’s canonical theme directory (`/themes/`, after any mount prefix). Application stylesheets, inline CSS and links to other origins remain in place. When the Gramlot instance is disposed, the original linked profiles regain their previous state. Standalone pages keep their own declared theme.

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
   `--gramlot-color-primary-ink`.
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

Use **Settings → Appearance → Theme → Focus ring** to make keyboard navigation easier to follow.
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
list. Without `variant` the Grid stays a dense table.
The list has higher rows, one horizontal separator, no vertical rules and a
quiet header. Selection, hover and focus keep the rules of the Grid.
Page and column styles need no change.

Bind `variant` to change the presentation at runtime. Null selects the dense table.
The Grid keeps its element, scroll position and selection.

The list reads these theme variables. They follow density, touch, palette and
the light or dark scheme.

| Variable | Effect |
| --- | --- |
| `--gramlot-grid-list-row-height` | Minimum row height. |
| `--gramlot-grid-list-cell-padding` | Space inside each cell. |
| `--gramlot-grid-list-row-border-color` | Horizontal separator. |
| `--gramlot-grid-list-header-background` | Header background. |
| `--gramlot-grid-list-header-color` | Header text. |
| `--gramlot-grid-list-header-weight` | Header weight. |

This page switches both presentations over the same Bag. It also uses
[cell templates](445-grid.md#gc-445-cell-template), which are a separate choice.

```{literalinclude} examples/grid/list_templates.py
:language: python
```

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
