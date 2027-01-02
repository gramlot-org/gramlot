import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/catalog.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const GramlotCatalog = /* @__PURE__ */ read("GramlotCatalog");
export default /* @__PURE__ */ read('default');
