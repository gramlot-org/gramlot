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

``.grmltx`` file, the serverless package
    Line 1 is ``{"__format":"grmltx","__version":1,"__blocks":N,"__resources":K}``, with
    ``icons`` and ``metaformats`` of the main answer envelope when present. The
    blocks of ``.grmlt`` follow, then K resources of two lines each:
    ``{"__resource":path,"__realm":realm,"__encoding":encoding}`` and the content as one
    JSON string, not TYTX-typed: a text that ends like a TYTX suffix stays a string.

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
# The editor branch of the page Data: a ``.grmlt`` Data block never holds it (GC-230 §020).
EDITOR_KEY = "__editor"
GRMLTX_FORMAT = "grmltx"
GRMLTX_VERSION = 1
RESOURCES_KEY = "__resources"
ICONS_KEY = "icons"
METAFORMATS_KEY = "metaformats"
RESOURCE_KEY = "__resource"
REALM_KEY = "__realm"
ENCODING_KEY = "__encoding"
REALMS = ("window", "worker", "asset")
ENCODINGS = ("text", "base64")
JSON_WHITESPACE = " \t\r\n"
END_OF_TEXT = object()


def encode_line(record, typed=True):
    """Return one record as a canonical line, LF included: TYTX-typed, or plain JSON when ``typed`` is
    False."""
    if typed:
        [record] = to_tytx_iter([record])
    return json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n"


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

    def read_record(self, typed=True):
        """Return (line number, value) of the next line that is not ignored, or (line number,
        ``END_OF_TEXT``) at the end of the text. The value is TYTX-decoded, or plain JSON when ``typed`` is
        False."""
        for line in self:
            if line.strip(JSON_WHITESPACE):
                try:
                    record = json.loads(line)
                except ValueError as error:
                    raise BagSerializationError(f"line {self.line_number}: invalid JSON") from error
                if not typed:
                    return self.line_number, record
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
    if count == 2 and blocks[1].get_node(EDITOR_KEY) is not None:
        raise BagSerializationError(f"the grmlt Data block holds {EDITOR_KEY}")
    return {"source": blocks[0], "data": blocks[1] if count == 2 else None}


def check_resource(where, resource, paths):
    """Raise when ``resource`` ``{path, realm, encoding, content}`` cannot be written or read: the path is
    relative, without empty, ``.`` or ``..`` segments, and not in ``paths``; the realm and the encoding are
    known; the content is a string. ``where`` opens the message."""
    path, realm, encoding, content = (resource["path"], resource["realm"], resource["encoding"],
                                      resource["content"])
    if not isinstance(path, str) or path.startswith("/") or any(
            segment in ("", ".", "..") for segment in path.split("/")):
        raise BagSerializationError(f"{where}: invalid resource path")
    if path in paths:
        raise BagSerializationError(f"{where}: duplicate resource path {path}")
    if realm not in REALMS:
        raise BagSerializationError(f"{where}: unknown realm of {path}")
    if encoding not in ENCODINGS:
        raise BagSerializationError(f"{where}: unknown encoding of {path}")
    if not isinstance(content, str):
        raise BagSerializationError(f"{where}: the content of {path} is not a string")
    paths.add(path)


def write_grmltx(source, data=None, resources=(), *, icons=None, metaformats=None):
    """Return the ``.grmltx`` text (GC-230 §020): the header line, the Source block, the Data block when
    ``data`` is not None, then each resource of ``resources`` ``[{path, realm, encoding, content}]``, in the
    given order. The header carries ``icons`` and ``metaformats``, the fields of the main answer envelope,
    when they are not None."""
    blocks = [source] if data is None else [source, data]
    header = {FORMAT_KEY: GRMLTX_FORMAT, VERSION_KEY: GRMLTX_VERSION, BLOCKS_KEY: len(blocks),
              RESOURCES_KEY: len(resources)}
    if icons is not None:
        header[ICONS_KEY] = icons
    if metaformats is not None:
        header[METAFORMATS_KEY] = metaformats
    lines = [encode_line(header)]
    for block in blocks:
        lines.extend(block.to_tytxl())
    paths = set()
    for index, resource in enumerate(resources):
        check_resource(f"resource {index + 1}", resource, paths)
        lines.append(encode_line({RESOURCE_KEY: resource["path"], REALM_KEY: resource["realm"],
                                  ENCODING_KEY: resource["encoding"]}))
        lines.append(encode_line(resource["content"], typed=False))
    return "".join(lines)


def read_grmltx(text):
    """Return ``{"source": SourceBag, "data": Bag or None, "resources": [...], "icons": ..., "metaformats": ...}``
    of the ``.grmltx`` text (GC-230 §020): the resources ``{path, realm, encoding, content}`` in file order,
    and the ``icons`` and ``metaformats`` of the header or None."""
    lines = DocumentLines(text)
    line_number, header = lines.read_record()
    if not isinstance(header, dict) or header.get(FORMAT_KEY) != GRMLTX_FORMAT:
        raise BagSerializationError(f"line {line_number}: missing grmltx header")
    if header.get(VERSION_KEY) != GRMLTX_VERSION:
        raise BagSerializationError(f"line {line_number}: unknown grmltx version")
    count = read_block_count(line_number, header)
    if count not in (1, 2):
        raise BagSerializationError(f"line {line_number}: a grmltx document has 1 or 2 blocks")
    resource_count = header.get(RESOURCES_KEY)
    if type(resource_count) is not int or resource_count < 0:
        raise BagSerializationError(f"line {line_number}: {RESOURCES_KEY} must be a non-negative integer")
    blocks = lines.read_blocks(count)
    resources = []
    paths = set()
    for _ in range(resource_count):
        header_line, record = lines.read_record()
        if not isinstance(record, dict) or list(record) != [RESOURCE_KEY, REALM_KEY, ENCODING_KEY]:
            raise BagSerializationError(f"line {header_line}: missing resource header")
        content_line, content = lines.read_record(typed=False)
        if content is END_OF_TEXT:
            raise BagSerializationError(f"line {content_line}: missing resource content")
        resource = {"path": record[RESOURCE_KEY], "realm": record[REALM_KEY], "encoding": record[ENCODING_KEY],
                    "content": content}
        check_resource(f"line {header_line}", resource, paths)
        resources.append(resource)
    lines.read_end()
    return {"source": blocks[0], "data": blocks[1] if count == 2 else None, "resources": resources,
            "icons": header.get(ICONS_KEY), "metaformats": header.get(METAFORMATS_KEY)}
