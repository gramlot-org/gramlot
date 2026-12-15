# Chat

Document ID: **GC-450**.

<a id="gc-450-start"></a>
## Start here

`chatMessages` is the scrolling live-Source message viewport. Python and JavaScript offer `ChatPane` as a composition helper. It combines this viewport with frames, a composer, status and ordinary toolbar controls.

The environment Page base supplies the collections used below. [Configure them once](340-components-and-collections-guide.md#gc-340-050). [Setup examples are in the appendix](465-widget-examples.md#gc-465-setup-chat).

The environment needs both chat and layout. This body is the UI part; sending also requires the Page Logic delegates and PageStore below, plus a host with PageStore WebSocket enabled. For Uvicorn, pass `websocket=True` to `create_application(pages, websocket=True)`; the default HTTP-only setup is insufficient. Kajenn also supports its explicit WebSocket option. `ChatPane` accepts a required `datapath`, optional `chat_id="main"` (a literal identifier starting with a letter, then letters/digits/underscores), optional `models`, `history` and frame attributes. `models` maps each model value to its caption, for example `models={"haiku": "Haiku"}`. It adds a model selector beside the attachment button that writes `.model`. Each conversation uses its own Data scope. `.frame`, `.composer`, `.messages` and `.toolbar` expose existing Source containers for composition.

<a id="gc-450-history"></a>
Pass `history=True` (JavaScript `history: true`) to start in Chat with a Chat/History selector in the top region. This uses the standard inputs collection. Add application content to `chat.history` and persistent controls to `chat.topTools`. Both share the pane datapath. The selector and stack bind to `^.chatView` (`chat` or `history`). Switching keeps the conversation and unsent draft mounted. The application supplies the history and tool actions. By default both handles are None (JavaScript null) and the top region remains available to the page.

Companion page JavaScript:

[See the setup code in the appendix](465-widget-examples.md#gc-465-setup-chat).

A companion PageStore supplies processing; the default hook echoes the submitted message:

[See the setup code in the appendix](465-widget-examples.md#gc-465-setup-chat).

Override `async def process_message(self, text)` to return a string or Gramlot SourceBag, or None after writing `self.reply_node` through `await self.run_sync(...)` to show the reply in parts; plain Data Bags and HTML response formats are not accepted. Build a SourceBag with `self.source_builder()`: in a PageStore opened by GramlotServer it returns a new builder with the collections of the page already loaded, as for `@source` methods, so the store imports no collection. Distinct panes need distinct `datapath` and `chat_id`; declare allowed IDs in `ChatPageStore.chat_ids` (default `("main",)`). Application integrations replace the processing hook and own credentials, permissions and persistence. Logic only delegates behavior; conversation state remains in Data/Source. During `process_message`, `request_model` gives the selected model, or None without a selector. `self.request_identity` gives the identity of the user who wrote the message, as the adapter gives it for the WebSocket, and `self.application` gives the application of the page, for example to call its own routes as that user. In JavaScript they are `this.requestIdentity` and `this.application`. The component has no provider/temperature parameters. A file-only export cannot execute this Python PageStore.

On the JavaScript server, import `ChatPane` and `ChatPageStore` from `@gramlot/gramlot/page`. Compose the page with `new ChatPane(root, {datapath: "assistant"})` and export a `PageStore` subclass. Override `async processMessage(text, {chatId, attachments, feedback, model})` to return text or interactive Source, or nothing after writing `this.replyNode` through `await this.runSync(...)`. For a Source reply, create a builder with `this.sourceBuilder()`, populate `builder.root` and return `builder.source`. The hook must be async; `feedback` returns a promise. The attachments Bag contains page-owned references. Call `await this.attachmentContents(attachments)` when a provider needs the file contents as base64. Declare extra conversation IDs in static `chatIds`. The Advanced lesson **Echo and interactive replies** includes the complete native page and browser Logic.

[All collections](345-widget-reference.md) · [Shared labels and validation](105-components.md#gc-105-020) · [Bindings](097-data-binding.md)

## A live Source viewport and a conversation composition

`chatMessages` is the collection's browser widget: a scrolling container for live Source message children. It allows ordinary Source content and declares no component-specific value, provider or send parameters. Its log role and polite live announcement support conversation reading. Choose it alone when the surrounding application already owns the composition; choose the `ChatPane` helper in Python or JavaScript when you need the provided message area, composer, status and toolbar.

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-chat).

`ChatPane` requires `datapath`. It builds real Source controls and initializes conversation, draft, pending/error and attachment state in that Data scope. `.frame`, `.composer`, `.messages` and `.toolbar` expose those existing containers for composition. By default the frame has no top region until the page authors content in `.frame.top`; without a height, that region takes the height of its content. `chat_id` is a literal identifier starting with a letter and continuing with letters, digits or underscores. Separate panes need separate datapaths and IDs; the companion `ChatPageStore.chat_ids` must allow those IDs. The default allowed conversation is `main`.

### Review application history

To show analysis steps alongside a chat, replace the chat declaration in the setup example with these lines.

[Code for this composition is in the appendix](465-widget-examples.md#gc-465-setup-chat).

Chat opens first. Select History to see the steps in place of the messages and composer. The Hide details control remains in the top bar in both views. The application can bind its own history records and controls here. Switching back to Chat reveals the same messages and draft. The composer toolbar (`chat.toolbar`) belongs to Chat only.

### Model selector

Pass `models` to add a model selector to the composer toolbar, beside the attachment button. `models` maps each model value to its caption, in display order: `ChatPane(root, datapath="assistant", models={"haiku": "Haiku", "sonnet": "Sonnet"})`. In JavaScript, pass the same object: `new ChatPane(root, {datapath: "assistant", models: {haiku: "Haiku", sonnet: "Sonnet"}})`. The selector writes the chosen value to `.model` in the chat Data scope. The first model is the initial choice. The selector is disabled while a request is pending. `.modelSelector` exposes the select Source node; it is None (null in JavaScript) without `models`. Each request carries the chosen model to the server: read `self.request_model` in `process_message`, or `model` in the `processMessage` context. Without a selector the value is None (null).

### Sending requires Logic delegates, a PageStore and WebSocket

The Page Logic module delegates `chatRender`, `chatSend`, `chatDraftKey`, `chatCompleted`, `chatReset`, `chatResize`, `chatPickAttachments`, `chatRenderAttachments` and `chatRemoveAttachment` to the exported core functions. Controllers react to conversation changes, render Source children and update status; conversation state stays in Data/Source. This delegation is required wiring, not a second message store. The composer writes its draft through ordinary bindings and disables sending while pending, while picking attachments, before the conversation is ready, or when neither text nor attachments are available.

In the composer, Enter sends the message and Shift+Enter inserts a new line. `chatDraftKey` handles the composer's `keydown`: Enter without modifiers calls the page Logic `chatSend`, so the send button's conditions apply. When sending is not allowed (pending, picking attachments, conversation not ready, or no text and no attachments), Enter does nothing and inserts no new line. Enter that confirms an input-method (IME) composition never sends. The send button's tooltip names the Enter shortcut.

ChatPane uses `dataBinder`, which requires a PageStore WebSocket. Enable the host capability explicitly: for example, Uvicorn `create_application(pages, websocket=True)`. The default HTTP-only application cannot run this composition.

A Python PageStore subclassing `ChatPageStore` supplies processing. Its default `async def process_message(self, text)` echoes text; override it for application behavior. The method must be async. Return a string or Gramlot SourceBag, not HTML or a plain Data Bag, or return None after writing the reply.

When the request arrives, the store shows the user message and an empty assistant message at once. `self.reply_node` (JavaScript `this.replyNode`) is the node of that assistant message. To show a reply in parts while the model writes it, write the node through `run_sync`, the store's way to change Data from async code: `await self.run_sync(self.reply_node.set_value, reply)`. JavaScript writes the same line with `await this.runSync(() => this.replyNode.setValue(reply))`. `process_message` runs outside the store lock, so other operations of the page continue while the model writes. The requests of all the chats of a page run one at a time, in arrival order. When a request fails, the assistant message keeps the parts already written and the composer keeps the draft. Closing the page cancels the running request. Build a SourceBag with `self.source_builder()`: in a PageStore opened by GramlotServer it returns a new builder with the collections of the page already loaded, as for `@source` methods, so the store imports no collection. During processing, `request_attachments` exposes the active request's attachments, `request_model` the selected model, and `await self.feedback(text)` updates transient status. The status row shows `chats.<chat_id>.feedback` whenever it is not empty, also after the request completes. An application that answers later, for example from a thread, writes `chats.<chat_id>.feedback` in the PageStore Data and clears it when the answer is complete. Applications own provider integration, credentials, authorization and persistence. There are no provider or temperature widget parameters, and selecting the collection does not supply an AI service.

Use the complete [ChatPane, Logic and PageStore example](465-widget-examples.md#gc-465-setup-chat) when assembling the page. It needs the chat and layout collections and the normal supporting controls. A file-only export cannot execute this Python PageStore; a viewport appearing successfully does not establish that sending has a working backend.

## Choose a component

- [`chatMessages`](#gc-450-chatmessages): Scrollable live Source message viewport; ChatPane composes the conversation interface around it.


<a id="gc-450-005"></a>
<a id="gc-450-010"></a>
Types: T text, B Boolean, L integer, R real, X structured value; other codes are TYTX. Binding: read = Data to widget; write = widget to Data; twoWay = both. A dash means no declared default/binding. None is a declared value. Constraints include enum, qualification, target and annotations. Tables describe component contracts; ordinary Source/CSS attributes are shared.


## Shared parameter contracts

Each widget below links only the shared contracts it supports. A shared name can have different types, defaults or bindings; separate rows preserve those differences.


<a id="gc-450-435"></a>
## Conversations


<a id="gc-450-375"></a>
<a id="gc-450-chatmessages"></a>
### `chatMessages`

Scrollable live Source message viewport; ChatPane composes the conversation interface around it.

Collection: **chat**. Browser element: `gramlot-chat-messages`.

[ChatPane composition and server responsibilities](450-chat.md#gc-450-start).


[Implementation, test and teaching evidence](460-widget-coverage.md#gc-460-chatmessages).


**Data contract.** Displays its Source children. The separate ChatPane recipe creates and binds conversation, message and draft Data. Page Logic renders strings literally and gives Source messages independent scopes.


**Interaction and events.** The viewport is a focusable scroll region with polite log announcements. ChatPane Logic owns sending, request correlation, message rendering and scroll. The view follows a new message when it is near the bottom. A new message with role `user` is always shown, at every scroll position, so the reply that follows it is also shown. In the ChatPane composer, Enter sends when the send button is enabled and Shift+Enter inserts a new line. ChatPageStore's processing hook may return text or Gramlot Source.


**Composition.** Accepts ordinary Source children. Python ChatPane composes the viewport with frame regions, composer, toolbar, actions and controllers.


**Limits and lifecycle.** The viewport declares no send, provider or persistence parameters. The recipe needs the supporting collections, Page Logic and a working PageStore. Application code owns authorization and provider integration.

No additional component-specific parameters. Use the shared contracts above and ordinary Source/CSS attributes.


Child grammar: `*`; parent grammar: `None`. `*` permits arbitrary Source children; an empty expression permits none; `None` means no parent restriction declared.
