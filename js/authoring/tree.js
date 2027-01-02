export default {
    rowActions: {examples: [{
        title: "Run an action on a topic",
        build(pane) {
            pane.dataSetter({destination_path:'.topics.Science.Astronomy',value:'Stars and galaxies'});
            pane.dataSetter({destination_path:'.topics.History',value:'Archives'});
            const tree = pane.tree({storepath:'.topics',selectedPath:'^.selected',height:'12rem'});
            tree.rowActions({position:'end'}).button({icon:'confirm',aria_label:'Mark for review',action:"this.SET('.status', 'Marked for review')"});
            pane.p('^.selected');
            pane.p('^.status');
        }
    }]},
    tree: {examples: [{
        title: "Select a topic",
        build(pane) {
            pane.dataSetter({destination_path:'.topics.Science.Astronomy',value:'Stars and galaxies'});
            pane.dataSetter({destination_path:'.topics.History',value:'Archives'});
            pane.tree({storepath:'.topics',selectedPath:'^.selected',height:'12rem'});
            pane.p('^.selected');
        }
    }]}
};
