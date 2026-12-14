import {defineCollection, defineComponent} from './registry.js';
import {CodeImage} from './code-image.js';
import {loadLibrary} from '../libraries.js';

// JsBarcode dispatches by method name. Only expose its linear symbologies.
const formats = ['CODE128', 'CODE128A', 'CODE128B', 'CODE128C', 'CODE39', 'CODE93', 'CODE93FULLASCII',
    'EAN13', 'EAN8', 'EAN5', 'EAN2', 'UPC', 'UPCE', 'ITF', 'ITF14', 'MSI', 'MSI10', 'MSI11',
    'MSI1010', 'MSI1110', 'PHARMACODE', 'CODABAR'];

/** Render a string with its leading zeros. Example: pane.barCode(value="^.sku", format="CODE128") */
export const BarCode = defineComponent({
    name: 'barCode', tag: 'gramlot-bar-code', base: CodeImage,
    examples: [{
        title: 'Edit a Code 128 identifier',
        build(pane) {
            pane.textbox({value: '^.sku', default: '00123ABC', lbl: 'Product code', live: true});
            pane.barCode({value: '^.sku'});
        }
    }],
    parameters: {
        value: {dtype: 'T', nullable: true, default: null, binding: 'read'},
        format: {dtype: 'T', default: 'CODE128', enum: formats, binding: 'read'}
    },
    implementation: Base => class extends Base {
        get imageLabel() { return this.parameters.format + ' barcode'; }
        validOptions() { return formats.includes(this.parameters.format); }
        loadEncoder() { return loadLibrary('jsBarcode', this.ownerDocument, () => import('jsbarcode/dist/JsBarcode.all.min.js')); }
        draw(encode, canvas) {
            encode(canvas, this.parameters.value, {format: this.parameters.format, margin: 24});
        }
    }
});

export default defineCollection({name: 'barcodes', components: [BarCode],
    assets: {jsBarcodeLicense: new URL('./licenses/jsbarcode.txt', import.meta.url)}});
