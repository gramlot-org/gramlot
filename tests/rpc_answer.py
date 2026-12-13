"""Decode the JSONL RPC answer of ``GramlotServer.call`` in the tests (GC-230 §020)."""
from gramlot.documents import read_answer


def decode_answer(text):
    """The envelope of the answer ``text``; ``value`` is the Bag of its block when it has one."""
    envelope, blocks = read_answer(text)
    if blocks:
        [envelope["value"]] = blocks
    return envelope
