import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/systools.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const BagEditor = /* @__PURE__ */ read("BagEditor");
export const BagNodeEditor = /* @__PURE__ */ read("BagNodeEditor");
export const CssVariableEditor = /* @__PURE__ */ read("CssVariableEditor");
export const MultiValueEditor = /* @__PURE__ */ read("MultiValueEditor");
export default /* @__PURE__ */ read('default');
