import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/chat.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const ChatMessages = /* @__PURE__ */ read("ChatMessages");
export default /* @__PURE__ */ read('default');
