import {sharedModules} from '@gramlot/gramlot';
const api = sharedModules["./components/uploads.js"] ?? await import("./implementation.js");
const read = name => api[name];
export const AttachmentManager = /* @__PURE__ */ read("AttachmentManager");
export const ImageUploader = /* @__PURE__ */ read("ImageUploader");
export const Uploader = /* @__PURE__ */ read("Uploader");
export default /* @__PURE__ */ read('default');
