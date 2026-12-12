/** The JSONL RPC answer (GC-230 §020) in the tests: written by fake transports, read from the servers. */
import {fromTytx} from '@genrojs/tytx';
import {isBlockValue, readAnswer, writeAnswer} from '../../src/documents.js';

/**
 * The RPC answer text a server writes for the response `fields`: a `value` that is a Bag of suffix X becomes the
 * block. A `source` value given as TYTX text (a `toTytx` of a Builder) is decoded first: it travels as a block.
 */
export function answerText(fields) {
    if (!Object.hasOwn(fields, 'value')) return writeAnswer(fields, []);
    let {value, ...envelope} = fields;
    if (fields.contentType === 'source' && typeof value === 'string') value = fromTytx(value);
    if (isBlockValue(value)) return writeAnswer(envelope, [value]);
    return writeAnswer({...envelope, value}, []);
}

/** The envelope of the RPC answer `text`; `value` is the Bag of its block when it has one. */
export function decodeAnswer(text) {
    const [envelope, blocks] = readAnswer(text);
    if (blocks.length) envelope.value = blocks[0];
    return envelope;
}
