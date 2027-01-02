export default {
    barCode: {examples: [{
        title: 'Edit a Code 128 identifier',
        build(pane) {
            pane.textbox({value: '^.sku', default: '00123ABC', lbl: 'Product code', live: true});
            pane.barCode({value: '^.sku'});
        }
    }]}
};
