/** Grid geometry and token consumption. Themes own the palette and density.
 * A JS stylesheet module keeps the same source usable in Node and browser builds.
 */
export const gridStyles = `
/* The display viewports own row gestures. The editing layer is a sibling and keeps text selection. */
:where(.header-viewport,.body-viewport,.header-viewport *,.body-viewport *){-webkit-user-select:none;user-select:none}
.tree-cell{display:inline-flex;align-items:center;font:inherit;color:inherit;gap:.3em}
button.tree-cell{border:0;background:transparent;padding:0;cursor:pointer}
.tree-cell::before{content:"";width:.55em;flex:none}
button.tree-cell::before{width:.43em;height:.43em;border:solid currentColor;border-width:0 .12em .12em 0;transform:rotate(-45deg)}
button.tree-cell[aria-expanded=true]::before{transform:rotate(45deg)}
.row-delete{text-align:center}
:is(.row-delete button, .column-edit){display:inline-grid;place-items:center;padding:.15em .3em;border:0;border-radius:var(--gramlot-radius-sm,4px);background:transparent;color:inherit;cursor:pointer}
:is(.row-delete button, .column-edit):hover{background:color-mix(in srgb,currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity,.08)),transparent)}
:is(.row-delete button, .column-edit):focus-visible{outline:var(--gramlot-focus-thin-outline,none);outline-offset:var(--gramlot-focus-custom-offset,-1px)}
.sub-bag-summary{display:block;width:100%;text-align:start;font:inherit;color:inherit;background:transparent;border:0;padding:0;cursor:pointer;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sub-bag-summary:hover{text-decoration:underline}
.column-edit [iconslot], .row-delete img{width:1em;height:1em}
.column-filter{position:absolute;inset-inline-end:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:inherit;cursor:pointer;padding:2px;margin-inline-start:4px;vertical-align:middle;line-height:0}
th:has(.column-filter){padding-inline-end:28px}
.column-filter svg{width:13px;height:13px;fill:none;stroke:currentColor;stroke-width:1.5}
.column-filter.active{color:var(--gramlot-grid-header-color,var(--gramlot-action,Highlight))}
.column-filter.active svg{fill:currentColor}
.column-filtered{box-shadow:inset 0 -2px var(--gramlot-grid-header-color,var(--gramlot-action,Highlight))}
.column-filter:focus-visible{outline:var(--gramlot-focus-outline,none);outline-offset:var(--gramlot-focus-custom-offset,0px)}
.column-filter-panel{position:fixed;inset:auto;margin:0;padding:0;border:var(--gramlot-border-width,1px) solid var(--gramlot-border,GrayText);border-radius:var(--gramlot-sys-shape-corner-small,8px);background:var(--gramlot-surface,Canvas);color:var(--gramlot-ink,CanvasText);font:inherit;box-shadow:var(--gramlot-sys-elevation-shadow-2,none);width:310px;max-width:var(--gramlot-popup-available-width);max-height:var(--gramlot-popup-available-height);overflow:auto}
.column-filter-panel slot{display:contents}

.control-box{position:relative}
.cell-editor{
    position:absolute;z-index:4;height:min(var(--grid-editor-height),var(--grid-cell-max-height,var(--grid-editor-height)));
    background:var(--gramlot-grid-background,var(--gramlot-surface,Canvas));
    --gramlot-field-height:0px;
    --gramlot-field-block-size:min(var(--grid-editor-height),var(--grid-cell-max-height,var(--grid-editor-height)));
    --gramlot-field-padding:var(--gramlot-grid-cell-padding,.3rem .6rem);
    --gramlot-field-line-height:var(--gramlot-grid-line-height,1.35);
    --gramlot-field-radius:0px;
    --gramlot-field-focus-outline:var(--gramlot-focus-thin-outline,none);
    --gramlot-field-focus-offset:-1px;
    --gramlot-field-resize:none;
}
.cell-editor[hidden]{display:none}
.invalid-cell{background:var(--gramlot-error-background,var(--gramlot-color-error-bg,Canvas))!important;color:var(--gramlot-color-error-bg-ink,CanvasText)}
.draft-cell{box-shadow:inset 0 -2px var(--gramlot-warning,var(--gramlot-color-warning,Mark))}

    :host {
        min-block-size: 0;
        color: var(--gramlot-grid-color, var(--gramlot-ink, CanvasText));
        font-family: var(--gramlot-font-ui, inherit);
        font-size: var(--gramlot-grid-font-size, inherit);
        line-height: var(--gramlot-grid-line-height, 1.35);
    }
    .control-box {
        display: flex;
        flex-direction: column;
        block-size: 100%;
        min-block-size: 0;
        overflow: hidden;
        border: var(--gramlot-border-width,1px) solid var(--gramlot-grid-border-color, var(--gramlot-border, ButtonBorder));
        border-radius: var(--gramlot-grid-radius, var(--gramlot-radius-sm, 0));
        background: var(--gramlot-grid-background, var(--gramlot-surface, Canvas));
    }
    .header-frame {
        flex: none;
        min-inline-size: 0;
        padding-inline-end: var(--grid-scrollbar-width, 0px);
        background: var(--gramlot-grid-header-background, var(--gramlot-surface-subtle, ButtonFace));
        border-block-end: var(--gramlot-border-width,1px) solid var(--gramlot-grid-border-color, var(--gramlot-border, ButtonBorder));
    }
    .header-viewport, .footer-viewport { overflow: hidden; min-inline-size: 0; }
    .footer-frame {
        flex: none;
        min-inline-size: 0;
        padding-inline-end: var(--grid-scrollbar-width, 0px);
        background: var(--gramlot-grid-header-background, var(--gramlot-surface-subtle, ButtonFace));
        border-block-start: var(--gramlot-border-width,1px) solid var(--gramlot-grid-border-color, var(--gramlot-border, ButtonBorder));
        font-weight: var(--gramlot-grid-header-weight, var(--gramlot-sys-typescale-emphasized-label-medium-weight,600));
    }
    .footer-frame td[aria-invalid=true] { color: var(--gramlot-error,var(--gramlot-color-error,Mark)); }
    .body-frame {
        flex: 1 1 auto;
        min-block-size: 0;
        min-inline-size: 0;
        display: grid;
        grid-template: minmax(0, 1fr) / minmax(0, 1fr);
    }
    .loading-status {
        grid-area: 1 / 1;
        place-self: center;
        z-index: 3;
        padding: .5rem;
        border-radius: var(--gramlot-sys-shape-corner-full,50%);
        background: var(--gramlot-grid-background, var(--gramlot-surface, Canvas));
        color: var(--gramlot-text-secondary, GrayText);
        pointer-events: none;
        opacity: 0;
        animation: grid-loading-reveal 0s 200ms forwards;
    }
    .loading-status svg {
        display: block;
        inline-size: 1.5rem;
        block-size: 1.5rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
        animation: var(--gramlot-grid-loading-animation,grid-loading-spin .9s linear infinite);
    }
    @keyframes grid-loading-reveal { to { opacity: 1; } }
    @keyframes grid-loading-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) { .loading-status svg { animation: none; } }
    .body-viewport {
        grid-area: 1 / 1;
        min-block-size: 0;
        min-inline-size: 0;
        overflow: auto;
        background: var(--gramlot-grid-empty-background, var(--gramlot-surface-subtle, Canvas));
        overscroll-behavior: contain;
        overflow-anchor: none;
    }
    .row-space { pointer-events: none; inline-size: 1px; }
    .body-viewport:focus-visible {
        outline: var(--gramlot-focus-outline,none);
        outline-offset: var(--gramlot-focus-custom-offset,-2px);
    }
    table {
        border-spacing: 0;
        table-layout: fixed;
        inline-size: var(--grid-columns-width);
        font: inherit;
        color: inherit;
    }
    th, td {
        padding: var(--gramlot-grid-cell-padding, .3rem .6rem);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        vertical-align: middle;
        border-inline-end: var(--gramlot-border-width,1px) solid var(--gramlot-grid-column-border-color, var(--gramlot-border, ButtonBorder));
    }
    th {
        position: relative;
        block-size: var(--gramlot-grid-header-height, 2rem);
        color: var(--gramlot-grid-header-color, var(--gramlot-ink, ButtonText));
        background: var(--gramlot-grid-header-background, var(--gramlot-surface-subtle, ButtonFace));
        font-weight: var(--gramlot-grid-header-weight, var(--gramlot-sys-typescale-emphasized-label-medium-weight,600));
        text-align: start;
    }
    th[scope=col], th.row-heading {
        background-image: linear-gradient(to bottom, var(--gramlot-grid-header-highlight), transparent 65%);
        border-inline-end-color: var(--gramlot-grid-header-border-color, ButtonBorder);
        box-shadow: inset 0 1px var(--gramlot-grid-header-highlight), inset 0 -1px var(--gramlot-grid-header-border-color, ButtonBorder);
    }
    .group-spacer, th[scope=colgroup] {
        box-sizing: border-box;
        block-size: var(--gramlot-grid-group-height, 1.5rem);
        padding-block: 0;
    }
    .group-spacer { background: var(--gramlot-grid-header-background); border: 0; }
    th[scope=colgroup] {
        border-start-start-radius: var(--gramlot-radius-lg, 10px);
        border-start-end-radius: var(--gramlot-radius-lg, 10px);
        border-inline-start: 2px solid var(--gramlot-grid-header-background);
        background-clip: padding-box;
        background: var(--gramlot-grid-group-background, var(--gramlot-surface-subtle, ButtonFace));
        color: var(--gramlot-grid-group-color, var(--gramlot-ink, ButtonText));
        border-block-end: var(--gramlot-border-width,1px) solid var(--gramlot-grid-border-color, var(--gramlot-border, ButtonBorder));
    }
    td {
        vertical-align: top;
        block-size: var(--gramlot-grid-row-height, 2rem);
        border-block-end: var(--gramlot-border-width,1px) solid var(--gramlot-grid-row-border-color, var(--gramlot-border, ButtonBorder));
    }
    .cell-color-swatch { display:inline-block;vertical-align:middle;width:100%;max-width:48px;height:14px;
        border:var(--gramlot-border-width,1px) solid var(--gramlot-border-control,var(--gramlot-color-border,ButtonBorder));border-radius:var(--gramlot-radius-sm,var(--gramlot-sys-shape-corner-extra-small,4px)); }
    .cell-color-swatch[hidden] { display:none; }
    td[data-field] { padding: 0; }
    tbody td[data-field] {
        font-size:var(--grid-cell-font-size,inherit);
        font-weight:var(--grid-cell-font-weight,inherit);
        font-family:var(--grid-cell-font-family,inherit);
        font-style:var(--grid-cell-font-style,inherit);
        font-variant:var(--grid-cell-font-variant,inherit);
    }
    tbody tr:not([aria-selected=true]) td {
        color:var(--grid-cell-color, inherit);
        background-color:var(--grid-cell-background, transparent);
    }
    .cell-content {
        padding: var(--gramlot-grid-cell-padding, .3rem .6rem);
        overflow: hidden;
        text-overflow: ellipsis;
        max-height: var(--grid-cell-max-height, none);
    }
    td.check-cell { vertical-align: middle; }
    .check-cell > .cell-content {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        min-block-size: calc(var(--gramlot-grid-row-height, 2rem) - 1px);
        text-overflow: clip;
    }
    td[data-field="edit"]:has(.column-edit) { padding-inline: 0; }
    .column-check { accent-color:var(--gramlot-primary, Highlight); vertical-align:middle; cursor:pointer; }
    .column-check:disabled { cursor:default; opacity:.5; }
    .column-check, .grid-set-check { margin: 0; flex: none; }
    .cell-scroll { overflow: auto; overscroll-behavior: contain; }
    .cell-scroll:focus-visible { outline: var(--gramlot-focus-thin-outline,none); outline-offset: var(--gramlot-focus-custom-offset,-1px); }
    tbody tr {
        background-color: var(--grid-hierarchy-background, var(--gramlot-comp-data-table-row-item-unselected-container-color, var(--gramlot-grid-background, var(--gramlot-color-bg-container, Canvas))));
        color: var(--gramlot-comp-data-table-row-item-label-text-color, var(--gramlot-grid-color, var(--gramlot-color-text, CanvasText)));
    }
    tbody tr.alternate { background-color: var(--grid-hierarchy-background, var(--gramlot-grid-row-alt-background, var(--gramlot-surface-subtle, Canvas))); }
    tbody tr[aria-selected=true] {
        background-color: var(--gramlot-grid-selected-background, var(--gramlot-comp-data-table-row-item-selected-container-color, var(--gramlot-color-fill-secondary, Highlight)));
        color: var(--gramlot-comp-data-table-row-item-label-text-color, var(--gramlot-grid-color, var(--gramlot-color-text, HighlightText)));
    }
    :host(:focus-within) tbody tr[aria-selected=true] {
        outline: 2px solid var(--gramlot-color-primary, Highlight);
        outline-offset: -2px;
    }
    tbody tr:hover:not([aria-selected=true]) {
        background-image: linear-gradient(var(--gramlot-grid-row-hover-background, color-mix(in srgb, currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity, .08)), transparent)) 0 100%);
    }
    tbody tr[aria-selected=true]:hover {
        background-image: linear-gradient(color-mix(in srgb, currentColor calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity, .08)), transparent) 0 100%);
    }
    @media (forced-colors: active) {
        tbody tr[aria-selected=true] { forced-color-adjust: none; background: Highlight; color: HighlightText; }
        :host(:focus-within) tbody tr[aria-selected=true] { outline-color: HighlightText; }
        .invalid-cell { text-decoration: underline wavy; }
    }
    th[data-field] { padding-inline-end: 14px; cursor: grab; user-select: none; }
    th[data-field]:hover { background-color: color-mix(in srgb, var(--gramlot-grid-header-color) calc(100% * var(--gramlot-sys-state-hover-state-layer-opacity, .08)), var(--gramlot-grid-header-background)); }
    th:focus-visible, .column-resize:focus-visible { outline: var(--gramlot-focus-outline,none); outline-offset: var(--gramlot-focus-custom-offset,-2px); }
    .column-caption { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .grid-set-check-all { float: inline-start; margin: 0; margin-inline-end: .4em; block-size: 1lh; cursor: pointer; }
    .grid-set-check-all + .column-caption { display: flow-root; }
    th[data-sort-direction] .column-caption { padding-inline-end: 24px; }
    .sort-indicator { display: none; position: absolute; inset-inline-end: 14px; top: calc(50% - 7px); inline-size: 14px; block-size: 14px; fill: none; stroke: currentColor; stroke-width: 1.7; }
    th[data-sort-direction] .sort-indicator { display: inline-block; }
    th[data-sort-direction=descending] .sort-indicator { transform: rotate(180deg); }
    th[data-sort-priority]::after { content: attr(data-sort-priority); position: absolute; inset-inline-end: 7px; top: calc(50% - .8em); font-size: .7em; opacity: .8; }
    .column-resize { position: absolute; inset: 0 -4px 0 auto; inline-size: 9px; z-index: 1; cursor: col-resize; touch-action: none; }
    .column-resize::after { content: ''; position: absolute; inset: 20% 4px; background: transparent; }
    th:hover .column-resize::after, .column-resize:focus-visible::after { background: var(--gramlot-focus-ring, Highlight); }
    .resizing, .resizing * { cursor: col-resize; user-select: none; }
    th.column-dragging { opacity: .45; }
    th[data-drop=before] { box-shadow: inset 3px 0 var(--gramlot-focus-ring, Highlight); }
    th[data-drop=after] { box-shadow: inset -3px 0 var(--gramlot-focus-ring, Highlight); }
    th.row-heading {
        font-variant-numeric: tabular-nums;
        position: sticky;
        inset-inline-start: 0;
        z-index: 2;
        text-align: end;
        font-weight: 400;
        vertical-align: top;
        user-select: none;
        block-size: var(--gramlot-grid-row-height, 2rem);
    }
    thead th.row-heading { vertical-align: middle; font-weight: var(--gramlot-grid-header-weight, var(--gramlot-sys-typescale-emphasized-label-medium-weight,600)); }
    .row-number-measure {
        position: absolute;
        visibility: hidden;
        pointer-events: none;
        inline-size: max-content;
        padding-inline: inherit;
        border-inline-end: inherit;
        font-weight: 400;
    }
    .row-height-handle {
        position: absolute;
        inset: auto 0 0;
        block-size: 7px;
        cursor: row-resize;
        touch-action: none;
    }
    .row-height-handle:hover, .row-height-handle:focus-visible {
        background: color-mix(in srgb, var(--gramlot-focus-ring, Highlight) 35%, transparent);
    }
    .row-height-handle:focus-visible { outline: var(--gramlot-focus-outline,none); outline-offset: var(--gramlot-focus-custom-offset,-2px); }
    .resizing-row, .resizing-row * { cursor: row-resize; user-select: none; }
    tbody tr[draggable=true] { cursor: grab; }
    tbody tr.row-dragging { opacity: .45; }
    tbody tr[data-row-drop=before] > * { box-shadow: inset 0 2px var(--gramlot-focus-ring, Highlight); }
    tbody tr[data-row-drop=after] > * { box-shadow: inset 0 -2px var(--gramlot-focus-ring, Highlight); }
    .numeric { font-variant-numeric: tabular-nums; }
    tbody .filtered-numbering {
        background: var(--gramlot-grid-filtered-numbering-background, var(--gramlot-warning-background, Mark));
    }
    .empty { padding: 0; overflow: visible; color: var(--gramlot-text-secondary, GrayText); }
    .empty-text {
        position: sticky;
        inset-inline-start: 0;
        box-sizing: border-box;
        inline-size: var(--grid-viewport-width, 100%);
        padding: var(--gramlot-grid-cell-padding, .3rem .6rem);
        overflow: hidden;
        text-overflow: ellipsis;
        text-align: center;
    }
    /* autoHeight: the rows give the height. A max_height style or the enclosing pane caps it; then the body scrolls. */
    :host([data-auto-height]) { display: flex; flex-direction: column; block-size: auto !important; max-block-size: 100%; }
    :host([data-auto-height]) .control-box { flex: 0 1 auto; block-size: auto; box-sizing: border-box; }
    :host([data-auto-height]) .body-frame { flex: 0 1 auto; }
    :host([data-auto-height]) .body-viewport { min-block-size: var(--gramlot-grid-row-height, 2rem); }
`;
