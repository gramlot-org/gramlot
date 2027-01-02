export default {
    searchBox: {examples: [{
        title: "Filter inventory rows",
        build(pane) {
            for (const [key,title,count] of [['a','Postcards',12],['b','Letters',7]]) {
                pane.dataSetter({destination_path:'.rows.'+key+'.title',value:title});
                pane.dataSetter({destination_path:'.rows.'+key+'.count',value:count});
            }
            const frame = pane.frameGrid({storepath:'.rows',rowMode:'values',height:'180px'});
            frame.toolbar.menuline({group:true}).searchBox({searchOn:'Item:title'});
            frame.grid.struct().column({field:'title',name:'Item'});
        }
    }]},
    grid: {examples: [{
        title: "Browse a small inventory",
        build(pane) {
            for (const [key,title,count] of [['a','Postcards',12],['b','Letters',7]]) {
                pane.dataSetter({destination_path:'.rows.'+key+'.title',value:title});
                pane.dataSetter({destination_path:'.rows.'+key+'.count',value:count});
            }
            const columns = pane.grid({storepath:'.rows',rowMode:'values',height:'150px'}).struct();
            columns.column({field:'title',name:'Item'});
            columns.column({field:'count',name:'Count',dtype:'L'});
        }
    }]},
    windowSelection: {examples: [{
        title:'Prepare a virtual window for a selection',
        build(pane) {
            pane.windowSelection({ready:false, limit:'500000', viewport:'^.viewport',
                inbox:'^.inbox', result:'^.result', status:'^.status'});
            pane.p('Waiting for the server selection.');
        }
    }]}
};
