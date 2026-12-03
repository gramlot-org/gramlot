/**
 * The named logic of core components. The Source of a core component calls `gramlot_index.<method>` or
 * `gramlot_chat.<method>`, and `LogicRegistry` registers the group at its first use. A page Logic does not
 * delegate these methods.
 */
import {IndexLogic} from './index-page-runtime.js';
import {chatComposerState} from './chat.js';

/** The ChatPane composer methods; `this.page` is the Gramlot instance of the group. */
class ChatLogic {
    chatComposerState(node, params) { return chatComposerState(this.page, node, params); }
}

/** The core logic groups: the IndexPage tools and navigation drawer, and the ChatPane composer. */
export const CORE_LOGIC_GROUPS = new Map([
    ['gramlot_index', {logicClass: IndexLogic, resource: 'gramlot:index'}],
    ['gramlot_chat', {logicClass: ChatLogic, resource: 'gramlot:chat'}],
]);
