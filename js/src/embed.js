/** Browser entry for one static document. Also supplies the optional Inspector's runtime imports. */
export * from './index.js';
import {installEmbedded} from './embedded.js';

const script = [...document.querySelectorAll('script[type="module"][src]')].find(item => item.src === import.meta.url);
const app = installEmbedded(document, script.getAttribute('collections'));
export function openInspector() { return app.dev.openInspector(); }
