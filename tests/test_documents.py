"""Gramlot documents (GC-230 §020): the JSONL RPC answer and the ``.grmlt`` file. The fixtures in
``js/tests/fixtures/jsonl/`` are shared with ``js/tests/documents.test.js``."""
import asyncio
import datetime
import unittest
from decimal import Decimal
from pathlib import Path

from genro_bag import Bag, BagSerializationError
from genro_tytx import to_tytx
from gramlot import GramlotBuilder
from gramlot.documents import (
    answer_envelope,
    encode_line,
    is_answer,
    read_answer,
    read_grmlt,
    read_grmltx,
    write_answer,
    write_grmlt,
    write_grmltx,
)
from gramlot.page.source import GramlotBuilderBag
from gramlot.server import GramlotFileServer

FIXTURES = Path(__file__).resolve().parents[1] / "js/tests/fixtures/jsonl"
PAGES = Path(__file__).resolve().parent / "fixtures/pages"


def fixture(name):
    return (FIXTURES / name).read_text()


def main_source():
    """The Source of ``main.jsonl``; ``js/tests/documents.test.js`` builds the same one."""
    builder = GramlotBuilder()
    panel = builder.root.div("homer", id="panel")
    panel.span("bart", id="child")
    return builder.wire_source()


def page_source():
    """The Source of ``page.grmlt``: one pageRoot root row."""
    builder = GramlotBuilder()
    builder.root.div(node_label="pageRoot").span("homer", id="name")
    return builder.wire_source()


def start_data():
    data = Bag()
    data["name"] = "marge"
    data["born"] = datetime.date(1956, 3, 19)
    return data


def one_bag():
    bag = Bag()
    bag["a"] = 1
    return bag


class WriteAnswerTests(unittest.TestCase):
    """The writer gives the bytes of the fixtures: the wire examples of the specification."""

    def test_the_wire_examples(self):
        cases = {
            "scalar.jsonl": ({"id": "1", "contentType": "data", "value": Decimal("12.50")}, []),
            "composite.jsonl": ({"id": "2", "contentType": "data", "value": {"a": 1, "d": datetime.date(2026, 1, 15)}}, []),
            "bag.jsonl": ({"id": "3", "contentType": "data"}, [one_bag()]),
            "error.jsonl": ({"id": "4", "contentType": "data", "error": {
                "code": "application_error", "name": "ValueError", "message": "x"}}, []),
            "main.jsonl": ({"id": "5", "contentType": "source"}, [main_source(), start_data()]),
        }
        for name, (envelope, blocks) in cases.items():
            with self.subTest(name=name):
                self.assertEqual(write_answer(envelope, blocks), fixture(name))

    def test_the_grmlt_fixture(self):
        self.assertEqual(write_grmlt(page_source(), start_data()), fixture("page.grmlt"))
        header = encode_line({"__format": "grmlt", "__version": 1, "__blocks": 1})
        self.assertEqual(write_grmlt(page_source()), header + "".join(page_source().to_tytxl()))


class ServerAnswerTests(unittest.TestCase):
    def test_a_bag_result_is_the_block_of_the_fixture(self):
        async def answer():
            server = GramlotFileServer(PAGES)
            page_id = (await server.open_page("/")).page_id
            return await server.call(to_tytx({"id": "3", "pageId": page_id, "contentType": "data",
                                               "name": "check_endpoint", "params": {"value": one_bag()}}))
        self.assertEqual(asyncio.run(answer()), fixture("bag.jsonl"))


class ReadAnswerTests(unittest.TestCase):
    def test_values_and_blocks(self):
        self.assertEqual(read_answer(fixture("scalar.jsonl")), ({"id": "1", "contentType": "data", "value": Decimal("12.50")}, []))
        self.assertEqual(read_answer(fixture("composite.jsonl")),
                         ({"id": "2", "contentType": "data", "value": {"a": 1, "d": datetime.date(2026, 1, 15)}}, []))
        envelope, (bag,) = read_answer(fixture("bag.jsonl"))
        self.assertEqual((envelope, bag["a"]), ({"id": "3", "contentType": "data"}, 1))
        envelope, blocks = read_answer(fixture("error.jsonl"))
        self.assertEqual((envelope["error"]["code"], blocks), ("application_error", []))
        envelope, (source, data) = read_answer(fixture("main.jsonl"))
        self.assertEqual(envelope, {"id": "5", "contentType": "source"})
        self.assertIs(type(source), GramlotBuilderBag)
        self.assertEqual(source.get_node("div_0").attr["_text"], "homer")
        self.assertEqual((data["name"], data["born"]), ("marge", datetime.date(1956, 3, 19)))

    def test_framing_crlf_and_ignored_lines(self):
        text = "\r\n \t\r\n" + fixture("bag.jsonl").replace("\n", "\r\n") + "\n  \n"
        envelope, (bag,) = read_answer(text)
        self.assertEqual((envelope["id"], bag["a"]), ("3", 1))

    def test_errors_name_the_line(self):
        bag = fixture("bag.jsonl")
        cases = [
            ("line 1: missing envelope line", '{"__cls":"Bag"}\n'),
            ("line 2: missing envelope line", '\n["x"]\n'),
            ("line 1: invalid JSON", "{\n"),
            ("line 1: __blocks must be a non-negative integer", '{"__envelope":{"id":"1","__blocks":-1}}\n'),
            ("line 1: __blocks must be a non-negative integer", '{"__envelope":{"id":"1"}}\n'),
            ("line 5: excess content", bag + '{"__cls":"Bag"}\n'),
            ("line 2: excess content", '{"__envelope":{"id":"1","__blocks":0}}\n[]\n'),
        ]
        for message, text in cases:
            with self.subTest(message=message), self.assertRaises(BagSerializationError) as caught:
                read_answer(text)
            self.assertEqual(str(caught.exception), message)
        # Fewer blocks than __blocks: the Bag reader reports the end of the input.
        with self.assertRaises(BagSerializationError) as caught:
            read_answer(bag.replace('"__blocks":1', '"__blocks":2'))
        self.assertEqual(str(caught.exception), "line 6: truncated input: end of input before a block header")

    def test_the_envelope_routes_by_the_first_line(self):
        self.assertTrue(is_answer(fixture("main.jsonl")))
        self.assertFalse(is_answer('{"op":"publish","pageId":"p"}::JS'))
        self.assertFalse(is_answer('{"__cls":"Bag"}\n'))
        self.assertEqual(answer_envelope(fixture("main.jsonl")), {"id": "5", "contentType": "source", "__blocks": 2})
        # Only the first line is read: a broken block does not stop the routing.
        self.assertEqual(answer_envelope(fixture("bag.jsonl").replace("[[]", "[[")), {"id": "3", "contentType": "data", "__blocks": 1})


class ReadGrmltTests(unittest.TestCase):
    def test_source_and_data(self):
        document = read_grmlt(fixture("page.grmlt"))
        self.assertIs(type(document["source"]), GramlotBuilderBag)
        self.assertEqual([node.label for node in document["source"].nodes], ["pageRoot"])
        self.assertEqual(document["data"]["name"], "marge")
        header = encode_line({"__format": "grmlt", "__version": 1, "__blocks": 1})
        self.assertIsNone(read_grmlt(header + "".join(page_source().to_tytxl()))["data"])

    def test_errors(self):
        source = "".join(page_source().to_tytxl())
        cases = {
            "line 1: missing grmlt header": '{"__format":"grmltx","__version":1,"__blocks":1}\n' + source,
            "line 1: unknown grmlt version": '{"__format":"grmlt","__version":2,"__blocks":1}\n' + source,
            "line 1: a grmlt document has 1 or 2 blocks": '{"__format":"grmlt","__version":1,"__blocks":3}\n' + source,
            "line 6: excess content": '{"__format":"grmlt","__version":1,"__blocks":1}\n' + source + '"more"\n',
        }
        for message, text in cases.items():
            with self.subTest(message=message), self.assertRaises(BagSerializationError) as caught:
                read_grmlt(text)
            self.assertEqual(str(caught.exception), message)


def large_bag(rows=150000):
    """A large Bag: in JavaScript one argument for each line was over the engine limit of a spread call."""
    bag = Bag()
    for index in range(rows):
        bag.set_item(f"r{index}", index)
    return bag


class LargeBagTests(unittest.TestCase):
    def test_writers_write_a_bag_of_150000_nodes(self):
        bag = large_bag()
        answer = write_answer({"id": "r1", "contentType": "data"}, [bag])
        self.assertEqual(len(read_answer(answer)[1][0]), 150000)
        self.assertEqual(len(read_grmlt(write_grmlt(page_source(), bag))["data"]), 150000)
        self.assertEqual(len(read_grmltx(write_grmltx(page_source(), bag))["data"]), 150000)


class GrmltEditorDataTests(unittest.TestCase):
    def test_read_grmlt_refuses_a_data_block_that_holds_editor(self):
        data = Bag()
        data.set_item("__editor.filename", "other.grmlt")
        text = write_grmlt(page_source(), data)
        with self.assertRaises(BagSerializationError) as caught:
            read_grmlt(text)
        self.assertEqual(str(caught.exception), "the grmlt Data block holds __editor")


if __name__ == "__main__":
    unittest.main()
