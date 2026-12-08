/** Source presentation shared by the generated property rows and the insert controls. */
const line = {
    display:'grid', grid_template_columns:'minmax(0, 1fr) minmax(0, 1.65fr) auto',
    align_items:'center', gap:'0.5rem', min_width:0
};
const field = {min_width:0, width:'100%', box_sizing:'border-box'};
const action = {min_width:'2rem', min_height:'2rem'};

export const propertyStyles = {
    rows:{display:'grid', gap:'0.375rem', min_width:0},
    row:line,
    name:{overflow_wrap:'anywhere', font_weight:500},
    control:field,
    remove:action,
    add:{...line, grid_template_columns:'minmax(0, 1.5fr) minmax(0, 1fr) auto',
        margin_top:'0.625rem', padding_top:'0.625rem', border_top:'var(--gramlot-border-width,1px) solid var(--gramlot-border, ButtonBorder)'},
    newName:field,
    newType:field,
    insert:action
};
