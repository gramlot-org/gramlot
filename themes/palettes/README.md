# Independent color palettes

Settings offers Blue (the `default` key in Base), Indigo, Purple, Green, Teal,
Orange, Red and Neutral. The last seven options each have a lowercase CSS
filename. For example, load `/themes/palettes/teal.css` after the theme to
choose Teal on a standalone page. All palettes support system, light and dark
modes. Switching palettes leaves density, typography and shape unchanged.

The runtime build uses @ant-design/colors through js/scripts/ant-theme.mjs.
Each seed produces ten steps per mode. Success, warning and error have
independent seeds.
