import {Bag} from '@genrojs/bag';

export default {
    bagEditor: {doc: "Browse a Data Bag in a Tree and edit the selected node beneath it.", examples: [{
        title:'Browse and edit a notebook',
        build(pane) {
            pane.dataSetter({destination_path:'.record.title',value:'Notebook',language:'English'});
            pane.dataSetter({destination_path:'.record.stock.quantity',value:3,unit:'pieces'});
            pane.bagEditor({storepath:'.record',selectedPath:'^.selection',default_selectedPath:'title'});
        }
    }]},
    bagNodeEditor: {doc: "Edit the value and attributes of the selected Data Bag node.", examples: [{
        title:'Edit the selected record field',
        build(pane) {
            pane.dataSetter({destination_path:'.record.title',value:'Notebook',unit:'text'});
            pane.dataSetter({destination_path:'.record.quantity',value:3,unit:'pieces'});
            pane.tree({storepath:'.record',selectedPath:'^.selection',default_selectedPath:'title'});
            pane.bagNodeEditor({storepath:'.record',selectedPath:'^.selection'});
        }
    }]},
    cssVariableEditor: {doc: "Browse and edit theme CSS variables in a searchable hierarchical Grid. Omit variables to show all or supply a list of CSS property names.", examples: [{
        title:'Edit the border width',
        build(pane) { pane.cssVariableEditor({variables:['--gramlot-border-width'], height:'14rem'}); }
    }]},
    multiValueEditor: {doc: "Edit scalar values of a flat Bag or attributes of a Data node.", examples: [
        {
            title: 'Edit button attributes',
            build(pane) {
                pane.button('Add a book', {
                    title: '^.button?title', default_title: 'Add to the reading list',
                    disabled: '^.button?disabled', default_disabled: false
                });
                pane.multiValueEditor({storepath: '.button', rowMode: 'attributes'});
            }
        },
        {
            title: 'Edit counter values',
            build(pane) {
                pane.numberTextBox({lbl: 'Count', value: '^.counter.count', default: 12});
                pane.multiValueEditor({storepath: '.counter'});
            }
        }
    ]}
};
