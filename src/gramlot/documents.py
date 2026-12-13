"""Gramlot documents: the JSONL RPC answer and the ``.grmlt`` file (GC-230 §020).

A Gramlot document is JSON Lines. Line 1 is the document header; the ``.tytxl`` Bag
blocks of genro-bag follow (``Bag.to_tytxl``, ``Bag.read_tytxl_blocks``). The Bag reader
never reads a Gramlot line: this module reads the header and the end of the document.

RPC answer
    Line 1 is ``{"__envelope":{...}}``: the fields of the response envelope, TYTX-typed,
    and ``__blocks``, the number of Bag blocks that follow. An error answer has
    ``__blocks`` 0.

``.grmlt`` file
    Line 1 is ``{"__format":"grmlt","__version":1,"__blocks":N}``. Block 1 is the
    Source, block 2 the optional Data.

Framing: the rules of ``.tytxl``. A line that holds only JSON whitespace (space, tab,
CR, LF) is ignored. Line numbers count from line 1 of the document. The JavaScript
translation is ``js/src/documents.js``.
"""

from __future__ import annotations

import json

from genro_bag import Bag, BagSerializationError, sign_resolvers
from genro_tytx import from_tytx_iter, to_tytx_iter

ENVELOPE_KEY = "__envelope"
BLOCKS_KEY = "__blocks"
FORMAT_KEY = "__format"
VERSION_KEY = "__version"
GRMLT_FORMAT = "grmlt"
GRMLT_VERSION = 1
JSON_WHITESPACE = " \t\r\n"
END_OF_TEXT = object()


def encode_line(record):
    """Return one record as a canonical line, TYTX-typed, LF included."""
    [typed] = to_tytx_iter([record])
    return json.dumps(typed, ensure_ascii=False, separators=(",", ":")) + "\n"


class DocumentLines:
    """The lines of a document text, read one at a time and counted."""

    def __init__(self, text):
        self.lines = iter(text.split("\n"))
        self.line_number = 0

    def __iter__(self):
        return self

    def __next__(self):
        line = next(self.lines)
        self.line_number += 1
        return line

    def read_record(self):
        """Return (line number, TYTX value) of the next line that is not ignored, or (line number,
        ``END_OF_TEXT``) at the end of the text."""
        for line in self:
            if line.strip(JSON_WHITESPACE):
                try:
                    record = json.loads(line)
                except ValueError as error:
                    raise BagSerializationError(f"line {self.line_number}: invalid JSON") from error
                [value] = from_tytx_iter([record])
                return self.line_number, value
        return self.line_number + 1, END_OF_TEXT

    def read_blocks(self, count, sign_key=None):
        """Return the Bags of exactly ``count`` blocks."""
        blocks = Bag.read_tytxl_blocks(self, count=count, sign_key=sign_key, start_line=self.line_number + 1)
        return [bag for _meta, bag in blocks]

    def read_end(self):
        """Require the end of the text: any line that is not ignored is an error."""
        line_number, record = self.read_record()
        if record is not END_OF_TEXT:
            raise BagSerializationError(f"line {line_number}: excess content")


def read_block_count(line_number, header):
    """Return the ``__blocks`` of a header: a non-negative integer."""
    count = header.get(BLOCKS_KEY)
    if type(count) is not int or count < 0:
        raise BagSerializationError(f"line {line_number}: {BLOCKS_KEY} must be a non-negative integer")
    return count


def is_block_value(value):
    """Whether the answer value ``value`` is sent as a Bag block: a Bag of TYTX suffix ``X``. Any other
    value, a mapping or a list that holds Bags included, is the ``value`` of the envelope."""
    return isinstance(value, Bag) and type(value).__tytx_suffix__ == "X"


def write_answer(envelope, blocks, sign_key=None):
    """Return the RPC answer text: the envelope line with ``__blocks``, then one block for each Bag of
    ``blocks``. With ``sign_key`` the resolvers of the envelope values and of the blocks are signed.
    The whole text is built before it is returned (GC-230 §020)."""
    header = {ENVELOPE_KEY: {**envelope, BLOCKS_KEY: len(blocks)}}
    if sign_key is None:
        lines = [encode_line(header)]
    else:
        with sign_resolvers(sign_key):
            lines = [encode_line(header)]
    for block in blocks:
        lines.extend(block.to_tytxl(sign_key=sign_key))
    return "".join(lines)


def read_answer_envelope(lines):
    """Return the envelope of the RPC answer whose lines are ``lines``, read from its first line."""
    line_number, header = lines.read_record()
    if not isinstance(header, dict) or list(header) != [ENVELOPE_KEY] or not isinstance(header[ENVELOPE_KEY], dict):
        raise BagSerializationError(f"line {line_number}: missing envelope line")
    envelope = header[ENVELOPE_KEY]
    read_block_count(line_number, envelope)
    return envelope


def is_answer(text):
    """Whether ``text`` is an RPC answer: its first line that is not ignored is an envelope line. A WebSocket
    channel also carries TYTX messages (pushes); this tells the two apart by the first line only."""
    for line in DocumentLines(text):
        if not line.strip(JSON_WHITESPACE):
            continue
        try:
            record = json.loads(line)
        except ValueError:
            return False
        return isinstance(record, dict) and list(record) == [ENVELOPE_KEY]
    return False


def answer_envelope(text):
    """Return the envelope of the RPC answer ``text``, read from its first line only. A WebSocket
    channel routes the answer with it and forwards the whole text unchanged."""
    return read_answer_envelope(DocumentLines(text))


def read_answer(text, sign_key=None):
    """Return (envelope, Bags) of the RPC answer ``text``: exactly ``__blocks`` blocks, then the end of
    the text."""
    lines = DocumentLines(text)
    envelope = read_answer_envelope(lines)
    count = envelope.pop(BLOCKS_KEY)
    blocks = lines.read_blocks(count, sign_key)
    lines.read_end()
    return envelope, blocks


def write_grmlt(source, data=None):
    """Return the ``.grmlt`` text (GC-230 §020): the header line, the Source block, then the Data block
    when ``data`` is not None."""
    blocks = [source] if data is None else [source, data]
    lines = [encode_line({FORMAT_KEY: GRMLT_FORMAT, VERSION_KEY: GRMLT_VERSION, BLOCKS_KEY: len(blocks)})]
    for block in blocks:
        lines.extend(block.to_tytxl())
    return "".join(lines)


def read_grmlt(text):
    """Return ``{"source": SourceBag, "data": Bag or None}`` of the ``.grmlt`` text (GC-230 §020)."""
    lines = DocumentLines(text)
    line_number, header = lines.read_record()
    if not isinstance(header, dict) or header.get(FORMAT_KEY) != GRMLT_FORMAT:
        raise BagSerializationError(f"line {line_number}: missing grmlt header")
    if header.get(VERSION_KEY) != GRMLT_VERSION:
        raise BagSerializationError(f"line {line_number}: unknown grmlt version")
    count = read_block_count(line_number, header)
    if count not in (1, 2):
        raise BagSerializationError(f"line {line_number}: a grmlt document has 1 or 2 blocks")
    blocks = lines.read_blocks(count)
    lines.read_end()
    return {"source": blocks[0], "data": blocks[1] if count == 2 else None}
