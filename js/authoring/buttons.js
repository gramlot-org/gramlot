export default {
    button: {examples: [{
        title: "Count button presses",
        build(pane) {
            pane.numberTextBox({lbl:'Count',value:'^.count',default:0,readonly:true});
            pane.button('Add one',{action:"this.SET('.count', this.GET('.count') + 1)"});
        }
    }]},
    toggleButton: {examples: [{
        title: "Toggle a preference",
        build(pane) {
            pane.toggleButton('Pin item',{value:'^.pinned', default:false});
        }
    }]},
    menu: {examples: [{
        title: "Choose a view",
        build(pane) {
            const bar = pane.menu({presentation:'bar'});
            bar.menuline({caption:'List',action:"this.SET('.view','List')"});
            bar.menuline({caption:'Cards',action:"this.SET('.view','Cards')"});
            pane.p('^.view');
        }
    }]},
    menuline: {examples: [{
        title: "Run a named menu action",
        build(pane) {
            const bar = pane.menu({presentation:'bar'});
            bar.menuline({caption:'List',action:"this.SET('.view','List')"});
            bar.menuline({caption:'Cards',action:"this.SET('.view','Cards')"});
            pane.p('^.view');
        }
    }]},
    spacer: {examples: [{
        title: "Separate toolbar commands",
        build(pane) {
            const bar = pane.menu({presentation:'bar'});
            bar.menuline({caption:'List',action:"this.SET('.view','List')"});
            bar.spacer({flex:1});
            bar.menuline({caption:'Cards',action:"this.SET('.view','Cards')"});
            pane.p('^.view');
        }
    }]},
    dropDownButton: {examples: [{
        title: "Choose an action",
        build(pane) {
            const menu = pane.dropDownButton('Actions').menu();
            menu.menuline({caption:'Save draft',action:"this.SET('.status', 'Draft saved')"});
            pane.p('^.status');
        }
    }]},
    navigationList: {examples: [{
        title: "Launch a tool",
        build(pane) {
            pane.dataSetter({destination_path:'.tools.editor',value:null,title:'Page editor',
                description:'Change the layout and the text of a page',icon:'edit',icon_color:'#2f6fde'});
            pane.dataSetter({destination_path:'.tools.data',value:null,title:'Data browser',
                description:'Read the tables of the application',icon:'database',icon_color:'#1f8a5b'});
            pane.navigationList({storepath:'.tools',aria_label:'Tools',
                action:"this.SET('.opened', item.getAttr('title'))"});
            pane.p('^.opened');
        }
    },{
        title: "Choose a settings section",
        build(pane) {
            pane.dataSetter({destination_path:'.sections.account',value:null,title:'Account',icon:'user'});
            pane.dataSetter({destination_path:'.sections.language',value:null,title:'Language',
                description:'Text and formats',icon:'settings'});
            pane.navigationList({storepath:'.sections',selectedPath:'^.section',aria_label:'Settings'});
            pane.p('^.section');
        }
    }]}
};
