import {navigationText} from './navigation-messages.js';
import {projectParameters} from './parameters.js';

/** A read-only image. Invalidate the previous symbol before waiting for its encoder. */
export function CodeImage(HTMLElement) {
    return class extends HTMLElement {
        #revision = 0;
        #status;
        constructor() {
            super();
            const root = this.attachShadow({mode: 'open'});
            const style = this.ownerDocument.createElement('style');
            style.textContent = ':host{display:inline-block;max-width:100%}canvas{display:block;max-width:100%;height:auto;image-rendering:pixelated}';
            this.#status = this.ownerDocument.createElement('span');
            this.#status.setAttribute('role', 'status');
            root.append(style, this.#status);
        }
        projectAttributes(attrs) {
            const rest = projectParameters(this, attrs);
            this.#refresh();
            return rest;
        }
        connectedCallback() { this.#refresh(); }
        disconnectedCallback() { ++this.#revision; }

        #refresh() {
            const revision = ++this.#revision;
            this.shadowRoot.querySelector('canvas')?.remove();
            this.#status.textContent = '';
            if (!this.isConnected || !this.parameters) return;
            const {value} = this.parameters;
            if (value == null || value === '') return;
            if (typeof value !== 'string' || !this.validOptions()) {
                this.#status.textContent = navigationText(this.ownerDocument, 'Invalid code settings or value.');
                return;
            }
            this.ready = this.loadEncoder().then(encoder => {
                if (revision !== this.#revision) return;
                const canvas = this.ownerDocument.createElement('canvas');
                canvas.setAttribute('role', 'img');
                canvas.setAttribute('aria-label', this.imageLabel);
                try {
                    this.draw(encoder, canvas);
                    this.shadowRoot.append(canvas);
                } catch {
                    this.#status.textContent = navigationText(this.ownerDocument, 'Cannot encode this value.');
                }
            }, () => {
                if (revision === this.#revision) this.#status.textContent = navigationText(this.ownerDocument, 'Cannot load the code generator.');
            });
        }
    };
}
