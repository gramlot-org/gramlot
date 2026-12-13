/**
 * Gramlot documents: the JSONL RPC answer and the `.grmlt` file (GC-230 §020).
 *
 * A Gramlot document is JSON Lines. Line 1 is the document header; the `.tytxl` Bag blocks of
 * genro-bag-js follow (`Bag.toTytxl`, `Bag.readTytxlBlocks`). The Bag reader never reads a Gramlot
 * line: this module reads the header and the end of the document.
 *
 * RPC answer: line 1 is `{"__envelope":{...}}`, the fields of the response envelope, TYTX-typed, and
 * `__blocks`, the number of Bag blocks that follow. An error answer has `__blocks` 0.
 *
 * `.grmlt` file: line 1 is `{"__format":"grmlt","__version":1,"__blocks":N}`. Block 1 is the Source,
 * block 2 the optional Data.
 *
 * `.grmltx` file, the serverless package: line 1 is
 * `{"__format":"grmltx","__version":1,"__blocks":N,"__resources":K}`, with `icons` and `metaformats` of the main
 * answer envelope when present. The blocks of `.grmlt` follow, then K
 * resources of two lines each: `{"__resource":path,"__realm":realm,"__encoding":encoding}` and the content as
 * one JSON string, not TYTX-typed: a text that ends like a TYTX suffix stays a string.
 *
 * Framing: the rules of `.tytxl`. A line that holds only JSON whitespace (space, tab, CR, LF) is
 * ignored. Line numbers count from line 1 of the document. Translation of the Python
 * `gramlot.documents`.
 *
 * @module
 */
import {Bag, BagSerializationError, signResolvers} from '@genrojs/bag';
import {fromTytxIter, toTytxIter} from '@genrojs/tytx';

export const ENVELOPE_KEY = '__envelope';
export const BLOCKS_KEY = '__blocks';
export const FORMAT_KEY = '__format';
export const VERSION_KEY = '__version';
export const GRMLT_FORMAT = 'grmlt';
export const GRMLT_VERSION = 1;
/** The editor branch of the page Data: a `.grmlt` Data block never holds it (GC-230 §020). */
const EDITOR_KEY = '__editor';
export const GRMLTX_FORMAT = 'grmltx';
export const GRMLTX_VERSION = 1;
export const RESOURCES_KEY = '__resources';
export const ICONS_KEY = 'icons';
export const METAFORMATS_KEY = 'metaformats';
export const RESOURCE_KEY = '__resource';
export const REALM_KEY = '__realm';
export const ENCODING_KEY = '__encoding';
export const REALMS = ['window', 'worker', 'asset'];
export const ENCODINGS = ['text', 'base64'];
export const JSON_WHITESPACE = ' \t\r\n';
export const END_OF_TEXT = Symbol('END_OF_TEXT');

// Python `isinstance(value, dict)`.
const isMapping = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;

/** Return one record as a canonical line, LF included: TYTX-typed, or plain JSON when `typed` is false. */
export function encodeLine(record, typed = true) {
    if (typed) [record] = toTytxIter([record]);
    return JSON.stringify(record) + '\n';
}

/** The lines of a document text, read one at a time and counted. */
export class DocumentLines {
    constructor(text) {
        this.lines = text.split('\n')[Symbol.iterator]();
        this.lineNumber = 0;
    }

    [Symbol.iterator]() {
        return this;
    }

    next() {
        const item = this.lines.next();
        if (!item.done) this.lineNumber += 1;
        return item;
    }

    /** Return [line number, value] of the next line that is not ignored, or [line number, END_OF_TEXT] at
     * the end of the text. The value is TYTX-decoded, or plain JSON when `typed` is false. */
    readRecord(typed = true) {
        for (let item = this.next(); !item.done; item = this.next()) {
            const line = item.value;
            // Python `line.strip(JSON_WHITESPACE)`.
            if (Array.prototype.every.call(line, character => JSON_WHITESPACE.includes(character))) continue;
            let record;
            try {
                record = JSON.parse(line);
            } catch (error) {
                throw new BagSerializationError(`line ${this.lineNumber}: invalid JSON`, {cause: error});
            }
            if (!typed) return [this.lineNumber, record];
            const [value] = fromTytxIter([record]);
            return [this.lineNumber, value];
        }
        return [this.lineNumber + 1, END_OF_TEXT];
    }

    /** Return the Bags of exactly `count` blocks. */
    readBlocks(count, signKey = null) {
        const blocks = Bag.readTytxlBlocks(this, {count, signKey, startLine: this.lineNumber + 1});
        return Array.from(blocks, ([, bag]) => bag);
    }

    /** Require the end of the text: any line that is not ignored is an error. */
    readEnd() {
        const [lineNumber, record] = this.readRecord();
        if (record !== END_OF_TEXT) throw new BagSerializationError(`line ${lineNumber}: excess content`);
    }
}

/** Append each line of `blockLines` to `lines`. A loop, not a spread call: a large Bag has more lines than
 * the engine accepts as arguments of one call. */
function appendLines(lines, blockLines) {
    for (const line of blockLines) lines.push(line);
}

/** Return the `__blocks` of a header: a non-negative integer. */
export function readBlockCount(lineNumber, header) {
    const count = header[BLOCKS_KEY];
    if (!Number.isInteger(count) || count < 0) {
        throw new BagSerializationError(`line ${lineNumber}: ${BLOCKS_KEY} must be a non-negative integer`);
    }
    return count;
}

/** Whether the answer value `value` is sent as a Bag block: a Bag of TYTX suffix `X`. Any other value, a
 * mapping or a list that holds Bags included, is the `value` of the envelope. */
export function isBlockValue(value) {
    return value instanceof Bag && value.constructor.tytxSuffix === 'X';
}

/** Return the RPC answer text: the envelope line with `__blocks`, then one block for each Bag of `blocks`.
 * With `signKey` the resolvers of the envelope values and of the blocks are signed. The whole text is
 * built before it is returned (GC-230 §020). */
export function writeAnswer(envelope, blocks, signKey = null) {
    const header = {[ENVELOPE_KEY]: {...envelope, [BLOCKS_KEY]: blocks.length}};
    const lines = signKey === null ? [encodeLine(header)] : signResolvers(signKey, () => [encodeLine(header)]);
    for (const block of blocks) appendLines(lines, block.toTytxl({signKey}));
    return lines.join('');
}

/** Return the envelope of the RPC answer whose lines are `lines`, read from its first line. */
export function readAnswerEnvelope(lines) {
    const [lineNumber, header] = lines.readRecord();
    if (!isMapping(header) || Object.keys(header).join() !== ENVELOPE_KEY || !isMapping(header[ENVELOPE_KEY])) {
        throw new BagSerializationError(`line ${lineNumber}: missing envelope line`);
    }
    const envelope = header[ENVELOPE_KEY];
    readBlockCount(lineNumber, envelope);
    return envelope;
}

/** Whether `text` is an RPC answer: its first line that is not ignored is an envelope line. A WebSocket channel
 * also carries TYTX messages (pushes); this tells the two apart by the first line only. */
export function isAnswer(text) {
    const lines = new DocumentLines(text);
    for (let item = lines.next(); !item.done; item = lines.next()) {
        const line = item.value;
        if (Array.prototype.every.call(line, character => JSON_WHITESPACE.includes(character))) continue;
        let record;
        try {
            record = JSON.parse(line);
        } catch {
            return false;
        }
        return isMapping(record) && Object.keys(record).join() === ENVELOPE_KEY;
    }
    return false;
}

/** Return the envelope of the RPC answer `text`, read from its first line only. A WebSocket channel
 * routes the answer with it and forwards the whole text unchanged. */
export function answerEnvelope(text) {
    return readAnswerEnvelope(new DocumentLines(text));
}

/** Return [envelope, Bags] of the RPC answer `text`: exactly `__blocks` blocks, then the end of the text. */
export function readAnswer(text, signKey = null) {
    const lines = new DocumentLines(text);
    const envelope = readAnswerEnvelope(lines);
    const count = envelope[BLOCKS_KEY];
    delete envelope[BLOCKS_KEY];
    const blocks = lines.readBlocks(count, signKey);
    lines.readEnd();
    return [envelope, blocks];
}

/** Return the `.grmlt` text (GC-230 §020): the header line, the Source block, then the Data block when
 * `data` is not null. */
export function writeGrmlt(source, data = null) {
    const blocks = data === null ? [source] : [source, data];
    const lines = [encodeLine({[FORMAT_KEY]: GRMLT_FORMAT, [VERSION_KEY]: GRMLT_VERSION, [BLOCKS_KEY]: blocks.length})];
    for (const block of blocks) appendLines(lines, block.toTytxl());
    return lines.join('');
}

/** Return `{source, data}` of the `.grmlt` text (GC-230 §020): the Source Bag and the Data Bag or null. */
export function readGrmlt(text) {
    const lines = new DocumentLines(text);
    const [lineNumber, header] = lines.readRecord();
    if (!isMapping(header) || header[FORMAT_KEY] !== GRMLT_FORMAT) {
        throw new BagSerializationError(`line ${lineNumber}: missing grmlt header`);
    }
    if (header[VERSION_KEY] !== GRMLT_VERSION) {
        throw new BagSerializationError(`line ${lineNumber}: unknown grmlt version`);
    }
    const count = readBlockCount(lineNumber, header);
    if (![1, 2].includes(count)) {
        throw new BagSerializationError(`line ${lineNumber}: a grmlt document has 1 or 2 blocks`);
    }
    const blocks = lines.readBlocks(count);
    lines.readEnd();
    if (count === 2 && blocks[1].getNode(EDITOR_KEY)) {
        throw new BagSerializationError(`the grmlt Data block holds ${EDITOR_KEY}`);
    }
    return {source: blocks[0], data: count === 2 ? blocks[1] : null};
}

/** Raise when `resource` `{path, realm, encoding, content}` cannot be written or read: the path is relative,
 * without empty, `.` or `..` segments, and not in `paths`; the realm and the encoding are known; the content
 * is a string. `where` opens the message. */
export function checkResource(where, resource, paths) {
    const {path, realm, encoding, content} = resource;
    if (typeof path !== 'string' || path.startsWith('/') || path.split('/').some(segment => ['', '.', '..'].includes(segment))) {
        throw new BagSerializationError(`${where}: invalid resource path`);
    }
    if (paths.has(path)) throw new BagSerializationError(`${where}: duplicate resource path ${path}`);
    if (!REALMS.includes(realm)) throw new BagSerializationError(`${where}: unknown realm of ${path}`);
    if (!ENCODINGS.includes(encoding)) throw new BagSerializationError(`${where}: unknown encoding of ${path}`);
    if (typeof content !== 'string') throw new BagSerializationError(`${where}: the content of ${path} is not a string`);
    paths.add(path);
}

/** Return the `.grmltx` text (GC-230 §020): the header line, the Source block, the Data block when `data` is
 * not null, then each resource of `resources` `[{path, realm, encoding, content}]`, in the given order. The
 * header carries `icons` and `metaformats`, the fields of the main answer envelope, when they are not null. */
export function writeGrmltx(source, data = null, resources = [], {icons = null, metaformats = null} = {}) {
    const blocks = data === null ? [source] : [source, data];
    const header = {[FORMAT_KEY]: GRMLTX_FORMAT, [VERSION_KEY]: GRMLTX_VERSION, [BLOCKS_KEY]: blocks.length,
        [RESOURCES_KEY]: resources.length};
    if (icons !== null) header[ICONS_KEY] = icons;
    if (metaformats !== null) header[METAFORMATS_KEY] = metaformats;
    const lines = [encodeLine(header)];
    for (const block of blocks) appendLines(lines, block.toTytxl());
    const paths = new Set();
    for (const [index, resource] of resources.entries()) {
        checkResource(`resource ${index + 1}`, resource, paths);
        const {path, realm, encoding, content} = resource;
        lines.push(encodeLine({[RESOURCE_KEY]: path, [REALM_KEY]: realm, [ENCODING_KEY]: encoding}), encodeLine(content, false));
    }
    return lines.join('');
}

/** Return `{source, data, resources, icons, metaformats}` of the `.grmltx` text (GC-230 §020): the Source Bag,
 * the Data Bag or null, the resources `[{path, realm, encoding, content}]` in file order, and the `icons` and
 * `metaformats` of the header or null. */
export function readGrmltx(text) {
    const lines = new DocumentLines(text);
    const [lineNumber, header] = lines.readRecord();
    if (!isMapping(header) || header[FORMAT_KEY] !== GRMLTX_FORMAT) {
        throw new BagSerializationError(`line ${lineNumber}: missing grmltx header`);
    }
    if (header[VERSION_KEY] !== GRMLTX_VERSION) {
        throw new BagSerializationError(`line ${lineNumber}: unknown grmltx version`);
    }
    const count = readBlockCount(lineNumber, header);
    if (![1, 2].includes(count)) {
        throw new BagSerializationError(`line ${lineNumber}: a grmltx document has 1 or 2 blocks`);
    }
    const resourceCount = header[RESOURCES_KEY];
    if (!Number.isInteger(resourceCount) || resourceCount < 0) {
        throw new BagSerializationError(`line ${lineNumber}: ${RESOURCES_KEY} must be a non-negative integer`);
    }
    const blocks = lines.readBlocks(count);
    const resources = [];
    const paths = new Set();
    for (let index = 0; index < resourceCount; index++) {
        const [headerLine, record] = lines.readRecord();
        if (!isMapping(record) || Object.keys(record).join() !== [RESOURCE_KEY, REALM_KEY, ENCODING_KEY].join()) {
            throw new BagSerializationError(`line ${headerLine}: missing resource header`);
        }
        const [contentLine, content] = lines.readRecord(false);
        if (content === END_OF_TEXT) throw new BagSerializationError(`line ${contentLine}: missing resource content`);
        const resource = {path: record[RESOURCE_KEY], realm: record[REALM_KEY], encoding: record[ENCODING_KEY], content};
        checkResource(`line ${headerLine}`, resource, paths);
        resources.push(resource);
    }
    lines.readEnd();
    return {source: blocks[0], data: count === 2 ? blocks[1] : null, resources,
        icons: header[ICONS_KEY] ?? null, metaformats: header[METAFORMATS_KEY] ?? null};
}
