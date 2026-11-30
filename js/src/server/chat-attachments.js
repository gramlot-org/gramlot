import {Bag} from '@genrojs/bag';
import {fileTypes} from '../chat-file-types.js';
import {Exposed} from './page-base.js';
import {UploadTarget} from './upload.js';

// Files are owned by the page. Browser imports of the authoring API never open a filesystem.
const FS = 'node:fs';
const OS = 'node:os';
const PATH = 'node:path';
const BUFFER = 'node:buffer';

export class ChatAttachments extends Exposed {
    #files = new Map();
    #directory = null;
    #fs = null;
    #closed = false;
    url = '';

    async receive({name, mediaType, size}) {
        if (typeof name !== 'string' || !name.includes('.') || /[/\\]/.test(name) || name.length > 255 ||
            fileTypes[name.split('.').at(-1).toLowerCase()] !== mediaType || !Number.isSafeInteger(size) || size <= 0) {
            throw new TypeError('Invalid chat attachment');
        }
        const [fs, os, path] = await Promise.all([import(FS), import(OS), import(PATH)]);
        if (this.#closed) throw new Error('Closed chat');
        this.#fs = fs;
        this.#directory ??= fs.mkdtempSync(path.join(os.tmpdir(), 'gramlot-chat-'));
        const ref = crypto.randomUUID().replaceAll('-', '');
        const filename = path.join(this.#directory, ref);
        const record = {name, mediaType, size, ref};
        if (mediaType.startsWith('image/')) record.url = this.url + ref;
        return new ChatFile(fs, filename, record, () => {
            if (this.#closed) throw new Error('Closed chat');
            this.#files.set(ref, {record, filename});
        });
    }

    references(refs) {
        const records = new Bag();
        for (const node of refs.getNodes()) {
            const {record} = this.#files.get(node.value.getItem('ref'));
            records.setItem(node.label, new Bag(record));
        }
        return records;
    }

    async contents(refs) {
        const result = new Bag();
        for (const node of refs.getNodes()) {
            const {record, filename} = this.#files.get(node.value.getItem('ref'));
            const data = await this.#fs.promises.readFile(filename, 'base64');
            result.setItem(node.label, new Bag({...record, data}));
        }
        return result;
    }

    async imageUrl(png) {
        const {Buffer} = await import(BUFFER);
        const bytes = Buffer.from(png, 'base64');
        const file = await this.receive({name:'image.png', mediaType:'image/png', size:bytes.length});
        try {
            file.write(bytes);
            return file.finish().result.url;
        } catch (error) { file.abort(); throw error; }
    }

    async openImage(ref) {
        const file = this.#files.get(ref);
        if (!file || !file.record.mediaType.startsWith('image/')) return null;
        return {type:file.record.mediaType, bytes:await this.#fs.promises.readFile(file.filename)};
    }

    close() {
        this.#closed = true;
        this.#files.clear();
        if (this.#directory) this.#fs.rmSync(this.#directory, {recursive:true, force:true});
        this.#directory = null;
    }
}
ChatAttachments.registerUpload('receive');

class ChatFile extends UploadTarget {
    #fs;
    #filename;
    #record;
    #commit;
    #fd;
    #size = 0;
    #decoder;
    #header = [];
    #outcome = {state:'pending'};

    constructor(fs, filename, record, commit) {
        super({maxBytes:record.size});
        this.#fs = fs;
        this.#filename = filename;
        this.#record = record;
        this.#commit = commit;
        this.#fd = fs.openSync(filename, 'wx', 0o600);
        if (record.mediaType === 'text/plain') this.#decoder = new TextDecoder('utf-8', {fatal:true});
    }

    write(bytes) {
        if (this.#size + bytes.length > this.maxBytes) throw new RangeError('Upload exceeds declared size');
        this.#decoder?.decode(bytes, {stream:true});
        if (this.#decoder && bytes.includes(0)) throw new TypeError('Invalid text attachment');
        this.#header.push(...bytes.subarray(0, 12 - this.#header.length));
        let written = 0;
        while (written < bytes.length) written += this.#fs.writeSync(this.#fd, bytes, written, bytes.length - written);
        this.#size += written;
    }

    finish() {
        if (this.#size !== this.maxBytes) throw new RangeError('Incomplete attachment');
        const header = String.fromCharCode(...this.#header);
        const signatures = {'image/png':'\x89PNG\r\n\x1a\n', 'image/jpeg':'\xff\xd8\xff', 'image/webp':'RIFF', 'application/pdf':'%PDF-'};
        if (this.#decoder) this.#decoder.decode();
        else if (!header.startsWith(signatures[this.#record.mediaType]) ||
            (this.#record.mediaType === 'image/webp' && header.slice(8, 12) !== 'WEBP')) {
            throw new TypeError('Invalid attachment content');
        }
        this.#fs.closeSync(this.#fd);
        this.#fd = null;
        this.#commit();
        this.#outcome = {state:'completed', result:this.#record};
        return this.#outcome;
    }

    abort() {
        if (this.#outcome.state === 'pending') {
            if (this.#fd !== null) this.#fs.closeSync(this.#fd);
            this.#fs.rmSync(this.#filename, {force:true});
            this.#outcome = {state:'unsaved'};
        }
        return this.#outcome;
    }

    status() { return this.#outcome; }
}
