/**
 * The `list` variant of the Grid. It maps the Grid tokens to the `--gramlot-grid-list-*` tokens of the theme.
 * Selection, hover, focus, validation and drag rules stay those of the Grid.
 */
export const gridListStyles = `
    .control-box {
        --gramlot-grid-row-height: var(--gramlot-grid-list-row-height, 2.75rem);
        --gramlot-grid-cell-padding: var(--gramlot-grid-list-cell-padding, .5rem .75rem);
        --gramlot-grid-row-border-color: var(--gramlot-grid-list-row-border-color, var(--gramlot-border, ButtonBorder));
        --gramlot-grid-row-alt-background: var(--gramlot-grid-background, var(--gramlot-surface, Canvas));
        --gramlot-grid-empty-background: var(--gramlot-grid-background, var(--gramlot-surface, Canvas));
        --gramlot-grid-header-background: var(--gramlot-grid-list-header-background, var(--gramlot-surface, Canvas));
        --gramlot-grid-header-color: var(--gramlot-grid-list-header-color, var(--gramlot-text-secondary, CanvasText));
        --gramlot-grid-header-weight: var(--gramlot-grid-list-header-weight, 500);
        --gramlot-grid-header-border-color: transparent;
        --gramlot-grid-header-highlight: transparent;
    }
    /* No border at all: a transparent one becomes visible in forced colors. */
    th, td, th[scope=colgroup] { border-inline: 0; }
    td { vertical-align: middle; }
`;
