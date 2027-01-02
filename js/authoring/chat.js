export default {
    chatMessages: {examples: [{
        title: "Show a short conversation",
        build(pane) {
            const conversation = pane.chatMessages({height:'180px'});
            conversation.article('Which book is next?',{data_role:'user'});
            conversation.article('The Dispossessed',{data_role:'assistant'});
        }
    }]}
};
