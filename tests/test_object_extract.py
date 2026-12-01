"""object_extract: the attribute families of legacy ``objectExtract`` (``gnrlang.js:709``)."""

import unittest

from gramlot import object_extract


class ObjectExtractTest(unittest.TestCase):
    def test_prefix_family_leaves_the_dict_without_the_prefix(self):
        attrs = {"palette_width": "300px", "palette_title": "Colors", "label": "x"}
        self.assertEqual(object_extract(attrs, "palette_*"), {"width": "300px", "title": "Colors"})
        self.assertEqual(attrs, {"label": "x"})

    def test_pop_false_keeps_the_entries_slice_false_keeps_the_prefix(self):
        attrs = {"validate_notnull": True, "value": 1}
        self.assertEqual(object_extract(attrs, "validate_*", pop=False, slice=False), {"validate_notnull": True})
        self.assertEqual(attrs, {"validate_notnull": True, "value": 1})

    def test_list_of_names_takes_the_names_present(self):
        attrs = {"width": 1, "height": 2, "color": "red"}
        self.assertEqual(object_extract(attrs, "width, depth,height"), {"width": 1, "height": 2})
        self.assertEqual(attrs, {"color": "red"})


if __name__ == "__main__":
    unittest.main()
