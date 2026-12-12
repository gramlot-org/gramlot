# JSONL documents

These files are the wire examples of GC-230 §020 and one `.grmlt` file (GC-230 §150).
The Python tests (`tests/test_documents.py`) and the JavaScript tests (`js/tests/documents.test.js`,
`js/tests/gramlot-server.test.js`) read the same files.

| File | Content |
| --- | --- |
| `scalar.jsonl` | A scalar result: the value is in the envelope, no block. |
| `composite.jsonl` | A dict result with a date: the value is in the envelope, no block. |
| `bag.jsonl` | A Bag result: one `Bag` block, no `value` in the envelope. |
| `error.jsonl` | An error: `__blocks` is 0. |
| `main.jsonl` | A main answer: a Source block and a Data block. |
| `page.grmlt` | A `.grmlt` file: the header line, a Source block with one root row, a Data block. |

Do not edit these files by hand. Each line is canonical JSON: no spaces, UTF-8, one final newline.
The writers `write_answer` and `writeAnswer` must give these bytes. JavaScript writes the decimal
`12.50` as `12.5::N`, so only the Python test writes `scalar.jsonl`.
