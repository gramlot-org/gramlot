export default {
    typstPreview: {examples: [{
        title: "Typeset a heading",
        build(pane) {
            pane.textBoxArea({value:'^.document',default:'= Reading list\nFirst edition',lbl:'Typst source',rows:3});
            pane.typstPreview({value:'^.document',height:'260px'});
        }
    }]}
};
