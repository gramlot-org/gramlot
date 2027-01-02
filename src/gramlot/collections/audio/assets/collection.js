import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/audio.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const AudioAnalyser = /* @__PURE__ */ read("AudioAnalyser");
export default /* @__PURE__ */ read('default');
