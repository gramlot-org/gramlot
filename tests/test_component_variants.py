"""A loaded collection owns the accepted variant names, including for custom tags."""
import json
from importlib.resources import files
import unittest

from gramlot import GramlotBuilder


class ComponentVariantTests(unittest.TestCase):
    def setUp(self):
        grammar = json.loads(files("gramlot").joinpath("collections/buttons.json").read_text())
        probe = grammar["elements"]["button"]
        grammar["elements"] = {"variantProbe": probe}
        grammar["grammar"]["name"] = "variantProbes"
        self.root = GramlotBuilder(collections=[grammar]).root
        self.names = [item["name"] for item in probe["_meta"]["gramlot_component"]["variants"]]

    def test_variant_names_bindings_and_expressions_stay_in_source(self):
        self.assertNotIn("variant", self.root.variantProbe().attr)
        self.assertNotIn("variant", self.root.variantProbe(variant=None).attr)
        for variant in [*self.names, "^.kind", "=.kind", "==kind"]:
            with self.subTest(variant=variant):
                self.assertEqual(self.root.variantProbe(variant=variant).attr["variant"], variant)

    def test_unknown_variant_names_and_non_text_values_are_rejected(self):
        for variant in ["unknown", "", False, 1, {}, []]:
            with self.subTest(variant=variant), self.assertRaisesRegex(ValueError, "variant"):
                self.root.variantProbe(variant=variant)
