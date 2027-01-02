import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/charts.js"] ?? await import("./implementation.js");
const read = name => api[name];
export default /* @__PURE__ */ read('default');
