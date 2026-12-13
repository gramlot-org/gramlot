import {validateCatalogue, validateCatalogueSource} from '../visual-editor-catalogue.js';
import {readGrmlt} from '../documents.js';
import {SourceBag} from '@genrojs/builders';
import {UploadTarget} from './upload.js';
export class SourceImport extends UploadTarget {
    constructor({catalogue = null} = {}) {
        super({maxBytes:5 * 1024 * 1024});
        validateCatalogue(catalogue);
        this.catalogue = catalogue;
        this.decoder = new TextDecoder('utf-8', {fatal:true});
        this.parts = [];
        this.outcome = {state:'pending'};
    }
    write(chunk) { this.parts.push(this.decoder.decode(chunk, {stream:true})); }
    finish() {
        this.parts.push(this.decoder.decode());
        const wire = this.parts.join('');
        this.parts = [];
        const {source} = readGrmlt(wire);
        if (!(source instanceof SourceBag) || source.length !== 1 || source.getNodes()[0].label !== 'pageRoot') {
            throw new TypeError('Expected one pageRoot Source');
        }
        validateCatalogueSource(this.catalogue, source);
        this.outcome = {state:'completed', result:wire};
        return this.outcome;
    }
    abort() {
        if (this.outcome.state !== 'completed') {
            this.parts = [];
            this.outcome = {state:'unsaved'};
        }
        return this.outcome;
    }
    status() { return this.outcome; }
}
