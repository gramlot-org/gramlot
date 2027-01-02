export default {
    codeMirror: {examples: [{
        title: "Edit a JSON document",
        build(pane) {
            pane.codeMirror({value:'^.text',default:'{"title":"Reading list"}',language:'json',height:'140px',lbl:'Document'});
        }
    }]},
    htmlEditorCanvas: {examples: [{
        title: "Edit a document",
        build(pane) {
            pane.htmlEditorCanvas({value:'^.text',default:'<h2>Reading list</h2><p>First edition</p>',height:'200px',lbl:'Document'});
        }
    }]},
    htmlPreview: {examples: [{
        title: "Preview edited text",
        build(pane) {
            pane.textBoxArea({value:'^.text',default:'<h2>Reading list</h2><p>First edition</p>',lbl:'Source',rows:3,live:true});
            pane.htmlPreview({value:'^.text',height:'140px'});
        }
    }]},
    markdownPreview: {examples: [{
        title: "Preview edited text",
        build(pane) {
            pane.textBoxArea({value:'^.text',default:'## Reading list\n\nFirst edition',lbl:'Source',rows:3,live:true});
            pane.markdownPreview({value:'^.text',height:'140px'});
        }
    }]},
    markdownEditorCanvas: {examples: [{
        title: "Edit a document",
        build(pane) {
            pane.markdownEditorCanvas({value:'^.text',default:'## Reading list\n\nFirst edition',height:'200px',lbl:'Document'});
        }
    }]},
    terminal: {doc: "An interactive terminal connected to the @terminal method `session` of the page store.", examples: [{
        title: "Connect to an echo service",
        build(pane) {
            pane.p('Requires a PageStore with a terminal method named echo, as in the Terminal sessions lesson.');
            pane.button('Connect to echo', {action:`const panel = this.parentNode;
                if (!panel.staticValue.getNode('screen')) {
                    this.builder.wrapSource(panel).terminal({node_label:'screen',session:'echo',height:'180px'});
                }`});
        }
    }]}
};
