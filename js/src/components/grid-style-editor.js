const labels={width:'Width',border:'Border',color:'Text',background:'Background',
    font_size:'Size',font_style:'Style',font_variant:'Variant',font_family:'Family',font_weight:'Weight'};
const values={font_style:'normal,italic,oblique',font_weight:'normal,bold,bolder,lighter,400,500,600,700',
    font_variant:'normal,small-caps'};

export function styleCell(struct,field,name,width,keys) {
    const pane=struct.subBagCell({field,name,width});
    for (const key of keys) {
        const value='^.'+key, lbl=labels[key];
        if (key==='color' || key==='background') {
            const line=pane.div({display:'flex',gap:'4px',align_items:'end'});
            line.textbox({value,lbl,placeholder:'rgb / rgba',width:'100%'});
            line.colorpicker({value,aria_label:lbl+' picker'});
        } else if (values[key]) pane.filteringSelect({value,lbl,values:values[key],width:'100%'});
        else pane.textbox({value,lbl,width:'100%'});
    }
}
