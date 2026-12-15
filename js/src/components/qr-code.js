import {defineComponent} from './registry.js';
import {CodeImage} from './code-image.js';
import {loadLibrary} from '../libraries.js';

/** Render text locally as a square QR image. Example: pane.qrCode(value="^.url", size=200) */
export const QrCode = defineComponent({
    name: 'qrCode', tag: 'gramlot-qr-code', base: CodeImage,
    examples: [{
        title: 'Edit the link in a QR code',
        build(pane) {
            pane.textbox({value: '^.url', default: 'https://example.org/0123', lbl: 'URL', live: true});
            pane.qrCode({value: '^.url'});
        }
    }],
    parameters: {
        value: {dtype: 'T', nullable: true, default: null, binding: 'read'},
        size: {dtype: 'L', default: 200, binding: 'read'}
    },
    implementation: Base => class extends Base {
        get imageLabel() { return 'QR code'; }
        validOptions() { return Number.isInteger(this.parameters.size) && this.parameters.size > 0; }
        loadEncoder() { return loadLibrary('leanQr', this.ownerDocument, () => import('lean-qr')); }
        draw({generate}, canvas) {
            generate(this.parameters.value).toCanvas(canvas, {pad: 4});
            canvas.style.width = this.parameters.size + 'px';
        }
    }
});
