import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/grid.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const Grid = /* @__PURE__ */ read("Grid");
export default /* @__PURE__ */ read('default');
