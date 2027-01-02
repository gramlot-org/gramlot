import {Bag} from '@genrojs/bag';

export default {
    contentPane: {examples: [{
        title: "Divide a workspace into regions",
        build(pane) {
            const layout = pane.borderContainer({height:'10rem'});
            layout.contentPane({region:'left', width:'30%',splitter:true}).div('Topics');
            layout.contentPane({region:'center'}).div('Selected topic');
        }
    }]},
    borderContainer: {examples: [{
        title: "Divide a workspace into regions",
        build(pane) {
            const layout = pane.borderContainer({height:'10rem'});
            layout.contentPane({region:'left', width:'30%',splitter:true}).div('Topics');
            layout.contentPane({region:'center'}).div('Selected topic');
        }
    }]},
    framePane: {examples: [{
        title: "Arrange a heading and body",
        build(pane) {
            const frame = pane.framePane({height:'9rem'});
            frame.top.div('Reading list');
            frame.center.div('The Left Hand of Darkness');
        }
    }]},
    formTrayPane: {examples: [{
        title: "Arrange a card on the tray",
        build(pane) {
            pane.dataSetter({destination_path:'.layout',value:new Bag()});
            const tray = pane.formTrayPane({storepath:'.layout',height:'180px'});
            tray.textbox({node_label:'topic',lbl:'Topic',value:'^.topic',default:'Research'});
        }
    }]},
    formlet: {examples: [{
        title: "Lay out a two-field form",
        build(pane) {
            const form = pane.formlet({columns:2});
            form.textbox({lbl:'Title',value:'^.title'});
            form.numberTextBox({lbl:'Copies',value:'^.copies',default:1});
        }
    }]},
    groupBox: {examples: [{
        title: "Group a contact field",
        build(pane) {
            const contact = pane.groupBox({lbl:'Contact',datapath:'.contact'});
            contact.textbox({lbl:'Email',value:'^.email'});
        }
    }]},
    stackContainer: {examples: [{
        title: "Switch between two pages",
        build(pane) {
            pane.filteringSelect({value:'^.page',default:'notes',values:'notes:Notes,preview:Preview',lbl:'Page'});
            const pages = pane.stackContainer({selectedPage:'^.page',default_selectedPage:'notes',height:'10rem'});
            pages.contentPane({pageName:'notes',title:'Notes'}).textBoxArea({value:'^.notes', default:'Review chapter one', lbl:'Notes'});
            pages.contentPane({pageName:'preview',title:'Preview'}).p('^.notes');
        }
    }]},
    tabContainer: {examples: [{
        title: "Switch between two pages",
        build(pane) {
            const pages = pane.tabContainer({selectedPage:'^.page',default_selectedPage:'notes',height:'10rem'});
            pages.contentPane({pageName:'notes',title:'Notes'}).textBoxArea({value:'^.notes', default:'Review chapter one', lbl:'Notes'});
            pages.contentPane({pageName:'preview',title:'Preview'}).p('^.notes');
        }
    }]},
    stackButtons: {examples: [{
        title:'Switch pages from outside a Stack',
        build(pane) {
            const pages = pane.stackContainer({height:'8rem'});
            pages.contentPane({title:'Summary',pageName:'summary'}).p('Summary');
            pages.contentPane({title:'Notes',pageName:'notes'}).p('Notes');
            pane.stackButtons({stack:pages});
        }
    }]},
    transformPane: {examples: [{
        title: "Rotate a label",
        build(pane) {
            pane.horizontalSlider({value:'^.angle', default:0, min:-45, max:45, lbl:'Angle'});
            pane.transformPane({rotate:'^.angle',height:'6rem'}).div('Rotate me');
        }
    }]},
    trayPane: {examples: [{
        title: "Arrange a card on the tray",
        build(pane) {
            pane.dataSetter({destination_path:'.layout',value:new Bag()});
            const tray = pane.trayPane({storepath:'.layout',height:'180px'});
            tray.div('Research',{node_label:'topic',lbl:'Topic'});
        }
    }]},
    welcomePane: {doc: "Place an introduction and an action pane in two contentPane children. The panes stack in source order at narrow widths.", examples: [{
        title: 'Resume a project from Home',
        build(pane) {
            const welcome = pane.welcomePane({datapath:'home', aria_label:'Home'});
            welcome.dataSetter({destination_path:'.recent.notes', value:null, title:'Notes', icon:'folder'});
            const lead = welcome.contentPane();
            lead.h1('Workspace');
            lead.p('Continue editing a project.');
            lead.p('^.active');
            const work = welcome.contentPane();
            work.h2('Recent projects');
            work.navigationList({storepath:'.recent', selectedPath:'^.active', aria_label:'Recent projects'});
        }
    }]},
    dialog: {examples: [{
        title: "Open a modal dialog",
        build(pane) {
            pane.button('Open note',{action:"this.SET('.open',true)"});
            const note = pane.dialog({open:'^.open',title:'Note',width:'260px',height:'140px'});
            note.frame.center.textBoxArea({value:'^.note',lbl:'Note',rows:2});
        }
    }]},
    floatingPane: {examples: [{
        title: "Open a floating note",
        build(pane) {
            pane.button('Open note',{action:"this.SET('.open',true)"});
            const note = pane.floatingPane({open:'^.open',title:'Note',width:'260px',height:'140px'});
            note.frame.center.textBoxArea({value:'^.note',lbl:'Note',rows:2});
        }
    }]}
};
