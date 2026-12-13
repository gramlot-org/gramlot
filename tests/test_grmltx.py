"""The ``.grmltx`` file, the serverless package (GC-230 §020). The fixtures ``js/tests/fixtures/jsonl/page.grmltx``
and ``icons.grmltx`` are shared with ``js/tests/grmltx.test.js``."""
import datetime
import unittest
from pathlib import Path

from genro_bag import Bag, BagSerializationError
from gramlot import GramlotBuilder
from gramlot.documents import read_grmltx, write_grmltx

FIXTURES = Path(__file__).resolve().parents[1] / "js/tests/fixtures/jsonl"


def fixture(name):
    return (FIXTURES / name).read_text()


def page_source():
    """The Source of ``page.grmltx``: one pageRoot root row."""
    builder = GramlotBuilder()
    builder.root.div(node_label="pageRoot").span("homer", id="name")
    return builder.wire_source()


def start_data():
    data = Bag()
    data["name"] = "marge"
    data["born"] = datetime.date(1956, 3, 19)
    return data


def resources():
    """One resource of each realm. The worker text holds a literal ``::`` and non-ASCII text; the window text
    ends like a TYTX date, and stays a string."""
    return [
        {"path": "assets/workers/index.js", "realm": "worker", "encoding": "text",
         "content": 'const label = "a::D";\n// città\n'},
        {"path": "page_aux.js", "realm": "window", "encoding": "text", "content": "export const tag = 1; // x::D"},
        {"path": "images/dot.png", "realm": "asset", "encoding": "base64", "content": "iVBORw0KGgo="},
    ]


# The ``icons`` and ``metaformats`` of ``icons.grmltx``, as the main answer envelope carries them.
META = {"icons": {"logo": "images/dot.png"}, "metaformats": {"yesno": "Yes;No"}}


class WriteGrmltxTests(unittest.TestCase):
    def test_the_grmltx_fixture(self):
        self.assertEqual(write_grmltx(page_source(), start_data(), resources()), fixture("page.grmltx"))

    def test_the_grmltx_fixture_with_icons_and_metaformats(self):
        self.assertEqual(write_grmltx(page_source(), None, resources()[2:], **META), fixture("icons.grmltx"))

    def test_read_icons_and_metaformats(self):
        document = read_grmltx(fixture("icons.grmltx"))
        self.assertEqual(document["icons"], META["icons"])
        self.assertEqual(document["metaformats"], META["metaformats"])
        self.assertEqual(document["resources"], resources()[2:])
        plain = read_grmltx(fixture("page.grmltx"))
        self.assertIsNone(plain["icons"])
        self.assertIsNone(plain["metaformats"])

    def test_invalid_resource(self):
        one = {"path": "a.js", "realm": "window", "encoding": "text", "content": ""}
        cases = [
            ("resource 1: invalid resource path", [{**one, "path": "/a.js"}]),
            ("resource 1: invalid resource path", [{**one, "path": "a/../b.js"}]),
            ("resource 2: duplicate resource path a.js", [one, one]),
            ("resource 1: unknown realm of a.js", [{**one, "realm": "page"}]),
            ("resource 1: unknown encoding of a.js", [{**one, "encoding": "utf8"}]),
            ("resource 1: the content of a.js is not a string", [{**one, "content": 1}]),
        ]
        for message, items in cases:
            with self.subTest(message=message), self.assertRaises(BagSerializationError) as caught:
                write_grmltx(page_source(), None, items)
            self.assertEqual(str(caught.exception), message)


class ReadGrmltxTests(unittest.TestCase):
    def test_source_data_and_resources(self):
        document = read_grmltx(fixture("page.grmltx"))
        self.assertEqual(document["source"]["pageRoot.#0"], "homer")
        self.assertEqual(document["data"]["name"], "marge")
        self.assertEqual(document["resources"], resources())
        empty = read_grmltx(write_grmltx(page_source()))
        self.assertIsNone(empty["data"])
        self.assertEqual(empty["resources"], [])

    def test_errors(self):
        source = "".join(page_source().to_tytxl())
        header = '{"__format":"grmltx","__version":1,"__blocks":1,"__resources":1}\n'
        resource = '{"__resource":"a.js","__realm":"window","__encoding":"text"}\n"x"\n'
        cases = [
            ("line 1: missing grmltx header", '{"__format":"grmlt","__version":1,"__blocks":1}\n' + source),
            ("line 1: unknown grmltx version", '{"__format":"grmltx","__version":2,"__blocks":1,"__resources":0}\n' + source),
            ("line 1: a grmltx document has 1 or 2 blocks",
             '{"__format":"grmltx","__version":1,"__blocks":3,"__resources":0}\n' + source),
            ("line 1: __resources must be a non-negative integer", '{"__format":"grmltx","__version":1,"__blocks":1}\n' + source),
            ("line 7: missing resource header", header + source),
            ("line 6: missing resource header", header + source + '{"__resource":"a.js","__realm":"window"}\n"x"\n'),
            ("line 8: missing resource content",
             header + source + '{"__resource":"a.js","__realm":"window","__encoding":"text"}\n'),
            ("line 6: unknown realm of a.js", header + source + resource.replace("window", "page")),
            ("line 8: excess content", header + source + resource + '"more"\n'),
        ]
        for message, text in cases:
            with self.subTest(message=message), self.assertRaises(BagSerializationError) as caught:
                read_grmltx(text)
            self.assertEqual(str(caught.exception), message)


if __name__ == "__main__":
    unittest.main()
