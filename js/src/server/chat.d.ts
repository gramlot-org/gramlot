import type {Bag, BagNode} from '@genrojs/bag';
import {PageStore} from './page-store.js';
import type {GramlotBuilder} from '../builder/gramlot-builder.js';

type Pane = GramlotBuilder['root'];
export class ChatPane {
    constructor(parent: Pane, options: {datapath: string; chat_id?: string; history?: boolean; models?: Record<string, string> | null; [attribute: string]: unknown});
    frame: Pane;
    history: Pane | null;
    topTools: Pane | null;
    composer: Pane;
    messages: Pane;
    editor: Pane;
    toolbar: Pane;
    sendButton: Pane;
    attachmentButton: Pane;
    modelSelector: Pane | null;
}

export interface ChatRequestContext {
    chatId: string;
    attachments: Bag;
    feedback: (text: string) => Promise<void>;
    model: string | null;
}

export class ChatPageStore extends PageStore {
    static chatIds: string[];
    /** Async: return text or Gramlot Source, or nothing after writing replyNode through runSync. */
    processMessage(text: string, context: ChatRequestContext): Promise<string | GramlotBuilder['source'] | void>;
    /** The node of the assistant message of the active request. */
    readonly replyNode: BagNode;
    resetConversation(chatId: string): void;
    conversationMessages(chatId: string): Bag;
    conversationAuthors(): [string, string];
    attachmentContents(refs: Bag): Promise<Bag>;
    imageUrl(base64Png: string): Promise<string>;
}
