const labels={width:'Width',border:'Border',color:'Text',background:'Background',
    font_size:'Size',font_style:'Style',font_variant:'Variant',font_family:'Family',font_weight:'Weight'};
const values={
    font_style:{normal:'Normal',italic:'Italic',oblique:'Oblique'},
    font_weight:{normal:'Normal',bold:'Bold',bolder:'Bolder',lighter:'Lighter'},
    font_variant:{normal:'Normal','small-caps':'Small caps'}
};

export function styleCell(struct,field,name,width,keys,tr) {
    const pane=struct.subBagCell({field,name,width});
    for (const key of keys) {
        const value='^.'+key, lbl=tr(labels[key]);
        if (key==='color' || key==='background') {
            const line=pane.div({display:'flex',gap:'4px',align_items:'end'});
            line.textbox({value,lbl,placeholder:'rgb / rgba',width:'100%'});
            line.colorpicker({value,aria_label:tr('{label} picker',{label:lbl})});
        } else if (values[key]) {
            const options=Object.entries(values[key]).map(([code, caption]) => code+':'+tr(caption));
            if (key==='font_weight') options.push('400','500','600','700');
            pane.filteringSelect({value,lbl,values:options.join(','),width:'100%'});
        } else pane.textbox({value,lbl,width:'100%'});
    }
}
