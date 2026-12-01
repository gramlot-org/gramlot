import type {Bag} from '@genrojs/bag';
import {PageStore} from './page-store.js';
import type {GramlotBuilder} from '../builder/gramlot-builder.js';

type Pane = GramlotBuilder['root'];
export class ChatPane {
    constructor(parent: Pane, options: {datapath: string; chat_id?: string; models?: Record<string, string> | null; [attribute: string]: unknown});
    frame: Pane;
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
    feedback: (text: string) => void;
    model: string | null;
}

export class ChatPageStore extends PageStore {
    static chatIds: string[];
    processMessage(text: string, context: ChatRequestContext): string | GramlotBuilder['source'] | Promise<string | GramlotBuilder['source']>;
    resetConversation(chatId: string): void;
    conversationMessages(chatId: string): Bag;
    conversationAuthors(): [string, string];
    attachmentContents(refs: Bag): Promise<Bag>;
    imageUrl(base64Png: string): Promise<string>;
}
