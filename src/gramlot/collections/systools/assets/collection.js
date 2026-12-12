import {sharedModules} from '@gramlot/gramlot';
const read = name => sharedModules["./components/systools.js"][name];
export const BagEditor = /* @__PURE__ */ read("BagEditor");
export const BagNodeEditor = /* @__PURE__ */ read("BagNodeEditor");
export const CssVariableEditor = /* @__PURE__ */ read("CssVariableEditor");
export const MultiValueEditor = /* @__PURE__ */ read("MultiValueEditor");
export default /* @__PURE__ */ read('default');
