export default {
    groupletCard: {examples: [{
        title: "Collapse a detail card",
        build(pane) {
            const card = pane.groupletCard({title:'Reading list',collapsible:true});
            card.textbox({lbl:'Title',value:'^.title',default:'First edition'});
        }
    }]},
    grouplet: {examples: [{
        title: "Compose a local detail block",
        build(pane) {
            const detail = pane.grouplet({datapath:'.detail'});
            detail.textbox({lbl:'Title',value:'^.title',default:'First edition'});
        }
    }]}
};
