/** Optional chat viewport; interactive contents are ordinary live Source children. */
import {defineCollection, defineComponent} from './registry.js';
import {Container} from './container.js';

export const ChatMessages = defineComponent({
    examples:[{
        title: "Show a short conversation",
        build(pane) {
            const conversation = pane.chatMessages({height:'180px'});
            conversation.article('Which book is next?',{data_role:'user'});
            conversation.article('The Dispossessed',{data_role:'assistant'});
        }
    }],
    name: 'chatMessages', tag: 'gramlot-chat-messages', base: Container, subTags: '*',
    implementation: Base => class extends Base {
        constructor() {
            super();
            const style = this.ownerDocument.createElement('style');
            style.textContent = `:host{height:100%;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable}
                .control-box{padding:var(--gramlot-chat-padding,20px max(20px,calc((100% - 880px)/2)))}
                ::slotted(article){box-sizing:border-box;margin:0 0 24px;padding:16px 20px;border-radius:var(--md-sys-shape-corner-large,16px);
                    line-height:1.6;overflow-wrap:anywhere;background:var(--gramlot-chat-assistant-background,
                    var(--md-sys-color-surface-container, Canvas))}
                ::slotted(article[data-role=user]){width:fit-content;max-width:85%;margin-left:auto;padding:12px 18px;
                    border-radius:var(--md-sys-shape-corner-large-increased,20px);background:var(--gramlot-chat-bubble,var(--md-sys-color-primary-container,Canvas));color:var(--md-sys-color-on-primary-container,CanvasText)}`;
            this.shadowRoot.append(style);
        }
        connectedCallback() {
            this.setAttribute('role','log');
            this.setAttribute('aria-label','Conversation messages');
            this.setAttribute('aria-live','polite');
            this.tabIndex=0;
        }
    }
});
export default defineCollection({name:'chat', components:[ChatMessages]});
