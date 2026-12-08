# Independent color palettes

Settings offers Blue (the `default` key in Base), Indigo, Purple, Green, Teal,
Orange, Red and Neutral. The last seven options each have a lowercase CSS
filename. For example, load `/themes/palettes/teal.css` after the theme to
choose Teal on a standalone page. All palettes support system, light and dark
modes. Switching palettes leaves density, typography and shape unchanged.

The runtime build generates the colors with Material Color Utilities from
`js/scripts/material-colors.mjs`. Chromatic choices use Vibrant. Neutral uses
Monochrome with enhanced contrast for legible pressed states. Each palette
retains separate status roles for success and warning.

The older files `compact.css`, `mimi.css` and `joanna.css` remain available
to standalone pages outside the Settings list.
