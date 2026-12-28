/**
 * The named logic of core components. The Source calls a named method and
 * `LogicRegistry` registers the group at its first use. A page Logic does not
 * delegate these methods.
 */
import {FormStoreLogic} from './form-store.js';
import {IndexLogic} from './index-page-runtime.js';
import {chatComposerState} from './chat.js';
import {SearchLogic} from './search-field.js';
import {HostedToolbarLogic} from './hosted-toolbar.js';

/** The ChatPane composer methods; `this.page` is the Gramlot instance of the group. */
class ChatLogic {
    chatComposerState(node, params) { return chatComposerState(this.page, node, params); }
}

/** Stateless named logic shared by core pages and components. */
export const CORE_LOGIC_GROUPS = new Map([
    ['gramlot_form', {logicClass: FormStoreLogic, resource: 'gramlot:form'}],
    ['gramlot_index', {logicClass: IndexLogic, resource: 'gramlot:index'}],
    ['gramlot_search', {logicClass: SearchLogic, resource: 'gramlot:search'}],
    ['gramlot_chat', {logicClass: ChatLogic, resource: 'gramlot:chat'}],
    ['gramlot_hosted', {logicClass: HostedToolbarLogic, resource: 'gramlot:hosted'}],
]);
