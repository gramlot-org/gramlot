import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/drawing.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const DrawingPane = /* @__PURE__ */ read("DrawingPane");
export default /* @__PURE__ */ read('default');
