/** Edit a page's density on a signed scale. A double click restores the central step. */
export function densitySlider(pane, {label, fieldId, value='^.density'}) {
    const group = pane.div({lbl:label, class:'gramlot-density'});
    group.horizontalSlider({id:fieldId, lbl:label, box_l_display:'none', box_gap:0, width:'100%',
        value, min:-4, max:4, step:1, live:true, connect_ondblclick:'gramlot_index.indexResetDensity'});
    const scale = group.div({class:'gramlot-density-scale', aria_hidden:'true'});
    for (let step = -4; step <= 4; step++) {
        const caption = step < 0 ? `−${-step}` : step > 0 ? `+${step}` : '0';
        scale.span(caption, {data_step:step});
    }
    scale.dataController({func:'gramlot_index.indexDensityScale', density:value, _init:true});
}
